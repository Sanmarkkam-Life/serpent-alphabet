"""Cut one ElevenLabs row/batch into per-letter clips.

usage: python -X utf8 scripts/tts-cut.py <audio.mp3> <words.json> <batches.json> <batch_index>
words.json = the Scribe word list ([{text,start,end,...}]). Letters are the
words that are not "...". Writes public/audio/signs/ai/<id>.mp3 and sets the
sign JSON audio map, never replacing a human recording (one with ?v=).
"""
import json, subprocess, sys

src, words_path, batches_path, index = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
words = json.load(open(words_path, encoding="utf8"))
if isinstance(words, dict):
    words = words.get("words", [])
letters = [w for w in words if w.get("type", "word") == "word" and w["text"].strip(". ") != ""]
items = json.load(open(batches_path, encoding="utf8"))[index]["items"]
if len(letters) != len(items):
    sys.exit(f"MISMATCH: {len(letters)} words heard, {len(items)} expected. Not cutting.")
files = {}
for i, (w, it) in enumerate(zip(letters, items)):
    s = max(0, w["start"] - 0.05)
    nxt = letters[i + 1]["start"] - 0.02 if i + 1 < len(letters) else 1e9
    e = min(nxt, w["end"] + 0.15)
    out = f"public/audio/signs/ai/{it['id']}.mp3"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-ss", f"{s:.3f}", "-to", f"{e:.3f}",
                    "-ac", "1", "-b:a", "64k", out], check=True)
    files.setdefault(it["file"], []).append(it["id"])
for f, ids in files.items():
    p = f"content/signs/{f}.json"
    d = json.load(open(p, encoding="utf8"))
    audio = d.get("audio") or {}
    for cid in ids:
        if "?v=" not in audio.get(cid, ""):
            audio[cid] = f"/audio/signs/ai/{cid}.mp3"
    d["audio"] = audio
    open(p, "w", encoding="utf8", newline="\n").write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
print("cut", len(items), "clips")
