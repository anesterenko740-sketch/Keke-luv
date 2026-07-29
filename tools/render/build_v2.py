"""
Кадры для второй версии сайта: светлый ключ, кремовая бумага, много воздуха.

Первая версия была тёмной и кинематографичной. Здесь — дневной свет,
бумажный фон и мягкие тени: другая интонация того же продукта.

Запуск: python3 build_v2.py [имя ...]
"""

from __future__ import annotations

import math
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from cookie import FLAVOURS, srgb
from engine import (
    Array,
    Light,
    Rig,
    coords,
    downsample,
    fbm,
    finish,
    lerp,
    normals_from_height,
    ridged,
    rotated,
    rounded_box_sdf,
    shade,
    smoothstep,
    to_srgb_u8,
)
from scene import apply_dof, cookie_sprite, crumbs, paste, sprite_center, steam

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "assets", "render"))
SS = int(os.environ.get("KUKIS_SS", "2"))

# Дневная схема: мягкий верхний свет, светлое заполнение от бумаги,
# без контрового «глянца» — продукт должен выглядеть съедобным, а не глянцевым.
DAY = Rig(
    key=Light((-0.30, -0.86, 0.42), (1.0, 0.94, 0.86), 1.32),
    fill=Light((0.55, -0.10, 0.72), (0.86, 0.84, 0.80), 0.62),
    rim=Light((0.20, 0.80, 0.20), (1.0, 0.92, 0.80), 0.22),
    ambient=(0.30, 0.28, 0.26),
)


def save(img: Array, name: str) -> None:
    os.makedirs(os.path.dirname(os.path.join(OUT, name)), exist_ok=True)
    arr = to_srgb_u8(downsample(img, SS))
    Image.fromarray(arr).save(os.path.join(OUT, name), quality=92, subsampling=0)
    print(f"  → {name}  {arr.shape[1]}×{arr.shape[0]}")


