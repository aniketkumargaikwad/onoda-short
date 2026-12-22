"""Synthesise every sound effect and ambience bed for the Onoda short, then mix.

No sample library: each sound is generated from noise and oscillators, so nothing
here comes from a third party. Rules (Ricks-clips house style):
  * the voice is the master and is never edited (gain only, at export)
  * each SFX cue: active RMS = 0.30 x the voice's active RMS
  * every cue starts on the frame its action appears on screen (times from the scene code)
  * whooshes only on scene cuts, starting 0.12 s before the cut
  * one continuous ambience bed ~14 dB under the voice, crossfading at cuts
Usage: python sfx.py <project_root>
"""
import json, sys
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

SR = 48000
ROOT = sys.argv[1]
rs = np.random.default_rng(7)


def t_(d):
    return np.arange(int(d * SR)) / SR


def noise(d):
    return rs.standard_normal(int(d * SR))


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], btype="band", fs=SR, output="sos"), x)


def lp(x, f, order=2):
    return sosfilt(butter(order, f, btype="low", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return sosfilt(butter(order, f, btype="high", fs=SR, output="sos"), x)


def env(n, a=0.01, r=0.2, shape=1.0):
    """attack/decay envelope over n samples"""
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / max(r, 1e-4))
    return e ** shape


def sweep_bp(x, f0, f1, q=1.2, blocks=48):
    """band-pass whose centre glides f0 -> f1 (block-wise with crossfades)"""
    out = np.zeros_like(x)
    n = len(x)
    edges = np.linspace(0, n, blocks + 1).astype(int)
    win = np.hanning(2 * (edges[1] - edges[0]) + 2)
    for i in range(blocks):
        fc = f0 * (f1 / f0) ** (i / (blocks - 1))
        lo, hi = fc / (1 + 1 / q), fc * (1 + 1 / q)
        a, b = max(0, edges[i] - (edges[1] - edges[0])), min(n, edges[i + 1] + (edges[1] - edges[0]))
        seg = bp(x[a:b], max(30, lo), min(SR / 2 - 100, hi))
        w = np.hanning(len(seg))
        out[a:b] += seg * w
    return out


def fade(x, fi=0.005, fo=0.03):
    n = len(x)
    a, b = int(fi * SR), int(fo * SR)
    if a:
        x[:a] *= np.linspace(0, 1, a)
    if b:
        x[-b:] *= np.linspace(1, 0, b)
    return x


# ---------- effects ----------
def whoosh(d=0.5):
    x = sweep_bp(noise(d), 250, 2600, q=1.6)
    t = t_(d)
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2.2
    return fade(x * e)


def swish(d=0.26):
    x = sweep_bp(noise(d), 900, 3800, q=2)
    t = t_(d)
    return fade(x * np.sin(np.pi * t / d) ** 2)


def pop(d=0.14):
    t = t_(d)
    f = 480 + 700 * (t / d) ** 0.6
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * env(len(t), 0.003, 0.05)
    x[: int(0.004 * SR)] += hp(noise(0.004), 2000) * 0.3
    return fade(x)


def rustle(d=0.7):
    x = bp(noise(d), 1800, 7000)
    am = np.abs(lp(noise(d), 18)) * 6
    t = t_(d)
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.8
    return fade(x * am * e)


def paper(d=0.35):
    x = hp(noise(d), 1500)
    am = 0.4 + np.abs(lp(noise(d), 30)) * 5
    return fade(x * am * env(int(d * SR), 0.01, 0.12))


def flutter(d=1.3):
    t = t_(d)
    x = hp(noise(d), 1200)
    am = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * (14 + 3 * np.sin(t * 5)) * t))
    e = np.minimum(1, t / 0.1) * np.exp(-t / 0.8)
    return fade(x * am * e)


def scribble(d=0.55):
    t = t_(d)
    x = bp(noise(d), 1200, 4500)
    am = (0.5 + 0.5 * np.sin(2 * np.pi * 9 * t)) ** 2
    return fade(x * am * np.minimum(1, t / 0.03) * np.exp(-t / 0.5))


