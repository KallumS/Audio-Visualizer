/* Audio Visualizer in Live: the window hears the track.
 *
 * gen~ runs the effect's @block and @sample: the sound passes untouched, and
 * the last third of a second of it goes into the effect's memory, which here
 * is a buffer~ (Buffer M). The window's copy of the effect never hears the
 * audio, so on every tick what is new in the buffer~ is copied into its
 * memory, at the same places. The listening (av_listen.jsfx-inc) reads
 * nothing else, so it runs here as it does in REAPER.
 *
 * AV_RN, AV_PUB: RN and PUB in av_listen.jsfx-inc (the tests hold them to it). */
var AV_RN = 16384, AV_PUB = 32768;
var AV = { mem: null, at: -1 };

function memname(name) { try { AV.mem = new Buffer(String(name)); } catch (e) { AV.mem = null; } AV.at = -1; }

function avCopy(from, n) {
  for (var at = 0; at < n; at += 4096) {
    var m = Math.min(4096, n - at), part = AV.mem.peek(1, from + at, m);
    if (m === 1 && !(part instanceof Array)) part = [part];     // Max gives one sample as a number
    for (var i = 0; i < m; i++) fx.wr(from + at + i, part[i]);
  }
}
var ACTIONS = {
  tick: function () {
    if (!AV.mem) return;
    var pub = AV.mem.peek(1, AV_PUB, 6), to = Math.floor(pub[0]);
    if (!(pub[4] > 0) || !(to >= 0 && to < AV_RN)) return;      // gen~ has not run yet
    var from = AV.at < 0 ? (to + 1) % AV_RN : AV.at;            // the first time, all of it
    if (from !== to) {
      var parts = from < to ? [[from, to - from]] : [[from, AV_RN - from], [0, to]];
      parts.forEach(function (p) { if (p[1] > 0) { avCopy(p[0], p[1]); avCopy(p[0] + AV_RN, p[1]); } });
      AV.at = to;
    }
    for (var i = 0; i < 6; i++) fx.wr(AV_PUB + i, pub[i]);
  }
};
