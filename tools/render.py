#!/usr/bin/env python3
"""Tüm sahneler için kısa mp4 örnekleri üretir (1080x1920, 30 fps).

Kural: video üretimi BAŞARISIZ OLSA BİLE sahneler (index.html) çalışır.
Her sahne kendi try/except'inde; biri patlarsa diğerleri devam eder.
"""
import math
import os
import subprocess
import sys
import traceback

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import extract_shader  # noqa: E402

FFMPEG = None
try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:
    FFMPEG = "ffmpeg" if subprocess.run(["which", "ffmpeg"], capture_output=True).stdout.strip() else None

W, H = 1080, 1920
FPS = 30
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "videos")

rng = np.random.default_rng(7)


# ---------- ortak yardımcılar ------------------------------------------------
def hexrgb(s):
    s = s.lstrip("#")
    return np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32)


def blend(img, color, alpha):
    c = hexrgb(color) if isinstance(color, str) else color
    img += (c - img) * alpha


def disc(img, cx, cy, r, color, feather=1.6):
    y, x = np.ogrid[:H, :W]
    d = np.hypot(x - cx, y - cy)
    a = np.clip((r + feather - d) / (2 * feather + 1e-6), 0, 1)
    blend(img, color, a[..., None] * a.max() if False else a[..., None])


def ring(img, cx, cy, r, width, color, alpha=1.0):
    y, x = np.ogrid[:H, :W]
    d = np.abs(np.hypot(x - cx, y - cy) - r)
    a = np.clip(1 - d / width, 0, 1) * alpha
    blend(img, color, a[..., None])


def rect(img, x0, y0, x1, y1, color, alpha=1.0):
    x0, y0 = max(0, int(x0)), max(0, int(y0))
    x1, y1 = min(W, int(x1)), min(H, int(y1))
    if x1 <= x0 or y1 <= y0:
        return
    c = hexrgb(color) if isinstance(color, str) else color
    img[y0:y1, x0:x1] += (c - img[y0:y1, x0:x1]) * alpha


def vignette(img, strength=0.55):
    y, x = np.ogrid[:H, :W]
    d = np.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2)) / 1.42
    m = np.clip(1 - (d ** 2) * strength, 0, 1)[..., None]
    img *= m.astype(np.float32)
    return img


def text(img, s, x, y, size=44, color="#ffffff", alpha=1.0, bold=True):
    from PIL import ImageDraw, ImageFont
    img = np.asarray(img, dtype=np.float32)
    pil = Image.fromarray(img.clip(0, 255).astype(np.uint8))
    dr = ImageDraw.Draw(pil)
    font = None
    for path in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                 "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        if os.path.exists(path):
            font = ImageFont.truetype(path, size)
            break
    if font is None:
        font = ImageFont.load_default()
    c = hexrgb(color)
    if alpha < 1:
        c = (np.array([0, 0, 0]) * (1 - alpha) + c * alpha)
    dr.text((int(x), int(y)), s, font=font, fill=tuple(int(v) for v in c))
    return np.asarray(pil).astype(np.float32)


# ---------- kaos önbelleği (tek kez hesaplanır) ------------------------------
_KAOS = {}


def _kaos_cache(n=90, steps=2601):
    if _KAOS:
        return _KAOS
    g, dt = 9.81, 0.005
    A1 = np.zeros((n, steps))
    A2 = np.zeros((n, steps))
    for c in range(n):
        a1, a2, w1, w2 = math.pi / 2 + (c - n / 2) * 1e-4, math.pi / 2 + 0.002, 0.0, 0.0
        for s in range(steps):
            A1[c, s], A2[c, s] = a1, a2
            d = a1 - a2
            den = 2 - math.cos(2 * d)
            n1 = -g * 2 * math.sin(a1) - g * math.sin(a1 - 2 * d) - 2 * math.sin(d) * (w2 * w2 + w1 * w1 * math.cos(d))
            n2 = 2 * math.sin(d) * (2 * w1 * w1 + g * 2 * math.cos(a1) + w2 * w2 * math.cos(d))
            w1 += (n1 / den) * dt
            w2 += (n2 / den) * dt
            a1 += w1 * dt
            a2 += w2 * dt
    _KAOS.update({"n": n, "steps": steps, "a1": A1, "a2": A2})
    return _KAOS


