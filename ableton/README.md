# Audio Visualizer for Ableton Live

A Max for Live audio effect: twenty-five pictures that move with the music on the track. The sound passes through untouched. The window is the same effect REAPER and Kalibre run, in Live's colours.

![Audio Visualizer's window showing Ridgelines, drawn by the device's own code on a stand-in for Max](window.png)

## Installing

Needs **Live 12.1 or later with Max for Live**.

1. Copy `Audio Visualizer.amxd`, `AudioVisualizer.js` and `AudioVisualizer.maxpat` into one folder, for example `Music/Ableton/User Library/Presets/Audio Effects/Max Audio Effect/`.
2. Drag `Audio Visualizer.amxd` onto a track, or onto the Main track for the whole song.
3. Click **Show Window** on the device.
4. Optional: open it in the Max editor, click **Freeze Device** and save. The device then carries its script inside it.

The main [README](../README.md) says what each visualizer and control does. Your choices are saved with the Live set.

## How it is built

`python3 ableton/kit/build.py ableton/device.json` writes the three files. The sound's side is translated to gen~ by `kit/jsfx2gen.js`: it copies the last third of a second into a buffer~. `actions.js` copies what is new from there into the window's memory every few milliseconds, and the window works out the rest, as it does in REAPER.

`node --test ableton/tests/test_device.js` plays a tone through the device's own gen~ code and checks that the window hears it sample for sample, that the sound is untouched, and that all twenty-five draw. `node ableton/window.js` redraws the picture above (it needs Playwright's Chromium).

## Limits

- **It has not been opened in Live yet.** It is tested in Node against a stand-in for Max. If the `.amxd` will not open, open `AudioVisualizer.maxpat` in Max and save it as a device.
- **gen~ has not compiled this code yet**: only Max can say it accepts it.
- The window draws up to thirty times a second here.
- The controls are not Live parameters, so they can't be automated or mapped.
- Themes and Fades are not in its View menu: its colours are Live's.