def slap(d=0.32):
    t = t_(d)
    x = hp(noise(d), 600) * env(len(t), 0.001, 0.03)
    x += np.sin(2 * np.pi * 110 * t) * env(len(t), 0.002, 0.08) * 0.9
    return fade(x)


def stamp(d=0.4):
    t = t_(d)
    x = np.sin(2 * np.pi * (95 - 30 * t / d) * t) * env(len(t), 0.002, 0.09)
    x += hp(noise(d), 1500) * env(len(t), 0.001, 0.015) * 0.7
    x += bp(noise(d), 300, 1200) * env(len(t), 0.001, 0.04) * 0.4
    return fade(x)


def thud(d=0.55):
    t = t_(d)
    f = 70 - 25 * (t / d)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.003, 0.14)
    x += lp(noise(d), 400) * env(len(t), 0.002, 0.09) * 0.8
    return fade(x)


def dong(d=1.8):
    t = t_(d)
    x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / dec) for f, a, dec in [(98, 1, 0.9), (196, 0.5, 0.6), (262, 0.35, 0.5), (377, 0.2, 0.35)])
    return fade(x * np.minimum(1, t / 0.004), 0.004, 0.2)


def plane(d=2.2):
    t = t_(d)
    pitch = 1.15 - 0.3 * (t / d)
    f = 85 * pitch
    ph = 2 * np.pi * np.cumsum(f) / SR
    saw = 2 * ((ph / (2 * np.pi)) % 1) - 1
    am = 0.6 + 0.4 * np.sin(2 * np.pi * 26 * pitch * t)
    x = lp(saw * am, 900) + lp(noise(d), 500) * 0.25
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.2
    return fade(x * e, 0.05, 0.2)


def steps(d=1.0, n=3, gap=0.31):
    out = np.zeros(int(d * SR))
    for i in range(n):
        s = int(i * gap * SR)
        st = lp(noise(0.12), 900) * env(int(0.12 * SR), 0.003, 0.03)
        out[s : s + len(st)] += st
    return fade(out)


def hop(d=0.3):
    t = t_(d)
    f = 300 + 500 * (t / d) + 30 * np.sin(2 * np.pi * 25 * t)
    return fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.005, 0.12))


def clack(d=0.3):
    t = t_(d)
    x = (np.sin(2 * np.pi * 920 * t) * 0.8 + np.sin(2 * np.pi * 1430 * t) * 0.5) * env(len(t), 0.001, 0.035)
    x += hp(noise(d), 2500) * env(len(t), 0.0005, 0.006)
    x2 = np.roll(x, int(0.045 * SR)) * 0.6
    x2[: int(0.045 * SR)] = 0
    return fade(x + x2)


def sparkle(d=0.9):
    t = t_(d)
    x = np.zeros_like(t)
    for i, f in enumerate([2637, 3322, 3951, 5274]):
        s = i * 0.07
        tt = np.clip(t - s, 0, None)
        x += np.sin(2 * np.pi * f * tt) * (t >= s) * np.exp(-tt / 0.28) * 0.6
    return fade(x)


def pageflip(d=0.35):
    x = sweep_bp(noise(d), 1500, 4500, q=2)
    t = t_(d)
    return fade(x * np.sin(np.pi * t / d) ** 1.5)


def crumple(d=0.55):
    n = int(d * SR)
    x = np.zeros(n)
    for _ in range(70):
        s = rs.integers(0, n - 400)
        L = rs.integers(80, 400)
        x[s : s + L] += hp(rs.standard_normal(L), 2500) * rs.uniform(0.3, 1)
    return fade(x * env(n, 0.02, 0.3))


FX = dict(whoosh=whoosh, swish=swish, pop=pop, rustle=rustle, paper=paper, flutter=flutter, scribble=scribble, slap=slap,
          stamp=stamp, thud=thud, dong=dong, plane=plane, steps=steps, hop=hop, clack=clack, sparkle=sparkle,
          pageflip=pageflip, crumple=crumple)

