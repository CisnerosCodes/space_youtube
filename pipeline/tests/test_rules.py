#!/usr/bin/env python3
"""Replay the channel's real history through the repeat rules (run: python3 pipeline/tests/test_rules.py).

The history is the 18 Shorts that were on the channel on Nov 30, 2026 (titles and times from the YouTube Data API).
Each Short is offered to the gates with only the Shorts before it as history, the way the daily run would have
seen it if the log had not gone missing. The seven Voyager Shorts must stop at one.
"""
import pathlib, sys
from datetime import datetime, timezone

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import rules  # noqa: E402

HISTORY = [
    ("2026-10-17T16:00:00Z", "Launch Day", "Japan's MMX launches Mon. Oct. 19 to grab a piece of Phobos"),
    ("2026-10-18T16:00:00Z", "By the Numbers", "Perseverance Sets the Off-World Driving Record (Oct. 11, 2026)"),
    ("2026-10-19T16:00:00Z", "Just Discovered", "Webb finds the dwarf galaxy behind the farthest fast radio burst"),
    ("2026-10-20T16:00:00Z", "How Does That Work", "How Artemis II's Heat Shield Beat Artemis I (NASA, Oct. 15, 2026)"),
    ("2026-10-21T15:27:00Z", "Launch Day", "Japan Just Launched a Heist on a Mars Moon (MMX, Oct. 2026)"),
    ("2026-11-11T17:00:00Z", "Just Discovered", "Chandra Unmasks a Supernova Impostor Star (Nov. 9, 2026)"),
    ("2026-11-12T17:00:00Z", "How Does That Work", "How NASA's ESCAPADE Slingshot Past Earth to Mars (Nov. 9, 2026)"),
    ("2026-11-13T17:00:00Z", "How Does That Work", "How Hubble Sees One Galaxy Four Times (NASA, Nov. 12, 2026)"),
    ("2026-11-16T17:00:00Z", "By the Numbers", "Wednesday, Nov. 18: Voyager 1 Reaches One Light-Day From Earth"),
    ("2026-11-17T17:00:00Z", "By the Numbers", "Nov. 18: Voyager 1 Will Be One Light-Day From Earth"),
    ("2026-11-18T17:00:00Z", "By the Numbers", "Nov. 18, 2026: Voyager 1 Is Now One Light-Day From Earth"),
    ("2026-11-19T17:00:00Z", "By the Numbers", "Voyager 1 Is Now One Light-Day From Earth (Nov. 18, 2026)"),
    ("2026-11-20T17:00:00Z", "By the Numbers", "Voyager 1 Reaches One Light-Day From Earth (Nov. 18, 2026)"),
    ("2026-11-21T17:00:00Z", "By the Numbers", "Voyager 1 Is Now One Light-Day From Earth (Nov. 18, 2026)"),
    ("2026-11-22T17:00:00Z", "By the Numbers", "One Light-Day From Earth: Voyager 1's Nov. 18 Milestone"),
    ("2026-11-24T17:00:00Z", "By the Numbers", "ESCAPADE's Parting Look at Earth, 38,500 Miles Away (Nov. 9)"),
    ("2026-11-27T17:00:00Z", "How Does That Work", "Europa Clipper Slingshots Past Earth on Dec. 3, 2026"),
    ("2026-11-28T17:00:00Z", "How Does That Work", "Why Europa Clipper Is Coming Back to Earth (Dec. 3, 2026)"),
]
NOW = datetime(2026, 11, 30, tzinfo=timezone.utc)


def row(i):
    at, series, title = HISTORY[i]
    return {"publish_at": at, "date": at[:10], "series": series, "title": title, "video_id": f"v{i}"}


def offer(i, accepted):
    at, series, title = HISTORY[i]
    meta = {"title": title, "series": series, "story_key": "x:y", "subjects": [], "hook_type": "number"}
    when = rules.parse_utc(at)
    hist = [row(j) for j in accepted]
    out = [f for f in rules.story_rules(meta, hist, when) if "subjects is required" not in f]
    out += rules.title_similarity(meta, hist, when)
    out += [f for f in rules.rotation_rules(meta, {}, hist, when) if "series" in f]
    return out


