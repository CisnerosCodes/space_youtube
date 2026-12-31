# Downlink Cat: channel playbook

The rules every script, video, title and upload must follow. The pipeline reads this file; change it here, not in code. Rules marked **(gate)** are also enforced by `pipeline/autopublish.py`, which uploads nothing when one fails.

## Style trials (owner decision, Dec 26, 2026; read this first)
The owner ended the correction test two days early ("We can start now") and set the direction: weirder visuals, a planned script with a twist, much richer sound, and space horror as the niche: true space stories, told as something frightening. A style runs for three days, one Short a day at 17:00 UTC. If it does not work, the next style takes its place.

| Order | Style | Days |
|---|---|---|
| 1 | **Channel 9** (`channel-9`): a local TV station that went off the air in 1987 is still broadcasting, and the cat reads true space stories at 3:07 in the morning | Dec 27, 28, 29. **Stopped**: one Short passed, two missed |
| 2 | **Giant cat** (`giant-cat`): a planet-sized cat hides inside real NASA photos, and each true story ends with it looking back | Jan 1, 2, 3 |
| 3 | Safety card | only if the giant cat does not work |

- **(gate) On a trial's days only that style goes out.** `rules.TRIALS` holds the days and a trial Short declares `"trial"` in `metadata.json`. **The unattended daily run makes nothing on those days**, even when it finds nothing scheduled: it logs `skipped` and says so.
- **Channel 9 was decided on Dec 31.** A Short passes above 412 views at 48 hours. Dec 27 passed (537 at 42 hours), Dec 28 (28) and Dec 29 (26) missed, so the style stops.
- **The decision on the giant cat is made on Jan 4**, after 17:00 UTC, with the same bar. Two passes: the style stays. Two misses: the next style. One of each: the third Short decides on Jan 5. The regular format fills the days after Jan 3 until then. With only three Shorts this is a rough read, not proof.
- **(gate) A trial title is a statement, not a question.** On Dec 30 the 6 Shorts with question titles had a median of 39 views, the other 44 had 292.
- In a giant cat Short the photos are real and credited on screen, the cat is drawn into them, and the description says so.
- What does not change: the hard rules, the fact-check gate, one Short a day, no repeat stories. The frame (the station, 1987, the warnings) is fiction and says nothing about space; every statement about space is real, quoted in `factcheck.md` and labeled with its source on screen. Never imitate a real emergency alert tone.
- The trial Shorts are drawn with `lab/channel9/` (three.js, rendered frame by frame). They carry no photos unless credited on screen. The giant cat is drawn with `lab/giant-cat/`.
- For a trial Short the news quota and the question-title rule below do not apply, and it does not use up the quota.

## Correction test, Dec 15 to Dec 26, 2026 (closed early by the owner; its rules stay in force for the regular format)
Why: from Nov 30 channel views per day held (about 223 a day before, 268 after), but the median Short at 7 or more days old fell from 427 views (Nov 11 to 28) to 247 (Dec 1 on), and subscribers per 1,000 views fell from 1.7 to 0.8. Three things changed at once on Nov 30 (cadence about doubled, topics moved from dated news to evergreen explainers, the style went back to v1). Dated news Shorts were consistent (every one from Nov 11 to 28 landed between 172 and 1,220 views); evergreen Shorts ranged from 4 to 1,236, and the Shorts feed tested and dropped the abstract ones. Long-form has not worked yet (116, 57 and 185 views), and the back catalog is dead (the 18 videos before Dec 1 gained 72 views together in 14 days): all growth comes from new Shorts.

This test changes cadence, pegging and packaging only. **The style does not change** (the v1 look: black Full Bleed, amber Telemetry type, the small Night Shift cat), and neither does channel branding, so the test measures one thing at a time. Where a rule below conflicts with a rule further down this file, this section wins until the owner closes the test.

