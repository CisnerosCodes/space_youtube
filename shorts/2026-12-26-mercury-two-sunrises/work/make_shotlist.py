#!/usr/bin/env python3
"""Writes ../shotlist.json. The Sun, Mercury and the two orbiters move frame by frame: each is a run of
diagram elements with frame-number anchors (computed positions, Kepler timing for the orbits)."""
import json, math, os
HERE = os.path.dirname(os.path.abspath(__file__))
R_ = lambda v: round(v, 1)
ease = lambda u: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, u)))

def track(keys, f):
    """piecewise eased value through (frame, value) keys; values are tuples"""
    if f <= keys[0][0]: return keys[0][1]
    for (a, va), (b, vb) in zip(keys, keys[1:]):
        if f < b:
            u = ease((f - a) / (b - a)); return tuple(x + (y - x) * u for x, y in zip(va, vb))
    return keys[-1][1]

def run(pos, f0, f1, r, grey=False):
    """a disc that moves: one marker per frame. A marker lands at 0.4 of its size on its first frame (the
    engine's spring), so each one is 1 / 0.4 times too large and lives for that one frame only."""
    out = []
    for f in range(f0, f1):
        e = {"marker": [R_(v) for v in pos(f)], "r": r / 0.4, "at": f, "until": f + 1}
        if grey: e["mute_at"] = 0
        out.append(e)
    return out

def grey(x, y, r, at): return {"marker": [x, y], "r": r, "at": at, "mute_at": 0}
def crater(x, y, r, at): return {"ring": [x, y, r], "ink": True, "at": at, "mute_at": 0}
def label(t, x, y, at, until=None, anchor="right", color=None):
    e = {"label": t, "pos": [x, y], "at": at, "anchor": anchor}
    if until is not None: e["until"] = until
    if color: e["color"] = color
    return e

def kepler(M, e):
    E = M
    for _ in range(30): E -= (E - e * math.sin(E) - M) / (1 - e * math.cos(E))
    return E

def ell(cx, cy, a, e, per, fp, flip=1):
    """position on an ellipse, Sun at the right focus, closest point at the right end, closest on frame fp"""
    b = a * math.sqrt(1 - e * e)
    def p(f):
        E = kepler(2 * math.pi * (f - fp) / per, e); return (cx + a * math.cos(E), cy - flip * b * math.sin(E))
    return p

def ellipse_path(cx, cy, a, b, n=72): return [[R_(cx + a * math.cos(2 * math.pi * i / n)), R_(cy - b * math.sin(2 * math.pi * i / n))] for i in range(n + 1)]

# ---- the double sunrise (frames 114 to 239)
HZ = 560
def ground(at, hz=HZ, R=2600, cx=490):
    return [grey(cx, hz + R, R, at), crater(150, hz + 130, 40, at), crater(330, hz + 95, 20, at), crater(800, hz + 110, 34, at), crater(610, hz + 190, 52, at), crater(905, hz + 200, 24, at), crater(420, hz + 215, 26, at)]
SX, SR = 600, 190
sun = lambda f: track([(118, (SX, HZ + 215)), (160, (SX, HZ - 60)), (168, (SX, HZ - 66)), (197, (SX, HZ + 215)), (202, (SX, HZ + 215)), (236, (SX, HZ - 250)), (250, (SX, HZ - 275))], f)
def arrow(x, y0, y1, at, until):
    d = 34 if y1 < y0 else -34
    return [{"path": [[x, y0], [x, y1]], "smooth": False, "at": at, "until": until, "draw": 10}, {"path": [[x - 28, y1 + d], [x, y1], [x + 28, y1 + d]], "smooth": False, "at": at, "until": until, "draw": 10}]
sunrise = run(sun, 114, 250, SR) + ground(90) + \
    arrow(870, HZ - 60, HZ - 240, 139, 168) + arrow(870, HZ - 240, HZ - 60, 168, 200) + arrow(870, HZ - 60, HZ - 240, 202, None) + [
    label("Sunrise", 90, 60, 139, 168), label("Sunset", 90, 60, 168, 202), label("Sunrise again", 90, 60, 202)]

# ---- one slow turn (302 to 376): a grey globe with a mark on it that goes round once
GX, GY, GR = 560, 250, 235
ang = lambda f: -math.pi / 2 + 2 * math.pi * max(0, min(1, (f - 300) / 74))
spin = [grey(GX, GY, GR, 280), crater(GX - 110, GY - 60, 34, 280), crater(GX + 90, GY + 90, 44, 280), crater(GX + 60, GY - 110, 22, 280), crater(GX - 60, GY + 110, 26, 280)]
spin += run(lambda f: (GX + (GR - 40) * math.cos(ang(f)), GY + (GR - 40) * math.sin(ang(f))), 296, 384, 34)

