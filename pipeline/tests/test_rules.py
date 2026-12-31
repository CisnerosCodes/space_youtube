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
                    "bed": "bedC_chip", "fourth_wall": True, "peg": None}, back
    meta["peg"] = "evergreen"
    assert channel_sync.record_from_tags(youtube_upload.body_for(meta, "x", rep)["snippet"]["tags"])["peg"] == "evergreen"
    del meta["peg"]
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

def test_correction_test():
    """The owner's rules of Dec 15, 2026, checked against the titles that worked and the ones that did not."""
    when = rules.parse_utc("2026-12-16T17:00:00Z")
    def pk(title, subjects, peg, hook):
        return rules.packaging_rules({"title": title, "subjects": subjects, "peg": peg, "title_hook": hook}, [], when)
    # winners: concrete, named, pegged to an event or a direct question
    assert pk("What happens if you fall into Jupiter", ["Jupiter"], "evergreen", "consequence") == []
    assert pk("Why Europa Clipper Is Coming Back to Earth", ["Europa Clipper"], "news", "consequence") == []
    assert pk("How did Voyager 2 more than double its speed?", ["Voyager 2"], "evergreen", "number") == []
    assert rules.title_rules({"title": "Europa Clipper Slingshots Past Earth on Dec. 3", "peg": "news"}, when) == []
    # weak: poetic and abstract
    assert pk("570 light-years apart, and still not touching", ["Gaia"], "evergreen", "number")       # names nothing, no question
    assert pk("Europa has an ocean with no beach anywhere", ["Europa"], "evergreen", "consequence")   # not a question
    assert pk("How spacecraft steal speed from planets", ["Voyager 2"], "evergreen", "consequence")   # names no mission
    assert pk("Voyager 2 stole speed", ["Voyager 2"], "news", "number")                                # no number in it
    # dates: only a news peg, never as a bracketed stamp
    assert rules.title_rules({"title": "Europa Clipper Slingshots Past Earth on Dec. 3", "peg": "evergreen"}, when)
    assert rules.title_rules({"title": "Chandra Unmasks an Impostor Star (Nov. 9)", "peg": "news"}, when)
    # no title opens the same way twice in 7 days
    prev = {"publish_at": "2026-12-14T17:00:00Z", "date": "2026-12-14", "title": "What happens if you fall into Jupiter",
            "subjects": ["Jupiter"], "video_id": "p1"}
    f = rules.packaging_rules({"title": "What happens if you stand on Titan", "subjects": ["Titan"], "peg": "evergreen",
                               "title_hook": "consequence"}, [prev], when)
    assert any("opens like" in x for x in f), f
    # the quota: at most 2 evergreen in any 7 Shorts, counted from the test start
    def row(day, peg, vid):
        return {"publish_at": f"2026-12-{day}T17:00:00Z", "date": f"2026-12-{day}", "title": vid, "video_id": vid, "peg": peg}
    hist = [row(14, "evergreen", "old")] + [row(15, "evergreen", "a"), row(16, "news", "b"), row(17, "evergreen", "c")]
    t18 = rules.parse_utc("2026-12-18T17:00:00Z")
    assert any("at most 2" in x for x in rules.peg_rules({"peg": "evergreen"}, hist, t18))   # Dec 14 does not count; 15 and 17 do
    assert rules.peg_rules({"peg": "evergreen"}, hist[:3], t18) == []
    news = {"peg": "news", "peg_event": {"what": "launch", "date": "2026-12-20", "source": "https://www.nasa.gov/x"}}
    assert rules.peg_rules(news, hist, t18, "| 1 | c | \"q\" | https://www.nasa.gov/x |") == []
    old = dict(news, peg_event={"what": "launch", "date": "2026-12-10", "source": "https://www.nasa.gov/x"})
    assert any("neither in the last" in x for x in rules.peg_rules(old, hist, t18, "https://www.nasa.gov/x"))
    assert any("not a source" in x for x in rules.peg_rules(news, hist, t18, "nothing"))
    assert rules.peg_of({"story_key": "explainer:gravity-assist"}) == "evergreen"
    # opening: the hook holds 1.5 s and names the subject
    rep = {"beats": [{"type": "hook", "T0": 0, "T1": 81}], "hook": {"text": "Voyager 2 stole speed from the planets"}}
    assert rules.opening_rules({"subjects": ["Voyager 2"]}, rep) == []
    assert rules.opening_rules({"subjects": ["Voyager 2"]}, {"beats": [{"type": "hook", "T0": 0, "T1": 30}], "hook": rep["hook"]})
    assert rules.opening_rules({"subjects": ["Io"]}, {"beats": rep["beats"], "hook": {"text": "The ground rises like the sea"}})
    # never two uploads on the same day, long-form included
    longf = {"publish_at": "2026-12-16T22:00:00Z", "date": "2026-12-16", "title": "Episode", "video_id": "L", "format": "long"}
    assert rules.same_day_rules([longf], when) and not rules.same_day_rules([prev], when)


