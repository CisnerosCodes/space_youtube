#!/usr/bin/env python3
"""What today's Short may be, decided from what is on the channel (run it first; RUNBOOK.md step 0).

usage:
  python3 pipeline/plan.py [--date 2026-12-01] [--json] [--offline]
  python3 pipeline/plan.py --backlog            # every explainer topic and whether it has run

It reads the channel (pipeline/channel_sync.py, which also repairs the publish log), then prints:
  peg         (correction test, from Dec 15, 2026) whether today may be evergreen or must be news-pegged: at most 2
              evergreen Shorts in any 7, so at least 5 are pegged to a real event from the last 72 hours or a dated
              upcoming one. This replaces the old show mix (at most 4 News in 7 days) while the test runs.
  series      the series blocked by the Short before and after the slot, and the allowed ones, least recent first
  avoid       the last Short's hook type, cat opening pose and music bed (the gate refuses a repeat of each)
  recent      the titles of the last 14 days: no story, main noun phrase or title pattern from these
  waiting     Shorts in shorts/ that are built but not on the channel; one whose series is allowed today goes out
              before a new explainer is made
  explainer   the next topic from research/explainer_backlog.json: a topic paired with a news Short from 2 to 4 days
              ago comes first, then topics an engine hero diagram can draw (hero_fit strong, then partial), then
              What If (the owner's preference: hypotheticals do well), then the allowed series that ran longest ago; topics already made are skipped, and so are topics whose
              title the repeat gate would refuse
  fourth wall whether today's Short carries the cat's aside. It is drawn from the date, so it cannot be predicted
              from outside but every rerun of the same day agrees: never within 10 days of the last one, more likely
              each day after that, certain by day 18.

The plan advises; pipeline/autopublish.py enforces. Exit 0 with a plan, exit 2 when the channel cannot be read
(use --offline only for tests).
"""
import argparse, hashlib, json, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import log as runlog  # noqa: E402
import rules  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
BACKLOG = ROOT / "research" / "explainer_backlog.json"
FW_ODDS = {10: 15, 11: 20, 12: 30, 13: 40, 14: 50, 15: 60, 16: 75, 17: 90}   # days since the last aside -> percent
MAX_NEWS_PER_7_DAYS = 4   # the old show mix; suspended by the correction test (rules.MAX_EVERGREEN_PER_7)
# Owner preference (Dec 1, 2026): "a lot of people like the hypotheticals... visuals and easy explanations are very
# important in those". Among topics that fit equally well, a What If goes first whenever its series is allowed.
PREFERRED = ("What If",)


def slot(date):
    """The publish slot of a date: 17:00 UTC (correction test, rule 1; it was 12:00 New York before Dec 15, 2026)."""
    y, m, d = (int(x) for x in date.split("-"))
    return datetime(y, m, d, rules.PUBLISH_HOUR_UTC, 0, tzinfo=timezone.utc)


def fourth_wall_today(history, when, date):
    last = max((rules.row_time(r) for r in history if r.get("fourth_wall") and rules.row_time(r) and rules.row_time(r) < when), default=None)
    if last is None:
        days = None
        odds = 50   # none yet: start the habit soon, still not on a schedule
    else:
        days = (when - last).days
        odds = 0 if days < rules.FOURTH_WALL_MIN_GAP_DAYS else FW_ODDS.get(days, 100)
    draw = int(hashlib.sha256(f"downlink-cat-aside-{date}".encode()).hexdigest(), 16) % 100
    return {"today": draw < odds, "days_since_last": days, "odds_percent": odds}


def load_backlog():
    if not BACKLOG.exists():
        return []
    return json.loads(BACKLOG.read_text()).get("topics", [])


def waiting_shorts(history):
    """Shorts that are built (out/final.mp4, metadata.json) but not on the channel and not uploaded."""
    on_channel = {r.get("story_key") for r in history if r.get("story_key")} | {r.get("title") for r in history}
    out = []
    for d in sorted((ROOT / "shorts").glob("*/")):
        meta = rules.load_json(d / "metadata.json")
        if not meta or not (d / "out" / "final.mp4").exists() or (d / "upload.json").exists():
            continue
        if not meta.get("story_key") or meta.get("story_key") in on_channel or meta.get("title") in on_channel:
            continue
        out.append({"dir": str(d.relative_to(ROOT)), "title": meta.get("title"), "series": meta.get("series"),
                    "story_key": meta.get("story_key"), "fourth_wall": bool(meta.get("fourth_wall"))})
    return out


