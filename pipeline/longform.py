#!/usr/bin/env python3
"""Assemble a long-form episode from its chapters, write its description with chapter marks, and gate it.

usage:
  python3 pipeline/longform.py assemble <episode_dir>     # chapters -> out/final.mp4, metadata.json description
  python3 pipeline/longform.py check <episode_dir>        # every gate; exit 1 names what failed
  python3 pipeline/longform.py upload <episode_dir> --publish-at RFC3339 [--dry-run]

<episode_dir>/episode.json:
  { "title": "...", "show": "This Week in Space", "date": "2026-12-06",
    "intro": "2 to 4 plain sentences for the description",
    "story_key": "weekly:2026-w49", "subjects": ["..."],
    "chapters": [ { "dir": "ch01_open", "title": "The week in 30 seconds" }, ... ],
    "links": { ... optional, see pipeline/links.json ... } }

Each chapter is a folder inside the episode, made exactly like a Short (RUNBOOK.md steps 2 to 8) with the shot list
saying "format": "long" (1920 x 1080) and "ending": "cut": script.md, factcheck.md, voice.json, captions.json,
shotlist.json, out/final.mp4, out/build_report.json, out/mix.report.json. A chapter is 20 seconds to 4 minutes.

assemble: joins the chapters' final.mp4 files in order (re-encoded once, audio at 48 kHz stereo), measures each
chapter's length, and writes metadata.json: the title, a description with the intro, the chapter marks (the first
at 0:00, as YouTube requires), every chapter's Sources and Credits merged without repeats, the links block when
pipeline/links.json has links, and the AI disclosure line.

check (the long-form publish gate; the same truth rules as a Short):
  chapters   at least 3, each 20 s to 240 s, each with a verified voice, a clean build report and credit audit
  quotes     pipeline/quotecheck.py passes for every chapter, fetched now
  video      1920 x 1080; 8 to 15 minutes (under 15 until the channel is phone-verified)
  title      under 60 characters, no date (pipeline/rules.py)
  loudness   each chapter's mix within -14 LUFS plus or minus 1
  repeat     the episode's story_key has not run; no title too close to one from the last 14 days
  paused     (correction test, owner, Dec 15, 2026) the weekly long-form is paused until the channel passes 100
             subscribers; the gate refuses while the channel snapshot shows fewer (existing episodes stay up)
upload: check, then pipeline/youtube_upload.py (private with a scheduled publish time), then the log line.
"""
import argparse, json, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rules  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
LINKS = ROOT / "pipeline" / "links.json"
AI_LINE = "Narration: AI voice. Music: AI-generated (Google Lyria). Mascot: original animation."
MIN_S, MAX_S = 8 * 60, 15 * 60
RESUME_AT_SUBSCRIBERS = 100   # correction test, rule 2: long-form resumes only after the channel passes 100


def load(p):
    try:
        return json.loads(Path(p).read_text())
    except (OSError, ValueError):
        return None


def probe(video):
    pr = json.loads(subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration",
         "-of", "json", str(video)], capture_output=True, text=True, check=True).stdout)
    return pr["streams"][0]["width"], pr["streams"][0]["height"], float(pr["format"]["duration"])


def stamp(seconds):
    s = int(seconds)
    return f"{s // 3600}:{s % 3600 // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60}:{s % 60:02d}"


def section(desc, name):
    """The lines under 'Sources:' or 'Credits:' in a Short-style description."""
    out, on = [], False
    for line in (desc or "").splitlines():
        if line.strip().rstrip(":") in ("Sources", "Credits") or line.startswith("Narration:"):
            on = line.strip() == name + ":"
            continue
        if on and line.strip():
            out.append(line.strip())
    return out


DESC_MAX = 4900   # YouTube's limit is 5,000 characters; keep a margin


def group_credits(lines, short=False):
    """'what it is (id): credit' lines -> one line per credit: 'credit: what; what'. With short, an item is its id
    (the text in its last parentheses) when it has one."""
    import re
    groups, drawn = {}, False
    for line in lines:
        what, sep, credit = line.rpartition("): ")
        if sep:
            what = what + ")"
        else:
            what, sep, credit = line.rpartition(": ")
            if not sep:
                groups.setdefault(line, [])
                continue
        if short:
            m = re.search(r"\(([^()]*)\)\s*$", what)
            what = m.group(1) if m else what.split(",")[0]
        if credit.strip().startswith("Downlink Cat"):      # line art drawn for the video: one line covers it
            drawn = True
            continue
        if what.strip().lower() in ("same page", "(same page)") and groups.get(credit.strip()):
            continue
        if what not in groups.setdefault(credit.strip(), []):
            groups[credit.strip()].append(what.strip())
    out = [f"{c}: {'; '.join(w)}" if w else c for c, w in groups.items()]
    if drawn:
        out.append("Diagrams and line art: Downlink Cat, from the sources above")
    return out


