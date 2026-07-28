"""Модель нью-йоркского печенья: карта высот, материалы, шейдинг."""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np
from scipy.ndimage import gaussian_filter

from engine import (
    Array,
    Rig,
    cavity_ao,
    contour_lines,
    crackle,
    coords,
    fbm,
    lerp,
    normals_from_height,
    normalize,
    ridged,
    rotated,
    rounded_box_sdf,
    shade,
    smoothstep,
)

# --------------------------------------------------------------------------
# палитры вкусов
# --------------------------------------------------------------------------


@dataclass
class Flavour:
    """Материалы одного вкуса. Цвета — линейные, не sRGB."""

    dough_pale: tuple[float, float, float]
    dough_toast: tuple[float, float, float]
    dough_edge: tuple[float, float, float]
    chunk: tuple[float, float, float]
    chunk_hi: tuple[float, float, float]
    chunk_gloss: float = 30.0
    chunk_spec: float = 0.17
    melt: tuple[float, float, float] | None = None
    melt_amount: float = 0.55
    chunk_count: int = 13
    chunk_scale: float = 1.0
    speckle: tuple[float, float, float] | None = None
    speckle_amount: float = 0.0
    crack_tint: tuple[float, float, float] | None = None
    dust: tuple[float, float, float] | None = None
    dust_amount: float = 0.0
    extras: tuple[str, ...] = field(default_factory=tuple)


def srgb(hex_str: str) -> tuple[float, float, float]:
    h = hex_str.lstrip("#")
    vals = [int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)]
    lin = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in vals]
    return (lin[0], lin[1], lin[2])


FLAVOURS: dict[str, Flavour] = {
    "classic": Flavour(
        dough_pale=srgb("#f2d3a2"),
        dough_toast=srgb("#a35c1e"),
        dough_edge=srgb("#84491b"),
        chunk=srgb("#311912"),
        chunk_hi=srgb("#5d382a"),
        melt=srgb("#3a1d0f"),
        melt_amount=0.22,
        chunk_count=30,
    ),
    "double": Flavour(
        dough_pale=srgb("#5a3527"),
        dough_toast=srgb("#3a1d14"),
        dough_edge=srgb("#22110b"),
        chunk=srgb("#1c0e0b"),
        chunk_hi=srgb("#38201a"),
        melt=srgb("#21100a"),
        melt_amount=0.34,
        chunk_count=32,
        crack_tint=srgb("#7a4c33"),
    ),
    "caramel": Flavour(
        dough_pale=srgb("#eec284"),
        dough_toast=srgb("#c07d34"),
        dough_edge=srgb("#8f4f1c"),
        chunk=srgb("#2a1712"),
        chunk_hi=srgb("#4a2b1f"),
        melt=srgb("#7d4718"),
        melt_amount=0.40,
        chunk_count=20,
        speckle=srgb("#f6efe2"),
        speckle_amount=0.55,
        extras=("caramel_pool",),
    ),
    "pistachio": Flavour(
        dough_pale=srgb("#ecca8d"),
        dough_toast=srgb("#c08b45"),
        dough_edge=srgb("#8d5a24"),
        chunk=srgb("#ab9166"),
        chunk_hi=srgb("#c4ac81"),
        chunk_gloss=34.0,
        chunk_spec=0.16,
        melt=srgb("#d3bf98"),
        melt_amount=0.18,
        chunk_count=18,
        chunk_scale=0.66,
        extras=("pistachio",),
    ),
    "oreo": Flavour(
        dough_pale=srgb("#e6c493"),
        dough_toast=srgb("#b58248"),
        dough_edge=srgb("#87531f"),
        chunk=srgb("#b3a481"),
        chunk_hi=srgb("#c9bb9b"),
        chunk_gloss=30.0,
        chunk_spec=0.14,
        melt=None,
        chunk_count=16,
        chunk_scale=0.62,
        extras=("oreo",),
    ),
    "velvet": Flavour(
        dough_pale=srgb("#a3261f"),
        dough_toast=srgb("#7c1712"),
        dough_edge=srgb("#4d0d0a"),
        chunk=srgb("#b5a684"),
        chunk_hi=srgb("#cabd9c"),
        chunk_gloss=32.0,
        chunk_spec=0.15,
        melt=srgb("#d8c9a9"),
        melt_amount=0.16,
        chunk_count=24,
        chunk_scale=0.62,
    ),
    "white": Flavour(
        dough_pale=srgb("#edcb92"),
        dough_toast=srgb("#c28c4b"),
        dough_edge=srgb("#8e5a24"),
        chunk=srgb("#ad9160"),
        chunk_hi=srgb("#c7ae82"),
        chunk_gloss=42.0,
        chunk_spec=0.20,
        melt=srgb("#d6bf92"),
        melt_amount=0.22,
        chunk_count=26,
        chunk_scale=0.70,
    ),
    "raspberry": Flavour(
        dough_pale=srgb("#e8c28a"),
        dough_toast=srgb("#bb7f3f"),
        dough_edge=srgb("#8a5220"),
        chunk=srgb("#4e0a1a"),
        chunk_hi=srgb("#79152a"),
        chunk_gloss=54.0,
        chunk_spec=0.26,
        melt=srgb("#5c0d1f"),
        melt_amount=0.30,
        chunk_count=20,
        chunk_scale=0.78,
        extras=("berry",),
    ),
    "matcha": Flavour(
        dough_pale=srgb("#c3c48d"),
        dough_toast=srgb("#95a061"),
        dough_edge=srgb("#6d7740"),
        chunk=srgb("#b0a479"),
        chunk_hi=srgb("#c8bd98"),
        chunk_gloss=36.0,
        chunk_spec=0.17,
        melt=srgb("#d5c9a1"),
        melt_amount=0.16,
        chunk_count=24,
        chunk_scale=0.66,
        dust=srgb("#9aa85a"),
        dust_amount=0.35,
    ),
}


