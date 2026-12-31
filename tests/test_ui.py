"""The window: Apple's HIG as the family reads it (docs/apple-hig-review.md),
every key, menu item and button, and what a project keeps.

    python3 tests/test_ui.py
"""
import os
import re
from collections import Counter

import check as C
from host import Host, ROOT, the_song
from test_visuals import NAMES

the_song()
LOOK = open(os.path.join(ROOT, "effects", "av_look.jsfx-inc")).read()
UI = open(os.path.join(ROOT, "effects", "av_ui.jsfx-inc")).read()
VIS = open(os.path.join(ROOT, "effects", "av_visuals.jsfx-inc")).read()
LEFT, RIGHT, TAB, ESC, RET = 0xe00c, 0xe00e, 9, 27, 13   # ysfx's own codes for the arrows


def lum(c):
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(c[2]) + 0.7152 * f(c[1]) + 0.0722 * f(c[0])


def contrast(a, b):
    a, b = sorted((lum(a), lum(b)), reverse=True)
    return (a + 0.05) / (b + 0.05)


def rect(px, W, x, y, w, h):
    return [px[(r * W + c) * 4:(r * W + c) * 4 + 3] for r in range(int(y), int(y + h)) for c in range(int(x), int(x + w))]


def look(g, what, text=1, on_accent=7):
    """Sizes, spacing, edges, and words read off the pixels."""
    ctl = {i: c for i, c in g.controls().items() if c[4] != 9}
    px = g.pixels()
    C.ok(len(ctl) >= 1, f"{what}: it has controls")
    items = list(ctl.items())
    for i, (x, y, w, h, kind) in items:
        C.near(h, 28 * text, 0.6, f"{what}: control {i} is 28 points tall")
        C.ok(x >= 0 and y >= 0 and x + w <= g.w + 0.5 and y + h <= g.h + 0.5, f"{what}: control {i} is inside the window")
        if kind in (1, 2, 5):
            seen = Counter(rect(px, g.w * g.scale, *(v * g.scale for v in (x + 1, y + 1, w - 2, h - 2))))
            ground = seen.most_common(1)[0][0]
            best = max(contrast(c, ground) for c in seen)
            C.ok(best >= (on_accent if kind == 2 else 7), f"{what}: control {i}'s word is 7:1 on its ground ({best:.1f})")
    for a in range(len(items)):
        for b in range(a + 1, len(items)):
            (i, (x, y, w, h, k)), (j, (X, Y, W, H, K)) = items[a], items[b]
            if k == 5 or K == 5:
                continue
            gx, gy = max(X - x - w, x - X - W), max(Y - y - h, y - Y - H)
            C.ok(max(gx, gy) >= 12 * text - 1.1, f"{what}: controls {i} and {j} are 12 points apart ({gx:.1f}, {gy:.1f})")


def window(w=1040, h=640, song=True):
    g = Host(w, h, 1, the_song() if song else None)
    g.run(3)
    return g


# --- the layout, at every text size and three window sizes
for w, h in ((1040, 640), (700, 480), (560, 420)):
    for t in (1, 1.25, 1.5, 2):
        g = window(w, h)
        g("poke", "ui_text", t); g.run(4)
        look(g, f"{w}x{h} at {int(t * 100)}%", t)
        if t == 1:
            C.ok(g.var("cvw") > 200 and g.var("cvh") > 150, f"{w}x{h}: the picture has room")
        C.ok(g.var("cvw") > 150 and g.var("cvh") > 90, f"{w}x{h} at {int(t * 100)}%: there is a picture")
        g.close()

# --- the colours: greys lean blue, all from the scheme
hexes = dict(re.findall(r"\b(C_\w+)\s*=\s*\$x([0-9A-Fa-f]{6})", LOOK))
C.ok(len(hexes) >= 12, "the scheme is read")
for name, v in hexes.items():
    r, gg, b = (int(v[i:i + 2], 16) for i in (0, 2, 4))
    if max(r, gg, b) - min(r, gg, b) < 40 and name != "C_INK":
        C.ok(r <= gg <= b, f"{name} is a grey that leans blue")
for path, src in (("av_ui", UI), ("av_visuals", VIS)):
    C.eq(re.findall(r"\$x[0-9A-Fa-f]{6}\b|gfx_set\(|gfx_r\s*=", src), [], f"{path}: every colour goes through the scheme")
    C.eq(re.findall(r"gfx_(?:blit|mode|gradrect|blurto|setpixel|arc|roundrect)\b", src), [], f"{path}: only shapes every host draws")
