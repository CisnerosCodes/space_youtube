#!/usr/bin/env python3
"""The explainer backlog (research/explainer_backlog.json): check it against the live pages, and print it.

usage:
  python3 pipeline/backlog.py verify [--topic ID]   # refetch every source page; every quote must still be on it
  python3 pipeline/backlog.py md                    # write research/explainer_backlog.md (the readable list)

verify: each fact's URL is fetched now (pipeline/pagetext.py) and its quote must appear in the page text, compared
the way pipeline/quotecheck.py compares (quotes, dashes and white space are equal; nothing else is). It also checks
the shape of every topic: a unique id, a known series, a title under 60 characters with no date, at least 4 facts,
a tone. Exit 0 when everything holds, 1 when a quote is gone or a topic is malformed (fix or drop it), 2 when a
page cannot be fetched. Which topics have already run is not stored here: pipeline/plan.py reads that from the
channel's publish log (story_key "explainer:<id>").
"""
import argparse, json, pathlib, subprocess, sys, tempfile

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import log as runlog  # noqa: E402
import rules  # noqa: E402
from quotecheck import norm  # noqa: E402

BACKLOG = HERE.parent / "research" / "explainer_backlog.json"
EXPLAINED = runlog.SHOWS["Space Explained"]


def page_text(url, cache, tmp):
    if url not in cache:
        f = pathlib.Path(tmp) / f"p{len(cache)}.txt"
        r = subprocess.run([sys.executable, "-I", str(HERE / "pagetext.py"), url, str(f)], capture_output=True, text=True)
        cache[url] = norm(f.read_text()) if r.returncode == 0 and f.exists() else None
    return cache[url]


def verify(only=None):
    topics = json.loads(BACKLOG.read_text())["topics"]
    bad = unreachable = facts = 0
    seen, cache = set(), {}
    with tempfile.TemporaryDirectory() as tmp:
        for t in topics:
            if only and t["id"] != only:
                continue
            problems = []
            if t["id"] in seen:
                problems.append("duplicate id")
            seen.add(t["id"])
            if t.get("series") not in EXPLAINED:
                problems.append(f"series {t.get('series')!r} is not a Space Explained series")
            problems += rules.title_rules({"title": t.get("title", "")})
            if t.get("tone", "normal") not in ("normal", "solemn"):
                problems.append("tone must be normal or solemn")
            if len(t.get("facts", [])) < 4:
                problems.append("fewer than 4 facts")
            for f in t.get("facts", []):
                facts += 1
                text = page_text(f["url"], cache, tmp)
                if text is None:
                    unreachable += 1
                    problems.append(f"cannot fetch {f['url']}")
                elif norm(f["quote"]) not in text:
                    problems.append(f"quote not on the page: {f['quote'][:80]!r} ({f['url']})")
            if problems:
                bad += 1
                print(f"FAIL {t['id']}")
                for p in problems:
                    print(f"     {p}")
    print(f"{len(seen)} topics, {facts} facts, {len(cache)} pages fetched; {bad} topic(s) with problems")
    return 2 if unreachable else (1 if bad else 0)


def markdown():
    doc = json.loads(BACKLOG.read_text())
    out = ["# Explainer backlog (Space Explained)", "",
           f"Generated from `research/explainer_backlog.json` (built {doc.get('built')}) by `python3 pipeline/backlog.py md`. "
           "Edit the JSON, not this file. Every fact there carries an exact quote and its primary source URL; "
           "`python3 pipeline/backlog.py verify` rechecks all of them against the live pages. "
           "What has already run: `python3 pipeline/plan.py --backlog`.", ""]
    for series in EXPLAINED:
        ts = [t for t in doc["topics"] if t["series"] == series]
        out += [f"## {series} ({len(ts)})", "", "| Topic | Title | Payoff | Pairs with news about | Notes |", "|---|---|---|---|---|"]
        for t in ts:
            notes = ", ".join(x for x in ("solemn" if t.get("tone") == "solemn" else "", "long-form candidate" if t.get("long_form") else "") if x)
            out.append(f"| `{t['id']}` | {t['title']} | {t['payoff']} | {', '.join(t.get('pairs_with', []))} | {notes} |")
        out.append("")
    p = BACKLOG.with_suffix(".md")
    p.write_text("\n".join(out))
    print(f"wrote {p} ({len(doc['topics'])} topics)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["verify", "md"])
    ap.add_argument("--topic")
    a = ap.parse_args()
    if a.cmd == "verify":
        sys.exit(verify(a.topic))
    markdown()


if __name__ == "__main__":
    main()
