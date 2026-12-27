#!/usr/bin/env python3
"""Publish gate for the unattended daily run: replaces the human approval step.

usage:
  python3 pipeline/autopublish.py <short_dir> [--dry-run] [--veto-minutes 120] [--publish-at RFC3339]
  python3 pipeline/autopublish.py <short_dir> --dry-run --offline     # tests: use the last channel snapshot

Every gate below must pass, or nothing is uploaded. The Short is uploaded private with a scheduled publish
time (default 17:00 UTC today, the correction test's slot; at least --veto-minutes after the upload), so the owner
can still delete or reschedule it in YouTube Studio before it goes public.

Gates:
  channel    a fresh read of the channel itself (pipeline/channel_sync.py) repairs the publish log first; without it
             nothing uploads (on Nov 16 to 22, 2026 a log that had lost its lines let seven Voyager Shorts through)
  files      out/final.mp4, metadata.json, script.md, factcheck.md, review.md, voice.json exist
  metadata   ai_disclosure true, made_for_kids false, description has Sources: and Credits:, series and show agree
  title      under 60 characters and no date in it (pipeline/rules.py)
  story      one story, one Short in 14 days; a follow-up needs follow_up_of, 2 new facts from factcheck.md and a
             gap of more than a day, and happens once at most
  similar    no title that shares its main noun phrase, most of its words or its pattern with one from the last 14 days
  rotation   never the same series, hook type, cat opening pose or music bed as the Short before (or scheduled after)
  aside      the fourth-wall line at most once in 10 days, never on a solemn topic
  loop       (loop ending) the build's loop check, the mix's loop report, and a fresh measurement of final.mp4: first
             and last frame match, no silence over 0.4 s at either end
  rhythm     (loop ending) out/rhythm.json: no static hold longer than 3 s
  voice      voice.json says verified (every content word heard as written)
  build      out/build_report.json: no problems, credit audit 0 misses, caption sync within 2 frames, at most 3 impacts a second
  captions   out/caption_sync.json (when present): every word within 2 frames
  flashes    out/pse.json (required for anime): at most 3 flashes in any second
  mix        out/mix.report.json: integrated loudness -14 LUFS plus or minus 1, true peak at or below -1.5 dBTP
  video      ffprobe: 1080x1920, 15 to 60 seconds (25 to 48 for a loop ending)
  quotes     pipeline/quotecheck.py refetches every source now and every quote still matches (exit 0)
  once       not already uploaded; no other Short scheduled within 20 hours of this one, and no other upload of any
             kind (long-form included) on the same UTC day
  trial      on a style trial's days (rules.TRIALS) only a Short that declares that trial goes out
  peg        (correction test) news-pegged or evergreen; a news peg is a dated event from the last 72 hours or the
             next 14 days, quoted in factcheck.md; at most 2 evergreen Shorts in any 7
  packaging  (correction test) the title names the object or mission, carries a concrete hook (number, date or
             consequence), an evergreen title is a direct question or a "What happens if" premise, and no title
             opens like one from the last 7 days
  opening    (correction test) the hook picture holds 1.5 s and its on-screen text names the subject or a number

Writes <short_dir>/out/gate.json. On success, appends an auto_approved line to pipeline/log/queue.jsonl and runs
pipeline/youtube_upload.py (which writes upload.json and the published.jsonl line).
Exit 0: uploaded (or would be, with --dry-run). Exit 1: a gate failed, nothing uploaded. Exit 2: the upload failed.
"""
import argparse, json, math, subprocess, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import rules  # noqa: E402
import log as runlog  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
STATE_MAX_AGE_HOURS = 6
QUEUE = ROOT / "pipeline" / "log" / "queue.jsonl"
PUBLISHED = ROOT / "pipeline" / "log" / "published.jsonl"


def read_jsonl(p):
    if not p.exists():
        return []
    return [json.loads(l) for l in p.read_text().splitlines() if l.strip()]


def load(p):
    try:
        return json.loads(p.read_text())
    except (OSError, ValueError):
        return None


