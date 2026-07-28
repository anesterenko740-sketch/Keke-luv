"""Сборка всех изображений сайта. Запуск: python3 build_assets.py [имя ...]"""

from __future__ import annotations

import base64
import io
import json
import math
import os
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from cookie import FLAVOURS, Flavour, srgb
from engine import (
    Array,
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
from scene import (
    apply_dof,
    cocoa_dust,
    cooling_rack,
    cookie_sprite,
    crumbs,
    dark_wood,
    light_surface,
    milk_glass,
    parchment,
    paste,
    resize,
    sprite_center,
    steam,
    warm_falloff,
)

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "images"))
SS = int(os.environ.get("KUKIS_SS", "2"))
RIG = Rig()


def save(img: Array, name: str, quality: int = 86) -> None:
    os.makedirs(os.path.dirname(os.path.join(OUT, name)), exist_ok=True)
    arr = to_srgb_u8(downsample(img, SS))
    Image.fromarray(arr).save(
        os.path.join(OUT, name), quality=quality, optimize=True, progressive=True, subsampling=1
    )
    print(f"  → {name}  {arr.shape[1]}×{arr.shape[0]}")


def blur_hash(img: Array, size: int = 12) -> str:
    arr = to_srgb_u8(downsample(img, SS))
    im = Image.fromarray(arr)
    im.thumbnail((size, size))
    buf = io.BytesIO()
    im.save(buf, format="JPEG", quality=40)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


# --------------------------------------------------------------------------
# базовые фактуры полного кадра (без силуэтов — самые «фотографичные» кадры)
# --------------------------------------------------------------------------


def dough_slab(h: int, w: int, rng: np.random.Generator, *, flour: float = 0.5) -> Array:
    """Макро сырого теста с кусками шоколада и мукой."""
    shape = (h, w)
    scale = w / 1400.0
    macro = fbm(shape, rng, octaves=4, res=4) - 0.5
    mid = fbm(shape, rng, octaves=4, res=11) - 0.5
    fine = ridged(shape, rng, octaves=4, res=34)
    grit = fbm(shape, rng, octaves=3, res=130) - 0.5
    height = macro * 1.10 + mid * 0.45 + (fine - 0.5) * 0.26 + grit * 0.10

    pale = np.array(srgb("#e8cfa4"), dtype=np.float32)
    warm = np.array(srgb("#c9a473"), dtype=np.float32)
    albedo = lerp(warm, pale, np.clip(fbm(shape, rng, octaves=4, res=7), 0, 1)[..., None])

    x, y = coords(h, w)
    u = x / w
    v = y / h
    chunk_a = np.zeros(shape, dtype=np.float32)
    chunk_h = np.zeros(shape, dtype=np.float32)
    fracture = (fbm(shape, rng, octaves=3, res=44) - 0.5) * 2.0
    local = gaussian_filter(height, 60 * scale)
    for _ in range(26):
        px, py = rng.random(), rng.random()
        size = (0.030 + rng.random() ** 1.4 * 0.052)
        ru, rv = rotated((u - px) * (w / h), v - py, rng.random() * math.pi)
        sd = rounded_box_sdf(ru, rv, size, size * (0.6 + rng.random() * 0.7), size * 0.14)
        sd += fracture * size * 0.18
        m = 1.0 - smoothstep(0.0, 0.0016, sd)
        prof = smoothstep(0.0, -size * 0.30, sd)
        rise = 0.55 + rng.random() * 0.55
        newer = m > chunk_a
        chunk_h = np.where(newer, local + rise * prof, chunk_h)
        chunk_a = np.maximum(chunk_a, m)
    height = lerp(height, chunk_h, chunk_a)
    choco = np.array(srgb("#2f1a13"), dtype=np.float32)
    albedo = lerp(albedo, choco, chunk_a[..., None])

    gloss = lerp(np.full(shape, 22.0, dtype=np.float32), 60.0, chunk_a)
    spec = lerp(np.full(shape, 0.030, dtype=np.float32), 0.34, chunk_a)

    dusting = smoothstep(0.55, 0.92, fbm(shape, rng, octaves=4, res=9)) * flour
    albedo = lerp(albedo, np.array(srgb("#f4ead6"), dtype=np.float32), dusting[..., None] * 0.85)
    spec = lerp(spec, 0.012, dusting)

    nrm = normals_from_height(height, 26.0 * scale)
    ao = 0.55 + 0.45 * np.clip(0.5 + (height - gaussian_filter(height, 14 * scale)) * 5.0, 0, 1)
    lit = shade(nrm, albedo, gloss, spec, RIG, ao=ao, sss=np.full(shape, 0.5, dtype=np.float32))
    return lit