# --------------------------------------------------------------------------
# сборка печенья
# --------------------------------------------------------------------------


@dataclass
class CookieLayers:
    alpha: Array
    height: Array
    albedo: Array
    gloss: Array
    spec: Array
    sss: Array
    top_mask: Array


def build_cookie(
    h: int,
    w: int,
    cx: float,
    cy: float,
    radius: float,
    flavour: Flavour,
    rng: np.random.Generator,
    *,
    squash: float = 1.0,
    thickness: float = 0.0,
    seed_rot: float = 0.0,
    detail: float = 1.0,
    broken: bool = False,
) -> CookieLayers:
    """
    squash=1 — вид сверху; 0.55..0.7 — три четверти.
    thickness — высота бортика на экране (px), видна при squash<1.
    """
    x, y = coords(h, w)
    u = (x - cx) / radius
    v = (y - cy) / (radius * squash)
    r = np.sqrt(u * u + v * v)
    theta = np.arctan2(v, u) + seed_rot
    shape = (h, w)
    aa = 1.5 / radius

    # Край: печенье растекается, но остаётся круглым — лёгкие доли, без «амёбы».
    p = rng.random(6) * 6.283
    r_edge = (
        1.0
        + 0.0125 * np.sin(theta * 3.0 + p[0])
        + 0.0085 * np.sin(theta * 5.0 + p[1])
        + 0.0055 * np.sin(theta * 8.0 + p[2])
        + 0.0035 * np.sin(theta * 13.0 + p[3])
        + 0.0022 * np.sin(theta * 21.0 + p[4])
    )
    if broken:
        d = (theta - 0.9 + np.pi) % (2 * np.pi) - np.pi
        r_edge = r_edge - 0.16 * np.exp(-(d**2) / 0.06)

    top = 1.0 - smoothstep(r_edge - aa, r_edge + aa, r)
    rn = r / np.maximum(r_edge, 1e-6)

    # ---------------- рельеф теста ----------------------------------------
    # Толстый диск: плоская макушка, быстрый завал к бортику.
    dome = smoothstep(1.0, 0.80, rn) * 0.55 + np.power(
        np.clip(1.0 - rn**2, 0.0, 1.0), 0.5
    ) * 0.45

    macro = fbm(shape, rng, octaves=3, res=max(3, int(3 * detail))) - 0.5
    mid = fbm(shape, rng, octaves=4, res=max(5, int(8 * detail))) - 0.5
    crag = ridged(shape, rng, octaves=4, res=max(9, int(18 * detail)))
    micro = fbm(shape, rng, octaves=4, res=max(24, int(52 * detail))) - 0.5

    grit = fbm(shape, rng, octaves=3, res=max(60, int(105 * detail))) - 0.5

    dough = dome * 1.00
    dough += macro * 0.52
    dough += mid * 0.34
    dough += (crag - 0.5) * 0.38
    dough += micro * 0.20
    dough += grit * 0.115

    # Кратеры от пузырей воздуха.
    bubbles = smoothstep(0.68, 0.90, fbm(shape, rng, octaves=3, res=int(20 * detail)))
    dough -= bubbles * 0.16

    # ---------------- трещины корочки -------------------------------------
    edge_a, cell_a = crackle(shape, rng, count=int(26 * detail) + 8, warp=0.055)
    edge_b, cell_b = crackle(shape, rng, count=int(78 * detail) + 20, warp=0.030)
    cracks = 1.0 - smoothstep(0.0, 0.026, edge_a)
    cracks = np.maximum(cracks * 1.0, (1.0 - smoothstep(0.0, 0.013, edge_b)) * 0.62)
    cracks = np.maximum(cracks, 0.45 * contour_lines(fbm(shape, rng, octaves=3, res=14), 0.5, 0.018))
    cracks *= smoothstep(1.02, 0.55, rn)
    cracks = np.clip(cracks, 0.0, 1.0) * 0.72

    # Плато между разломами — каждое чуть на своей высоте.
    dough += (cell_a - 0.5) * 0.11 + (cell_b - 0.5) * 0.05
    dough -= cracks * 0.44

    # Валики теста от руки — печенье формуют шариком, оно оседает неровно.
    for _ in range(4):
        ang = rng.random() * 2 * math.pi
        rad = math.sqrt(rng.random()) * 0.55
        bx, by = rad * math.cos(ang), rad * math.sin(ang)
        w_ = 0.30 + rng.random() * 0.28
        dough += 0.16 * np.exp(-(((u - bx) ** 2 + (v - by) ** 2) / (2 * w_ * w_)))

    # Бортик: подрумяненный валик по периметру.
    rim = smoothstep(0.72, 0.93, rn) * smoothstep(1.02, 0.92, rn)
    dough += rim * 0.10
    dough -= smoothstep(0.94, 1.0, rn) * 0.22

    # ---------------- куски шоколада --------------------------------------
    local = gaussian_filter(dough, max(2.0, radius * 0.09))
    chunk_h = np.zeros(shape, dtype=np.float32)
    chunk_a = np.zeros(shape, dtype=np.float32)
    chunk_edge = np.zeros(shape, dtype=np.float32)
    chunk_face = np.zeros(shape, dtype=np.float32)
    fracture = (fbm(shape, rng, octaves=3, res=int(26 * detail)) - 0.5) * 2.0

    placed: list[tuple[float, float, float]] = []
    tries = 0
    while len(placed) < flavour.chunk_count and tries < flavour.chunk_count * 60:
        tries += 1
        ang = rng.random() * 2 * math.pi
        rad = math.sqrt(rng.random()) * 0.86
        px, py = rad * math.cos(ang), rad * math.sin(ang)
        size = (0.042 + rng.random() ** 2.4 * 0.155) * flavour.chunk_scale
        if any(math.hypot(px - ox, py - oy) < (size + os_) * 0.90 for ox, oy, os_ in placed):
            continue
        placed.append((px, py, size))

    # Ширина фаски в единицах uv: у куска есть настоящая толщина, не наклейка.
    bevel_w = max(2.2, radius * 0.010) / radius

    for px, py, size in placed:
        rot = rng.random() * math.pi
        ru, rv = rotated(u - px, v - py, rot)
        aspect = 0.52 + rng.random() ** 1.4 * 0.95
        corner = size * (0.10 + rng.random() * 0.42)
        sd = rounded_box_sdf(ru, rv, size, size * aspect, corner)
        sd += fracture * size * (0.16 + rng.random() * 0.18)  # скол, а не штамп
        m = 1.0 - smoothstep(-aa * 0.5, aa * 1.2, sd)
        if float(m.max()) < 0.2:
            continue
        # Профиль: короткая крутая фаска, дальше плоская грань с лёгким наклоном.
        prof = smoothstep(0.0, -min(bevel_w, size * 0.55), sd)
        rise = 0.30 + rng.random() ** 1.3 * 0.46
        tilt = (rng.random() - 0.5) * ru / max(size, 1e-6)
        tilt += (rng.random() - 0.5) * rv / max(size, 1e-6)
        face = local + (rise + tilt * 0.17) * prof
        newer = m > chunk_a
        chunk_h = np.where(newer, face, chunk_h)
        chunk_a = np.maximum(chunk_a, m)
        chunk_face = np.where(newer, m * prof * (0.55 + rng.random() * 0.45), chunk_face)
        chunk_edge = np.maximum(chunk_edge, np.clip(m - prof, 0.0, 1.0))

    height = lerp(dough, chunk_h, np.clip(chunk_a, 0, 1))

    # ---------------- расплавленный шоколад -------------------------------
    halo = gaussian_filter(chunk_a, max(2.0, radius * 0.022))
    melt = np.zeros(shape, dtype=np.float32)
    if flavour.melt is not None:
        pools = smoothstep(0.70, 0.86, fbm(shape, rng, octaves=4, res=int(6 * detail)))
        melt = np.clip(np.maximum(halo * 1.20 - chunk_a * 1.10, 0.0) * 0.85 + pools * 0.08, 0.0, 1.0)
        melt *= flavour.melt_amount * smoothstep(1.0, 0.80, rn)
        melt = np.clip(melt - chunk_a, 0.0, 1.0)
        height += melt * 0.06

    height = height * top

    # ---------------- материалы -------------------------------------------
    span = float(dough.max() - dough.min())
    hnorm = np.clip((dough - dough.min()) / max(span, 1e-6), 0.0, 1.0)
    toast = np.clip(
        0.30
        + np.power(hnorm, 1.0) * 0.72
        + smoothstep(0.72, 1.02, rn) * 0.26
        + (fbm(shape, rng, octaves=4, res=int(7 * detail)) - 0.5) * 0.55,
        0.0,
        1.0,
    )
    toast = np.clip(toast - cracks * 0.75, 0.0, 1.0)  # в разломе тесто светлее

    pale = np.array(flavour.dough_pale, dtype=np.float32)
    toasted = np.array(flavour.dough_toast, dtype=np.float32)
    edge_col = np.array(flavour.dough_edge, dtype=np.float32)

    albedo = lerp(pale, toasted, toast[..., None])
    albedo = lerp(albedo, edge_col, smoothstep(0.62, 1.05, rn)[..., None] * 0.45)
    crack_col = (
        np.array(flavour.crack_tint, dtype=np.float32) if flavour.crack_tint else pale * 1.22
    )
    albedo = lerp(albedo, crack_col, cracks[..., None] * 0.42)

    blotch = fbm(shape, rng, octaves=3, res=int(4 * detail)) - 0.5
    albedo = albedo * (1.0 + blotch[..., None] * 0.30)
    crumb_fleck = fbm(shape, rng, octaves=2, res=int(150 * detail))
    albedo = albedo * (0.90 + 0.22 * crumb_fleck[..., None])
    albedo = lerp(albedo, pale * 1.35, smoothstep(0.86, 0.97, crumb_fleck)[..., None] * 0.5)

    gloss = np.full(shape, 30.0, dtype=np.float32)
    spec = 0.014 + smoothstep(0.45, 0.85, fbm(shape, rng, octaves=3, res=12)) * 0.030
    sss = np.full(shape, 0.42, dtype=np.float32) * (1.0 - cracks * 0.5)

    if flavour.speckle is not None:
        salt = fbm(shape, rng, octaves=2, res=int(110 * detail))
        grains = smoothstep(0.905, 0.960, salt) * flavour.speckle_amount
        grains *= smoothstep(1.0, 0.85, rn)
        albedo = lerp(albedo, np.array(flavour.speckle, dtype=np.float32), grains[..., None])
        height += grains * 0.05
        spec = lerp(spec, 0.30, grains)
        gloss = lerp(gloss, 90.0, grains)

    if flavour.dust is not None:
        d = smoothstep(0.42, 0.88, fbm(shape, rng, octaves=3, res=int(11 * detail)))
        d *= flavour.dust_amount
        albedo = lerp(albedo, np.array(flavour.dust, dtype=np.float32), d[..., None])

    # расплав
    if flavour.melt is not None:
        mcol = np.array(flavour.melt, dtype=np.float32)
        albedo = lerp(albedo, mcol, melt[..., None] * 0.92)
        gloss = lerp(gloss, 88.0, melt)
        spec = lerp(spec, 0.30, melt)
        sss = lerp(sss, 0.08, melt)

    # шоколад
    ccol = np.array(flavour.chunk, dtype=np.float32)
    chi = np.array(flavour.chunk_hi, dtype=np.float32)
    grain = fbm(shape, rng, octaves=3, res=int(30 * detail))
    chunk_shade = lerp(ccol, chi, (grain**1.8)[..., None] * 0.34)
    ca = np.clip(chunk_a, 0, 1)
    albedo = lerp(albedo, chunk_shade, ca[..., None])
    # скол по кромке светлее — свежий разлом какао-массы
    albedo = lerp(albedo, chi * 1.15, np.clip(chunk_edge, 0, 1)[..., None] * 0.20)
    gloss = lerp(gloss, flavour.chunk_gloss, ca)
    spec = lerp(spec, flavour.chunk_spec * (0.7 + 0.3 * chunk_face), ca)
    sss = lerp(sss, 0.04, ca)

    # ---------------- добавки по вкусам -----------------------------------
    if "pistachio" in flavour.extras:
        nuts = np.zeros(shape, dtype=np.float32)
        for _ in range(20):
            ang = rng.random() * 2 * math.pi
            rad = math.sqrt(rng.random()) * 0.86
            px, py = rad * math.cos(ang), rad * math.sin(ang)
            ru, rv = rotated(u - px, v - py, rng.random() * math.pi)
            sd = np.sqrt((ru / 0.060) ** 2 + (rv / 0.036) ** 2) - 1.0
            m = 1.0 - smoothstep(0.0, 0.22, sd)
            nuts = np.maximum(nuts, m)
            height += m * 0.17
        green = np.array(srgb("#6f8c33"), dtype=np.float32)
        skin = np.array(srgb("#8a5b3a"), dtype=np.float32)
        col = lerp(green, skin, smoothstep(0.5, 0.85, grain)[..., None]) * 0.85
        albedo = lerp(albedo, col, np.clip(nuts, 0, 1)[..., None] * 0.95)
        gloss = lerp(gloss, 36.0, nuts)
        spec = lerp(spec, 0.16, nuts)
        sss = lerp(sss, 0.25, nuts)

    if "oreo" in flavour.extras:
        for _ in range(6):
            ang = rng.random() * 2 * math.pi
            rad = math.sqrt(rng.random()) * 0.62
            px, py = rad * math.cos(ang), rad * math.sin(ang)
            size = 0.105 + rng.random() * 0.055
            rot = rng.random() * math.pi
            ru, rv = rotated(u - px, v - py, rot)
            sd = np.sqrt(ru**2 + (rv / 0.92) ** 2) - size
            sd += fracture * size * 0.22
            disc = 1.0 - smoothstep(0.0, aa * 1.4, sd)
            dark = np.array(srgb("#1f1518"), dtype=np.float32)
            cream = np.array(srgb("#c9b894"), dtype=np.float32)
            band = smoothstep(0.30, 0.40, np.abs(rv / max(size, 1e-6)))
            col = lerp(cream, dark, band[..., None])
            albedo = lerp(albedo, col, np.clip(disc, 0, 1)[..., None] * 0.97)
            height = lerp(height, local + 0.30 + rng.random() * 0.12, np.clip(disc, 0, 1))
            gloss = lerp(gloss, 30.0, disc)
            spec = lerp(spec, 0.12, disc)
            sss = lerp(sss, 0.05, disc)

    if "berry" in flavour.extras:
        for _ in range(8):
            ang = rng.random() * 2 * math.pi
            rad = math.sqrt(rng.random()) * 0.78
            px, py = rad * math.cos(ang), rad * math.sin(ang)
            size = 0.060 + rng.random() * 0.050
            cell = np.zeros(shape, dtype=np.float32)
            for _k in range(10):
                ox = px + (rng.random() - 0.5) * size * 1.9
                oy = py + (rng.random() - 0.5) * size * 1.9
                d = np.sqrt((u - ox) ** 2 + (v - oy) ** 2) - size * 0.44
                cell = np.maximum(cell, 1.0 - smoothstep(0.0, size * 0.26, d))
            col = np.array(srgb("#5b0c1c"), dtype=np.float32)
            albedo = lerp(albedo, col, np.clip(cell, 0, 1)[..., None] * 0.94)
            height += cell * 0.20
            gloss = lerp(gloss, 70.0, cell)
            spec = lerp(spec, 0.30, cell)
            sss = lerp(sss, 0.45, cell)

    if "caramel_pool" in flavour.extras:
        pool = smoothstep(0.60, 0.78, fbm(shape, rng, octaves=4, res=int(4 * detail)))
        pool *= smoothstep(1.0, 0.72, rn) * (1.0 - ca)
        col = np.array(srgb("#b6741f"), dtype=np.float32)
        albedo = lerp(albedo, col, pool[..., None] * 0.88)
        gloss = lerp(gloss, 165.0, pool)
        spec = lerp(spec, 0.72, pool)
        sss = lerp(sss, 0.30, pool)
        height += pool * 0.07

    # ---------------- бортик (три четверти) --------------------------------
    alpha = top.copy()
    side = np.zeros(shape, dtype=np.float32)
    if squash < 0.98 and thickness > 0.5:
        v2 = (y - cy - thickness) / (radius * squash)
        r2 = np.sqrt(u * u + v2 * v2)
        below = 1.0 - smoothstep(r_edge - aa, r_edge + aa, r2)
        side = np.clip(below - top, 0.0, 1.0)
        side = np.clip(side, 0.0, 1.0)
        alpha = np.clip(alpha + side, 0.0, 1.0)

        crumb = fbm(shape, rng, octaves=4, res=int(22 * detail))
        pores = smoothstep(0.66, 0.86, fbm(shape, rng, octaves=3, res=int(40 * detail)))
        wall_t = np.clip((y - cy) / max(thickness, 1e-6), 0.0, 1.0)
        wall = lerp(toasted * 1.05, edge_col * 0.80, np.clip(wall_t * 0.85 + crumb * 0.25, 0, 1)[..., None])
        wall = lerp(wall, pale * 1.05, (pores * 0.55)[..., None])
        wall_chunks = smoothstep(0.74, 0.82, fbm(shape, rng, octaves=3, res=int(15 * detail)))
        wall = lerp(wall, ccol * 0.9, wall_chunks[..., None] * 0.9)

        sm = side[..., None]
        albedo = albedo * (1 - sm) + wall * sm
        gloss = gloss * (1 - side) + lerp(34.0, flavour.chunk_gloss * 0.6, wall_chunks) * side
        spec = spec * (1 - side) + (0.035 + wall_chunks * 0.22) * side
        sss = sss * (1 - side) + 0.85 * side
        wall_h = 0.30 + crumb * 0.22 - pores * 0.14 - wall_t * 0.10
        height = height * (1 - side) + wall_h * side

    return CookieLayers(
        alpha=alpha,
        height=height,
        albedo=albedo,
        gloss=gloss,
        spec=np.asarray(spec, dtype=np.float32),
        sss=sss,
        top_mask=top,
    )


def render_cookie_layers(
    layers: CookieLayers,
    rig: Rig,
    radius: float,
    *,
    bump: float = 1.0,
    side_normal_bias: Array | None = None,
) -> Array:
    strength = radius * 0.095 * bump
    normals = normals_from_height(layers.height, strength)
    if side_normal_bias is not None:
        normals = normalize(normals + side_normal_bias)
    ao = cavity_ao(layers.height, radius=max(3.0, radius * 0.030), strength=0.95)
    ao = lerp(1.0, ao, 1.0)
    return shade(normals, layers.albedo, layers.gloss, layers.spec, rig, ao=ao, sss=layers.sss)