def test_style_trial():
    """Owner, Dec 26, 2026: on a trial's days only the trial style goes out, and every other rule still applies."""
    day, after = rules.parse_utc("2026-12-28T17:00:00Z"), rules.parse_utc("2026-12-30T17:00:00Z")
    assert rules.trial_on(day) == "channel-9" and rules.trial_on(after) is None
    assert rules.trial_rules({"trial": "channel-9"}, day) == [] and rules.trial_rules({}, after) == []
    assert rules.trial_rules({}, day) and rules.trial_rules({"trial": "channel-9"}, after) and rules.trial_rules({"trial": "x"}, day)
    def row(d, vid):
        return {"publish_at": f"2026-12-{d}T17:00:00Z", "date": f"2026-12-{d}", "title": vid, "video_id": vid, "peg": "evergreen"}
    hist = [row(25, "a"), row(26, "b"), row(27, "t1")]
    assert rules.peg_rules({"peg": "evergreen", "trial": "channel-9"}, hist, day) == []
    assert rules.peg_rules({"peg": "evergreen"}, hist, day)                      # the quota still holds outside the trial style
    assert rules.peg_rules({"peg": "evergreen"}, hist[1:], after) == []          # a trial Short does not use up the quota
    meta = {"title": "This Dead NASA Satellite Was Still Calling 12 Years Later", "subjects": ["NASA Satellite"],
            "peg": "evergreen", "title_hook": "number", "trial": "channel-9"}
    assert rules.packaging_rules(meta, [], day) == []
    assert rules.packaging_rules(dict(meta, trial=None), [], after)              # not a question
    assert rules.packaging_rules(dict(meta, title="It Was Still Calling"), [], day)   # a trial title still names the subject
    giant = datetime(2027, 1, 1, 17, tzinfo=timezone.utc)                         # from the giant cat on: no question titles
    gm = {"title": "Opportunity Sent One Last Picture", "subjects": ["Opportunity"], "peg": "evergreen", "title_hook": "number", "trial": "giant-cat"}
    assert rules.trial_on(giant) == "giant-cat" and rules.packaging_rules(gm, [], giant) == []
    assert rules.packaging_rules(dict(gm, title="What Was the Last Picture Opportunity Sent?"), [], giant)


def test_retention_maths():
    import retention
    curve = [[0.1, 1.2], [0.25, 0.8], [0.5, 0.6], [1.0, 0.2]]
    assert retention.at_second(curve, 40, 10) == 0.8 and retention.at_second(curve, 40, 39) == 0.2
    assert retention.at_second([], 40, 10) is None
    assert retention.stayed(200, 90) == 0.45 and retention.stayed(0, 0) is None
    assert retention.median([None, 1, 3]) == 2 and retention.median([None]) is None


if __name__ == "__main__":
    accepted, blocked = test_replay()
    test_titles(); test_follow_up(); test_rotation_and_fourth_wall(); test_record_tags(); test_long_form_takes_no_short_slot(); test_correction_test(); test_retention_maths()
    print(f"replay: {len(accepted)} of {len(HISTORY)} Shorts would have gone out; {len(blocked)} blocked:")
    for i, fails in blocked.items():
        print(f"  {HISTORY[i][0][:10]}  {HISTORY[i][2]}\n      {fails[0][:170]}")
    print("all tests passed")