C.eq(re.findall(r"while\s*\(\s*1\s*\)", UI + VIS), [], "no loop without an end")

# --- choosing
g = window()
for k in (7, 13, 24, 0):
    g("slider", 1, k); g.run(2)
    C.eq((g.var("vis_now"), g.var("group_now")), (k, k // 5), f"the slider shows {NAMES[k]}, in its kind")
g.press(221); C.eq(float(g("get", 1)), 1.0, "Next moves the slider on")
g.press(220); g.press(220); C.eq(float(g("get", 1)), 24.0, "Previous goes round from the first to the last")
for _ in range(12):
    was = g.var("vis_now"); g.press(222)
    C.ok(g.var("vis_now") != was and 0 <= g.var("vis_now") < 25, "Surprise Me is another one")
g.press(302); g.press(310 + 12); C.eq(float(g("get", 1)), 12.0, "a kind, then one of its five")
g.press(352); C.eq(float(g("get", 5)), 2.0, "Color: Ocean")
g.press(363); C.eq(float(g("get", 6)), 3.0, "Change Every: 16 Bars")
g.press(360); C.eq(float(g("get", 6)), 0.0, "Change Every: Off")
g.press(223); C.eq(float(g("get", 7)), 0.0, "Auto Level off")

# --- the sliders
x, y, w, h, _ = g.controls()[200]
g.click(round(x + w - 1), round(y + h / 2)); C.near(float(g("get", 2)), 24, 0.6, "Sensitivity to its top")
g.run(20); g.click(round(x + 5), round(y + h / 2)); g.click(round(x + 5), round(y + h / 2))
C.eq(float(g("get", 2)), 0.0, "a double-click puts Sensitivity back")
g.close()

# --- keys
g = window()
g("key", RIGHT); g.run(); C.eq(g.var("vis_now"), 1.0, "Right: the next")
g("key", LEFT); g.run(); g("key", LEFT); g.run(); C.eq(g.var("vis_now"), 24.0, "Left: the one before")
g("key", ord("f")); g.run(); C.eq(g.var("full_picture"), 1.0, "F fills the window")
g.run(2); C.eq((g.var("cvw"), g.var("cvh")), (1040.0, 640.0), "the picture is the whole window")
g("mouse", 300, 300, 0); g.run(2); C.ok(230 in g.controls(), "the pointer brings Show Controls")
g.run(200); C.ok(230 not in g.controls(), "and it goes away")
g("key", ESC); g.run(2); C.eq(g.var("full_picture"), 0.0, "Esc brings the controls back")
seen = []
for _ in range(60):
    g("key", TAB); g.run(2)
    i = int(g.var("ui_focus")); seen.append(i)
    if len(seen) > 1 and i == seen[0]:
        break
C.eq(len(seen) - 1, int(g.var("ctl_n")), "Tab goes round every control")
g.close()
g = window(560, 420)
g.run(2)
hidden = [i for i, c in g.controls().items() if c[4] == 9]
C.ok(len(hidden) > 0, "in a small window part of the panel is scrolled away")
g("poke", "nav_on", 1); g("poke", "ui_focus", hidden[-1]); g.run(4)
C.ok(g.controls()[hidden[-1]][4] != 9, "the keyboard's focus brings it into sight")
g("key", RET); g.run(2); C.eq(float(g("get", 6)), 4.0, "and Return presses it (32 Bars)")
g("key", ESC); g.run(); C.eq(g.var("ui_focus"), -1.0, "Esc lets go of the focus")
g.close()

# --- double-click on the picture
g = window(); g.run(30)
g.click(800, 400); g.click(800, 400); C.eq(g.var("full_picture"), 1.0, "a double-click fills the window")
g.run(40); g.click(800, 400); g.click(800, 400); C.eq(g.var("full_picture"), 0.0, "and another goes back")
g.run(40); g.click(800, 400); g.run(60); g.click(800, 400); C.eq(g.var("full_picture"), 0.0, "two slow clicks do not")
g.close()

# --- the menus
g = window()


def choose(menu, item):
    x, y, w, h, _ = g.controls()[menu]
    g("menu", item); g.click(round(x + w / 2), round(y + h / 2)); g.run(2)


for k, name in enumerate(NAMES):
    choose(700, name)
    C.eq(g.var("vis_now"), float(k), f"Visualizer menu: {name}")
text = g("menus")
C.eq([n for n in NAMES if n not in text], [], "all twenty-five are in the menu")
C.ok("!Lightning|" in text, "the one showing is ticked")
choose(700, "8 Bars"); C.eq(float(g("get", 6)), 2.0, "Change Every, from the menu")
choose(701, "Full Picture"); C.eq(g.var("full_picture"), 1.0, "Full Picture, from the menu")
g("key", ESC); g.run(3)
choose(701, "Reduce Motion"); C.eq(g.var("calm"), 1.0, "Reduce Motion")
choose(701, "Rainbow"); C.eq(float(g("get", 5)), 3.0, "Color, from the menu")
choose(701, "150%"); C.eq(g.var("ui_text"), 1.5, "Text Size")
g("mouse", 1, 1, 4, 0, 10); g("key", ord("0")); g.run(2); g("mouse", 1, 1, 0); C.eq(g.var("ui_text"), 1.0, "Cmd+0")
# (the family's rule: 7:1 on every ground; on a theme's own accent, Apple's least, 4.5:1)
# (ysfx only says a modifier is down while a button is: the right one, here)
themes = re.findall(r'"([A-Z][a-z]+ ?[A-Z]?[a-z]*)", A_THEME \+ (\d+)\)', UI)
C.eq(len(themes), 20, "twenty themes in the menu")
grounds = set()
for name, k in themes:
    choose(701, name); C.eq(float(g("get", 8)), float(k), f"Theme: {name}")
    g.size(1040, 640, 2); g.run(30); look(g, name, 1, 7 if k == '0' else 4.5); g.size(1040, 640, 1); g.run(2)
    grounds.add(g.pixels()[-4:])
C.ok(len(grounds) >= 18, "the themes look different")
g("poke", "kt_host", 1); choose(701, "100%")
C.ok("Midnight Yellow" not in g("menus"), "a host with themes of its own hides ours")
g.close()

# --- Change Every: the picture moves on with the bars; the slider does not
g = window()
g("play", 1, 240); g("slider", 6, 1); g.run(10)
seen = []
for _ in range(20):
    g.run(24, 1600); seen.append(int(g.var("vis_now")))
changes = sum(a != b for a, b in zip(seen, seen[1:]))
C.ok(3 <= changes <= 4, f"every 4 bars at 240 bpm: {changes} changes in 16 seconds")
C.eq(float(g("get", 1)), 0.0, "Change Every leaves the slider alone")
g("play", 0); was = g.var("vis_now"); g.run(300); C.eq(g.var("vis_now"), was, "a stopped song changes nothing")
g.close()

# --- a slow computer: every other frame is left out, and the picture stays up
g = window(); g.run(20)
n = g.var("frame_no"); g.run(20); C.eq(g.var("frame_no") - n, 20.0, "every frame is drawn")
g("poke", "frame_cost", 0.02)
n = g.var("frame_no"); ground = 0
for _ in range(20):
    g.run(); ground += g.pixels()[4 * (1040 * 600 + 5):][:3] == b"\x2e\x27\x23"
C.eq(g.var("frame_no") - n, 10.0, "half the frames, when they take too long")
C.eq(ground, 20, "and the window never goes blank between them")
C.eq(g.var("gfx_clear"), -1.0, "REAPER is told not to clear it (ysfx never does)")
g.close()

# --- what a project keeps
g = window()
g("slider", 1, 17); g("poke", "ui_text", 1.25); g("poke", "calm", 1); g("poke", "full_picture", 1); g.run(2)
g("save"); g("load"); g.run(3)
C.eq((g.var("vis_now"), g.var("ui_text"), g.var("calm"), g.var("full_picture")), (17.0, 1.25, 1.0, 1.0), "a project keeps it all")
for bad in ("nan", "1e30", "-7"):
    for v in ("ui_text", "group_now"):
        g("poke", v, bad)
    g("save"); g("load"); g.run(3)
    C.eq(g.var("ui_text"), 1.0, f"a damaged text size ({bad}) is put right")
    C.ok(0 <= g.var("group_now") <= 4, f"a damaged kind ({bad}) is put right")
g.close()

# --- the words
for s in re.findall(r'"([^"\n]+)"', UI + VIS):
    C.ok("'" not in s and "..." not in s and "  " not in s, f"curly quotes, one ellipsis: {s!r}")
hints = re.search(r"function vis_hint.*?\n\);", VIS, re.S).group(0)
hints = re.findall(r'"([^"]+)"', hints)
C.eq(len(hints), 25, "a hint each")
for t in hints:
    C.ok(t[0].isupper() and t.endswith("."), f"a sentence: {t!r}")
C.done()
