# 0001. One effect for three hosts

Status: accepted, 31 December 2026.

The request was a Kalibre device, then a REAPER port, then a Live port. Kalibre already runs the family's JSFX unchanged as built-in devices, and the family's Live kit translates them.

**Decision.** Write one JSFX. REAPER runs it, Kalibre carries a copy, and the `ableton` branch translates it.

**Instead of** a native Kalibre device (C++) ported twice. That could draw with the graphics card, but would be three sets of twenty-five pictures to keep alike.

**So** the pictures use only what a JSFX can draw, on the processor. At 1040 by 640 on a Retina screen a frame takes 5 to 20 ms, measured on an M1 busy with other work.
