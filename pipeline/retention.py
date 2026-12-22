#!/usr/bin/env python3
"""Read retention per Short from the YouTube Analytics API and write the table.

  python3 pipeline/retention.py

Writes pipeline/log/retention.md. The API lags two to three days, so the newest Shorts are missing or partial.
"Stayed" is engaged views over views: the share of plays that were watched past the first moments, not swiped away.
"At N s" is the audience still watching at that second; it can pass 100% because replays count.
Needs YT_CLIENT_ID, YT_CLIENT_SECRET and YT_REFRESH_TOKEN. Reads only; changes nothing on the channel.
"""
import json
import statistics
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import channel_sync
from youtube_upload import access_token

OUT = Path(__file__).resolve().parent / "log" / "retention.md"
API = "https://youtubeanalytics.googleapis.com/v2/reports?"
MARKS = (3, 5, 10, 15)
MIN_VIEWS = 60          # below this a curve is a handful of people
SHORT_MAX_S = 180


def at_second(curve, seconds, second):
    """Audience ratio at `second`, from rows of [elapsed ratio, audience ratio]. None without a curve."""
    if not curve or not seconds:
        return None
    return min(curve, key=lambda row: abs(row[0] * seconds - second))[1]


def stayed(views, engaged):
    return engaged / views if views else None


def median(values):
    values = [v for v in values if v is not None]
    return statistics.median(values) if values else None


def query(token, **params):
    params = {"ids": "channel==MINE", "startDate": "2026-10-14",
              "endDate": datetime.now(timezone.utc).strftime("%Y-%m-%d"), **params}
    req = urllib.request.Request(API + urllib.parse.urlencode(params), headers={"Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r).get("rows") or []


def pct(x):
    return "-" if x is None else f"{round(100 * x)}%"


def main():
    token = access_token()
    try:
        rows = query(token, metrics="views,engagedViews,averageViewPercentage,subscribersGained",
                     dimensions="video", sort="-views", maxResults=200)
    except urllib.error.HTTPError as e:
        sys.exit(f"YouTube Analytics answered {e.code}: {e.read().decode(errors='replace')[:300]}")
    stats = {r[0]: r[1:] for r in rows}
    videos = [v for v in channel_sync.fetch(token)["videos"]
              if v["video_id"] in stats and v["seconds"] <= SHORT_MAX_S and stats[v["video_id"]][0] >= MIN_VIEWS]
    videos.sort(key=lambda v: v["publish_at"])
    with ThreadPoolExecutor(6) as ex:
        curves = list(ex.map(lambda v: query(token, metrics="audienceWatchRatio", dimensions="elapsedVideoTimeRatio",
                                             filters="video==" + v["video_id"]), videos))
    lines = [f"# Retention per Short (read {datetime.now(timezone.utc):%Y-%m-%dT%H:%MZ}, Shorts with {MIN_VIEWS}+ views)", "",
             "| Date | Title | Views | Stayed | " + " | ".join(f"At {m} s" for m in MARKS) + " | Average viewed | Subscribers gained |",
             "|---" * (6 + len(MARKS)) + "|"]
    columns = [[] for _ in range(1 + len(MARKS))]
    for v, curve in zip(videos, curves):
        views, engaged, average, subs = stats[v["video_id"]]
        cells = [stayed(views, engaged)] + [at_second(curve, v["seconds"], m) for m in MARKS]
        for column, cell in zip(columns, cells):
            column.append(cell)
        title = v["title"].replace("|", "/")
        lines.append(f"| {v['publish_at'][:10]} | {title} | {views} | " + " | ".join(map(pct, cells)) + f" | {round(average)}% | {subs} |")
    lines += ["", "Medians: stayed " + pct(median(columns[0])) + ", "
              + ", ".join(f"at {m} s {pct(median(c))}" for m, c in zip(MARKS, columns[1:])) + ". Target at 15 s: 70%.", ""]
    OUT.write_text("\n".join(lines))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