# ---------- sahneler ---------------------------------------------------------
def scene_frame(sid, t, idx):
    img = np.zeros((H, W, 3), dtype=np.float32)
    cx, cy = W / 2, H / 2

    if sid == "kacis":
        img[:] = hexrgb("#07070d")
        levels = [0.36, 0.56, 0.76, 0.96]
        R = min(W, H) * 0.42
        broken = int((t ** 1.35) * 78)
        hues = [190, 214, 238, 262]
        for k, lv in enumerate(levels):
            r = R * lv
            segs = 14
            for s in range(segs):
                if s + k * 14 < broken:
                    continue
                a0 = (s / segs) * 2 * math.pi
                a1 = ((s + 1) / segs) * 2 * math.pi
                for a in np.linspace(a0, a1, 14):
                    px, py = cx + math.cos(a) * r, cy + math.sin(a) * r
                    rect(img, px - 9, py - 9, px + 9, py + 9, "#%02x%02x%02x" % (
                        int(80 + k * 30), int(200 - k * 20), 255), 0.9)
        # top
        ang = t * 2 * math.pi * 9
        bx, by = cx + math.cos(ang) * R * 0.55 * (1 - t * 0.4), cy + math.sin(ang * 1.37) * R * 0.55 * (1 - t * 0.4)
        disc(img, bx, by, 26, "#eafcff")
        disc(img, bx, by, 46, "#7ef0ff", 1)  # hafif hale
        disc(img, bx, by, 26, "#eafcff")
        img = text(img, "KAÇIŞ", 76, 70, 46, "#8888a8")
        img = text(img, "WALLS BROKEN %03d" % broken, 76, H - 260, 40, "#7ec8ff")
        rect(img, 76, H - 190, 76 + (W - 152), H - 184, "#2a2a3a")
        rect(img, 76, H - 190, 76 + (W - 152) * min(1, broken / 78), H - 184, "#7ef0ff")

    elif sid == "fraktal":
        img = extract_shader.mandelbrot(W, H, t).astype(np.float32)
        img = text(img, "MANDELBROT", 76, 70, 46, "#6a6a90")
        img = text(img, "z \u2190 z\u00b2 + c   %d\u00d7" % int(2100 ** t), 76, H - 170, 40, "#9aa0d0")

    elif sid == "ritim":
        img[:] = hexrgb("#08060f")
        n = 12
        barw = (W * 0.8) / n
        baseY = H * 0.72
        for i in range(n):
            ph = (t * 2.2 + i / n) % 1
            hit = max(0, 1 - ph * 4)
            bh = H * (0.1 + 0.22 * hit)
            x = W * 0.1 + i * barw
            col = np.array([40 + 90 * hit, 180 + 50 * hit, 200 + 40 * hit])
            rect(img, x + 4, baseY - bh, x + barw - 4, baseY, col, 0.55 + 0.45 * hit)
        bx = W * 0.1 + (0.5 + 0.5 * math.sin(t * math.pi * 2 * 2.2)) * W * 0.8
        by = baseY - abs(math.sin(t * math.pi * 2 * 2.2)) * H * 0.1
        disc(img, bx, by, 30, "#e8fffb")
        img = text(img, "G U E S S   T H E   S O N G", 76, 70, 40, "#5a5a7a")
        img = text(img, "\u266a nota %d / 20" % (int(t * 20) + 1), 76, H - 220, 40, "#8affdd")

    elif sid == "veri":
        img[:] = hexrgb("#0a0710")
        names = ["İstanbul", "Ankara", "İzmir", "Bursa", "Antalya", "Konya"]
        series = [[1.9, 4.7, 7.3, 10.0, 13.3, 15.5, 16.0],
                  [0.65, 1.9, 2.6, 4.0, 4.8, 5.7, 5.9],
                  [0.45, 1.0, 1.8, 2.9, 3.9, 4.4, 4.5],
                  [0.15, 0.4, 0.8, 1.6, 2.6, 3.1, 3.2],
                  [0.1, 0.3, 0.6, 1.2, 2.0, 2.6, 2.7],
                  [0.4, 0.8, 1.0, 1.5, 2.0, 2.3, 2.4]]
        years = [1960, 1980, 1990, 2000, 2010, 2020, 2025]
        fi = t * 6
        i0 = min(5, int(fi))
        f = fi - i0
        vals = [(names[i], series[i][i0] + (series[i][i0 + 1] - series[i][i0]) * f) for i in range(6)]
        vals.sort(key=lambda v: -v[1])
        mx = vals[0][1]
        for i, (nm, v) in enumerate(vals):
            y = H * 0.26 + i * H * 0.105
            bw = (v / mx) * W * 0.62
            rect(img, W * 0.1, y, W * 0.1 + bw, y + H * 0.07, "#%02x%02x%02x" % (60 + i * 22, 140, 220), 0.9)
            img = text(img, nm, W * 0.105, y + 8, 40, "#ffffff")
            img = text(img, "%.1fM" % v, W * 0.72, y + 8, 34, "#c8c8e0")
        yr = int(years[min(6, i0)] + (years[min(6, i0 + 1)] - years[min(6, i0)]) * f) if i0 < 6 else years[-1]
        img = text(img, str(yr), 76, 150, 130, "#ffffff")
        img = text(img, "temsili veri · 6 il", 76, H - 200, 30, "#6a6a88")

    elif sid == "kaos":
        img[:] = hexrgb("#050509")
        tr = _kaos_cache()
        L = min(W, H) * 0.20
        cyP = H * 0.40
        f = min(1.0, t ** 1.6) * (tr["steps"] - 1)
        i0 = int(f)
        al = tr["a1"][:, i0]
        a2 = tr["a2"][:, i0]
        x1, y1 = np.sin(al), np.cos(al)
        x2, y2 = x1 + np.sin(a2), y1 + np.cos(a2)
        for c in range(tr["n"]):
            col = np.array([90 + (c % 60) * 2.6, 175, 255], dtype=np.float32)
            for k in range(1, 9):
                ff = k / 8.0
                px, py = cx + x1[c] * L * ff, cyP + y1[c] * L * ff
                rect(img, px - 2, py - 2, px + 2, py + 2, col, 0.30)
                px = cx + (x1[c] + (x2[c] - x1[c]) * ff) * L
                py = cyP + (y1[c] + (y2[c] - y1[c]) * ff) * L
                rect(img, px - 2, py - 2, px + 2, py + 2, col, 0.30)
            px2, py2 = cx + x2[c] * L, cyP + y2[c] * L
            rect(img, px2 - 6, py2 - 6, px2 + 6, py2 + 6, col, 0.95)
        disc(img, cx, cyP, 9, "#ffffff")
        img = vignette(img, 0.62)
        img = text(img, "90 SARKAÇ", 76, 70, 44, "#6a6a90")
        img = text(img, "DÜZEN" if t < 0.42 else "KAOS", 76, H - 250, 96, "#ffffff")

    elif sid == "phyllo":
        img[:] = hexrgb("#07060c")
        N = 900
        ga = math.pi * (3 - math.sqrt(5))
        cnt = int(N * min(1, t * 1.25))
        R = min(W, H) * 0.4
        for i in range(cnt):
            r = math.sqrt(i / N) * R
            a = i * ga
            px, py = cx + math.cos(a) * r, cy + math.sin(a) * r
            hue = 38 + (i / N) * 130
            c = np.array([255, 150 + 80 * (i / N), 60 + 120 * (i / N)])
            sz = 4 + 5 * (i / N)
            rect(img, px - sz, py - sz, px + sz, py + sz, c, 0.35 + 0.6 * (1 - i / N))
        img = vignette(img, 0.5)
        img = text(img, "PHYLLOTAXIS", 76, 70, 46, "#6a6a90")
        img = text(img, "\u03b8 = 137.507\u00b0", 76, H - 170, 40, "#e8d090")

    elif sid == "yikim":
        gtop, gbot = hexrgb("#141018"), hexrgb("#0a070c")
        img[:] = gtop + (gbot - gtop) * (np.arange(H) / H)[:, None, None]
        cols, rows = 9, 7
        ww, wh = W * 0.72, H * 0.46
        ox, oy = (W - ww) / 2, H * 0.28
        bw, bh = ww / cols, wh / rows
        broken = 0
        rnd = np.random.default_rng(3)
        for yy in range(rows):
            for xx in range(cols):
                brk = 0.12 + (yy / rows) * 0.62 + rnd.random() * 0.16
                if t > brk:
                    broken += 1
                    continue
                rect(img, ox + xx * bw + 2, oy + yy * bh + 2,
                     ox + (xx + 1) * bw - 2, oy + (yy + 1) * bh - 2,
                     "#%02x%02x%02x" % (120 + yy * 6, 70, 58), 0.95)
        py = 0.05 * H + (oy + wh * 0.55 - 0.05 * H) * min(1, t * 1.6)
        rect(img, ox - 30, py - 90, ox + ww + 30, py - 20, "#2b2b38")
        p = broken / (cols * rows)
        rect(img, 76, H - 260, W - 76, H - 250, "#242434")
        rect(img, 76, H - 260, 76 + (W - 152) * p, H - 250, "#ff9a5a")
        img = text(img, "YIKIM %%%d" % int(p * 100), 76, H - 210, 44, "#ffb488")

    elif sid == "olcek":
        img[:] = hexrgb("#02020a")
        st = np.random.default_rng(11)
        for _ in range(320):
            x, y = st.random() * W, st.random() * H
            img[int(y):int(y) + 3, int(x):int(x) + 3] = 200
        # erken dönemde Dünya büyük
        e = t * t * (3 - 2 * t)                     # smoothstep
        earthR = max(4.0, (min(W, H) * 0.34) * (0.0018 ** e))
        disc(img, cx, cy, earthR, "#2c6fb8", 2.5)
        if earthR > 14:
            disc(img, cx - earthR * .3, cy - earthR * .3, earthR * .55, "#4aa8ff", 2)
        ring(img, cx, cy, max(earthR * 6, min(W, H) * 0.08), 2, "#2a4a80", 0.5)
        labels = [(0.0, "DÜNYA", "0 km"), (0.35, "AY YÖRÜNGESİ", "384.400 km"),
                  (0.62, "GÜNEŞ", "149,6 milyon km"), (0.82, "VOYAGER 1", "24,5 milyar km"),
                  (0.95, "PROXIMA CENTAURI", "4,24 ışık yılı")]
        cur = labels[0]
        for L2 in labels:
            if t >= L2[0]:
                cur = L2
        img = text(img, cur[1], 76, 150, 66, "#ffffff")
        img = text(img, cur[2], 76, 250, 40, "#8cc8ff")
        rect(img, 76, H - 200, W - 76, H - 194, "#1e2438")
        rect(img, 76, H - 200, 76 + (W - 152) * t, H - 194, "#5fb2ff")

    elif sid == "akis":
        img[:] = hexrgb("#060810")
        r = np.random.default_rng(5)
        head = min(1, t * 1.1)
        for _ in range(420):
            x, y = r.random() * W, r.random() * H
            hue = r.random()
            col = np.array([50 + 130 * hue, 215, 200 + 50 * hue], dtype=np.float32)
            for _s in range(int(90 * head)):
                ang = math.sin(x * 0.0022 + y * 0.0022) * math.pi * 3
                nx, ny = x + math.cos(ang) * 2.6, y + math.sin(ang) * 2.6
                if 0 <= nx < W and 0 <= ny < H:
                    px, py = int(nx), int(ny)
                    img[py:py + 3, px:px + 3] += (col - img[py:py + 3, px:px + 3]) * 0.45
                x, y = nx, ny
        img = vignette(img, 0.45)
        img = text(img, "AKIŞ ALANI", 76, 70, 46, "#6a8a90")

    elif sid == "sdf":
        img = extract_shader.sdf(W, H, t).astype(np.float32)
        img = text(img, "SDF · RAYMARCHING", 76, 70, 40, "#5a4a6a")

    else:
        raise ValueError("bilinmeyen sahne: " + sid)

    return np.clip(img, 0, 255).astype(np.uint8)


