"""The channel's repeat and packaging rules as code (PLAYBOOK.md: Hard rules, Growth rules, Packaging).

Pure functions: they take this Short's metadata and the publish history (pipeline/log/published.jsonl rows, repaired
from the channel by pipeline/channel_sync.py) and return a list of failures. pipeline/autopublish.py runs all of
them and uploads nothing when any fails. Standard library only.

  title_rules(meta)                          under 60 characters, no date in the title
  story_rules(meta, history, when, facts)    one story, one Short in 14 days; a follow-up needs new facts and a gap
  title_similarity(meta, history, when)      no shared main noun phrase, near-copy or pattern within 14 days
  rotation_rules(meta, report, history, when) series, hook type, cat opening pose and bed never twice in a row
  fourth_wall_rules(meta, history, when)     the aside at most once in 10 days, never on a solemn topic
  loop_rules(video)                          first and last frame match; no silence over 0.4 s at either end

The history is everything on the channel, so "the last 14 days" means what viewers actually saw.

Correction test from Dec 15, 2026 (PLAYBOOK.md, Correction test; the owner's rules 1 to 7):
  peg_rules(meta, history, when, factcheck)  a Short is news-pegged or evergreen; at most 2 evergreen in any 7 Shorts
  packaging_rules(meta, history, when)       names the object or mission, a concrete hook, an evergreen title is a
                                             direct question or a "what happens if" premise, no title frame twice in 7 days
  opening_rules(meta, report)                the hook picture holds at least 1.5 s and its on-screen text names the subject
  trial_rules(meta, when)                    on a style trial's days only that style goes out (PLAYBOOK.md, Style trials)
  same_day_rules(history, when)              never two uploads (Short or long-form) on the same UTC day
"""
import difflib, json, re, subprocess
from datetime import datetime, timedelta, timezone

# ---------------------------------------------------------------- correction test (owner, Dec 15, 2026)
TEST_START = datetime(2026, 12, 15, tzinfo=timezone.utc)   # the peg quota counts Shorts from this day on
TEST_REVIEW = datetime(2026, 12, 28, tzinfo=timezone.utc)  # review day; the rules stay until the owner changes them
PUBLISH_HOUR_UTC = 17                                      # rule 1: one Short a day at 17:00 UTC
MAX_EVERGREEN_PER_7 = 2                                    # rule 3: at least 5 of every 7 Shorts are news-pegged
NEWS_PEG_PAST_HOURS = 72                                   # rule 3: a real event from the last 72 hours
NEWS_PEG_FUTURE_DAYS = 14                                  # rule 3: or a dated upcoming one (horizon set by the pipeline)
OPENING_MIN_FRAMES = 45                                    # rule 6: 1.5 s at 30 fps
FRAME_WINDOW_DAYS = 7                                      # rule 5: no title pattern from the last 7 days
PEGS = ("news", "evergreen")

# ---------------------------------------------------------------- style trials (owner, Dec 26, 2026)
# The owner ended the correction test on Dec 26 and started three-day style trials. On a trial's days only a Short that
# declares that trial in metadata.json ("trial": "<name>") may go out, so the old style cannot upload beside it. The
# news quota and the question-title rule do not apply to a trial Short, and trial Shorts do not use up the quota
# afterwards. Every other rule (one a day, truth, repeats, rotation, title, opening) applies to a trial Short in full.
# From the second trial on, a trial title is a statement, never a question: on Dec 30 the 6 Shorts with question titles
# had a median of 39 public views and the other 44 had 292. That is a pattern, not proof.
TRIALS = {"channel-9": ("2026-12-27", "2026-12-28", "2026-12-29"),
          "giant-cat": ("2027-01-01", "2027-01-02", "2027-01-03")}
QUESTION_TITLES_OK = ("channel-9",)
TITLE_HOOKS = ("number", "date", "consequence")