# ---- the egg-shaped orbit (376 to 522): Kepler timing, closest to the Sun on "fastest."
OC, OA, OE = (490, 345), 380, 0.5
orb = ell(*OC, OA, OE, 140, 494)
OB = OA * math.sqrt(1 - OE * OE)
orbit = [{"path": ellipse_path(*OC, OA, OB), "id": "path", "at": 372, "draw": 26}, {"marker": [OC[0] + OA * OE, OC[1]], "r": 78, "at": 372, "id": "sun"}]
orbit += [{"ring": [OC[0] + OA, OC[1], 52], "id": "near", "at": 429, "pulse": ["closest", "fastest."]},
    label("Closest", OC[0] + OA - 110, OC[1] + 95, 429, 487, "below"), label("Fastest", OC[0] + OA - 110, OC[1] + 95, 487, None, "below"), label("Sun", OC[0] + OA * OE, OC[1] - 78, 384, None, "above")]
orbit += run(orb, 372, 532, 34, grey=True)

# ---- the Sun's path in the sky (522 to 618): up, back under the horizon, up again
H2 = 600
path2 = [(120, H2 + 150), (190, H2 - 60), (290, H2 - 200), (390, H2 - 150), (440, H2 + 20), (480, H2 + 130), (560, H2 + 120), (620, H2 - 40), (700, H2 - 260), (800, H2 - 440)]
def spline(P, u):
    n = len(P) - 1; t = u * n; i = min(n - 1, int(t)); t -= i
    p = [P[max(0, i - 1)], P[i], P[i + 1], P[min(n, i + 2)]]
    return tuple(0.5 * (2 * p[1][k] + (p[2][k] - p[0][k]) * t + (2 * p[0][k] - 5 * p[1][k] + 4 * p[2][k] - p[3][k]) * t * t + (3 * p[1][k] - p[0][k] - 3 * p[2][k] + p[3][k]) * t ** 3) for k in (0, 1))
sky = [{"path": [list(map(R_, spline(path2, i / 60))) for i in range(61)], "smooth": False, "style": "dashed", "at": 516, "draw": 40}]
sky += run(lambda f: spline(path2, max(0, min(1, (f - 526) / 82))), 516, 628, 92)
sky += ground(495, H2)
sky += [label("Up", 290, H2 - 310, 550, None, "above"), label("Back down", 455, H2 - 60, 565), label("Up again", 610, H2 - 470, 592, None, "left")]

# ---- the Sun as it looks from Earth and from Mercury (618 to 742): the same Sun, more than three times as large
size = []
size += run(lambda f: (190, 470 - 62 * min(1, ease((f - 604) / 22) * 1.0)), 606, 750, 62)
size += run(lambda f: (620, 470 + 205 - 405 * ease((f - 622) / 64)), 622, 750, 200) + [{"ring": [490, 470 + 8000, 8000], "ink": True, "at": 580}]
size += [label("From Earth", 190, 482, 624, None, "below"), label("From Mercury", 620, 482, 640, None, "below")]

# ---- just over two trips around the Sun (863 to 940)
YC, YA, YE = (560, 250), 232, 0.2
yr = ell(*YC, YA, YE, 38, 858)
years = [{"path": ellipse_path(*YC, YA, YA * math.sqrt(1 - YE * YE)), "id": "yorbit", "at": 850, "draw": 12}, {"marker": [YC[0] + YA * YE, YC[1]], "r": 70, "at": 846, "id": "ysun"}]
years += run(lambda f: yr(min(f, 938)), 850, 948, 32, grey=True)
years += [label("First year", 90, 120, 863, 896), label("Second year", 90, 120, 896)]

# ---- the two orbiters (940 to 1044): one stack, then two orbits
MX, MY = 500, 400
def craft_at(f, which):
    s = ease((f - 1024) / 22); th = math.radians(200) - (f - 936) * 0.034 - (0.012 * max(0, f - 1024) if which else -0.004 * max(0, f - 1024))
    a = 330 + (s * 80 if which else -s * 45); b = 300 + (s * 60 if which else -s * 45); d = 0 if s else 0
    gap = (1 - s) * (24 if which else -24)
    return MX + (a + gap) * math.cos(th), MY - (b + gap) * math.sin(th), th
