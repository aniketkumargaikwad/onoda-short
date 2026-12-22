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


def crack(d=0.9):  # rifle shot with a jungle tail
    t = t_(d); x = noise(d) * env(len(t), 0.0004, 0.022) * 1.6 + lp(noise(d), 500) * env(len(t), 0.001, 0.09) * 2.4
    x += np.sin(2 * np.pi * (120 - 60 * t) * t) * env(len(t), 0.001, 0.07) * 1.2
    for k, g in [(0.11, 0.3), (0.23, 0.18), (0.37, 0.1)]:
        a = int(k * SR); e = bp(noise(d - k), 300, 1800) * env(int((d - k) * SR), 0.012, 0.1); x[a:a + len(e)] += e[: len(x) - a] * g
    return fade(x, 0.0002, 0.1)
def coconut(d=0.35):
    t = t_(d); x = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / q) for f, a, q in [(410, 1, 0.045), (690, 0.6, 0.03), (1130, 0.3, 0.018)]); return fade(x + lp(noise(d), 900) * env(len(t), 0.001, 0.02) * 0.6, 0.0005)
def splash_(d=0.8):
    t = t_(d); return fade(bp(noise(d), 500, 6000) * np.minimum(1, t / 0.02) * np.exp(-t / 0.2) + lp(noise(d), 500) * np.exp(-t / 0.08) * 0.7)
def thunder(d=2.4):
    t = t_(d); r = np.abs(lp(noise(d), 7)) * 9; return fade(lp(noise(d), 190) * (0.4 + r) * np.minimum(1, t / 0.05) * np.exp(-t / 0.75) + bp(noise(d), 200, 1400) * env(len(t), 0.004, 0.09) * 0.5, 0.004, 0.4)
def flare(d=0.9):  # fire whoomph + crackle
    t = t_(d); x = lp(noise(d), 700) * np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.7 * np.exp(-t / 0.35) * 1.6; return fade(x + crumple(d)[: len(t)] * 0.5)
def shutter(d=0.24):
    x = np.zeros(int(d * SR));
    for k, g in [(0, 1), (0.075, 0.7)]:
        a = int(k * SR); e = hp(noise(0.03), 1800) * env(int(0.03 * SR), 0.0005, 0.006); x[a:a + len(e)] += e * g
    return fade(x, 0.0005)
def cloth(d=0.4):
    t = t_(d); return fade(bp(noise(d), 350, 2600) * (0.4 + np.abs(np.sin(2 * np.pi * 11 * t))) * np.sin(np.pi * t / d) ** 1.4)
def boing(d=0.5):
    t = t_(d); f = 210 + 130 * np.exp(-t / 0.12) * np.cos(2 * np.pi * 13 * t); return fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.004, 0.16))
def bugs(d=0.8):
    t = t_(d); f = 620 + 60 * np.sin(2 * np.pi * 5 * t) + 25 * np.sin(2 * np.pi * 23 * t); q = 2 * np.pi * np.cumsum(f) / SR; return fade((np.sin(q) + 0.5 * np.sin(2 * q) + 0.3 * np.sin(3 * q)) * np.sin(np.pi * t / d) * 0.6)
def cheer(d=1.1):  # small street murmur: many breathy formants, no words
    t = t_(d); x = np.zeros(len(t))
    for i in range(14):
        f0 = rs.uniform(120, 290) * (1 + 0.1 * np.sin(2 * np.pi * rs.uniform(2, 5) * t + i)); q = 2 * np.pi * np.cumsum(f0) / SR; x += bp(2 * ((q / (2 * np.pi)) % 1) - 1, rs.uniform(450, 700), rs.uniform(900, 1700)) * np.exp(-((t - rs.uniform(0.2, 0.7)) / 0.3) ** 2)
    return fade(x, 0.05, 0.2)
def birds(d=1.2):  # startled flock: wing beats
    t = t_(d); x = np.zeros(len(t))
    for i in range(7): x += bp(noise(d), 700, 3200) * np.maximum(0, np.sin(2 * np.pi * rs.uniform(9, 14) * t + i)) ** 3 * np.exp(-((t - rs.uniform(0.15, 0.6)) / 0.35) ** 2)
    return fade(x, 0.02, 0.2)
def bell_(d=1.3):
    t = t_(d); return fade(sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / q) for f, a, q in [(1568, 1, 0.4), (3140, 0.4, 0.22), (4720, 0.18, 0.12)]) * np.minimum(1, t / 0.002), 0.001, 0.2)
def oars(d=0.6):
    t = t_(d); return fade(splash_(d) * 0.5 + bp(noise(d), 180, 700) * np.sin(np.pi * t / d) ** 2)

def boom(d=1.5):  # shell burst: crack, chest-deep thump, falling earth
    t = t_(d); x = np.sin(2 * np.pi * np.cumsum(38 + 70 * np.exp(-t / 0.07)) / SR) * np.exp(-t / 0.3) * 1.5 + lp(noise(d), 260) * np.exp(-t / 0.35) * 2.2 + bp(noise(d), 300, 3000) * env(len(t), 0.0008, 0.06) * 1.3
    x += hp(noise(d), 1400) * np.abs(lp(noise(d), 22)) * 5 * np.exp(-((t - 0.55) / 0.3) ** 2) * 0.35
    return fade(np.tanh(x * 1.3), 0.0004, 0.25)
