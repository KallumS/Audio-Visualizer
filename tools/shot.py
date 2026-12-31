"""Pictures of the window, by REAPER's own drawing (tools/host.cpp), with a
made-up song playing.

    python3 tools/shot.py OUT [name or number ...]     the canvas of each, small, and a sheet of them all
    python3 tools/shot.py --readme                     the README's, in docs/images
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tests"))
from host import Host, ROOT, the_song, write_png  # noqa: E402

FRAMES = 330   # five and a half seconds in


def full(k, w, h, scale=1, frames=FRAMES, color=0):
    g = Host(w, h, scale, the_song())
    g("slider", 1, k); g("slider", 5, color)
    g("poke", "full_picture", 1)
    g.run(frames)
    px = g.pixels()
    t = g("time")
    g.close()
    return px, t


def sheet(path, pictures, w, h, cols=5, gap=8):
    rows = (len(pictures) + cols - 1) // cols
    W, H = cols * (w + gap) + gap, rows * (h + gap) + gap
    out = bytearray(b"\x2e\x27\x23\xff" * (W * H))
    for i, p in enumerate(pictures):
        x, y = gap + (i % cols) * (w + gap), gap + (i // cols) * (h + gap)
        for r in range(h):
            at = ((y + r) * W + x) * 4
            out[at:at + w * 4] = p[r * w * 4:(r + 1) * w * 4]
    write_png(path, bytes(out), W, H)


def window(path, k, scale=2, color=0, theme=0, frames=FRAMES, w=1040, h=640):
    g = Host(w, h, scale, the_song())
    for n, v in ((1, k), (5, color), (8, theme)):
        g("slider", n, v)
    g.run(frames)
    g.png(path)
    g.close()


if __name__ == "__main__":
    from concurrent.futures import ThreadPoolExecutor
    the_song()   # made once, before anyone plays it
    if sys.argv[1] == "--readme":
        d = os.path.join(ROOT, "docs", "images")
        window(os.path.join(d, "audio-visualizer.png"), 8)
        window(os.path.join(d, "audio-visualizer-ocean.png"), 15, color=2)
        with ThreadPoolExecutor(6) as ex:
            all_ = list(ex.map(lambda k: full(k, 400, 240, 1)[0], range(25)))
        sheet(os.path.join(d, "all-25.png"), all_, 400, 240)
    else:
        out = sys.argv[1]
        os.makedirs(out, exist_ok=True)
        ks = [int(a) for a in sys.argv[2:]] or range(25)
        with ThreadPoolExecutor(6) as ex:
            got = list(ex.map(lambda k: full(k, 400, 260, 1), ks))
        for k, (p, t) in zip(ks, got):
            print(k, "ms a frame, mean and worst:", t)
        sheet(os.path.join(out, "sheet.png"), [p for p, _ in got], 400, 260, cols=min(5, len(got)))