SCENES = [
    ("kacis", 18, "Kaçış Simülasyonu"),
    ("fraktal", 30, "Sonsuz Fraktal Zoom"),
    ("ritim", 22, "Ritmik Çarpışma"),
    ("veri", 24, "Veri Yarışı"),
    ("kaos", 20, "Kaos"),
    ("phyllo", 16, "Doğanın Matematiği"),
    ("yikim", 15, "Yıkım"),
    ("olcek", 22, "Ölçek Şoku"),
    ("akis", 20, "Akış Alanı"),
    ("sdf", 14, "SDF"),
]

MAX_SEC = 6.0  # önizleme süresi
SCALE = {"fraktal": 0.62}   # ağır/yumuşak sahnelerde boyut küçültme


def write_video(sid, dur, title, out_path):
    seconds = min(MAX_SEC, dur)
    frames = int(seconds * FPS)
    ow, oh = int(W * SCALE.get(sid, 1)) // 2 * 2, int(H * SCALE.get(sid, 1)) // 2 * 2
    cmd = [FFMPEG, "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "%dx%d" % (W, H),
           "-r", str(FPS), "-i", "-", "-an", "-c:v", "libx264", "-preset", "veryfast",
           "-crf", "26", "-vf", "scale=%d:%d:flags=lanczos" % (ow, oh),
           "-pix_fmt", "yuv420p", "-movflags", "+faststart", out_path]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    for i in range(frames):
        t = i / frames
        fr = scene_frame(sid, t, i)
        if fr is None or fr.shape != (H, W, 3):
            raise RuntimeError("bozuk kare %d" % i)
        proc.stdin.write(fr.tobytes())
    proc.stdin.close()
    err = proc.stderr.read().decode()[-800:]
    if proc.wait() != 0:
        raise RuntimeError("ffmpeg: " + err)
    return frames


