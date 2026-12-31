# 0003. Only shapes every host draws

Status: accepted, 31 December 2026.

**Decision.** Rectangles, lines, circles, filled four-sided shapes and words. No images, no blending modes, no gradients, and our own FFT.

**Why.** Live's window has none of those, and its runtime has no `fft`.

**So** glows are a few faint circles, and trails are drawn from kept positions, not by fading the last frame.
