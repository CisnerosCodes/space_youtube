#!/usr/bin/env python3
"""Read what is really on the channel and repair the publish log from it.

usage:
  python3 pipeline/channel_sync.py [--json] [--no-append]

Why: between Nov 12 and Nov 28, 2026 the daily run uploaded 12 Shorts whose log lines never reached GitHub, so
every new run started from a log that did not know about them. The "already covered" check passed seven Voyager
Shorts in a row. The channel itself is the only record that cannot go missing, so every run starts here and the
publish gate (pipeline/autopublish.py) refuses to upload without a fresh snapshot.

What it does (YouTube Data API v3, read only, the channel's own token from YT_CLIENT_ID, YT_CLIENT_SECRET,
YT_REFRESH_TOKEN; nothing is printed from them):
  1. channels.list(mine) for the uploads playlist and the channel totals;
  2. playlistItems.list for every upload; videos.list for title, tags, publish time, schedule, privacy,
     duration, views and likes;
  3. writes pipeline/log/channel_state.json: the snapshot the gates read (fetched time, totals, every video);
  3b. appends one line to pipeline/log/views.jsonl (pipeline/views.py): every public video's views and the channel
     totals, so views at 48 hours and 7 days can be read later (the Analytics API is disabled);
  4. appends to pipeline/log/published.jsonl one line for every video the log does not have (marked
     "source": "channel_sync"). The series comes from the video's tags when one of the series names is a tag;
     the story key, hook type, cat opening pose, bed and aside flag come from the record tags that
     pipeline/youtube_upload.py writes on every upload (dc-key-..., dc-hook-..., dc-pose-..., dc-bed-..., dc-aside).
     Videos uploaded before Nov 30, 2026 have no record tags, so those fields stay null for them.
     Existing lines are never changed.

Exit 0: snapshot written. Exit 2: no credentials or the API refused (the gate then fails closed).
"""
import argparse, json, re, sys, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import log as runlog  # noqa: E402

API = "https://www.googleapis.com/youtube/v3"
STATE = runlog.LOG_DIR / "channel_state.json"


