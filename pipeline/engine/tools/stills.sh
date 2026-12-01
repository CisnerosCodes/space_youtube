#!/bin/sh
# stills.sh <short_dir> <frames,comma,list> [sheet.png] [cols] [width]: renders those frames of
# <short_dir>/anim.html into <short_dir>/out/stills/ (cleared first) and tiles them into a sheet.
set -e
D="$(cd "$1" && pwd)"; FR="$2"; OUT="${3:-$D/out/qa_sheet.png}"
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
rm -rf "$D/out/stills"
node "$ROOT/pipeline/engine/tools/stills.mjs" "$D/anim.html" "$D/out/stills" "$FR"
python3 -I "$ROOT/pipeline/engine/tools/sheet.py" "$D/out/stills" "$OUT" "${4:-6}" "${5:-360}"