WINDOW_DAYS = 14
TITLE_MAX = 59                 # "under 60 characters"
FOURTH_WALL_MIN_GAP_DAYS = 10  # "every 2 weeks or so": never closer than this (pipeline/plan.py picks the day)
HOOK_TYPES = ["question", "number", "midthought", "reveal"]
STORY_KEY = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*$")

MONTH = r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"
WEEKDAY = r"(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)"
DATE_PATTERNS = [
    re.compile(rf"\b{MONTH}\.?\s+\d{{1,2}}(?:st|nd|rd|th)?\b", re.I),      # Nov. 18, December 3
    re.compile(rf"\b\d{{1,2}}(?:st|nd|rd|th)?\s+{MONTH}\b\.?", re.I),      # 18 Nov
    re.compile(rf"\b{MONTH}\.?,?\s+20\d\d\b", re.I),                        # Oct. 2026
    re.compile(r"\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b", re.I),   # Wednesday
    re.compile(rf"\b(?:mon|tue|wed|thu|fri|sat)\.?\s+{MONTH}", re.I),      # Mon. Oct.
]
# Words that do not identify a story by themselves. Sharing one of these with an earlier title is fine.
GENERIC = set("""nasa esa jaxa isro noaa spacex earth space mars moon sun solar system planet planets star stars galaxy
universe mission spacecraft rocket launch launches launched telescope astronauts astronaut science new first just now
miles mile kilometers km years year days day hours time way look inside real really actually still ever never""".split())
STOP = set("""a an the and or but of to in on at by for from with without into onto over under past than then that this
these those is are was were be been being it its as so if not no do does did will would can could should may might
has have had how why what when where who which whose your you we our they their he she his her i am s t""".split())


