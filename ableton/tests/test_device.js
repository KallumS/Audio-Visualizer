/* The Max for Live device, run in Node on a pretend Max and a pretend Live.
 *   python3 ableton/kit/build.py ableton/device.json && node --test ableton/tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const suite = require('../kit/test/audio_suite.js');
const { load } = require('../kit/test/max.js');
const genexpr = require('../kit/test/genexpr.js');
require('../kit/test/palette_suite.js')();

const FX = path.join(__dirname, '..', '..', 'effects');
const BUNDLE = path.join(__dirname, '..', 'AudioVisualizer.js');
const readImport = (n) => fs.readFileSync(path.join(FX, n), 'utf8');
const { code } = suite({ bundle: BUNDLE, maxpat: path.join(__dirname, '..', 'AudioVisualizer.maxpat'),
                         jsfx: path.join(FX, 'Audio Visualizer.jsfx'), readImport, name: 'Audio Visualizer', window: [1040, 640] });
const SR = 48000;

// The device with its gen~ code playing `sound` into the buffer~ it shares with the window.
function rig(sound) {
  const mem = new Float64Array(65536);
  const d = load(BUNDLE, { width: 1040, height: 640, buffers: { 'mem-1': mem } });
  d.send('bang'); d.send('mqname', 'mq-1'); d.send('memname', 'mem-1');
  const g = genexpr.load(code, { sampleRate: SR, buffers: { M: mem } });
  let n = 0, same = true;
  return { d, fx: d.ctx.fx,
    // ms of sound, a tick each 4 ms, a picture each 32
    play(ms) {
      for (let t = 0; t < ms; t += 4) {
        for (let i = 0; i < SR * 0.004; i++, n++) { const [l, r] = sound(n), y = g.step(l, r); if (y[0] !== l || y[1] !== r) same = false; }
        d.run(4);
        if (t % 32 === 0) d.paint();
      }
      return same;
    } };
}
const tone = (f) => (n) => { const v = 0.4 * Math.sin(2 * Math.PI * f * n / SR); return [v, v * 0.5]; };

test('the window hears the track, sample for sample, and the sound is untouched', () => {
  const s = tone(440), r = rig(s);
  assert.ok(r.play(900), 'what comes out is what went in');
  // gen~ says where the ring is at each block's start: 32 samples ago
  const heard = SR * 0.9 - 32, to = r.fx.rd(32768);
  assert.strictEqual(to, heard % 16384, 'the ring has got to where the sound has');
  for (let k = 1; k < 16000; k += 37) {
    const at = (to - k + 16384) % 16384, x = s(heard - k);
    assert.ok(Math.abs(r.fx.rd(at) - x[0]) < 1e-6 && Math.abs(r.fx.rd(at + 16384) - x[1]) < 1e-6, 'sample ' + k + ' back');
  }
  assert.strictEqual(r.fx.getVar('RN'), r.d.ctx.AV_RN);
  assert.strictEqual(r.fx.getVar('PUB'), r.d.ctx.AV_PUB);
  assert.ok(r.fx.getVar('av_lev') > 0.2, 'and it shows: ' + r.fx.getVar('av_lev'));
  const band = r.fx.getVar('BAND'), v = Array.from({ length: 64 }, (_, i) => r.fx.rd(band + i));
  const want = 64 * Math.log(440 / 30) / Math.log(16000 / 30);
  assert.ok(Math.abs(v.indexOf(Math.max(...v)) + 0.5 - want) < 1.5, '440 Hz in its own band');
  assert.strictEqual(r.fx.getVar('CHROMA') > 0, true);
});

test('when gen~ stops, the picture settles', () => {
  const r = rig(tone(200));
  r.play(500);
  for (let t = 0; t < 4000; t += 32) { r.d.run(32); r.d.paint(); }
  assert.ok(r.fx.getVar('av_lev') < 0.02, String(r.fx.getVar('av_lev')));
});

test('all twenty-five draw, and nothing they draw is missing here', () => {
  const said = [], log = console.log, err = console.error, warn = console.warn;
  console.log = console.error = console.warn = (...a) => said.push(a.join(' '));
  try {
    const r = rig(tone(110));
    r.play(300);
    r.d.ctx.onidle(600, 57); r.play(1000);       // a tooltip, which wraps its words
    for (let k = 0; k < 25; k++) {
      r.fx.setSliderByIndex(1, k);
      r.play(160);
      const ops = r.d.paint();
      assert.ok(ops.length > 30, 'visualizer ' + k + ' drew ' + ops.length);
      assert.strictEqual(r.fx.getVar('vis_now'), k);
    }
    const st = r.d.out.filter((a) => a[0] === 2).map((a) => a.join(' '));
    assert.ok(!st.some((s) => /stopped/.test(s)), st.join('; '));
  } finally { console.log = log; console.error = err; console.warn = warn; }
  assert.deepStrictEqual(said.filter((s) => /JSFX: no/.test(s)), []);
});

test("its colours are Live's: no Theme or Fades in the View menu; no frame is left out", () => {
  const r = rig(tone(110));
  r.play(100);
  r.fx.setVar('frame_cost', 1);
  const n = r.fx.getVar('frame_no');
  for (let i = 0; i < 6; i++) r.d.paint();
  assert.strictEqual(r.fx.getVar('frame_no') - n, 6);
  assert.strictEqual(r.fx.getVar('C_ACCENT'), 0xD7A93C);
  const v = r.d.paint().find((o) => o.text === 'View');
  r.d.ctx.onclick(v.x + 4, v.y - 3, 1, 0, 0, 0, 0, 0); r.d.paint();
  const labels = r.d.ctx.D.menu.items.map((i) => i.label).join('|');
  assert.ok(/Full Picture/.test(labels), labels);
  assert.ok(!/Theme\b.*Midnight|Fades/.test(labels), labels);
});
