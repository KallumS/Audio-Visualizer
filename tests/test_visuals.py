"""The twenty-five: each draws, moves, answers the music, keeps to its canvas
and never flashes the whole window.

    python3 tests/test_visuals.py
"""
from concurrent.futures import ThreadPoolExecutor

import check as C
from host import Host, the_song

W, H = 220, 140
NAMES = ["Oscilloscope", "Twin Waves", "Stereo Scope", "Wave Ring", "Ridgelines", "Bars", "Radial Bars", "Waterfall",
         "Mountains", "Note Wheel", "Fireworks", "Fountain", "Starfield", "Rain", "Constellation", "Tunnel",
         "Kaleidoscope", "Crystal", "Spirograph", "Flower", "City", "Night Drive", "Ocean", "Lightning", "Aurora"]


def lum(px, step=2):
    """Relative luminance (WCAG) of every step-th pixel along each row."""
    b, g, r = px[0::4 * step], px[1::4 * step], px[2::4 * step]
    return [LIN[x] * 0.2126 + LIN[y] * 0.7152 + LIN[z] * 0.0722 for x, y, z in zip(r, g, b)]


LIN = [(v / 255 / 12.92) if v / 255 <= 0.03928 else ((v / 255 + 0.055) / 1.055) ** 2.4 for v in range(256)]


def patch(f, w=W // 2, cols=12, rows=7):
    out = [[] for _ in range(cols * rows)]
    for y in range(0, H, 2):
        for x in range(w):
            out[y * rows // H * cols + x * cols // w].append(f[y * w + x])
    return out


def one(k):
    out = []
    g = Host(W, H, 1, the_song())
    g("slider", 1, k); g("poke", "full_picture", 1)
    g.run(150)
    ground = g.pixels()[:4]
    frames = []
    for _ in range(90):
        g.run()
        frames.append(lum(g.pixels()))
    px = g.pixels()
    n = len(px) // 4
    drawn = sum(px[i:i + 3] != ground[:3] for i in range(0, len(px), 4)) / n
    out.append((drawn > 0.01, f"{NAMES[k]} draws ({drawn:.1%} of the canvas)"))
    moved = sum(abs(a - b) > 0.01 for a, b in zip(frames[0], frames[-1])) / len(frames[0])
    out.append((moved > 0.004, f"{NAMES[k]} moves ({moved:.1%} changed)"))
    # WCAG 2.3.1: no more than three flashes in any second over a quarter of
    # the window. A flash is a pair of opposite changes of a tenth or more.
    # Judged in patches a twelfth of the window wide, so a thin line passing
    # by is not a flash and a patch lighting up is.
    patches = [[sum(p) / len(p) for p in patch(f)] for f in frames]
    worst = 0
    for s in range(0, 31, 10):
        flashing = 0
        for i in range(len(patches[0])):
            lo = hi = patches[s][i]; way = turns = 0
            for f in range(s + 1, s + 60):
                v = patches[f][i]
                lo, hi = min(lo, v), max(hi, v)
                if way >= 0 and v < hi - 0.1:
                    way = -1; turns += 1; lo = v
                elif way <= 0 and v > lo + 0.1:
                    way = 1; turns += 1; hi = v
            flashing += turns > 6
        worst = max(worst, flashing / len(patches[0]))
    out.append((worst < 0.25, f"{NAMES[k]} never flashes a quarter of the window ({worst:.1%})"))
    C_ = g.var("vis_now")
    out.append((C_ == k, f"{NAMES[k]} is the one the slider says"))
    g.close()

    # in silence it still draws without trouble, at odd sizes too
    g = Host(W, H, 1)
    g("slider", 1, k); g("poke", "full_picture", 1); g.run(200)
    quiet = lum(g.pixels())
    out.append((sum(quiet) < sum(frames[-1]) * 1.6 + 1, f"{NAMES[k]} is calmer in silence"))
    for w, h in ((90, 400), (600, 60), (41, 41)):
        g.size(w, h); g.run(3)
        out.append((len(g.pixels()) == w * h * 4, f"{NAMES[k]} at {w} by {h}"))
    g.close()
    return out


if __name__ == "__main__":
    the_song()
    with ThreadPoolExecutor(6) as ex:
        for res in ex.map(one, range(25)):
            for good, what in res:
                C.ok(good, what)
    C.done()
