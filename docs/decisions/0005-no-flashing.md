# 0005. Nothing flashes the window

Status: accepted, 31 December 2026.

**Decision.** A beat moves or lights part of a picture, never all of it. Lightning strikes at most once every 0.36 seconds, 1.2 with Reduce Motion. No picture may flash a quarter of the window more than three times in a second.

**Why.** Flashing can cause seizures. Apple's guidelines and WCAG 2.3.1 both ask for this, and music visualizers are where it goes wrong.

**So** the oscilloscope's line glides to each new wave: drawn afresh each frame, a busy song made it flicker past the limit. `tests/test_visuals.py` measures every picture on a made-up song. That is not a medical test.
