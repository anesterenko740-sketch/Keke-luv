"""Сцены: поверхности, стакан молока, пар, крошки, сборка кадра."""

from __future__ import annotations

import math

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

from cookie import Flavour, build_cookie, render_cookie_layers, srgb
from engine import (
    Array,
    Rig,
    coords,
    depth_blur,
    fbm,
    lerp,
    normalize,
    normals_from_height,
    ridged,
    smoothstep,
)

# --------------------------------------------------------------------------
# поверхности
# --------------------------------------------------------------------------


def dark_wood(h: int, w: int, rng: np.random.Generator, tone: float = 1.0) -> Array:
    """Матовая тёмная столешница: спокойная, чтобы не спорить с продуктом."""
    shape = (h, w)
    blotch = fbm(shape, rng, octaves=4, res=5)
    speck = fbm(shape, rng, octaves=3, res=110)
    base = np.array(srgb("#4a3122"), dtype=np.float32) * tone
    dark = np.array(srgb("#281812"), dtype=np.float32) * tone
    col = lerp(dark, base, (blotch * 0.85 + speck * 0.15)[..., None])
    col *= (0.93 + 0.14 * speck)[..., None]
    return col


def parchment(h: int, w: int, rng: np.random.Generator) -> tuple[Array, Array]:
    """Пергамент: тёплая бумага, волокна, заломы. Возвращает цвет и высоту."""
    shape = (h, w)
    fibre = fbm(shape, rng, octaves=4, res=140)
    blotch = fbm(shape, rng, octaves=4, res=5)
    creases = ridged(shape, rng, octaves=3, res=7)
    base = np.array(srgb("#d8c7a8"), dtype=np.float32)
    warm = np.array(srgb("#b99b71"), dtype=np.float32)
    col = lerp(base, warm, (blotch * 0.75)[..., None])
    col *= (0.92 + 0.16 * fibre)[..., None]
    height = creases * 0.5 + fibre * 0.12 + blotch * 0.3
    return col, height


def warm_falloff(
    h: int, w: int, cx: float, cy: float, spread: float, colour: tuple[float, float, float]
) -> Array:
    x, y = coords(h, w)
    d = ((x - cx) ** 2 + (y - cy) ** 2) / (2.0 * spread**2)
    return np.exp(-d)[..., None] * np.array(colour, dtype=np.float32)


def light_surface(
    col: Array, rng: np.random.Generator, cx: float, cy: float, spread: float
) -> Array:
    h, w = col.shape[:2]
    grain = fbm((h, w), rng, octaves=4, res=60)
    lit = col * (0.55 + warm_falloff(h, w, cx, cy, spread, (1.40, 1.02, 0.70)))
    lit *= (0.94 + 0.12 * grain)[..., None]
    return lit


# --------------------------------------------------------------------------
# печенье как спрайт
# --------------------------------------------------------------------------


SPRITE_PAD = 1.16


def sprite_center(radius: float, squash: float) -> float:
    """Вертикальная координата центра верхнего эллипса внутри тайла."""
    return radius * squash * SPRITE_PAD


def cookie_sprite(
    flavour: Flavour,
    radius: float,
    rng: np.random.Generator,
    rig: Rig,
    *,
    squash: float = 1.0,
    thickness: float = 0.0,
    detail: float = 1.0,
    broken: bool = False,
    bump: float = 1.0,
    exposure: float = 1.0,
) -> tuple[Array, Array]:
    """Рендер одного печенья в собственный тайл. Возвращает (rgb, alpha)."""
    w = int(radius * 2 * SPRITE_PAD)
    cy = sprite_center(radius, squash)
    h = int(cy + thickness + radius * squash * 1.06 + radius * 0.10)
    cx = w / 2
    layers = build_cookie(
        h,
        w,
        cx,
        cy,
        radius,
        flavour,
        rng,
        squash=squash,
        thickness=thickness,
        detail=detail,
        broken=broken,
        seed_rot=rng.random() * 6.283,
    )
    rgb = render_cookie_layers(layers, rig, radius, bump=bump) * exposure
    return rgb, np.clip(layers.alpha, 0.0, 1.0)