def test_replay():
    accepted, blocked = [], {}
    for i in range(len(HISTORY)):
        fails = offer(i, accepted)
        if fails:
            blocked[i] = fails
        else:
            accepted.append(i)
    titles = [HISTORY[i][2] for i in accepted]
    voyager = [t for t in titles if "Voyager" in t]
    assert len(voyager) == 1, voyager                      # seven went out; one may
    clipper = [t for t in titles if "Europa Clipper" in t]
    assert len(clipper) == 1, clipper                      # back-to-back days on one story
    escapade = [t for t in titles if "ESCAPADE" in t]
    assert len(escapade) == 1, escapade                    # twice in 12 days with no declared new facts
    assert 7 not in accepted                               # Hubble: two How Does That Work in a row
    for i in (0, 1, 2, 3, 5):                              # distinct stories on distinct days pass
        assert i in accepted, (HISTORY[i][2], blocked.get(i))
    return accepted, blocked


def test_titles():
    for _, _, t in HISTORY:
        f = rules.title_rules({"title": t}, NOW)
        if "Webb finds" in t:
            assert any("characters" in x for x in f), t    # 64 characters, no date
        else:
            assert any("date" in x for x in f), t          # every other title carried a date
    assert rules.title_rules({"title": "The space station is falling right now"}, NOW) == []
    assert rules.title_rules({"title": "The 1977 record that is still flying"}, NOW) == []   # a history year is fine
    assert rules.title_rules({"title": "Europa Clipper flies past Earth in 2026"}, NOW)
    assert rules.title_rules({"title": "x" * 60}, NOW) and not rules.title_rules({"title": "x" * 59}, NOW)


def test_follow_up():
    hist = [{"publish_at": "2026-11-27T17:00:00Z", "date": "2026-11-27", "series": "Launch Day", "video_id": "a1",
             "title": "Europa Clipper Slingshots Past Earth", "story_key": "europa-clipper:earth-flyby-preview"}]
    meta = {"title": "Clipper skimmed Earth and left faster", "series": "Just Discovered", "subjects": ["Europa Clipper"],
            "description": "Europa Clipper flew past Earth.", "story_key": "europa-clipper:earth-flyby-result", "hook_type": "number"}
    when = rules.parse_utc("2026-12-04T17:00:00Z")
    assert any("already covered" in f for f in rules.story_rules(meta, hist, when))
    meta.update(follow_up_of="a1", new_facts=["closest approach altitude", "speed gained"])
    claims = ["Closest approach altitude was 2,000 miles.", "Speed gained from the flyby."]
    assert rules.story_rules(meta, hist, when, claims) == []
    assert any("day after" in f for f in rules.story_rules(meta, hist, rules.parse_utc("2026-11-28T17:00:00Z"), claims))
    assert any("not found as claims" in f for f in rules.story_rules(meta, hist, when, ["Something else."]))
    hist.append({"publish_at": "2026-12-01T17:00:00Z", "date": "2026-12-01", "series": "By the Numbers", "video_id": "a2",
                 "title": "How close Europa Clipper gets", "story_key": "europa-clipper:distance"})
    assert any("one follow-up at most" in f for f in rules.story_rules(meta, hist, when, claims))


def test_rotation_and_fourth_wall():
    prev = {"publish_at": "2026-11-29T17:00:00Z", "date": "2026-11-29", "series": "What If", "title": "t", "video_id": "p",
            "hook_type": "question", "cat_opening": "peek", "bed": "bedA_pluck", "fourth_wall": True}
    when = rules.parse_utc("2026-11-30T17:00:00Z")
    meta = {"title": "n", "series": "What If", "hook_type": "question", "fourth_wall": True}
    rep = {"hook": {"type": "question"}, "cat": {"opening": "peek"}, "bed": "bedA_pluck", "fourthWall": True}
    f = rules.rotation_rules(meta, rep, [prev], when)
    assert sum("rotation:" in x for x in f) == 4, f       # series, hook, pose, bed
    assert any("within 10 days" in x for x in rules.fourth_wall_rules(meta, rep, [prev], when))
    meta2 = {"title": "n", "series": "By the Numbers", "hook_type": "number", "fourth_wall": False}
    rep2 = {"hook": {"type": "number"}, "cat": {"opening": "tether"}, "bed": "bedB_lofi", "fourthWall": False}
    assert rules.rotation_rules(meta2, rep2, [prev], when) == []
    assert rules.fourth_wall_rules(meta2, rep2, [prev], when) == []
    assert rules.fourth_wall_rules({"fourth_wall": True, "tone": "solemn"}, {"fourthWall": True}, [], when)



