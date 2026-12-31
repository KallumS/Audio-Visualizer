"""Breaks the effect on purpose, in a copy, and checks a suite notices.

    python3 tools/bite.py
"""
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UI, LIS, VIS = "av_ui.jsfx-inc", "av_listen.jsfx-inc", "av_visuals.jsfx-inc"
BREAKS = [
    ("the sound is changed", "test_listen", "Audio Visualizer.jsfx", "ring_sample();", "ring_sample(); spl0 *= 0.999;"),
    ("the bands are an octave out", "test_listen", LIS, "BLO[i] = min(FN / 2 - 2, f * FN / rate);\n    BHI[i] = min(FN / 2 - 1, f * r * FN / rate);", "BLO[i] = min(FN / 2 - 2, 2 * f * FN / rate);\n    BHI[i] = min(FN / 2 - 1, 2 * f * r * FN / rate);"),
    ("old sound is taken for new", "test_listen", LIS, "lis_quiet = lis_still > 0.12;", "lis_quiet = 0;"),
    ("the whole canvas strobes", "test_visuals", UI, "  vis_draw(vis_now);", "  vis_draw(vis_now); frame_no % 8 < 4 ? ( hexa(C_TEXT, 1); gfx_rect(x, y, w, h); );"),
    ("a control is 24 points tall", "test_ui", UI, "function button(id, label, x, y, w, chosen, enabled, tip) local(h, over, held, fill, clicked)\n(\n  h = px(28);", "function button(id, label, x, y, w, chosen, enabled, tip) local(h, over, held, fill, clicked)\n(\n  h = px(24);"),
    ("Change Every writes the slider", "test_ui", UI, "change_from = n; vis_now = surprise();", "change_from = n; vis_now = surprise(); slider1 = vis_now; vis_slider = vis_now;"),
    ("a skipped frame goes blank", "test_ui", UI, "    gfx_clear = -1;", ""),
    ("a damaged text size is kept", "test_ui", UI, "ui_text != 1 && ui_text != 1.25 && ui_text != 1.5 && ui_text != 2 ? ui_text = 1;", ""),
]


def bite(b):
    what, suite, name, old, new = b
    with tempfile.TemporaryDirectory() as d:
        shutil.copytree(os.path.join(ROOT, "effects"), os.path.join(d, "effects"))
        p = os.path.join(d, "effects", name)
        s = open(p).read()
        if s.count(old) != 1:
            return what, "DEAD: the text to break is there %d times" % s.count(old)
        open(p, "w").write(s.replace(old, new))
        env = dict(os.environ, AV_EFFECT=os.path.join(d, "effects", "Audio Visualizer.jsfx"))
        r = subprocess.run([sys.executable, os.path.join(ROOT, "tests", suite + ".py")], env=env, capture_output=True, text=True, timeout=300)
        said = [l for l in r.stdout.split("\n") if l.startswith("FAIL")] or r.stderr.strip().split("\n")[-1:]
        return what, ("bit: " + said[0][:110]) if r.returncode else "MISSED"


with ThreadPoolExecutor(3) as ex:
    out = list(ex.map(bite, BREAKS))
for what, how in out:
    print(f"{what}: {how}")
sys.exit(any(not h.startswith("bit") for _, h in out))
