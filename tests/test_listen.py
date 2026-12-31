"""The listening, and that the sound is left alone.

    python3 tests/test_listen.py
"""
import math
import os
import tempfile

import check as C
from host import Host, SR, the_song, write_sound

TMP = tempfile.mkdtemp()


def tone(name, f, amp=0.5, seconds=3, right=1.0):
    n = int(SR * seconds)
    a = [amp * math.sin(2 * math.pi * f * i / SR) for i in range(n)]
    return write_sound(os.path.join(TMP, name), a, [v * right for v in a])


def clicks(name, every, f, seconds=6):
    """A short thump of pitch f every `every` seconds."""
    n = int(SR * seconds)
    a = [0.0] * n
    step = int(every * SR)
    for at in range(0, n, step):
        for i in range(min(9000, n - at)):
            a[at + i] = 0.7 * math.sin(2 * math.pi * f * i / SR) * math.exp(-i / SR * 25)
    return write_sound(os.path.join(TMP, name), a, a)


def small(audio, **sliders):
    g = Host(200, 130, 1, audio)
    for k, v in sliders.items():
        g("slider", int(k[1:]), v)
    g("poke", "full_picture", 1)
    return g


# the sound comes out as it went in, whatever is shown
for k in (0, 8, 24):
    g = small(the_song(), s1=k, s2=24)
    g.run(60)
    C.eq(float(g("diff")), 0.0, f"visualizer {k}: the sound is untouched")
    g.close()

# a tone lands in the right band, and is the right note
for f, note in ((110.0, 9), (261.6256, 0), (739.99, 6), (5000.0, None)):
    g = small(tone(f"t{int(f)}", f))
    g.run(60)
    band = g.mem(g.var("BAND"), 64)
    want = 64 * math.log(f / 30) / math.log(16000 / 30)
    C.near(band.index(max(band)) + 0.5, want, 1.3, f"{f} Hz is loudest in its own band")
    C.ok(max(band) > 0.5, f"{f} Hz shows clearly ({max(band):.2f})")
    if note is not None:
        chroma = g.mem(g.var("CHROMA"), 12)
        C.eq(chroma.index(max(chroma)), note, f"{f} Hz is the right note")
        C.ok(sorted(chroma)[-2] < 0.2, f"{f} Hz is only one note")
    g.close()

# hits: as many as there are, in the right row
for name, f, row in (("low", 60, 0), ("high", 8000, 2)):
    g = small(clicks(name, 0.5, f))
    g.run(300)     # five seconds: ten hits
    heard = g.mem(g.var("HIT") + 8 * row + 5, 1)[0]
    C.near(heard, 10, 1, f"ten {name} hits are heard as ten")
    g.close()
g = small(tone("held", 220, seconds=6))
g.run(60)
was = [g.mem(g.var("HIT") + 8 * r + 5, 1)[0] for r in range(3)]
g.run(240)
C.eq([g.mem(g.var("HIT") + 8 * r + 5, 1)[0] for r in range(3)], was, "a held note is no hit")
g.close()

# Auto Level: quiet and loud come out alike; without it they don't
lev = {}
for auto in (0, 1):
    for amp in (0.02, 0.6):
        g = small(tone(f"a{amp}", 300, amp, 6), s7=auto)
        g.run(330)
        lev[auto, amp] = g.var("av_lev")
        g.close()
C.near(lev[1, 0.02], lev[1, 0.6], 0.08, "Auto Level: quiet and loud move the picture alike")
C.ok(lev[0, 0.6] > lev[0, 0.02] * 5, "without Auto Level loud is larger")
g = small(tone("sens", 300, 0.05), s7=0)
g.run(60); a = g.var("av_lev"); g("slider", 2, 12); g.run(60)
C.near(g.var("av_lev") / a, 10 ** (12 / 20), 0.4, "Sensitivity +12 dB is four times as large")
g.close()

# left and right are kept apart
g = small(tone("left", 300, 0.5, 3, 0.0))
g.run(30)
C.ok(g.var("lev_l") > 0.1 and g.var("lev_r") < 1e-9, "a sound on the left stays on the left")
g.close()

# the host stops running the effect: the picture comes to rest
g = small(the_song())
g.run(120)
C.ok(g.var("av_lev") > 0.1, "the song moves it")
g("stop"); g.run(240)
C.ok(g.var("av_lev") < 0.01, "stopped, it settles")
C.ok(max(g.mem(g.var("BAND"), 64)) < 0.01, "stopped, the bands fall")
g.close()

# the beat follows the host's
g = small(the_song())
g("play", 1, 90); g.run(400)
C.near(g.var("beat_now"), 400 * 800 / SR * 1.5, 0.15, "the beat is the song's")
g.close()

C.done()
