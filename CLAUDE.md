# Audio Visualizer

A JSFX that draws twenty-five visualizers from the track's sound, for REAPER,
for Kalibre (built in, KallumS/Kalibre) and, on the `ableton` branch, for
Live. **The user is a musician, not a programmer: explain in those terms.**

The family's house style (KallumS/Good-Idea, KallumS/Waveshape-Drawer): the
colours, Apple's HIG as they read it, decision records, session logs.

## Shape of it

| | |
| --- | --- |
| `effects/Audio Visualizer.jsfx` | Sliders, sections, `@serialize`. |
| `effects/av_listen.jsfx-inc` | The memory map; the ring (`@sample`), PUB (`@block`); the spectrum, notes, hits, auto level, beat, history. No `gfx_`. |
| `effects/av_look.jsfx-inc` | The scheme, the family's `kt_` themes and fades, the four color ramps (`lut_build`, `pc`), strokes. |
| `effects/av_visuals.jsfx-inc` | The twenty-five, one function each, and their names and hints. |
| `effects/av_ui.jsfx-inc` | The window: widgets, menus, keys, panel, top bar, `vis_pick`, `ui_frame`, `ui_run`. |
| `tools/host.cpp`, `tools/build_host.sh` | The effect without REAPER (ysfx, at Kalibre's commit). |
| `tests/` | `test_listen.py`, `test_visuals.py`, `test_ui.py`; `host.py` drives the host and makes the song. |
| `tools/test.sh` | The case check and every suite, about half a minute. |
| `tools/bite.py` | Breaks the effect on purpose and checks a suite notices. |
| `tools/shot.py`, `tools/cost.py` | Pictures (`--readme` writes the README's); milliseconds a frame. |

## Rules

- **The window may only read RING and PUB** from the sound's side: in Live
  those are all that crosses (0002). No sharing of variables with `@sample`.
- **Only what all three hosts draw** (0003): `gfx_rect`, `gfx_line`,
  `gfx_circle`, `gfx_triangle`, `gfx_drawstr`. No images, modes or gradients.
  Only string functions Live's runtime has: `strcpy_substr`, not `strcpy_from`.
- **Nothing flashes a quarter of the window** more than three times a second
  (0005); the test measures it.
- **The sound is never changed**, not by a bit, and there is no delay.
- Every colour through `hexset`, `hexa` or `pc`. Every size through `px()`.
  Every control through `button` or `ui_slider`: they list themselves in `CTL`.
- A visualizer's number is slider 1's value in saved songs: **add at the end,
  never reorder.** New sliders go after Fades.
- The `kt_` block is the same in the whole family: change it everywhere or
  nowhere. `kt_host` = 1 means the host does themes itself.
- `every_frame` = 1 means the host draws the window anew each time (Live), so
  `ui_run` may not leave a frame out.
- When `effects/` changes, copy it to the `ableton` branch, rebuild there, and
  update Kalibre's copy (`tools/update_engines.py`).

## EEL2 traps

Names ignore case (`tools/case_check.py`). A function is defined before it is
called. `*` binds looser than `/`. No exponents in numbers. Parenthesise an
assignment inside `?:`. No recursion. ysfx sends the arrow keys' letters the
other way round, and says a modifier is down only while a mouse button is: so
in Kalibre, Shift+Tab and Cmd+= do not reach the effect.

## Releasing

As the family: tests pass, raise `version:`, a decision record where a choice
was made, the README and a session log; commit; then `index.xml` for ReaPack
with every file pinned to that commit (Waveshape Drawer's is the pattern);
Kalibre's `Engines/engines.json` and `VENDORED.md` get the same commit.
A new version is a new `<version>` block; never edit an old one.

## The Live device (this branch)

`ableton/`: `device.json`, `actions.js` (the ring, from gen~'s buffer~ to the
window), `look.js` (Live's colours), and the family's kit in `ableton/kit/`,
which is shared by every repo: never changed here. After any change to
`effects/`, build and test (`ableton/README.md`). The built files are kept.
