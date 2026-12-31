// The picture in the README: `node ableton/window.js` redraws ableton/window.png.
// The Ridgelines, a chord playing: gen~'s code fills the buffer~ the window reads.
const fs = require('fs'), path = require('path');
const genexpr = require('./kit/test/genexpr.js');
const SR = 48000, mem = new Float64Array(65536);
let code = null;
(function walk(p) { (p.boxes || []).forEach((b) => { if (b.box.maxclass === 'codebox') code = b.box.code; if (b.box.patcher) walk(b.box.patcher); }); })(
  JSON.parse(fs.readFileSync(path.join(__dirname, 'AudioVisualizer.maxpat'), 'utf8')).patcher);
const beat = (t) => Math.exp(-(t % 0.5) * 9);
const sound = (t) => 0.5 * Math.sin(2 * Math.PI * 55 * t) * beat(t)
  + [220, 277.2, 329.6, 440, 880, 1320].reduce((a, f, k) => a + 0.06 * Math.sin(2 * Math.PI * f * t) * (0.6 + 0.4 * Math.sin(t * (2 + k))), 0)
  + 0.08 * (Math.sin(t * 91234.5) * Math.cos(t * 51234.1)) * beat(t + 0.25);
require('./kit/test/picture.js')(__dirname, { bundle: 'AudioVisualizer.js', w: 1040, h: 640, buffers: { 'mem-1': mem },
  go(d) {
    d.send('memname', 'mem-1'); d.ctx.fx.setSliderByIndex(1, 4);
    const g = genexpr.load(code, { sampleRate: SR, buffers: { M: mem } });
    for (let t = 0, n = 0; t < 1500; t++) { for (let i = 0; i < 192; i++, n++) { const v = sound(n / SR); g.step(v, v); } d.run(4); if (t % 8 === 0) d.paint(); }
  } });
