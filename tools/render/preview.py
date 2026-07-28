"""Быстрый предпросмотр одного печенья — для визуальной отладки."""

from __future__ import annotations

import sys

import numpy as np
from PIL import Image

from cookie import FLAVOURS, build_cookie, render_cookie_layers
from engine import Rig, downsample, finish, gaussian_filter, over, to_srgb_u8


def main() -> None:
    name = sys.argv[1] if len(sys.argv) > 1 else "classic"
    ss = 2
    W, H = 800 * ss, 800 * ss
    rng = np.random.default_rng(7)
    rig = Rig()

    bg = np.zeros((H, W, 3), dtype=np.float32)
    bg += np.array([0.020, 0.013, 0.009], dtype=np.float32)
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    glow = np.exp(-(((x - W * 0.34) ** 2 + (y - H * 0.28) ** 2) / (2 * (W * 0.55) ** 2)))
    bg += glow[..., None] * np.array([0.10, 0.062, 0.034], dtype=np.float32)

    radius = W * 0.34
    cx, cy = W * 0.5, H * 0.47
    layers = build_cookie(
        H, W, cx, cy, radius, FLAVOURS[name], rng, squash=0.62, thickness=radius * 0.20
    )
    lit = render_cookie_layers(layers, rig, radius)

    shadow = gaussian_filter(layers.alpha, radius * 0.14)
    bg = bg * (1.0 - np.clip(shadow, 0, 1)[..., None] * 0.85)
    img = over(bg, lit, np.clip(layers.alpha, 0, 1))

    img = finish(img, rng, exposure=1.20, bloom_amount=0.16)
    out = to_srgb_u8(downsample(img, ss))
    Image.fromarray(out).save(f"/tmp/claude-0/preview_{name}.png")
    print("saved", name)


if __name__ == "__main__":
    main()
