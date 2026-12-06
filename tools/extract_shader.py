#!/usr/bin/env python3
"""Sahne 2 (Mandelbrot) ve 10 (SDF) için aynı matematiği Python'da üretir.
Canvas/GLSL yok, saf numpy → hata payı sıfır. Aynı formüller JS sahnelerinde de var."""
import math
import numpy as np


def mandelbrot(w, h, t, max_it=140):
    cx, cy = -0.743643887037151, 0.131825904205330
    zoom = 2100.0 ** t
    span = 3.0 / zoom
    ar = w / h
    ys = np.linspace(-0.5, 0.5, h) * span
    xs = np.linspace(-0.5, 0.5, w) * span * ar
    C = (xs[None, :] + 1j * ys[:, None]) + complex(cx, cy)
    Z = np.zeros_like(C)
    out = np.zeros(C.shape, dtype=np.float32)
    alive = np.ones(C.shape, dtype=bool)
    for i in range(max_it):
        Z[alive] = Z[alive] * Z[alive] + C[alive]
        m = np.abs(Z) > 2.5
        newly = m & alive
        out[newly] = i
        alive &= ~m
        if not alive.any():
            break
    v = out / max_it
    r = (255 * np.power(v, .9) * (.5 + .5 * np.sin(t * 6.28 + v * 6))).astype(np.uint8)
    g = (90 + 120 * np.power(v, .7)).astype(np.uint8)
    b = (255 * np.power(v, .45)).astype(np.uint8)
    r[alive], g[alive], b[alive] = 6, 5, 14
    return np.dstack([r, g, b])


def sdf(w, h, t):
    beat = 1 + 0.16 * math.sin(t * math.pi * 2 * 4)
    shatter = 0.55 + 0.45 * math.sin(t * math.pi * 2 * 1.5)
    ar = w / h
    py = (np.linspace(0, 1, h) - .5)[:, None] * 1.5
    px = (np.linspace(0, 1, w) - .5)[None, :] * 1.5 * ar
    r = np.hypot(px, py)
    ang = np.arctan2(py, px)
    wob = 0.05 * np.sin(ang * 7 + t * 6.28 * 2) * shatter
    band = np.abs(r - (0.34 * beat + wob))
    glow = np.maximum(0, 1 - band * 9)
    ring = np.maximum(0, 1 - np.abs(r - 0.55 * beat) * 16)
    v = np.minimum(1, glow * 1.1 + ring * 0.5)
    R = (255 * v ** .8 * .55 + 12).clip(0, 255).astype(np.uint8)
    G = (255 * v ** 1.6 * .85 + 8).clip(0, 255).astype(np.uint8)
    B = (255 * v ** .5 * .95 + 22).clip(0, 255).astype(np.uint8)
    return np.dstack([R, G, B])