def chocolate_pile(h: int, w: int, rng: np.random.Generator) -> Array:
    """Гора шоколадных сколов во весь кадр."""
    shape = (h, w)
    scale = w / 1400.0
    x, y = coords(h, w)
    u = x / w
    v = y / h
    height = (fbm(shape, rng, octaves=4, res=5) - 0.5) * 0.4
    albedo = np.tile(np.array(srgb("#1a0e0a"), dtype=np.float32), (h, w, 1))
    gloss = np.full(shape, 40.0, dtype=np.float32)
    spec = np.full(shape, 0.10, dtype=np.float32)
    fracture = (fbm(shape, rng, octaves=3, res=40) - 0.5) * 2.0

    dark = np.array(srgb("#2a1610"), dtype=np.float32)
    lightc = np.array(srgb("#4c2c1f"), dtype=np.float32)
    for i in range(90):
        px, py = rng.random(), rng.random()
        size = 0.040 + rng.random() ** 1.6 * 0.075
        ang = rng.random() * math.pi
        ru, rv = rotated((u - px) * (w / h), v - py, ang)
        sd = rounded_box_sdf(ru, rv, size, size * (0.55 + rng.random() * 0.75), size * 0.10)
        sd += fracture * size * 0.14
        m = 1.0 - smoothstep(0.0, 0.0016, sd)
        if float(m.max()) < 0.3:
            continue
        prof = smoothstep(0.0, -size * 0.22, sd)
        rise = 0.5 + rng.random() * 0.9
        tilt = (rng.random() - 0.5) * ru / size + (rng.random() - 0.5) * rv / size
        newh = height + (rise + tilt * 0.25) * prof + 0.35
        take = (m > 0.5) & (newh > height)
        height = np.where(take, newh, height)
        tone = lerp(dark, lightc, rng.random() ** 1.5)
        albedo = np.where(take[..., None], tone, albedo)
        gloss = np.where(take, 55.0 + rng.random() * 70.0, gloss)
        spec = np.where(take, 0.24 + rng.random() * 0.30, spec)

    dust = smoothstep(0.80, 0.96, fbm(shape, rng, octaves=3, res=110))
    albedo = lerp(albedo, np.array(srgb("#6a4530"), dtype=np.float32), dust[..., None] * 0.5)
    nrm = normals_from_height(height, 30.0 * scale)
    ao = 0.42 + 0.58 * np.clip(0.5 + (height - gaussian_filter(height, 16 * scale)) * 4.5, 0, 1)
    return shade(nrm, albedo, gloss, spec, RIG, ao=ao)


def butter_block(h: int, w: int, rng: np.random.Generator) -> Array:
    """Масло 82,5 %, нарезанное кубиками: у куба есть грани — он читается."""
    shape = (h, w)
    scale = w / 1400.0
    x, y = coords(h, w)
    u = x / w
    v = y / h

    board = dark_wood(h, w, rng, tone=0.72)
    board = light_surface(board, rng, w * 0.30, h * 0.06, w * 0.92)

    height = np.zeros(shape, dtype=np.float32)
    mask = np.zeros(shape, dtype=np.float32)
    top = np.zeros(shape, dtype=np.float32)
    tone = np.zeros(shape, dtype=np.float32)
    nick = (fbm(shape, rng, octaves=3, res=int(70 * scale) + 20) - 0.5) * 2.0

    cubes = [
        (0.24, 0.34, 0.085), (0.47, 0.27, 0.072), (0.70, 0.36, 0.090),
        (0.33, 0.58, 0.098), (0.60, 0.62, 0.086), (0.83, 0.66, 0.070),
        (0.15, 0.74, 0.076), (0.47, 0.86, 0.092),
    ]
    for cx_r, cy_r, size in cubes:
        ru, rv = rotated((u - cx_r) * (w / h), v - cy_r, rng.uniform(-0.35, 0.35))
        sd = rounded_box_sdf(ru, rv, size, size * rng.uniform(0.82, 1.06), size * 0.16)
        sd += nick * size * 0.055  # срез ножом слегка неровный
        m = 1.0 - smoothstep(0.0, 0.0018, sd)
        prof = smoothstep(0.0, -size * 0.26, sd)
        rise = 0.85 + rng.random() * 0.30
        newer = m > mask
        height = np.where(newer, rise * prof, height)
        top = np.where(newer, prof, top)
        tone = np.where(newer, 0.80 + rng.random() * 0.28, tone)
        mask = np.maximum(mask, m)

    # След ножа по верхней грани — тонкие параллельные борозды.
    grooves = np.sin(x / (11.0 * scale) + fbm(shape, rng, octaves=3, res=9) * 5.0)
    height += top * smoothstep(0.2, 0.9, grooves * 0.5 + 0.5) * 0.055
    height += (fbm(shape, rng, octaves=4, res=int(46 * scale) + 16) - 0.5) * 0.05 * mask
    height = gaussian_filter(height, 1.1 * scale)

    deep = np.array(srgb("#c8a044"), dtype=np.float32)
    pale = np.array(srgb("#eed693"), dtype=np.float32)
    butter = lerp(deep, pale, np.clip(tone, 0, 1)[..., None])
    butter *= (0.90 + 0.18 * fbm(shape, rng, octaves=4, res=int(26 * scale) + 10))[..., None]
    albedo = np.where(mask[..., None] > 0.5, butter, board)

    gloss = np.where(mask > 0.5, 34.0, 12.0).astype(np.float32)
    spec = np.where(mask > 0.5, 0.075, 0.022).astype(np.float32)
    sss = np.where(mask > 0.5, 1.0, 0.08).astype(np.float32)

    nrm = normals_from_height(height, 46.0 * scale)
    ao = 0.42 + 0.58 * np.clip(0.5 + (height - gaussian_filter(height, 14 * scale)) * 4.5, 0, 1)
    lit = shade(nrm, albedo, gloss, spec, RIG, ao=ao, sss=sss, sss_color=(0.95, 0.68, 0.26))

    shadow = gaussian_filter(mask, 18 * scale)
    lit *= 1.0 - np.clip(np.roll(shadow, int(14 * scale), axis=0) - mask, 0, 1)[..., None] * 0.70
    crumbs(lit, rng, 34, (0.03, 0.05, 0.97, 0.97), 12 * scale, srgb("#c9a24e"), RIG)
    return lit


