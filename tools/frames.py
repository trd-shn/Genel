#!/usr/bin/env python3
"""Video/görselden kare çıkarır — ajanın videoyu "izlemesini" sağlar.

Kullanım:
    python3 tools/frames.py <video|gif> [--n 9] [--out kareler] [--start 0] [--dur 0]

çıktı: kareler/<ad>_01.jpg ... + her kareye ait zaman damgası listesi (stdout).
Gerçek çözünürlük ve fps de yazdırılır (tasarım için gerekli).
"""
import argparse, json, os, subprocess, sys

def ff():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        from shutil import which
        return which("ffmpeg") or "ffmpeg"

def probe(path, exe):
    p = subprocess.run([exe, "-i", path], capture_output=True, text=True)
    info = {}
    for line in p.stderr.splitlines():
        line = line.strip()
        if "Duration:" in line:
            info["duration"] = line.split("Duration:")[1].split(",")[0].strip()
        if "Video:" in line:
            for tok in line.split(","):
                tok = tok.strip()
                if "x" in tok and tok[0].isdigit() and tok.split("x")[0].isdigit():
                    info["size"] = tok.split(" ")[0]
                if tok.endswith("fps"):
                    info["fps"] = tok
        if "Audio:" in line:
            info["audio"] = True
    return info

def hhmmss(sec):
    m, s = divmod(sec, 60)
    return f"{int(m):02d}:{s:05.2f}"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--n", type=int, default=9, help="kaç kare")
    ap.add_argument("--out", default="kareler")
    ap.add_argument("--start", type=float, default=0.0)
    ap.add_argument("--dur", type=float, default=0.0, help="0 = tüm video")
    a = ap.parse_args()

    if not os.path.exists(a.video):
        sys.exit(f"dosya yok: {a.video}")
    exe = ff()
    info = probe(a.video, exe)
    os.makedirs(a.out, exist_ok=True)
    base = os.path.splitext(os.path.basename(a.video))[0].replace(" ", "_")

    # önce süreyi bul
    dur = a.dur
    if not dur and info.get("duration"):
        h, m, s = info["duration"].split(":")
        dur = int(h) * 3600 + int(m) * 60 + float(s)
    if not dur:
        dur = 10.0

    step = dur / a.n if a.n else dur
    made = []
    for i in range(a.n):
        t = a.start + i * step
        outp = os.path.join(a.out, f"{base}_{i+1:02d}.jpg")
        subprocess.run([exe, "-y", "-loglevel", "error", "-ss", str(t), "-i", a.video,
                        "-frames:v", "1", "-q:v", "3", "-vf", "scale=720:-1", outp],
                       capture_output=True)
        if os.path.exists(outp) and os.path.getsize(outp) > 0:
            made.append({"t": hhmmss(t), "path": outp, "kb": round(os.path.getsize(outp) / 1024)})

    print(json.dumps({"video": a.video, "bilgi": info, "sure_sn": round(dur, 2),
                      "kare_sayisi": len(made), "kareler": made}, indent=1, ensure_ascii=False))

if __name__ == "__main__":
    main()