def craft(f, which):
    x, y, th = craft_at(f, which); c, s = math.cos(-th + math.pi / 2), math.sin(-th + math.pi / 2)
    T = lambda u, v: [R_(x + u * c - v * s), R_(y + u * s + v * c)]
    w, h = 80, 17
    shape = [T(-w, -h), T(-20, -h), T(-20, h), T(-w, h), T(-w, -h), T(-w + 30, -h), T(-w + 30, h), T(-20, h), T(-20, 0), T(20, 0), T(20, -h), T(w, -h), T(w, h), T(20, h), T(20, -h), T(w - 30, -h), T(w - 30, h)]
    return [{"path": shape, "smooth": False, "at": f - 1, "until": f + 1, "draw": 1, "style": "solid"}, {"craft": [R_(x), R_(y)], "at": f, "until": f + 1}]
bepi = [grey(MX, MY, 215, 915), crater(MX - 90, MY - 70, 34, 915), crater(MX + 80, MY + 70, 46, 915), crater(MX + 70, MY - 100, 22, 915), crater(MX - 70, MY + 100, 28, 915), crater(MX + 10, MY - 10, 18, 915)]
bepi += [{"ellipse": [MX, MY, 285, 255, 0], "at": 1026, "draw": 16, "style": "thin", "mute_at": 0}, {"ellipse": [MX, MY, 410, 360, 0], "at": 1026, "draw": 16, "style": "thin", "mute_at": 0}]
for f in range(934, 1070): bepi += craft(f, 0) + craft(f, 1)
bepi += [label("BepiColombo", 60, 40, 961, 1001), label("Europe", 60, 40, 1001), label("Japan", 60, 90, 1016)]

SIZE = [980, 830]
MESS = "NASA/Johns Hopkins University Applied Physics Laboratory/Carnegie Institution of Washington"
def D(els, **k): return {"type": "diagram", "size": SIZE, "subject": "none", "camera": [{"at": 0, "zoom": 1}], "elements": els, **k}

