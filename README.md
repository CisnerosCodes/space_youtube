# space_youtube

Downlink Cat (@downlinkcat): space news and space explained. One Short a day at most, plus a weekly long-form video. The whole run is unattended: research, script, fact check, voice, animation, render, publish gate, upload.

| Read this | For |
|---|---|
| `PLAYBOOK.md` | The channel's rules: positioning, the two shows and six series, the house style, the rhythm and loop rules, the hard rules, packaging, long-form, monetization. The pipeline reads it; change rules there. |
| `pipeline/RUNBOOK.md` | The daily procedure, step by step. |
| `pipeline/LONGFORM.md` | The weekly long-form procedure. |
| `pipeline/engine/DIRECTOR.md` | How a shot list is written: shots, the cat, tools, the loop. |
| `research/explainer_backlog.json` | The sourced explainer topics (`python3 pipeline/plan.py --backlog`). |
| `research/monetization.md` | Affiliate, products and links research (Nov 30, 2026). |

The tools a run uses, in order:

```sh
python3 pipeline/plan.py                 # read the channel, repair the log, say what today may be
python3 pipeline/research.py             # news candidates (feeds are leads; facts come from primary pages)
python3 pipeline/quotecheck.py <short>   # every quote in factcheck.md against the live page
python3 pipeline/voice.py <short>        # the narrator, verified word by word
python3 pipeline/tighten.py <short>      # cut dead air, trim the ends for the loop
node pipeline/engine/build.mjs <short>   # shot list -> anim.html, with the build checks
python3 pipeline/autopublish.py <short>  # every gate, then a private upload with a scheduled time
python3 pipeline/tests/test_rules.py     # the repeat rules replayed over the channel's real history
```

`lab/` holds experiments (motion tests, voice tests, the seven-style animation experiment) and the archive of the anime style.