def dough_balls(h: int, w: int, rng: np.random.Generator) -> Array:
    """Шарики теста на противне — кадр про 36 часов в холоде."""
    shape = (h, w)
    scale = w / 1400.0
    x, y = coords(h, w)

    tray = np.tile(np.array(srgb("#241d18"), dtype=np.float32), (h, w, 1))
    tray *= (0.70 + 0.55 * fbm(shape, rng, octaves=4, res=50))[..., None]
    bg = light_surface(tray, rng, w * 0.30, h * 0.06, w * 0.9)

    pale = np.array(srgb("#ead6ac"), dtype=np.float32)
    deep = np.array(srgb("#c4a878"), dtype=np.float32)
    choco = np.array(srgb("#2c1810"), dtype=np.float32)

    positions = []
    for cy_r, r_r, count in [(0.26, 0.098, 4), (0.58, 0.125, 3), (0.94, 0.150, 2)]:
        for i in range(count):
            cx_r = (i + 0.5) / count + (rng.random() - 0.5) * 0.10
            positions.append(
                (cx_r, cy_r + (rng.random() - 0.5) * 0.05, r_r * (0.88 + rng.random() * 0.26), 0)
            )

    for cx_r, cy_r, r_r, row in positions:
        rad = w * r_r
        n = int(rad * 2.6)
        yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
        u = (xx - n / 2) / rad
        v = (yy - n / 2) / rad
        r = np.sqrt(u * u + v * v)
        lump = (fbm((n, n), rng, octaves=4, res=6) - 0.5) * 0.16
        mask = 1.0 - smoothstep(0.94, 1.0, r + lump)
        if float(mask.max()) < 0.2:
            continue
        dome = np.sqrt(np.clip(1.0 - (r + lump) ** 2, 0.0, 1.0))
        surf = fbm((n, n), rng, octaves=4, res=20) - 0.5
        height = dome + surf * 0.11 * mask

        alb = lerp(deep, pale, np.clip(fbm((n, n), rng, octaves=3, res=9), 0, 1)[..., None])
        chunks = smoothstep(0.66, 0.76, fbm((n, n), rng, octaves=3, res=9)) * mask
        alb = lerp(alb, choco, chunks[..., None] * 0.95)
        height += chunks * 0.14

        nrm = normals_from_height(height, rad * 0.85)
        ao = 0.5 + 0.5 * np.clip(0.5 + (height - gaussian_filter(height, rad * 0.12)) * 4.0, 0, 1)
        lit = shade(
            nrm, alb,
            lerp(np.full((n, n), 16.0, dtype=np.float32), 46.0, chunks),
            lerp(np.full((n, n), 0.035, dtype=np.float32), 0.20, chunks),
            RIG, ao=ao, sss=np.full((n, n), 0.85, dtype=np.float32),
        )
        px = int(cx_r * w - n / 2)
        py = int(cy_r * h - n / 2)
        depth_stub = np.zeros(shape, dtype=np.float32)
        paste(bg, depth_stub, lit, np.clip(mask, 0, 1), px, py, depth=0.0,
              shadow=0.55, shadow_blur=rad * 0.26, shadow_offset=int(rad * 0.16))

    flour = smoothstep(0.62, 0.94, fbm(shape, rng, octaves=4, res=11))
    bg = lerp(bg, np.array(srgb("#efe4cd"), dtype=np.float32), flour[..., None] * 0.16)
    return bg