def links_block(ep):
    """Lines for the description from pipeline/links.json (profile, newsletter, one affiliate pick). Empty until
    the owner fills that file in. An affiliate link always carries the disclosure line next to it."""
    cfg = load(LINKS) or {}
    lines = []
    if cfg.get("newsletter_url"):
        lines.append(f"{cfg.get('newsletter_line', 'The monthly sky sheet, free:')} {cfg['newsletter_url']}")
    pick = (ep.get("links") or {}).get("affiliate")
    if pick and pick.get("url"):
        lines.append(f"{pick.get('label', 'Mentioned in this video:')} {pick['url']}")
        lines.append(cfg.get("affiliate_disclosure", "Paid link: Downlink Cat earns a commission if you buy through it, at no cost to you."))
    for extra in cfg.get("profile_links", []):
        if extra.get("url"):
            lines.append(f"{extra.get('label', '')} {extra['url']}".strip())
    return lines


def assemble(d):
    ep = load(d / "episode.json")
    if not ep or not ep.get("chapters"):
        sys.exit(f"{d / 'episode.json'}: missing or has no chapters")
    out = d / "out"
    out.mkdir(exist_ok=True)
    files, marks, t, sources, credits = [], [], 0.0, [], []
    for ch in ep["chapters"]:
        video = d / ch["dir"] / "out" / "final.mp4"
        if not video.exists():
            video = d / ch["dir"] / "out" / "chapter.mp4"   # a fresh checkout has only the kept copy
        if not video.exists():
            sys.exit(f"{d / ch['dir'] / 'out' / 'final.mp4'} not found; build and mix the chapter first")
        w, h, secs = probe(video)
        marks.append({"start": round(t, 2), "seconds": round(secs, 2), "title": ch["title"], "dir": ch["dir"]})
        t += secs
        files.append(video)
        meta = load(d / ch["dir"] / "metadata.json") or {}
        for line in section(meta.get("description"), "Sources"):
            if line not in sources:
                sources.append(line)
        for line in section(meta.get("description"), "Credits"):
            if line not in credits:
                credits.append(line)
    # Each chapter is encoded once to one common form (out/chapter.mp4: H.264 at CRF 21, 30 fps, AAC 48 kHz
    # stereo), then the chapters are joined without re-encoding. The renderer's own files run near 9 Mbit/s
    # (a 100 s chapter is over 100 MB, more than GitHub accepts); chapter.mp4 is the copy kept in git and the
    # one the episode is cut from, so the episode can be rebuilt from a fresh checkout in seconds.
    normed = []
    for f in files:
        ch = f.with_name("chapter.mp4")
        if f.name == "chapter.mp4":
            normed.append(f)
            continue
        if not ch.exists() or ch.stat().st_mtime < f.stat().st_mtime:
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(f),
                            "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-pix_fmt", "yuv420p", "-r", "30",
                            "-g", "60", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                            "-video_track_timescale", "30000", "-movflags", "+faststart", str(ch)], check=True)
        normed.append(ch)
    listing = out / "chapters.txt"
    listing.write_text("".join(f"file '{f.resolve()}'\n" for f in normed))
    final = out / "final.mp4"
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(listing),
                    "-c", "copy", "-movflags", "+faststart", str(final)], check=True)
    listing.unlink()
    desc = [ep.get("intro", "").strip(), "", "Chapters:"] + [f"{stamp(m['start'])} {m['title']}" for m in marks]
    extra = links_block(ep)
    if extra:
        desc += [""] + extra
    head_lines = list(desc)
    desc += ["", "Sources:"] + sources + ["", "Credits:"] + credits + ["", AI_LINE]
    if len("\n".join(desc)) > DESC_MAX:
        # YouTube allows 5,000 characters. Group the credits by credit line (every image keeps its exact credit;
        # each credit is also on screen whenever its image is), and shorten the items when that is still too long.
        for short in (False, True):
            desc = head_lines + ["", "Sources:"] + sources + ["", "Credits:"] + group_credits(credits, short) + ["", AI_LINE]
            if len("\n".join(desc)) <= DESC_MAX:
                break
    meta = {"title": ep["title"], "description": "\n".join(desc).strip(), "tags": ep.get("tags", []),
            "series": ep.get("show", "This Week in Space"), "show": "Long-form", "format": "long",
            "story_key": ep.get("story_key"), "subjects": ep.get("subjects", []),
            "ai_disclosure": True, "made_for_kids": False}
    (d / "metadata.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False) + "\n")
    (out / "chapters.json").write_text(json.dumps(marks, indent=1) + "\n")
    print(f"wrote {final} ({stamp(t)}, {len(marks)} chapters) and {d / 'metadata.json'}")
    for m in marks:
        print(f"  {stamp(m['start']):>5}  {m['seconds']:6.1f} s  {m['title']}")


def check(d, offline=False):
    fails = []
    ep = load(d / "episode.json") or {}
    meta = load(d / "metadata.json") or {}
    marks = load(d / "out" / "chapters.json") or []
    final = d / "out" / "final.mp4"
    if not final.exists() or not marks:
        return ["files: run `longform.py assemble` first (out/final.mp4, out/chapters.json)"]
    if len(marks) < 3:
        fails.append(f"chapters: {len(marks)}; YouTube needs at least 3 for chapter marks")
    for m in marks:
        c = d / m["dir"]
        if not 20 <= m["seconds"] <= 240:
            fails.append(f"chapters: {m['dir']} runs {m['seconds']} s (20 to 240)")
        if (load(c / "voice.json") or {}).get("verified") is not True:
            fails.append(f"voice: {m['dir']} is not verified")
        br = load(c / "out" / "build_report.json")
        if br is None or br.get("problems"):
            fails.append(f"build: {m['dir']} has no clean build report")
        else:
            ca = br.get("creditAudit") or {"photoMisses": 1}
            if ca.get("photoMisses") or ca.get("sourceMisses"):
                fails.append(f"build: {m['dir']} credit audit misses")
            if br.get("format") != "long" or br.get("ending") != "cut":
                fails.append(f"build: {m['dir']} was built as format {br.get('format')!r}, ending {br.get('ending')!r} (a chapter is \"long\" and \"cut\")")
        mx = load(c / "out" / "mix.report.json") or {}
        if mx.get("chapter") is not True:
            fails.append(f"mix: {m['dir']} was not mixed with --chapter")
        mix = ((load(c / "out" / "mix.report.json") or {}).get("final") or {})
        lufs = mix.get("integrated_lufs")
        if lufs is None or not -15.0 <= lufs <= -13.0:
            fails.append(f"loudness: {m['dir']} is at {lufs} LUFS (need -14 plus or minus 1)")
        if not (c / "factcheck.md").exists():
            fails.append(f"quotes: {m['dir']} has no factcheck.md")
        else:
            r = subprocess.run([sys.executable, str(ROOT / "pipeline" / "quotecheck.py"), str(c)], capture_output=True, text=True, cwd=ROOT)
            if r.returncode != 0:
                fails.append(f"quotes: {m['dir']} quotecheck exit {r.returncode}: {(r.stdout + r.stderr).strip()[-200:]}")
    w, h, secs = probe(final)
    if (w, h) != (1920, 1080) or not MIN_S <= secs < MAX_S:
        fails.append(f"video: {w}x{h}, {stamp(secs)} (need 1920x1080, 8 to under 15 minutes)")
    fails += rules.title_rules(meta)
    if "Sources:" not in meta.get("description", "") or "Credits:" not in meta.get("description", "") or "0:00 " not in meta.get("description", ""):
        fails.append("metadata: the description needs chapter marks from 0:00, Sources: and Credits:")
    from autopublish import channel_history
    history, ch_fail, _ = channel_history(offline)
    if ch_fail:
        fails.append(ch_fail)
    import channel_sync
    subs = (channel_sync.load_state() or {}).get("subscribers")
    if subs is None or subs <= RESUME_AT_SUBSCRIBERS:
        fails.append(f"paused: the weekly long-form is paused until the channel passes {RESUME_AT_SUBSCRIBERS} subscribers "
                     f"(now {subs}); PLAYBOOK.md, Correction test, rule 2")
    when = rules.parse_utc((ep.get("date") or "2000-01-01") + "T17:00:00Z")
    fails += rules.same_day_rules(history, when)
    key = meta.get("story_key")
    if not key:
        fails.append("story: episode.json needs a story_key (for example weekly:2026-w49)")
    elif any(r.get("story_key") == key for r in history):
        fails.append(f"story: {key} has already run")
    fails += rules.title_similarity(meta, [r for r in history if r.get("format") == "long"], when)
    return fails


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["assemble", "check", "upload"])
    ap.add_argument("episode_dir")
    ap.add_argument("--publish-at")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--offline", action="store_true", help="tests only: use the last channel snapshot")
    a = ap.parse_args()
    d = Path(a.episode_dir).resolve()
    if a.cmd == "assemble":
        return assemble(d)
    fails = check(d, a.offline)
    for f in fails:
        print("FAIL " + f)
    if fails:
        sys.exit(1)
    print("long-form gate: all checks passed")
    if a.cmd == "upload":
        if not a.publish_at:
            ap.error("--publish-at is required for upload")
        cmd = [sys.executable, str(ROOT / "pipeline" / "youtube_upload.py"), str(d), "--publish-at", a.publish_at]
        sys.exit(subprocess.run(cmd + (["--dry-run"] if a.dry_run else []), cwd=ROOT).returncode)


if __name__ == "__main__":
    main()