def paste(
    dst: Array,
    dst_depth: Array,
    sprite: Array,
    alpha: Array,
    x: int,
    y: int,
    *,
    depth: float = 0.5,
    shadow: float = 0.85,
    shadow_blur: float = 30.0,
    shadow_offset: int = 0,
) -> None:
    """Вклейка спрайта с мягкой контактной тенью. Модифицирует dst на месте."""
    H, W = dst.shape[:2]
    sh, sw = alpha.shape
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + sw), min(H, y + sh)
    if x1 <= x0 or y1 <= y0:
        return
    sx0, sy0 = x0 - x, y0 - y
    sub_a = alpha[sy0 : sy0 + (y1 - y0), sx0 : sx0 + (x1 - x0)]
    sub_c = sprite[sy0 : sy0 + (y1 - y0), sx0 : sx0 + (x1 - x0)]

    if shadow > 0:
        canvas = np.zeros((H, W), dtype=np.float32)
        canvas[y0:y1, x0:x1] = sub_a
        sm = gaussian_filter(canvas, shadow_blur)
        if shadow_offset:
            sm = np.roll(sm, shadow_offset, axis=0)
        sm = np.clip(sm * 1.35, 0.0, 1.0)
        # Тень ложится только на то, что дальше от камеры, иначе каждая
        # следующая вклейка гасит уже поставленные объекты.
        behind = (dst_depth > depth).astype(np.float32)
        dst *= 1.0 - (sm * shadow * behind)[..., None]
        del canvas

    a = sub_a[..., None]
    dst[y0:y1, x0:x1] = dst[y0:y1, x0:x1] * (1 - a) + sub_c * a
    dst_depth[y0:y1, x0:x1] = np.where(sub_a > 0.5, depth, dst_depth[y0:y1, x0:x1])


# --------------------------------------------------------------------------
# крошки и пыль
# --------------------------------------------------------------------------


def crumbs(
    dst: Array,
    rng: np.random.Generator,
    count: int,
    region: tuple[float, float, float, float],
    scale: float,
    colour: tuple[float, float, float],
    rig: Rig,
) -> None:
    """Разбросанные крошки — мелочь, которая продаёт кадр."""
    H, W = dst.shape[:2]
    x0, y0, x1, y1 = region
    for _ in range(count):
        s = scale * (0.35 + rng.random() ** 2 * 1.5)
        px = int(lerp(x0, x1, rng.random()) * W)
        py = int(lerp(y0, y1, rng.random()) * H)
        n = max(4, int(s))
        yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
        u = (xx - n / 2) / (n / 2)
        v = (yy - n / 2) / (n / 2)
        blob = fbm((n, n), rng, octaves=3, res=4)
        r = np.sqrt(u * u + v * v) + (blob - 0.5) * 0.7
        m = 1.0 - smoothstep(0.55, 0.85, r)
        if m.max() <= 0.02:
            continue
        hgt = m * (0.6 + blob * 0.8)
        nrm = normals_from_height(hgt, n * 0.55)
        ndl = np.clip(np.sum(nrm * rig.key.vec, axis=-1), 0, None)
        col = np.array(colour, dtype=np.float32)
        lit = col * (0.10 + ndl[..., None] * 0.62)
        a = np.clip(m * 1.3, 0, 1)
        yA, xA = max(0, py), max(0, px)
        yB, xB = min(H, py + n), min(W, px + n)
        if yB <= yA or xB <= xA:
            continue
        sa = a[yA - py : yB - py, xA - px : xB - px][..., None]
        sc = lit[yA - py : yB - py, xA - px : xB - px]
        dst[yA:yB, xA:xB] = dst[yA:yB, xA:xB] * (1 - sa) + sc * sa


def cocoa_dust(dst: Array, rng: np.random.Generator, amount: float = 0.35) -> None:
    H, W = dst.shape[:2]
    n = fbm((H, W), rng, octaves=2, res=200)
    speck = smoothstep(0.90, 0.98, n) * amount
    col = np.array(srgb("#4a2c1c"), dtype=np.float32)
    dst *= 1.0 - speck[..., None] * 0.8
    dst += col[None, None, :] * speck[..., None] * 0.5