def parse_utc(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(timezone.utc)


LONG_FORM_SECONDS = 180   # YouTube Shorts run up to 3 minutes; anything longer on the channel is long-form


def is_short(r):
    """True for a Short. The weekly long-form video takes no Short slot: it does not block a series, a hook type,
    a pose, a bed or the one-Short-a-day rule, and it does not count in the show mix."""
    if r.get("format") == "long":
        return False
    return (r.get("seconds") or 0) <= LONG_FORM_SECONDS


def row_time(r):
    at = r.get("publish_at") or r.get("date")
    if not at:
        return None
    return parse_utc(at if "T" in at else at + "T12:00:00Z")


def in_window(history, when, days=WINDOW_DAYS, exclude_video=None):
    """Rows published or scheduled within `days` before or after `when` (a later scheduled Short counts too)."""
    out = []
    for r in history:
        t = row_time(r)
        if t is None or (exclude_video and r.get("video_id") == exclude_video):
            continue
        if abs((t - when).total_seconds()) <= days * 86400:
            out.append(r)
    return sorted(out, key=row_time)


# ---------------------------------------------------------------- titles

def strip_dates(title):
    t = title
    for p in DATE_PATTERNS:
        t = p.sub(" ", t)
    t = re.sub(r"\b20\d\d\b", " ", t)
    t = re.sub(r"\(\s*[,.]?\s*\)", " ", t)
    return re.sub(r"\s+", " ", t).strip(" ,:;-")


def date_in_title(title, now=None):
    """The date words found in a title, or []. A plain year counts only when it is this year or next (a history
    Short may say 1977)."""
    hits = [m.group(0) for p in DATE_PATTERNS for m in p.finditer(title)]
    year = (now or datetime.now(timezone.utc)).year
    hits += [y for y in re.findall(r"\b(20\d\d)\b", title) if int(y) in (year, year + 1)]
    return hits


def tokens(title):
    """Lowercase content tokens in order: dates, stop words and generic words removed; possessives folded."""
    t = strip_dates(title).lower().replace("’", "'")
    t = re.sub(r"'s\b", "", t)
    raw = re.findall(r"[a-z0-9][a-z0-9,.]*[a-z0-9]|[a-z0-9]", t.replace("-", " "))
    return [w for w in raw if w not in STOP and w not in GENERIC]


def bigrams(toks):
    return {(a, b) for a, b in zip(toks, toks[1:])}


def acronyms(title):
    """All-caps tokens of 3 or more letters that are not generic (ESCAPADE, MMX, JWST): mission names."""
    return {w.lower() for w in re.findall(r"\b[A-Z][A-Z0-9]{2,}\b", strip_dates(title)) if w.lower() not in GENERIC}


def pattern_of(title, subjects=()):
    """The title's shape: declared subjects become <s>, numbers become #."""
    t = strip_dates(title).lower()
    for s in sorted((s.lower() for s in subjects or ()), key=len, reverse=True):
        t = re.sub(rf"\b{re.escape(s)}\b", "<s>", t)
    t = re.sub(r"\d[\d,.]*", "#", t)
    return re.sub(r"[^a-z#<> ]+", " ", t).split()


def title_rules(meta, now=None):
    fails, title = [], (meta.get("title") or "").strip()
    if not title:
        return ["title: missing"]
    if len(title) > TITLE_MAX:
        fails.append(f"title: {len(title)} characters; the limit is under 60 (it is cut off in the Shorts feed)")
    dates = date_in_title(title, now)
    if dates:
        # Correction test, rule 5: a date is a concrete hook for a news-pegged Short when it is part of the sentence
        # ("Europa Clipper Slingshots Past Earth on Dec. 3"). The old stamp in brackets ("(Nov. 9, 2026)") stays out.
        stamped = re.search(r"\([^)]*\d[^)]*\)", title)
        if meta.get("peg") != "news":
            fails.append(f"title: carries a date ({', '.join(dates)}); only a news-pegged Short may name its event date in the title")
        elif stamped:
            fails.append(f"title: a date stamp in brackets ({stamped.group(0)}); name the event date inside the sentence or leave it to the description")
    return fails


# ---------------------------------------------------------------- correction test (Dec 15, 2026)

NUMBER_WORDS = set("""one two three four five six seven eight nine ten eleven twelve twenty thirty forty fifty hundred
thousand million billion trillion twice double doubled triple half first last""".split())
WHAT_IF = re.compile(r"^\s*what\s+(?:happens|would\s+happen|if)\b", re.I)


def _words(text):
    return " " + " ".join(re.findall(r"[a-z0-9]+", (text or "").lower().replace("’", "'").replace("'s", ""))) + " "


def has_phrase(text, phrase):
    """True when the words of `phrase` appear together in `text` (case, punctuation and possessives ignored)."""
    p = _words(phrase)
    return bool(p.strip()) and p in _words(text)


def trial_on(when):
    """The style trial that owns this publish day, or None."""
    day = when.date().isoformat()
    return next((name for name, days in TRIALS.items() if day in days), None)


def trial_rules(meta, when):
    """On a trial day only the trial's own style goes out, and a trial Short goes out only on its trial's days."""
    declared, owner = meta.get("trial"), trial_on(when)
    if declared == owner:
        return []
    if owner:
        return [f'trial: {when.date()} belongs to the "{owner}" style trial (PLAYBOOK.md, Style trials); this Short '
                f"declares {declared!r}, so it does not go out that day"]
    return [f'trial: metadata.trial is {declared!r}, but {when.date()} is not one of its days ({", ".join(TRIALS.get(declared, ())) or "unknown trial"})']


def peg_of(row):
    """news or evergreen for a history row: the record tag first, else the story key, else the show (a row with
    nothing to go on counts as evergreen, so the quota errs toward news)."""
    if row.get("peg") in PEGS:
        return row["peg"]
    key = row.get("story_key") or ""
    if key.startswith("explainer:"):
        return "evergreen"
    if key or row.get("show") == "Space News":
        return "news"
    return "evergreen"


def peg_rules(meta, history, when, factcheck_md=None):
    """Rule 3 and 4: a declared peg; a news peg is a real dated event in the window and its page is a fact source;
    at most 2 evergreen Shorts among any 7 Shorts published from the test start on."""
    fails, peg = [], meta.get("peg")
    if peg not in PEGS:
        return [f'peg: metadata.peg must be "news" or "evergreen" (got {peg!r}); see PLAYBOOK.md, Correction test']
    if peg == "news":
        ev = meta.get("peg_event") or {}
        if not ev.get("what") or not ev.get("date") or not str(ev.get("source", "")).startswith("http"):
            fails.append('peg: a news peg needs metadata.peg_event {"what", "date": "YYYY-MM-DD", "source": the primary page URL}')
        else:
            try:
                d = parse_utc(ev["date"] if "T" in ev["date"] else ev["date"] + "T12:00:00Z")
            except ValueError:
                d = None
            if d is None:
                fails.append(f"peg: peg_event.date is not a date ({ev['date']!r})")
            elif not (when - timedelta(hours=NEWS_PEG_PAST_HOURS + 12) <= d <= when + timedelta(days=NEWS_PEG_FUTURE_DAYS)):
                # +12 h: an event date is a day, so its noon stands for the whole day
                fails.append(f"peg: the event ({ev['date']}) is neither in the last {NEWS_PEG_PAST_HOURS} hours nor in the next "
                             f"{NEWS_PEG_FUTURE_DAYS} days of the publish time; take the explainer path (if the evergreen quota allows) or another story")
            if factcheck_md is not None and ev["source"] not in factcheck_md:
                fails.append("peg: peg_event.source is not a source in factcheck.md; the date must be quoted from its primary page")
    if meta.get("trial") and meta["trial"] == trial_on(when):
        return fails                        # the quota is for the regular format
    shorts = sorted((r for r in history if row_time(r) and is_short(r) and TEST_START <= row_time(r) < when
                     and not trial_on(row_time(r))
                     and r.get("video_id") != meta.get("video_id")), key=row_time)
    window = shorts[-6:]                    # this Short and the 6 before it make the 7
    used = [r for r in window if peg_of(r) == "evergreen"]
    if peg == "evergreen" and len(used) >= MAX_EVERGREEN_PER_7:
        fails.append(f"peg: {len(used)} of the last {len(window)} Shorts were evergreen ("
                     + "; ".join(f'{r.get("date")} "{r.get("title")}"' for r in used)
                     + f"); at most {MAX_EVERGREEN_PER_7} in any 7. Today must be news-pegged")
    return fails


def title_frame(title, subjects=()):
    """The opening shape of a title: its first two words, with the subject as <s> and numbers as #."""
    p = pattern_of(title, subjects)
    return tuple(p[:2]) if len(p) >= 2 else tuple(p)


def packaging_rules(meta, history, when):
    """Rule 4 and 5: the title names the object or mission, carries a concrete hook, and does not reuse the opening
    shape of a title from the last 7 days; an evergreen title is a direct question or a "what happens if" premise."""
    fails, title = [], (meta.get("title") or "").strip()
    subjects = meta.get("subjects") or []
    if not any(has_phrase(title, s) for s in subjects):
        fails.append(f"title: names none of the subjects ({', '.join(subjects) or 'none declared'}); name the object or mission")
    hook = meta.get("title_hook")
    bare = _words(title)                  # the number in a name ("Voyager 2", "Artemis II") is not a hook
    for s in sorted(subjects, key=len, reverse=True):
        bare = bare.replace(_words(s), " ")
    words = set(bare.split())
    if hook not in TITLE_HOOKS:
        fails.append(f'title: metadata.title_hook must be one of {", ".join(TITLE_HOOKS)} (got {hook!r}): the concrete hook the title carries')
    elif hook == "number" and not (re.search(r"\d", bare) or words & NUMBER_WORDS):
        fails.append("title: title_hook is number, but the title has no number")
    elif hook == "date" and not date_in_title(title, when):
        fails.append("title: title_hook is date, but the title has no date")
    in_trial = bool(meta.get("trial")) and meta["trial"] == trial_on(when)
    if meta.get("peg") == "evergreen" and not in_trial and not (title.rstrip().endswith("?") or WHAT_IF.match(title)):
        fails.append('title: an evergreen title is a direct question ("...?") or a "What happens if" premise; no abstract or poetic titles')
    if in_trial and meta["trial"] not in QUESTION_TITLES_OK and title.rstrip().endswith("?"):
        fails.append("title: a trial title is a statement, not a question (PLAYBOOK.md, Style trials)")
    frame = title_frame(title, subjects)
    for r in in_window(history, when, days=FRAME_WINDOW_DAYS):
        if not is_short(r) or r.get("video_id") == meta.get("video_id"):
            continue
        if len(frame) == 2 and title_frame(r.get("title") or "", r.get("subjects") or ()) == frame:
            fails.append(f'title: opens like "{r.get("title")}" ({r.get("date")}): "{" ".join(frame)} ..."; '
                         f"no title pattern repeats within {FRAME_WINDOW_DAYS} days")
    return fails


def opening_rules(meta, report):
    """Rule 6: the first 1.5 s show the subject and state the hook on screen. The engine already puts the hook
    picture and its text on frame 0 with no cat; this checks that the hook beat holds 1.5 s and its text names the
    subject or carries the title's number."""
    rep, fails = report or {}, []
    beats = rep.get("beats") or []
    if not beats or beats[0].get("type") != "hook" or beats[0].get("T0", 1) != 0:
        return ["opening: the first beat must be the hook, from frame 0 (rebuild with a hook beat)"]
    if (beats[0].get("T1") or 0) - beats[0]["T0"] < OPENING_MIN_FRAMES:
        fails.append(f"opening: the hook picture holds {beats[0].get('T1')} frames; the subject and the hook stay on screen at least {OPENING_MIN_FRAMES} frames (1.5 s)")
    text = ((rep.get("hook") or {}).get("text") or "").replace("*", "")
    named = any(has_phrase(text, s) for s in meta.get("subjects") or [])
    if not text:
        fails.append("opening: no on-screen hook text in the build report")
    elif not (named or re.search(r"\d", text)):
        fails.append(f'opening: the on-screen hook ("{text}") names no subject and no number; state the hook, not a mood')
    return fails


def same_day_rules(history, when, exclude_video=None):
    """Rule 1: never two uploads on the same UTC day, a long-form video included."""
    day = when.date()
    return [f'once: "{r.get("title")}" ({r.get("video_id")}) already goes out on {day}; never two uploads on the same day'
            for r in history if row_time(r) and row_time(r).date() == day and r.get("video_id") != exclude_video]


def same_subject(meta, row):
    """Why this Short and an earlier one are about the same thing, or None."""
    key, rkey = meta.get("story_key"), row.get("story_key")
    if key and rkey and key == rkey:
        return f"same story key {key}"
    if key and rkey and key.split(":")[0] == rkey.split(":")[0] and not key.startswith("explainer:"):
        return f"same subject {key.split(':')[0]}"
    rtitle = (row.get("title") or "")
    low = " " + re.sub(r"[^a-z0-9]+", " ", strip_dates(rtitle).lower().replace("'s", "")) + " "
    for s in meta.get("subjects") or []:
        norm = " " + re.sub(r"[^a-z0-9]+", " ", s.lower()) + " "
        if norm.strip() and norm in low:
            return f'subject "{s}" is in its title'
        if s.lower() in [x.lower() for x in (row.get("subjects") or [])]:
            return f'subject "{s}"'
    a, b = tokens(meta.get("title") or ""), tokens(rtitle)
    shared = bigrams(a) & bigrams(b)
    if shared:
        return 'shared phrase "' + " ".join(sorted(shared)[0]) + '"'
    acr = acronyms(meta.get("title") or "") & acronyms(rtitle)
    if acr:
        return f'shared name "{sorted(acr)[0].upper()}"'
    return None


def title_similarity(meta, history, when):
    """Near-copies and repeated shapes. Runs on every Short, a declared follow-up included."""
    fails, title = [], meta.get("title") or ""
    a = set(tokens(title))
    pa = pattern_of(title, meta.get("subjects"))
    rows = in_window(history, when)
    for r in rows:
        rt = r.get("title") or ""
        b = set(tokens(rt))
        if a and b:
            j = len(a & b) / len(a | b)
            if j >= 0.5:
                fails.append(f'title: too close to "{rt}" ({r.get("date")}): {j:.0%} of the content words are shared')
                continue
        pb = pattern_of(rt, r.get("subjects"))
        if len(pa) >= 4 and len(pb) >= 4 and difflib.SequenceMatcher(None, pa, pb).ratio() >= 0.75:
            fails.append(f'title: same pattern as "{rt}" ({r.get("date")}); no title pattern repeats within {WINDOW_DAYS} days')
    before = [r for r in rows if row_time(r) < when and is_short(r)]   # the previous Short (a long-form episode takes no Short slot)
    if before:
        first = lambda t: (re.findall(r"[a-z0-9]+", strip_dates(t).lower()) or [""])[0]
        prev = before[-1]
        if first(title) and first(title) == first(prev.get("title") or ""):
            fails.append(f'title: starts with the same word as the previous Short ("{prev.get("title")}"); open it differently')
    return fails


def story_rules(meta, history, when, fact_claims=None):
    """One story, one Short. A follow-up is allowed once, with new facts, and never on the next day."""
    fails = []
    key = meta.get("story_key")
    if not key or not STORY_KEY.match(key):
        fails.append('story: metadata.story_key is required, as "<subject>:<event>" in lowercase with hyphens '
                     '(for example "voyager-1:one-light-day" or "explainer:iss-free-fall")')
    if not meta.get("subjects"):
        fails.append('story: metadata.subjects is required: the names a viewer would call this story by (for example ["Voyager 1"])')
    else:
        text = ((meta.get("title") or "") + " " + (meta.get("description") or "")).lower()
        missing = [s for s in meta["subjects"] if s.lower() not in text]
        if missing:
            fails.append(f"story: subjects not found in the title or description: {', '.join(missing)} (declare what the Short is really about)")
    follow = meta.get("follow_up_of")
    matches = [(r, why) for r in in_window(history, when) for why in [same_subject(meta, r)] if why]
    if not matches:
        if follow:
            fails.append(f"story: follow_up_of names {follow}, but nothing in the last {WINDOW_DAYS} days matches this story; remove it")
        return fails
    if not follow:
        for r, why in matches[:4]:
            fails.append(f'story: already covered on {r.get("date")} by "{r.get("title")}" ({r.get("video_id")}): {why}. '
                         f"One story, one Short in {WINDOW_DAYS} days. On a slow news day make an explainer from the backlog instead.")
        return fails
    target = [r for r, _ in matches if r.get("video_id") == follow]
    others = [r for r, _ in matches if r.get("video_id") != follow]
    if not target:
        fails.append(f"story: follow_up_of {follow} is not one of the matching Shorts ({', '.join(str(r.get('video_id')) for r, _ in matches)})")
    if others:
        fails.append(f"story: this would be Short number {len(matches) + 1} on this subject in {WINDOW_DAYS} days "
                     f"({', '.join(str(r.get('date')) for r, _ in matches)}); one follow-up at most")
    for r in target:
        gap = abs((when - row_time(r)).total_seconds()) / 86400
        if gap < 1.5:
            fails.append(f'story: a follow-up never runs on the day after ("{r.get("title")}" is {gap:.1f} days away)')
    new = meta.get("new_facts") or []
    if len(new) < 2:
        fails.append("story: a follow-up needs metadata.new_facts: at least 2 claims the earlier Short did not have")
    elif fact_claims is not None:
        claims = [c.lower() for c in fact_claims]
        missing = [n for n in new if not any(n.lower().strip(". ") in c for c in claims)]
        if missing:
            fails.append("story: new_facts not found as claims in factcheck.md: " + "; ".join(missing))
    return fails


# ---------------------------------------------------------------- rotation

def neighbours(history, when):
    rows = sorted([r for r in history if row_time(r) is not None and is_short(r)], key=row_time)
    before = [r for r in rows if row_time(r) < when]
    after = [r for r in rows if row_time(r) > when]
    return (before[-1] if before else None), (after[0] if after else None)


def rotation_rules(meta, report, history, when):
    """Never the same series, hook type, opening pose or bed as the Short just before (or scheduled just after)."""
    fails = []
    prev, nxt = neighbours(history, when)
    series = meta.get("series")
    for r, word in ((prev, "before"), (nxt, "after")):
        if r and r.get("series") and r["series"] == series:
            fails.append(f'rotation: the Short just {word} this slot is also {series} ("{r.get("title")}", {r.get("date")}); never two of the same series in a row')
    hook = meta.get("hook_type")
    if hook not in HOOK_TYPES:
        fails.append(f"rotation: metadata.hook_type must be one of {', '.join(HOOK_TYPES)} (got {hook!r})")
    elif prev and prev.get("hook_type") == hook:
        fails.append(f'rotation: the previous Short also opened with a {hook} hook; rotate the hook type')
    rep = report or {}
    rhook = (rep.get("hook") or {}).get("type")
    if rhook and hook in HOOK_TYPES and rhook != hook:
        fails.append(f"rotation: metadata says the hook is {hook}, the build report says {rhook}")
    opening = (rep.get("cat") or {}).get("opening")
    if prev and opening and prev.get("cat_opening") == opening:
        fails.append(f'rotation: the cat opens in the same pose as the previous Short ("{opening}"); pick another, so the first frames differ')
    bed = rep.get("bed") or meta.get("bed")
    if prev and bed and prev.get("bed") == bed:
        fails.append(f"rotation: the previous Short used the same music bed ({bed})")
    return fails


def fourth_wall_rules(meta, report, history, when):
    fails = []
    declared = bool(meta.get("fourth_wall"))
    built = (report or {}).get("fourthWall")
    if built is not None and bool(built) != declared:
        fails.append(f"fourth wall: metadata says {declared}, the build report says {bool(built)}")
    if not declared:
        return fails
    if (meta.get("tone") or "normal") == "solemn":
        fails.append("fourth wall: never on a solemn topic (loss of life)")
    for r in history:
        t = row_time(r)
        if t is not None and r.get("fourth_wall") and abs((when - t).total_seconds()) < FOURTH_WALL_MIN_GAP_DAYS * 86400:
            fails.append(f'fourth wall: "{r.get("title")}" ({r.get("date")}) already broke it within {FOURTH_WALL_MIN_GAP_DAYS} days; it stops being a surprise')
    return fails


def show_mix(history, when, days=7):
    """How many Space Explained and Space News Shorts ran in the `days` before `when` (PLAYBOOK: at least 3 Explained a week)."""
    counts = {"Space Explained": 0, "Space News": 0, None: 0}
    for r in history:
        t = row_time(r)
        if t is not None and is_short(r) and timedelta(0) < when - t <= timedelta(days=days):
            counts[r.get("show")] = counts.get(r.get("show"), 0) + 1
    return counts


# ---------------------------------------------------------------- the loop, measured on the finished file

def _frame(video, which):
    """One frame as 54 x 96 RGB bytes. which: 'first' or 'last'."""
    vf = "scale=54:96:flags=area,format=rgb24"
    if which == "first":
        cmd = ["ffmpeg", "-v", "error", "-i", str(video), "-vf", vf, "-frames:v", "1", "-f", "rawvideo", "-"]
    else:  # decode only the last second and keep its final frame
        cmd = ["ffmpeg", "-v", "error", "-sseof", "-1", "-i", str(video), "-vf", vf, "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    n = 54 * 96 * 3
    if len(raw) < n:
        raise ValueError("no frame decoded")
    return raw[-n:] if which == "last" else raw[:n]


def frame_similarity(video, mask_rows=(0.60, 0.76)):
    """1.0 when the first and last frames are identical. The caption band (y 1160 to 1440 of 1920, a little padded)
    is left out, because the last words and the first words differ by design. Returns (similarity, histogram match)."""
    a, b = _frame(video, "first"), _frame(video, "last")
    w, h = 54, 96
    y0, y1 = int(mask_rows[0] * h), int(mask_rows[1] * h)
    diff = count = 0
    ha, hb = [0] * 48, [0] * 48
    for y in range(h):
        if y0 <= y < y1:
            continue
        for i in range(y * w * 3, (y + 1) * w * 3):
            diff += abs(a[i] - b[i])
            count += 1
            c = i % 3
            ha[c * 16 + (a[i] >> 4)] += 1
            hb[c * 16 + (b[i] >> 4)] += 1
    sim = 1 - diff / (count * 255)
    hist = sum(min(x, y) for x, y in zip(ha, hb)) / (count or 1)
    return round(sim, 4), round(hist, 4)


def edge_silence(video, noise="-45dB"):
    """Seconds of silence at the start and at the end of the file's audio."""
    pr = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(video)],
                        capture_output=True, text=True, check=True)
    total = float(pr.stdout.strip())
    err = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(video), "-vn", "-af", f"silencedetect=noise={noise}:d=0.05",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([-0-9.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([-0-9.]+)", err)]
    head = ends[0] if starts and starts[0] <= 0.03 and ends else 0.0
    tail = 0.0
    if starts and (len(ends) < len(starts) or ends[-1] >= total - 0.03):
        tail = total - starts[-1]
    return round(max(0.0, head), 3), round(max(0.0, tail), 3), round(total, 3)


LOOP_MIN_SIMILARITY = 0.90   # tuned on the first loop Short (shorts/2026-11-30-iss-falling); see pipeline/tests
LOOP_MIN_HISTOGRAM = 0.85
LOOP_MAX_EDGE_SILENCE = 0.4


def loop_rules(video):
    fails, info = [], {}
    try:
        sim, hist = frame_similarity(video)
        head, tail, total = edge_silence(video)
    except (subprocess.CalledProcessError, ValueError, OSError) as e:
        return [f"loop: could not measure the file ({e})"], info
    info.update(first_last_similarity=sim, first_last_histogram=hist, head_silence_s=head, tail_silence_s=tail)
    if sim < LOOP_MIN_SIMILARITY or hist < LOOP_MIN_HISTOGRAM:
        fails.append(f"loop: the last frame does not match the first (similarity {sim}, colour match {hist}; need {LOOP_MIN_SIMILARITY} and {LOOP_MIN_HISTOGRAM}). "
                     "The final beat must return to the opening picture so the cut back is invisible.")
    if head > LOOP_MAX_EDGE_SILENCE or tail > LOOP_MAX_EDGE_SILENCE:
        fails.append(f"loop: silence at the join (start {head} s, end {tail} s; at most {LOOP_MAX_EDGE_SILENCE} s each)")
    return fails, info


def fact_claims(factcheck_md):
    """The Claim cells of a factcheck.md table."""
    out = []
    for line in factcheck_md.splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) >= 4 and cells[3].startswith("http"):
            out.append(cells[1])
    return out


def load_json(p):
    try:
        return json.loads(p.read_text())
    except (OSError, ValueError):
        return None