def parse_utc(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(timezone.utc)


def publish_time(now, veto_minutes, override=None):
    if override:
        return parse_utc(override)
    # Correction test, rule 1 (owner, Dec 15, 2026): one Short a day at 17:00 UTC (was 12:00 New York).
    target = now.replace(hour=rules.PUBLISH_HOUR_UTC, minute=0, second=0, microsecond=0)
    earliest = now + timedelta(minutes=veto_minutes)
    if target < earliest:  # a late run: keep the veto window, round up to the next quarter hour
        q = math.ceil(earliest.timestamp() / 900) * 900
        target = datetime.fromtimestamp(q, timezone.utc)
    return target


def channel_history(offline=False):
    """The publish history with the channel's own list merged in. Returns (rows, failure or None, info)."""
    import channel_sync
    info = {}
    if not offline:
        try:
            state, added = channel_sync.sync()
            info.update(channel_videos=len(state["videos"]), log_lines_repaired=len(added), channel_read=state["fetched"])
        except BaseException as e:  # SystemExit from missing credentials included
            if isinstance(e, KeyboardInterrupt):
                raise
            info["channel_error"] = str(e)[:200]
    state = channel_sync.load_state(None if offline else STATE_MAX_AGE_HOURS)
    if state is None:
        return read_jsonl(PUBLISHED), ("channel: could not read the channel and there is no snapshot from the last "
                                       f"{STATE_MAX_AGE_HOURS} hours ({info.get('channel_error', 'no pipeline/log/channel_state.json')}). "
                                       "Without it the repeat rules cannot be trusted, so nothing uploads."), info
    info.setdefault("channel_read", state["fetched"])
    rows = read_jsonl(PUBLISHED)
    have = {r.get("video_id") for r in rows}
    for v in state["videos"]:              # --offline or a failed append: still count what the snapshot shows
        if v["video_id"] not in have and v.get("publish_at"):
            rows.append({"video_id": v["video_id"], "title": v["title"], "series": v.get("series"),
                         "seconds": v.get("seconds"), "format": "long" if (v.get("seconds") or 0) > rules.LONG_FORM_SECONDS else "short",
                         "show": runlog.show_of(v.get("series")), "publish_at": v["publish_at"], "date": v["publish_at"][:10],
                         **channel_sync.record_from_tags(v.get("tags"))})
    return rows, None, info


def gates(d, when, skip_quotes=False, offline=False):
    fails, info = [], {}
    history, ch_fail, ch_info = channel_history(offline)
    info.update(ch_info)
    if ch_fail:
        fails.append(ch_fail)
    need = ["out/final.mp4", "metadata.json", "script.md", "factcheck.md", "review.md", "voice.json"]
    missing = [n for n in need if not (d / n).exists()]
    if missing:
        fails.append("files: missing " + ", ".join(missing))

    if (d / "review.md").exists() and len((d / "review.md").read_text()) < 600:
        fails.append("files: review.md is a placeholder; the owner reads it after the fact (RUNBOOK step 9)")

    meta = load(d / "metadata.json") or {}
    title, desc = meta.get("title", ""), meta.get("description", "")
    fails += rules.title_rules(meta, when)
    series = meta.get("series")
    if series not in runlog.SERIES:
        fails.append(f"metadata: series must be one of {', '.join(runlog.SERIES)} (got {series!r})")
    elif meta.get("show") != runlog.show_of(series):
        fails.append(f'metadata: show must be "{runlog.show_of(series)}" for the series {series} (got {meta.get("show")!r})')
    if meta.get("ai_disclosure") is not True:
        fails.append("metadata: ai_disclosure must be true")
    if meta.get("made_for_kids") is not False:
        fails.append("metadata: made_for_kids must be false")
    if "Sources:" not in desc or "Credits:" not in desc:
        fails.append("metadata: description needs a Sources: and a Credits: section")

    voice = load(d / "voice.json") or {}
    if voice.get("verified") is not True:
        fails.append("voice: voice.json is not verified")

    br = load(d / "out" / "build_report.json")
    if br is None:
        fails.append("build: out/build_report.json missing")
    else:
        info["style"] = br.get("style")
        info["ending"] = br.get("ending")
        if br.get("problems"):
            fails.append(f"build: {len(br['problems'])} problems")
        ca = br.get("creditAudit")
        if ca is None:
            fails.append("build: the report has no credit audit (rebuild with the current engine)")
        elif ca.get("photoMisses", 1) or (ca.get("sourceMisses", 1) if br.get("style") == "classic" else ca.get("illustrationMisses", 1)):
            fails.append(f"build: credit audit misses {ca}")
        if br.get("style") == "anime":
            cs = br.get("captionSync") or {}
            if cs.get("maxAbsDelta", 99) > 2 or cs.get("oobWordFrames", 1):
                fails.append(f"build: caption sync {cs}")
            if br.get("maxImpactsPerSecond", 99) > 3:
                fails.append(f"build: {br.get('maxImpactsPerSecond')} impacts in one second")

    sync = load(d / "out" / "caption_sync.json")
    if sync is None and (br or {}).get("style") != "anime":
        fails.append("captions: out/caption_sync.json missing (run pipeline/engine/tools/check_sync.mjs)")
    if sync is not None and (sync.get("maxAbsDiffFrames", 99) > 2 or sync.get("outsideTwoFrames")):
        fails.append(f"captions: max {sync.get('maxAbsDiffFrames')} frames off")

    # the repeat rules (pipeline/rules.py), against what is really on the channel
    claims = rules.fact_claims((d / "factcheck.md").read_text()) if (d / "factcheck.md").exists() else None
    fails += rules.story_rules(meta, history, when, claims)
    fails += rules.title_similarity(meta, history, when)
    fails += rules.rotation_rules(meta, br, history, when)
    fails += rules.fourth_wall_rules(meta, br, history, when)
    # the correction test (PLAYBOOK.md, Correction test)
    fails += rules.trial_rules(meta, when)
    fails += rules.peg_rules(meta, history, when, (d / "factcheck.md").read_text() if (d / "factcheck.md").exists() else None)
    fails += rules.packaging_rules(meta, history, when)
    if br is not None:
        fails += rules.opening_rules(meta, br)
    info["show_mix_7d"] = {str(k): v for k, v in rules.show_mix(history, when).items() if k}

    loop = (br or {}).get("ending") == "loop"
    video = d / "out" / "final.mp4"
    if loop:
        bl = (br or {}).get("loop") or {}
        if bl.get("ok") is not True:
            fails.append(f"loop: the build's loop check did not pass ({bl})")
        mx = load(d / "out" / "mix.report.json") or {}
        if mx.get("loop") is not True:
            fails.append("loop: the mix was not made with --loop (out/mix.report.json has no loop: true)")
        if video.exists():
            lf, li = rules.loop_rules(video)
            fails += lf
            info["loop"] = li
        rh = load(d / "out" / "rhythm.json")
        if rh is None:
            fails.append("rhythm: out/rhythm.json missing (run pipeline/engine/tools/rhythm.py)")
        else:
            info["longest_static_hold_s"] = rh.get("longest_static_hold_s")
            if rh.get("ok") is not True or (rh.get("longest_static_hold_s") or 99) > 3.0:
                fails.append(f"rhythm: a static hold of {rh.get('longest_static_hold_s')} s (no hold longer than 3 s)")

    pse = load(d / "out" / "pse.json")
    if pse is None and info.get("style") == "anime":
        fails.append("flashes: out/pse.json missing (run lab/ultra/anime/tools/pse.py)")
    elif pse is not None and pse.get("worst_flashes_per_second", 99) > 3:
        fails.append(f"flashes: {pse['worst_flashes_per_second']} in one second")

    mix = (load(d / "out" / "mix.report.json") or {}).get("final") or {}
    lufs, tp = mix.get("integrated_lufs"), mix.get("true_peak_dbtp")
    info["lufs"], info["true_peak"] = lufs, tp
    if lufs is None or not -15.0 <= lufs <= -13.0 or tp is None or tp > -1.5:
        fails.append(f"mix: {lufs} LUFS, {tp} dBTP (need -14 plus or minus 1, at or below -1.5)")

    lo, hi = (25, 48) if loop else (15, 60)
    if video.exists():
        try:
            pr = json.loads(subprocess.run(
                ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration",
                 "-of", "json", str(video)], capture_output=True, text=True, check=True).stdout)
            w, h = pr["streams"][0]["width"], pr["streams"][0]["height"]
            secs = float(pr["format"]["duration"])
            info["video"] = f"{w}x{h}, {secs:.1f} s"
            if (w, h) != (1080, 1920) or not lo <= secs <= hi:
                fails.append(f"video: {w}x{h}, {secs:.1f} s (need 1080x1920, {lo} to {hi} s)")
        except (subprocess.CalledProcessError, KeyError, IndexError, ValueError) as e:
            fails.append(f"video: ffprobe failed ({e})")

    if skip_quotes:
        info["quotes"] = "skipped (--skip-quotecheck)"
    else:
        r = subprocess.run([sys.executable, str(ROOT / "pipeline" / "quotecheck.py"), str(d)],
                           capture_output=True, text=True, cwd=ROOT)
        info["quotes"] = f"quotecheck exit {r.returncode}"
        if r.returncode != 0:
            fails.append(f"quotes: quotecheck exit {r.returncode}: {(r.stdout + r.stderr).strip()[-400:]}")

    if (d / "upload.json").exists():
        fails.append("once: upload.json exists (already uploaded)")
    for rec in history:
        if rec.get("short_id") == d.name:
            fails.append(f"once: {d.name} is already in published.jsonl ({rec.get('video_id')})")
        at = rec.get("publish_at")
        if at and rules.is_short(rec) and abs((parse_utc(at) - when).total_seconds()) < 20 * 3600:
            fails.append(f"once: {rec.get('short_id') or rec.get('title')} is already scheduled at {at}, within 20 hours")
    fails += rules.same_day_rules(history, when)
    return fails, info