def pick_explainer(history, when, allowed_series, waiting=()):
    topics = load_backlog()
    used = {r.get("story_key") for r in history if r.get("story_key")} | {w["story_key"] for w in waiting}
    recent_news = [(r.get("title") or "").lower() for r in history
                   if rules.row_time(r) and timedelta(days=1.5) <= when - rules.row_time(r) <= timedelta(days=4.5)
                   and r.get("show") != "Space Explained"]
    last_run = {}
    for r in history:
        t = rules.row_time(r)
        if t and r.get("series") and t < when:
            last_run[r["series"]] = max(last_run.get(r["series"], t), t)
    out = []
    for t in topics:
        key = t.get("story_key") or f"explainer:{t['id']}"
        if key in used or t.get("series") not in allowed_series:
            continue
        meta = {"title": t["title"], "story_key": key, "subjects": t.get("subjects") or [], "series": t["series"]}
        if any(rules.same_subject(meta, r) for r in rules.in_window(history, when)) or rules.title_similarity(meta, history, when):
            continue
        paired = [k for k in t.get("pairs_with", []) if any(k.lower() in title for title in recent_news)]
        age = last_run.get(t["series"])
        fit = t.get("hero_fit", "none")
        out.append({"id": t["id"], "series": t["series"], "title": t["title"], "story_key": key, "tone": t.get("tone", "normal"),
                    "hero": t.get("hero"), "hero_fit": fit, "paired_with_recent_news": paired,
                    "_rank": (0 if paired else 1, {"strong": 0, "partial": 1}.get(fit, 2),
                              0 if t["series"] in PREFERRED else 1, age.timestamp() if age else 0)})
    out.sort(key=lambda x: x.pop("_rank"))
    return out, len(topics), sum(1 for t in topics if (t.get("story_key") or f"explainer:{t['id']}") in used)


