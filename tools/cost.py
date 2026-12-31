"""How long each visualizer takes to draw a frame, one at a time.

    python3 tools/cost.py [W H SCALE]
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tests"))
from host import Host, the_song  # noqa: E402

w, h, s = (int(a) for a in sys.argv[1:4]) if len(sys.argv) > 3 else (1040, 640, 2)
for k in range(25):
    g = Host(w, h, s, the_song())
    g("slider", 1, k); g.run(60); g("time"); g.run(60)
    print(k, "mean, worst ms:", g("time"))
    g.close()