def test_record_tags():
    """The rotation record survives a lost log: upload writes it as tags, the channel sync reads it back."""
    import youtube_upload, channel_sync
    meta = {"title": "t", "description": "d", "tags": ["space", "What If"], "story_key": "explainer:body-in-space",
            "hook_type": "question", "fourth_wall": True}
    rep = {"cat": {"opening": "zero_g"}, "bed": "bedC_chip"}
    tags = youtube_upload.body_for(meta, "2026-12-01T17:00:00Z", rep)["snippet"]["tags"]
    back = channel_sync.record_from_tags(tags)
    assert back == {"story_key": "explainer:body-in-space", "hook_type": "question", "cat_opening": "zero_g",
                    "bed": "bedC_chip", "fourth_wall": True}, back
    assert channel_sync.series_from_tags(tags) == "What If"
    plain = channel_sync.record_from_tags(["space", "What If"])       # an upload from before the record tags
    assert plain["story_key"] is None and plain["fourth_wall"] is None
    meta["fourth_wall"] = False
    assert channel_sync.record_from_tags(youtube_upload.body_for(meta, "x", rep)["snippet"]["tags"])["fourth_wall"] is False
    assert all(len(t) <= 60 and " " not in t for t in tags if t.startswith("dc-"))



def test_long_form_takes_no_short_slot():
    """The weekly long-form video must not block the daily Short's slot, series, hook or bed."""
    when = rules.parse_utc("2026-12-01T17:00:00Z")
    longf = {"publish_at": "2026-12-01T22:00:00Z", "date": "2026-12-01", "series": "This Week in Space", "format": "long",
             "title": "The crater humans left on an asteroid", "video_id": "L1", "hook_type": "reveal", "bed": "bedA_pluck"}
    synced = {"publish_at": "2026-11-30T17:00:00Z", "date": "2026-11-30", "series": None, "seconds": 523,
              "title": "Some long video", "video_id": "L2"}
    prev = {"publish_at": "2026-11-28T17:00:00Z", "date": "2026-11-28", "series": "How Does That Work", "title": "t", "video_id": "S1"}
    p, n = rules.neighbours([prev, longf, synced], when)
    assert p is prev and n is None, (p, n)
    meta = {"title": "n", "series": "What If", "hook_type": "reveal"}
    assert rules.rotation_rules(meta, {"bed": "bedA_pluck"}, [prev, longf, synced], when) == []
    assert sum(rules.show_mix([prev, longf, synced], when, days=7).values()) == 1   # only the Short counts
    assert not rules.is_short(longf) and not rules.is_short(synced) and rules.is_short(prev)
    # the first-word rule compares with the previous Short, not the long-form episode published after it
    meta2 = {"title": "The space station is falling right now", "series": "What If", "hook_type": "reveal"}
    later = rules.parse_utc("2026-12-02T17:00:00Z")
    assert not any("same word" in f for f in rules.title_similarity(meta2, [prev, longf], later))

if __name__ == "__main__":
    accepted, blocked = test_replay()
    test_titles(); test_follow_up(); test_rotation_and_fourth_wall(); test_record_tags(); test_long_form_takes_no_short_slot()
    print(f"replay: {len(accepted)} of {len(HISTORY)} Shorts would have gone out; {len(blocked)} blocked:")
    for i, fails in blocked.items():
        print(f"  {HISTORY[i][0][:10]}  {HISTORY[i][2]}\n      {fails[0][:170]}")
    print("all tests passed")