def paper(h: int, w: int, rng: np.random.Generator, tone: float = 1.0) -> Array:
    """Кремовая бумага: волокна, лёгкие заломы, мягкая виньетка света."""
    shape = (h, w)
    fibre = fbm(shape, rng, octaves=4, res=max(60, w // 12))
    blot = fbm(shape, rng, octaves=4, res=5)
    creases = ridged(shape, rng, octaves=3, res=6)

    base = np.array(srgb("#f2ece0"), dtype=np.float32) * tone
    warm = np.array(srgb("#e6dccb"), dtype=np.float32) * tone
    col = lerp(base, warm, (blot * 0.55)[..., None])
    col *= (0.96 + 0.08 * fibre)[..., None]

    height = creases * 0.30 + fibre * 0.10
    nrm = normals_from_height(height, 6.0)
    lit = shade(
        nrm,
        col,
        np.full(shape, 10.0, dtype=np.float32),
        np.full(shape, 0.012, dtype=np.float32),
        DAY,
        sss=np.full(shape, 0.5, dtype=np.float32),
    )

    x, y = coords(h, w)
    glow = np.exp(-(((x - w * 0.34) ** 2 + (y - h * 0.10) ** 2) / (2 * (w * 0.85) ** 2)))
    return lit * (0.88 + 0.26 * glow)[..., None]


def soft_shadow(dst: Array, alpha: Array, radius: float, strength: float, offset: int) -> None:
    """Мягкая дневная тень: широкая, светлая, без чёрного провала."""
    sm = gaussian_filter(alpha, radius)
    if offset:
        sm = np.roll(sm, offset, axis=0)
    dst *= 1.0 - np.clip(sm * 1.1, 0, 1)[..., None] * strength


# --------------------------------------------------------------------------
# кадры
# --------------------------------------------------------------------------


def shot_hero(seed: int = 101) -> tuple[Array, str]:
    """Первый экран: печенье и молоко на бумаге, сверху-сбоку, много воздуха."""
    W, H = 1200 * SS, 900 * SS
    rng = np.random.default_rng(seed)
    scale = W / 1200.0

    bg = paper(H, W, rng)
    depth = np.full((H, W), 0.70, dtype=np.float32)

    radius = W * 0.195
    squash = 0.90
    layout = [
        (0.27, 0.56, 1.06, 0.50, "classic"),
        (0.585, 0.33, 0.78, 0.64, "double"),
        (0.755, 0.63, 0.90, 0.44, "caramel"),
        (0.115, 0.24, 0.58, 0.70, "raspberry"),
        (0.90, 0.24, 0.50, 0.74, "matcha"),
    ]
    for cxr, cyr, k, dd, flavour in layout:
        r = radius * k
        spr, a = cookie_sprite(
            FLAVOURS[flavour], r, rng, DAY,
            squash=squash, thickness=r * 0.13, detail=1.0,
        )
        sh, sw = a.shape
        x = int(W * cxr - sw / 2)
        y = int(H * cyr - sprite_center(r, squash))
        canvas = np.zeros((H, W), dtype=np.float32)
        y0, x0 = max(0, y), max(0, x)
        y1, x1 = min(H, y + sh), min(W, x + sw)
        if y1 > y0 and x1 > x0:
            canvas[y0:y1, x0:x1] = a[y0 - y : y1 - y, x0 - x : x1 - x]
            soft_shadow(bg, canvas, 22 * scale, 0.40, int(15 * scale))
        paste(bg, depth, spr, a, x, y, depth=dd, shadow=0.0)

    crumbs(bg, rng, 44, (0.02, 0.06, 0.98, 0.97), 13 * scale, srgb("#b98a4e"), DAY)
    crumbs(bg, rng, 16, (0.02, 0.06, 0.98, 0.97), 15 * scale, srgb("#4a2a1a"), DAY)

    img = apply_dof(bg, depth, focus=0.50, aperture=1.5, max_radius=12 * scale)
    img = finish(img, rng, exposure=1.00, bloom_amount=0.09, vig=0.20, grain=0.010, contrast=1.06)
    return img, "hero.jpg"


def shot_break(seed: int = 102) -> tuple[Array, str]:
    """Аппетит: печенье, разломленное пополам, тянущийся шоколад."""
    W, H = 1100 * SS, 800 * SS
    rng = np.random.default_rng(seed)
    scale = W / 1100.0

    bg = paper(H, W, rng, tone=0.98)
    depth = np.full((H, W), 0.62, dtype=np.float32)

    radius = W * 0.30
    for cxr, cyr, rot in [(0.34, 0.52, 0.9), (0.68, 0.56, -1.2)]:
        spr, a = cookie_sprite(
            FLAVOURS["classic"], radius, rng, DAY,
            squash=0.95, thickness=radius * 0.16, detail=1.1, broken=True,
        )
        sh, sw = a.shape
        x = int(W * cxr - sw / 2)
        y = int(H * cyr - sprite_center(radius, 0.95))
        canvas = np.zeros((H, W), dtype=np.float32)
        y0, x0 = max(0, y), max(0, x)
        y1, x1 = min(H, y + sh), min(W, x + sw)
        if y1 > y0 and x1 > x0:
            canvas[y0:y1, x0:x1] = a[y0 - y : y1 - y, x0 - x : x1 - x]
            soft_shadow(bg, canvas, 30 * scale, 0.32, int(18 * scale))
        paste(bg, depth, spr, a, x, y, depth=0.5 + rot * 0.01, shadow=0.0)

    # Тянущаяся нить шоколада между половинками.
    x, y = coords(H, W)
    for k in range(3):
        t = (x - W * 0.44) / (W * 0.13)
        sag = np.exp(-t * t) * H * (0.035 + k * 0.012)
        line = np.abs(y - (H * 0.55 + k * H * 0.02 - sag)) < (2.4 + k * 1.1) * scale
        line = line & (np.abs(t) < 1.6)
        thread = gaussian_filter(line.astype(np.float32), 1.6 * scale)
        col = np.array(srgb("#3a1f14"), dtype=np.float32)
        bg = bg * (1 - thread[..., None] * 0.92) + col * thread[..., None] * 0.92

    crumbs(bg, rng, 50, (0.02, 0.10, 0.98, 0.96), 12 * scale, srgb("#b98a4e"), DAY)
    st = steam(H, W, rng, cx=W * 0.50, base_y=H * 0.40, width=W * 0.07, height=H * 0.30, strength=0.30)
    bg += st[..., None] * np.array([0.20, 0.19, 0.18], dtype=np.float32)

    img = apply_dof(bg, depth, focus=0.52, aperture=1.6, max_radius=14 * scale)
    img = finish(img, rng, exposure=1.02, bloom_amount=0.10, vig=0.18, grain=0.010, contrast=1.03)
    return img, "break.jpg"


def shot_menu(slug: str, seed: int) -> tuple[Array, str]:
    """Позиция меню: строго сверху, на бумаге, квадратный кадр."""
    W = H = 620 * SS
    rng = np.random.default_rng(seed)
    scale = W / 620.0

    bg = paper(H, W, rng, tone=1.02)
    depth = np.full((H, W), 0.66, dtype=np.float32)

    radius = W * 0.395
    squash = 0.985
    spr, a = cookie_sprite(
        FLAVOURS[slug], radius, rng, DAY, squash=squash, thickness=radius * 0.05, detail=1.05
    )
    sh, sw = a.shape
    x = int(W / 2 - sw / 2)
    y = int(H * 0.5 - sprite_center(radius, squash))
    canvas = np.zeros((H, W), dtype=np.float32)
    y0, x0 = max(0, y), max(0, x)
    y1, x1 = min(H, y + sh), min(W, x + sw)
    canvas[y0:y1, x0:x1] = a[y0 - y : y1 - y, x0 - x : x1 - x]
    soft_shadow(bg, canvas, 20 * scale, 0.34, int(12 * scale))
    paste(bg, depth, spr, a, x, y, depth=0.5, shadow=0.0)

    crumbs(bg, rng, 22, (0.03, 0.03, 0.97, 0.97), 10 * scale, srgb("#b98a4e"), DAY)
    img = finish(bg, rng, exposure=1.02, bloom_amount=0.08, vig=0.14, grain=0.009, contrast=1.02)
    return img, f"menu/{slug}.jpg"


def shot_dough(seed: int = 201) -> tuple[Array, str]:
    """Шаг «замес»: тесто с кусками шоколада, дневной свет."""
    W, H = 900 * SS, 700 * SS
    rng = np.random.default_rng(seed)
    scale = W / 900.0
    shape = (H, W)

    macro = fbm(shape, rng, octaves=4, res=4) - 0.5
    mid = fbm(shape, rng, octaves=4, res=12) - 0.5
    fine = ridged(shape, rng, octaves=4, res=36)
    grit = fbm(shape, rng, octaves=3, res=140) - 0.5
    height = macro * 1.0 + mid * 0.42 + (fine - 0.5) * 0.24 + grit * 0.12

    pale = np.array(srgb("#f0dcb4"), dtype=np.float32)
    warm = np.array(srgb("#dcc08e"), dtype=np.float32)
    albedo = lerp(warm, pale, np.clip(fbm(shape, rng, octaves=4, res=7), 0, 1)[..., None])

    x, y = coords(H, W)
    u, v = x / W, y / H
    chunk = np.zeros(shape, dtype=np.float32)
    chunk_h = np.zeros(shape, dtype=np.float32)
    fracture = (fbm(shape, rng, octaves=3, res=46) - 0.5) * 2.0
    local = gaussian_filter(height, 44 * scale)
    for _ in range(30):
        px, py = rng.random(), rng.random()
        size = 0.026 + rng.random() ** 1.4 * 0.046
        ru, rv = rotated((u - px) * (W / H), v - py, rng.random() * math.pi)
        sd = rounded_box_sdf(ru, rv, size, size * (0.6 + rng.random() * 0.7), size * 0.14)
        sd += fracture * size * 0.20
        m = 1.0 - smoothstep(0.0, 0.002, sd)
        prof = smoothstep(0.0, -size * 0.30, sd)
        newer = m > chunk
        chunk_h = np.where(newer, local + (0.5 + rng.random() * 0.5) * prof, chunk_h)
        chunk = np.maximum(chunk, m)
    height = lerp(height, chunk_h, chunk)
    albedo = lerp(albedo, np.array(srgb("#2f1a13"), dtype=np.float32), chunk[..., None])

    flour = smoothstep(0.56, 0.92, fbm(shape, rng, octaves=4, res=9))
    albedo = lerp(albedo, np.array(srgb("#f8f2e4"), dtype=np.float32), flour[..., None] * 0.7)

    nrm = normals_from_height(height, 22.0 * scale)
    ao = 0.62 + 0.38 * np.clip(0.5 + (height - gaussian_filter(height, 12 * scale)) * 4.0, 0, 1)
    lit = shade(
        nrm, albedo,
        lerp(np.full(shape, 18.0, dtype=np.float32), 46.0, chunk),
        lerp(np.full(shape, 0.020, dtype=np.float32), 0.20, chunk),
        DAY, ao=ao, sss=np.full(shape, 0.55, dtype=np.float32),
    )
    depth = np.linspace(0.20, 0.82, H, dtype=np.float32)[:, None] * np.ones((1, W), dtype=np.float32)
    img = apply_dof(lit, depth, focus=0.5, aperture=1.7, max_radius=13 * scale)
    img = finish(img, rng, exposure=1.04, bloom_amount=0.08, vig=0.20, grain=0.010, contrast=1.03)
    return img, "step/dough.jpg"


def shot_chocolate(seed: int = 202) -> tuple[Array, str]:
    """Шаг «шоколад»: сколы на бумаге при дневном свете."""
    W, H = 900 * SS, 700 * SS
    rng = np.random.default_rng(seed)
    scale = W / 900.0
    shape = (H, W)

    bg = paper(H, W, rng, tone=1.0)
    x, y = coords(H, W)
    u, v = x / W, y / H

    height = np.zeros(shape, dtype=np.float32)
    mask = np.zeros(shape, dtype=np.float32)
    albedo = np.zeros((H, W, 3), dtype=np.float32)
    gloss = np.zeros(shape, dtype=np.float32)
    spec = np.zeros(shape, dtype=np.float32)
    fracture = (fbm(shape, rng, octaves=3, res=44) - 0.5) * 2.0

    dark = np.array(srgb("#301a12"), dtype=np.float32)
    light = np.array(srgb("#54301f"), dtype=np.float32)
    for _ in range(34):
        px, py = rng.random(), rng.random()
        size = 0.045 + rng.random() ** 1.5 * 0.062
        ru, rv = rotated((u - px) * (W / H), v - py, rng.random() * math.pi)
        sd = rounded_box_sdf(ru, rv, size, size * (0.55 + rng.random() * 0.7), size * 0.10)
        sd += fracture * size * 0.16
        m = 1.0 - smoothstep(0.0, 0.002, sd)
        if float(m.max()) < 0.3:
            continue
        prof = smoothstep(0.0, -size * 0.22, sd)
        tilt = (rng.random() - 0.5) * ru / size + (rng.random() - 0.5) * rv / size
        newh = (0.7 + rng.random() * 0.5 + tilt * 0.22) * prof
        take = (m > 0.5) & (newh > height)
        height = np.where(take, newh, height)
        mask = np.maximum(mask, m)
        albedo = np.where(take[..., None], lerp(dark, light, rng.random() ** 1.4), albedo)
        gloss = np.where(take, 40.0 + rng.random() * 40.0, gloss)
        spec = np.where(take, 0.16 + rng.random() * 0.16, spec)

    nrm = normals_from_height(height, 30.0 * scale)
    ao = 0.55 + 0.45 * np.clip(0.5 + (height - gaussian_filter(height, 12 * scale)) * 4.5, 0, 1)
    lit = shade(nrm, albedo, np.maximum(gloss, 1.0), spec, DAY, ao=ao)
    m3 = np.clip(mask, 0, 1)[..., None]
    soft_shadow(bg, np.clip(mask, 0, 1), 18 * scale, 0.30, int(11 * scale))
    bg = bg * (1 - m3) + lit * m3

    depth = np.linspace(0.24, 0.80, H, dtype=np.float32)[:, None] * np.ones((1, W), dtype=np.float32)
    img = apply_dof(bg, depth, focus=0.5, aperture=1.7, max_radius=13 * scale)
    img = finish(img, rng, exposure=1.02, bloom_amount=0.08, vig=0.20, grain=0.010, contrast=1.03)
    return img, "step/chocolate.jpg"


def shot_tray(seed: int = 203) -> tuple[Array, str]:
    """Шаг «печь»: противень готового печенья, вид сверху."""
    W, H = 900 * SS, 700 * SS
    rng = np.random.default_rng(seed)
    scale = W / 900.0

    tray = np.tile(np.array(srgb("#8d8378"), dtype=np.float32), (H, W, 1))
    tray *= (0.86 + 0.22 * fbm((H, W), rng, octaves=4, res=50))[..., None]
    bg = tray
    depth = np.full((H, W), 0.62, dtype=np.float32)

    radius = W * 0.145
    squash = 0.97
    for cxr, cyr in [
        (0.20, 0.26), (0.50, 0.22), (0.80, 0.27),
        (0.20, 0.58), (0.50, 0.54), (0.80, 0.59),
        (0.34, 0.86), (0.66, 0.88),
    ]:
        spr, a = cookie_sprite(
            FLAVOURS["classic"], radius * (0.94 + rng.random() * 0.12), rng, DAY,
            squash=squash, thickness=radius * 0.10, detail=0.85,
        )
        sh, sw = a.shape
        x = int(W * cxr - sw / 2)
        y = int(H * cyr - sprite_center(radius, squash))
        canvas = np.zeros((H, W), dtype=np.float32)
        y0, x0 = max(0, y), max(0, x)
        y1, x1 = min(H, y + sh), min(W, x + sw)
        if y1 > y0 and x1 > x0:
            canvas[y0:y1, x0:x1] = a[y0 - y : y1 - y, x0 - x : x1 - x]
            soft_shadow(bg, canvas, 14 * scale, 0.30, int(8 * scale))
        paste(bg, depth, spr, a, x, y, depth=0.5, shadow=0.0)

    st = steam(H, W, rng, cx=W * 0.5, base_y=H * 0.34, width=W * 0.10, height=H * 0.32, strength=0.34)
    bg += st[..., None] * np.array([0.26, 0.25, 0.24], dtype=np.float32)
    img = finish(bg, rng, exposure=1.06, bloom_amount=0.10, vig=0.24, grain=0.011, contrast=1.03)
    return img, "step/tray.jpg"


def shot_box(seed: int = 204) -> tuple[Array, str]:
    """Коробка: крафт на бумаге, печенье внутри."""
    W, H = 900 * SS, 700 * SS
    rng = np.random.default_rng(seed)
    scale = W / 900.0
    shape = (H, W)

    bg = paper(H, W, rng, tone=0.99)
    x, y = coords(H, W)

    u = (x - W * 0.5) / (W * 0.34)
    v = (y - H * 0.56) / (H * 0.34)
    sd = rounded_box_sdf(u, v, 1.0, 1.0, 0.05)
    box = 1.0 - smoothstep(0.0, 0.006, sd)
    inner = 1.0 - smoothstep(-0.07, -0.055, sd)
    wall = np.clip(box - inner, 0, 1)

    fibre = fbm(shape, rng, octaves=4, res=110)
    blot = fbm(shape, rng, octaves=4, res=6)
    kraft = lerp(
        np.array(srgb("#a98055"), dtype=np.float32),
        np.array(srgb("#c9a274"), dtype=np.float32),
        (blot * 0.7 + fibre * 0.3)[..., None],
    )
    height = box * 0.35 + wall * 0.9 + (fibre - 0.5) * 0.10
    nrm = normals_from_height(height, 18.0 * scale)
    ao = 0.66 + 0.34 * np.clip(0.5 + (height - gaussian_filter(height, 16 * scale)) * 3.0, 0, 1)
    ao *= 1.0 - inner * 0.16
    lit = shade(
        nrm, kraft,
        np.full(shape, 14.0, dtype=np.float32),
        np.full(shape, 0.020, dtype=np.float32),
        DAY, ao=ao,
    )
    soft_shadow(bg, box, 30 * scale, 0.30, int(20 * scale))
    b3 = box[..., None]
    bg = bg * (1 - b3) + lit * b3
    depth = np.full((H, W), 0.60, dtype=np.float32)

    radius = W * 0.115
    squash = 0.97
    for cxr, cyr, flavour in [
        (0.37, 0.46, "classic"), (0.63, 0.44, "double"),
        (0.37, 0.68, "raspberry"), (0.63, 0.66, "caramel"),
    ]:
        spr, a = cookie_sprite(
            FLAVOURS[flavour], radius, rng, DAY, squash=squash, thickness=radius * 0.10, detail=0.9
        )
        sh, sw = a.shape
        x0p = int(W * cxr - sw / 2)
        y0p = int(H * cyr - sprite_center(radius, squash))
        canvas = np.zeros(shape, dtype=np.float32)
        y0, x0 = max(0, y0p), max(0, x0p)
        y1, x1 = min(H, y0p + sh), min(W, x0p + sw)
        if y1 > y0 and x1 > x0:
            canvas[y0:y1, x0:x1] = a[y0 - y0p : y1 - y0p, x0 - x0p : x1 - x0p]
            soft_shadow(bg, canvas, 12 * scale, 0.26, int(7 * scale))
        paste(bg, depth, spr, a, x0p, y0p, depth=0.5, shadow=0.0)

    crumbs(bg, rng, 26, (0.02, 0.04, 0.98, 0.97), 11 * scale, srgb("#b98a4e"), DAY)
    img = finish(bg, rng, exposure=1.02, bloom_amount=0.08, vig=0.18, grain=0.010, contrast=1.02)
    return img, "box.jpg"


MENU = [
    "classic", "double", "caramel", "pistachio", "oreo",
    "velvet", "white", "raspberry", "matcha",
]

JOBS: list[tuple[str, object]] = [
    ("hero", shot_hero),
    ("break", shot_break),
    ("dough", shot_dough),
    ("chocolate", shot_chocolate),
    ("tray", shot_tray),
    ("box", shot_box),
]
JOBS += [(f"menu:{s}", (lambda s=s, i=i: shot_menu(s, 300 + i))) for i, s in enumerate(MENU)]


def main(names: list[str]) -> None:
    for key, fn in JOBS:
        parts = {key, *key.split(":")}
        if names and parts.isdisjoint(names):
            continue
        print(f"· {key}")
        img, path = fn()  # type: ignore[operator]
        save(img, path)


if __name__ == "__main__":
    main(sys.argv[1:])