doc = {
 "version": 1, "style": "classic", "ending": "loop", "series": "WHAT IF", "title": "Mercury's Double Sunrise", "bed": "bedE_arp", "facts": "factcheck.md", "fourth_wall": False,
 "hook": {"type": "reveal", "text": "Can the Sun rise twice on Mercury?", "lines": ["CAN THE SUN", "RISE *TWICE*", "ON MERCURY?"]},
 "stress": ["twice.", "briefly,", "59", "fastest.", "three", "176", "spot"],
 "assets": {
  "globe_color": {"file": "img/globe_color.jpg", "credit": MESS, "focus": [0.36, 0.33, 0.14, 0.2], "note": "PIA16853: Mercury, enhanced color. The focus box is the bright rayed crater left of centre."},
  "globe": {"file": "img/globe.jpg", "credit": MESS, "focus": [0.35, 0.35, 0.3, 0.3], "note": "PIA15160: Mercury's whole disk."},
  "first_color": {"file": "img/first_color.jpg", "credit": "NASA", "focus": [0.5, 0.12, 0.2, 0.2], "note": "First color image of Mercury from orbit, 2011. Sunlit at the top, night at the bottom."}},
 "beats": [
  {"id": "hook", "start": "From#1", "reveal": "twice.", "shot": {"type": "hook", "image": "globe_color", "frame": "right", "y": "bottom", "zoom": 1.12, "push": 0.06, "drift": "down",
    "marks": [{"at": 14, "point": [0.43, 0.5], "r": 0, "label": "Enhanced color"}],
    "camera": [{"at": "the#1", "focus": [0.36, 0.33, 0.14, 0.2], "frame": "right", "y": "bottom", "zoom": 1.38, "frames": 34}, {"at": "rise#1", "focus": [0.36, 0.33, 0.14, 0.2], "frame": "right", "y": "bottom", "zoom": 1.05, "frames": 34}]}},
  {"id": "sunrise", "start": "You", "transition": {"type": "push", "dir": "up", "frames": 12}, "source": "NASA", "shot": D(sunrise)},
  {"id": "why", "start": "Why?", "transition": {"type": "iris", "frames": 12}, "shot": {"type": "photo", "image": "globe", "frame": "center", "y": "center", "zoom": 1.0, "push": 0.06, "drift": "right",
    "camera": [{"at": "spins", "focus": [0.3, 0.55, 0.3, 0.3], "frame": "center", "y": "center", "zoom": 1.3, "frames": 36}]}},
  {"id": "spin", "start": "turning", "transition": {"type": "morph", "frames": 12}, "source": "NASA", "shot": {"type": "count", "number": {"value": 59, "at": "59", "style": "count", "data": "EARTH DAYS _PER TURN_"}, "diagram": {"size": [980, 500], "subject": "none", "elements": spin}}},
  {"id": "orbit", "start": "Its", "transition": {"type": "push", "dir": "left", "frames": 12}, "source": "NASA", "shot": D(orbit)},
  {"id": "behave", "start": "That#1", "transition": {"type": "push", "dir": "up", "frames": 12}, "source": "NASA", "shot": D(sky)},
  {"id": "size", "start": "Up#1", "transition": {"type": "iris", "frames": 12}, "source": "NASA", "shot": {"type": "count", "number": {"text": "THREE", "style": "slam", "at": "three", "data": "MORE THAN THREE TIMES AS LARGE"}, "diagram": {"size": [980, 500], "subject": "none", "elements": size}}},
  {"id": "day", "start": "One", "transition": {"type": "push", "dir": "down", "frames": 12}, "reveal": "176", "cutin": {"at": "Earth#3", "face": "stunned", "for": 0.5, "ground": "amber"},
   "shot": {"type": "photo", "image": "first_color", "frame": "center", "y": "center", "zoom": 1.15, "push": 0.05,
    "camera": [{"at": "night", "focus": [0.4, 0.8, 0.2, 0.18], "frame": "center", "y": "center", "zoom": 1.35, "frames": 44}],
    "number": {"value": 176, "style": "slam", "at": "176", "data": "EARTH DAYS _FOR ONE DAY AND NIGHT_"}}},
  {"id": "years", "start": "just", "transition": {"type": "morph", "frames": 12}, "source": "NASA", "shot": {"type": "count", "number": {"text": "TWO", "style": "slam", "at": "two#1", "data": "MERCURY YEARS, _JUST OVER_"}, "diagram": {"size": [980, 500], "subject": "none", "elements": years}}},
  {"id": "bepi", "start": "This", "transition": {"type": "push", "dir": "left", "frames": 12}, "source": "ESA", "shot": D(bepi)},
  {"id": "planet", "start": "very", "transition": {"type": "iris", "frames": 12}, "shot": {"type": "photo", "image": "globe", "frame": "center", "y": "center", "zoom": 1.5, "push": 0.06, "drift": "left",
    "camera": [{"at": "very+8f", "focus": [0.35, 0.35, 0.3, 0.3], "frame": "center", "y": "center", "zoom": 1.0, "frames": 34}]}},
  {"id": "loop", "start": "So", "transition": {"type": "iris", "frames": 14}, "shot": {"type": "loop", "text_at": "because"}}],
 "cat": {"scale": 0.3, "opening": {"pose": "dot_ride", "to": [40, 1185]}, "moves": [
  {"at": "rise#1", "do": "expr", "expr": "curious"}, {"at": "twice.", "do": "gasp", "target": "el:subject"},
  {"at": "rise#2", "do": "point", "target": [600, 860]}, {"at": "set,", "do": "what"}, {"at": "rise#3+4f", "do": "sign", "text": "TWICE"}, {"at": 231, "do": "exit", "how": "zip", "to": "left"},
  {"at": "orbit", "do": "enter", "how": "pop", "box": "caption", "along": 0.1}, {"at": "egg-shaped,", "do": "hold", "tool": "pointer"}, {"at": "closest", "do": "use", "target": "el:near"}, {"at": "moving", "do": "drop"}, {"at": "fastest.", "do": "gasp", "target": "el:near"},
  {"at": "stops", "do": "shrug"}, {"at": "behaving.+16f", "do": "exit", "how": "jet", "to": "up"},
  {"at": "month,", "do": "enter", "how": "skid", "to": "left"}, {"at": "orbiters", "do": "nod"}, {"at": "Japan", "do": "push", "target": [540, 700]}, {"at": "split", "do": "bounce"}, {"at": "around", "do": "exit", "how": "float"}]}
}

def dump(o, ind=0, key=None):
    """one line per beat field and per element, so the list stays readable"""
    s = json.dumps(o, ensure_ascii=False)
    if len(s) < 200 or ind > 5: return s
    pad = ' ' * (ind + 1)
    if isinstance(o, dict): return '{\n' + ',\n'.join(f'{pad}{json.dumps(k)}: {dump(v, ind + 1)}' for k, v in o.items()) + '\n' + ' ' * ind + '}'
    if isinstance(o, list): return '[\n' + ',\n'.join(pad + dump(v, ind + 1) for v in o) + '\n' + ' ' * ind + ']'
    return s
open(os.path.join(HERE, '..', 'shotlist.json'), 'w').write(dump(doc) + '\n')
