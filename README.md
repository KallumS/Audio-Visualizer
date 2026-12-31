# Audio Visualizer

Twenty-five pictures that move with the music on a track, for REAPER, Kalibre
and Ableton Live. Each is drawn by code as the song plays: there are no
videos or images in it. The sound passes through untouched and without delay.

![Audio Visualizer: the kinds and visualizers on the left, the controls along the top, the mountains moving with a song](docs/images/audio-visualizer.png)

## The twenty-five

![All twenty-five, at the same moment of one song](docs/images/all-25.png)

| | | |
| --- | --- | --- |
| Waves | **Oscilloscope** | The sound’s wave itself, held still. |
|  | **Twin Waves** | The last few seconds’ loudness, left above and right below. |
|  | **Stereo Scope** | Left against right: a tall shape is mono, a wide one is stereo. |
|  | **Wave Ring** | The wave bent into rings around a bass drum’s pulse. |
|  | **Ridgelines** | The last few seconds of the spectrum as a stack of ridges, low notes in the middle. |
| Spectrum | **Bars** | Low notes on the left, high on the right, with peaks that fall slowly. |
|  | **Radial Bars** | The spectrum around a circle, low notes at the top. |
|  | **Waterfall** | The spectrum over time: low notes at the bottom, the newest on the right. |
|  | **Mountains** | The spectrum as a landscape rolling away, low notes in the middle. |
|  | **Note Wheel** | How strongly each of the twelve notes sounds, whatever its octave. |
| Motion | **Fireworks** | A rocket goes up on each strong beat. |
|  | **Fountain** | Louder music throws the drops higher. |
|  | **Starfield** | Flying through stars, faster when the music is loud. |
|  | **Rain** | High sounds make it rain; bass makes the big ripples. |
|  | **Constellation** | Each star listens to its own pitch, and joins its neighbors. |
| Shapes | **Tunnel** | Flying down a tunnel shaped by the spectrum as it was. |
|  | **Kaleidoscope** | Ten triangles, each on its own pitch, mirrored sixteen times. |
|  | **Crystal** | A turning crystal, each corner pushed out by its own pitch. |
|  | **Spirograph** | Three turning gears sized by low, middle and high; strong beats change them. |
|  | **Flower** | Petals for every pitch, low ones outside and high ones inside. |
| Scenes | **City** | Buildings as tall as each pitch is loud; more windows light as it gets louder. |
|  | **Night Drive** | A road that passes a line on every beat, between hills made of the spectrum. |
|  | **Ocean** | Bass moves the near waves, high sounds the far ones. |
|  | **Lightning** | A bolt on strong beats, from clouds that swell with the spectrum. |
|  | **Aurora** | Curtains of light, each following its own part of the spectrum. |

## Using it

Put it anywhere on a track, or on the master to see the whole song. Choose a
kind on the left, then one of its five.

| | |
| --- | --- |
| **Previous**, **Next** | The one before or after. The Left and Right arrow keys do the same. |
| **Surprise Me** | Any other one. |
| **Full Picture** | Fills the window. Press F, or double-click the picture, to go in and out; Esc comes back too. |
| **Auto Level** | On at first: quiet and loud music move the picture equally. |
| **Sensitivity** | How strongly the picture answers, −24 to +24 dB. It never changes the sound. |
| **Smoothness** | Low follows every detail; high glides. |
| **Motion** | How fast the picture moves by itself. |
| **Color** | **Theme** (greys, with the bright one for what is loudest), **Sunset**, **Ocean** or **Rainbow**. |
| **Change Every** | Shows another visualizer every 4, 8, 16 or 32 bars while the song plays. |

**View** also has **Reduce Motion** (calmer, slower pictures), **Text Size**
up to 200%, and twenty themes.

Visualizer, Sensitivity, Smoothness, Motion, Color, Change Every and Auto
Level are sliders in REAPER and Kalibre, so a song can change the picture
with automation. Change Every never writes over that automation.

None of them flashes the whole window.

## Installing

**REAPER 7**, with ReaPack: **Extensions > ReaPack > Import repositories…**,
paste

    https://raw.githubusercontent.com/KallumS/Audio-Visualizer/main/index.xml

then **Extensions > ReaPack > Browse packages**, find **Audio Visualizer** and
install it. Add **JS: Audio Visualizer** to a track's FX.

By hand: copy the five files in `effects/` into one folder in REAPER's
`Effects` folder (Options > Show REAPER resource path), then add **JS: Audio
Visualizer** to a track's FX.

**Kalibre**: it is built in, from version 1.1.19: Add > Kalibre > Audio
Effects > Audio Visualizer.

**Ableton Live**: the Max for Live device is on this repository's `ableton`
branch, with its own README.

## How it is made

A JSFX (REAPER's own effect language, EEL2). The sound's side only keeps the
last third of a second; the window works out the spectrum, the notes, the
beats and the loudness from that, thirty times a second, and draws with plain
lines, circles, triangles and rectangles. So one effect runs in all three
hosts. `CLAUDE.md` explains the code; `docs/decisions/` why it is the way it is.

`tools/test.sh` runs the real effect outside REAPER, on REAPER's own engine
and drawing (ysfx): Python 3, cmake and a C++ compiler.

## Status

Version 1.0. It has passed its checks outside REAPER and in Kalibre's tests.
It has not yet been opened in REAPER or in Live.

## Licence

GPL 3.0, as the rest of the family.