# ---------- ambience beds ----------
def bed_jungle(d):
    t = t_(d)
    x = lp(noise(d), 700) * 0.6 + bp(noise(d), 2000, 5000) * 0.05
    # birds: short chirps at random times
    for _ in range(int(d / 1.6)):
        s = rs.uniform(0, d - 0.4)
        n = int(rs.uniform(0.08, 0.18) * SR)
        f0 = rs.uniform(2600, 4200)
        tt = np.arange(n) / SR
        ch = np.sin(2 * np.pi * (f0 + 1500 * np.sin(2 * np.pi * 14 * tt)) * tt) * np.sin(np.pi * tt / tt[-1]) ** 2
        for k in range(rs.integers(1, 4)):
            a = int((s + k * 0.13) * SR)
            if a + n < len(x):
                x[a : a + n] += ch * 0.25
    return x


def bed_sea(d):
    t = t_(d)
    swell = 0.55 + 0.45 * np.sin(2 * np.pi * t / 3.2) ** 2
    return lp(noise(d), 1100) * swell + bp(noise(d), 3000, 8000) * 0.05 * swell


def bed_room(d):
    t = t_(d)
    x = lp(noise(d), 300) * 0.4 + np.sin(2 * np.pi * 60 * t) * 0.03
    for k in np.arange(0.2, d, 0.5):  # slow clock tick
        a = int(k * SR)
        n = int(0.01 * SR)
        if a + n < len(x):
            x[a : a + n] += hp(noise(0.01), 3000) * 0.5
    return x


def bed_night(d):
    t = t_(d)
    x = lp(noise(d), 400) * 0.4
    cr = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 32 * t) > 0.3) * (np.sin(2 * np.pi * 1.3 * t) > -0.2) * 0.12
    return x + cr


def bed_shop(d):
    return lp(noise(d), 350) * 0.35


BEDS = dict(jungle=bed_jungle, sea=bed_sea, room=bed_room, night=bed_night, shop=bed_shop)


def active_rms(x, thr_db=-40):
    hop = int(0.02 * SR)
    fr = [x[i : i + hop] for i in range(0, len(x) - hop, hop)]
    r = np.array([np.sqrt(np.mean(f ** 2) + 1e-12) for f in fr])
    peak = r.max()
    act = r[r > peak * 10 ** (thr_db / 20)]
    return float(np.sqrt(np.mean(act ** 2)))


def main():
    voice, sr = sf.read(f"{ROOT}/source/voice.wav", dtype="float64")
    assert sr == SR
    if voice.ndim > 1:
        voice = voice.mean(1)
    N = len(voice)
    vr = active_rms(voice)
    cues = json.load(open(f"{ROOT}/work/sfx_cues.json"))
    cuts = json.load(open(f"{ROOT}/work/cuts.json"))

    sfx = np.zeros(N)
    log = []
    for c in cues:
        x = FX[c["fx"]]()
        x = x / (active_rms(x) + 1e-9) * vr * 0.30 * c.get("gain", 1.0)
        a = int(round(c["t"] * SR))
        b = min(N, a + len(x))
        if a < N:
            sfx[a:b] += x[: b - a]
        log.append((c["t"], c["fx"]))

    bed = np.zeros(N)
    xf = int(0.15 * SR)
    for c in cuts:
        a = int(c["s"] * SR)
        b = min(N, int(c["e"] * SR) + xf)
        seg = BEDS[c["bed"]]((b - a) / SR + 0.01)[: b - a]
        seg = seg / (np.sqrt(np.mean(seg ** 2)) + 1e-9) * vr * 10 ** (-14 / 20)
        if a > 0:
            seg[:xf] *= np.linspace(0, 1, xf)
        if b < N:
            seg[-xf:] *= np.linspace(1, 0, xf)
        bed[a:b] += seg
    bed[: int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(0.4 * SR):] *= np.linspace(1, 0, int(0.4 * SR))

    mix = voice + sfx + bed
    peak = np.max(np.abs(mix))
    if peak > 0.97:  # one global gain only, never per-section
        mix *= 0.97 / peak
    sf.write(f"{ROOT}/public/mix.wav", mix.astype(np.float32), SR, subtype="PCM_24")
    sf.write(f"{ROOT}/work/sfx_only.wav", sfx.astype(np.float32), SR, subtype="PCM_24")
    print(f"voice active rms {20*np.log10(vr):.1f} dBFS, cues {len(cues)}, mix peak before {20*np.log10(peak):.1f} dBFS")


if __name__ == "__main__":
    main()
