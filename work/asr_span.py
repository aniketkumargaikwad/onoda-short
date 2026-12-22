import json, sys, subprocess, os
from faster_whisper import WhisperModel
m = WhisperModel("small", device="cpu", compute_type="int8")
src = sys.argv[1]; spans = [(float(a), float(b)) for a, b in (x.split(':') for x in sys.argv[3:])]
out = []
for a, b in spans:
    tmp = f"span_{a}.wav"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", str(a), "-to", str(b), "-i", src, "-ar", "16000", "-ac", "1", tmp], check=True)
    segs, _ = m.transcribe(tmp, language="hi", word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    for s in segs:
        for w in s.words:
            out.append({"w": w.word.strip(), "s": round(w.start + a, 3), "e": round(w.end + a, 3), "p": round(w.probability, 2)})
    os.remove(tmp)
json.dump(out, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print("\n".join(f"{x['s']:.2f}-{x['e']:.2f} {x['w']}" for x in out))
