#!/usr/bin/env python3
"""Views at 48 hours and 7 days for every upload, and the correction test's scorecard (owner, Dec 15, 2026).

usage:
  python3 pipeline/views.py snapshot          # read the channel now and append a snapshot (channel_sync does this too)
  python3 pipeline/views.py table [--json]    # the per-video table and the success criteria; writes the report file

Why snapshots: the YouTube Analytics API is disabled in project 717931832477 (403), so per-day views per video cannot
be asked for after the fact. The Data API only gives the count now. So every channel read (pipeline/channel_sync.py,
which the daily run and the publish gate call, and the views tracker task) appends one line to
pipeline/log/views.jsonl: the time, the channel's subscribers and views, and every video's views. A video's views at
48 hours is the snapshot taken closest to 48 hours after its publish time (within 6 hours), else a straight-line
value between the snapshots on either side (marked "~"); the same for 7 days. The age of the reading is kept.

Writes pipeline/log/test_2026-12-15.md: date, title, type (news or evergreen), 48 h views, 7 d views for every Short
published from Dec 15, 2026, and the criteria: median views at 48 hours at or above 300, no Short under 50 views,
subscribers per 1,000 views above 1.2 (channel subscribers gained over channel views gained since the first
snapshot of the test).
"""
import argparse, json, statistics, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import log as runlog  # noqa: E402
import rules  # noqa: E402

VIEWS = runlog.LOG_DIR / "views.jsonl"
REPORT = runlog.LOG_DIR / "test_2026-12-15.md"
EXACT_WITHIN_H = 6
TARGETS = {"48h": 48, "7d": 168}
CRITERIA = {"median_48h_min": 300, "min_views": 50, "subs_per_1000_min": 1.2}


def append_snapshot(state):
    """One line per channel read. Safe to call from anywhere: a failure here never stops a run."""
    line = {"t": state["fetched"], "subscribers": state.get("subscribers"), "views": state.get("views"),
            "videos": {v["video_id"]: v["views"] for v in state.get("videos", []) if v.get("privacy") == "public"}}
    rows = runlog.read_jsonl(VIEWS)
    if rows and rows[-1].get("t") == line["t"]:
        return None
    runlog._append(VIEWS, line)
    return line


def value_at(snaps, vid, at):
    """(views, age label) at time `at` for one video, or (None, why)."""
    pts = [(rules.parse_utc(s["t"]), s["videos"][vid]) for s in snaps if vid in s.get("videos", {})]
    if not pts:
        return None, "no snapshot"
    best = min(pts, key=lambda p: abs((p[0] - at).total_seconds()))
    if abs((best[0] - at).total_seconds()) <= EXACT_WITHIN_H * 3600:
        return best[1], "exact"
    before = [p for p in pts if p[0] <= at]
    after = [p for p in pts if p[0] > at]
    if before and after:
        (t0, v0), (t1, v1) = before[-1], after[0]
        f = (at - t0).total_seconds() / (t1 - t0).total_seconds()
        return round(v0 + f * (v1 - v0)), "interpolated"
    return None, "not yet" if not after else "no earlier snapshot"


