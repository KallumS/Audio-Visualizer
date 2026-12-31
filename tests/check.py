"""The few lines every suite shares: counting checks and failures, and
saying how it went. Imported by each test, so each still runs on its own:

    python3 tests/test_listen.py

AUDIO_VISUALIZER_SAY=1 prints passing checks too, with their numbers.
"""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

SAY = os.environ.get("AUDIO_VISUALIZER_SAY")
failures = 0
checks = 0


def ok(cond, what):
    global failures, checks
    checks += 1
    if not cond:
        failures += 1
        print("FAIL  " + what)
    elif SAY:
        print("ok    " + what)
    return bool(cond)


def eq(got, want, what):
    global failures, checks
    checks += 1
    if got != want:
        failures += 1
        print(f"FAIL  {what}\n        got  {got!r}\n        want {want!r}")
        return False
    if SAY:
        print(f"ok    {what}: {got!r}")
    return True


def near(got, want, tol, what):
    global failures, checks
    checks += 1
    if not abs(got - want) <= tol:  # so a NaN fails
        failures += 1
        print(f"FAIL  {what}\n        got  {got!r}\n        want {want!r} (within {tol})")
        return False
    if SAY:
        print(f"ok    {what}: {got!r}")
    return True


def done():
    if failures:
        print(f"{failures} of {checks} checks failed")
        sys.exit(1)
    print(f"{checks} checks passed")


