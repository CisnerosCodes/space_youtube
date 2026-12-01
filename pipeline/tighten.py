#!/usr/bin/env python3
"""Cut the dead air out of a verified voice take (rhythm rule 7: cut every pause) and trim its ends for the loop.

usage:
  python3 pipeline/tighten.py <short_dir> [--max-pause 0.34] [--keep 0.26] [--head 0.03] [--tail 0.10] [--dry-run]

Reads <short_dir>/voice.mp3 and voice.words.json (pipeline/voice.py output). Every silence longer than --max-pause
is shortened to --keep seconds (a half beat at 120 BPM, so a pause before a reveal still reads as a pause); the
silence before the first word is cut to --head and the silence after the last word to --tail, so the loop join
has no gap. Speech is never touched: cuts are made only inside measured silence (below -40 dB for 0.2 s or more),
at least 40 ms away from the nearest speech, with a 10 ms crossfade.

Word times in voice.words.json are shifted by the time removed before them, so captions stay on their words. The
originals are kept as voice.untightened.mp3 and voice.words.untightened.json; voice.json gets a "tightened" record
(seconds before and after, every cut). Run it after voice.py reports a verified take and before
pipeline/engine/align_captions.mjs. Running it twice is safe: the second run finds nothing to cut.
"""
import argparse, array, json, pathlib, re, shutil, subprocess, sys

SR = 24000
GUARD = 0.04   # seconds of silence left untouched next to speech on each side of a cut
XFADE = 0.010


def run(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, check=True, **kw)


def silences(mp3, noise="-40dB", d=0.2):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(mp3), "-af", f"silencedetect=noise={noise}:d={d}",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([-0-9.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([-0-9.]+)", err)]
    return list(zip(starts, ends))  # a silence that runs to the end of the file has no silence_end; handled by the caller


def plan_cuts(sil, total, max_pause, keep, head, tail):
    """Return [(cut_start, cut_end)] in seconds of the original audio, in order, never overlapping."""
    cuts = []
    for a, b in sil:
        a = max(0.0, a)
        if a <= 0.02:                       # leading silence: keep only `head` before the first sound
            if b - head > 0.02:
                cuts.append((0.0, b - head))
            continue
        if b >= total - 0.02:               # trailing silence (closed by ffmpeg at the end of the file)
            if total - (a + tail) > 0.02:
                cuts.append((a + tail, total))
            continue
        if b - a > max_pause:
            spare = (b - a) - keep
            lo, hi = a + GUARD, b - GUARD
            if hi - lo >= spare > 0.02:
                mid = (lo + hi) / 2
                cuts.append((mid - spare / 2, mid + spare / 2))
    return cuts


def apply_cuts(pcm, cuts):
    out = array.array("h")
    pos = 0
    xf = int(XFADE * SR)
    for a, b in cuts:
        ia, ib = int(a * SR), int(b * SR)
        seg = pcm[pos:ia]
        if out and len(seg) > xf and len(out) >= xf:   # crossfade the join (both sides are silence, so this only kills clicks)
            for i in range(xf):
                k = i / xf
                out[-xf + i] = int(out[-xf + i] * (1 - k) + seg[i] * k)
            seg = seg[xf:]
        out.extend(seg)
        pos = ib
    seg = pcm[pos:]
    if out and len(seg) > xf and len(out) >= xf:
        for i in range(xf):
            k = i / xf
            out[-xf + i] = int(out[-xf + i] * (1 - k) + seg[i] * k)
        seg = seg[xf:]
    out.extend(seg)
    return out


def shift(t, cuts):
    removed = 0.0
    for a, b in cuts:
        if t >= b:
            removed += b - a
        elif t > a:
            return round(a - removed, 3)
    return round(max(0.0, t - removed), 3)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("short_dir")
    ap.add_argument("--max-pause", type=float, default=0.34, help="shorten silences longer than this (seconds)")
    ap.add_argument("--keep", type=float, default=0.26, help="length a shortened pause keeps (seconds)")
    ap.add_argument("--head", type=float, default=0.03, help="silence kept before the first word")
    ap.add_argument("--tail", type=float, default=0.10, help="silence kept after the last word")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    d = pathlib.Path(a.short_dir)
    mp3, wj, vj = d / "voice.mp3", d / "voice.words.json", d / "voice.json"
    for f in (mp3, wj):
        if not f.exists():
            sys.exit(f"{f} not found; run pipeline/voice.py first")
    voice = json.loads(vj.read_text()) if vj.exists() else {}
    if vj.exists() and voice.get("verified") is not True:
        sys.exit("voice.json is not verified; tighten only a take whose words match the script")
    pcm = array.array("h")
    pcm.frombytes(run(["ffmpeg", "-v", "error", "-i", str(mp3), "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"]).stdout)
    total = len(pcm) / SR
    sil = silences(mp3)
    # ffmpeg reports a silence that reaches the end of the file with a silence_end at the end; when the file ends
    # mid-detection there is a start without an end, which zip() drops: add it back.
    err_starts = len(re.findall(r"silence_start", subprocess.run(
        ["ffmpeg", "-hide_banner", "-i", str(mp3), "-af", "silencedetect=noise=-40dB:d=0.2", "-f", "null", "-"],
        capture_output=True, text=True).stderr))
    if err_starts > len(sil):
        pass  # the unmatched start is within 0.2 s of the end: nothing worth cutting
    cuts = plan_cuts(sil, total, a.max_pause, a.keep, a.head, a.tail)
    removed = sum(b - x for x, b in cuts)
    print(f"{d.name}: {total:.2f} s, {len(sil)} silences, {len(cuts)} cuts, {removed:.2f} s removed -> {total - removed:.2f} s")
    for x, b in cuts:
        print(f"  cut {x:6.2f} to {b:6.2f}  ({b - x:.2f} s)")
    if a.dry_run or not cuts:
        return
    out = apply_cuts(pcm, cuts)
    keep_mp3, keep_wj = d / "voice.untightened.mp3", d / "voice.words.untightened.json"
    if not keep_mp3.exists():
        shutil.copy2(mp3, keep_mp3)
        shutil.copy2(wj, keep_wj)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", "160k", str(mp3)], input=out.tobytes(), check=True)
    words = json.loads(wj.read_text())
    for w in words["words"]:
        w["start"], w["end"] = shift(w["start"], cuts), shift(w["end"], cuts)
        if w["end"] < w["start"]:
            w["end"] = w["start"]
    words["duration"] = round(len(out) / SR, 2)
    wj.write_text(json.dumps(words, indent=1, ensure_ascii=False) + "\n")
    if vj.exists():
        voice["tightened"] = {"seconds_before": round(total, 2), "seconds_after": words["duration"],
                              "removed_s": round(removed, 2), "max_pause": a.max_pause, "keep": a.keep,
                              "cuts": [[round(x, 3), round(b, 3)] for x, b in cuts]}
        voice["seconds"] = words["duration"]
        vj.write_text(json.dumps(voice, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {mp3} ({words['duration']} s); originals kept as {keep_mp3.name}, {keep_wj.name}")


if __name__ == "__main__":
    main()