def kraft(h: int, w: int, rng: np.random.Generator) -> tuple[Array, Array]:
    shape = (h, w)
    fibre = fbm(shape, rng, octaves=4, res=120)
    blot = fbm(shape, rng, octaves=4, res=6)
    base = np.array(srgb("#b08b5c"), dtype=np.float32)
    dark = np.array(srgb("#7d5c37"), dtype=np.float32)
    col = lerp(dark, base, (blot * 0.7 + fibre * 0.3)[..., None])
    return col, fibre * 0.3 + blot * 0.4


# --------------------------------------------------------------------------
# кадры
# --------------------------------------------------------------------------


def shot_hero(seed: int = 21) -> tuple[Array, str]:
    """Стопка горячего печенья и высокий стакан холодного молока."""
    W, H = 1400 * SS, 1750 * SS
    rng = np.random.default_rng(seed)
    scale = W / 1400.0

    bg = dark_wood(H, W, rng, tone=1.0)
    bg = light_surface(bg, rng, W * 0.26, H * 0.10, W * 0.78)
    depth = np.full((H, W), 0.86, dtype=np.float32)

    # Стакан стоит чуть глубже стопки — уйдёт в лёгкий расфокус.
    gw, gh = int(W * 0.30), int(H * 0.46)
    gx, gy = int(W * 0.62), int(H * 0.145)
    gcol, ga = milk_glass(gh, gw, rng, RIG, backdrop=bg[gy : gy + gh, gx : gx + gw])
    paste(bg, depth, gcol, ga, gx, gy, depth=0.66, shadow=0.60, shadow_blur=52 * scale,
          shadow_offset=int(26 * scale))

    # Стопка: шаг по вертикали равен толщине борта, иначе печенья слипаются.
    radius = W * 0.30
    squash = 0.46
    thickness = radius * 0.42
    step = thickness * 0.86
    base_y = H * 0.615  # центр верхнего эллипса нижнего печенья
    for i in range(3):
        r_i = radius * (1.0 - i * 0.012)
        spr, a = cookie_sprite(
            FLAVOURS["classic"], r_i, rng, RIG,
            squash=squash, thickness=thickness, detail=1.0, exposure=1.0 - i * 0.03,
        )
        _sh, sw = a.shape
        paste(
            bg, depth, spr, a,
            int(W * 0.35 - sw / 2 + (i - 1) * 12 * scale),
            int(base_y - step * i - sprite_center(r_i, squash)),
            depth=0.50 - i * 0.012,
            shadow=0.72 if i == 0 else 0.34,
            shadow_blur=(38 if i == 0 else 18) * scale,
            shadow_offset=int(14 * scale),
        )

    # Печенье на переднем плане, срезанное краем кадра — даёт глубину.
    spr, a = cookie_sprite(FLAVOURS["classic"], radius * 0.92, rng, RIG, squash=0.80,
                           thickness=radius * 0.16, detail=1.0)
    sh, sw = a.shape
    paste(bg, depth, spr, a, int(-sw * 0.20), int(H * 0.80), depth=0.22,
          shadow=0.58, shadow_blur=30 * scale, shadow_offset=int(12 * scale))

    crumbs(bg, rng, 70, (0.02, 0.80, 0.98, 0.99), 22 * scale, srgb("#a8763c"), RIG)
    crumbs(bg, rng, 22, (0.04, 0.82, 0.96, 0.99), 26 * scale, srgb("#2b160e"), RIG)
    depth[int(H * 0.95) :, :] = 0.20

    st = steam(H, W, rng, cx=W * 0.34, base_y=H * 0.375, width=W * 0.075, height=H * 0.30,
               strength=0.80)
    st += steam(H, W, rng, cx=W * 0.45, base_y=H * 0.40, width=W * 0.050, height=H * 0.25,
                strength=0.55)
    bg += np.clip(st, 0, 1)[..., None] * np.array([0.50, 0.43, 0.36], dtype=np.float32)

    img = apply_dof(bg, depth, focus=0.47, aperture=1.5, max_radius=22 * scale)
    img = finish(img, rng, exposure=1.10, bloom_amount=0.20, vig=0.44, grain=0.014, contrast=1.07)
    return img, "hero.jpg"


