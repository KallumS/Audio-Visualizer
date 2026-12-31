# 0002. The window does the listening

Status: accepted, 31 December 2026.

**Decision.** The sound's side writes the last 16,384 samples into a ring and says where it has got to. The window works out everything else from those.

**Why.** The sound costs next to nothing, and nothing is worked out while the window is closed. In Live the sound runs in gen~ and the window in JavaScript, with only a buffer~ between them: a ring is what a buffer~ can carry.

**So** a visualizer can't count on hearing anything while the window is closed.