def plan(history, date):
    when = slot(date)
    prev, nxt = rules.neighbours(history, when)
    blocked = {r["series"]: f'{word} this slot: "{r.get("title")}" ({r.get("date")})'
               for r, word in ((nxt, "scheduled after"), (prev, "ran before")) if r and r.get("series")}
    last_run = {s: max((rules.row_time(r) for r in history if r.get("series") == s and rules.row_time(r) < when), default=None)
                for s in runlog.SERIES}
    allowed = [s for s in runlog.SERIES if s not in blocked]
    allowed.sort(key=lambda s: (last_run[s] is not None, last_run[s] or when))
    mix = rules.show_mix(history, when, days=6)
    news_allowed = True   # correction test: news is never capped; the evergreen quota below decides the day
    recent = sorted((r for r in history if rules.row_time(r) and rules.is_short(r) and rules.TEST_START <= rules.row_time(r) < when
                     and not rules.trial_on(rules.row_time(r))),
                    key=rules.row_time)[-6:]
    evergreen_used = [r for r in recent if rules.peg_of(r) == "evergreen"]
    evergreen_allowed = len(evergreen_used) < rules.MAX_EVERGREEN_PER_7
    same_day = [r for r in history if rules.row_time(r) and ((rules.is_short(r) and abs((rules.row_time(r) - when).total_seconds()) < 20 * 3600)
                                                            or rules.row_time(r).date() == when.date())]
    fw = fourth_wall_today(history, when, date)
    waiting = waiting_shorts(history)
    for w in waiting:
        w["series_allowed_today"] = w["series"] in allowed
    # a pegged explainer (an explainer tied to a dated event, like the Europa Clipper flyby Shorts) may be any series
    picks, total, made = pick_explainer(history, when, [s for s in allowed if runlog.show_of(s) == "Space Explained"], waiting)
    if picks and picks[0]["tone"] == "solemn":
        fw["today"] = False
    if any(w["fourth_wall"] for w in waiting):   # a built Short already carries the aside; a second would break the 10-day gap
        fw["today"], fw["held_by_waiting_short"] = False, True
    return {
        "date": date, "slot_utc": when.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "already_scheduled": [{"title": r.get("title"), "publish_at": r.get("publish_at")} for r in same_day],
        "trial": rules.trial_on(when),
        "show": {"news_allowed": news_allowed, "last_6_days": {k: v for k, v in mix.items() if k},
                 "rule": "Correction test: the show mix is suspended; the peg decides the day."},
        "peg": {"evergreen_allowed": evergreen_allowed, "evergreen_in_last_6": len(evergreen_used),
                "last_6": [{"date": r.get("date"), "title": r.get("title"), "peg": rules.peg_of(r)} for r in recent],
                "rule": (f"Evergreen allowed today ({len(evergreen_used)} of the last {len(recent)} Shorts were evergreen; at most "
                         f"{rules.MAX_EVERGREEN_PER_7} in any 7). A news peg still goes first when a story clears the news bar."
                         if evergreen_allowed else
                         f"Today MUST be news-pegged: {len(evergreen_used)} of the last {len(recent)} Shorts were evergreen. "
                         f"A story from the last {rules.NEWS_PEG_PAST_HOURS} hours, else a dated event in the next {rules.NEWS_PEG_FUTURE_DAYS} days "
                         "(RUNBOOK step 1, the pegged path).")},
        "series": {"allowed": allowed, "blocked": blocked,
                   "last_run": {s: (t.strftime("%Y-%m-%d") if t else None) for s, t in last_run.items()}},
        "avoid": {"hook_type": prev.get("hook_type") if prev else None, "cat_opening": prev.get("cat_opening") if prev else None,
                  "bed": prev.get("bed") if prev else None,
                  "title_first_word": ((prev.get("title") or "").split() or [None])[0] if prev else None},
        "recent_titles_14d": [{"date": r.get("date"), "series": r.get("series"), "title": r.get("title"), "story_key": r.get("story_key")}
                              for r in rules.in_window(history, when)],
        "waiting": waiting,
        "explainer": {"next": picks[:5], "backlog_topics": total, "already_made": made,
                      "refill": total - made < 12},
        "fourth_wall": fw,
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--date", default=datetime.now(timezone.utc).strftime("%Y-%m-%d"))
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--offline", action="store_true", help="tests only: use the last channel snapshot")
    ap.add_argument("--backlog", action="store_true", help="list the explainer backlog and what has run")
    a = ap.parse_args()
    from autopublish import channel_history
    history, fail, info = channel_history(a.offline)
    if fail:
        print(fail, file=sys.stderr)
        sys.exit(2)
    if a.backlog:
        used = {r.get("story_key"): r for r in history if r.get("story_key")}
        for t in load_backlog():
            key = t.get("story_key") or f"explainer:{t['id']}"
            print(f"  {'made ' + used[key]['date'] if key in used else 'open           '}  {t['series']:<18}  {t['id']:<28} {t['title']}")
        return
    p = plan(history, a.date)
    if a.json:
        print(json.dumps(p, indent=1, ensure_ascii=False))
        return
    print(f"{p['date']} (slot {p['slot_utc']}); channel read {info.get('channel_read')}; log lines repaired: {info.get('log_lines_repaired', 0)}")
    if p["already_scheduled"]:
        print("  ALREADY SCHEDULED for this slot: " + "; ".join(f"{r['title']} ({r['publish_at']})" for r in p["already_scheduled"]) + ". Make nothing today.")
    if p["trial"]:
        print(f"  STYLE TRIAL \"{p['trial']}\" owns this day (PLAYBOOK.md, Style trials). The daily run makes nothing today, even when "
              "nothing is scheduled yet: log skipped and say so in the report.")
    print(f"  peg: {p['peg']['rule']}")
    print(f"  series allowed (least recent first): {', '.join(p['series']['allowed'])}")
    for s, why in p["series"]["blocked"].items():
        print(f"  not {s}: {why}")
    av = p["avoid"]
    print(f"  do not repeat: hook type {av['hook_type']}, cat opening {av['cat_opening']}, bed {av['bed']}, a title starting with \"{av['title_first_word']}\"")
    fw = p["fourth_wall"]
    print(f"  fourth-wall aside today: {'YES' if fw['today'] else 'no'} (days since the last: {fw['days_since_last']}, odds {fw['odds_percent']}%)")
    for w in p["waiting"]:
        print(f"  BUILT AND WAITING: {w['dir']} (\"{w['title']}\", {w['series']}): "
              + ("its series is allowed today; on a day without news that clears the bar, publish it (RUNBOOK step 10) instead of making a new Short"
                 if w["series_allowed_today"] else "its series is blocked today; it waits"))
    ex = p["explainer"]
    print(f"  explainer backlog: {ex['backlog_topics']} topics, {ex['already_made']} made" + ("; REFILL: fewer than 12 left" if ex["refill"] else ""))
    for t in ex["next"]:
        print(f"    next: {t['series']:<18} {t['id']:<24} hero {str(t['hero']):<8}({t['hero_fit']:<7}) {t['title']}" + (f"   (pairs with recent news: {', '.join(t['paired_with_recent_news'])})" if t["paired_with_recent_news"] else ""))
    print("  titles of the last 14 days (no story, main noun phrase or pattern from these):")
    for r in p["recent_titles_14d"]:
        print(f"    {r['date']}  {r['series'] or '-':<18} {r['title']}")


if __name__ == "__main__":
    main()