def api(path, token, **params):
    url = f"{API}/{path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}", "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def iso_seconds(d):
    m = re.fullmatch(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", d or "")
    return (int(m.group(1) or 0) * 3600 + int(m.group(2) or 0) * 60 + int(m.group(3) or 0)) if m else None


def fetch(token):
    ch = api("channels", token, part="contentDetails,statistics,snippet", mine="true")["items"][0]
    uploads = ch["contentDetails"]["relatedPlaylists"]["uploads"]
    ids, page = [], None
    while True:
        kw = {"part": "contentDetails", "playlistId": uploads, "maxResults": 50}
        if page:
            kw["pageToken"] = page
        r = api("playlistItems", token, **kw)
        ids += [it["contentDetails"]["videoId"] for it in r.get("items", [])]
        page = r.get("nextPageToken")
        if not page:
            break
    videos = []
    for i in range(0, len(ids), 50):
        r = api("videos", token, part="snippet,status,statistics,contentDetails", id=",".join(ids[i:i + 50]), maxResults=50)
        for v in r.get("items", []):
            sn, st, ss = v["snippet"], v["status"], v.get("statistics", {})
            live = st.get("publishAt") or sn.get("publishedAt")   # a scheduled private video has status.publishAt
            videos.append({
                "video_id": v["id"], "title": sn.get("title"), "tags": sn.get("tags", []),
                "publish_at": live, "privacy": st.get("privacyStatus"), "scheduled": bool(st.get("publishAt")),
                "seconds": iso_seconds(v.get("contentDetails", {}).get("duration")),
                "views": int(ss.get("viewCount", 0)), "likes": int(ss.get("likeCount", 0)),
                "comments": int(ss.get("commentCount", 0)),
                "series": series_from_tags(sn.get("tags", [])),
            })
    videos.sort(key=lambda v: v["publish_at"] or "")
    st = ch.get("statistics", {})
    return {"fetched": runlog.now_iso(), "channel_id": ch["id"], "title": ch["snippet"]["title"],
            "subscribers": int(st.get("subscriberCount", 0)), "views": int(st.get("viewCount", 0)),
            "video_count": int(st.get("videoCount", 0)), "videos": videos}


def series_from_tags(tags):
    low = {t.strip().lower() for t in tags or []}
    for s in runlog.SERIES:
        if s.lower() in low:
            return s
    return None


def record_from_tags(tags):
    """The rotation record that pipeline/youtube_upload.py wrote into the video's tags (dc-key-..., dc-hook-...)."""
    rec = {"story_key": None, "hook_type": None, "cat_opening": None, "bed": None, "fourth_wall": None, "peg": None}
    seen = False
    for t in tags or []:
        if not t.startswith("dc-"):
            continue
        seen = True
        if t.startswith("dc-key-"):
            rec["story_key"] = t[7:].replace("--", ":")
        elif t.startswith("dc-hook-"):
            rec["hook_type"] = t[8:]
        elif t.startswith("dc-pose-"):
            rec["cat_opening"] = t[8:]
        elif t.startswith("dc-bed-"):
            rec["bed"] = t[7:]
        elif t == "dc-aside":
            rec["fourth_wall"] = True
        elif t.startswith("dc-peg-"):
            rec["peg"] = t[7:]
    if seen and rec["fourth_wall"] is None:
        rec["fourth_wall"] = False   # uploaded with record tags and no aside tag: it had no aside
    return rec


def append_missing(state):
    have = {r.get("video_id") for r in runlog.read_jsonl(runlog.PUBLISHED)}
    added = []
    for v in state["videos"]:
        if v["video_id"] in have or not v["publish_at"]:
            continue
        rec = {"logged": runlog.now_iso(), "date": v["publish_at"][:10], "publish_at": v["publish_at"],
               "short_id": None, "series": v["series"], "show": runlog.show_of(v["series"]), "title": v["title"],
               "video_id": v["video_id"], "url": f"https://youtube.com/shorts/{v['video_id']}",
               "privacy_at_upload": None, "uploaded_at": None, "short_dir": None, "seconds": v.get("seconds"),
               "format": "long" if (v.get("seconds") or 0) > 180 else "short",
               **record_from_tags(v.get("tags")), "source": "channel_sync"}
        runlog._append(runlog.PUBLISHED, rec)
        added.append(rec)
    return added


def load_state(max_age_hours=None):
    """The last snapshot, or None when it is missing or older than max_age_hours."""
    if not STATE.exists():
        return None
    try:
        s = json.loads(STATE.read_text())
    except ValueError:
        return None
    if max_age_hours is not None:
        age = datetime.now(timezone.utc) - datetime.fromisoformat(s["fetched"].replace("Z", "+00:00"))
        if age.total_seconds() > max_age_hours * 3600:
            return None
    return s


def sync(append=True):
    """Fetch, write the snapshot, append the missing log lines. Returns (state, added). Raises on failure."""
    from youtube_upload import access_token
    state = fetch(access_token())
    STATE.parent.mkdir(parents=True, exist_ok=True)
    STATE.write_text(json.dumps(state, indent=1, ensure_ascii=False) + "\n")
    try:   # the correction test's views log (pipeline/views.py): every channel read is a snapshot
        import views
        views.append_snapshot(state)
    except Exception as e:  # never let the log stop a run
        print(f"warning: views snapshot not written ({e})", file=sys.stderr)
    return state, (append_missing(state) if append else [])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--json", action="store_true", help="print the snapshot")
    ap.add_argument("--no-append", action="store_true", help="write the snapshot only; leave published.jsonl alone")
    a = ap.parse_args()
    try:
        state, added = sync(append=not a.no_append)
    except SystemExit as e:
        print(f"channel sync failed: {e}", file=sys.stderr)
        sys.exit(2)
    except (urllib.error.URLError, urllib.error.HTTPError, KeyError, IndexError, ValueError) as e:
        body = e.read().decode(errors="replace")[:300] if isinstance(e, urllib.error.HTTPError) else ""
        print(f"channel sync failed: {e} {body}", file=sys.stderr)
        sys.exit(2)
    if a.json:
        print(json.dumps(state, indent=1, ensure_ascii=False))
        return
    vs = state["videos"]
    views = sorted(v["views"] for v in vs if v["privacy"] == "public")
    median = views[len(views) // 2] if len(views) % 2 else (sum(views[len(views) // 2 - 1:len(views) // 2 + 1]) / 2 if views else 0)
    print(f"{state['title']}: {len(vs)} videos, {state['views']} views, {state['subscribers']} subscribers; "
          f"median views per public video {median:g}; subscribers per 1,000 views "
          f"{(state['subscribers'] / state['views'] * 1000 if state['views'] else 0):.1f}")
    for v in vs:
        print(f"  {(v['publish_at'] or '')[:10]}  {v['privacy']:<8}{' (scheduled)' if v['scheduled'] and v['privacy'] != 'public' else ''} "
              f"{v['views']:>6} views  {v['series'] or '-':<18}  {v['title']}")
    print(f"published.jsonl: {len(added)} line(s) added from the channel" + (": " + ", ".join(r["video_id"] for r in added) if added else ""))


if __name__ == "__main__":
    main()
