"""Align the known script (Roman Hindi tokens) to Whisper word timings.

Whisper gives Devanagari words with times; the script is known exactly. We
transliterate Whisper words crudely to Latin consonant skeletons, run a
Needleman-Wunsch alignment against the script's skeletons, keep confident
matches as anchors, and interpolate the rest by character length between
anchors (snapping into speech, never across a detected pause).
"""
import json, re, sys
from difflib import SequenceMatcher

ROOT = sys.argv[1]
dev_lines = open(f"{ROOT}/script/script.txt", encoding="utf-8").read().strip().splitlines()
rom_lines = open(f"{ROOT}/script/captions_roman.txt", encoding="utf-8").read().strip().splitlines()

tokens = []  # (roman, line_idx, sentence_end)
for li, (d, r) in enumerate(zip(dev_lines, rom_lines)):
    dt, rt = d.split(), r.split()
    assert len(dt) == len(rt), (li, len(dt), len(rt))
    for t in rt:
        tokens.append({"text": t, "line": li, "end": bool(re.search(r"[.?!]$|\.\.\.$", t)), "pause": bool(re.search(r"[,.?!]$", t))})

main = json.load(open(f"{ROOT}/work/whisper_words.json", encoding="utf-8"))
span = json.load(open(f"{ROOT}/work/span_words.json", encoding="utf-8"))
ws = [w for w in main if w["s"] < 1.9] + [w for w in span if 1.9 <= w["s"] < 10.40] + [w for w in main if 10.40 <= w["s"] < 44.1] + \
     [w for w in span if 44.1 <= w["s"] < 50.04] + [w for w in main if w["s"] >= 50.04]
ws.sort(key=lambda w: w["s"])

raw = open(f"{ROOT}/work/silences.txt").read()
SIL = list(zip([float(x) for x in re.findall(r"silence_start: ([\d.]+)", raw)],
               [float(x) for x in re.findall(r"silence_end: ([\d.]+)", raw)]))
for w in ws:  # Whisper glues pauses onto words: keep the larger speech side of any pause inside a word
    for a, b in SIL:
        if a < w["e"] and b > w["s"]:
            before, after = max(0, a - w["s"]), max(0, w["e"] - b)
            if after > before:
                w["s"] = b
            else:
                w["e"] = a

DEV = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n", "च": "ch", "छ": "ch", "ज": "j", "झ": "jh", "ञ": "n",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n", "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m", "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
    "ष": "sh", "स": "s", "ह": "h", "ड़": "d", "ढ़": "dh", "क़": "k", "ख़": "kh", "ग़": "g", "ज़": "z", "फ़": "f",
    "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ए": "e", "ऐ": "e", "ओ": "o", "औ": "o",
    "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "े": "e", "ै": "e", "ो": "o", "ौ": "o", "ं": "n", "ँ": "n",
}


def dev2lat(s):
    import unicodedata
    s = unicodedata.normalize("NFC", s)
    out = ""
    i = 0
    while i < len(s):
        two = s[i:i + 2]
        if two in DEV:
            out += DEV[two]; i += 2; continue
        out += DEV.get(s[i], ""); i += 1
    return out


def skel(lat):
    lat = lat.lower()
    lat = re.sub(r"[^a-z0-9]", "", lat)
    for a, b in (("ph", "f"), ("w", "v"), ("z", "j"), ("q", "k"), ("c", "k"), ("x", "ks"), ("ee", "i"), ("oo", "u")):
        lat = lat.replace(a, b)
    lat = lat.replace("h", "")
    return re.sub(r"[aeiouy]", "", lat) or lat[:1]


NUM = {"29": "untis", "30": "tis", "3": "tin"}
A = [skel(NUM.get(t["text"].strip(".,!?"), t["text"])) for t in tokens]
B = [skel(dev2lat(w["w"])) for w in ws]


def sim(a, b):
    if not a or not b:
        return 0.0
    return SequenceMatcher(None, a, b).ratio()