# --------------------------------------------------------------------------
# пар
# --------------------------------------------------------------------------


def steam(
    h: int,
    w: int,
    rng: np.random.Generator,
    *,
    cx: float,
    base_y: float,
    width: float,
    height: float,
    strength: float = 0.55,
) -> Array:
    """Восходящие завитки пара: искажённый шум, маскированный плюмом."""
    shape = (h, w)
    x, y = coords(h, w)
    warp_x = (fbm(shape, rng, octaves=4, res=4) - 0.5) * width * 1.35
    warp_y = (fbm(shape, rng, octaves=4, res=5) - 0.5) * height * 0.30
    rise = np.clip((base_y - (y + warp_y)) / max(height, 1e-6), 0.0, 1.0)
    spread = width * (0.35 + rise * 1.65)
    dx = (x + warp_x - cx) / np.maximum(spread, 1e-6)
    plume = np.exp(-dx * dx * 1.4)
    plume *= smoothstep(0.0, 0.12, rise) * (1.0 - smoothstep(0.45, 1.0, rise))
    wisps = fbm(shape, rng, octaves=5, res=9)
    wisps = smoothstep(0.42, 0.86, wisps)
    field = plume * wisps * strength
    field = gaussian_filter(field, max(1.5, w * 0.004))
    return np.clip(field, 0.0, 1.0)


# --------------------------------------------------------------------------
# стакан холодного молока
# --------------------------------------------------------------------------


def milk_glass(
    h: int,
    w: int,
    rng: np.random.Generator,
    rig: Rig,
    *,
    backdrop: Array,
) -> tuple[Array, Array]:
    """
    Высокий стакан холодного молока, вид чуть сверху.
    Толстое стекло: яркие кромки, вертикальные блики, каустика в донце.
    """
    x, y = coords(h, w)
    u = (x - w / 2) / (w * 0.45)
    v = y / h

    v_rim, v_bot, v_milk = 0.055, 0.945, 0.215
    ry, ry_b = 0.052, 0.056

    # Стенка сужается книзу — обычный стакан, а не цилиндр.
    half = 1.0 - 0.13 * np.clip((v - v_rim) / (v_bot - v_rim), 0, 1)
    inside = np.clip(1.0 - (u / np.maximum(half, 1e-6)) ** 2, 0.0, 1.0)
    arc = np.sqrt(inside)

    top_back = v_rim - ry * arc
    top_front = v_rim + ry * arc
    bot_front = v_bot + ry_b * arc

    aa = 2.0 / h
    body = smoothstep(-aa, aa, v - top_back) * smoothstep(aa, -aa, v - bot_front)
    body *= smoothstep(-1.5 / w, 1.5 / w, half - np.abs(u))

    wall = 0.11
    core = smoothstep(-1.5 / w, 1.5 / w, half - wall - np.abs(u))

    # --- содержимое -----------------------------------------------------
    milk = np.array(srgb("#f8f3e7"), dtype=np.float32)
    depthv = np.clip((v - v_milk) / (v_bot - v_milk), 0.0, 1.0)
    shading = 0.52 + 0.62 * (1.0 - depthv) ** 1.4
    curve = 1.0 - np.clip(np.abs(u / np.maximum(half, 1e-6)), 0, 1) ** 2.6 * 0.55
    liquid = milk * (shading * curve)[..., None] * 0.82
    liquid += milk * np.exp(-((v - v_milk - 0.045) ** 2) / 0.0006)[..., None] * 0.55

    filled = core * smoothstep(-aa, aa, v - (v_milk - ry * 0.9 * arc))
    col = backdrop * 0.86 + np.array([0.012, 0.008, 0.005], dtype=np.float32)
    col = col * (1 - filled[..., None]) + liquid * filled[..., None]

    surf = np.exp(-((v - v_milk + ry * 0.35 * arc) ** 2) / (2 * (ry * 0.30) ** 2)) * core
    col = col + surf[..., None] * milk * 0.75

    # --- стекло ---------------------------------------------------------
    glass_wall = np.clip(body - core, 0.0, 1.0)
    edge_glow = np.clip(np.abs(u) / np.maximum(half, 1e-6), 0, 1) ** 4
    col += (glass_wall * (0.22 + 0.85 * edge_glow))[..., None] * np.array(
        [0.62, 0.55, 0.46], dtype=np.float32
    )

    rim = np.exp(-((v - top_back) ** 2) / (2 * (aa * 2.2) ** 2)) * body
    rim += np.exp(-((v - top_front) ** 2) / (2 * (aa * 2.0) ** 2)) * body * 0.7
    col += rim[..., None] * np.array([1.05, 0.94, 0.80], dtype=np.float32)

    base = smoothstep(v_bot - 0.075, v_bot - 0.010, v) * body
    col += base[..., None] * np.array([0.42, 0.36, 0.29], dtype=np.float32)
    col += (np.exp(-((v - (v_bot - 0.030)) ** 2) / 0.00012) * core)[..., None] * np.array(
        [0.85, 0.76, 0.62], dtype=np.float32
    )

    hl = np.exp(-((u + 0.62) ** 2) / 0.0045) * smoothstep(0.09, 0.34, v)
    hl += np.exp(-((u - 0.74) ** 2) / 0.0022) * smoothstep(0.14, 0.42, v) * 0.55
    col += (hl * body)[..., None] * np.array([1.0, 0.90, 0.76], dtype=np.float32)

    drops = smoothstep(0.88, 0.97, fbm((h, w), rng, octaves=3, res=46))
    col += (drops * body * (0.35 + 0.65 * edge_glow))[..., None] * 0.30

    col *= np.array(rig.key.color, dtype=np.float32) * 0.42 + 0.62
    return col, np.clip(body, 0.0, 1.0)


