#!/usr/bin/env python3
"""Check that a Channel 9 Short says its script: once on the voice alone, once on the finished mix.

usage: python3 lab/channel9/voice_check.py <short_dir> <voice_stem.wav> --usd 0.01 --cut 25.1 [--alias script=heard ...]

Both are transcribed and compared with the "> " lines of script.md (pipeline/wordnorm.py). voice.json is verified only
when both have no content difference, so a word that the sound effects bury fails the gate too.
"""
import argparse, json, os, pathlib, subprocess, sys
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pipeline"))
import voice as V, wordnorm  # noqa: E402


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("short_dir", type=pathlib.Path)
    ap.add_argument("stem", type=pathlib.Path)
    ap.add_argument("--usd", type=float, required=True, help="what the voice takes cost")
    ap.add_argument("--cut", type=float, required=True, help="seconds: a pause between two lines, before 30 s")
    ap.add_argument("--alias", action="append", default=[])
    a = ap.parse_args()
    d, key = a.short_dir, os.environ.get("OPENROUTER_API_KEY") or "proxy-injected"
    text = wordnorm.script_text_from_md((d / "script.md").read_text())
    (d / "work" / "voice").mkdir(parents=True, exist_ok=True)
    checks, usd = {}, a.usd
    for name, src, dst in (("voice", a.stem, d / "voice.mp3"), ("final_mix", d / "out" / "final.mp4", d / "work" / "final_mix.mp3")):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vn", "-ac", "1", "-b:a", "128k", str(dst)], check=True)
        # the transcriber drops words where its 30 second windows join, so it hears two shorter pieces cut in a pause
        heard, stt = [], 0.0
        for n, span in enumerate((["-to", str(a.cut)], ["-ss", str(a.cut)])):
            part = d / "work" / "voice" / f"{name}.{n}.mp3"
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(dst), *span, "-b:a", "128k", str(part)], check=True)
            doc, c, _ = V.transcribe(part, key)
            stt += c or 0
            heard += [{**w, "start": round(w["start"] + n * a.cut, 3), "end": round(w["end"] + n * a.cut, 3)} for w in doc["words"]]
        diff = wordnorm.diff(text, [w["w"] for w in heard], dict(x.split("=", 1) for x in a.alias))
        usd += stt
        checks[name] = {**wordnorm.public(diff), "heard": " ".join(w["w"].strip() for w in heard)}
        if name == "voice":
            (d / "voice.words.json").write_text(json.dumps({"words": heard}, indent=1))
    ok = all(c["ok"] for c in checks.values())
    (d / "voice.json").write_text(json.dumps({
        "model": V.TTS_MODEL, "voice": "Puck", "created": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "text": text, "usd": round(usd, 6), "cost": {"total_usd": round(usd, 6), "estimated": True}, "verified": ok, "checks": checks}, indent=1))
    for n, c in checks.items():
        print(n, c["ok"], c["counts"], c["differences"], "|", c["heard"])
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