def shot_catalog(slug: str, flavour: Flavour, seed: int) -> tuple[Array, str]:
    W, H = 1000 * SS, 1150 * SS
    rng = np.random.default_rng(seed)
    scale = W / 1000.0

    bg = dark_wood(H, W, rng, tone=1.05)
    bg = light_surface(bg, rng, W * 0.28, H * 0.18, W * 0.80)
    depth = np.full((H, W), 0.80, dtype=np.float32)

    radius = W * 0.455
    spr, a = cookie_sprite(
        flavour, radius, rng, RIG, squash=0.90, thickness=radius * 0.11, detail=1.05
    )
    sh, sw = a.shape
    paste(bg, depth, spr, a, int(W / 2 - sw / 2), int(H * 0.50 - sh / 2), depth=0.5,
          shadow=0.80, shadow_blur=42 * scale, shadow_offset=int(20 * scale))

    crumbs(bg, rng, 34, (0.02, 0.02, 0.98, 0.98), 13 * scale, srgb("#8d6435"), RIG)
    crumbs(bg, rng, 12, (0.02, 0.02, 0.98, 0.98), 15 * scale, srgb("#2b160e"), RIG)

    img = apply_dof(bg, depth, focus=0.5, aperture=1.7, max_radius=13 * scale)
    img = finish(img, rng, exposure=1.02, bloom_amount=0.14, vig=0.34, grain=0.013, contrast=1.04)
    return img, f"catalog/{slug}.jpg"


def shot_dough(seed: int = 31) -> tuple[Array, str]:
    W, H = 1400 * SS, 1000 * SS
    rng = np.random.default_rng(seed)
    img = dough_slab(H, W, rng, flour=0.55)
    depth = np.linspace(0.15, 0.85, H, dtype=np.float32)[:, None] * np.ones((1, W), dtype=np.float32)
    img = apply_dof(img, depth, focus=0.5, aperture=2.2, max_radius=22 * (W / 1400))
    img = finish(img, rng, exposure=1.30, bloom_amount=0.14, vig=0.40, grain=0.014)
    return img, "process/dough.jpg"


def shot_chocolate(seed: int = 32) -> tuple[Array, str]:
    W, H = 1400 * SS, 1000 * SS
    rng = np.random.default_rng(seed)
    img = chocolate_pile(H, W, rng)
    depth = np.linspace(0.10, 0.90, H, dtype=np.float32)[:, None] * np.ones((1, W), dtype=np.float32)
    img = apply_dof(img, depth, focus=0.48, aperture=2.4, max_radius=24 * (W / 1400))
    img = finish(img, rng, exposure=1.55, bloom_amount=0.20, vig=0.44, grain=0.015, contrast=1.10)
    return img, "process/chocolate.jpg"


def shot_butter(seed: int = 33) -> tuple[Array, str]:
    W, H = 1400 * SS, 1000 * SS
    rng = np.random.default_rng(seed)
    img = butter_block(H, W, rng)
    depth = np.linspace(0.86, 0.18, H, dtype=np.float32)[:, None] * np.ones((1, W), dtype=np.float32)
    img = apply_dof(img, depth, focus=0.52, aperture=2.2, max_radius=22 * (W / 1400))
    img = finish(img, rng, exposure=1.02, bloom_amount=0.14, vig=0.46, grain=0.014, contrast=1.10)
    return img, "process/butter.jpg"


def shot_rest(seed: int = 37) -> tuple[Array, str]:
    W, H = 1400 * SS, 1000 * SS
    rng = np.random.default_rng(seed)
    img = dough_balls(H, W, rng)
    depth = np.linspace(0.88, 0.16, H, dtype=np.float32)[:, None] * np.ones((1, W), dtype=np.float32)
    img = apply_dof(img, depth, focus=0.50, aperture=2.2, max_radius=22 * (W / 1400))
    img = finish(img, rng, exposure=1.04, bloom_amount=0.14, vig=0.48, grain=0.014, contrast=1.10)
    return img, "process/rest.jpg"


def shot_oven(seed: int = 34) -> tuple[Array, str]:
    """Противень в печи: жар из глубины, глубокая тень по краям."""
    W, H = 1400 * SS, 1000 * SS
    rng = np.random.default_rng(seed)
    scale = W / 1400.0
    x, y = coords(H, W)

    tray = np.tile(np.array(srgb("#241a15"), dtype=np.float32), (H, W, 1))
    tray *= (0.75 + 0.55 * fbm((H, W), rng, octaves=4, res=40))[..., None]
    bg = tray + warm_falloff(H, W, W * 0.5, H * 0.02, W * 0.55, (0.95, 0.42, 0.12))
    bg += warm_falloff(H, W, W * 0.5, -H * 0.15, W * 0.95, (0.55, 0.22, 0.06))
    depth = np.full((H, W), 0.55, dtype=np.float32)

    layout = [
        (0.20, 0.78, 0.30, 0.30), (0.52, 0.83, 0.31, 0.22), (0.83, 0.76, 0.29, 0.34),
        (0.31, 0.55, 0.24, 0.62), (0.66, 0.56, 0.24, 0.66), (0.49, 0.36, 0.19, 0.82),
        (0.16, 0.38, 0.17, 0.84), (0.82, 0.37, 0.17, 0.86),
    ]
    for cxr, cyr, rr, dd in layout:
        radius = W * rr * 0.5
        spr, a = cookie_sprite(
            FLAVOURS["classic"], radius, rng, RIG, squash=0.62,
            thickness=radius * 0.20, detail=0.8, exposure=0.85 + dd * 0.25
        )
        sh, sw = a.shape
        paste(bg, depth, spr, a, int(W * cxr - sw / 2), int(H * cyr - sh / 2),
              depth=dd, shadow=0.55, shadow_blur=26 * scale, shadow_offset=int(10 * scale))

    haze = gaussian_filter(fbm((H, W), rng, octaves=4, res=6), 8 * scale)
    bg += (haze[..., None] - 0.5) * np.array([0.08, 0.04, 0.02], dtype=np.float32)
    img = apply_dof(bg, depth, focus=0.58, aperture=2.6, max_radius=26 * scale)
    img = finish(img, rng, exposure=1.18, bloom_amount=0.34, vig=0.52, grain=0.016, contrast=1.12,
                 warmth=1.4)
    return img, "process/oven.jpg"


