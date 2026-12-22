"""Render checks: cut timing vs plan, flicker, frozen frames, contact sheets.
Usage: python check.py <video.mp4> <cuts.json> <out_dir>
"""
import json, os, subprocess, sys
import numpy as np

vid, cuts_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
W, H, FPS = 108, 192, 30
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", vid, "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
n = len(fr)
lum = fr.mean((1, 2))
mad = np.r_[0, np.abs(np.diff(fr, axis=0)).mean((1, 2))]
cuts = json.load(open(cuts_path))
plan = [round(c["s"] * FPS) for c in cuts[1:]]

# detected hard cuts: MAD spike > 3x local median and > 6
det = []
for i in range(1, n):
    lo, hi = max(1, i - 6), min(n, i + 7)
    med = np.median(np.r_[mad[lo:i], mad[i + 1:hi]])
    if mad[i] > max(6, 3 * med):
        det.append(i)
print(f"frames {n} ({n/FPS:.2f}s)")
miss = [p for p in plan if not any(abs(p - d) <= 1 for d in det)]
extra = [d for d in det if not any(abs(p - d) <= 1 for p in plan)]
print("planned cuts:", len(plan), "| detected:", len(det))
print("planned cuts not detected (soft cut, ok if similar shots):", miss)
print("UNPLANNED jumps (check these frames):", extra, [f"{d/FPS:.2f}s" for d in extra])

# flicker: a frame brighter/darker than both neighbours by > 4 levels, not at a cut
fl = [i for i in range(1, n - 1) if abs(lum[i] - (lum[i - 1] + lum[i + 1]) / 2) > 4 and not any(abs(i - p) <= 1 for p in plan)]
print("FLICKER frames:", fl[:30], [f"{i/FPS:.2f}s" for i in fl[:30]])

# frozen: identical to previous while neighbours move
fz = [i for i in range(2, n - 1) if mad[i] < 0.02 and mad[i - 1] > 0.6 and mad[i + 1] > 0.6]
print("FROZEN frames:", fz[:30])

# contact sheets every 0.5 s, 6x4 grid of 180x320 thumbs
step = FPS // 2
times = list(range(0, n, step))
per = 24
for si in range(0, len(times), per):
    chunk = times[si : si + per]
    sel = "+".join(f"eq(n\\,{i})" for i in chunk)
    name = f"{out}/sheet_{si//per:02d}.jpg"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", vid, "-vf",
                    f"select='{sel}',scale=180:320,drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':text='%{{pts\\:hms}}':x=4:y=4:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.6,tile=6x4",
                    "-vsync", "vfr", "-frames:v", "1", name], check=True)
print("sheets in", out)