def save_cover(sid, t=0.32):
    fr = scene_frame(sid, t, 0)
    Image.fromarray(fr).resize((540, 960), Image.LANCZOS).save(
        os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "covers", sid + ".jpg"), quality=86)


def main():
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1] if len(sys.argv) > 1 else None
    if FFMPEG is None:
        print("ffmpeg bulunamadı — sadece kapaklar üretilecek")
    ok, fail = [], []
    for sid, dur, title in SCENES:
        if only and only != sid:
            continue
        try:
            save_cover(sid)
            if FFMPEG:
                n = write_video(sid, dur, title, os.path.join(OUT, sid + ".mp4"))
                size = os.path.getsize(os.path.join(OUT, sid + ".mp4")) / 1024
                print("OK  %-8s %5.1fs %4d kare  %6.0f KB" % (sid, min(MAX_SEC, dur), n, size))
            else:
                print("OK  %-8s kapak" % sid)
            ok.append(sid)
        except Exception as e:  # hata izolasyonu: diğer sahneler devam eder
            print("FAIL %-8s %s" % (sid, e))
            traceback.print_exc(limit=2)
            fail.append(sid)
    print("\nbasarili: %d · basarisiz: %d" % (len(ok), len(fail)))
    return 0 if not fail else 1


if __name__ == "__main__":
    sys.exit(main())