def shot_rack(seed: int = 35) -> tuple[Array, str]:
    W, H = 1400 * SS, 1000 * SS
    rng = np.random.default_rng(seed)
    scale = W / 1400.0
    bg = dark_wood(H, W, rng, tone=0.9)
    bg = light_surface(bg, rng, W * 0.3, H * 0.1, W * 0.8)
    rack_col, rack_a = cooling_rack(H, W, rng, int(34 * scale), 0.04)
    rack_sh = gaussian_filter(rack_a, 14 * scale)
    bg *= 1.0 - np.clip(np.roll(rack_sh, int(18 * scale), axis=0), 0, 1)[..., None] * 0.55
    bg = bg * (1 - rack_a[..., None]) + rack_col * rack_a[..., None]
    depth = np.full((H, W), 0.72, dtype=np.float32)

    layout = [(0.22, 0.70, 0.30, 0.42), (0.58, 0.76, 0.32, 0.36), (0.86, 0.62, 0.27, 0.48),
              (0.38, 0.44, 0.24, 0.60), (0.72, 0.40, 0.22, 0.66), (0.10, 0.42, 0.22, 0.64)]
    for cxr, cyr, rr, dd in layout:
        radius = W * rr * 0.5
        spr, a = cookie_sprite(FLAVOURS["classic"], radius, rng, RIG, squash=0.58,
                               thickness=radius * 0.22, detail=0.85)
        sh, sw = a.shape
        paste(bg, depth, spr, a, int(W * cxr - sw / 2), int(H * cyr - sh / 2), depth=dd,
              shadow=0.62, shadow_blur=26 * scale, shadow_offset=int(14 * scale))

    st = steam(H, W, rng, cx=W * 0.45, base_y=H * 0.42, width=W * 0.09, height=H * 0.40,
               strength=0.34)
    bg += st[..., None] * np.array([0.42, 0.36, 0.30], dtype=np.float32)
    crumbs(bg, rng, 60, (0.02, 0.55, 0.98, 0.99), 16 * scale, srgb("#c08c4e"), RIG)
    img = apply_dof(bg, depth, focus=0.55, aperture=2.8, max_radius=24 * scale)
    img = finish(img, rng, exposure=1.24, bloom_amount=0.20, vig=0.44, grain=0.014)
    return img, "process/rack.jpg"


def shot_packing(seed: int = 36) -> tuple[Array, str]:
    W, H = 1400 * SS, 1000 * SS
    rng = np.random.default_rng(seed)
    scale = W / 1400.0
    x, y = coords(H, W)

    board = dark_wood(H, W, rng, tone=0.85)
    board = light_surface(board, rng, W * 0.32, H * 0.14, W * 0.85)
    kcol, kh = kraft(H, W, rng)

    u = (x - W * 0.5) / (W * 0.34)
    v = (y - H * 0.56) / (H * 0.40)
    sd = rounded_box_sdf(u, v, 1.0, 1.0, 0.045)
    box = 1.0 - smoothstep(0.0, 0.005, sd)
    inner = 1.0 - smoothstep(-0.055, -0.045, sd)
    wall = np.clip(box - inner, 0, 1)

    height = box * 0.4 + wall * 1.1 + kh * 0.25
    nrm = normals_from_height(height, 20.0 * scale)
    albedo = np.where(box[..., None] > 0.5, kcol, board)
    ao = 0.55 + 0.45 * np.clip(0.5 + (height - gaussian_filter(height, 20 * scale)) * 3.0, 0, 1)
    ao *= 1.0 - inner * 0.30
    bg = shade(nrm, albedo, np.full((H, W), 18.0, dtype=np.float32),
               np.full((H, W), 0.035, dtype=np.float32), RIG, ao=ao)
    bg *= 1.0 - np.clip(np.roll(gaussian_filter(box, 34 * scale), int(24 * scale), axis=0) - box,
                        0, 1)[..., None] * 0.7
    depth = np.full((H, W), 0.62, dtype=np.float32)

    for cxr, cyr, rr, dd in [(0.37, 0.60, 0.26, 0.50), (0.63, 0.56, 0.26, 0.46),
                             (0.50, 0.78, 0.25, 0.56)]:
        radius = W * rr * 0.5
        spr, a = cookie_sprite(FLAVOURS["classic"], radius, rng, RIG, squash=0.78,
                               thickness=radius * 0.14, detail=0.9)
        sh, sw = a.shape
        paste(bg, depth, spr, a, int(W * cxr - sw / 2), int(H * cyr - sh / 2), depth=dd,
              shadow=0.60, shadow_blur=22 * scale, shadow_offset=int(10 * scale))

    crumbs(bg, rng, 40, (0.02, 0.05, 0.98, 0.98), 14 * scale, srgb("#c08c4e"), RIG)
    img = apply_dof(bg, depth, focus=0.55, aperture=2.4, max_radius=20 * scale)
    img = finish(img, rng, exposure=1.22, bloom_amount=0.16, vig=0.44, grain=0.013)
    return img, "process/packing.jpg"