def main():
    ap = argparse.ArgumentParser(description="Publish gate for the unattended daily run.")
    ap.add_argument("short_dir")
    ap.add_argument("--dry-run", action="store_true", help="run every gate and the uploader's dry run; upload nothing")
    ap.add_argument("--veto-minutes", type=int, default=120, help="minimum minutes between upload and going public")
    ap.add_argument("--publish-at", help="override the publish time (RFC 3339 UTC)")
    ap.add_argument("--skip-quotecheck", action="store_true", help="tests only; never in a real run")
    ap.add_argument("--offline", action="store_true", help="tests only (needs --dry-run): do not call YouTube; use the last snapshot")
    a = ap.parse_args()
    if a.offline and not a.dry_run:
        ap.error("--offline is for tests and needs --dry-run")
    d = Path(a.short_dir).resolve()
    rel = d.relative_to(ROOT) if d.is_relative_to(ROOT) else d
    now = datetime.now(timezone.utc)
    when = publish_time(now, a.veto_minutes, a.publish_at)
    publish_at = when.strftime("%Y-%m-%dT%H:%M:%SZ")
    fails, info = gates(d, when, a.skip_quotecheck, a.offline)
    report = {"checked": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "publish_at": publish_at, "passed": not fails,
              "fails": fails, "info": info, "dry_run": a.dry_run}
    (d / "out").mkdir(exist_ok=True)
    (d / "out" / "gate.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))
    if fails:
        print(f"NOT UPLOADED: {len(fails)} gate(s) failed", file=sys.stderr)
        sys.exit(1)
    meta = load(d / "metadata.json")
    up = [sys.executable, str(ROOT / "pipeline" / "youtube_upload.py"), str(d), "--publish-at", publish_at]
    if a.dry_run:
        sys.exit(subprocess.run(up + ["--dry-run"], cwd=ROOT).returncode)
    line = {"queued": report["checked"], "short_id": d.name, "dir": str(rel), "status": "auto_approved",
            "approved": report["checked"], "approved_by": "autopublish gates", "publish_at": publish_at,
            "series": meta.get("series"), "show": meta.get("show"), "story_key": meta.get("story_key"),
            "title": meta.get("title"), "video": f"{rel}/out/final.mp4",
            "review": f"{rel}/review.md"}
    with QUEUE.open("a") as f:
        f.write(json.dumps(line, ensure_ascii=False) + "\n")
    r = subprocess.run(up, cwd=ROOT)
    sys.exit(0 if r.returncode == 0 else 2)


if __name__ == "__main__":
    main()