def ricochet(d=0.32):
    t = t_(d); f = 3400 * np.exp(-t / 0.35) + 60 * np.sin(2 * np.pi * 38 * t); return fade((np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.7 + bp(noise(d), 2500, 8000) * 0.4) * np.sin(np.pi * t / d) ** 0.7 * np.exp(-t / 0.16))
def roar(d=1.25):  # crowd of men charging, wordless
    t = t_(d); x = np.zeros(len(t))
    for i in range(16):
        f0 = rs.uniform(120, 235) * (1 + 0.12 * np.minimum(1, t / 0.3) + 0.02 * np.sin(2 * np.pi * rs.uniform(4, 8) * t + i)); q = np.cumsum(f0) / SR + rs.uniform(); x += bp(2 * (q % 1) - 1, rs.uniform(500, 750), rs.uniform(1100, 1900)) * rs.uniform(0.6, 1)
    return fade((x + bp(noise(d), 700, 2600) * 1.4) * np.minimum(1, t / 0.05) * np.minimum(1, (d - t) / 0.12), 0.01, 0.1)
def corkpop(d=0.3):
    t = t_(d); return fade(np.sin(2 * np.pi * np.cumsum(260 + 900 * np.exp(-t / 0.02)) / SR) * env(len(t), 0.0008, 0.05) * 1.4 + bp(noise(d), 600, 3500) * env(len(t), 0.0008, 0.02), 0.0004)
def ratchet(d=1.36):  # the year wheels spinning, slowing to a stop
    x = np.zeros(int(d * SR)); k = 0.0
    for i in range(29):
        a = int(k * SR); e = (bp(noise(0.03), 1200, 5200) + 0.8 * np.sin(2 * np.pi * (820 + 14 * i) * t_(0.03))) * env(int(0.03 * SR), 0.0006, 0.007)
        if a + len(e) < len(x): x[a:a + len(e)] += e
        k += d / 29.6
    return fade(x)
def skid(d=0.42):
    t = t_(d); return fade(bp(noise(d), 500, 2600) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 31 * t))) * np.minimum(1, t / 0.02) * np.exp(-t / 0.15))
def chirp(d=0.5):
    t = t_(d); x = np.zeros(len(t))
    for k in (0.0, 0.14, 0.24):
        u = t - k; m = (u >= 0) & (u < 0.085); f = 3300 + 1500 * np.sin(np.pi * np.clip(u / 0.085, 0, 1)); x += np.where(m, np.sin(2 * np.pi * f * u) * np.sin(np.pi * np.clip(u / 0.085, 0, 1)), 0)
    return fade(x)

FX = dict(boom=boom, ricochet=ricochet, roar=roar, corkpop=corkpop, ratchet=ratchet, skid=skid, chirp=chirp, crack=crack, coconut=coconut, splash=splash_, thunder=thunder, flare=flare, shutter=shutter, cloth=cloth, boing=boing, bugs=bugs, cheer=cheer, birds=birds, bell=bell_, oars=oars, whoosh=whoosh, swish=swish, pop=pop, rustle=rustle, paper=paper, flutter=flutter, scribble=scribble, slap=slap,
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


def bed_fire(d):
    x = bed_jungle(d) * 0.35 + lp(noise(d), 260) * 0.5
    for _ in range(int(d * 13)):
        a = int(rs.uniform(0, d - 0.03) * SR); n = int(rs.uniform(0.002, 0.012) * SR); x[a:a + n] += hp(noise(n / SR + 0.001)[:n], 1500) * rs.uniform(0.5, 2.2) * np.linspace(1, 0, n)
    cr = np.sin(2 * np.pi * 4100 * t_(d)) * (np.sin(2 * np.pi * 27 * t_(d)) > 0.4) * (np.sin(2 * np.pi * 1.1 * t_(d)) > 0) * 0.07
    return x + cr[: len(x)]
def bed_storm(d):
    t = t_(d); return bp(noise(d), 900, 9000) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.7 * t)) * 0.55 + lp(noise(d), 240) * 0.9
def bed_street(d):
    t = t_(d); x = lp(noise(d), 420) * 0.6
    for k in np.arange(0.1, d, 0.42):
        a = int(k * SR); e = bp(noise(0.06), 600, 1800) * env(int(0.06 * SR), 0.001, 0.012); x[a:a + len(e)] += (e * 0.9)[: max(0, len(x) - a)]
    return x
def bed_clock(d):
    x = bed_shop(d)
    for k in np.arange(0.2, d, 0.5):
        a = int(k * SR); e = bp(noise(0.03), 1800, 5200) * env(int(0.03 * SR), 0.0005, 0.005); x[a:a + len(e)] += (e * 1.4)[: max(0, len(x) - a)]
    return x

def bed_war(d):  # distant guns that die away when the flag drops, then open air
    t = t_(d); k = 1 / (1 + np.exp((t - 1.36) / 0.035)); return (lp(noise(d), 150) * 2.0 + bp(noise(d), 200, 900) * 0.5) * (0.35 + 0.65 * np.abs(lp(noise(d), 9)) * 9) * k + bed_jungle(d) * 0.45 * (1 - k)

BEDS = dict(war=bed_war, fire=bed_fire, storm=bed_storm, street=bed_street, jungle=bed_jungle, sea=bed_sea, room=bed_room, night=bed_night, shop=bed_clock)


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
        seg = seg / (np.sqrt(np.mean(seg ** 2)) + 1e-9) * vr * 10 ** ((-18 if c['bed'] == 'war' else -14) / 20)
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