def shot_about(seed: int = 41) -> tuple[Array, str]:
    """Натюрморт на пергаменте — атмосферный кадр для блока «о нас»."""
    W, H = 1400 * SS, 1050 * SS
    rng = np.random.default_rng(seed)
    scale = W / 1400.0
    pcol, ph = parchment(H, W, rng)
    nrm = normals_from_height(ph, 12.0 * scale)
    bg = shade(nrm, pcol * 0.34, np.full((H, W), 14.0, dtype=np.float32),
               np.full((H, W), 0.02, dtype=np.float32), RIG,
               sss=np.full((H, W), 0.35, dtype=np.float32))
    bg = bg * (0.16 + warm_falloff(H, W, W * 0.32, H * 0.08, W * 0.60, (1.15, 0.86, 0.58)))
    depth = np.full((H, W), 0.72, dtype=np.float32)

    for cxr, cyr, rr, dd, fl in [
        (0.27, 0.60, 0.58, 0.46, "classic"),
        (0.66, 0.42, 0.50, 0.56, "double"),
        (0.83, 0.82, 0.46, 0.36, "caramel"),
    ]:
        radius = W * rr * 0.5
        spr, a = cookie_sprite(FLAVOURS[fl], radius, rng, RIG, squash=0.64,
                               thickness=radius * 0.22, detail=1.0)
        sh, sw = a.shape
        paste(bg, depth, spr, a, int(W * cxr - sw / 2), int(H * cyr - sh / 2), depth=dd,
              shadow=0.55, shadow_blur=30 * scale, shadow_offset=int(14 * scale))

    crumbs(bg, rng, 80, (0.02, 0.05, 0.98, 0.98), 17 * scale, srgb("#9c6d33"), RIG)
    cocoa_dust(bg, rng, 0.34)
    img = apply_dof(bg, depth, focus=0.5, aperture=2.0, max_radius=20 * scale)
    img = finish(img, rng, exposure=0.92, bloom_amount=0.14, vig=0.52, grain=0.014, contrast=1.12)
    return img, "about.jpg"


def shot_gift(seed: int = 42) -> tuple[Array, str]:
    W, H = 1100 * SS, 1350 * SS
    rng = np.random.default_rng(seed)
    scale = W / 1100.0
    x, y = coords(H, W)
    board = dark_wood(H, W, rng, tone=0.8)
    board = light_surface(board, rng, W * 0.3, H * 0.12, W * 0.9)
    kcol, kh = kraft(H, W, rng)
    u = (x - W * 0.5) / (W * 0.38)
    v = (y - H * 0.55) / (H * 0.32)
    sd = rounded_box_sdf(u, v, 1.0, 1.0, 0.05)
    box = 1.0 - smoothstep(0.0, 0.005, sd)
    lid = 1.0 - smoothstep(0.0, 0.005, sd + 0.06)
    height = box * 0.5 + lid * 0.55 + kh * 0.3
    ribbon = (np.abs((x - W * 0.5) / (W * 0.055)) < 1.0).astype(np.float32) * box
    height += ribbon * 0.35
    rcol = np.array(srgb("#7d2f22"), dtype=np.float32)
    albedo = np.where(box[..., None] > 0.5, kcol, board)
    albedo = np.where(ribbon[..., None] > 0.5, rcol, albedo)
    nrm = normals_from_height(height, 18.0 * scale)
    ao = 0.55 + 0.45 * np.clip(0.5 + (height - gaussian_filter(height, 18 * scale)) * 3.0, 0, 1)
    bg = shade(nrm, albedo, lerp(np.full((H, W), 16.0, dtype=np.float32), 46.0, ribbon),
               lerp(np.full((H, W), 0.03, dtype=np.float32), 0.22, ribbon), RIG, ao=ao)
    bg *= 1.0 - np.clip(np.roll(gaussian_filter(box, 40 * scale), int(30 * scale), axis=0) - box,
                        0, 1)[..., None] * 0.75
    depth = np.full((H, W), 0.62, dtype=np.float32)
    for cxr, cyr, rr, dd, fl in [(0.30, 0.86, 0.30, 0.42, "velvet"), (0.70, 0.88, 0.30, 0.40, "white")]:
        radius = W * rr * 0.5
        spr, a = cookie_sprite(FLAVOURS[fl], radius, rng, RIG, squash=0.66,
                               thickness=radius * 0.20, detail=0.95)
        sh, sw = a.shape
        paste(bg, depth, spr, a, int(W * cxr - sw / 2), int(H * cyr - sh / 2), depth=dd,
              shadow=0.55, shadow_blur=26 * scale, shadow_offset=int(12 * scale))
    crumbs(bg, rng, 40, (0.02, 0.5, 0.98, 0.99), 14 * scale, srgb("#c08c4e"), RIG)
    img = apply_dof(bg, depth, focus=0.55, aperture=2.4, max_radius=22 * scale)
    img = finish(img, rng, exposure=1.20, bloom_amount=0.18, vig=0.46, grain=0.014)
    return img, "gift.jpg"


