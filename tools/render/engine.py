"""
Ядро процедурного рендера для фотографий «КУКИС».

Физически правдоподобный шейдинг по карте высот: диффуз Ламберта + Blinn-Phong,
экранное затенение полостей (AO), подповерхностное рассеивание для теста,
плёночный тон-маппинг, боке, зерно.

Внешние фотостоки в этом окружении недоступны, поэтому весь визуал
генерируется здесь и кладётся в public/images.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates

Array = np.ndarray

# --------------------------------------------------------------------------
# базовая математика
# --------------------------------------------------------------------------


def smoothstep(edge0: float, edge1: float, x: Array) -> Array:
    t = np.clip((x - edge0) / (edge1 - edge0 + 1e-12), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def lerp(a, b, t):
    return a + (b - a) * t


def normalize(vec: Array, axis: int = -1) -> Array:
    n = np.sqrt(np.sum(vec * vec, axis=axis, keepdims=True))
    return vec / np.maximum(n, 1e-9)


def value_noise(shape: tuple[int, int], res: int, rng: np.random.Generator) -> Array:
    """Гладкий шум: случайная сетка + бикубическая интерполяция."""
    h, w = shape
    gh = max(2, int(res * h / max(h, w)) + 1)
    gw = max(2, int(res * w / max(h, w)) + 1)
    grid = rng.random((gh + 3, gw + 3)).astype(np.float32)
    ys = np.linspace(1.0, gh, h, dtype=np.float32)
    xs = np.linspace(1.0, gw, w, dtype=np.float32)
    coords = np.stack(np.meshgrid(ys, xs, indexing="ij"))
    return map_coordinates(grid, coords, order=3, mode="reflect").astype(np.float32)


def fbm(
    shape: tuple[int, int],
    rng: np.random.Generator,
    octaves: int = 5,
    res: int = 6,
    persistence: float = 0.52,
    lacunarity: float = 2.0,
) -> Array:
    total = np.zeros(shape, dtype=np.float32)
    amp = 1.0
    norm = 0.0
    r = float(res)
    for _ in range(octaves):
        total += amp * value_noise(shape, int(round(r)), rng)
        norm += amp
        amp *= persistence
        r *= lacunarity
    out = total / norm
    lo, hi = float(out.min()), float(out.max())
    return (out - lo) / max(hi - lo, 1e-6)


def ridged(shape, rng, octaves=4, res=5) -> Array:
    n = fbm(shape, rng, octaves=octaves, res=res)
    return 1.0 - np.abs(n * 2.0 - 1.0)


def crackle(
    shape: tuple[int, int],
    rng: np.random.Generator,
    count: int = 48,
    warp: float = 0.0,
) -> tuple[Array, Array]:
    """
    Ячеистая разломная сетка (Вороной): F2-F1 даёт трещины, id ячейки — плато.
    Именно так растрескивается корочка печенья, fBm так не умеет.
    """
    h, w = shape
    s = float(min(h, w))
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    px_ = x / s
    py_ = y / s
    if warp > 0:
        px_ = px_ + (fbm(shape, rng, octaves=3, res=6) - 0.5) * warp
        py_ = py_ + (fbm(shape, rng, octaves=3, res=6) - 0.5) * warp
    pts = rng.random((count, 2)).astype(np.float32) * np.array(
        [w / s, h / s], dtype=np.float32
    )
    vals = rng.random(count).astype(np.float32)
    f1 = np.full(shape, 1e9, dtype=np.float32)
    f2 = np.full(shape, 1e9, dtype=np.float32)
    cell = np.zeros(shape, dtype=np.float32)
    for i in range(count):
        d = np.sqrt((px_ - pts[i, 0]) ** 2 + (py_ - pts[i, 1]) ** 2)
        closer = d < f1
        f2 = np.where(closer, f1, np.minimum(f2, d))
        cell = np.where(closer, vals[i], cell)
        f1 = np.where(closer, d, f1)
    return f2 - f1, cell


def contour_lines(field: Array, level: float, width: float) -> Array:
    """Тонкие линии по изолинии поля — трещины на корочке."""
    d = np.abs(field - level)
    return 1.0 - smoothstep(width * 0.35, width, d)


# --------------------------------------------------------------------------
# освещение
# --------------------------------------------------------------------------


@dataclass
class Light:
    direction: tuple[float, float, float]
    color: tuple[float, float, float]
    intensity: float = 1.0

    @property
    def vec(self) -> Array:
        v = np.array(self.direction, dtype=np.float32)
        return v / np.linalg.norm(v)


@dataclass
class Rig:
    """Тёплая студийная схема: ключ слева-сверху, заполнение, контровой."""

    key: Light = field(
        default_factory=lambda: Light((-0.44, -0.80, 0.55), (1.0, 0.835, 0.635), 1.72)
    )
    fill: Light = field(
        default_factory=lambda: Light((0.66, 0.22, 0.60), (0.66, 0.55, 0.49), 0.36)
    )
    rim: Light = field(
        default_factory=lambda: Light((0.28, 0.86, 0.14), (1.0, 0.72, 0.42), 0.55)
    )
    ambient: tuple[float, float, float] = (0.098, 0.072, 0.058)


VIEW = np.array([0.0, -0.12, 1.0], dtype=np.float32)
VIEW = VIEW / np.linalg.norm(VIEW)


def normals_from_height(height: Array, strength: float = 1.0) -> Array:
    gy, gx = np.gradient(height.astype(np.float32))
    n = np.stack(
        [-gx * strength, -gy * strength, np.ones_like(height, dtype=np.float32)],
        axis=-1,
    )
    return normalize(n)


def cavity_ao(height: Array, radius: float = 9.0, strength: float = 1.0) -> Array:
    """Дешёвое AO: сравнение высоты с её размытой версией."""
    blurred = gaussian_filter(height, radius)
    diff = (height - blurred) / (np.abs(height).max() + 1e-6)
    ao = 0.5 + 0.5 * np.tanh(diff * 13.0)
    wide = gaussian_filter(height, radius * 3.4)
    diff2 = (height - wide) / (np.abs(height).max() + 1e-6)
    ao *= 0.42 + 0.58 * np.clip(0.5 + diff2 * 6.0, 0.0, 1.0)
    return lerp(1.0, np.clip(ao, 0.0, 1.4), strength)


def shade(
    normals: Array,
    albedo: Array,
    gloss: Array,
    spec_amount: Array,
    rig: Rig,
    ao: Array | None = None,
    sss: Array | None = None,
    sss_color: tuple[float, float, float] = (0.92, 0.46, 0.20),
) -> Array:
    """Ламберт + Blinn-Phong по трём источникам."""
    out = np.zeros_like(albedo)
    amb = np.array(rig.ambient, dtype=np.float32)
    occ = ao[..., None] if ao is not None else 1.0
    out += albedo * amb * occ

    for light, is_rim in ((rig.key, False), (rig.fill, False), (rig.rim, True)):
        ldir = light.vec
        lcol = np.array(light.color, dtype=np.float32) * light.intensity
        ndl = np.sum(normals * ldir, axis=-1)
        diff = np.clip(ndl, 0.0, None)
        if is_rim:
            # контровой лижет только скользящие к камере грани
            fres = np.clip(1.0 - np.sum(normals * VIEW, axis=-1), 0.0, 1.0) ** 2.4
            diff = diff * fres * 2.1
        shadow = occ if not is_rim else 1.0
        out += albedo * (diff[..., None] * lcol) * shadow

        half = normalize(ldir + VIEW)
        ndh = np.clip(np.sum(normals * half, axis=-1), 0.0, None)
        spec = np.power(ndh, gloss) * spec_amount * np.clip(ndl * 3.0, 0.0, 1.0)
        out += (spec[..., None] * lcol) * (0.85 if not is_rim else 0.5)

    if sss is not None:
        warm = np.array(sss_color, dtype=np.float32)
        back = np.clip(np.sum(normals * rig.key.vec, axis=-1) * 0.5 + 0.5, 0.0, 1.0)
        out += (sss * back)[..., None] * warm * 0.085

    return out


# --------------------------------------------------------------------------
# пост-обработка
# --------------------------------------------------------------------------


def aces(x: Array) -> Array:
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    return np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0)


def bloom(img: Array, threshold: float = 0.86, radius: float = 26.0, amount: float = 0.30) -> Array:
    luma = img @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    mask = np.clip(luma - threshold, 0.0, None)[..., None] * img
    glow = np.stack(
        [gaussian_filter(mask[..., c], radius) for c in range(3)], axis=-1
    )
    glow += np.stack(
        [gaussian_filter(mask[..., c], radius * 0.35) for c in range(3)], axis=-1
    )
    return img + glow * amount


def grade(img: Array, warmth: float = 1.0, contrast: float = 1.06) -> Array:
    """Тёплый киношный грейд: карамель в тенях, кремовые света."""
    shadows = np.array([0.016, 0.008, 0.005], dtype=np.float32) * warmth
    hi = np.array([1.010, 0.992, 0.960], dtype=np.float32)
    img = img * lerp(np.ones(3, dtype=np.float32), hi, np.clip(img, 0, 1)) + shadows * (
        1.0 - np.clip(img, 0, 1)
    )
    mean = 0.44
    img = (img - mean) * contrast + mean
    return np.clip(img, 0.0, None)


def vignette(img: Array, amount: float = 0.30, softness: float = 0.85) -> Array:
    h, w = img.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (x - w / 2) / (w / 2)
    ny = (y - h / 2) / (h / 2)
    r = np.sqrt(nx * nx * 0.92 + ny * ny)
    v = 1.0 - amount * smoothstep(softness * 0.55, 1.45, r)
    return img * v[..., None]


def film_grain(img: Array, rng: np.random.Generator, amount: float = 0.016) -> Array:
    h, w = img.shape[:2]
    g = rng.normal(0.0, 1.0, (h, w)).astype(np.float32)
    g = gaussian_filter(g, 0.62)
    luma = img @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    weight = (0.35 + 0.65 * (1.0 - np.clip(luma, 0, 1))) * amount
    return img + (g * weight)[..., None]


def chromatic(img: Array, amount: float = 0.0012) -> Array:
    """Лёгкая продольная аберрация по краям — оптический характер."""
    if amount <= 0:
        return img
    h, w = img.shape[:2]
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = w / 2, h / 2
    out = img.copy()
    for c, k in ((0, 1.0 + amount), (2, 1.0 - amount)):
        sx = cx + (x - cx) * k
        sy = cy + (y - cy) * k
        out[..., c] = map_coordinates(
            img[..., c], np.stack([sy, sx]), order=1, mode="nearest"
        )
    return out


def depth_blur(img: Array, coc: Array, max_radius: float = 22.0, layers: int = 6) -> Array:
    """Боке через пирамиду размытий, смешанную по карте нерезкости."""
    coc = np.clip(coc, 0.0, 1.0)
    stack = [img]
    radii = [0.0]
    for i in range(1, layers):
        r = max_radius * (i / (layers - 1)) ** 1.7
        radii.append(r)
        stack.append(
            np.stack([gaussian_filter(img[..., c], r) for c in range(3)], axis=-1)
        )
    out = np.zeros_like(img)
    weight = np.zeros(img.shape[:2], dtype=np.float32)
    scaled = coc * (layers - 1)
    for i in range(layers):
        w = np.clip(1.0 - np.abs(scaled - i), 0.0, 1.0)
        out += stack[i] * w[..., None]
        weight += w
    return out / np.maximum(weight, 1e-6)[..., None]


def finish(
    img: Array,
    rng: np.random.Generator,
    *,
    exposure: float = 1.0,
    bloom_amount: float = 0.30,
    vig: float = 0.30,
    grain: float = 0.016,
    warmth: float = 1.0,
    contrast: float = 1.06,
    ca: float = 0.0010,
) -> Array:
    x = np.clip(img, 0.0, None) * exposure
    x = bloom(x, amount=bloom_amount)
    x = grade(x, warmth=warmth, contrast=contrast)
    x = vignette(x, amount=vig)
    x = aces(x)
    x = chromatic(x, ca)
    x = film_grain(x, rng, grain)
    return np.clip(x, 0.0, 1.0)


def to_srgb_u8(img: Array) -> Array:
    x = np.clip(img, 0.0, 1.0)
    srgb = np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)
    return (np.clip(srgb, 0, 1) * 255.0 + 0.5).astype(np.uint8)


def downsample(img: Array, factor: int) -> Array:
    if factor == 1:
        return img
    h, w = img.shape[:2]
    h2, w2 = h // factor, w // factor
    trimmed = img[: h2 * factor, : w2 * factor]
    if trimmed.ndim == 2:
        return trimmed.reshape(h2, factor, w2, factor).mean(axis=(1, 3))
    return trimmed.reshape(h2, factor, w2, factor, trimmed.shape[2]).mean(axis=(1, 3))


# --------------------------------------------------------------------------
# геометрические помощники
# --------------------------------------------------------------------------


def coords(h: int, w: int) -> tuple[Array, Array]:
    y, x = np.mgrid[0:h, 0:w]
    return x.astype(np.float32), y.astype(np.float32)


def rotated(u: Array, v: Array, angle: float) -> tuple[Array, Array]:
    c, s = math.cos(angle), math.sin(angle)
    return u * c - v * s, u * s + v * c


def rounded_box_sdf(u: Array, v: Array, hw: float, hh: float, r: float) -> Array:
    qx = np.abs(u) - hw + r
    qy = np.abs(v) - hh + r
    return (
        np.sqrt(np.clip(qx, 0, None) ** 2 + np.clip(qy, 0, None) ** 2)
        + np.minimum(np.maximum(qx, qy), 0.0)
        - r
    )


def over(dst: Array, src: Array, alpha: Array) -> Array:
    a = alpha[..., None]
    return dst * (1.0 - a) + src * a
