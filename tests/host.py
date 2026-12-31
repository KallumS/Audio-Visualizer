"""The effect, run and drawn by tools/host.cpp (build it with
tools/build_host.sh): REAPER's own EEL2 and drawing, without REAPER. Only
Python's own library, so the tests run anywhere."""
import array
import math
import os
import random
import struct
import subprocess
import tempfile
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
HOST = os.path.join(ROOT, "tools", "build", "host")
EFFECT = os.environ.get("AV_EFFECT") or os.path.join(ROOT, "effects", "Audio Visualizer.jsfx")
SR = 48000


class Host:
    def __init__(self, w=1040, h=640, scale=1, audio=None):
        self.p = subprocess.Popen([HOST, EFFECT], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        assert self.p.stdout.readline().strip() == "ready", "the effect did not compile"
        self.w, self.h, self.scale = w, h, scale
        self("size", w, h, scale)
        if audio:
            self("audio", audio)

    def __call__(self, *words):
        self.p.stdin.write(" ".join(str(x) for x in words) + "\n")
        self.p.stdin.flush()
        out = self.p.stdout.readline()
        if out == "":
            raise RuntimeError("the effect stopped at: " + " ".join(map(str, words)))
        return out.rstrip("\n")

    def size(self, w, h, scale=1):
        self.w, self.h, self.scale = w, h, scale
        self("size", w, h, scale)

    def var(self, name):
        return float(self("var", name))

    def mem(self, at, n):
        return [float(x) for x in self("mem", int(at), n).split()]

    def run(self, n=1, block=800):
        self("run", n, block)

    def controls(self):
        """This frame's controls, in points: id -> (x, y, w, h, kind)."""
        n = int(self.var("ctl_n"))
        d = self.mem(self.var("CTL"), 6 * n) if n else []
        s = self.scale
        return {int(d[6 * i]): tuple(v / s for v in d[6 * i + 1:6 * i + 5]) + (int(d[6 * i + 5]),) for i in range(n)}

    def click(self, x, y, mods=0):
        self("mouse", x, y, 0); self.run()
        self("mouse", x, y, 1, 0, mods); self.run()
        self("mouse", x, y, 0); self.run()

    def press(self, cid):
        x, y, w, h, _ = self.controls()[cid]
        self.click(round(x + w / 2), round(y + h / 2))

    def pixels(self):
        with tempfile.NamedTemporaryFile(suffix=".bgra") as f:
            self("shot", f.name)
            return open(f.name, "rb").read()

    def png(self, path):
        write_png(path, self.pixels(), int(self.w * self.scale), int(self.h * self.scale))

    def close(self):
        self.p.stdin.close()
        self.p.wait()


def write_png(path, bgra, w, h):
    rgb = bytearray(w * h * 3)
    rgb[0::3], rgb[1::3], rgb[2::3] = bgra[2::4], bgra[1::4], bgra[0::4]
    rows = b"".join(b"\0" + rgb[y * w * 3:(y + 1) * w * 3] for y in range(h))

    def part(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) +
                part(b"IDAT", zlib.compress(rows, 6)) + part(b"IEND", b""))


def write_sound(path, left, right):
    a = array.array("f", [0.0]) * (2 * len(left))
    a[0::2] = array.array("f", left)
    a[1::2] = array.array("f", right)
    with open(path, "wb") as f:
        a.tofile(f)
    return path


def song(path, seconds=16, bpm=120):
    """A made-up song: kick, snare, hats, a bass line, four chords and a tune
    on the right. Kept beside the host once made."""
    if os.path.exists(path):
        return path
    rnd = random.Random(7)
    n = int(seconds * SR)
    left, right = [0.0] * n, [0.0] * n
    beat = SR * 60 // bpm

    def add(at, length, f, l=1.0, r=1.0):
        for i in range(min(length, n - at)):
            v = f(i / SR)
            left[at + i] += v * l
            right[at + i] += v * r
    chords = [(220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (261.63, 329.63, 392.0), (196.0, 246.94, 293.66)]
    bass = [55.0, 43.65, 65.41, 49.0]
    tune = [659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 880.0, 783.99]
    tau = 2 * math.pi
    for b in range(n // beat):
        at, bar = b * beat, (b // 4) % 4
        if b % 4 in (0, 2):
            add(at, 14000, lambda t: 0.8 * math.sin(tau * (48 * t + 6 * (1 - math.exp(-t * 28)))) * math.exp(-t * 11))
        else:
            add(at, 7000, lambda t: (0.24 * (rnd.random() * 2 - 1) + 0.2 * math.sin(tau * 190 * t)) * math.exp(-t * 21))
        for h in (0, beat // 2):
            add(at + h, 2200, lambda t: 0.10 * (rnd.random() * 2 - 1) * math.exp(-t * 80), 0.7, 1.0)
        f0 = bass[bar]
        add(at, beat, lambda t: 0.2 * sum(math.sin(tau * f0 * k * t) / k for k in (1, 2, 3)) * math.exp(-t * 2))
        for k, f in enumerate(chords[bar]):
            add(at, beat, lambda t: 0.055 * (math.sin(tau * f * t) + 0.4 * math.sin(tau * 2 * f * t) + 0.2 * math.sin(tau * 3 * f * t)), 1.0 - 0.35 * k, 0.4 + 0.3 * k)
        f1 = tune[b % 8]
        add(at + beat // 2, beat // 2, lambda t: 0.09 * sum(math.sin(tau * f1 * k * t) / k for k in (1, 2, 3, 4, 5)) * math.exp(-t * 5), 0.3, 1.0)
    return write_sound(path, left, right)


def the_song():
    return song(os.path.join(ROOT, "tools", "build", "song.f32"))