def shot_og(seed: int = 51) -> tuple[Array, str]:
    W, H = 1200 * SS, 630 * SS
    rng = np.random.default_rng(seed)
    scale = W / 1200.0
    bg = dark_wood(H, W, rng, tone=1.0)
    bg = light_surface(bg, rng, W * 0.30, H * 0.10, W * 0.75)
    depth = np.full((H, W), 0.85, dtype=np.float32)
    for cxr, cyr, rr, dd, fl in [
        (0.70, 0.62, 0.46, 0.50, "classic"),
        (0.90, 0.34, 0.34, 0.62, "double"),
        (0.50, 0.86, 0.34, 0.40, "caramel"),
    ]:
        radius = W * rr * 0.5
        spr, a = cookie_sprite(FLAVOURS[fl], radius, rng, RIG, squash=0.60,
                               thickness=radius * 0.24, detail=0.95)
        sh, sw = a.shape
        paste(bg, depth, spr, a, int(W * cxr - sw / 2), int(H * cyr - sh / 2), depth=dd,
              shadow=0.62, shadow_blur=34 * scale, shadow_offset=int(16 * scale))
    st = steam(H, W, rng, cx=W * 0.68, base_y=H * 0.40, width=W * 0.07, height=H * 0.40, strength=0.4)
    bg += st[..., None] * np.array([0.45, 0.38, 0.32], dtype=np.float32)
    crumbs(bg, rng, 50, (0.02, 0.6, 0.98, 0.99), 18 * scale, srgb("#c08c4e"), RIG)
    img = apply_dof(bg, depth, focus=0.5, aperture=2.6, max_radius=26 * scale)
    img = finish(img, rng, exposure=1.24, bloom_amount=0.22, vig=0.50, grain=0.013)
    return img, "og.jpg"


CATALOG = [
    ("classic", "classic", 101),
    ("double", "double", 102),
    ("caramel", "caramel", 103),
    ("pistachio", "pistachio", 104),
    ("oreo", "oreo", 105),
    ("velvet", "velvet", 106),
    ("white", "white", 107),
    ("raspberry", "raspberry", 108),
    ("matcha", "matcha", 109),
]


def build(names: list[str]) -> None:
    placeholders: dict[str, str] = {}
    jobs: list[tuple[str, callable]] = []
    jobs.append(("hero", shot_hero))
    for slug, fl, seed in CATALOG:
        jobs.append((f"catalog:{slug}", lambda s=slug, f=fl, sd=seed: shot_catalog(s, FLAVOURS[f], sd)))
    jobs += [
        ("dough", shot_dough), ("chocolate", shot_chocolate), ("butter", shot_butter),
        ("rest", shot_rest), ("oven", shot_oven), ("rack", shot_rack), ("packing", shot_packing),
        ("about", shot_about), ("gift", shot_gift), ("og", shot_og),
    ]

    ph_path = os.path.join(OUT, "placeholders.json")
    if os.path.exists(ph_path):
        placeholders = json.load(open(ph_path, encoding="utf-8"))

    for key, fn in jobs:
        parts = {key, *key.split(":")}
        if names and parts.isdisjoint(names):
            continue
        print(f"· {key}")
        img, path = fn()
        save(img, path)
        placeholders[path] = blur_hash(img)

    os.makedirs(OUT, exist_ok=True)
    with open(ph_path, "w", encoding="utf-8") as fh:
        json.dump(placeholders, fh, ensure_ascii=False, indent=2, sort_keys=True)
    print("placeholders.json обновлён")


if __name__ == "__main__":
    build(sys.argv[1:])