def build(now=None):
    now = now or datetime.now(timezone.utc)
    snaps = sorted(runlog.read_jsonl(VIEWS), key=lambda s: s["t"])
    import channel_sync
    state = channel_sync.load_state() or {"videos": []}
    rows = []
    for v in state["videos"]:
        at = v.get("publish_at")
        if not at or v.get("privacy") != "public" or (v.get("seconds") or 0) > rules.LONG_FORM_SECONDS:
            continue
        pub = rules.parse_utc(at)
        if pub < rules.TEST_START:
            continue
        rec = channel_sync.record_from_tags(v.get("tags"))
        row = {"date": at[:10], "title": v["title"], "video_id": v["video_id"],
               "type": rules.peg_of({**rec, "show": runlog.show_of(v.get("series"))}), "views_now": v["views"],
               "age_h": round((now - pub).total_seconds() / 3600, 1)}
        for name, hours in TARGETS.items():
            val, how = value_at(snaps, v["video_id"], pub + timedelta(hours=hours))
            row[name], row[name + "_how"] = val, how
        rows.append(row)
    rows.sort(key=lambda r: r["date"])
    test_snaps = [s for s in snaps if rules.parse_utc(s["t"]) >= rules.TEST_START]
    crit = {}
    v48 = [r["48h"] for r in rows if r["48h"] is not None]
    crit["median_48h"] = statistics.median(v48) if v48 else None
    lows = [(r["7d"] if r["7d"] is not None else r["views_now"]) for r in rows if r["age_h"] >= 48]
    crit["lowest_views"] = min(lows) if lows else None
    if len(test_snaps) >= 2 and (test_snaps[-1]["views"] or 0) > (test_snaps[0]["views"] or 0):
        a, b = test_snaps[0], test_snaps[-1]
        crit["subs_gained"] = b["subscribers"] - a["subscribers"]
        crit["views_gained"] = b["views"] - a["views"]
        crit["subs_per_1000"] = round(crit["subs_gained"] / crit["views_gained"] * 1000, 2)
        crit["measured_from"], crit["measured_to"] = a["t"], b["t"]
    else:
        crit["subs_per_1000"] = None
    crit["pass"] = {
        "median_48h": None if crit["median_48h"] is None else crit["median_48h"] >= CRITERIA["median_48h_min"],
        "no_short_under_50": None if crit["lowest_views"] is None else crit["lowest_views"] >= CRITERIA["min_views"],
        "subs_per_1000": None if crit["subs_per_1000"] is None else crit["subs_per_1000"] > CRITERIA["subs_per_1000_min"],
    }
    return {"made": runlog.now_iso(), "snapshots": len(snaps), "rows": rows, "criteria": crit}


def cell(v, how):
    if v is None:
        return "pending" if how == "not yet" else "missing"
    return f"~{v}" if how == "interpolated" else str(v)


def markdown(rep):
    c = rep["criteria"]
    yes = lambda x: "not measurable yet" if x is None else ("met" if x else "missed")
    out = ["# Correction test, Dec 15 to Dec 28, 2026: views log", "",
           f"Made {rep['made']} from {rep['snapshots']} channel snapshots (`pipeline/log/views.jsonl`). "
           "A 48 h or 7 d value is the snapshot nearest that age (within 6 hours); \"~\" marks a value between two "
           "snapshots; \"pending\" means the Short is not that old yet.", "",
           "| Date | Title | Type | 48h views | 7d views | Views now |", "|---|---|---|---|---|---|"]
    for r in rep["rows"]:
        out.append(f"| {r['date']} | {r['title']} | {r['type']} | {cell(r['48h'], r['48h_how'])} | {cell(r['7d'], r['7d_how'])} | {r['views_now']} |")
    out += ["", "## Success criteria", "",
            f"- Median views at 48 hours at or above 300: {c['median_48h']} ({yes(c['pass']['median_48h'])})",
            f"- No Short under 50 views (7 d value, else views now, for Shorts at least 48 hours old): lowest {c['lowest_views']} ({yes(c['pass']['no_short_under_50'])})",
            f"- Subscribers per 1,000 views above 1.2: {c['subs_per_1000']}"
            + (f" ({c['subs_gained']} subscribers over {c['views_gained']} channel views, {c['measured_from']} to {c['measured_to']})" if c.get("subs_gained") is not None else "")
            + f" ({yes(c['pass']['subs_per_1000'])})", ""]
    return "\n".join(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["snapshot", "table"])
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    if a.cmd == "snapshot":
        import channel_sync
        try:
            state, _ = channel_sync.sync()   # sync() appends the snapshot itself
        except BaseException as e:
            if isinstance(e, KeyboardInterrupt):
                raise
            print(f"views snapshot failed: {e}", file=sys.stderr)
            sys.exit(2)
        print(f"snapshot {state['fetched']}: {state['subscribers']} subscribers, {state['views']} views")
        return
    rep = build()
    REPORT.write_text(markdown(rep) + "\n")
    print(json.dumps(rep, indent=1, ensure_ascii=False) if a.json else markdown(rep))


if __name__ == "__main__":
    main()
