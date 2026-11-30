#!/usr/bin/env python3
"""Chapter-local fix for the built page (run after every build of this chapter, before stills and render).

The long-format page leaves one line (40 px) for the credit under a two-line caption. This chapter's credits
are 163 and 192 characters, which wrap to two and three lines at the engine's 24 px in a 1,300 px slot, and
the credit box then covers the lower part of the second caption line. This script adds one CSS rule to
anim.html so the credit slot uses the full text width at 17 px: the MIRI credit fits on one line and the
Spitzer and Webb credit on two, both clear of the caption text. The credit text itself is not touched.

usage: python3 -I work/credit_fit.py anim.html
"""
import sys

RULE = ("#credit { max-width: 1728px !important; font-size: 17px !important; line-height: 20px !important; "
        "padding: 3px 12px !important; } /* ch03_webb work/credit_fit.py */")
p = sys.argv[1]
t = open(p, encoding="utf-8").read()
if "work/credit_fit.py" in t:
    print("already patched")
    sys.exit(0)
i = t.find("</style>")
if i < 0:
    sys.exit("no </style> in " + p)
open(p, "w", encoding="utf-8").write(t[:i] + "  " + RULE + "\n" + t[i:])
print("patched", p)
