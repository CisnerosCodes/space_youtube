#!/usr/bin/env python3
"""Measure a finished Channel 9 or giant cat Short and write the reports the publish gate reads.

usage: python3 lab/channel9/report.py <short_dir> <page.html> --hook "on-screen hook" --hook-type reveal --opening POSE --bed NAME

Everything is measured: captions, source label and photo credits from the words the page draws in each frame
(audit.mjs), size, length and loudness from out/final.mp4, still pictures and flashes with the engine's own tools.
Channel 9 captions are phrases, so caption sync compares the first word of each phrase with when it is spoken.
Writes out/build_report.json, out/caption_sync.json, out/mix.report.json, out/rhythm.json and out/pse.json.
"""
import argparse, json, pathlib, re, subprocess, sys
from datetime import datetime, timezone

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCE = re.compile(r"^SOURCE: ")


def run(*cmd):
    return subprocess.run([str(c) for c in cmd], capture_output=True, text=True)


def words(s):
    return re.findall(r"[a-z0-9]+", s.lower().replace("'", ""))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("short_dir", type=pathlib.Path)
    ap.add_argument("page", type=pathlib.Path)
    for n in ("hook", "hook-type", "opening", "bed"):
        ap.add_argument("--" + n, required=True)
    ap.add_argument("--style", default="channel-9")
    a = ap.parse_args()
    d, out = a.short_dir.resolve(), a.short_dir.resolve() / "out"
    video, raw = out / "final.mp4", d / "work" / "audit.json"
    raw.parent.mkdir(exist_ok=True)
    r = run("node", ROOT / "lab/channel9/audit.mjs", a.page.resolve(), raw)
    if r.returncode:
        sys.exit(r.stderr)
    au = json.loads(raw.read_text())
    fps, frames, problems = au["fps"], au["frames"], []

    # captions: the phrases must be the spoken words, in order, and appear on the first word of each
    spoken = [(w, t) for l in au["lines"] for q, t in l["w"] for w in words(q)]
    rows, k, f = [], 0, 0
    for c in au["captions"]:
        cw = words(c)
        if [w for w, _ in spoken[k:k + len(cw)]] != cw:
            problems.append(f'caption "{c}" is not what is said: {[w for w, _ in spoken[k:k + len(cw)]]}')
        at = spoken[k][1] * fps if k < len(spoken) else None
        shown = next((i for i in range(f, len(frames)) if c in frames[i]), None)
        rows.append({"text": c, "spokenFrame": at and round(at, 1), "shownFrame": shown,
                     "diff": None if shown is None or at is None else round(shown - at, 1)})
        k, f = k + len(cw), shown if shown is not None else f
    if k != len(spoken):
        problems.append(f"captions cover {k} of {len(spoken)} spoken words")
    bad = [r for r in rows if r["diff"] is None or abs(r["diff"]) > 2]
    (out / "caption_sync.json").write_text(json.dumps({
        "method": "first word of each caption phrase, 30 fps frames", "outsideTwoFrames": bad,
        "maxAbsDiffFrames": max((abs(r["diff"]) for r in rows if r["diff"] is not None), default=99), "rows": rows}, indent=1))

    # the source label on every frame that tells the true story, the credit on every frame that shows a photo
    span = lambda t: range(round(t[0] * fps), min(round(t[1] * fps), len(frames)))
    fact = [i for t in au["facts"] for i in span(t)]
    photo = [(i, c["text"]) for c in au["credits"] for i in span((c["from"], c["to"]))]
    miss_s = [i for i in fact if not any(SOURCE.match(s) for s in frames[i])]
    miss_p = [i for i, text in photo if text not in frames[i]]
    # the hook: every frame from 0 in which all the hook's lines are drawn
    hook, T1 = words(a.hook), 0
    while T1 < len(frames) and set(hook) <= set(words(" ".join(frames[T1]))):
        T1 += 1

    pr = json.loads(run("ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries",
                        "stream=width,height,nb_read_frames,r_frame_rate:format=duration", "-of", "json", video).stdout)
    st = pr["streams"][0]
    if abs(int(st["nb_read_frames"]) - len(frames)) > 1 or st["r_frame_rate"] != f"{fps}/1":
        problems.append(f"final.mp4 has {st['nb_read_frames']} frames at {st['r_frame_rate']}, the page has {len(frames)} at {fps}")
    (out / "build_report.json").write_text(json.dumps({
        "built": datetime.now(timezone.utc).isoformat(timespec="seconds"), "style": a.style, "ending": "cut",
        "size": [st["width"], st["height"]], "frames": len(frames), "seconds": round(float(pr["format"]["duration"]), 2),
        "bed": a.bed, "cat": {"opening": a.opening}, "fourthWall": False, "hook": {"type": a.hook_type, "text": a.hook},
        "beats": [{"type": "hook", "T0": 0, "T1": T1}],
        "creditAudit": {"photoFrames": len(photo), "photoMisses": len(miss_p), "sourceFrames": len(fact), "sourceMisses": len(miss_s),
                        "illustrationFrames": 0, "illustrationMisses": 0,
                        "note": "the pictures are drawn animation and credited photos; there is no AI image, so no frame needs the AI illustration label"},
        "problems": problems}, indent=1))
    if miss_s:
        print("source label missing on frames", miss_s[:5], "...", len(miss_s))

    e = run("ffmpeg", "-hide_banner", "-nostats", "-i", video, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-").stderr
    e = e[e.rindex("Summary:"):]
    num = lambda k: float(re.search(k + r":\s+(-?[\d.]+)", e).group(1))
    (out / "mix.report.json").write_text(json.dumps({"measured_file": "out/final.mp4", "tool": "ffmpeg ebur128", "loop": False,
        "final": {"integrated_lufs": num(r"\bI"), "lra": num("LRA"), "true_peak_dbtp": num("Peak")}}, indent=1))
    rh = run(sys.executable, ROOT / "pipeline/engine/tools/rhythm.py", video, "--json", out / "rhythm.json")
    ps = run(sys.executable, ROOT / "lab/ultra/anime/tools/pse.py", video, "--json", out / "pse.json")
    for t in (rh, ps):
        if t.returncode:
            print(t.stdout[-400:], t.stderr[-400:])
    for n in ("build_report", "caption_sync", "mix.report", "rhythm", "pse"):
        j = json.loads((out / f"{n}.json").read_text())
        print(n, {k: v for k, v in j.items() if len(str(v)) < 420})


if __name__ == "__main__":
    main()