1. **(gate) Exactly one Short a day, published at 17:00 UTC.** Never two uploads (Short or long-form) on the same UTC day.
2. **(gate) The weekly long-form is paused** until the channel passes 100 subscribers. The scheduled weekly task is disabled and `pipeline/longform.py` refuses to upload below 100. Existing long-form videos stay up; nothing is deleted.
3. **(gate) At least 5 of every 7 Shorts are news-pegged**: tied to a real space event from the last 72 hours, or to a dated upcoming one (the pipeline accepts up to 14 days ahead). A pegged Short may be any series: an explainer tied to a dated event counts ("Why Europa Clipper Is Coming Back to Earth", 1,220 views, ran on the flyby's peg). `metadata.json` declares `"peg": "news"` with `"peg_event": {"what", "date", "source"}` (the source is a primary page quoted in `factcheck.md`), or `"peg": "evergreen"`. The quota counts Shorts published from Dec 15 on. This replaces the show mix below (at most 4 News, at least 3 Explained in 7 days) while the test runs.
4. **(gate) Evergreen Shorts, at most 2 in any 7, have a direct question title or a concrete "What happens if" premise.** No abstract or poetic titles. Worked: "What happens if you fall into Jupiter" (1,236). Did not: "Europa has an ocean with no beach anywhere", "570 light-years apart, and still not touching".
5. **(gate) Every title** names the object or mission (one of `subjects`), carries a concrete hook (`"title_hook"`: a number, a date, or a consequence), is under 60 characters, and does not open the way a title from the last 7 days opened (its first two words, with the subject and numbers set aside). A news-pegged title may name its event date inside the sentence ("Europa Clipper Slingshots Past Earth on Dec. 3"); a bracketed date stamp ("(Nov. 9, 2026)") is still refused. Worked: "Europa Clipper Slingshots Past Earth on Dec. 3, 2026" (1,187), "Japan Just Launched a Heist on a Mars Moon" (1,451).
6. **(gate) The first 1.5 seconds show the subject and state the hook on screen.** No slow intro. The hook beat holds at least 45 frames on a real image or the hero diagram of the subject, and its on-screen text names the subject or carries the number.
7. **Views at 48 hours and 7 days are logged for every upload** (`pipeline/views.py`, `pipeline/log/views.jsonl`, the table in `pipeline/log/test_2026-12-15.md`). Every channel read appends a snapshot; a views tracker task snapshots the channel at 17:10 UTC each day, when a Short is exactly 2 and 7 days old.

**Success criteria on Dec 28:** median Short views at 48 hours at or above 300; no Short under 50 views; subscribers per 1,000 views above 1.2 (subscribers gained over channel views gained from the first snapshot of Dec 15). The report gives the per-video table (date, title, news or evergreen, 48 h views, 7 d views), what changed, and what broke. Nothing else about style, cadence or channel settings changes before the test is read on Dec 28.

## Who decides (owner decision, Dec 22, 2026)
The owner has moved on to another channel, left Downlink Cat with Claude to improve, and approved these limits ("Approve those limits"). "Claude" here is the operating session that reads the results and edits this file. The unattended daily run does not use this section: it follows the rules as written and changes none of them.
- **Claude decides alone:** topics, titles, scripts, visual style, video length, the posting schedule (never more than one Short a day), the channel description, and merging its own changes into `main`.
- **Claude asks the owner first:** deleting a video, changing the channel's name or logo, opening an account anywhere, replying to people publicly, and spending above $0.10 per video.
- Not loosened by this: the news bar, the truth rules, the fact-check gate and the inauthentic-content rules.
- The owner gets a reading of the closed test on Dec 28 (numbers only; no new change starts from it), then one short report every Monday.

### What the retention data says (first read Dec 22, 2026)
This repository is public and YouTube shows these numbers only to the channel owner, so only the conclusions are here. Run `python3 pipeline/retention.py` for the numbers; its table is gitignored. Never commit them or put them in a pull request.
- **The swipe goes with reach.** Shorts that fewer people swipe away at the start get more views; the Shorts above 1,000 views do clearly better on this than the rest. It is a pattern, not proof of cause. Retention at 15 seconds and average percentage viewed show almost no link with views.
- **The December format holds viewers better than the one before it, and still reaches fewer.** So weaker retention does not explain the fall in views; the topic and the first second are the likelier causes.
- **The cliff is seconds 5 to 10**, right after the hook.
- Almost all views come from the Shorts feed, and very few viewers subscribe.

### Plan from Dec 29 (replaced on Dec 26 by Style trials above; kept as ideas, start none of it while a trial runs)
Change one thing at a time. Judge each by views at 48 hours, the "stayed" share and subscribers gained.
1. **A first second that stops the swipe, on a story people already know.** On Dec 22, five Shorts held 40% of all views: four on major missions (Artemis II, MMX, Europa Clipper twice) and "What happens if you fall into Jupiter". Prefer that kind of subject, with a picture that visibly moves in the first second. Target: a "stayed" share at the level of the Shorts above 1,000 views.
2. **Fix seconds 5 to 10.** The second beat gives a new surprise or image, not background. Target: 70% still watching at 15 seconds.
3. **A reason to subscribe.** Test one short, specific line that says what following brings. This replaces rhythm rule 8's ban on "follow for more" only for that test.
4. **Skip weak days.** Median Short: 427 views (Nov 11 to 28), 176 (Dec 1 to 14, read Dec 22). No upload is better than a weak one.

## Identity
- Name: Downlink Cat (renamed from Signal Delay on Oct 16, 2026). Handle: @downlinkcat (fallback @downlinkcathq if taken). Channel ID: UC30o4V9vQ6ReBOpbCY2_7lg (created Oct 14, 2026).
- Why the rename: another space channel, "Signal Delay" (@SignalDelay-22, UCKmS_6B0Ip8dmGbfHjfcTsA, joined Oct 6, 2026), was first in the same niche, with a weekly show. Before naming anything again, search YouTube channels, handles, TikTok, Instagram and X for the exact name, not only handle availability.
- "Signal delay" stays as a science label on screen (the one-way light time chip); it never names the channel. Google account: Brand Account under latentdrives@gmail.com.
- **Positioning (owner decision, Nov 30, 2026): "Space news and space explained."** The goal is to be the space channel, not a news feed. News stops being found within days; explainers keep being found for years. The channel description uses the same words.
- Output: one Short a day at most (30 to 45 seconds), plus long-form: one weekly video now, a second weekly video after the first four (see Long-form). **During the correction test: exactly one Short a day at 17:00 UTC, and the long-form is paused until 100 subscribers.**
- Voice: one anonymous AI narrator (Puck, `VOICE.md`), never a clone of a real person. The narrator is the Night Shift cat.
- Visual identity: the v1 design system in `design-system/` (Full Bleed ground, Telemetry type, amber accent, labeled line diagrams, real images with credits).

## Two shows, six series
| Show | What | When |
|---|---|---|
| **Space News** | Today's real event: a launch, a discovery, a mission milestone, a close approach, a solar storm. | Only when a story clears the news bar (`pipeline/RUNBOOK.md`, step 1). At most 4 in any 7 days (suspended by the correction test). |
| **Space Explained** | Evergreen: how something works, how big something is, what would happen if, the history behind a mission. | Every day the news bar is not met, and at least 3 days in any 7 regardless (suspended by the correction test: at most 2 evergreen Shorts in any 7; an explainer pegged to a dated event counts as news-pegged). A day without news is never a day without a Short. |

| Series | Show | What it is | Series color |
|---|---|---|---|
| Launch Day | News | What is launching today and why it matters. | flame |
| Just Discovered | News | A new paper or image, explained. | ice |
| How Does That Work | Explained | The mechanism behind something in space. | amber |
| By the Numbers | Explained | One striking comparison or scale. | lime |
| What If | Explained | Sourced physics: what would happen if. Every step of the answer has a primary source, or the topic is dropped. | violet |
| Space History | Explained | The story behind a mission or a moment. Topics marked solemn (loss of life) carry no jokes, ever. | sand |

- **(gate)** Never two of the same series in a row.
- **Hypotheticals first (owner, Dec 1, 2026):** "a lot of people like the hypotheticals, like what happens if you were to live on Jupiter... but visuals and easy explanations are very important in those." Whenever What If is allowed, the planner offers a What If topic first. Every step of the answer is still sourced; the picture must make the answer obvious to a 10-year-old.
- Explainers follow the same truth rules as news: every fact from a primary source page (NASA science pages, JPL, ESA, the mission's own site), the fact-check table, credits.
- The explainer backlog is `research/explainer_backlog.json` (at least 30 sourced topics; `python3 pipeline/plan.py --backlog` lists it; refill when fewer than 12 are left). An explainer that fits the moment goes first: when a news Short goes out, its matching explainer is queued 2 to 4 days later. A slow news day produces an explainer or nothing, never a re-cut of the last story.

## House animation style (owner decision, Nov 30, 2026)
- **The v1 look is the house style again**, called `"style": "classic"` in the engine and its default: the black Full Bleed ground, amber Telemetry type, labeled line diagrams, real NASA images with credits, big numbers, and the small line-drawn Night Shift cat as a recurring presenter. The cat is a character inside the explainer (he points at the thing named, reacts on the reveal, operates the diagram with a tool). Close-ups where his face fills the screen are wanted (owner, Dec 1, 2026) in this flat line style, never the anime full-frame head with speed lines.
- Why: the owner prefers it, and the data does not argue: the old-style Artemis Short (1,214 views) and the first anime Short (1,450) are within noise of each other, while the anime build put the same full-frame cat head and speed lines on every Short, so every first frame looked alike.
- The anime style (decided Oct 20, 2026) is an archive: `lab/ultra/anime/` and `pipeline/engine/anime/` stay, and a shot list that says `"style": "anime"` still builds, but no new Short uses it.
- Explainers live on diagrams, so the diagram is the star: full frame, confident strokes, motion that shows cause and effect, and a payoff that is a visible change. The explainer shot types and how to direct them are in `pipeline/engine/DIRECTOR.md`.
- Cat tools: he may hold and use a tool (pointer, magnifier, wrench, clipboard, telescope, flashlight, ruler, thermometer, marker). When no existing tool fits the video, the director may draw a new one in the shot list; a tool that builds cleanly is saved to the library for later Shorts (`pipeline/engine/DIRECTOR.md`, cat tools).
- **(gate)** Consecutive Shorts never share a hook type, the cat's opening pose or a music bed, and each series has its own color, so first frames differ.
- The truth rules do not change: facts only from the fact-check table, exact credits on real images, captions verbatim and on time.
- Photo motion (owner, Dec 1, 2026): a photo pushes as one plane, slowly. The old parallax push (copies of the middle of a photo zooming faster than its edges) looked like the picture was swelling and was hard on the eyes; it is off by default. Reveal punch-ins are gentle (4.5% over 6 frames).
- The cat needs more personality (owner, Dec 1, 2026): close-ups where his face fills the screen, in the flat line style, not the anime look. Mockups of eight ideas, ranked: `lab/mascot/closeups/` (sheet `mockups.png`, three animated tests in `anim/`). The first to build into the engine is the reaction cut-in: a 1 s cut to his face on the biggest number, at most once per Short.

## Rhythm and loop (used verbatim in the script prompt and the director guide)
```
RHYTHM AND LOOP RULES (Shorts, 30-45 s)
1. First frame is already moving. No title card, no logo, no cat intro.
2. Hook in the first second, as a question, a striking number, or a line that starts mid-thought. If the best line comes late, put 1-2 s of it at the very start, then cut back.
3. On-screen text hook: 6-8 words that open a question, never a label ("Voyager just crossed a line" beats "Voyager milestone").
4. Visual change every 1.5-2.5 s: a new image, diagram, zoom, or caption state. No static hold longer than 3 s.
5. Voice rhythm: fast through setup, a half-beat pause before each reveal, slow and punched on the payoff. Punch-in zoom and a sound hit on every reveal.
6. Structure: hook, then 2-3 beats of setup, tension, payoff each. Every beat ends pulling into the next one.
7. Cut every pause and every repeated point. Do not explain the same thing twice.
8. End on the payoff. No outro, no "follow for more", no fade.
9. Loop: the last spoken line must flow grammatically into the first line (last: "...and that is why it is still", first: "the farthest thing humans ever built"). The last frame must match the first frame's composition and color so the cut back is invisible. Music bed is continuous across the loop point.
10. Verify before upload: play the last 3 s into the first 3 s. If the join is audible or visible, re-edit.
```
- The NEXT end card is gone (it broke rule 8). A real dated upcoming event appears as on-screen text during the payoff beat instead.
- **(gate)** The loop is measured on the finished file: first and last frame match, no silence longer than 0.4 s at either end, no static hold longer than 3 s. `pipeline/tighten.py` cuts dead air out of the voice take (rule 7) before captions are timed.
- Long-form uses the same rhythm without the loop: a visual change every 3 to 5 s, and every open loop is closed.

## The cat breaks the fourth wall (owner decision, Nov 30, 2026)
- About once every two weeks, one Short carries a single out-of-pocket line where the cat talks to the viewer about the video itself or about being a cartoon cat with a headset ("Do not say zero gravity. I can hear you thinking it."). It keeps people guessing and it is the kind of voice a template cannot fake.
- It is never on a schedule a viewer could learn: `pipeline/plan.py` draws the day from the date. **(gate)** Never within 10 days of the last one; the draw becomes more likely each day after that and certain by day 18.
- Limits: one line, at most 3 seconds, never in the first 2 seconds, never on the reveal, never a fact and never a joke about a real person, a tragedy or a mission failure. **(gate)** Never on a solemn topic. It is spoken in the narrator's voice and captioned like every other word; the cat leans into the camera for it (`"do": "aside"`).
- If the comments on those Shorts do not beat the channel average after four of them, drop the idea.

## Hard rules (YouTube inauthentic content policy)
- **(gate) One story, one Short.** A story (mission plus event, the `story_key` in `metadata.json`) runs once in any 14 days. A follow-up is allowed once, only with at least 2 new facts that are in its fact-check table, and never on the day after. On Nov 16 to 22, 2026 seven near-identical Voyager Shorts went out on seven days; that is the exact pattern YouTube removes channels for.
- **(gate) No title shares its main noun phrase, most of its words or its pattern with a title from the last 14 days**, and no title starts with the same word as the one before.
- **(gate) The channel is the record.** Every run first reads what is on the channel (`pipeline/channel_sync.py`) and repairs the publish log from it. The seven repeats happened because the log lines of earlier days never reached the next run; a gate that reads only its own log would have passed all seven.
- No two videos may feel interchangeable: vary hooks, pacing and visuals, not only the series.
- Every script contains a real, sourced insight. Every video keeps a source list.
- **(gate)** No video posts unless every automated gate passes (a fresh quote check of every source, credits on every frame, caption sync, loudness, AI disclosure, and the repeat, rotation and loop rules above). Videos go up private with a scheduled publish time at least 2 hours later, so the owner can still pull one. (Until 2026-11-11 a human approved every video; the owner removed that step because it was the bottleneck.)
- Visuals: NASA media first (follow NASA's media usage guidelines). ESA images only with the required credit. No SpaceX or other webcast footage unless its license is confirmed. AI images only as clearly labeled illustration, never passed off as real photos of real missions.
- An image must show what the narration says. When no real image fits a beat, use a labeled line diagram, never an unrelated photo.
- Every photo on screen carries its credit.
- Audio: no copyrighted music.
- Use YouTube's altered or synthetic content disclosure whenever a realistic AI visual could mislead.
- Facts come only from the sources in the video's source list. A news wire or a feed is a lead, never the fact source: every on-screen claim traces to the primary page.

## Packaging
- **(gate)** Titles are under 60 characters and carry no date (correction test: a news-pegged title may name its event date inside the sentence; see Correction test, rule 5, for the full title rules). The date goes in the description and on screen. Write the title to make a viewer curious, and deliver what it promises ("The space station is falling right now" rather than "How the ISS stays in orbit (Nov. 30, 2026)").
- Vary the opening: rotate the hook type (question, number, mid-thought, cold reveal), the cat's opening pose and the series color.
- Long-form needs custom thumbnails: 3 variants per video (1280 x 720, a real photo or the hero diagram, at most 4 large words, readable at 320 x 180, nothing in the bottom-right corner), so a weak one can be swapped. `thumbnails.set` returns 403 until the channel is phone-verified.
- Description block for every upload: 2 to 4 plain sentences (the date of a news event goes here), `Sources:`, `Credits:`, then `Narration: AI voice. Music: AI-generated (Google Lyria). Mascot: original animation.`

## Long-form (paused from Dec 15, 2026 until the channel passes 100 subscribers; Correction test, rule 2)
- **Weekly: "This Week in Space"**, 8 to 12 minutes, posted Sunday. Two halves: the week's news (that week's Shorts research plus 2 or 3 stories that did not get a Short) and one explained segment. Chapters per story.
- **Second weekly, after 4 long-forms and only if average view duration holds:** one single-topic deep dive, 10 to 14 minutes, posted midweek, on the topic of whichever Short outperformed that week. Stay under 15 minutes until the channel is phone-verified.
- Script structure: the hook repeats the title's promise, says what is coming and gives a reason to stay. Each chapter runs setup, tension, payoff and ends on an open loop into the next; close every loop. A labeled diagram or a real image every 3 to 5 seconds, the cat as host.
- Same truth gates as the Shorts: fact table, credits on every frame, AI disclosure.
- Every Short sets its "Related video" to the latest long-form (growth rule 3).
- Why long-form matters for money: see Monetization. Procedure: `pipeline/LONGFORM.md`.

## Growth rules (design for subscribing, not only views)
1. Recurring identity: the same narrator, the six named series under two shows, the same visual signature every day.
2. A reason to return: where a real dated event exists, it appears on screen during the payoff (from Launch Library 2 or the source), for example "EUROPA CLIPPER FLYBY · THU 03 DEC". Never invent one.
3. Tie every Short to the long-form video. Shorts descriptions and comments cannot carry clickable links, so use the "Related video" link on each Short to point at the latest long-form video. This is set in YouTube Studio (no public API field for it was found); it needs the channel's advanced features (see Owner steps).
4. Specific, curious titles (Packaging).
5. Cross-post to TikTok and Instagram Reels from day one, as free distribution, not for income.

## Monetization (research of Nov 30, 2026: `research/monetization.md`)
Most rules in that file could not be read on their primary pages from the cloud session (the network blocked them) and are marked "not verified" there. Open the linked page before acting on any number.
- Nothing inside YouTube pays yet, and Shorts views alone are very unlikely to reach a paying tier; long-form watch time is the realistic path. That is the business reason for the weekly video.
- Order of work: (1) confirm advanced features in Studio, because the Related video link and clickable description links depend on it; (2) the channel profile links; (3) a free newsletter with a monthly sky sheet, the only audience the channel owns; (4) one specific, relevant book or tool per long-form description through an affiliate program a small channel can join, with a plain disclosure line; (5) merchandise of the Night Shift cat only when viewers ask for it.
- Limits that hold regardless: no NASA insignia, logotype or seal on anything sold; no wording that suggests NASA or ESA endorsement; ESA images stay out of products and sponsored segments; every affiliate link is disclosed next to the link; no meteorite sellers, no eclipse glasses outside the American Astronomical Society list.
- Before any money arrives: confirm in writing the commercial-use terms of the AI voice and the AI music (see Spending).

## Review gate after the first 30 Shorts
| Metric | Target | Nov 30, 2026 (18 Shorts) | Where to read it |
|---|---|---|---|
| Median views per Short | above 1,000 | 423 | `python3 pipeline/channel_sync.py` |
| Subscribers per 1,000 views | above 3 | 1.7 | `python3 pipeline/channel_sync.py` |
| Retention at 15 seconds | above 70% | missed (read Dec 22; the number is not public) | `python3 pipeline/retention.py` |

If any target is missed, change the format before adding volume. All three are missed (retention first read on Dec 22); the format changes of Nov 30 (explainers, the loop, the classic look, the repeat gates) are that change.

## Owner steps (only the owner can do these)
1. Done on Dec 22, 2026: the YouTube Analytics API is on in project 717931832477 and answers with the channel token.
2. Phone-verify the channel in Studio and check Settings, Channel, Feature eligibility. This unlocks custom thumbnails and videos over 15 minutes, and the Related video link is reported to depend on advanced features.
3. Change the channel description to "Space news and space explained."
4. Done another way on Dec 22, 2026: the daily run now fires into a session that has `CisnerosCodes/space_youtube` attached and can push to `daily-runs` (`pipeline/SCHEDULED_TASK.md`). The Short folders and costs of the runs from Nov 12 to Dec 21 were lost with their containers, apart from what the channel itself records.

## Upload path (verified Oct 15, 2026)
- Uploads use the "Channel Ops" OAuth client (project playtest-channel, In production, unverified) on latentdrives@gmail.com, minted per channel with Hermes' `ytmint.py`. No Google Cloud work is needed for a Brand Account on latentdrives.
- No unaudited-client lock: all 13 Gambitss API uploads are public, including 8 uploaded private with `publishAt`, which YouTube published on schedule to the second.
- Approved videos upload as private with a `publishAt` time, so a post can still be pulled before it goes live.
- The channel token was minted by Hermes on Oct 15, 2026 (scopes youtube.upload, youtube, yt-analytics.readonly); it lives in the gitignored `.env` on the owner's computer and as environment variables on the `space_youtube` cloud environment. A rename does not change the channel ID or the token.
- AI disclosure (checked Oct 15, 2026 against YouTube help answer 14328491): every upload sets `containsSyntheticMedia: true` (Studio "AI use: Yes") because the music is AI-generated; YouTube says disclosure alone does not limit reach or earning.
- Uploader: `pipeline/youtube_upload.py` (private + `publishAt`, credentials from `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN`). Pilot schedule: `lab/pilots/PUBLISH.md`.
- Shared-account watch item: MAGNETIC VALENTINE's "Love at First Taste" carries an "Other notices" flag in Studio. A strike on any channel of this Google account puts every channel on it at risk, Downlink Cat included.

## Spending
- Voice is the only planned spend (budget ceiling about $4 per week; measured about $0.01 per Short with Gemini 3.8 Flash TTS, voice Puck).
- Do not buy paid layers (video SaaS, scheduling SaaS) until the free or cheap stack has cleared the review gate.
- Log the cost of every run.
- Voice and music licensing (open since Oct 15, 2026): the channel publishes with a voice bought through OpenRouter without a separate written commercial-use confirmation. OpenRouter's terms point to each model's own terms for output rights. Settle this in writing for the voice model and for the Lyria music before the channel earns money or joins any paid program.

## What does not change
The news bar, the truth rules, the fact-check gate, private uploads with a scheduled publish time, the Puck voice, and the cap of one Short a day.