# --------------------------------------------------------------------------
# сеточная решётка (охлаждение)
# --------------------------------------------------------------------------


def cooling_rack(h: int, w: int, rng: np.random.Generator, pitch: int, angle: float) -> tuple[Array, Array]:
    x, y = coords(h, w)
    c, s = math.cos(angle), math.sin(angle)
    xr = x * c - y * s
    yr = x * s + y * c
    bar = 2.6
    gx = np.abs(((xr % pitch) - pitch / 2)) < bar
    gy = np.abs(((yr % (pitch * 2.4)) - pitch * 1.2)) < bar * 1.5
    m = gaussian_filter((gx | gy).astype(np.float32), 0.8)
    metal = np.array([0.055, 0.052, 0.050], dtype=np.float32)
    hi = np.array([0.42, 0.38, 0.34], dtype=np.float32)
    shine = smoothstep(0.35, 0.9, fbm((h, w), rng, octaves=3, res=8))
    col = lerp(metal, hi, shine[..., None])
    return col, m


def resize(img: Array, h: int, w: int) -> Array:
    """Билинейный ресайз для 2D и 3D массивов."""
    sh, sw = img.shape[:2]
    ys = np.linspace(0, sh - 1, h, dtype=np.float32)
    xs = np.linspace(0, sw - 1, w, dtype=np.float32)
    grid = np.stack(np.meshgrid(ys, xs, indexing="ij"))
    if img.ndim == 2:
        return map_coordinates(img, grid, order=1, mode="nearest").astype(np.float32)
    return np.stack(
        [map_coordinates(img[..., c], grid, order=1, mode="nearest") for c in range(img.shape[2])],
        axis=-1,
    ).astype(np.float32)


def apply_dof(img: Array, depth: Array, focus: float, aperture: float, max_radius: float) -> Array:
    coc = np.clip(np.abs(depth - focus) * aperture, 0.0, 1.0)
    coc = gaussian_filter(coc, 2.0)
    return depth_blur(img, coc, max_radius=max_radius, layers=5)


__all__ = [
    "apply_dof",
    "cocoa_dust",
    "cooling_rack",
    "cookie_sprite",
    "sprite_center",
    "crumbs",
    "dark_wood",
    "light_surface",
    "milk_glass",
    "parchment",
    "paste",
    "resize",
    "steam",
    "warm_falloff",
    "normalize",
]