n, m = len(A), len(B)
GAP = -0.4
S = [[0.0] * (m + 1) for _ in range(n + 1)]
P = [[None] * (m + 1) for _ in range(n + 1)]
for i in range(1, n + 1):
    S[i][0] = S[i - 1][0] + GAP; P[i][0] = "u"
for j in range(1, m + 1):
    S[0][j] = S[0][j - 1] + GAP; P[0][j] = "l"
for i in range(1, n + 1):
    for j in range(1, m + 1):
        d = S[i - 1][j - 1] + (sim(A[i - 1], B[j - 1]) * 2 - 0.8)
        u = S[i - 1][j] + GAP
        l = S[i][j - 1] + GAP
        S[i][j], P[i][j] = max((d, "d"), (u, "u"), (l, "l"))
i, j = n, m
pairs = {}
while i > 0 or j > 0:
    p = P[i][j]
    if p == "d":
        pairs[i - 1] = (j - 1, sim(A[i - 1], B[j - 1])); i -= 1; j -= 1
    elif p == "u":
        i -= 1
    else:
        j -= 1

times = [None] * n
for ti, (wj, sc) in pairs.items():
    if sc >= 0.5:
        times[ti] = [ws[wj]["s"], ws[wj]["e"]]
anchored = sum(t is not None for t in times)

# interpolate unanchored runs by character weight between neighbours
k = 0
while k < n:
    if times[k] is not None:
        k += 1; continue
    a = k
    while k < n and times[k] is None:
        k += 1
    b = k
    t0 = times[a - 1][1] if a > 0 else 0.0
    t1 = times[b][0] if b < n else 74.18
    weights = [max(2, len(tokens[x]["text"])) for x in range(a, b)]
    tot = sum(weights); cur = t0
    for x, wgt in zip(range(a, b), weights):
        d = (t1 - t0) * wgt / tot
        times[x] = [cur, cur + d]; cur += d

# glued words (one Whisper word = two script words): an unanchored run with no
# time of its own shares the previous anchored word's span by character weight
k = 0
while k < n:
    if k in pairs and pairs[k][1] >= 0.5:
        k += 1; continue
    a = k
    while k < n and not (k in pairs and pairs[k][1] >= 0.5):
        k += 1
    b = k
    gap = (times[b][0] if b < n else 74.18) - (times[a - 1][1] if a > 0 else 0)
    if a > 0 and gap < 0.06 * (b - a) + 0.05:
        grp = list(range(a - 1, b))
        t0, t1 = times[a - 1][0], max(times[a - 1][1], times[b - 1][1])
        wts = [max(2, len(tokens[x]["text"].strip(".,!?"))) for x in grp]
        cur = t0
        for x, wgt in zip(grp, wts):
            d = (t1 - t0) * wgt / sum(wts); times[x] = [cur, cur + d]; cur += d
for x in range(n):
    times[x] = [round(times[x][0], 3), round(max(times[x][1], times[x][0] + 0.06), 3)]
for x in range(n):  # no word runs on through a pause
    for a, b in SIL:
        if times[x][0] + 0.06 < a < times[x][1]:
            times[x][1] = a
OVR = {("gayi.", 7): (44.10, 44.38)}
for x in range(n):
    key = (tokens[x]["text"], tokens[x]["line"])
    if key in OVR:
        times[x] = list(OVR[key])
        if x + 1 < n and tokens[x + 1]["text"] == "Phir":
            times[x + 1] = [44.83, 44.96]
for x in range(1, n):  # monotonic
    if times[x][0] < times[x - 1][0]:
        times[x][0] = times[x - 1][0]

out = [{"text": t["text"], "s": tm[0], "e": tm[1], "line": t["line"], "end": t["end"], "pause": t["pause"]}
       for t, tm in zip(tokens, times)]
json.dump(out, open(f"{ROOT}/work/words.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"tokens {n}, whisper {m}, anchored {anchored}")
for x in range(n):
    flag = "" if (x in pairs and pairs[x][1] >= 0.5) else "  <interp>"
    print(f"{times[x][0]:6.2f}-{times[x][1]:6.2f} {tokens[x]['text']}{flag}")
