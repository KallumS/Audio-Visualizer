/* Audio Visualizer - built by ableton/kit/build.py from ableton/device.json. Do not edit; edit the sources and rebuild. */
var DEVICE = {"audio": true, "main": "Audio Visualizer.jsfx", "title": "Audio Visualizer"};
DEVICE.files = {"Audio Visualizer.jsfx": "desc:Audio Visualizer\n//author: kallums\n//version: 1.0\n//tags: analysis visualization spectrum oscilloscope\n//about:\n//  # Audio Visualizer\n//  Twenty-five pictures drawn by code that move with the music on the\n//  track: waves, spectra, fireworks, a tunnel, a kaleidoscope, a city at\n//  night and more. The sound passes through untouched and without delay.\n//  Choose a picture on the left, or let it change every few bars. The\n//  Visualizer, Sensitivity, Smoothness, Motion and Color controls are\n//  sliders, so a song can change them with automation.\n\nslider1:0<0,24,1{Oscilloscope,Twin Waves,Stereo Scope,Wave Ring,Ridgelines,Bars,Radial Bars,Waterfall,Mountains,Note Wheel,Fireworks,Fountain,Starfield,Rain,Constellation,Tunnel,Kaleidoscope,Crystal,Spirograph,Flower,City,Night Drive,Ocean,Lightning,Aurora}>Visualizer\nslider2:0<-24,24,0.1>Sensitivity (dB)\nslider3:50<0,100,1>Smoothness (%)\nslider4:100<25,200,1>Motion (%)\nslider5:0<0,3,1{Theme,Sunset,Ocean,Rainbow}>Color\nslider6:0<0,4,1{Off,4 Bars,8 Bars,16 Bars,32 Bars}>Change Every\nslider7:1<0,1,1{Off,On}>Auto Level\nslider8:0<0,19,1{Midnight Yellow,Violet Lime,Crimson Night,Obsidian,Silver Lagoon,Cobalt Flare,Emerald Glow,Ember Gold,Frostbite,Copper Tide,Plum Gold,Pebble Lemon,Graphite Tangerine,Gunmetal Blue,Slate Mint,Ink Azure,Chalk Apricot,Concrete Green,Steel Turquoise,Linen Meadow}>-Theme\nslider9:0<0,1,1{On,Off}>-Fades\n\nin_pin:left input\nin_pin:right input\nout_pin:left output\nout_pin:right output\n\noptions:maxmem=262144\noptions:gfx_hz=60\n\nimport av_listen.jsfx-inc\nimport av_look.jsfx-inc\nimport av_visuals.jsfx-inc\nimport av_ui.jsfx-inc\n\n@init\n// The window does the listening (av_listen.jsfx-inc): the sound's side only\n// keeps the last third of a second, so it costs next to nothing, and nothing\n// at all is worked out while the window is closed.\next_noinit = 1;\n!gfx_ext_retina ? gfx_ext_retina = 1;\n!inited ? (\n  inited = 1;\n  ui_setup();\n);\n\n@block\nring_block();\n\n@sample\nring_sample();\n\n@gfx 1040 640\nui_run();\n\n@serialize\n// REAPER keeps the sliders itself; these are the window's own choices.\nser_version = 1;\nfile_var(0, ser_version);\nfile_var(0, ui_text);\nfile_var(0, group_now);\nfile_var(0, full_picture);\nfile_var(0, calm);\nfile_avail(0) >= 0 ? ui_loaded();\n", "av_listen.jsfx-inc": "// Audio Visualizer - the listening.\n//\n// @sample copies what goes by into a ring (RING) and leaves the sound alone;\n// @block writes down where the ring has got to and where the song is (PUB).\n// All the rest runs in the window, from those two: the newest samples, the\n// spectrum in 64 bands, the twelve notes, how loud it is, and the hits (low,\n// middle and high). In Live the ring is a buffer~ the window reads, so the\n// same code works there: nothing here may count on sharing variables with\n// @sample, only on RING and PUB.\n//\n// No gfx_ here.\n\n@init\n\n// ---------------------------------------------------------------- memory --\nRING = 0;             // left, then right, RN each\nRN = 16384;\nPUB = 32768;          // 0 the ring's place, 1 tempo, 2 beat, 3 playing, 4 sample rate, 5 quarter notes a bar\nFFTB = 65536;         // FN complex values, inside one 65536 block\nFN = 4096;\nWL = 73728;           // the newest FN samples, oldest first: left, right, both\nWR = 77824;\nWM = 81920;\nHANN = 86016;\nTWID = 90112;         // cos, sin\nREVB = 94208;         // each place's bit-reversed one\nBAND = 98304;         // 64 bands, 0 to 1\nNB = 64;\nPEAK = 98368;         // their peaks, falling\nBLO = 98432;          // each band's edges, in fft places\nBHI = 98496;\nCHROMA = 98560;       // twelve notes, 0 to 1, C first\nCHRNEW = 98576;\nBNEW = 107008;        // the bands as last read, before smoothing\nHIT = 98592;          // three rows (low, middle, high) of eight: energy, average, quick, since, armed, heard, shown, strength\nLUT = 98688;          // 256 colours (av_look)\nHIST = 100352;        // the last HN rows of the bands, HW apart: 64 bands, then left, right, loudness\nHN = 96;\nHW = 68;\nPART = 107520;        // particles, PN of PW\nPN = 700;\nPW = 10;\nSTATE = 115200;       // a visualizer's own, 16384\nUIMEM = 131072;       // the window's (av_ui)\n\n// ------------------------------------------------------- the sound's side --\nfunction ring_sample()\n(\n  RING[ring_at] = spl0;\n  RING[ring_at + RN] = spl1;\n  ring_at += 1;\n  ring_at >= RN ? ring_at = 0;\n);\n\nfunction ring_block()\n(\n  PUB[0] = ring_at;\n  PUB[1] = tempo;\n  PUB[2] = beat_position;\n  PUB[3] = play_state;\n  PUB[4] = srate;\n  PUB[5] = ts_num * 4 / max(1, ts_denom);\n);\n\n// ----------------------------------------------------------- small things --\nfunction clamp(x, a, b) ( min(b, max(a, x)); );\n// A saved value that is a number in range, or the default (NaN fails both tests).\nfunction sane(x, a, b, d) ( x >= a && x <= b ? x : d; );\nfunction mix(a, b, k) ( a + (b - a) * k; );\n// Our own random numbers, 0 to 1: the same in every host.\nfunction rnd()\n(\n  rnd_seed = rnd_seed * 16807;\n  rnd_seed = rnd_seed - 2147483647 * floor(rnd_seed / 2147483647);\n  rnd_seed / 2147483647;\n);\n// A fixed \"random\" number for a place: always the same for the same k.\nfunction hash(k) local(q) ( q = sin(k * 127.1 + 11.7) * 43758.5453; q - floor(q); );\n// How far to go toward a target in dt seconds, for a time constant.\nfunction ease(tc) ( 1 - exp(-dt / tc); );\n\n// ------------------------------------------------------------------ tables --\nfunction listen_setup(rate) local(i, j, b, k, f, r)\n(\n  rnd_seed = 20261231;\n  i = 0;\n  while (i < FN) (\n    HANN[i] = 0.5 - 0.5 * cos(2 * $pi * i / FN);\n    j = 0; k = i; b = 0;\n    while (b < 12) ( j = j * 2 + (k & 1); k = floor(k / 2); b += 1; );\n    REVB[i] = j;\n    i += 1;\n  );\n  i = 0;\n  while (i < FN / 2) (\n    TWID[2 * i] = cos(2 * $pi * i / FN);\n    TWID[2 * i + 1] = -sin(2 * $pi * i / FN);\n    i += 1;\n  );\n  // 30 Hz to 16 kHz, each band the same musical width\n  r = (16000 / 30) ^ (1 / NB);\n  f = 30; i = 0;\n  while (i < NB) (\n    BLO[i] = min(FN / 2 - 2, f * FN / rate);\n    BHI[i] = min(FN / 2 - 1, f * r * FN / rate);\n    f *= r;\n    i += 1;\n  );\n  i = 0;\n  while (i < 3) ( HIT[8 * i + 3] = 1; HIT[8 * i + 4] = 1; i += 1; );\n  lis_rate = rate;\n  lis_pos = PUB[0];\n  auto_env = 0.1;\n);\n\n// ------------------------------------------------------------ the spectrum --\n// Radix 2, in place, from bit-reversed order (our own: Live's runtime has none).\nfunction fft_run() local(len, hf, st, i, k, a, b, cr, ci, xr, xi)\n(\n  len = 2;\n  while (len <= FN) (\n    hf = len / 2; st = FN / len;\n    k = 0;\n    while (k < hf) (\n      cr = TWID[2 * k * st]; ci = TWID[2 * k * st + 1];\n      i = k;\n      while (i < FN) (\n        a = FFTB + 2 * i; b = a + len;\n        xr = b[0] * cr - b[1] * ci;\n        xi = b[0] * ci + b[1] * cr;\n        b[0] = a[0] - xr; b[1] = a[1] - xi;\n        a[0] += xr; a[1] += xi;\n        i += len;\n      );\n      k += 1;\n    );\n    len *= 2;\n  );\n);\n\nfunction bin_mag(i) local(a) ( a = FFTB + 2 * i; sqrt(a[0] * a[0] + a[1] * a[1]) * 4 / FN; );\n\n// The newest FN samples as 64 bands (BNEW) and twelve notes (CHRNEW).\nfunction bands_read() local(i, k, a, b, m, v, top, f)\n(\n  i = 0;\n  while (i < FN) (\n    a = FFTB + 2 * REVB[i];\n    a[0] = WM[i] * HANN[i]; a[1] = 0;\n    i += 1;\n  );\n  fft_run();\n  i = 0;\n  while (i < NB) (\n    a = BLO[i]; b = BHI[i];\n    b - a < 1.5 ? (\n      // narrower than a place: read between two\n      v = (a + b) * 0.5; k = floor(v); v -= k;\n      m = mix(bin_mag(k), bin_mag(k + 1), v);\n    ) : (\n      m = 0; k = ceil(a);\n      while (k < b) ( m = max(m, bin_mag(k)); k += 1; );\n    );\n    // music falls about 3 dB an octave: tilted back, so the top moves too\n    v = 20 * log10(m + 0.0000001) + 3 * (i / NB * 9.06 - 4);\n    BNEW[i] = clamp((v + 56) / 38, 0, 1);\n    i += 1;\n  );\n  // the twelve notes, from 65 Hz to 2 kHz\n  memset(CHRNEW, 0, 12);\n  k = ceil(65 * FN / lis_rate); b = min(FN / 2 - 1, 2000 * FN / lis_rate);\n  while (k < b) (\n    m = bin_mag(k);\n    // a place that stands above its neighbours is a note; its pitch, between places\n    m > 0.0005 && m > bin_mag(k - 1) && m >= bin_mag(k + 1) ? (\n      a = bin_mag(k - 1); f = bin_mag(k + 1);\n      f = k + 0.5 * (a - f) / min(-0.0000001, a - 2 * m + f);\n      f = 12 * log(f * lis_rate / FN / 261.6256) / log(2) + 1200;\n      a = floor(f + 0.5) % 12;\n      CHRNEW[a] += m * m;\n    );\n    k += 1;\n  );\n  top = 0; k = 0;\n  while (k < 12) ( top = max(top, CHRNEW[k]); k += 1; );\n  k = 0;\n  while (k < 12) ( CHRNEW[k] = top > 0 ? sqrt(CHRNEW[k] / top) : 0; k += 1; );\n);\n\n// The bands and notes shown: quick up, slower down.\nfunction bands_follow() local(i, k, v, up, down)\n(\n  up = ease(0.012);\n  down = ease(0.04 + 0.5 * smooth_k * smooth_k);\n  av_lo = 0; av_md = 0; av_hi = 0;\n  i = 0;\n  while (i < NB) (\n    v = BNEW[i];\n    BAND[i] += (v - BAND[i]) * (v > BAND[i] ? up : down);\n    PEAK[i] = max(BAND[i], PEAK[i] - dt * 0.35);\n    i < 16 ? ( av_lo += BAND[i] / 16; ) : i < 42 ? ( av_md += BAND[i] / 26; ) : ( av_hi += BAND[i] / 22; );\n    i += 1;\n  );\n  k = 0;\n  while (k < 12) (\n    v = CHRNEW[k] * min(1, av_lev * 3);\n    CHROMA[k] += (v - CHROMA[k]) * ease(v > CHROMA[k] ? 0.05 : 0.12 + 0.5 * smooth_k);\n    k += 1;\n  );\n);\n\n// -------------------------------------------------------------- the hits --\n// Three plain filters over every new sample, judged 188 times a second: a\n// hit is a sudden rise over the last quarter second's average.\nfunction hit_judge(h, e) local(q)\n(\n  e = sqrt(e / 256) * gain;\n  h[2] += (e - h[2]) * 0.45;\n  h[3] += 256 / lis_rate;\n  h[2] < h[1] * 1.12 ? h[4] = 1;\n  h[4] && h[3] > 0.14 && h[2] > h[1] * 1.45 + 0.012 ? (\n    h[4] = 0; h[3] = 0; h[5] += 1;\n    h[7] = clamp(0.45 + h[2] * 1.5, 0, 1);\n  );\n  h[1] += (h[2] - h[1]) * 0.018;\n  h[0] = 0;\n);\n\nfunction hits_update(n) local(k, p, x, a1, a3)\n(\n  a1 = 1 - exp(-2 * $pi * 140 / lis_rate);\n  a3 = 1 - exp(-2 * $pi * 3500 / lis_rate);\n  k = 0; p = lis_pos;\n  while (k < n) (\n    x = (RING[p] + RING[p + RN]) * 0.5;\n    flt_a += a1 * (x - flt_a);\n    flt_b += a1 * (flt_a - flt_b);\n    flt_c += a3 * (x - flt_c);\n    HIT[0] += flt_b * flt_b;\n    HIT[8] += (flt_c - flt_a) * (flt_c - flt_a);\n    HIT[16] += (x - flt_c) * (x - flt_c);\n    new_sum += x * x;\n    hit_n += 1;\n    hit_n >= 256 ? (\n      hit_n = 0;\n      hit_judge(HIT, HIT[0]); hit_judge(HIT + 8, HIT[8]); hit_judge(HIT + 16, HIT[16]);\n    );\n    p += 1; p >= RN ? p = 0;\n    k += 1;\n  );\n);\n\n// ------------------------------------------------------------- a frame --\n// dt: seconds since the last frame. After it: WL WR WM (already at the\n// right level), BAND, PEAK, CHROMA, HIST; av_lev, av_lo, av_md, av_hi (0 to\n// 1); hit_lo, hit_md, hit_hi (1 on the frame a hit is heard); env_lo,\n// env_md, env_hi (1 at a hit, falling); beat_now, tempo_now, song_on.\nfunction listen() local(n, p, k, rms, want, l, r, peak_l, peak_r, a)\n(\n  PUB[4] > 0 && PUB[4] != lis_rate ? listen_setup(PUB[4]);\n  !lis_rate ? listen_setup(48000);\n  smooth_k = clamp(slider3 / 100, 0, 1);\n  n = PUB[0] - lis_pos;\n  n < 0 ? n += RN;\n  // The host stops running effects when it stops, or rests them in silence:\n  // what is left in the ring is old then, not music.\n  n == 0 ? lis_still += dt : lis_still = 0;\n  lis_quiet = lis_still > 0.12;\n  new_sum = 0;\n  hits_update(n);\n  lis_pos = PUB[0];\n  // Auto Level: the loudest of the last few seconds comes out at the same size\n  // (found quickly when sound first comes, then held steady)\n  n > 0 ? (\n    rms = sqrt(new_sum / n);\n    rms > 0.0006 ? auto_seen = min(6, auto_seen + dt);\n    rms > auto_env ? auto_env += (rms - auto_env) * ease(0.15) : rms > 0.0006 ? auto_env += (rms - auto_env) * ease(max(0.2, auto_seen));\n  );\n  want = (slider7 >= 0.5 ? clamp(0.22 / max(auto_env, 0.0001), 0.2, 40) : 1) * 10 ^ (slider2 / 20);\n  gain = want;\n  // the newest samples, oldest first\n  lis_quiet ? (\n    !lis_blank ? ( memset(WL, 0, FN * 3); lis_blank = 1; );\n    rms = 0;\n  ) : (\n    lis_blank = 0;\n    p = lis_pos - FN; p < 0 ? p += RN;\n    k = 0;\n    while (k < FN) (\n      l = RING[p] * gain; r = RING[p + RN] * gain;\n      WL[k] = l; WR[k] = r;\n      WM[k] = (l + r) * 0.5;\n      p += 1; p >= RN ? p = 0;\n      k += 1;\n    );\n    // how loud, over the last 1024\n    peak_l = 0; peak_r = 0; k = FN - 1024;\n    while (k < FN) ( peak_l += WL[k] * WL[k]; peak_r += WR[k] * WR[k]; k += 1; );\n    lev_l = sqrt(peak_l / 1024); lev_r = sqrt(peak_r / 1024);\n    rms = max(lev_l, lev_r);\n  );\n  lis_quiet ? ( lev_l = 0; lev_r = 0; );\n  // the spectrum is read thirty times a second (WM already has the gain); the bands glide between\n  fft_wait -= dt;\n  lis_quiet ? ( memset(BNEW, 0, NB); memset(CHRNEW, 0, 12); ) : fft_wait <= 0.004 ? ( bands_read(); fft_wait = max(0, fft_wait + 1 / 30); );\n  bands_follow();\n  rms = min(1, rms * 2.2);\n  av_lev += (rms - av_lev) * ease(rms > av_lev ? 0.03 : 0.1 + 0.4 * smooth_k);\n  hit_lo = HIT[5] != HIT[6]; HIT[6] = HIT[5];\n  hit_md = HIT[13] != HIT[14]; HIT[14] = HIT[13];\n  hit_hi = HIT[21] != HIT[22]; HIT[22] = HIT[21];\n  env_lo = max(hit_lo ? HIT[7] : 0, env_lo * exp(-dt * 6));\n  env_md = max(hit_md ? HIT[15] : 0, env_md * exp(-dt * 7));\n  env_hi = max(hit_hi ? HIT[23] : 0, env_hi * exp(-dt * 9));\n  // the history, thirty rows a second at Motion 100%\n  hist_acc += dm * 30;\n  hist_acc > 4 ? hist_acc = 4;\n  while (hist_acc >= 1) (\n    hist_acc -= 1;\n    hist_at = (hist_at + 1) % HN;\n    a = HIST + hist_at * HW;\n    memcpy(a, BAND, NB);\n    a[64] = min(1, lev_l * 2.2); a[65] = min(1, lev_r * 2.2); a[66] = av_lev;\n  );\n  // the song: our own steady count, put right whenever the host's word is new\n  tempo_now = PUB[1] > 0 ? PUB[1] : 120;\n  song_on = PUB[3] & 1;\n  beat_now += dt * tempo_now / 60;\n  song_on && PUB[2] != beat_heard ? (\n    a = PUB[2] - beat_now;\n    abs(a) > 0.3 ? beat_now = PUB[2] : beat_now += a * 0.15;\n  );\n  beat_heard = PUB[2];\n);\n\n// Row n of the history, 0 the newest.\nfunction hist_row(n) ( HIST + ((hist_at - n + HN * 4) % HN) * HW; );\n// Band at a place from 0 to 1, read between two bands.\nfunction band_at(x) local(p, k)\n(\n  p = clamp(x, 0, 1) * (NB - 1); k = min(NB - 2, floor(p)); p -= k;\n  mix(BAND[k], BAND[k + 1], p);\n);\n", "av_look.jsfx-inc": "// Audio Visualizer - colours, sizes and strokes.\n//\n// The house scheme (docs/COLOUR.md), the family's themes and fades, the\n// pictures' own colours (LUT, from one of four choices), and the few shapes\n// every picture is made of: only what REAPER, Kalibre and Live all draw.\n\n@init\n\nC_ACCENT = $xFFF200;  C_ACCENT_HOVER = $xFFF42E;  C_ACCENT_HELD = $xD1C600;\nC_CONTROL = $xA9AFBA; C_CONTROL_HOVER = $xC0C6CF; C_CONTROL_HELD = $x8F96A2;\nC_GROUND = $x23272E;  C_SUNKEN = $x1A1D23;        C_RULE = $x3A404A;\nC_INK = $x14171C;     C_TEXT = $xDDE1E7;          C_DIM = $xB0B6C0;\nC_DISABLED = $x8A919C; C_ROLL = $x111419;         C_BEAT = $x1E2228;\nC_MENU = $x2A2F37;    C_BAR = $x1B1F25;           C_RING = $xF2F4F7;\nC_WARN_TEXT = $xFF9E96; C_THUMB = $x6D7581;\n\n// ==== The look: themes and fades. The same in every device of the family. ====\n//\n// Themes are Kalibre's. The window is drawn in the first one's colours, and\n// kt_turn(), after a colour is set, turns it to the chosen theme's: a grey to\n// the theme's grey of the same step, the yellow to the theme's accent, any other\n// colour its own hue at the theme's brightness. In the first it does nothing.\n// A click's change fades in over a sixth of a second (kt_begin, kt_end): what\n// was shown is laid over what is, less of it each frame. A drag is never faded.\n// kt_host is 1 in a host that does both itself (Kalibre).\nKT_THEMES = 20;\n\nfunction kt_pick(n)\n(\n  n == 1 ? ( // Violet Lime\n    kt_a = 0x9BFF5A; kt_1 = 0x140A1C; kt_2 = 0x1F102B; kt_3 = 0x241332; kt_4 = 0x2B163C; kt_5 = 0x452A5B;\n    kt_6 = 0x7B5C93; kt_7 = 0x9680A8; kt_8 = 0xBBB4C0; kt_9 = 0xE1DEE3; kt_10 = 0xF4F2F5;\n  )\n  : n == 2 ? ( // Crimson Night\n    kt_a = 0xFF7E6E; kt_1 = 0x1D090B; kt_2 = 0x2D0D10; kt_3 = 0x351013; kt_4 = 0x3F1317; kt_5 = 0x5F262B;\n    kt_6 = 0x98575D; kt_7 = 0xAB7D81; kt_8 = 0xC2B3B4; kt_9 = 0xE4DDDE; kt_10 = 0xF5F2F3;\n  )\n  : n == 3 ? ( // Obsidian\n    kt_a = 0xC9B6FF; kt_1 = 0x070609; kt_2 = 0x0B090E; kt_3 = 0x0C0B11; kt_4 = 0x0F0D14; kt_5 = 0x18161F;\n    kt_6 = 0x726C84; kt_7 = 0x908B9C; kt_8 = 0xB9B7BD; kt_9 = 0xE0DFE2; kt_10 = 0xF3F3F4;\n  )\n  : n == 4 ? ( // Silver Lagoon\n    kt_a = 0x58A8F8; kt_1 = 0xF5F8FC; kt_2 = 0xE1EBF5; kt_3 = 0xD5E3F1; kt_4 = 0xC4D8EB; kt_5 = 0x84ADD6;\n    kt_6 = 0x3B76B1; kt_7 = 0x3B76B1; kt_8 = 0x22384F; kt_9 = 0x10151A; kt_10 = 0x06080A;\n  )\n  : n == 5 ? ( // Cobalt Flare\n    kt_a = 0xFF8A70; kt_1 = 0x080F24; kt_2 = 0x0D1737; kt_3 = 0x0F1B40; kt_4 = 0x12204C; kt_5 = 0x263972;\n    kt_6 = 0x4764BD; kt_7 = 0x7987AE; kt_8 = 0xB2B6C3; kt_9 = 0xDDDFE4; kt_10 = 0xF2F3F5;\n  )\n  : n == 6 ? ( // Emerald Glow\n    kt_a = 0x6CFF8E; kt_1 = 0x0A1C0E; kt_2 = 0x102B16; kt_3 = 0x13321A; kt_4 = 0x163C1E; kt_5 = 0x2A5B35;\n    kt_6 = 0x5C9368; kt_7 = 0x80A889; kt_8 = 0xC1C8C2; kt_9 = 0xDEE3DF; kt_10 = 0xF2F5F3;\n  )\n  : n == 7 ? ( // Ember Gold\n    kt_a = 0xFFCB45; kt_1 = 0x1E1109; kt_2 = 0x2D1A0D; kt_3 = 0x351E0F; kt_4 = 0x3F2412; kt_5 = 0x5F3C25;\n    kt_6 = 0x997157; kt_7 = 0xAB8F7C; kt_8 = 0xC2B8B3; kt_9 = 0xE4E0DD; kt_10 = 0xF5F3F2;\n  )\n  : n == 8 ? ( // Frostbite\n    kt_a = 0x8FF3FF; kt_1 = 0x06181B; kt_2 = 0x082429; kt_3 = 0x0A2B31; kt_4 = 0x0C333A; kt_5 = 0x1B4D56;\n    kt_6 = 0x50949F; kt_7 = 0x78A8B0; kt_8 = 0xB1C1C3; kt_9 = 0xDCE3E4; kt_10 = 0xF2F5F5;\n  )\n  : n == 9 ? ( // Copper Tide\n    kt_a = 0xFFA04D; kt_1 = 0x081E18; kt_2 = 0x0D2E25; kt_3 = 0x0F362B; kt_4 = 0x124033; kt_5 = 0x256050;\n    kt_6 = 0x569987; kt_7 = 0x7CAC9F; kt_8 = 0xC5CECC; kt_9 = 0xDDE4E2; kt_10 = 0xF2F5F4;\n  )\n  : n == 10 ? ( // Plum Gold\n    kt_a = 0xFFD166; kt_1 = 0x200C19; kt_2 = 0x311227; kt_3 = 0x3A152D; kt_4 = 0x451936; kt_5 = 0x683055;\n    kt_6 = 0x935C81; kt_7 = 0xA8809A; kt_8 = 0xC0B4BC; kt_9 = 0xE3DEE1; kt_10 = 0xF5F2F4;\n  )\n  : n == 11 ? ( // Pebble Lemon\n    kt_a = 0xFFE100; kt_1 = 0xD4CDB6; kt_2 = 0xD0C8AF; kt_3 = 0xCCC3A7; kt_4 = 0xC7BEA0; kt_5 = 0xA39462;\n    kt_6 = 0x685E3D; kt_7 = 0x685E3D; kt_8 = 0x2E2A1E; kt_9 = 0x0D0C0A; kt_10 = 0x050403;\n  )\n  : n == 12 ? ( // Graphite Tangerine\n    kt_a = 0xFF7A00; kt_1 = 0x1E1C1A; kt_2 = 0x242220; kt_3 = 0x292624; kt_4 = 0x332F2C; kt_5 = 0x4F4944;\n    kt_6 = 0x9D958E; kt_7 = 0x9D958E; kt_8 = 0xC9C5C2; kt_9 = 0xE9E8E7; kt_10 = 0xF5F5F5;\n  )\n  : n == 13 ? ( // Gunmetal Blue\n    kt_a = 0x78A0FF; kt_1 = 0x292C47; kt_2 = 0x2F3353; kt_3 = 0x35395C; kt_4 = 0x3D426B; kt_5 = 0x5C63A0;\n    kt_6 = 0x959AC2; kt_7 = 0x959AC2; kt_8 = 0xDEDEE3; kt_9 = 0xF8F8F8; kt_10 = 0xFCFCFC;\n  )\n  : n == 14 ? ( // Slate Mint\n    kt_a = 0xB4F5A8; kt_1 = 0x273831; kt_2 = 0x2A3D36; kt_3 = 0x2F443D; kt_4 = 0x344B43; kt_5 = 0x507467;\n    kt_6 = 0x7EA597; kt_7 = 0x7EA597; kt_8 = 0xDEE2E0; kt_9 = 0xFDFDFD; kt_10 = 0xFEFEFE;\n  )\n  : n == 15 ? ( // Ink Azure\n    kt_a = 0x3DB8FF; kt_1 = 0x070F1B; kt_2 = 0x091323; kt_3 = 0x0A1526; kt_4 = 0x0B192D; kt_5 = 0x163159;\n    kt_6 = 0x5B8CD6; kt_7 = 0x5B8CD6; kt_8 = 0xA6BDE0; kt_9 = 0xDBE2EC; kt_10 = 0xF1F4F8;\n  )\n  : n == 16 ? ( // Chalk Apricot\n    kt_a = 0xFF9F5C; kt_1 = 0xFBF3EE; kt_2 = 0xF8E9E1; kt_3 = 0xF6E2D7; kt_4 = 0xF3DBCD; kt_5 = 0xE6B294;\n    kt_6 = 0xC1632D; kt_7 = 0xC5581A; kt_8 = 0x5D361F; kt_9 = 0x231913; kt_10 = 0x0D0907;\n  )\n  : n == 17 ? ( // Concrete Green\n    kt_a = 0x74F000; kt_1 = 0xBACEB7; kt_2 = 0xB3C9B0; kt_3 = 0xADC5AA; kt_4 = 0xA8C1A4; kt_5 = 0x6E9868;\n    kt_6 = 0x435D3F; kt_7 = 0x435D3F; kt_8 = 0x1D261C; kt_9 = 0x090B09; kt_10 = 0x030403;\n  )\n  : n == 18 ? ( // Steel Turquoise\n    kt_a = 0x3FDCC8; kt_1 = 0x193043; kt_2 = 0x1C374C; kt_3 = 0x203E56; kt_4 = 0x22425C; kt_5 = 0x35668F;\n    kt_6 = 0x71A2CA; kt_7 = 0x71A2CA; kt_8 = 0xD1D8DD; kt_9 = 0xEDEEEF; kt_10 = 0xF5F7F9;\n  )\n  : n == 19 ? ( // Linen Meadow\n    kt_a = 0x78DC4A; kt_1 = 0xFAF9F2; kt_2 = 0xF5F3E9; kt_3 = 0xF1EEE1; kt_4 = 0xECE9D8; kt_5 = 0xB9B59F;\n    kt_6 = 0x5F7FB0; kt_7 = 0x5F7FB0; kt_8 = 0x2C3C62; kt_9 = 0x14161C; kt_10 = 0x07080A;\n  );\n  kt_light = n == 4 || n == 11 || n == 16 || n == 17 || n == 19;\n  kt_0 = kt_light ? 0xFFFFFF : 0; kt_11 = kt_light ? 0 : 0xFFFFFF;\n  kt_n = n;\n);\n\nfunction kt_lin(v) ( v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ^ 2.4; );\nfunction kt_lum(r, g, b) ( 0.2126 * kt_lin(r) + 0.7152 * kt_lin(g) + 0.0722 * kt_lin(b); );\nfunction kt_lumc(c) ( kt_lum(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255); );\nfunction kt_step(lo, hi, y0, y1) ( kt_lo = lo; kt_hi = hi; kt_t = min(1, (kt_yy - y0) / (y1 - y0)); );\nfunction kt_hue(r, g, b) local(mx, mn, d) // to kt_h, 0 to 6\n(\n  mx = max(r, max(g, b)); mn = min(r, min(g, b)); d = max(0.000001, mx - mn);\n  kt_h = mx == mn ? 0 : mx == r ? (g - b) / d + (g < b ? 6 : 0) : mx == g ? (b - r) / d + 2 : (r - g) / d + 4;\n  kt_s = mx == mn ? 0 : d / max(0.000001, 1 - abs(mx + mn - 1));\n);\n\nfunction kt_turn() local(r, g, b, chroma, gr, gg, gb, want, ah, as, hr, hg, hb, lo, hi, m, c, k, d)\n(\n  kt_n > 0 ? (\n    r = min(1, max(0, gfx_r)); g = min(1, max(0, gfx_g)); b = min(1, max(0, gfx_b));\n    kt_yy = kt_lum(r, g, b);\n    kt_yy < 0.006897 ? kt_step(kt_0, kt_1, 0.000000, 0.006897)\n    : kt_yy < 0.012197 ? kt_step(kt_1, kt_2, 0.006897, 0.012197)\n    : kt_yy < 0.015733 ? kt_step(kt_2, kt_3, 0.012197, 0.015733)\n    : kt_yy < 0.020056 ? kt_step(kt_3, kt_4, 0.015733, 0.020056)\n    : kt_yy < 0.050607 ? kt_step(kt_4, kt_5, 0.020056, 0.050607)\n    : kt_yy < 0.175588 ? kt_step(kt_5, kt_6, 0.050607, 0.175588)\n    : kt_yy < 0.280544 ? kt_step(kt_6, kt_7, 0.175588, 0.280544)\n    : kt_yy < 0.464918 ? kt_step(kt_7, kt_8, 0.280544, 0.464918)\n    : kt_yy < 0.749921 ? kt_step(kt_8, kt_9, 0.464918, 0.749921)\n    : kt_yy < 0.902940 ? kt_step(kt_9, kt_10, 0.749921, 0.902940)\n    : kt_step(kt_10, kt_11, 0.902940, 1.000000);\n    gr = (((kt_lo >> 16) & 255) * (1 - kt_t) + ((kt_hi >> 16) & 255) * kt_t) / 255;\n    gg = (((kt_lo >> 8) & 255) * (1 - kt_t) + ((kt_hi >> 8) & 255) * kt_t) / 255;\n    gb = ((kt_lo & 255) * (1 - kt_t) + (kt_hi & 255) * kt_t) / 255;\n    chroma = max(r, max(g, b)) - min(r, min(g, b));\n    chroma > 0.05 ? (\n      want = kt_lumc(kt_lo) * (1 - kt_t) + kt_lumc(kt_hi) * kt_t;\n      kt_hue(r, g, b); ah = kt_h; as = kt_s;\n      d = abs(ah - 0.949020); d > 3 ? d = 6 - d;\n      d < 0.48 && as >= 0.3 ? ( // the family's yellows and oranges: the accent\n        kt_hue(((kt_a >> 16) & 255) / 255, ((kt_a >> 8) & 255) / 255, (kt_a & 255) / 255);\n        ah = kt_h; as *= kt_s;\n        // light words go on it: over a greyer theme's, darker still\n        want = kt_light ? max(want, min(0.13, (kt_lumc(kt_1) + 0.05) / 4.7 - 0.05)) : min(want, kt_lumc(kt_a));\n      );\n      hr = min(1, max(0, abs(ah - 3) - 1)) - 0.5;\n      hg = min(1, max(0, 2 - abs(ah - 2))) - 0.5;\n      hb = min(1, max(0, 2 - abs(ah - 4))) - 0.5;\n      lo = 0; hi = 1; k = 0;\n      while (k < 12) (\n        m = (lo + hi) * 0.5; c = (1 - abs(2 * m - 1)) * as;\n        kt_lum(m + c * hr, m + c * hg, m + c * hb) < want ? lo = m : hi = m;\n        k += 1;\n      );\n      k = min(1, (chroma - 0.05) / 0.1); // a grey with a little colour is partly both\n      gr += (m + c * hr - gr) * k; gg += (m + c * hg - gg) * k; gb += (m + c * hb - gb) * k;\n    );\n    gfx_r = gr; gfx_g = gg; gfx_b = gb;\n  );\n);\n\n// What gfx_clear wants, of the colour set now.\nfunction kt_clear() ( gfx_clear = floor(gfx_r * 255 + 0.5) + floor(gfx_g * 255 + 0.5) * 256 + floor(gfx_b * 255 + 0.5) * 65536; );\n\nKT_WAS = 126; KT_SHOWN = 127; // images\nfunction kt_copy(from, to) local(x, y, a, d, m)\n(\n  x = gfx_x; y = gfx_y; a = gfx_a; d = gfx_dest; m = gfx_mode;\n  gfx_setimgdim(to, gfx_w, gfx_h); gfx_dest = to; gfx_x = 0; gfx_y = 0; gfx_a = 1;\n  gfx_mode = 6; // every pixel as it is\n  gfx_blit(from, 1, 0);\n  gfx_x = x; gfx_y = y; gfx_a = a; gfx_dest = d; gfx_mode = m;\n);\n\n// First in @gfx: the theme, and a press or a release heard.\nfunction kt_begin() local(down)\n(\n  slider8 > KT_THEMES - 0.5 ? slider8 = 4;   // Silver Lagoon, which was the last before 28 December 2026\n  kt_pick(kt_host ? 0 : min(KT_THEMES - 1, max(0, floor(slider8 + 0.5))));\n  down = mouse_cap & 3;\n  down != kt_down ? (\n    down ? ( kt_dx = mouse_x; kt_dy = mouse_y; kt_drag = 0; );\n    !kt_drag && kt_kept && kt_w == gfx_w && kt_hh == gfx_h && !kt_host && slider9 < 0.5 ? (\n      kt_copy(KT_SHOWN, KT_WAS); kt_fade = 1; kt_new = 1;\n    );\n    kt_down = down;\n  );\n  down && !kt_drag && abs(mouse_x - kt_dx) + abs(mouse_y - kt_dy) >= 4 * max(1, gfx_ext_retina) ? ( kt_drag = 1; kt_fade = 0; );\n);\n\n// Last in @gfx: what was shown, going; then what is shown, kept while the pointer is here.\nfunction kt_end() local(k, m)\n(\n  kt_w != gfx_w || kt_hh != gfx_h ? kt_fade = 0;\n  kt_fade ? (\n    kt_new ? ( kt_new = 0; kt_t0 = time_precise(); ); // from now: a menu may have been open since\n    k = 1 - (time_precise() - kt_t0) / 0.16;\n    k <= 0 ? kt_fade = 0 : (\n      gfx_a = k * k * (3 - 2 * k); gfx_x = 0; gfx_y = 0;\n      m = gfx_mode; gfx_mode = 6;\n      gfx_blit(KT_WAS, 1, 0);\n      gfx_a = 1; gfx_mode = m;\n    );\n  );\n  kt_w = gfx_w; kt_hh = gfx_h;\n  kt_kept = !kt_host && slider9 < 0.5 && (kt_down || (mouse_x >= 0 && mouse_y >= 0 && mouse_x < gfx_w && mouse_y < gfx_h));\n  kt_kept ? kt_copy(-1, KT_SHOWN);\n);\n// ==== end of the look ====\n\nfunction px(n) ( floor(n * S + 0.5); );\n\nfunction hexset(c)\n(\n  gfx_set(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255, 1);\n  kt_turn();\n);\n\n// ------------------------------------------------------ the pictures' colours --\n// LUT holds 256 colours from quiet (0) to loud (1), already in the theme, so a\n// picture sets thousands a frame without working any out.\nfunction lut_span(a, b, c1, c2) local(i, k, e)\n(\n  i = a;\n  while (i <= b) (\n    k = (i - a) / (b - a);\n    gfx_r = mix((c1 >> 16) & 255, (c2 >> 16) & 255, k) / 255;\n    gfx_g = mix((c1 >> 8) & 255, (c2 >> 8) & 255, k) / 255;\n    gfx_b = mix(c1 & 255, c2 & 255, k) / 255;\n    kt_turn();\n    e = LUT + 3 * i;\n    e[0] = gfx_r; e[1] = gfx_g; e[2] = gfx_b;\n    i += 1;\n  );\n);\n\nfunction lut_build() local(q)\n(\n  q = floor(slider5 + 0.5);\n  lut_key != q * 100 + kt_n + 1 ? (\n    lut_key = q * 100 + kt_n + 1;\n    q == 1 ? (        // Sunset\n      lut_span(0, 80, $x3B2A6B, $x7C3FA8); lut_span(80, 160, $x7C3FA8, $xE0529C); lut_span(160, 255, $xE0529C, $xFFB3B8);\n    ) : q == 2 ? (    // Ocean\n      lut_span(0, 80, $x1D3F6E, $x1F78B4); lut_span(80, 160, $x1F78B4, $x2EC4C6); lut_span(160, 255, $x2EC4C6, $xCFF7F0);\n    ) : q == 3 ? (    // Rainbow\n      lut_span(0, 50, $x7A5CFF, $x3D8BFF); lut_span(50, 105, $x3D8BFF, $x2ED3A0); lut_span(105, 160, $x2ED3A0, $xE8E04A);\n      lut_span(160, 210, $xE8E04A, $xFF8A3D); lut_span(210, 255, $xFF8A3D, $xFF4F7B);\n    ) : (             // Theme: the greys, and the accent for what is loudest\n      lut_span(0, 70, $x3A404A, $x7A8290); lut_span(70, 125, $x7A8290, $xB8BEC8); lut_span(125, 185, $xB8BEC8, C_ACCENT); lut_span(185, 255, C_ACCENT, C_ACCENT);\n    );\n  );\n);\n\n// The picture's colour t (0 quiet to 1 loud), at strength a.\nfunction pc(t, a) local(e)\n(\n  e = LUT + 3 * floor(min(1, max(0, t)) * 255);\n  gfx_r = e[0]; gfx_g = e[1]; gfx_b = e[2]; gfx_a = min(1, max(0, a));\n);\n// One of the house colours, at strength a.\nfunction hexa(c, a) ( hexset(c); gfx_a = min(1, max(0, a)); );\n\n// ----------------------------------------------------------------- strokes --\n// A line w wide, smooth at its edges.\nfunction ln(x1, y1, x2, y2, w) local(ex, ey, d)\n(\n  w <= 1.6 ? gfx_line(x1, y1, x2, y2, 1) : (\n    ex = x2 - x1; ey = y2 - y1;\n    d = sqrt(ex * ex + ey * ey);\n    d > 0.01 ? (\n      d = w / 2 / d;\n      ex *= d; ey *= d;\n      gfx_triangle(x1 - ey, y1 + ex, x2 - ey, y2 + ex, x2 + ey, y2 - ex, x1 + ey, y1 - ex);\n      gfx_a > 0.6 ? (\n        gfx_line(x1 - ey, y1 + ex, x2 - ey, y2 + ex, 1);\n        gfx_line(x1 + ey, y1 - ex, x2 + ey, y2 - ex, 1);\n      );\n    );\n  );\n);\nfunction quad(x1, y1, x2, y2, x3, y3, x4, y4) ( gfx_triangle(x1, y1, x2, y2, x3, y3, x4, y4); );\nfunction dot(x, y, r) ( r < 1 ? gfx_rect(x - r, y - r, max(1, 2 * r), max(1, 2 * r)) : gfx_circle(x, y, r, 1, 1); );\n// A soft light: a few discs, each fainter and wider.\nfunction glow(x, y, r, t, a) ( pc(t, a * 0.10); gfx_circle(x, y, r, 1, 1); gfx_circle(x, y, r * 0.7, 1, 1); gfx_circle(x, y, r * 0.45, 1, 1); );\n", "av_ui.jsfx-inc": "// Audio Visualizer - the window.\n//\n// Drawn with gfx_ every frame: the menu bar, the message, the visualizers'\n// list on the left, the controls above the canvas, the canvas, and the line\n// under it. The house scheme (docs/COLOUR.md) and Apple's HIG\n// (docs/apple-hig-review.md): text 7:1 on its ground, controls 28 points\n// tall and 12 apart, every size through px(), keyboard navigation with a\n// near-white ring, messages at the top until dismissed.\n//\n// Every control is listed each frame in CTL (id, x, y, w, h, kind) - for\n// Tab and Return, and for the tests.\n//\n// The widgets are the Drawers' (KallumS/Waveshape-Drawer); ui_slider's fmt\n// writes its own sign, with a real minus.\n\n@init\n\nCTL = UIMEM;          // this frame's controls, 6 each, up to 256\nCTLP = CTL + 1536;    // last frame's\nMENUACT = CTLP + 1536; // action code per menu item, 1-based\n\nfunction ui_setup() local(h)\n(\n  ui_text = 1;\n  group_now = 0;\n  full_picture = 0;\n  calm = 0;\n  ui_focus = -1;\n  vis_was = -1;\n  vis_slider = -1;\n  h = file_open(\"/System/Library/CoreServices/SystemVersion.plist\");\n  is_mac = h >= 0;\n  h >= 0 ? file_close(h);\n  strcpy(#cmd, is_mac ? \"Cmd\" : \"Ctrl\");\n  msg_on = 0;\n);\n\n// After a project or preset is opened: a damaged one can hold nonsense.\nfunction ui_loaded()\n(\n  ui_text != 1 && ui_text != 1.25 && ui_text != 1.5 && ui_text != 2 ? ui_text = 1;\n  group_now = floor(sane(group_now, 0, 4, 0));\n  full_picture = full_picture >= 0.5;\n  calm = calm >= 0.5;\n  vis_slider = -1;\n);\n\nfunction tw(str) local(w, h) ( gfx_measurestr(str, w, h); w; );\n\nfunction text_at(str, x, y, col) ( hexset(col); gfx_x = x; gfx_y = y; gfx_drawstr(str); );\n\nfunction inside(x, y, w, h) ( mx >= x && mx < x + w && my >= y && my < y + h; );\n\nfunction say(str, warn)\n(\n  strcpy(#msg, str);\n  msg_on = 1;\n  msg_warn = warn;\n);\n\nfunction ctl_add(id, x, y, w, h, kind) local(e)\n(\n  ctl_n < 256 ? (\n    e = CTL + 6 * ctl_n;\n    e[0] = id; e[1] = x; e[2] = y; e[3] = w; e[4] = h; e[5] = kind;\n    ctl_n += 1;\n  );\n);\n\n// A control is hovered when the pointer is over it and nothing else is\n// being dragged.\nfunction hot(id, x, y, w, h) ( (ui_active < 0 || ui_active == id)  && inside(x, y, w, h); );\n\nfunction tip_for(id, str)\n(\n  hover_now == id ? hover_tip = str;\n);\n\n// Controls are drawn only where they fit whole: between clip_t and clip_b.\nfunction fits(y, h) ( y >= clip_t - 0.5 && y + h <= clip_b + 0.5; );\n\nfunction focus_ring(x, y, w, h)\n(\n  hexset(C_RING);\n  gfx_rect(x - px(3), y - px(3), w + px(6), h + px(6), 0);\n  gfx_rect(x - px(2), y - px(2), w + px(4), h + px(4), 0);\n);\n\n// Width a button needs for its label.\nfunction bw(label) ( tw(label) + px(24); );\n\n// A push button. Returns 1 when pressed (released over it, or Return or\n// Space while it has the keyboard's focus). chosen: it is on, in the accent.\nfunction button(id, label, x, y, w, chosen, enabled, tip) local(h, over, held, fill, clicked)\n(\n  h = px(28);\n  w = max(w, bw(label));\n  last_w = w;\n  !fits(y, h) ? (\n    // scrolled out of the panel: Tab still reaches it, and brings it into sight\n    in_panel ? ( ctl_add(id, x, y, w, h, 9); ui_focus == id && nav_on ? panel_want = y; );\n    0;\n  ) : (\n  over = enabled && hot(id, x, y, w, h);\n  over ? hover_now = id;\n  over && mpress ? ( ui_active = id; );\n  held = ui_active == id && mdown && over;\n  clicked = enabled && ((ui_active == id && mrelease && over) || key_act == id);\n  !enabled ? (\n    hexset(C_MENU); gfx_rect(x, y, w, h);\n    hexset(C_RULE); gfx_rect(x, y, w, h, 0);\n  ) : (\n    fill = chosen ? (held ? C_ACCENT_HELD : over ? C_ACCENT_HOVER : C_ACCENT)\n                  : (held ? C_CONTROL_HELD : over ? C_CONTROL_HOVER : C_CONTROL);\n    hexset(fill); gfx_rect(x, y, w, h);\n  );\n  gfx_x = x; gfx_y = y;\n  hexset(enabled ? C_INK : C_DISABLED);\n  gfx_drawstr(label, 1 | 4, x + w, y + h);\n  ui_focus == id && nav_on ? focus_ring(x, y, w, h);\n  tip_for(id, tip);\n  ctl_add(id, x, y, w, h, chosen ? 2 : enabled ? 1 : 0);\n  clicked;\n  );\n);\n\n// A slider (ui_slider: slider() is REAPER's own): its label and value on a\n// line of secondary text, the track under it. Returns the new value. Left\n// and Right arrows move it when it has the focus; a double-click puts it\n// back to dflt.\nfunction ui_slider(id, label, x, y, w, val, lo, hi, step, dflt, fmt, tip) local(h, ty, over, t, gx, gw, nv)\n(\n  h = px(28);\n  sprintf(#sl, fmt, abs(val));\n  text_at(label, x, y, C_DIM);\n  text_at(#sl, x + w - tw(#sl), y, C_DIM);\n  ty = y + gfx_texth + px(4);\n  over = hot(id, x, ty, w, h);\n  over ? hover_now = id;\n  nv = val;\n  over && mpress ? (\n    ui_active = id;\n    frame_no - sl_press_frame < 12 && sl_press_id == id ? ( nv = dflt; sl_reset = 1; ) : sl_reset = 0;\n    sl_press_frame = frame_no; sl_press_id = id;\n  );\n  ui_active == id && mdown && !sl_reset ? (\n    t = clamp((mx - x) / w, 0, 1);\n    nv = lo + t * (hi - lo);\n    step > 0 ? nv = floor(nv / step + 0.5) * step;\n  );\n  ui_focus == id && key_left ? nv = max(lo, val - max(step, (hi - lo) / 50));\n  ui_focus == id && key_right ? nv = min(hi, val + max(step, (hi - lo) / 50));\n  // the track: sunken, with an edge (3:1 for a control's outline)\n  hexset(C_SUNKEN); gfx_rect(x, ty + h / 2 - px(3), w, px(6));\n  hexset(C_DISABLED); gfx_rect(x, ty + h / 2 - px(3), w, px(6), 0);\n  t = (nv - lo) / (hi - lo);\n  hexset(C_CONTROL); gfx_rect(x, ty + h / 2 - px(3), w * t, px(6));\n  gw = px(12);\n  gx = x + t * (w - gw);\n  hexset(ui_active == id && mdown ? C_ACCENT : over ? C_CONTROL_HOVER : C_CONTROL);\n  gfx_rect(gx, ty + px(4), gw, h - px(8));\n  hexset(C_INK); gfx_rect(gx, ty + px(4), gw, h - px(8), 0);\n  ui_focus == id && nav_on ? focus_ring(x, ty, w, h);\n  tip_for(id, tip);\n  ctl_add(id, x, ty, w, h, 3);\n  nv;\n);\n\nfunction slider_h() ( gfx_texth + px(4) + px(28); );\n\n// Text wrapped to width w, from (x, y). Returns the height it took. Each\n// line is cut at the last space that fits.\nfunction wrap_text(str, x, y, w, col, draw) local(pos, n, len, best, yy, c)\n(\n  len = strlen(str);\n  pos = 0;\n  yy = y;\n  while (pos < len) (\n    // skip spaces at the start of a line\n    while (pos < len && str_getchar(str, pos) == 32) ( pos += 1; );\n    best = len - pos;\n    strcpy_substr(#wr, str, pos, len - pos);\n    tw(#wr) > w ? (\n      best = 0;\n      n = 1;\n      while (pos + n <= len) (\n        c = str_getchar(str, pos + n);\n        c == 32 || pos + n == len ? (\n          strncpy(#wl, #wr, n);\n          tw(#wl) <= w ? best = n : n = len;\n        );\n        n += 1;\n      );\n      best == 0 ? best = len - pos;\n    );\n    strncpy(#wl, #wr, best);\n    draw ? text_at(#wl, x, yy, col);\n    yy += gfx_texth;\n    pos += best;\n  );\n  yy - y;\n);\n\n// Buttons in a row that wraps at the right edge (flow_r).\nfunction flow_start(x, y, r) ( flow_l = x; flow_x = x; flow_y = y; flow_r = r; );\n\nfunction flow_next(w)\n(\n  flow_x > flow_l && flow_x + w > flow_r ? ( flow_x = flow_l; flow_y += px(28) + px(12); );\n  flow_x;\n);\n\nfunction flow_done(w) ( flow_x += w + px(12); );\n\nfunction m_begin() ( strcpy(#menu, \"\"); m_n = 0; m_fields = 0; );\n\nfunction m_field(str) ( m_fields > 0 ? strcat(#menu, \"|\"); strcat(#menu, str); m_fields += 1; );\n\nfunction m_item(prefix, label, code)\n(\n  strcpy(#mi, prefix); strcat(#mi, label);\n  m_field(#mi);\n  m_n += 1;\n  MENUACT[m_n] = code;\n);\n\nfunction m_sep() ( m_field(\"\"); );\n\nfunction m_sub(label) ( strcpy(#mi, \">\"); strcat(#mi, label); m_field(#mi); );\n\nfunction m_show(x, y) local(r)\n(\n  gfx_x = x; gfx_y = y;\n  r = gfx_showmenu(#menu);\n  ui_active = -1;\n  mprev = mouse_cap & 1;\n  r > 0 && r <= m_n ? MENUACT[r] : 0;\n);\n\n// Shortcut text after a tab, as menus show them.\nfunction key_label(str, letter, shift)\n(\n  sprintf(#kl, shift ? \"%s\\t%s+Shift+%s\" : \"%s\\t%s+%s\", str, #cmd, letter);\n  #kl;\n);\n\nfunction message(y, w) local(bwid, h, x, th)\n(\n  bwid = bw(\"Dismiss\");\n  x = px(12);\n  th = wrap_text(#msg, x, y, w - bwid - px(24) - x, 0, 0);\n  h = max(px(28), th);\n  wrap_text(#msg, x, y + (h - th) / 2, w - bwid - px(24) - x, msg_warn ? C_WARN_TEXT : C_TEXT, 1);\n  button(800, \"Dismiss\", w - px(12) - bwid, y + (h - px(28)) / 2, bwid, 0, 1, \"Hides this message.\") ? msg_on = 0;\n  h;\n);\n\nfunction tooltip() local(w, h, x, y, lw)\n(\n  hover_now >= 0 && hover_now == hover_last ? hover_frames += 1 : hover_frames = 0;\n  hover_last = hover_now;\n  hover_frames > 15 && hover_tip > 0  && !mdown ? (\n    lw = min(gfx_w - px(40), px(420));\n    h = wrap_text(hover_tip, 0, 0, lw, 0, 0) + px(12);\n    w = lw + px(16);\n    x = clamp(mx + px(12), 0, gfx_w - w);\n    y = my + px(20);\n    y + h > gfx_h ? y = my - h - px(8);\n    y = max(0, y);\n    hexset(C_MENU); gfx_rect(x, y, w, h);\n    hexset(C_RULE); gfx_rect(x, y, w, h, 0);\n    wrap_text(hover_tip, x + px(8), y + px(6), lw, C_TEXT, 1);\n  );\n);\n\n// --------------------------------------------------------------------------\n// Doing things: every menu item, key and button ends up here.\n\nA_VIS = 100;          // to 124\nA_NEXT = 1; A_PREVIOUS = 2; A_SURPRISE = 3; A_AUTO = 4; A_FULL = 5; A_CALM = 6;\nA_COLOR = 10;         // to 13\nA_CHANGE = 20;        // to 24\nA_TEXT100 = 73; A_TEXT125 = 74; A_TEXT150 = 75; A_TEXT200 = 76; A_TEXT_BIGGER = 82; A_TEXT_SMALLER = 83;\nA_THEME = 900;        // to 919\nA_FADES = 920;\n\n// A slider set from the window: the host is told (and records it while\n// automation is being written).\nfunction set_slider(n, v)\n(\n  n == 1 ? slider1 = v : n == 2 ? slider2 = v : n == 3 ? slider3 = v :\n  n == 4 ? slider4 = v : n == 5 ? slider5 = v : n == 6 ? slider6 = v : slider7 = v;\n  slider_automate(2 ^ (n - 1));\n);\n\n// How many beats Change Every waits: 4 to 32 bars.\nfunction change_beats() ( 4 * 2 ^ (max(1, floor(slider6 + 0.5)) - 1) * (PUB[5] > 0 ? PUB[5] : 4); );\n\nfunction choose_vis(v)\n(\n  v = (v + VN) % VN;\n  vis_now = v; vis_slider = v;\n  group_now = floor(v / 5);\n  slider1 != v ? set_slider(1, v);\n  change_from = floor(beat_now / change_beats());\n);\n\n// Another picture, any but this one.\nfunction surprise() local(v)\n(\n  v = floor(rnd() * (VN - 1));\n  v >= vis_now ? v += 1;\n  v;\n);\n\nfunction do_action(a)\n(\n  a >= A_THEME && a < A_THEME + KT_THEMES ? ( slider8 = a - A_THEME; slider_automate(2 ^ 7); ) :\n  a == A_FADES ? ( slider9 = slider9 < 0.5; slider_automate(2 ^ 8); ) :\n  a >= A_VIS && a < A_VIS + VN ? choose_vis(a - A_VIS) :\n  a == A_NEXT ? choose_vis(vis_now + 1) :\n  a == A_PREVIOUS ? choose_vis(vis_now - 1) :\n  a == A_SURPRISE ? choose_vis(surprise()) :\n  a == A_AUTO ? set_slider(7, slider7 < 0.5) :\n  a == A_FULL ? ( full_picture = !full_picture; ui_focus = -1; seen_t = 0; ) :\n  a == A_CALM ? ( calm = !calm; ) :\n  a >= A_COLOR && a < A_COLOR + 4 ? set_slider(5, a - A_COLOR) :\n  a >= A_CHANGE && a < A_CHANGE + 5 ? ( set_slider(6, a - A_CHANGE); change_from = floor(beat_now / change_beats()); ) :\n  a == A_TEXT100 ? ( ui_text = 1; ) :\n  a == A_TEXT125 ? ( ui_text = 1.25; ) :\n  a == A_TEXT150 ? ( ui_text = 1.5; ) :\n  a == A_TEXT200 ? ( ui_text = 2; ) :\n  a == A_TEXT_BIGGER ? ( ui_text = ui_text < 1.25 ? 1.25 : ui_text < 1.5 ? 1.5 : 2; ) :\n  a == A_TEXT_SMALLER ? ( ui_text = ui_text > 1.5 ? 1.5 : ui_text > 1.25 ? 1.25 : 1; );\n);\n\nfunction change_name(k) ( k == 0 ? \"Off\" : k == 1 ? \"4 Bars\" : k == 2 ? \"8 Bars\" : k == 3 ? \"16 Bars\" : \"32 Bars\"; );\nfunction color_name(k) ( k == 0 ? \"Theme\" : k == 1 ? \"Sunset\" : k == 2 ? \"Ocean\" : \"Rainbow\"; );\n\nfunction menu_visualizer() local(g, k, v)\n(\n  m_begin();\n  m_item(\"\", \"Previous\\tLeft\", A_PREVIOUS);\n  m_item(\"\", \"Next\\tRight\", A_NEXT);\n  m_item(\"\", \"Surprise Me\", A_SURPRISE);\n  m_sep();\n  g = 0;\n  while (g < 5) (\n    m_sub(group_name(g));\n    k = 0;\n    while (k < 5) (\n      v = g * 5 + k;\n      m_item(k == 4 ? (vis_now == v ? \"!<\" : \"<\") : (vis_now == v ? \"!\" : \"\"), vis_name(v), A_VIS + v);\n      k += 1;\n    );\n    g += 1;\n  );\n  m_sep();\n  m_sub(\"Change Every\");\n  k = 0;\n  while (k < 5) (\n    m_item(k == 4 ? (slider6 == k ? \"!<\" : \"<\") : (slider6 == k ? \"!\" : \"\"), change_name(k), A_CHANGE + k);\n    k += 1;\n  );\n);\n\nfunction menu_theme()\n(\n  m_sub(\"Theme\");\n  m_item(slider8 == 0 ? \"!\" : \"\", \"Midnight Yellow\", A_THEME + 0);\n  m_item(slider8 == 1 ? \"!\" : \"\", \"Violet Lime\", A_THEME + 1);\n  m_item(slider8 == 2 ? \"!\" : \"\", \"Crimson Night\", A_THEME + 2);\n  m_item(slider8 == 3 ? \"!\" : \"\", \"Obsidian\", A_THEME + 3);\n  m_item(slider8 == 4 ? \"!\" : \"\", \"Silver Lagoon\", A_THEME + 4);\n  m_item(slider8 == 5 ? \"!\" : \"\", \"Cobalt Flare\", A_THEME + 5);\n  m_item(slider8 == 6 ? \"!\" : \"\", \"Emerald Glow\", A_THEME + 6);\n  m_item(slider8 == 7 ? \"!\" : \"\", \"Ember Gold\", A_THEME + 7);\n  m_item(slider8 == 8 ? \"!\" : \"\", \"Frostbite\", A_THEME + 8);\n  m_item(slider8 == 9 ? \"!\" : \"\", \"Copper Tide\", A_THEME + 9);\n  m_item(slider8 == 10 ? \"!\" : \"\", \"Plum Gold\", A_THEME + 10);\n  m_item(slider8 == 11 ? \"!\" : \"\", \"Pebble Lemon\", A_THEME + 11);\n  m_item(slider8 == 12 ? \"!\" : \"\", \"Graphite Tangerine\", A_THEME + 12);\n  m_item(slider8 == 13 ? \"!\" : \"\", \"Gunmetal Blue\", A_THEME + 13);\n  m_item(slider8 == 14 ? \"!\" : \"\", \"Slate Mint\", A_THEME + 14);\n  m_item(slider8 == 15 ? \"!\" : \"\", \"Ink Azure\", A_THEME + 15);\n  m_item(slider8 == 16 ? \"!\" : \"\", \"Chalk Apricot\", A_THEME + 16);\n  m_item(slider8 == 17 ? \"!\" : \"\", \"Concrete Green\", A_THEME + 17);\n  m_item(slider8 == 18 ? \"!\" : \"\", \"Steel Turquoise\", A_THEME + 18);\n  m_item(slider8 == 19 ? \"!<\" : \"<\", \"Linen Meadow\", A_THEME + 19);\n  m_item(slider9 < 0.5 ? \"!\" : \"\", \"Fades\", A_FADES);\n);\n\nfunction menu_view() local(k)\n(\n  m_begin();\n  m_item(full_picture ? \"!\" : \"\", \"Full Picture\\tF\", A_FULL);\n  m_item(calm ? \"!\" : \"\", \"Reduce Motion\", A_CALM);\n  m_item(slider7 >= 0.5 ? \"!\" : \"\", \"Auto Level\", A_AUTO);\n  m_sep();\n  m_sub(\"Color\");\n  k = 0;\n  while (k < 4) (\n    m_item(k == 3 ? (slider5 == k ? \"!<\" : \"<\") : (slider5 == k ? \"!\" : \"\"), color_name(k), A_COLOR + k);\n    k += 1;\n  );\n  m_sub(\"Text Size\");\n  m_item(ui_text == 1 ? \"!\" : \"\", key_label(\"100%\", \"0\", 0), A_TEXT100);\n  m_item(ui_text == 1.25 ? \"!\" : \"\", \"125%\", A_TEXT125);\n  m_item(ui_text == 1.5 ? \"!\" : \"\", \"150%\", A_TEXT150);\n  m_item(ui_text == 2 ? \"!<\" : \"<\", \"200%\", A_TEXT200);\n  m_item(\"\", key_label(\"Bigger Text\", \"=\", 0), A_TEXT_BIGGER);\n  m_item(\"\", key_label(\"Smaller Text\", \"-\", 0), A_TEXT_SMALLER);\n  !kt_host ? menu_theme();\n);\n\n// --------------------------------------------------------------------------\n// Keys\n\n// The arrows come with their letters the other way round from ysfx, which\n// Kalibre runs this in: both are taken.\nfunction handle_key(c) local(cmd, shift)\n(\n  cmd = mouse_cap & 4;\n  shift = mouse_cap & 8;\n  cmd && (c == '=' || c == '+') ? do_action(A_TEXT_BIGGER) :\n  cmd && c == '-' ? do_action(A_TEXT_SMALLER) :\n  cmd && c == '0' ? do_action(A_TEXT100) :\n  c == 9 ? (\n    nav_on = 1;\n    nav_step = shift ? -1 : 1;\n  ) :\n  c == 27 ? (\n    // Esc lets go of the focus first, then shows the controls\n    ui_focus >= 0 ? ( ui_focus = -1; nav_on = 0; ) :\n    full_picture ? do_action(A_FULL) :\n    msg_on ? msg_on = 0;\n  ) :\n  (c == 13 || c == ' ') && ui_focus >= 0 && nav_on ? key_act = ui_focus :\n  c == 'left' || c == $x7466656C ? ( ui_focus >= 200 && ui_focus < 210 && nav_on ? key_left = 1 : do_action(A_PREVIOUS); ) :\n  c == 'rght' || c == $x74686772 ? ( ui_focus >= 200 && ui_focus < 210 && nav_on ? key_right = 1 : do_action(A_NEXT); ) :\n  c == 'f' || c == 'F' ? do_action(A_FULL);\n);\n\n// --------------------------------------------------------------------------\n// The panel on the left: the five kinds, the five of the kind chosen, the\n// colors, and how often it changes. It scrolls when it can't all be shown.\n\nfunction panel(x, y, w, bottom) local(yy, k, b, v, top, cols)\n(\n  top = y;\n  clip_t = y; clip_b = bottom; in_panel = 1; panel_want = -100000;\n  panel_scroll = clamp(panel_scroll, 0, max(0, panel_h - (bottom - y)));\n  yy = y - panel_scroll;\n  fits(yy, gfx_texth) ? text_at(\"Visualizers\", x, yy, C_DIM);\n  yy += gfx_texth + px(6);\n  flow_start(x, yy, x + w);\n  k = 0;\n  while (k < 5) (\n    b = bw(group_name(k));\n    flow_next(b);\n    button(300 + k, group_name(k), flow_x, flow_y, b, group_now == k, 1,\n           k == 0 ? \"Pictures of the sound\u00e2\u0080\u0099s wave.\" : k == 1 ? \"Pictures of how loud each pitch is.\" : k == 2 ? \"Pictures that move with the beat.\" :\n           k == 3 ? \"Shapes that turn and grow with the music.\" : \"Places the music brings to life.\") ? group_now = k;\n    flow_done(b);\n    k += 1;\n  );\n  yy = flow_y + px(28) + px(12);\n  k = 0;\n  while (k < 5) (\n    v = group_now * 5 + k;\n    button(310 + v, vis_name(v), x, yy, w, vis_now == v, 1, vis_hint(v)) ? choose_vis(v);\n    yy += px(28) + px(12);\n    k += 1;\n  );\n  fits(yy, gfx_texth) ? text_at(\"Color\", x, yy, C_DIM);\n  yy += gfx_texth + px(6);\n  flow_start(x, yy, x + w);\n  k = 0;\n  while (k < 4) (\n    b = bw(color_name(k)); flow_next(b);\n    button(350 + k, color_name(k), flow_x, flow_y, b, floor(slider5 + 0.5) == k, 1,\n           k == 0 ? \"The window\u00e2\u0080\u0099s own colors: greys, with the bright one for what is loudest.\" : k == 1 ? \"Violet to pink.\" : k == 2 ? \"Deep blue to pale green.\" : \"Violet, blue, green, yellow and red.\") ? do_action(A_COLOR + k);\n    flow_done(b);\n    k += 1;\n  );\n  yy = flow_y + px(28) + px(12);\n  fits(yy, gfx_texth) ? text_at(\"Change Every\", x, yy, C_DIM);\n  yy += gfx_texth + px(6);\n  flow_start(x, yy, x + w);\n  k = 0;\n  while (k < 5) (\n    b = bw(change_name(k)); flow_next(b);\n    button(360 + k, change_name(k), flow_x, flow_y, b, floor(slider6 + 0.5) == k, 1,\n           k == 0 ? \"Stays with the visualizer you chose.\" : \"Shows another visualizer, any of the twenty-five, after this many bars of the song.\") ? do_action(A_CHANGE + k);\n    flow_done(b);\n    k += 1;\n  );\n  yy = flow_y + px(28);\n  panel_h = yy + panel_scroll - top;\n  inside(x, top, w, bottom - top) && mouse_wheel != 0 ? (\n    panel_scroll -= mouse_wheel / 120 * px(40);\n    mouse_wheel = 0;\n  );\n  // the control the keyboard is on comes into sight\n  panel_want > -100000 ? panel_scroll += panel_want < top ? panel_want - top - px(6) : panel_want + px(28) + px(6) - bottom;\n  in_panel = 0; clip_t = 0; clip_b = gfx_h - px(12);\n);\n\n// Above the canvas: what to do, then the three controls.\n// How much of it there is room for: the picture comes first, so in a small\n// window with large text the sliders go, then the buttons (the menus and the\n// host's own sliders still do it all).\nfunction top_fit(x, y, r, room) local(h)\n(\n  flow_start(x, y, r);\n  flow_next(bw(\"Previous\")); flow_done(bw(\"Previous\"));\n  flow_next(bw(\"Next\")); flow_done(bw(\"Next\"));\n  flow_next(bw(\"Surprise Me\")); flow_done(bw(\"Surprise Me\"));\n  flow_next(bw(\"Auto Level\")); flow_done(bw(\"Auto Level\"));\n  flow_next(bw(\"Full Picture\"));\n  h = flow_y + px(28) - y;\n  room - h - px(24) - slider_h() > px(90) ? 2 : room - h - px(12) > px(90) ? 1 : 0;\n);\n\nfunction top_bar(x, y, r, rows) local(b, cw, v)\n(\n  rows > 0 ? (\n  flow_start(x, y, r);\n  b = bw(\"Previous\"); flow_next(b);\n  button(220, \"Previous\", flow_x, flow_y, b, 0, 1, \"The visualizer before this one. The Left arrow key does the same.\") ? do_action(A_PREVIOUS); flow_done(b);\n  b = bw(\"Next\"); flow_next(b);\n  button(221, \"Next\", flow_x, flow_y, b, 0, 1, \"The visualizer after this one. The Right arrow key does the same.\") ? do_action(A_NEXT); flow_done(b);\n  b = bw(\"Surprise Me\"); flow_next(b);\n  button(222, \"Surprise Me\", flow_x, flow_y, b, 0, 1, \"Any visualizer but this one.\") ? do_action(A_SURPRISE); flow_done(b);\n  b = bw(\"Auto Level\"); flow_next(b);\n  button(223, \"Auto Level\", flow_x, flow_y, b, slider7 >= 0.5, 1, \"While it is on, quiet and loud music move the picture equally. Only the picture: the sound is never changed.\") ? do_action(A_AUTO); flow_done(b);\n  b = bw(\"Full Picture\"); flow_next(b);\n  button(224, \"Full Picture\", flow_x, flow_y, b, 0, 1, \"Fills the window with the picture. Press F or double-click the picture to go back.\") ? do_action(A_FULL); flow_done(b);\n  y = flow_y + px(28) + px(12);\n  );\n  rows > 1 ? (\n  cw = floor((r - x - px(24)) / 3);\n  v = ui_slider(200, \"Sensitivity\", x, y, cw, slider2, -24, 24, 0.5, 0, abs(slider2) < 0.05 ? \"0.0 dB\" : slider2 < 0 ? \"\u00e2\u0088\u0092%.1f dB\" : \"+%.1f dB\", \"How strongly the picture answers the music. Double-click for 0 dB.\");\n  v != slider2 ? set_slider(2, v);\n  v = ui_slider(201, \"Smoothness\", x + cw + px(12), y, cw, slider3, 0, 100, 1, 50, \"%.0f%%\", \"Low follows every detail; high glides. Double-click for 50%.\");\n  v != slider3 ? set_slider(3, v);\n  v = ui_slider(202, \"Motion\", x + 2 * (cw + px(12)), y, cw, slider4, 25, 200, 1, 100, \"%.0f%%\", \"How fast the picture moves by itself. Double-click for 100%.\");\n  v != slider4 ? set_slider(4, v);\n  y += slider_h() + px(12);\n  );\n  top_h = y - flow_y0;\n);\n\nfunction menu_bar() local(x, k, w, lab, a, h, over)\n(\n  h = px(28);\n  hexset(C_BAR); gfx_rect(0, 0, gfx_w, h);\n  x = px(8);\n  k = 0;\n  while (k < 2) (\n    lab = k == 0 ? \"Visualizer\" : \"View\";\n    w = tw(lab) + px(20);\n    over = hot(700 + k, x, 0, w, h);\n    over ? hover_now = 700 + k;\n    over ? ( hexset(C_RULE); gfx_rect(x, 0, w, h); );\n    gfx_x = x; gfx_y = 0; hexset(C_TEXT);\n    gfx_drawstr(lab, 1 | 4, x + w, h);\n    ui_focus == 700 + k && nav_on ? focus_ring(x, px(3), w, h - px(6));\n    ctl_add(700 + k, x, 0, w, h, 5);\n    (over && mpress) || key_act == 700 + k ? (\n      k == 0 ? menu_visualizer() : menu_view();\n      a = m_show(x, h);\n      a > 0 ? do_action(a);\n    );\n    x += w;\n    k += 1;\n  );\n);\n\n// --------------------------------------------------------------------------\n// The picture\n\n// Which one: the slider's (the hand's, or automation's), until Change Every\n// moves on from it. That is the window's alone: the slider stays, so nothing\n// is written over a song's automation.\nfunction vis_pick() local(v, n)\n(\n  v = floor(clamp(slider1, 0, VN - 1) + 0.5);\n  v != vis_slider ? (\n    vis_slider = v; vis_now = v; group_now = floor(v / 5);\n    change_from = floor(beat_now / change_beats());\n  );\n  slider6 >= 0.5 && song_on ? (\n    n = floor(beat_now / change_beats());\n    n != change_from ? ( change_from = n; vis_now = surprise(); group_now = floor(vis_now / 5); );\n  );\n  vis_new = vis_now != vis_was;\n  vis_new ? ( memset(STATE, 0, 1024); vis_was >= 0 ? vis_veil = 1; vis_was = vis_now; );\n);\n\nfunction canvas(x, y, w, h) local(m)\n(\n  vx = x; vy = y; vw = w; vh = h;\n  vcx = x + w / 2; vcy = y + h / 2;\n  vr = min(w, h) / 2; vu = vr / 50;\n  hexset(C_ROLL); gfx_rect(x, y, w, h);\n  vis_draw(vis_now);\n  // a new picture comes up out of the dark\n  vis_veil > 0 ? ( hexa(C_ROLL, vis_veil); gfx_rect(x, y, w, h); vis_veil -= dt / 0.35; );\n  gfx_a = 1;\n);\n\n// The window over whatever the picture drew past its edges.\nfunction around(x, y, w, h)\n(\n  hexset(C_GROUND);\n  gfx_rect(0, 0, gfx_w, y);\n  gfx_rect(0, y, x, h);\n  gfx_rect(x + w, y, gfx_w - x - w, h);\n  gfx_rect(0, y + h, gfx_w, gfx_h - y - h);\n  hexset(C_RULE); gfx_rect(x, y, w, h, 0);\n);\n\nfunction status_line(x, y, w)\n(\n  lis_quiet || av_lev < 0.004 ? sprintf(#st, \"%s: waiting for sound. Play the song to see it move.\", vis_name(vis_now))\n  : sprintf(#st, \"%s: %s\", vis_name(vis_now), vis_hint(vis_now));\n  wrap_text(#st, x, y, w, C_DIM, 1);\n);\n\n// --------------------------------------------------------------------------\n// A frame\n\nfunction ui_frame() local(m, y, lw, k, i, c, over, b, t)\n(\n  frame_no += 1;\n  S = ui_text * max(1, gfx_ext_retina);\n  gfx_ext_retina == 0 ? gfx_ext_retina = 1;\n  gfx_setfont(1, \"Arial\", px(13));\n  kt_begin();\n  // the clock: host_clock is set by the tests, so a picture comes out the same every time\n  t = host_clock > 0 ? host_clock : time_precise();\n  dt = last_t > 0 ? clamp(t - last_t, 0, 0.1) : 0;\n  last_t = t;\n  dm = dt * slider4 / 100 * (calm ? 0.35 : 1);\n  tt += dm;\n  listen();\n  calm ? ( env_lo *= 0.4; env_md *= 0.4; env_hi *= 0.4; );\n  lut_build();\n  hexset(C_GROUND); kt_clear(); gfx_rect(0, 0, gfx_w, gfx_h);\n  // input: the pointer's edges, then keys\n  mx != mouse_x || my != mouse_y ? seen_t = 2.5;\n  seen_t -= dt;\n  mx = mouse_x; my = mouse_y;\n  mdown = mouse_cap & 1;\n  mpress = mdown && !mprev;\n  mrelease = !mdown && mprev;\n  mprev = mdown;\n  !mdown && !mrelease ? ui_active = -1;\n  key_act = -1; key_left = 0; key_right = 0; nav_step = 0;\n  while ((c = gfx_getchar()) > 0) ( handle_key(c); );\n  nav_step != 0 ? (\n    seen_t = 2.5;\n    k = -1; i = 0;\n    while (i < ctlp_n) ( CTLP[6 * i] == ui_focus ? k = i; i += 1; );\n    ctlp_n > 0 ? (\n      k = k < 0 ? (nav_step > 0 ? 0 : ctlp_n - 1) : (k + nav_step + ctlp_n) % ctlp_n;\n      ui_focus = CTLP[6 * k];\n    );\n  );\n  vis_pick();\n  ctl_n = 0;\n  hover_now = -1; hover_tip = 0;\n  m = px(12);\n  clip_t = 0; clip_b = gfx_h - m;\n  full_picture ? (\n    cvx = 0; cvy = 0; cvw = gfx_w; cvh = gfx_h;\n    canvas(0, 0, gfx_w, gfx_h);\n    // the way back, while the pointer moves or the keyboard is on it\n    b = bw(\"Show Controls\");\n    seen_t > 0 || (nav_on && ui_focus == 230) ? (\n      button(230, \"Show Controls\", m, m, b, 0, 1, \"Brings the list and the controls back. F or a double-click on the picture does the same.\") ? do_action(A_FULL);\n    );\n  ) : (\n    y = px(28) + m;\n    lw = min(px(240), max(px(150), gfx_w * 0.34));\n    // the picture first, where the last frame's layout put it\n    cvw > px(40) && cvh > px(40) && cv_w == gfx_w && cv_h == gfx_h && cv_s == S ? (\n      canvas(cvx, cvy, cvw, cvh); around(cvx, cvy, cvw, cvh);\n    );\n    cv_w = gfx_w; cv_h = gfx_h; cv_s = S;\n    msg_on ? ( y += message(y, gfx_w) + m; );\n    panel(m, y, lw, gfx_h - m);\n    flow_y0 = y;\n    cvx = m + lw + m; cvw = gfx_w - m - cvx;\n    k = max(gfx_texth, wrap_text(#st, 0, 0, cvw, 0, 0));\n    top_bar(cvx, y, gfx_w - m, top_fit(cvx, y, gfx_w - m, gfx_h - m - k - px(6) - y));\n    cvy = y + top_h;\n    cvh = gfx_h - m - k - px(6) - cvy;\n    cvh > px(40) ? status_line(cvx, cvy + cvh + px(6), cvw);\n    menu_bar();\n  );\n  // a double-click on the picture fills the window, or goes back\n  over = hover_now < 0 && inside(cvx, cvy, cvw, cvh);\n  over && mpress ? (\n    frame_t - click_t < 0.4 && abs(mx - click_x) + abs(my - click_y) < px(8) ? ( do_action(A_FULL); click_t = -9; ) : ( click_t = frame_t; click_x = mx; click_y = my; );\n  );\n  frame_t += dt;\n  mouse_wheel = 0;\n  tooltip();\n  // keep this frame's controls for Tab\n  memcpy(CTLP, CTL, 6 * ctl_n);\n  ctlp_n = ctl_n;\n  kt_end();\n);\n\n// Sixty frames a second while that is easy; thirty when a frame takes the\n// computer more than 9 ms (a very large window), so nothing else waits for it.\n// The last picture stays up meanwhile: gfx_clear is off between frames, as\n// ui_frame fills the window itself. (every_frame: a host that draws the window\n// anew each time, Live's, sets it.) Not timed under the tests' clock.\nfunction ui_run() local(t)\n(\n  frame_skip = !every_frame && frame_cost > 0.009 && !frame_skip;\n  !frame_skip ? (\n    t = time_precise();\n    ui_frame();\n    host_clock <= 0 ? frame_cost += (clamp(time_precise() - t, 0, 0.1) - frame_cost) * 0.1;\n    gfx_clear = -1;\n  );\n);\n", "av_visuals.jsfx-inc": "// Audio Visualizer - the twenty-five pictures.\n//\n// Each is one function drawing into the canvas (vx, vy, vw, vh; its middle\n// vcx, vcy; vr half its shorter side; vu a hundredth of it), from what\n// listen() found. vis_new is 1 on a picture's first frame: set STATE and PART\n// up then. dt is real seconds, dm seconds at the Motion control's pace, tt\n// their sum. Nothing may flash the whole canvas: a hit moves or lights a part\n// of it, and never more than three times a second (docs/decisions/0005).\n//\n// A picture may draw past the canvas's edges; the window is drawn after it.\n\n@init\n\n// ================================================================= Waves ==\n\n// Where the wave crosses zero going up, so it stands still.\nfunction wave_start() local(i, best, m)\n(\n  best = 200; i = 200; m = 0;                  // 200: the ring reads a little before it\n  while (i < FN / 2) (\n    WM[i - 1] < 0 && WM[i] >= 0 && WM[i + 12] > m ? ( m = WM[i + 12]; best = i; );\n    i += 1;\n  );\n  best;\n);\n// Loud peaks bend, so a picture stays on the canvas.\nfunction soft(x) ( x / (1 + abs(x) * 0.55); );\n\nfunction v_oscilloscope() local(st, k, n, x, y, px1, py1, u, pass, a)\n(\n  // the trace glides to each new wave, so a busy one doesn't flicker\n  st = wave_start(); n = 320; a = vis_new ? 1 : ease(0.03 + 0.09 * smooth_k);\n  k = 0;\n  while (k <= n) ( x = WM[st + floor(k / n * (FN / 2 - 1))]; STATE[k] += (x - STATE[k]) * a; k += 1; );\n  hexset(C_BEAT);\n  k = 1; while (k < 8) ( gfx_line(vx + vw * k / 8, vy, vx + vw * k / 8, vy + vh); k += 1; );\n  k = 1; while (k < 4) ( gfx_line(vx, vy + vh * k / 4, vx + vw, vy + vh * k / 4); k += 1; );\n  pass = 0;\n  while (pass < 2) (\n    k = 0;\n    while (k <= n) (\n      u = k / n;\n      x = vx + u * vw;\n      y = vcy - soft(STATE[k] * 2.8) * vh * 0.52;\n      k > 0 ? (\n        pass == 0 ? pc(0.5 + env_lo * 0.4, 0.16) : pc(0.62 + 0.38 * min(1, abs(y - vcy) / vh * 3 + env_lo * 0.4), 1);\n        ln(px1, py1, x, y, pass == 0 ? vu * (2.4 + 3 * env_lo) : max(1.8, vu * 0.55));\n      );\n      px1 = x; py1 = y;\n      k += 1;\n    );\n    pass += 1;\n  );\n);\n\nfunction v_twin() local(k, n, row, w, x, a, b, h, t)\n(\n  n = HN - 2; w = vw / n;\n  k = 0;\n  while (k < n) (\n    row = hist_row(k);\n    x = vx + vw - (k + 1 + hist_acc) * w;\n    a = row[64]; b = row[65];\n    h = vh * 0.46;\n    t = 1 - k / n * 0.75;\n    pc(0.25 + 0.75 * a * t, 0.35 + 0.65 * t); gfx_rect(x + w * 0.14, vcy - vu - h * a, w * 0.72, h * a);\n    pc(0.25 + 0.75 * b * t, 0.35 + 0.65 * t); gfx_rect(x + w * 0.14, vcy + vu, w * 0.72, h * b);\n    k += 1;\n  );\n  hexset(C_RULE); gfx_rect(vx, vcy - vu * 0.3, vw, max(1, vu * 0.6));\n);\n\nfunction v_stereo() local(k, n, x, y, px1, py1, l, r, q)\n(\n  hexset(C_BEAT);\n  q = vr * 0.92;\n  gfx_line(vcx - q, vcy, vcx, vcy - q); gfx_line(vcx, vcy - q, vcx + q, vcy);\n  gfx_line(vcx + q, vcy, vcx, vcy + q); gfx_line(vcx, vcy + q, vcx - q, vcy);\n  gfx_line(vcx - q * 0.5, vcy - q * 0.5, vcx + q * 0.5, vcy + q * 0.5); gfx_line(vcx - q * 0.5, vcy + q * 0.5, vcx + q * 0.5, vcy - q * 0.5);\n  n = 900; k = 0;\n  while (k < n) (\n    l = WL[FN - n + k]; r = WR[FN - n + k];\n    x = vcx + soft((r - l) * 3.4) * q;\n    y = vcy - soft((l + r) * 3) * q;\n    k > 0 ? ( pc(0.35 + 0.65 * k / n, 0.12 + 0.75 * (k / n) ^ 2); ln(px1, py1, x, y, max(1, vu * 0.45)); );\n    px1 = x; py1 = y;\n    k += 1;\n  );\n);\n\nfunction v_ring() local(k, n, a, rr, x, y, px1, py1, pass, w, st, m)\n(\n  st = wave_start();\n  glow(vcx, vcy, vr * (0.32 + 0.35 * env_lo + 0.1 * av_lo), 0.7, 0.5 + env_lo);\n  pc(0.55 + 0.45 * env_lo, 0.9); gfx_circle(vcx, vcy, vr * (0.05 + 0.12 * av_lo + 0.08 * env_lo), 1, 1);\n  pass = 0;\n  while (pass < 3) (\n    n = 240; k = 0;\n    while (k <= n) (\n      // the last eighth slides into the first, so the ring closes\n      m = k % n;\n      w = WM[st + m * 6];\n      m > n * 0.875 ? w = mix(w, WM[st + (m - n) * 6], (m - n * 0.875) / (n * 0.125));\n      a = k / n * 2 * $pi + tt * 0.12 * (pass == 1 ? -1 : 1);\n      rr = vr * (0.5 + pass * 0.12) * (1 + 0.1 * env_lo) + soft(w * 1.5) * vr * (0.36 - pass * 0.09);\n      x = vcx + rr * cos(a); y = vcy + rr * sin(a);\n      k > 0 ? ( pc(0.95 - pass * 0.32, 1 - pass * 0.3); ln(px1, py1, x, y, max(1, vu * (0.7 - pass * 0.18))); );\n      px1 = x; py1 = y;\n      k += 1;\n    );\n    pass += 1;\n  );\n);\n\nfunction v_ridges() local(j, k, n, row, x, y, px1, py1, base, u, b, amp, rows, w)\n(\n  rows = 26; n = 56;\n  w = min(vw * 0.86, vh * 1.5);\n  j = rows - 1;\n  while (j >= 0) (\n    row = hist_row(j * 3);\n    base = vy + vh * 0.9 - j / rows * vh * 0.68;\n    k = 0;\n    while (k <= n) (\n      u = k / n;\n      // low notes in the middle, mirrored out, calm at both ends\n      b = abs(u - 0.5) * 2;\n      amp = max(0, 1 - b * b * 1.15);\n      b = b * 50; x = floor(b); b -= x;\n      y = base - (mix(row[x], row[x + 1], b) ^ 1.6) * amp * vh * 0.26 - hash(k + j * 71) * amp * vu * 0.8;\n      x = vcx + (u - 0.5) * w;\n      k > 0 ? (\n        hexa(C_ROLL, 1); quad(px1, py1, x, y, x, base + vu * 2, px1, base + vu * 2);\n        pc(0.4 + 0.6 * min(1, (base - min(y, py1)) / vh * 5), 1 - j / rows * 0.6);\n        ln(px1, py1, x, y, max(1, vu * 0.34));\n      );\n      px1 = x; py1 = y;\n      k += 1;\n    );\n    j -= 1;\n  );\n);\n\n// ============================================================== Spectrum ==\n\nfunction v_bars() local(k, n, x, w, h, seg, q, m, y, v)\n(\n  n = 48; w = vw * 0.94 / n; q = 26;\n  seg = vh * 0.9 / q;\n  k = 0;\n  while (k < n) (\n    v = band_at(k / (n - 1));\n    x = vx + vw * 0.03 + k * w;\n    h = floor(v * q + 0.5);\n    m = 0;\n    while (m < q) (\n      y = vy + vh * 0.95 - (m + 1) * seg;\n      m < h ? pc(0.12 + 0.88 * m / q, 1) : hexa(C_BEAT, 0.55);\n      gfx_rect(x + w * 0.1, y + seg * 0.16, w * 0.8, seg * 0.68);\n      m += 1;\n    );\n    m = PEAK[floor(k / (n - 1) * (NB - 1))];\n    m > 0.03 ? (\n      hexa(C_RING, 0.9);\n      gfx_rect(x + w * 0.1, vy + vh * 0.95 - min(q, ceil(m * q)) * seg - seg * 0.1, w * 0.8, max(1, seg * 0.2));\n    );\n    k += 1;\n  );\n);\n\nfunction v_radial() local(k, n, a, v, r0, r1, c, q, w)\n(\n  n = 128;\n  r0 = vr * (0.34 + 0.07 * env_lo);\n  w = max(1.7, 2 * $pi * r0 / n * 0.62);\n  glow(vcx, vcy, r0 * 1.25, 0.6, 0.3 + env_lo);\n  k = 0;\n  while (k < n) (\n    // low notes at the top, mirrored down both sides\n    v = band_at((k < n / 2 ? k : n - 1 - k) / (n / 2 - 1));\n    a = (k + 0.5) / n * 2 * $pi - $pi / 2 + 0.25 * sin(tt * 0.2);\n    r1 = r0 + vu + v ^ 1.3 * vr * 0.62;\n    c = cos(a); q = sin(a);\n    pc(0.15 + 0.85 * v, 1);\n    ln(vcx + r0 * c, vcy + r0 * q, vcx + r1 * c, vcy + r1 * q, w);\n    r1 = r0 - vu * 1.5 - v * r0 * 0.4;\n    pc(0.15 + 0.6 * v, 0.55);\n    ln(vcx + (r0 - vu * 1.5) * c, vcy + (r0 - vu * 1.5) * q, vcx + r1 * c, vcy + r1 * q, w * 0.7);\n    k += 1;\n  );\n);\n\nfunction v_waterfall() local(k, n, row, x, y, w, h, b, run, v, was)\n(\n  n = HN - 2; w = vw / n; h = vh / NB;\n  k = 0;\n  while (k < n) (\n    row = hist_row(k);\n    x = vx + vw - (k + 1 + hist_acc) * w;\n    // bands of one shade are one block\n    b = 0; run = 0; was = -1;\n    while (b <= NB) (\n      v = b < NB ? floor(row[b] * 20 + 0.3) : -2;\n      v != was ? (\n        was > 1 ? ( pc(was / 20, min(1, was / 7)); y = floor(vy + vh - b * h); gfx_rect(floor(x), y, floor(x + w) - floor(x), floor(vy + vh - run * h) - y); );\n        run = b; was = v;\n      );\n      b += 1;\n    );\n    k += 1;\n  );\n);\n\nfunction v_mountains() local(j, k, n, row, z, foot, y, x, base, w, rows, v, px1, py1, fog, hz)\n(\n  rows = 28; n = 28;\n  hz = vy + vh * 0.24;\n  j = rows - 1;\n  while (j >= 0) (\n    row = hist_row(j + 1);\n    z = 1 / (1 + (j + hist_acc) * 0.14);\n    base = hz + (vh * 0.74) * z ^ 1.15;\n    w = vw * (0.35 + 1.05 * z);\n    fog = min(1, (rows - j) / 16) * (0.35 + 0.65 * z);\n    foot = j == 0 ? vy + vh : base + vh * 0.06 * z; // the nearest row reaches the edge\n    k = 0;\n    while (k <= n) (\n      v = row[floor(abs(k / n - 0.5) * 2 * (NB - 4))];\n      x = vcx + (k / n - 0.5) * w;\n      y = base - v ^ 1.5 * vh * 0.42 * z;\n      k > 0 ? (\n        hexa(C_ROLL, 1); quad(px1, py1, x, y, x, foot, px1, foot);\n        pc(0.1 + 0.9 * v, fog * 0.28); quad(px1, py1, x, y, x, j == 0 ? foot : base, px1, j == 0 ? foot : base);\n        pc(0.2 + 0.8 * v, fog); ln(px1, py1, x, y, max(1, vu * 0.5 * z));\n      );\n      px1 = x; py1 = y;\n      k += 1;\n    );\n    j -= 1;\n  );\n);\n\nfunction note_name(k)\n(\n  k == 0 ? \"C\" : k == 1 ? \"C\u00e2\u0099\u00af\" : k == 2 ? \"D\" : k == 3 ? \"D\u00e2\u0099\u00af\" : k == 4 ? \"E\" : k == 5 ? \"F\" :\n  k == 6 ? \"F\u00e2\u0099\u00af\" : k == 7 ? \"G\" : k == 8 ? \"G\u00e2\u0099\u00af\" : k == 9 ? \"A\" : k == 10 ? \"A\u00e2\u0099\u00af\" : \"B\";\n);\n\nfunction v_notes() local(k, j, a, b, v, r0, r1, nx, ny, w, h)\n(\n  r0 = vr * 0.2; k = 0;\n  while (k < 12) (\n    v = CHROMA[k];\n    a = (k - 0.44) / 12 * 2 * $pi - $pi / 2;\n    r1 = r0 + vr * 0.56;\n    j = 0;\n    while (j < 6) (\n      b = a + 0.88 / 12 * 2 * $pi / 6;\n      hexa(C_BEAT, 1);\n      quad(vcx + r0 * cos(a), vcy + r0 * sin(a), vcx + r1 * cos(a), vcy + r1 * sin(a), vcx + r1 * cos(b), vcy + r1 * sin(b), vcx + r0 * cos(b), vcy + r0 * sin(b));\n      h = r0 + (r1 - r0) * v;\n      pc(0.2 + 0.8 * v, 1);\n      v > 0.02 ? quad(vcx + r0 * cos(a), vcy + r0 * sin(a), vcx + h * cos(a), vcy + h * sin(a), vcx + h * cos(b), vcy + h * sin(b), vcx + r0 * cos(b), vcy + r0 * sin(b));\n      a = b; j += 1;\n    );\n    a = k / 12 * 2 * $pi - $pi / 2;\n    gfx_setfont(2, \"Arial\", max(px(13), floor(vu * 5)));\n    gfx_measurestr(note_name(k), w, h);\n    hexset(v > 0.6 ? C_RING : C_DIM);\n    gfx_x = vcx + vr * 0.87 * cos(a) - w / 2; gfx_y = vcy + vr * 0.87 * sin(a) - h / 2;\n    gfx_drawstr(note_name(k));\n    k += 1;\n  );\n  gfx_setfont(1);\n  pc(0.4 + 0.6 * env_lo, 1); gfx_circle(vcx, vcy, r0 * (0.35 + 0.4 * av_lev + 0.15 * env_lo), 1, 1);\n);\n\n// ================================================================ Motion ==\n// Particles: PART, PN of PW: 0 life left, 1 x, 2 y, 3 speed x, 4 speed y,\n// 5 colour, 6 size, 7 its whole life, 8 kind, 9 spare. In canvas sizes: x, y\n// from 0 to 1 of the shorter side, from the middle.\n\nfunction part_clear() ( memset(PART, 0, PN * PW); part_at = 0; );\nfunction part_add(x, y, sx, sy, t, size, life, kind) local(p)\n(\n  p = PART + part_at * PW;\n  part_at = (part_at + 1) % PN;\n  p[0] = life; p[1] = x; p[2] = y; p[3] = sx; p[4] = sy; p[5] = t; p[6] = size; p[7] = life; p[8] = kind;\n  p;\n);\n\nfunction burst(x, y, t, power) local(k, n, a, v)\n(\n  n = floor(44 + 50 * power); k = 0;\n  while (k < n) (\n    a = rnd() * 2 * $pi; v = (0.25 + 0.75 * sqrt(rnd())) * (0.6 + 0.5 * power);\n    part_add(x, y, v * cos(a), v * sin(a) - 0.08, clamp(t + (rnd() - 0.5) * 0.25, 0.3, 1), 0.7 + 0.7 * rnd(), 1.1 + 1.1 * rnd(), 1);\n    k += 1;\n  );\n);\n\nfunction v_fireworks() local(k, p, x, y, f, half)\n(\n  vis_new ? ( part_clear(); shell_wait = 0; );\n  half = vw / vr / 2;\n  shell_wait -= dt;\n  (hit_lo || (hit_md && env_md > 0.7)) && shell_wait <= 0 ? (\n    shell_wait = 0.16;\n    x = (rnd() - 0.5) * 1.5 * half;\n    part_add(x, 1, (rnd() - 0.5) * 0.25, -2.1 - 0.5 * rnd(), 0.35 + 0.65 * rnd(), 0.6 + 0.4 * env_lo, 0.75 + 0.25 * rnd(), 2);\n  );\n  hexa(C_BEAT, 1); gfx_rect(vx, vy + vh * 0.985, vw, vh * 0.015 + 1);\n  k = 0;\n  while (k < PN) (\n    p = PART + k * PW;\n    p[0] > 0 ? (\n      p[0] -= dm;\n      p[1] += p[3] * dm; p[2] += p[4] * dm;\n      p[4] += (p[8] == 2 ? 1.4 : 0.42) * dm;\n      p[8] == 1 ? ( f = exp(-dm * 1.5); p[3] *= f; p[4] *= f; );\n      x = vcx + p[1] * vr; y = vcy + p[2] * vr;\n      f = clamp(p[0] / p[7], 0, 1);\n      p[8] == 2 ? (\n        pc(0.7, 0.9); ln(x, y, x - p[3] * vr * 0.05, y - p[4] * vr * 0.05, vu * 0.7);\n        p[0] <= 0 ? ( burst(p[1], p[2], p[5], p[6]); );\n      ) : (\n        pc(p[5] * (0.55 + 0.45 * f), f * 0.35);\n        ln(x, y, x - p[3] * vr * 0.3, y - p[4] * vr * 0.3, max(1, vu * 0.55 * p[6]));\n        pc(p[5] * (0.55 + 0.45 * f), f ^ 0.6);\n        ln(x, y, x - p[3] * vr * 0.12, y - p[4] * vr * 0.12, max(1, vu * 0.75 * p[6]));\n        dot(x, y, vu * p[6] * 0.62 * (0.4 + 0.6 * f));\n      );\n    );\n    k += 1;\n  );\n);\n\nfunction v_fountain() local(k, p, x, y, f, n, a, v, b)\n(\n  vis_new ? ( part_clear(); jet_acc = 0; );\n  jet_acc += dm * (12 + 330 * av_lev);\n  jet_acc > 40 ? jet_acc = 40;\n  while (jet_acc >= 1) (\n    jet_acc -= 1;\n    b = rnd();                        // which band this drop is\n    v = band_at(b);\n    a = (rnd() - 0.5) * (0.28 + 0.55 * av_hi);\n    n = 1.05 + 1.15 * v + 0.35 * env_lo;\n    part_add((rnd() - 0.5) * 0.05, 0.92, n * sin(a), -n * cos(a), 0.15 + 0.85 * v, 0.5 + 0.9 * (1 - b), 2.4, 0);\n  );\n  k = 0;\n  while (k < PN) (\n    p = PART + k * PW;\n    p[0] > 0 ? (\n      p[0] -= dm;\n      p[4] += 1.55 * dm;\n      p[1] += p[3] * dm; p[2] += p[4] * dm;\n      // a drop that lands bounces once, small\n      p[2] > 0.94 && p[4] > 0 ? ( p[8] < 1 ? ( p[8] = 1; p[4] *= -0.28; p[3] *= 0.7; p[2] = 0.94; ) : p[0] = 0; );\n      x = vcx + p[1] * vr; y = vcy + p[2] * vr;\n      f = min(1, p[0]);\n      pc(p[5], 0.9 * f);\n      ln(x, y, x - p[3] * vr * 0.03, y - p[4] * vr * 0.03, max(1, vu * 0.75 * p[6]));\n    );\n    k += 1;\n  );\n  pc(0.35 + 0.65 * env_lo, 0.8);\n  gfx_rect(vcx - vr * (0.12 + 0.05 * env_lo), vcy + vr * 0.94, vr * (0.24 + 0.1 * env_lo), vu * 1.6);\n);\n\nfunction v_stars() local(k, p, z, x, y, x2, y2, sp, n, f, q)\n(\n  n = 320;\n  vis_new ? (\n    k = 0;\n    while (k < n) ( p = STATE + 4 * k; p[0] = (rnd() - 0.5) * 2.6; p[1] = (rnd() - 0.5) * 2; p[2] = 0.05 + rnd() * 0.95; p[3] = rnd(); k += 1; );\n    star_speed = 0.1;\n  );\n  star_speed += (0.06 + 0.75 * av_lev + 0.9 * env_lo - star_speed) * ease(0.12);\n  sp = star_speed;\n  glow(vcx, vcy, vr * (0.12 + 0.25 * av_lo), 0.6, 0.3 + 0.6 * env_lo);\n  k = 0;\n  while (k < n) (\n    p = STATE + 4 * k;\n    p[2] -= sp * dm;\n    z = p[2];\n    z < 0.04 ? ( p[0] = (rnd() - 0.5) * 2.6; p[1] = (rnd() - 0.5) * 2; p[2] = 1; z = 1; );\n    q = vw * 0.32;\n    x = vcx + p[0] / z * q; y = vcy + p[1] / z * q;\n    f = z + 0.02 + sp * 0.06;\n    x2 = vcx + p[0] / f * q; y2 = vcy + p[1] / f * q;\n    x > vx && x < vx + vw && y > vy && y < vy + vh ? (\n      f = (1 - z) ^ 0.7;\n      pc(0.3 + 0.7 * band_at(p[3]) * f + 0.2 * f, min(1, 0.2 + f));\n      ln(x2, y2, x, y, max(1, vu * 0.7 * f));\n      dot(x, y, vu * 0.38 * f + 0.3);\n    ) : z < 0.5 ? p[2] = 0;\n    k += 1;\n  );\n);\n\n// An ellipse drawn as an outline.\nfunction oval(x, y, rx, ry, n) local(k, a, ex, ey, fx1, fy1)\n(\n  k = 0;\n  while (k <= n) (\n    a = k / n * 2 * $pi; ex = x + rx * cos(a); ey = y + ry * sin(a);\n    k > 0 ? gfx_line(fx1, fy1, ex, ey, 1);\n    fx1 = ex; fy1 = ey; k += 1;\n  );\n);\n\nfunction v_rain() local(k, p, x, y, half, f)\n(\n  vis_new ? ( part_clear(); rain_acc = 0; );\n  half = vw / vr / 2;\n  rain_acc += dm * (10 + 90 * av_lev + 170 * av_hi);\n  rain_acc > 25 ? rain_acc = 25;\n  while (rain_acc >= 1) (\n    rain_acc -= 1;\n    k = rnd();\n    // 9: where on the water it lands\n    p = part_add((rnd() - 0.5) * 2.1 * half, -1.1, 0.06, 1.7 + 0.9 * k, 0.25 + 0.6 * band_at(rnd()), 0.4 + 0.7 * k, 3, 0);\n    p[9] = 0.42 + 0.55 * k;\n  );\n  hit_lo ? ( p = part_add((rnd() - 0.5) * 1.5 * half, 0.5 + 0.35 * rnd(), 0, 0, 0.95, 2.6 + 2 * env_lo, 1.5, 3); );\n  hexa(C_BEAT, 0.5); gfx_rect(vx, vcy + vr * 0.36, vw, vy + vh - vcy - vr * 0.36);\n  k = 0;\n  while (k < PN) (\n    p = PART + k * PW;\n    p[0] > 0 ? (\n      p[0] -= dm;\n      x = vcx + p[1] * vr;\n      p[8] == 0 ? (\n        p[1] += p[3] * dm; p[2] += p[4] * dm;\n        y = vcy + p[2] * vr;\n        pc(p[5], 0.55 + 0.35 * p[6]);\n        ln(x, y, x - p[3] * vr * 0.06, y - p[4] * vr * 0.06, max(1, vu * 0.4 * p[6]));\n        p[2] >= p[9] ? ( p[8] = 3; p[2] = p[9]; p[0] = 0.8; p[7] = 0.8; );\n      ) : (\n        f = 1 - clamp(p[0] / p[7], 0, 1);\n        y = vcy + p[2] * vr;\n        pc(p[5], (1 - f) * 0.9);\n        oval(x, y, vu * (1 + 9 * f) * p[6], vu * (0.35 + 3 * f) * p[6], p[6] > 2 ? 32 : 14);\n        p[6] > 2 ? oval(x, y, vu * (0.5 + 6 * f) * p[6], vu * (0.2 + 2 * f) * p[6], 24);\n      );\n    );\n    k += 1;\n  );\n);\n\nfunction v_constellation() local(k, j, p, q, n, d, half, reach, v)\n(\n  n = 72; half = vw / vr / 2;\n  vis_new ? (\n    k = 0;\n    while (k < n) (\n      p = STATE + 8 * k;\n      p[0] = (rnd() - 0.5) * 2 * half; p[1] = (rnd() - 0.5) * 2; p[2] = rnd() * 2 * $pi; p[3] = 0.4 + rnd(); p[4] = k / n;\n      k += 1;\n    );\n  );\n  reach = 0.3 + 0.14 * av_lev + 0.06 * env_lo;\n  k = 0;\n  while (k < n) (\n    p = STATE + 8 * k;\n    v = band_at(p[4]);\n    p[2] += (sin(tt * 0.7 * p[3] + k) * 0.9) * dm;\n    d = (0.05 + 0.32 * v + 0.2 * env_lo) * dm;\n    p[0] += cos(p[2]) * d; p[1] += sin(p[2]) * d;\n    abs(p[0]) > half * 1.02 ? p[0] *= -0.98;\n    abs(p[1]) > 1.02 ? p[1] *= -0.98;\n    p[5] = vcx + p[0] * vr; p[6] = vcy + p[1] * vr; p[7] = v;\n    k += 1;\n  );\n  k = 0;\n  while (k < n) (\n    p = STATE + 8 * k; j = k + 1;\n    while (j < n) (\n      q = STATE + 8 * j;\n      abs(p[0] - q[0]) < reach && abs(p[1] - q[1]) < reach ? (\n        d = sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1])) / reach;\n        d < 1 ? ( pc(0.2 + 0.8 * max(p[7], q[7]), (1 - d) * 0.9); ln(p[5], p[6], q[5], q[6], max(1, vu * 0.5 * (1 - d))); );\n      );\n      j += 1;\n    );\n    k += 1;\n  );\n  k = 0;\n  while (k < n) (\n    p = STATE + 8 * k; v = p[7];\n    pc(0.3 + 0.7 * v, 0.16); gfx_circle(p[5], p[6], vu * (1.6 + 4.5 * v), 1, 1);\n    pc(0.35 + 0.65 * v, 1); dot(p[5], p[6], vu * (0.5 + 1.5 * v));\n    k += 1;\n  );\n);\n\n// ================================================================ Shapes ==\n\nfunction v_tunnel() local(j, k, n, z, f, a, rr, row, x, y, px1, py1, ox, oy, rings, v)\n(\n  rings = 26; n = 36;\n  vis_new ? tun_at = 0;\n  tun_at += dm * (1.2 + 5 * av_lev + 5 * env_lo);\n  f = tun_at - floor(tun_at);\n  j = rings - 1;\n  while (j >= 0) (\n    z = (j + 1 - f) * 0.42 + 0.1;\n    row = hist_row(min(HN - 1, j * 3));\n    rr = vr * 0.95 / z;\n    // the far end sways\n    ox = vcx + sin(tt * 0.45) * vr * 0.35 * (1 - 1 / (1 + z * 0.35));\n    oy = vcy + cos(tt * 0.33) * vr * 0.25 * (1 - 1 / (1 + z * 0.35));\n    rr < vw * 1.4 ? (\n      k = 0;\n      while (k <= n) (\n        v = row[floor(abs((k % n) / n - 0.5) * 2 * 54)];\n        a = k / n * 2 * $pi + tt * 0.1 + floor(tun_at + j) * 0.09 + $pi / 2;\n        x = rr * (0.8 + 0.5 * v ^ 1.4); y = oy + x * sin(a); x = ox + x * cos(a);\n        k > 0 ? (\n          pc(0.15 + 0.85 * v, clamp((rings - j) / rings, 0, 1) ^ 1.2 * min(1, z * 1.6));\n          ln(px1, py1, x, y, clamp(vu * 1.5 / z, 1, vu * 1.6));\n        );\n        px1 = x; py1 = y; k += 1;\n      );\n    );\n    j -= 1;\n  );\n);\n\nfunction v_kaleidoscope() local(j, k, m, n, a1, a2, a3, r1, r2, r3, c, q, x1, y1, x2, y2, x3, y3, v, sg, a)\n(\n  n = 10; k = 0;\n  kal_turn += dm * (0.08 + 0.35 * av_md);\n  while (k < n) (\n    v = band_at(k / n);\n    // a triangle inside one wedge, wandering\n    a1 = ($pi / 8) * (0.5 + 0.5 * sin(tt * (0.23 + k * 0.031) + k * 1.7));\n    a2 = ($pi / 8) * (0.5 + 0.5 * sin(tt * (0.31 + k * 0.023) + k * 2.9));\n    a3 = ($pi / 8) * (0.5 + 0.5 * cos(tt * (0.19 + k * 0.027) + k * 0.8));\n    r1 = vr * (0.12 + 0.1 * k * (0.7 + 0.3 * sin(tt * 0.2 + k)));\n    r2 = r1 + vr * (0.08 + 0.34 * v);\n    r3 = r1 + vr * (0.03 + 0.2 * v + 0.12 * env_lo) * (1 + sin(tt * 0.5 + k));\n    pc(0.12 + 0.88 * (0.35 * (k % 3) / 2 + 0.65 * v), 0.3 + 0.5 * v);\n    j = 0;\n    while (j < 16) (\n      sg = (j % 2) ? -1 : 1;\n      a = floor(j / 2) * $pi / 4 + kal_turn;\n      c = a + sg * a1; q = a + sg * a2; m = a + sg * a3;\n      x1 = vcx + r1 * cos(c); y1 = vcy + r1 * sin(c);\n      x2 = vcx + r2 * cos(q); y2 = vcy + r2 * sin(q);\n      x3 = vcx + r3 * cos(m); y3 = vcy + r3 * sin(m);\n      gfx_triangle(x1, y1, x2, y2, x3, y3);\n      gfx_line(x1, y1, x2, y2, 1); gfx_line(x2, y2, x3, y3, 1); gfx_line(x3, y3, x1, y1, 1);\n      j += 1;\n    );\n    k += 1;\n  );\n  pc(0.6 + 0.4 * env_lo, 1); gfx_circle(vcx, vcy, vr * (0.03 + 0.06 * av_lo + 0.05 * env_lo), 1, 1);\n);\n\nfunction cry_face(a, b, c) local(e) ( e = STATE + 200 + 3 * cry_n; e[0] = a; e[1] = b; e[2] = c; cry_n += 1; );\nfunction cry_vert(k, x, y, z) local(e, d) ( e = STATE + 3 * k; d = sqrt(x * x + y * y + z * z); e[0] = x / d; e[1] = y / d; e[2] = z / d; );\n\nfunction v_crystal() local(g, k, e, p, x, y, z, ca, sa, cb, sb, v, a, b, c, nx, ny, nz, d, sz)\n(\n  vis_new ? (\n    g = 1.618034; cry_n = 0;\n    cry_vert(0, -1, g, 0); cry_vert(1, 1, g, 0); cry_vert(2, -1, -g, 0); cry_vert(3, 1, -g, 0);\n    cry_vert(4, 0, -1, g); cry_vert(5, 0, 1, g); cry_vert(6, 0, -1, -g); cry_vert(7, 0, 1, -g);\n    cry_vert(8, g, 0, -1); cry_vert(9, g, 0, 1); cry_vert(10, -g, 0, -1); cry_vert(11, -g, 0, 1);\n    cry_face(0, 11, 5); cry_face(0, 5, 1); cry_face(0, 1, 7); cry_face(0, 7, 10); cry_face(0, 10, 11);\n    cry_face(1, 5, 9); cry_face(5, 11, 4); cry_face(11, 10, 2); cry_face(10, 7, 6); cry_face(7, 1, 8);\n    cry_face(3, 9, 4); cry_face(3, 4, 2); cry_face(3, 2, 6); cry_face(3, 6, 8); cry_face(3, 8, 9);\n    cry_face(4, 9, 5); cry_face(2, 4, 11); cry_face(6, 2, 10); cry_face(8, 6, 7); cry_face(9, 8, 1);\n    cry_a = 0; cry_b = 0;\n  );\n  cry_a += dm * (0.3 + 0.9 * av_md); cry_b += dm * (0.21 + 0.5 * av_lo);\n  ca = cos(cry_a); sa = sin(cry_a); cb = cos(cry_b); sb = sin(cry_b);\n  sz = vr * (0.5 + 0.12 * env_lo + 0.08 * av_lev);\n  glow(vcx, vcy, sz * 1.55, 0.55, 0.25 + 0.5 * env_lo);\n  // each corner turned, and pushed out by its own band\n  k = 0;\n  while (k < 12) (\n    e = STATE + 3 * k; p = STATE + 100 + 4 * k;\n    v = 1 + 0.75 * band_at(k / 11) ^ 1.6;\n    x = e[0] * ca + e[2] * sa; z = e[2] * ca - e[0] * sa;\n    y = e[1] * cb - z * sb; z = z * cb + e[1] * sb;\n    d = 1 / (1 - z * v * 0.22);\n    p[0] = vcx + x * v * sz * d; p[1] = vcy + y * v * sz * d; p[2] = z * v; p[3] = v;\n    k += 1;\n  );\n  // far faces first as lines, then the near ones filled\n  g = 0;\n  while (g < 2) (\n    k = 0;\n    while (k < 20) (\n      e = STATE + 200 + 3 * k;\n      a = STATE + 100 + 4 * e[0]; b = STATE + 100 + 4 * e[1]; c = STATE + 100 + 4 * e[2];\n      nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);\n      d = (a[2] + b[2] + c[2]) / 3;\n      g == 0 && d < 0 ? (\n        pc(0.3, 0.45);\n        gfx_line(a[0], a[1], b[0], b[1], 1); gfx_line(b[0], b[1], c[0], c[1], 1); gfx_line(c[0], c[1], a[0], a[1], 1);\n      );\n      g == 1 && d >= 0 ? (\n        v = (a[3] + b[3] + c[3]) / 3 - 1;\n        pc(clamp(0.12 + 0.35 * d + v * 1.1 + 0.15 * env_lo, 0, 1), 0.3 + 0.35 * d);\n        gfx_triangle(a[0], a[1], b[0], b[1], c[0], c[1]);\n        pc(0.65 + 0.35 * env_lo, 0.5 + 0.5 * d);\n        ln(a[0], a[1], b[0], b[1], vu * 0.5); ln(b[0], b[1], c[0], c[1], vu * 0.5); ln(c[0], c[1], a[0], a[1], vu * 0.5);\n      );\n      k += 1;\n    );\n    g += 1;\n  );\n);\n\nfunction v_spirograph() local(k, n, a, x, y, px1, py1, w1, w2, w3, r1, r2, r3, q)\n(\n  vis_new ? ( spi_a = 5; spi_b = 13; spi_wa = 5; spi_wb = 13; );\n  // a strong hit changes the gears; the drawing glides to the new ones\n  hit_lo && env_lo > 0.6 && spi_wait <= 0 ? ( spi_wa = 3 + floor(rnd() * 7); spi_wb = 8 + floor(rnd() * 14); spi_wait = 4; );\n  spi_wait -= dm;\n  spi_a += (spi_wa - spi_a) * ease(0.5); spi_b += (spi_wb - spi_b) * ease(0.5);\n  r1 = 0.42 + 0.12 * env_lo; r2 = 0.12 + 0.36 * av_lo; r3 = 0.05 + 0.3 * av_md + 0.1 * av_hi;\n  q = vr * 0.95 / max(1, r1 + r2 + r3);\n  n = 900; k = 0;\n  while (k <= n) (\n    a = k / n * 2 * $pi;\n    w1 = a + tt * 0.1; w2 = -a * spi_a + tt * 0.37; w3 = a * spi_b - tt * 0.6;\n    x = vcx + q * (r1 * cos(w1) + r2 * cos(w2) + r3 * cos(w3));\n    y = vcy + q * (r1 * sin(w1) + r2 * sin(w2) + r3 * sin(w3));\n    k > 0 ? (\n      pc(0.25 + 0.75 * (0.5 + 0.5 * sin(a * 3 + tt)) * (0.35 + av_lev), 0.85);\n      ln(px1, py1, x, y, max(1.7, vu * (0.3 + 0.5 * av_lev)));\n    );\n    px1 = x; py1 = y; k += 1;\n  );\n);\n\nfunction petal(a, r0, r1, wide) local(k, u, w, x1, y1, x2, y2, ox1, oy1, ox2, oy2, c, q, r)\n(\n  c = cos(a); q = sin(a); k = 0;\n  while (k <= 8) (\n    u = k / 8; r = r0 + (r1 - r0) * u;\n    w = wide * sin($pi * u ^ 0.75);\n    x1 = vcx + r * c - w * q; y1 = vcy + r * q + w * c;\n    x2 = vcx + r * c + w * q; y2 = vcy + r * q - w * c;\n    k > 0 ? ( quad(ox1, oy1, x1, y1, x2, y2, ox2, oy2); gfx_line(ox1, oy1, x1, y1, 1); gfx_line(ox2, oy2, x2, y2, 1); );\n    ox1 = x1; oy1 = y1; ox2 = x2; oy2 = y2; k += 1;\n  );\n);\n\nfunction v_flower() local(j, k, n, v, a, r1)\n(\n  flo_turn += dm * (0.06 + 0.25 * av_lev);\n  j = 4;\n  while (j >= 0) (\n    n = 8 + 2 * j; k = 0;\n    while (k < n) (\n      // the outer petals are the low bands, the inner ones the high; both sides alike\n      v = band_at(((4 - j) + abs(k / n - 0.5) * 2) / 5);\n      a = k / n * 2 * $pi + flo_turn * (j % 2 ? -1 : 1) - $pi / 2 + j * 0.2;\n      r1 = vr * (0.17 + j * 0.12 + v * 0.3 + 0.05 * env_lo);\n      hexa(C_ROLL, 0.35); petal(a, vr * 0.05, r1 + vu, vr * (0.05 + 0.016 * j) * (0.8 + v) + vu * 0.7);\n      pc(0.1 + 0.62 * v + 0.07 * (4 - j), 0.75); petal(a, vr * 0.05, r1, vr * (0.05 + 0.016 * j) * (0.8 + v));\n      k += 1;\n    );\n    j -= 1;\n  );\n  pc(0.75 + 0.25 * env_lo, 1); gfx_circle(vcx, vcy, vr * (0.07 + 0.05 * env_lo), 1, 1);\n);\n\n// ================================================================ Scenes ==\n\nfunction sky_stars(n, bottom) local(k, v)\n(\n  k = 0;\n  while (k < n) (\n    v = 0.25 + 0.5 * hash(k + 900) + 0.5 * env_hi * (hash(k + 77) > 0.6);\n    hexa(C_RING, v * (0.6 + 0.4 * sin(tt * (1 + hash(k)) + k)));\n    dot(vx + hash(k + 300) * vw, vy + hash(k + 500) * (bottom - vy), max(0.5, vu * (0.12 + 0.18 * hash(k + 40))));\n    k += 1;\n  );\n);\n\nfunction v_city() local(j, k, n, x, w, h, v, cols, rows, a, b, ground, m)\n(\n  ground = vy + vh * 0.93;\n  sky_stars(70, vy + vh * 0.6);\n  glow(vx + vw * 0.8, vy + vh * 0.2, vr * 0.24, 0.7, 0.25 + 0.4 * env_lo);\n  pc(0.62, 1); gfx_circle(vx + vw * 0.8, vy + vh * 0.2, vr * 0.09, 1, 1);\n  // a far row, then the near one\n  n = 26; w = vw / n; k = 0;\n  while (k < n) (\n    h = vh * (0.18 + 0.2 * hash(k + 20) + 0.25 * band_at(1 - k / n));\n    hexa(C_BEAT, 1); gfx_rect(vx + k * w, ground - h, w + 1, h);\n    k += 1;\n  );\n  n = 18; w = vw / n; k = 0;\n  while (k < n) (\n    v = band_at(k / (n - 1));\n    h = vh * (0.12 + 0.08 * hash(k + 3) + 0.62 * v);\n    x = vx + k * w + w * 0.06;\n    hexa(C_GROUND, 1); gfx_rect(x, ground - h, w * 0.88, h);\n    pc(0.2 + 0.8 * v, 1); gfx_rect(x, ground - h, w * 0.88, max(1, vu * 0.7));\n    cols = 4; a = w * 0.88 / (cols + 0.5); rows = floor(h / (vu * 4.6)); j = 0;\n    while (j < rows) (\n      b = 0;\n      while (b < cols) (\n        // a window's light goes on and off slowly, more of them when it's loud\n        m = hash(k * 131 + j * 17 + b * 7 + floor(tt * 0.35 + hash(k + j * 9 + b) * 5) * 3);\n        m < 0.16 + 0.7 * av_lev ? pc(0.45 + 0.55 * m + 0.3 * env_hi, 0.95) : hexa(C_SUNKEN, 1);\n        gfx_rect(x + a * 0.4 + b * a, ground - h + vu * 2.6 + j * vu * 4.6, a * 0.65, vu * 2.6);\n        b += 1;\n      );\n      j += 1;\n    );\n    k += 1;\n  );\n  hexa(C_RULE, 1); gfx_rect(vx, ground, vw, max(1, vu * 0.5));\n  // the road, its lights passing in time\n  k = 0; n = 12;\n  while (k < n) (\n    a = (k + (beat_now / 4 - floor(beat_now / 4))) / n;\n    pc(0.55 + 0.45 * env_lo, 0.9); gfx_rect(vx + a * vw, ground + vh * 0.035, vw * 0.03, max(1, vu * 0.6));\n    k += 1;\n  );\n);\n\nfunction v_drive() local(k, j, n, y, hz, r, w, x, v, px1, py1, a, h)\n(\n  hz = vy + vh * 0.58; r = vr * (0.52 + 0.05 * env_lo);\n  sky_stars(60, hz);\n  glow(vcx, hz - r * 0.35, r * 1.5, 0.6, 0.18 + 0.4 * env_lo);\n  // the sun, in slices that thin toward the horizon\n  n = 44; k = 0;\n  while (k < n) (\n    y = -1 + (k + 0.5) / n * 1.35;\n    w = y > -1 && y < 1 ? r * sqrt(1 - y * y) : 0;\n    h = r * 1.35 / n;\n    a = k < 18 ? 1 : 1 - (k - 18) / 30;\n    (k < 18 || k % 4 != 0) ? ( pc(1 - 0.75 * k / n, 1); gfx_rect(vcx - w, hz - r * 0.35 + y * r, 2 * w, k < 18 ? h + 1 : h * a + 1); );\n    k += 1;\n  );\n  // hills each side, from the bands\n  n = 64; k = 0;\n  while (k <= n) (\n    a = abs(k / n - 0.5) * 2;\n    v = band_at(1 - a);\n    x = vx + k / n * vw;\n    y = hz - vh * (a ^ 1.5) * (0.05 + 0.3 * v + 0.05 * hash(k));\n    k > 0 ? (\n      hexa(C_BAR, 1); quad(px1, py1, x, y, x, hz + 1, px1, hz + 1);\n      pc(0.3 + 0.7 * v, 1); ln(px1, py1, x, y, max(1, vu * 0.5));\n    );\n    px1 = x; py1 = y; k += 1;\n  );\n  hexa(C_ROLL, 1); gfx_rect(vx, hz, vw, vy + vh - hz + 1);\n  // the road: lines coming, one a beat\n  vis_new ? drv_at = 0;\n  drv_at += dm * (song_on ? tempo_now / 60 : 1 + 2 * av_lev);\n  k = 0; n = 14;\n  while (k < n) (\n    a = k + 1 - (drv_at - floor(drv_at));\n    y = hz + (vh * 0.42) / (a * 0.55 + 0.45);\n    y < vy + vh ? ( pc(0.4 + 0.6 * env_lo, clamp(1.1 - a / n, 0, 1)); ln(vx, y, vx + vw, y, clamp(vu * 0.9 / a, 1, vu)); );\n    k += 1;\n  );\n  k = -12;\n  while (k <= 12) (\n    pc(0.35 + 0.4 * env_lo, 0.65);\n    gfx_line(vcx + k * vw * 0.035, hz, vcx + k * vw * 0.24, vy + vh, 1);\n    k += 1;\n  );\n  pc(0.9, 1); gfx_rect(vx, hz - 1, vw, max(1, vu * 0.4));\n);\n\nfunction v_ocean() local(j, k, n, x, y, px1, py1, base, amp, v, a, hz, mr)\n(\n  hz = vy + vh * 0.42; mr = vr * (0.2 + 0.03 * env_lo);\n  sky_stars(60, hz);\n  glow(vcx + vw * 0.18, vy + vh * 0.22, mr * 2.2, 0.8, 0.22 + 0.4 * env_lo);\n  pc(0.8, 1); gfx_circle(vcx + vw * 0.18, vy + vh * 0.22, mr, 1, 1);\n  j = 0;\n  while (j < 7) (\n    v = band_at(1 - j / 6);                      // far water the highs, near water the bass\n    base = hz + vh * (0.03 + 0.09 * j);\n    amp = vh * (0.006 + 0.012 * j) * (0.5 + 2.6 * v) ;\n    n = 72; k = 0;\n    while (k <= n) (\n      a = k / n * vw / vr;\n      x = vx + k / n * vw;\n      y = base - amp * (sin(a * (7 - j * 0.6) + tt * (0.7 + j * 0.12) + j * 2) + 0.5 * sin(a * (13 - j) - tt * (0.9 + j * 0.07) + j) + 0.25 * sin(a * 23 + tt * 2 + j * 5) * av_hi * 2);\n      k > 0 ? (\n        hexa(C_ROLL, 1); quad(px1, py1, x, y, x, base + vh * 0.3, px1, base + vh * 0.3);\n        pc(0.08 + 0.1 * j + 0.25 * v, 0.42); quad(px1, py1, x, y, x, base + vh * 0.3, px1, base + vh * 0.3);\n        pc(0.3 + 0.7 * v, 0.9); ln(px1, py1, x, y, max(1, vu * (0.2 + 0.09 * j)));\n      );\n      px1 = x; py1 = y; k += 1;\n    );\n    j += 1;\n  );\n  // the moon on the water\n  k = 0;\n  while (k < 16) (\n    a = mr * (0.35 + 0.8 * hash(k + 9)) * (0.6 + 0.4 * sin(tt * 2 + k * 1.9)) * (0.6 + 0.8 * av_lev);\n    y = hz + vh * (0.05 + 0.52 * k / 16);\n    pc(0.8, 0.55 * (1 - k / 20)); gfx_rect(vcx + vw * 0.18 - a + sin(tt + k) * vu, y, 2 * a, max(1, vu * 0.6));\n    k += 1;\n  );\n);\n\n// A bolt: its points kept in STATE, 0 its age, 1 its strength, 2 how many, 3 its colour, then x, y.\nfunction bolt_make(b, power) local(k, x, y, n)\n(\n  n = 26; b[0] = 0.0001; b[1] = power; b[2] = n; b[3] = 0.8 + 0.2 * rnd();\n  x = (rnd() - 0.5) * vw / vr * 0.8; y = -0.68; k = 0;\n  while (k < n) (\n    b[8 + 2 * k] = x; b[9 + 2 * k] = y;\n    x += (rnd() - 0.5) * 0.17; y += 1.56 / n;\n    k += 1;\n  );\n  // two branches: where they leave, and which way\n  b[4] = 5 + floor(rnd() * 8); b[5] = rnd() < 0.5 ? -1 : 1; b[6] = 12 + floor(rnd() * 8); b[7] = rnd();\n);\nfunction bolt_branch(b, from, way, f) local(k, x, y, x2, y2, p)\n(\n  p = b + 8 + 2 * from; x = p[0]; y = p[1]; k = 0;\n  while (k < 8) (\n    x2 = x + way * (0.02 + 0.06 * hash(b[7] * 99 + k + from)); y2 = y + 0.045;\n    pc(b[3], f * (1 - k / 9)); ln(vcx + x * vr, vcy + y * vr, vcx + x2 * vr, vcy + y2 * vr, vu * 0.45 * b[1]);\n    x = x2; y = y2; k += 1;\n  );\n);\nfunction v_lightning() local(k, j, b, f, x1, y1, x2, y2, v, w)\n(\n  vis_new ? ( memset(STATE, 0, 512); bolt_at = 0; bolt_wait = 0; );\n  bolt_wait -= dt;\n  (hit_lo || hit_md) && bolt_wait <= 0 ? (\n    bolt_make(STATE + 80 * bolt_at, max(env_lo, env_md));\n    bolt_at = (bolt_at + 1) % 5;\n    bolt_wait = calm ? 1.2 : 0.36;               // never three a second\n  );\n  k = 0;\n  while (k < 5) (\n    b = STATE + 80 * k;\n    b[0] > 0 ? (\n      b[0] += dt;\n      f = 1 - b[0] / 0.9;\n      f <= 0 ? b[0] = 0 : (\n        f = f ^ 1.4; j = 1;\n        // where it strikes\n        x1 = vcx + b[8 + 2 * (b[2] - 1)] * vr; y1 = vcy + vr * 0.86;\n        pc(b[3], 0.5 * f); oval(x1, y1, vr * 0.34 * (1.15 - f), vr * 0.05 * (1.15 - f), 28);\n        while (j < b[2]) (\n          x1 = vcx + b[6 + 2 * j] * vr; y1 = vcy + b[7 + 2 * j] * vr;\n          x2 = vcx + b[8 + 2 * j] * vr; y2 = vcy + b[9 + 2 * j] * vr;\n          pc(b[3], f * 0.13); ln(x1, y1, x2, y2, vu * 7 * b[1]);\n          pc(b[3], f * 0.3); ln(x1, y1, x2, y2, vu * 2.6 * b[1]);\n          pc(1, f); ln(x1, y1, x2, y2, vu * 0.9 * b[1]);\n          j += 1;\n        );\n        bolt_branch(b, b[4], b[5], f); bolt_branch(b, b[6], -b[5], f);\n      );\n    );\n    k += 1;\n  );\n  // the clouds, swelling with the bands\n  k = 0;\n  while (k < 46) (\n    v = band_at((k % 23) / 22);\n    w = vr * (0.13 + 0.07 * hash(k) + 0.11 * v);\n    x1 = vx + ((k % 23) + 0.5 * (k >= 23)) / 22 * vw + sin(tt * 0.3 + k) * vu * 1.5;\n    y1 = vy + vh * (k < 23 ? 0.03 : 0.1) + hash(k + 60) * vh * 0.05;\n    k >= 23 ? pc(0.1 + 0.35 * v + 0.3 * max(env_lo, env_md) * v, 0.55) : hexa(C_RULE, 0.8);\n    gfx_circle(x1, y1, w, 1, 1);\n    k += 1;\n  );\n  hexa(C_BEAT, 1); gfx_rect(vx, vcy + vr * 0.9, vw, vy + vh - vcy - vr * 0.9 + 1);\n);\n\nfunction v_aurora() local(j, k, m, n, x, y, w, v, h, a, u, t, v2, u2, px1, py1)\n(\n  sky_stars(110, vy + vh * 0.95);\n  j = 0;\n  while (j < 3) (\n    n = 84; w = vw / n; k = 0;\n    while (k < n) (\n      u = k / n;\n      v = band_at(0.08 + 0.3 * j + 0.28 * (0.5 + 0.5 * sin(u * 7 + tt * 0.22 + j * 2)));\n      y = vy + vh * (0.62 + 0.06 * j) + vh * (0.1 * sin(u * 5 + tt * (0.25 + 0.06 * j) + j * 2.1) + 0.045 * sin(u * 13 - tt * 0.42 + j));\n      h = vh * (0.1 + 0.52 * v) * (0.72 + 0.28 * sin(u * 31 + tt * 0.9 + j * 3));\n      x = vx + k * w; m = 0;\n      while (m < 9) (\n        a = m / 9; t = (1 - a) ^ 1.6;\n        pc(clamp(0.95 - a * 0.85 - j * 0.12, 0, 1), t * (0.12 + 0.6 * v));\n        v2 = floor(y - h * (m + 1) / 9); u2 = floor(y - h * m / 9);\n        gfx_rect(floor(x), v2, floor(x + w) - floor(x), u2 - v2);\n        m += 1;\n      );\n      k += 1;\n    );\n    j += 1;\n  );\n  // hills\n  hexa(C_BAR, 1);\n  k = 0; n = 60;\n  while (k <= n) (\n    x = vx + k / n * vw;\n    y = vy + vh - vh * (0.07 + 0.03 * sin(k * 0.21) + 0.02 * sin(k * 0.53 + 2));\n    k > 0 ? quad(px1, py1, x, y, x, vy + vh + 1, px1, vy + vh + 1);\n    px1 = x; py1 = y; k += 1;\n  );\n);\n\n// ============================================================ the whole set ==\n\nVN = 25;\n\nfunction vis_draw(v)\n(\n  v < 5 ? ( v == 0 ? v_oscilloscope() : v == 1 ? v_twin() : v == 2 ? v_stereo() : v == 3 ? v_ring() : v_ridges(); ) :\n  v < 10 ? ( v == 5 ? v_bars() : v == 6 ? v_radial() : v == 7 ? v_waterfall() : v == 8 ? v_mountains() : v_notes(); ) :\n  v < 15 ? ( v == 10 ? v_fireworks() : v == 11 ? v_fountain() : v == 12 ? v_stars() : v == 13 ? v_rain() : v_constellation(); ) :\n  v < 20 ? ( v == 15 ? v_tunnel() : v == 16 ? v_kaleidoscope() : v == 17 ? v_crystal() : v == 18 ? v_spirograph() : v_flower(); ) :\n  ( v == 20 ? v_city() : v == 21 ? v_drive() : v == 22 ? v_ocean() : v == 23 ? v_lightning() : v_aurora(); );\n  gfx_a = 1;\n);\n\nfunction vis_name(v)\n(\n  v < 5 ? ( v == 0 ? \"Oscilloscope\" : v == 1 ? \"Twin Waves\" : v == 2 ? \"Stereo Scope\" : v == 3 ? \"Wave Ring\" : \"Ridgelines\"; ) :\n  v < 10 ? ( v == 5 ? \"Bars\" : v == 6 ? \"Radial Bars\" : v == 7 ? \"Waterfall\" : v == 8 ? \"Mountains\" : \"Note Wheel\"; ) :\n  v < 15 ? ( v == 10 ? \"Fireworks\" : v == 11 ? \"Fountain\" : v == 12 ? \"Starfield\" : v == 13 ? \"Rain\" : \"Constellation\"; ) :\n  v < 20 ? ( v == 15 ? \"Tunnel\" : v == 16 ? \"Kaleidoscope\" : v == 17 ? \"Crystal\" : v == 18 ? \"Spirograph\" : \"Flower\"; ) :\n  ( v == 20 ? \"City\" : v == 21 ? \"Night Drive\" : v == 22 ? \"Ocean\" : v == 23 ? \"Lightning\" : \"Aurora\"; );\n);\n\n// What it shows, in a sentence: its tip, and the line under the canvas.\nfunction vis_hint(v)\n(\n  v < 5 ? (\n    v == 0 ? \"The sound\u00e2\u0080\u0099s wave itself, held still.\" :\n    v == 1 ? \"The last few seconds\u00e2\u0080\u0099 loudness, left above and right below.\" :\n    v == 2 ? \"Left against right: a tall shape is mono, a wide one is stereo.\" :\n    v == 3 ? \"The wave bent into rings around a bass drum\u00e2\u0080\u0099s pulse.\" :\n    \"The last few seconds of the spectrum as a stack of ridges, low notes in the middle.\";\n  ) : v < 10 ? (\n    v == 5 ? \"Low notes on the left, high on the right, with peaks that fall slowly.\" :\n    v == 6 ? \"The spectrum around a circle, low notes at the top.\" :\n    v == 7 ? \"The spectrum over time: low notes at the bottom, the newest on the right.\" :\n    v == 8 ? \"The spectrum as a landscape rolling away, low notes in the middle.\" :\n    \"How strongly each of the twelve notes sounds, whatever its octave.\";\n  ) : v < 15 ? (\n    v == 10 ? \"A rocket goes up on each strong beat.\" :\n    v == 11 ? \"Louder music throws the drops higher.\" :\n    v == 12 ? \"Flying through stars, faster when the music is loud.\" :\n    v == 13 ? \"High sounds make it rain; bass makes the big ripples.\" :\n    \"Each star listens to its own pitch, and joins its neighbors.\";\n  ) : v < 20 ? (\n    v == 15 ? \"Flying down a tunnel shaped by the spectrum as it was.\" :\n    v == 16 ? \"Ten triangles, each on its own pitch, mirrored sixteen times.\" :\n    v == 17 ? \"A turning crystal, each corner pushed out by its own pitch.\" :\n    v == 18 ? \"Three turning gears sized by low, middle and high; strong beats change them.\" :\n    \"Petals for every pitch, low ones outside and high ones inside.\";\n  ) : (\n    v == 20 ? \"Buildings as tall as each pitch is loud; more windows light as it gets louder.\" :\n    v == 21 ? \"A road that passes a line on every beat, between hills made of the spectrum.\" :\n    v == 22 ? \"Bass moves the near waves, high sounds the far ones.\" :\n    v == 23 ? \"A bolt on strong beats, from clouds that swell with the spectrum.\" :\n    \"Curtains of light, each following its own part of the spectrum.\";\n  );\n);\n\nfunction group_name(g) ( g == 0 ? \"Waves\" : g == 1 ? \"Spectrum\" : g == 2 ? \"Motion\" : g == 3 ? \"Shapes\" : \"Scenes\"; );\n"};

/* ---- kit/palette.js ---- */
/* The devices' colours in Live: after Ableton Live 8's default theme.
 *
 * The scheme is Starting Blocks' own experiment of 18 September 2026
 * (commit 2765b0a3, "theme the window after Live 8"): a neutral grey chrome
 * meant to sit quietly under brightly coloured clips, controls raised off it,
 * and one warm amber spent where Live spends its accent, on what is switched
 * on. It was built from the theme's described character, not Live's own
 * files, so it is a likeness, not a match.
 *
 * Two changes from that experiment, both for the family's rules (every word
 * 7:1 on what it sits on, ink on every button, marks and edges 3:1):
 *   - the chrome is #3E3E3E, a step darker than its #4A4A4A, because on
 *     #4A4A4A a secondary word cannot reach 7:1 and still look secondary;
 *   - buttons are a light grey with dark ink, as the house scheme's are,
 *     because light words on its #5E5E5E buttons reach only 5:1.
 * The greys are neutral (R = G = B), as Live's are: the house rule that
 * every grey leans blue is the yellow scheme's, and Live's look is not that.
 *
 * Palette.tone(r, g, b) is how the REAPER windows (the JSFX and Lua scripts,
 * drawn through gfx.js) take the scheme without a line of theirs changing:
 *   - the house scheme's own colours map one for one (HOUSE below), each
 *     chosen so the pairs the scripts rely on stay 7:1 for words and 3:1
 *     for edges;
 *   - the house yellow, and the shades the scripts make of it, become the
 *     amber, shaded the same way;
 *   - any other grey loses its tint at the same brightness, so a script
 *     with a palette of its own keeps every contrast it had;
 *   - every other colour (a material, an engine, a part) is left alone.
 */
var Palette = (function () {
  'use strict';
  var C = {
    ground: 0x3E3E3E,     // the chrome: Live 8's #4A4A4A, a step darker (see above)
    raised: 0x484848,     // a control that is off
    sunken: 0x2E2E2E,     // lists, fields, a roll or a page: Live 8's roll ground
    deep: 0x262626,       // a roll's own ground under a sunken frame
    popup: 0x333333,      // menus
    rule: 0x555555,       // separators: they group, they do not act
    edge: 0x8C8C8C,       // the edge of anything that acts: 3.2:1 on the chrome
    control: 0xB4B4B4,    // buttons, with ink on them
    controlHover: 0xC4C4C4,
    controlHeld: 0xAAAAAA,
    accent: 0xD7A93C,     // Live 8's warm amber: what is on
    accentHeld: 0xCDA139,  // held: ink on it still 7.2:1
    ink: 0x1A1A1A,        // words on a button, grey or amber; also a window's darkest ground
                          // (AutoCC paints its window in the ink), so words are 7:1 on it too
    text: 0xF0F0F0,       // 9.4:1 on the chrome
    label: 0xD8D8D8,      // 7.5:1
    dim: 0xD4D4D4,        // secondary words, 7.2:1
    mark: 0xA8A8A8,       // a mark that is not a word, or a control that is off
    note: 0xA8D8E8,       // Live 8's cool note colour, for a roll
    ring: 0xFAFAFA,       // the keyboard's place
    warn: 0xF0605A,       // a warning's mark, never its words: 3.3:1 on the chrome
    warnText: 0xFFC8C2    // a warning's words, 7.3:1
  };
  // The house scheme (HousePalette, every family repo's docs/COLOUR.md) to this one.
  var HOUSE = {
    0x111419: C.deep, 0x14171C: C.ink, 0x1A1D23: C.sunken, 0x1B1F25: C.popup, 0x1E2228: 0x343434,
    0x22262D: 0x363636, 0x23272E: C.ground, 0x2A2F37: C.raised, 0x3A404A: C.rule, 0x585F6B: 0x707070,
    0x646B77: 0x7A7A7A, 0x6D7581: C.edge, 0x8A919C: C.mark, 0x8F96A2: C.controlHeld, 0xA9AFBA: C.control,
    0xB0B6C0: C.dim, 0xB6BCC6: C.dim, 0xBFC5CE: C.label, 0xC0C6CF: C.controlHover, 0xDDE1E7: C.text,
    0xF2F4F7: C.ring, 0xFFF200: C.accent, 0xD1C600: C.accentHeld, 0xFF9E96: C.warnText, 0xFFA6A0: C.warnText, 0xD2483F: C.warn
  };
  function rgb(hex, a) {
    return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255, a === undefined ? 1 : a];
  }
  function lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function unlin(l) { return l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055; }
  function luminance(r, g, b) { return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
  function contrast(a, b) {
    var la = luminance(a[0], a[1], a[2]), lb = luminance(b[0], b[1], b[2]);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  var AMBER = rgb(C.accent);
  // r, g, b from 0 to 1; returns [r, g, b].
  function tone(r, g, b) {
    r = clamp(r); g = clamp(g); b = clamp(b);
    var R = Math.round(r * 255), G = Math.round(g * 255), B = Math.round(b * 255);
    var hex = (R << 16) | (G << 8) | B;
    if (HOUSE[hex] !== undefined) { var t = rgb(HOUSE[hex]); return [t[0], t[1], t[2]]; }
    // The house yellow and its shades: lighter ones mix in white (blue rises
    // from 0), darker ones scale down (red and green fall together).
    if (R >= 120 && G >= 110 && Math.abs(R - G) <= 40 && B <= Math.min(R, G) - 90) {
      var w = B / 255, k = Math.max(R, G) / 255;
      return [0, 1, 2].map(function (i) { return clamp(AMBER[i] * k + (1 - AMBER[i] * k) * w); });
    }
    // A grey with a tint, from any palette: neutral at the same brightness.
    var hi = Math.max(R, G, B), lo = Math.min(R, G, B);
    if (hi - lo <= 28) { var n = unlin(luminance(r, g, b)); return [n, n, n]; }
    return [r, g, b];
  }
  return { C: C, HOUSE: HOUSE, rgb: rgb, tone: tone, luminance: luminance, contrast: contrast };
})();


/* ---- kit/runtime/jsfx.js ---- */
/* Middaw's JSFX runtime: the family's REAPER plug-ins, run unchanged.
 *
 * A JSFX file is a header (sliders, pins, imports) and sections of EEL2 code:
 * @init, @slider, @block, @sample, @serialize and @gfx. This file reads the
 * header, compiles the EEL2 in each section to JavaScript, and runs it the way
 * REAPER does: @init once, @slider when a slider moves, then for every block
 * @block once and @sample once per sample frame. MIDI arrives through
 * midirecv() and leaves through midisend() with its sample offset.
 *
 * @gfx is not run by default: Middaw draws each device's controls itself from
 * the sliders, so a device looks like the rest of the app. With
 * `{ gfx: true }` it is compiled too, and `runGfx(host, ...)` runs it: every
 * gfx_* call goes to the host, which draws (the Ableton devices' [v8ui]).
 *
 * Everything in EEL2 is a double. Variables live in one Float64Array, so the
 * generated code reads `v[12]`; memory (`buf[i]`) is EEL2's 8M words, given
 * out in 64k-word blocks only when written to, as EEL2 itself does.
 */
(function (NS) {
  'use strict';

  var EPS = 0.00001;
  var MAXLOOP = 1048576;
  var BLOCK = 65536, NBLOCKS = 128;

  // ------------------------------------------------------------ header ----
  function parseSliderLine(line) {
    var m = /^slider(\d+):(?:([A-Za-z_][\w.]*)=)?\s*([^<]*?)\s*<([^>]*)>(.*)$/.exec(line);
    if (!m) return null;
    var inner = m[4], enumNames = null;
    var em = /\{([^}]*)\}/.exec(inner);
    if (em) { enumNames = em[1].split(','); inner = inner.replace(em[0], ''); }
    var shape = null, sm = /:(log|sqr)(?:=([^,>]*))?/.exec(inner);
    if (sm) { shape = { kind: sm[1], value: sm[2] === undefined ? null : Number(sm[2]) }; inner = inner.replace(sm[0], ''); }
    var parts = inner.split(',').map(function (s) { return s.trim(); });
    var desc = m[5].trim();
    var hidden = desc[0] === '-';
    if (hidden) desc = desc.slice(1);
    return {
      index: Number(m[1]), variable: (m[2] || ('slider' + m[1])).toLowerCase(),
      def: Number(m[3]) || 0, min: Number(parts[0]) || 0, max: parts[1] === undefined ? 1 : Number(parts[1]),
      step: parts[2] === undefined || parts[2] === '' ? 0 : Number(parts[2]),
      names: enumNames, shape: shape, name: desc, hidden: hidden
    };
  }

  // A JSFX file and its imports -> header and sections.
  function parseFile(text, readImport) {
    var out = { desc: '', sliders: [], inPins: [], outPins: [], options: '', sections: {}, gfxSize: null };
    var order = ['init', 'slider', 'block', 'sample', 'serialize', 'gfx'];
    order.forEach(function (s) { out.sections[s] = []; });
    function take(src, isImport) {
      var lines = src.replace(/\r\n?/g, '\n').split('\n');
      var section = null, buf = [], startLine = 0;
      function flush() {
        if (section && out.sections[section]) out.sections[section].push({ code: buf.join('\n'), line: startLine });
        buf = [];
      }
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        var sm = /^@(\w+)(.*)$/.exec(line);
        if (sm) {
          flush();
          section = sm[1].toLowerCase();
          startLine = i + 2;
          if (section === 'gfx') {
            var sz = sm[2].trim().split(/\s+/).map(Number);
            if (sz.length >= 2 && !out.gfxSize) out.gfxSize = [sz[0], sz[1]];
          }
          continue;
        }
        if (section) { buf.push(line); continue; }
        var t = line.trim();
        if (/^desc:/.test(t)) { if (!isImport || !out.desc) out.desc = t.slice(5).trim(); }
        else if (/^slider\d+:/.test(t)) { var s = parseSliderLine(t); if (s) out.sliders.push(s); }
        else if (/^in_pin:/.test(t)) out.inPins.push(t.slice(7).trim());
        else if (/^out_pin:/.test(t)) out.outPins.push(t.slice(8).trim());
        else if (/^options:/.test(t)) out.options += ' ' + t.slice(8).trim();
        else if (/^import\s+/.test(t)) {
          var name = t.replace(/^import\s+/, '').trim();
          var inc = readImport ? readImport(name) : null;
          if (inc === null || inc === undefined) throw new Error('JSFX import not found: ' + name);
          take(inc, true);
        }
      }
      flush();
    }
    take(text, false);
    out.sliders.sort(function (a, b) { return a.index - b.index; });
    out.inPins = out.inPins.filter(function (p) { return p !== 'none'; });
    out.outPins = out.outPins.filter(function (p) { return p !== 'none'; });
    return out;
  }

  // ------------------------------------------------------------- lexer ----
  var OPS = ['===', '!==', '<<=', '>>=', '==', '!=', '<=', '>=', '<<', '>>', '&&', '||',
    '+=', '-=', '*=', '/=', '%=', '^=', '|=', '&=', '~=',
    '+', '-', '*', '/', '%', '^', '<', '>', '!', '&', '|', '~', '?', ':',
    '(', ')', '[', ']', ',', ';', '='];
  var CONSTS = { pi: Math.PI, phi: (1 + Math.sqrt(5)) / 2, e: Math.E };

  function EelError(msg, line) { this.message = (line ? 'line ' + line + ': ' : '') + msg; this.line = line; }
  EelError.prototype = Object.create(Error.prototype);
  EelError.prototype.name = 'EelError';

  // REAPER's strings are bytes: one character per UTF-8 byte, as the C runtime
  // keeps them.
  function bytes(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.codePointAt(i);
      if (c > 0xffff) i++;
      if (c < 0x80) out += String.fromCharCode(c);
      else if (c < 0x800) out += String.fromCharCode(0xc0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) out += String.fromCharCode(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else out += String.fromCharCode(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return out;
  }

  function lex(src, firstLine) {
    var toks = [], i = 0, n = src.length, line = firstLine || 1;
    while (i < n) {
      var c = src[i];
      if (c === '\n') { line++; i++; continue; }
      if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { var j = src.indexOf('\n', i); i = j < 0 ? n : j; continue; }
      if (c === '/' && src[i + 1] === '*') {
        var k = src.indexOf('*/', i + 2); if (k < 0) k = n;
        for (var q = i; q < k; q++) if (src[q] === '\n') line++;
        i = k + 2; continue;
      }
      if (c === '"') {
        var buf = '', p = i + 1;
        while (p < n && src[p] !== '"') {
          if (src[p] === '\\' && p + 1 < n) {
            var e = src[p + 1];
            buf += e === 'n' ? '\n' : e === 't' ? '\t' : e === 'r' ? '\r' : e; p += 2;
          } else { if (src[p] === '\n') line++; buf += src[p++]; }
        }
        toks.push({ k: 'str', v: bytes(buf), line: line }); i = p + 1; continue;
      }
      if (c === "'") {
        var close = src.indexOf("'", i + 1);
        var val = 0;
        var lit = bytes(src.slice(i + 1, close));
        for (var x = 0; x < lit.length; x++) val = val * 256 + lit.charCodeAt(x);
        toks.push({ k: 'num', v: val, line: line }); i = close + 1; continue;
      }
      if (c === '#') {
        var nm = /^#[A-Za-z_][A-Za-z0-9_.]*/.exec(src.slice(i, i + 200));
        if (nm) { toks.push({ k: 'nstr', v: nm[0].toLowerCase(), line: line }); i += nm[0].length; }
        else { toks.push({ k: 'tmpstr', line: line }); i++; }
        continue;
      }
      if (c === '$') {
        var rest = src.slice(i, i + 64), m;
        if ((m = /^\$x([0-9A-Fa-f]+)/.exec(rest))) { toks.push({ k: 'num', v: parseInt(m[1], 16), line: line }); i += m[0].length; continue; }
        if ((m = /^\$'(.)'/.exec(rest))) { toks.push({ k: 'num', v: m[1].charCodeAt(0), line: line }); i += m[0].length; continue; }
        if ((m = /^\$~(\d+)/.exec(rest))) { toks.push({ k: 'num', v: Math.pow(2, Number(m[1])) - 1, line: line }); i += m[0].length; continue; }
        if ((m = /^\$(pi|phi|e)\b/i.exec(rest))) { toks.push({ k: 'num', v: CONSTS[m[1].toLowerCase()], line: line }); i += m[0].length; continue; }
        throw new EelError('bad $ constant', line);
      }
      var hx = /^0[xX][0-9A-Fa-f]+/.exec(src.slice(i, i + 40));
      if (hx) { toks.push({ k: 'num', v: parseInt(hx[0], 16), line: line }); i += hx[0].length; continue; }
      var num = /^(\d+\.\d*|\.\d+|\d+)/.exec(src.slice(i, i + 64));
      if (num) { toks.push({ k: 'num', v: Number(num[0]), line: line }); i += num[0].length; continue; }
      var id = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(src.slice(i, i + 200));
      if (id) {
        var w = id[0].toLowerCase();
        toks.push({ k: (w === 'function' || w === 'local' || w === 'instance' || w === 'globals' || w === 'global' || w === 'static') ? 'kw' : 'id', v: w, line: line });
        i += id[0].length; continue;
      }
      var op = null;
      for (var o = 0; o < OPS.length; o++) if (src.substr(i, OPS[o].length) === OPS[o]) { op = OPS[o]; break; }
      if (!op) throw new EelError("unexpected '" + c + "'", line);
      toks.push({ k: 'op', v: op, line: line }); i += op.length;
    }
    toks.push({ k: 'eof', line: line });
    return toks;
  }

  // ------------------------------------------------------------ parser ----
  var ASSIGN = { '=': 1, '+=': 1, '-=': 1, '*=': 1, '/=': 1, '%=': 1, '^=': 1, '|=': 1, '&=': 1, '~=': 1, '<<=': 1, '>>=': 1 };
  var CMP = { '==': 1, '===': 1, '!=': 1, '!==': 1, '<': 1, '>': 1, '<=': 1, '>=': 1 };

  function parse(toks, funcs) {
    var p = 0;
    function peek() { return toks[p]; }
    function at(k, v) { var t = toks[p]; return t.k === k && (v === undefined || t.v === v); }
    function eat(k, v) { if (at(k, v)) return toks[p++]; return null; }
    function expect(k, v) {
      var t = eat(k, v);
      if (!t) { var q = toks[p]; throw new EelError('expected ' + (v || k) + ', got ' + (q.v !== undefined ? q.v : q.k), q.line); }
      return t;
    }

    function program() {
      var items = [];
      for (;;) {
        while (eat('op', ';')) {}
        if (at('eof')) break;
        if (at('kw', 'function')) { func(); continue; }
        items.push(assign());
        if (!at('op', ';') && !at('eof') && !at('kw', 'function')) {
          var t = peek();
          throw new EelError("missing ';' before " + (t.v !== undefined ? t.v : t.k), t.line);
        }
      }
      return { k: 'seq', items: items };
    }
    function func() {
      var line = expect('kw', 'function').line;
      var name = expect('id').v;
      expect('op', '(');
      var params = [];
      while (!at('op', ')')) { params.push(expect('id').v.replace(/\*$/, '')); eat('op', ','); }
      expect('op', ')');
      var locals = [], instance = [], globals = null;
      while (at('kw')) {
        var kw = toks[p++].v;
        expect('op', '(');
        var list = [];
        while (!at('op', ')')) {
          if (at('op', '*')) { p++; list.push('*'); }
          else list.push(expect('id').v.replace(/\*$/, ''));
          eat('op', ',');
        }
        expect('op', ')');
        if (kw === 'local' || kw === 'static') locals = locals.concat(list);
        else if (kw === 'instance') instance = instance.concat(list);
        else globals = (globals || []).concat(list);
      }
      expect('op', '(');
      var body = block();
      expect('op', ')');
      while (eat('op', ';')) {}
      funcs[name] = { name: name, params: params, locals: locals, instance: instance, globals: globals, body: body, line: line };
    }
    function block() {
      var items = [];
      for (;;) {
        while (eat('op', ';')) {}
        if (at('op', ')') || at('eof')) break;
        if (at('kw', 'function')) { func(); continue; }
        items.push(assign());
        if (!at('op', ';')) break;
      }
      while (eat('op', ';')) {}
      return items.length === 1 ? items[0] : { k: 'seq', items: items };
    }
    function arg() {
      var items = [assign()];
      while (at('op', ';')) {
        p++;
        if (at('op', ')') || at('op', ',')) break;
        items.push(assign());
      }
      return items.length === 1 ? items[0] : { k: 'seq', items: items };
    }
    function assign() {
      var lhs = ternary();
      var t = peek();
      if (t.k === 'op' && ASSIGN[t.v]) {
        p++;
        return { k: 'assign', op: t.v, lhs: lhs, rhs: assign(), line: t.line };
      }
      return lhs;
    }
    function ternary() {
      var c = logic();
      if (eat('op', '?')) {
        var a = at('op', ':') ? { k: 'num', v: 0 } : assign();
        var b = null;
        if (eat('op', ':')) b = assign();
        return { k: 'if', c: c, a: a, b: b };
      }
      return c;
    }
    function logic() {
      var n = cmp();
      while (at('op', '&&') || at('op', '||')) n = { k: 'logic', op: toks[p++].v, a: n, b: cmp() };
      return n;
    }
    function cmp() {
      var n = bit();
      while (peek().k === 'op' && CMP[peek().v]) n = { k: 'bin', op: toks[p++].v, a: n, b: bit() };
      return n;
    }
    function bit() {
      var n = add();
      while (at('op', '|') || at('op', '&') || at('op', '~')) n = { k: 'bin', op: toks[p++].v, a: n, b: add() };
      return n;
    }
    function add() {
      var n = mul();
      while (at('op', '+') || at('op', '-')) n = { k: 'bin', op: toks[p++].v, a: n, b: mul() };
      return n;
    }
    function mul() {
      var n = shift();
      while (at('op', '*') || at('op', '/')) n = { k: 'bin', op: toks[p++].v, a: n, b: shift() };
      return n;
    }
    function shift() {
      var n = mod();
      while (at('op', '<<') || at('op', '>>')) n = { k: 'bin', op: toks[p++].v, a: n, b: mod() };
      return n;
    }
    function mod() {
      var n = pow();
      while (at('op', '%')) { p++; n = { k: 'bin', op: '%', a: n, b: pow() }; }
      return n;
    }
    function pow() {
      var n = unary();
      if (at('op', '^')) { p++; return { k: 'bin', op: '^', a: n, b: pow() }; }
      return n;
    }
    function unary() {
      var t = peek();
      if (t.k === 'op' && (t.v === '!' || t.v === '-' || t.v === '+')) { p++; return { k: 'un', op: t.v, a: unary() }; }
      return postfix();
    }
    function postfix() {
      var n = primary();
      while (at('op', '[')) {
        p++;
        var idx = at('op', ']') ? { k: 'num', v: 0 } : assign();
        expect('op', ']');
        n = { k: 'index', base: n, idx: idx };
      }
      return n;
    }
    function primary() {
      var t = toks[p++];
      switch (t.k) {
        case 'num': return { k: 'num', v: t.v };
        case 'str': return { k: 'strlit', v: t.v };
        case 'nstr': return { k: 'nstr', v: t.v };
        case 'tmpstr': return { k: 'tmpstr', id: p };
        case 'op':
          if (t.v === '(') { var b = block(); expect('op', ')'); return b; }
          break;
        case 'id':
          if (at('op', '(')) {
            p++;
            var args = [];
            while (!at('op', ')')) { args.push(arg()); if (!eat('op', ',')) break; }
            expect('op', ')');
            if ((t.v === 'while' || t.v === 'loop') && at('op', '(')) {
              p++; var body = block(); expect('op', ')');
              args.push(body);
            }
            return { k: 'call', name: t.v, args: args, line: t.line };
          }
          return { k: 'var', name: t.v, line: t.line };
      }
      throw new EelError('unexpected ' + (t.v !== undefined ? t.v : t.k), t.line);
    }
    return program();
  }

  // ---------------------------------------------------------- compiler ----
  // Builtins that are plain maths: name -> JS expression template.
  var MATH = {
    sin: 'Math.sin', cos: 'Math.cos', tan: 'Math.tan', asin: 'Math.asin', acos: 'Math.acos',
    atan: 'Math.atan', atan2: 'Math.atan2', sqrt: 'H.sqrt', exp: 'Math.exp', log: 'Math.log',
    log10: 'Math.log10', abs: 'Math.abs', floor: 'Math.floor', ceil: 'Math.ceil',
    min: 'Math.min', max: 'Math.max', pow: 'Math.pow', sign: 'H.sign', invsqrt: 'H.invsqrt',
    sqr: 'H.sqr', rand: 'H.rand', exp2: 'H.exp2'
  };

  function Compiler(slotsOf) {
    this.slots = slotsOf;          // name -> index into v
    this.funcs = {};
    this.compiledFuncs = {};
    this.funcCode = [];
    this.strConsts = [];
    this.temps = 0;
    this.gfx = false;              // compile gfx_* calls for a host to draw
  }
  Compiler.prototype.slot = function (name) {
    var s = this.slots[name];
    if (s === undefined) { s = this.slots.__count++; this.slots[name] = s; }
    return s;
  };

  Compiler.prototype.compileSection = function (code, firstLine) {
    var ast = parse(lex(code, firstLine), this.funcs);
    var saveTemps = this.temps;
    this.temps = 0;
    var body = this.stmts(ast, null, true, 'r');
    var temps = this.tempDecl();
    this.temps = saveTemps;
    return 'var r = 0;' + temps + body + 'return r;';
  };
  Compiler.prototype.tempDecl = function () {
    if (!this.temps) return '';
    var names = [];
    for (var i = 1; i <= this.temps; i++) names.push('t' + i);
    return 'var ' + names.join(', ') + ';';
  };
  Compiler.prototype.temp = function () { this.temps++; return 't' + this.temps; };

  // Names inside a function: parameters, statics, instance variables, or
  // globals. A function called as ns.f() keeps its instance() variables, and
  // anything it names as this.x, in ns: ns.x (REAPER's pseudo-objects).
  Compiler.prototype.ref = function (name, ctx) {
    if (ctx) {
      var pi = ctx.fn.params.indexOf(name);
      if (pi >= 0) return 'p' + pi;
      if (ctx.fn.locals.indexOf(name) >= 0) return 'v[' + this.slot(ctx.fn.name + '::' + name) + ']';
      if (ctx.fn.instance.indexOf(name) >= 0) return 'v[' + this.slot(ctx.ns ? ctx.ns + '.' + name : name) + ']';
    }
    if (name.indexOf('this.') === 0) return 'v[' + this.slot(resolveThis(name, ctx)) + ']';
    return 'v[' + this.slot(name) + ']';
  };
  // this.x, this.child.x: the namespace the function was called in.
  function resolveThis(name, ctx) {
    var ns = ctx && ctx.ns ? ctx.ns : '';
    if (name === 'this') return ns;
    return ns ? ns + '.' + name.slice(5) : name.slice(5);
  }

  function hasControl(n) {
    if (!n || typeof n !== 'object') return false;
    if (n.k === 'call' && (n.name === 'loop' || n.name === 'while')) return true;
    for (var key in n) {
      var c = n[key];
      if (Array.isArray(c)) { for (var i = 0; i < c.length; i++) if (hasControl(c[i])) return true; }
      else if (c && typeof c === 'object' && c.k && hasControl(c)) return true;
    }
    return false;
  }

  // Statements computing `n`; the value lands in `target` when wanted.
  Compiler.prototype.stmts = function (n, ctx, want, target) {
    if (n.k === 'seq') {
      var out = '';
      if (!n.items.length) return want ? target + ' = 0;' : '';
      for (var i = 0; i < n.items.length; i++) {
        var last = i === n.items.length - 1;
        out += this.stmts(n.items[i], ctx, want && last, target);
      }
      return out;
    }
    if (n.k === 'call' && n.name === 'loop') {
      var cnt = this.temp(), ii = this.temp();
      var s = cnt + ' = Math.min(' + MAXLOOP + ', Math.trunc(' + this.expr(n.args[0], ctx) + ')); ';
      if (want) s += target + ' = 0; ';
      s += 'for (' + ii + ' = 0; ' + ii + ' < ' + cnt + '; ' + ii + '++) {' + (n.args[1] ? this.stmts(n.args[1], ctx, want, target) : '') + '}';
      return s;
    }
    if (n.k === 'call' && n.name === 'while') {
      var guard = this.temp(), r = this.temp();
      if (n.args.length >= 2) {
        return guard + ' = 0; ' + (want ? target + ' = 0; ' : '') + 'while (Math.abs(' + this.expr(n.args[0], ctx) + ') >= ' + EPS + ' && ' + guard + '++ < ' + MAXLOOP + ') {' +
          this.stmts(n.args[1], ctx, want, target) + '}';
      }
      return guard + ' = 0; do {' + this.stmts(n.args[0], ctx, true, r) + (want ? target + ' = ' + r + ';' : '') +
        '} while (Math.abs(' + r + ') >= ' + EPS + ' && ++' + guard + ' < ' + MAXLOOP + ');';
    }
    if (n.k === 'if' && hasControl(n)) {
      var o = 'if (Math.abs(' + this.expr(n.c, ctx) + ') >= ' + EPS + ') {' + this.stmts(n.a, ctx, want, target) + '}';
      if (n.b) o += ' else {' + this.stmts(n.b, ctx, want, target) + '}';
      else if (want) o += ' else { ' + target + ' = 0; }';
      return o;
    }
    var e = this.expr(n, ctx);
    return (want ? target + ' = ' + e : e) + ';';
  };

  function T(e) { return '(Math.abs(' + e + ') >= ' + EPS + ')'; }

  Compiler.prototype.expr = function (n, ctx) {
    var self = this;
    // A loop inside an expression: the statements holding it run in a
    // closure. Only a loop, a sequence or a conditional is one; anything else
    // compiles its parts, each of which takes its own closure if it needs one.
    if (hasControl(n) && (n.k === 'seq' || n.k === 'if' || (n.k === 'call' && (n.name === 'loop' || n.name === 'while')))) {
      return '(() => { var rr = 0; ' + this.stmts(n, ctx, true, 'rr') + ' return rr; })()';
    }
    switch (n.k) {
      case 'raw': return n.code;
      case 'num': return n.v < 0 ? '(' + String(n.v) + ')' : String(n.v);
      case 'strlit': return String(this.strConst(n.v));
      case 'nstr': return 'S.named(' + JSON.stringify(n.v) + ')';
      case 'tmpstr': return 'S.tempStr(' + n.id + ')';
      case 'var': return this.varRead(n.name, ctx);
      case 'seq': {
        if (!n.items.length) return '0';
        return '(' + n.items.map(function (x) { return self.expr(x, ctx); }).join(', ') + ')';
      }
      case 'if':
        return '(' + T(this.expr(n.c, ctx)) + ' ? ' + this.expr(n.a, ctx) + ' : ' + (n.b ? this.expr(n.b, ctx) : '0') + ')';
      case 'logic': {
        var a = T(this.expr(n.a, ctx)), b = T(this.expr(n.b, ctx));
        return '((' + a + (n.op === '&&' ? ' && ' : ' || ') + b + ') ? 1 : 0)';
      }
      case 'un':
        if (n.op === '!') return '(' + T(this.expr(n.a, ctx)) + ' ? 0 : 1)';
        if (n.op === '-') return '(-' + this.expr(n.a, ctx) + ')';
        return this.expr(n.a, ctx);
      case 'bin': return this.binary(n.op, this.expr(n.a, ctx), this.expr(n.b, ctx));
      case 'index': return this.memRead(n, ctx);
      case 'assign': return this.assignment(n, ctx);
      case 'call': return this.call(n, ctx);
    }
    throw new EelError('cannot compile ' + n.k);
  };

  Compiler.prototype.binary = function (op, a, b) {
    switch (op) {
      case '+': return '(' + a + ' + ' + b + ')';
      case '-': return '(' + a + ' - ' + b + ')';
      case '*': return '(' + a + ' * ' + b + ')';
      case '/': return '(' + a + ' / ' + b + ')';
      case '%': return 'H.mod(' + a + ', ' + b + ')';
      case '^': return 'Math.pow(' + a + ', ' + b + ')';
      case '<<': return 'H.shl(' + a + ', ' + b + ')';
      case '>>': return 'H.shr(' + a + ', ' + b + ')';
      case '|': return 'H.bor(' + a + ', ' + b + ')';
      case '&': return 'H.band(' + a + ', ' + b + ')';
      case '~': return 'H.bxor(' + a + ', ' + b + ')';
      case '==': return '(Math.abs(' + a + ' - ' + b + ') < ' + EPS + ' ? 1 : 0)';
      case '!=': return '(Math.abs(' + a + ' - ' + b + ') < ' + EPS + ' ? 0 : 1)';
      case '===': return '(' + a + ' === ' + b + ' ? 1 : 0)';
      case '!==': return '(' + a + ' !== ' + b + ' ? 1 : 0)';
      case '<': case '>': case '<=': case '>=': return '(' + a + ' ' + op + ' ' + b + ' ? 1 : 0)';
    }
    throw new EelError('bad operator ' + op);
  };

  Compiler.prototype.strConst = function (s) {
    var i = this.strConsts.indexOf(s);
    if (i < 0) { i = this.strConsts.length; this.strConsts.push(s); }
    return 10000 + i;
  };

  Compiler.prototype.varRead = function (name, ctx) {
    if (name === 'gmem') return 'S.gmemBase';
    return this.ref(name, ctx);
  };

  Compiler.prototype.address = function (n, ctx) {
    if (n.base.k === 'var' && n.base.name === 'gmem') return { gmem: true, addr: this.expr(n.idx, ctx) };
    var base = this.expr(n.base, ctx);
    var idx = n.idx.k === 'num' && n.idx.v === 0 ? null : this.expr(n.idx, ctx);
    return { gmem: false, addr: idx === null ? base : '(' + base + ' + ' + idx + ')' };
  };
  Compiler.prototype.memRead = function (n, ctx) {
    var a = this.address(n, ctx);
    if (a.gmem) return 'S.grd(' + a.addr + ')';
    // Inline: a typed array read out of range is undefined, which || makes 0.
    return '(M[(' + a.addr + ' + ' + EPS + ') | 0] || 0)';
  };

  var COMPOUND = { '+=': '+', '-=': '-', '*=': '*', '/=': '/', '%=': '%', '^=': '^', '|=': '|', '&=': '&', '~=': '~', '<<=': '<<', '>>=': '>>' };

  Compiler.prototype.assignment = function (n, ctx) {
    var self = this;
    var lhs = n.lhs, rhs = this.expr(n.rhs, ctx);
    function value(cur) { return n.op === '=' ? rhs : self.binary(COMPOUND[n.op], cur, rhs); }
    if (lhs.k === 'var') {
      var r = this.ref(lhs.name, ctx);
      return '(' + r + ' = ' + value(r) + ')';
    }
    if (lhs.k === 'index') {
      var a = this.address(lhs, ctx), t = this.temp();
      var rdf = a.gmem ? 'S.grd' : 'rd', wrf = a.gmem ? 'S.gwr' : 'wr';
      return '(' + t + ' = ' + a.addr + ', ' + wrf + '(' + t + ', ' + value(rdf + '(' + t + ')') + '))';
    }
    if (lhs.k === 'if') {
      var tv = this.temp();
      var asg = function (side) { return side ? self.assignment({ k: 'assign', op: '=', lhs: side, rhs: { k: 'raw', code: tv } }, ctx) : '0'; };
      if (n.op !== '=') throw new EelError('compound assignment to a conditional is not supported');
      return '(' + tv + ' = ' + rhs + ', ' + T(this.expr(lhs.c, ctx)) + ' ? ' + asg(lhs.a) + ' : ' + asg(lhs.b) + ')';
    }
    if (lhs.k === 'nstr' || lhs.k === 'strlit') {
      return 'S.strcpy(' + this.expr(lhs, ctx) + ', ' + rhs + ')';
    }
    if (lhs.k === 'call' && lhs.name === 'slider') {
      var si = this.temp();
      return '(' + si + ' = ' + this.expr(lhs.args[0], ctx) + ', S.setSliderByIndex(' + si + ', ' + value('S.sliderByIndex(' + si + ')') + '))';
    }
    if (lhs.k === 'seq' && lhs.items.length) {
      var head = lhs.items.slice(0, -1).map(function (x) { return self.expr(x, ctx); });
      return '(' + head.concat([this.assignment({ k: 'assign', op: n.op, lhs: lhs.items[lhs.items.length - 1], rhs: n.rhs }, ctx)]).join(', ') + ')';
    }
    throw new EelError('cannot assign to ' + lhs.k);
  };

  // A variable passed by reference (midirecv, file_var): its JS lvalue.
  Compiler.prototype.lvalue = function (n, ctx) {
    if (n.k === 'var') return this.ref(n.name, ctx);
    return null;
  };

  Compiler.prototype.call = function (n, ctx) {
    var self = this, name = n.name, args = n.args;
    function A(i) { return args[i] === undefined ? '0' : self.expr(args[i], ctx); }
    function all() { return args.map(function (x) { return self.expr(x, ctx); }).join(', '); }
    if (MATH[name]) return MATH[name] + '(' + all() + ')';
    switch (name) {
      case 'midirecv': {
        var lv = args.map(function (x) { return self.lvalue(x, ctx); });
        var sets = [];
        for (var i = 0; i < lv.length; i++) {
          if (!lv[i]) continue;
          var src = lv.length >= 4 ? 'S.mr[' + i + ']' : (i === 2 ? '(S.mr[2] + S.mr[3] * 256)' : 'S.mr[' + i + ']');
          sets.push(lv[i] + ' = ' + src);
        }
        return '(S.midirecv() ? (' + (sets.length ? sets.join(', ') + ', ' : '') + 'S.mr[1]) : 0)';
      }
      case 'midisend':
        if (args.length >= 4) return 'S.midisend(' + A(0) + ', ' + A(1) + ', ' + A(2) + ', ' + A(3) + ')';
        return 'S.midisend3(' + A(0) + ', ' + A(1) + ', ' + A(2) + ')';
      case 'midisend_buf': return 'S.midisendBuf(' + A(0) + ', ' + A(1) + ', ' + A(2) + ')';
      case 'midisyx': return 'S.midisendBuf(' + A(0) + ', ' + A(1) + ', ' + A(2) + ')';
      case 'file_var': {
        var fv = this.lvalue(args[1], ctx);
        if (!fv) return 'S.fileVar(' + A(0) + ', ' + A(1) + ')';
        return '(' + fv + ' = S.fileVar(' + A(0) + ', ' + fv + '))';
      }
      case 'file_riff': {
        // channels and sample rate come back through the arguments
        var nc = this.lvalue(args[1], ctx), fr = this.lvalue(args[2], ctx);
        var t0 = this.temp();
        return '(' + t0 + ' = S.fileRiff(' + A(0) + ')' + (nc ? ', ' + nc + ' = S.riff[0]' : '') + (fr ? ', ' + fr + ' = S.riff[1]' : '') + ', ' + t0 + ')';
      }
      case 'slider': return 'S.sliderByIndex(' + A(0) + ')';
      case 'loop': case 'while':
        return '(() => { var rr = 0; ' + this.stmts(n, ctx, true, 'rr') + ' return rr; })()';
      case 'match': case 'matchi': {
        var refs = args.slice(2).map(function (x) { return self.lvalue(x, ctx); });
        var call = 'S.match(' + (name === 'matchi' ? 'true' : 'false') + ', ' + A(0) + ', ' + A(1) + ')';
        if (!refs.length) return call;
        var tm = this.temp();
        var assigns = refs.map(function (r, k) { return r ? r + ' = S.matchOut[' + k + ']' : ''; }).filter(Boolean);
        return '(' + tm + ' = ' + call + ', ' + tm + ' ? (' + (assigns.length ? assigns.join(', ') + ', ' : '') + '1) : 0)';
      }
    }
    if (this.funcs[name]) return this.userCall(this.funcs[name], args, ctx, '');
    if (name.indexOf('.') > 0) {
      var base = name.slice(name.lastIndexOf('.') + 1), prefix = name.slice(0, name.lastIndexOf('.'));
      if (this.funcs[base]) return this.userCall(this.funcs[base], args, ctx, prefix === 'this' || prefix.indexOf('this.') === 0 ? resolveThis(prefix, ctx) : prefix);
    }
    if (/^gfx_|^mouse_/.test(name)) {
      if (!this.gfx) return '(' + (args.length ? all() + ', ' : '') + '0)';
      // Width and height come back through the arguments, as file_riff's do.
      if (name === 'gfx_measurestr' || name === 'gfx_measurechar' || name === 'gfx_getimgdim') {
        var mw = this.lvalue(args[1] || { k: 'num', v: 0 }, ctx), mh = this.lvalue(args[2] || { k: 'num', v: 0 }, ctx);
        var tg = this.temp();
        return '(' + tg + ' = S.call(' + JSON.stringify(name) + ', ' + A(0) + ')' + (mw ? ', ' + mw + ' = S.gm[0]' : '') +
               (mh ? ', ' + mh + ' = S.gm[1]' : '') + ', ' + tg + ')';
      }
    }
    return 'S.call(' + JSON.stringify(name) + (args.length ? ', ' + all() : '') + ')';
  };

  // One compiled copy per function and namespace, as EEL2 does: a.f() and
  // b.f() are two functions, each with its own instance variables.
  Compiler.prototype.userCall = function (fn, args, ctx, ns) {
    var self = this;
    ns = ns || '';
    if (args.length !== fn.params.length && !(args.length === 1 && fn.params.length === 0)) {
      // EEL2 refuses the wrong number of arguments at compile time.
      throw new EelError(fn.name + '() takes ' + fn.params.length + ' arguments, given ' + args.length);
    }
    var jsName = 'F_' + fn.name.replace(/\./g, '_') + (ns ? '$' + ns.replace(/\./g, '$') : '');
    var key = fn.name + '@' + ns;
    if (!this.compiledFuncs[key]) {
      this.compiledFuncs[key] = true;
      var saved = this.temps;
      this.temps = 0;
      var body = this.stmts(fn.body, { fn: fn, ns: ns }, true, 'r');
      var temps = this.tempDecl();
      this.temps = saved;
      var params = fn.params.map(function (_, i) { return 'p' + i; });
      this.funcCode.push('function ' + jsName + '(' + params.join(', ') + ') { var r = 0;' + temps + body + ' return r; }');
    }
    return jsName + '(' + args.slice(0, fn.params.length).map(function (x) { return self.expr(x, ctx); }).join(', ') + ')';
  };

  // ----------------------------------------------------------- helpers ----
  function i64(x) { return Math.trunc(x); }
  function bigOp(a, b, f) { return Number(BigInt.asIntN(64, f(BigInt(i64(a)), BigInt(i64(b))))); }
  var H = {
    sqrt: function (x) { return Math.sqrt(Math.abs(x)); },
    sign: function (x) { return x > 0 ? 1 : (x < 0 ? -1 : 0); },
    invsqrt: function (x) { return 1 / Math.sqrt(x); },
    sqr: function (x) { return x * x; },
    exp2: function (x) { return Math.pow(2, x); },
    rand: function (x) { return Math.random() * (x === undefined ? 1 : x); },
    mod: function (a, b) {
      var ib = Math.trunc(Math.abs(b));
      return ib ? Math.trunc(Math.abs(a)) % ib : 0;
    },
    shl: function (a, b) { return bigOp(a, b, function (x, y) { return x << (y & 63n); }); },
    shr: function (a, b) { return bigOp(a, b, function (x, y) { return x >> (y & 63n); }); },
    bor: function (a, b) {
      if (Math.abs(a) < 2147483648 && Math.abs(b) < 2147483648) return (i64(a) | i64(b));
      return bigOp(a, b, function (x, y) { return x | y; });
    },
    band: function (a, b) {
      if (Math.abs(a) < 2147483648 && Math.abs(b) < 2147483648) return (i64(a) & i64(b));
      return bigOp(a, b, function (x, y) { return x & y; });
    },
    bxor: function (a, b) {
      if (Math.abs(a) < 2147483648 && Math.abs(b) < 2147483648) return (i64(a) ^ i64(b));
      return bigOp(a, b, function (x, y) { return x ^ y; });
    }
  };

  // C's %f: the double's exact decimal value, rounded half to even.
  var F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer);
  function toFixedC(x, f) {
    if (!isFinite(x)) return String(x);
    var neg = x < 0; F64[0] = Math.abs(x);
    var hi = U32[1], lo = U32[0], exp = (hi >>> 20) & 0x7ff;
    var mant = (BigInt(hi & 0xfffff) << 32n) | BigInt(lo);
    if (exp === 0) exp = 1; else mant |= 1n << 52n;
    var e = exp - 1075, D, sc;
    if (e >= 0) { D = mant << BigInt(e); sc = 0; } else { D = mant * (5n ** BigInt(-e)); sc = -e; }
    var q;
    if (f >= sc) q = D * (10n ** BigInt(f - sc));
    else {
      var div = 10n ** BigInt(sc - f); q = D / div; var r2 = (D % div) * 2n;
      if (r2 > div || (r2 === div && (q & 1n) === 1n)) q += 1n;
    }
    var s = q.toString();
    if (f > 0) { while (s.length <= f) s = '0' + s; s = s.slice(0, s.length - f) + '.' + s.slice(s.length - f); }
    return (neg && /[1-9]/.test(s) ? '-' : (neg ? '-' : '')) + s;
  }

  // EEL2's sprintf, on doubles.
  function eelFormat(fmt, values) {
    var vi = 0;
    return fmt.replace(/%([-+ 0#]*)(\d*)(?:\.(\d+))?([dixXfgecs%])/g, function (all, flags, width, prec, conv) {
      if (conv === '%') return '%';
      var v = values[vi++], s;
      if (v === undefined) v = 0;
      switch (conv) {
        case 'd': case 'i': s = String(Math.trunc(v.num !== undefined ? v.num : v)); break;
        case 'x': s = (Math.trunc(v) >>> 0).toString(16); break;
        case 'X': s = (Math.trunc(v) >>> 0).toString(16).toUpperCase(); break;
        case 'f': s = toFixedC(Number(v), prec === undefined ? 6 : Number(prec)); break;
        case 'e': s = Number(v).toExponential(prec === undefined ? 6 : Number(prec)); break;
        case 'g': s = String(Number(Number(v).toPrecision(prec === undefined ? 6 : Math.max(1, Number(prec))))); break;
        case 'c': s = String.fromCharCode(Math.trunc(v)); break;
        case 's': s = v.str !== undefined ? v.str : String(v); break;
      }
      if (flags.indexOf('+') >= 0 && conv !== 's' && Number(v) >= 0) s = '+' + s;
      var w = Number(width || 0);
      while (s.length < w) s = flags.indexOf('-') >= 0 ? s + ' ' : (flags.indexOf('0') >= 0 && conv !== 's' ? '0' + s : ' ' + s);
      return s;
    });
  }

  // ---------------------------------------------------------- instance ----
  function JSFX(text, opts) {
    opts = opts || {};
    this.file = parseFile(text, opts.readImport);
    this.srate = opts.sampleRate || 48000;
    this.slots = { __count: 0 };
    var self = this;
    var C = new Compiler(this.slots);
    C.gfx = !!opts.gfx;
    // Predeclare what the host reads and writes.
    ['srate', 'samplesblock', 'tempo', 'play_state', 'play_position', 'beat_position', 'ts_num', 'ts_denom',
     'num_ch', 'trigger', 'pdc_delay', 'pdc_bot_ch', 'pdc_top_ch', 'pdc_midi', 'ext_noinit', 'ext_nodenorm',
     'ext_midi_bus', 'midi_bus', 'gfx_ext_retina'].forEach(function (n) { C.slot(n); });
    for (var c = 0; c < 64; c++) C.slot('spl' + c);
    for (var s = 1; s <= 64; s++) C.slot('slider' + s);
    this.file.sliders.forEach(function (sl) { C.slot(sl.variable); });
    if (C.gfx) ['gfx_r', 'gfx_g', 'gfx_b', 'gfx_a', 'gfx_a2', 'gfx_x', 'gfx_y', 'gfx_w', 'gfx_h', 'gfx_texth', 'gfx_mode', 'gfx_clear',
                'gfx_dest', 'gfx_ext_flags', 'mouse_x', 'mouse_y', 'mouse_cap', 'mouse_wheel', 'mouse_hwheel'].forEach(function (n) { C.slot(n); });

    var sections = {};
    ['init', 'slider', 'block', 'sample', 'serialize'].concat(C.gfx ? ['gfx'] : []).forEach(function (name) {
      var parts = self.file.sections[name];
      if (!parts.length) return;
      sections[name] = parts.map(function (part) { return C.compileSection(part.code, part.line); });
    });
    // @gfx is parsed for its functions only, so @init code that calls a
    // helper defined there still compiles.
    if (!C.gfx) this.file.sections.gfx.forEach(function (part) {
      try { parse(lex(part.code, part.line), C.funcs); } catch (e) { /* the window is not run */ }
    });

    // Room for names a later eval() adds: the generated code holds on to v.
    this.v = new Float64Array(this.slots.__count + 4096);
    this.strConsts = C.strConsts;
    var src = [];
    src.push('"use strict";');
    // Memory is one Float64Array that doubles when written past its end, up
    // to EEL2's 8M words; rd and wr sit beside it so V8 can inline them.
    src.push('var v = S.v, M = new Float64Array(' + BLOCK + ');');
    src.push('function rd(a) { var i = (a + ' + EPS + ') | 0; return (i >= 0 && i < M.length) ? M[i] : 0; }');
    src.push('function wr(a, x) { var i = (a + ' + EPS + ') | 0; if (i >= 0 && i < M.length) { M[i] = x; return x; } return grow(i, x); }');
    src.push('function grow(i, x) { if (i < 0 || i >= ' + (BLOCK * NBLOCKS) + ') return x; var n = M.length; while (n <= i) n *= 2;' +
             ' var N = new Float64Array(Math.min(n, ' + (BLOCK * NBLOCKS) + ')); N.set(M); M = N; M[i] = x; return x; }');
    src.push('S.rd = rd; S.wr = wr; S.clearMem = function () { M = new Float64Array(' + BLOCK + '); };');
    // Code compiled later (eval) runs in this scope, beside M, v and the helpers.
    src.push('S.evalIn = function (code) { return eval(code); };');
    src.push(C.funcCode.join('\n'));
    Object.keys(sections).forEach(function (name) {
      src.push('S.sec_' + name + ' = [' + sections[name].map(function (b) { return 'function () {' + b + '}'; }).join(',\n') + '];');
    });
    this.code = src.join('\n');
    this.reset();
    new Function('S', 'H', this.code)(this, H);
  }

  JSFX.prototype.reset = function () {
    this.v.fill(0);
    this.mem = new Array(NBLOCKS);
    this.gmem = NS.sharedGmem || (NS.sharedGmem = {});
    this.gmemName = (/gmem=(\S+)/.exec(this.file.options) || [])[1] || '';
    this.strings = {};
    this.namedIds = {};
    this.nextNamed = 90000;
    this.midiIn = []; this.midiInPos = 0; this.midiOut = [];
    this.mr = [0, 0, 0, 0];
    this.matchOut = [];
    this.serial = null;
    this.blockCount = 0;
    this.sliderDirty = true;
    this.sampleFrame = 0;
    var self = this;
    if (this.clearMem) this.clearMem();
    this.file.sliders.forEach(function (sl) { self.v[self.slots[sl.variable]] = sl.def; });
  };

  JSFX.prototype.slot = function (name) { return this.slots[name.toLowerCase()]; };
  JSFX.prototype.getVar = function (name) { var s = this.slot(name); return s === undefined ? 0 : this.v[s]; };
  JSFX.prototype.setVar = function (name, val) { var s = this.slot(name); if (s !== undefined) this.v[s] = val; };

  JSFX.prototype.sliderVar = function (n) {
    for (var i = 0; i < this.file.sliders.length; i++) if (this.file.sliders[i].index === n) return this.file.sliders[i].variable;
    return 'slider' + n;
  };
  JSFX.prototype.sliderByIndex = function (n) { return this.v[this.slots[this.sliderVar(Math.trunc(n))]] || 0; };
  JSFX.prototype.setSliderByIndex = function (n, val) { this.v[this.slots[this.sliderVar(Math.trunc(n))]] = val; return val; };
  JSFX.prototype.getSlider = function (n) { return this.sliderByIndex(n); };
  JSFX.prototype.setSlider = function (n, val) {
    this.setSliderByIndex(n, val);
    this.sliderDirty = true;
  };

  JSFX.prototype.runSection = function (name) {
    var list = this['sec_' + name];
    if (!list) return 0;
    var r = 0;
    for (var i = 0; i < list.length; i++) r = list[i]();
    return r;
  };

  JSFX.prototype.setTime = function (t) {
    var v = this.v, s = this.slots;
    if (t.tempo !== undefined) v[s.tempo] = t.tempo;
    if (t.playState !== undefined) v[s.play_state] = t.playState;
    if (t.beat !== undefined) v[s.beat_position] = t.beat;
    if (t.seconds !== undefined) v[s.play_position] = t.seconds;
    if (t.num !== undefined) v[s.ts_num] = t.num;
    if (t.den !== undefined) v[s.ts_denom] = t.den;
  };

  JSFX.prototype.init = function (sampleRate) {
    if (sampleRate) this.srate = sampleRate;
    var keep = this.file.sliders.map(function (sl) { return this.v[this.slots[sl.variable]]; }, this);
    this.reset();
    this.file.sliders.forEach(function (sl, i) { this.v[this.slots[sl.variable]] = keep[i]; }, this);
    var v = this.v, s = this.slots;
    v[s.srate] = this.srate;
    v[s.num_ch] = Math.max(this.file.inPins.length, this.file.outPins.length);
    v[s.tempo] = v[s.tempo] || 120; v[s.ts_num] = v[s.ts_num] || 4; v[s.ts_denom] = v[s.ts_denom] || 4;
    this.runSection('init');
    this.runSection('slider');
    this.sliderDirty = false;
    this.initialised = true;
  };

  /* One block: `inputs`/`outputs` are arrays of Float32Array per channel (or
   * null for a MIDI-only device), `midi` is [{offset, data:[b1,b2,b3]}]
   * sorted by offset. Returns the MIDI sent, with offsets. */
  JSFX.prototype.process = function (n, inputs, outputs, midi) {
    if (!this.initialised) this.init();
    var v = this.v, s = this.slots;
    if (this.sliderDirty) { this.sliderDirty = false; this.runSection('slider'); }
    v[s.samplesblock] = n;
    this.midiIn = midi || [];
    this.midiInPos = 0;
    this.midiOut = [];
    this.runSection('block');
    var sec = this.sec_sample;
    if (sec && sec.length) {
      var nIn = inputs ? inputs.length : 0, nOut = outputs ? outputs.length : 0;
      var nch = Math.max(nIn, nOut, 2);
      var spl = [];
      for (var c = 0; c < nch; c++) spl.push(s['spl' + c]);
      for (var i = 0; i < n; i++) {
        this.sampleFrame = i;
        for (var ci = 0; ci < nch; ci++) v[spl[ci]] = ci < nIn && inputs[ci] ? inputs[ci][i] : 0;
        for (var k = 0; k < sec.length; k++) sec[k]();
        for (var co = 0; co < nOut; co++) if (outputs[co]) outputs[co][i] = v[spl[co]];
      }
    } else if (outputs && inputs) {
      for (var ch = 0; ch < outputs.length; ch++) if (outputs[ch] && inputs[ch]) outputs[ch].set(inputs[ch]);
    }
    // MIDI a plug-in did not read passes through, as in REAPER.
    for (var r = this.midiInPos; r < this.midiIn.length; r++) this.midiOut.push(this.midiIn[r]);
    this.blockCount++;
    var out = this.midiOut;
    out.sort(function (a, b) { return a.offset - b.offset; });
    return out;
  };

  // ------------------------------------------------------- the host API --
  JSFX.prototype.midirecv = function () {
    if (this.midiInPos >= this.midiIn.length) return 0;
    var ev = this.midiIn[this.midiInPos++];
    this.mr[0] = ev.offset; this.mr[1] = ev.data[0]; this.mr[2] = ev.data[1] || 0; this.mr[3] = ev.data[2] || 0;
    return 1;
  };
  JSFX.prototype.midisend = function (offset, b1, b2, b3) {
    this.midiOut.push({ offset: Math.max(0, Math.trunc(offset)), data: [Math.trunc(b1) & 255, Math.trunc(b2) & 127, Math.trunc(b3) & 127] });
    return b1;
  };
  JSFX.prototype.midisend3 = function (offset, b1, b23) {
    b23 = Math.trunc(b23);
    return this.midisend(offset, b1, b23 & 255, (b23 >> 8) & 255);
  };
  JSFX.prototype.midisendBuf = function (offset, buf, len) {
    var data = [];
    for (var i = 0; i < len; i++) data.push(Math.trunc(this.rd(buf + i)) & 255);
    this.midiOut.push({ offset: Math.max(0, Math.trunc(offset)), data: data });
    return len;
  };

  JSFX.prototype.grd = function (a) { var g = this.gmem[this.gmemName]; if (!g) return 0; var i = (a + EPS) | 0; return g[i] || 0; };
  JSFX.prototype.gwr = function (a, val) {
    var g = this.gmem[this.gmemName] || (this.gmem[this.gmemName] = {});
    g[(a + EPS) | 0] = val; return val;
  };

  // Strings: literals are 10000+, named strings 90000+, slots 0-1023 free.
  JSFX.prototype.str = function (id) {
    id = Math.trunc(id);
    if (id >= 10000 && id < 90000) return this.strConsts[id - 10000] || '';
    return this.strings[id] || '';
  };
  JSFX.prototype.setStr = function (id, s) { this.strings[Math.trunc(id)] = s; return id; };
  JSFX.prototype.named = function (name) {
    var id = this.namedIds[name];
    if (id === undefined) { id = this.namedIds[name] = this.nextNamed++; this.strings[id] = ''; }
    return id;
  };
  JSFX.prototype.tempStr = function (site) { var id = 200000 + site; if (this.strings[id] === undefined) this.strings[id] = ''; return id; };
  JSFX.prototype.strcpy = function (d, s) { return this.setStr(d, this.str(s)); };
  JSFX.prototype.match = function (ci, pat, sid) {
    var p = this.str(pat), s = this.str(sid);
    var re = '^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$';
    return new RegExp(re, ci ? 'i' : '').test(s) ? 1 : 0;
  };

  JSFX.prototype.riff = [0, 0];
  JSFX.prototype.fileRiff = function (h) {
    var f = this.files && this.files[Math.trunc(h)];
    this.riff = f ? [f.channels, f.rate] : [0, 0];
    return f ? 1 : 0;
  };
  // One frame of @gfx, drawn by `host`: an object with a method per gfx_*
  // function (each called with the JSFX first), as the Ableton devices give.
  // `w`, `h` and `mouse` ({x, y, cap, wheel, hwheel}) are what REAPER sets.
  JSFX.prototype.runGfx = function (host, w, h, mouse) {
    if (!this.sec_gfx) return 0;
    if (!this.initialised) this.init();
    var v = this.v, s = this.slots;
    this.gfxHost = host;
    v[s.gfx_w] = w; v[s.gfx_h] = h;
    if (mouse) {
      v[s.mouse_x] = mouse.x; v[s.mouse_y] = mouse.y; v[s.mouse_cap] = mouse.cap;
      if (mouse.wheel) v[s.mouse_wheel] += mouse.wheel;
      if (mouse.hwheel) v[s.mouse_hwheel] += mouse.hwheel;
    }
    return this.runSection('gfx');
  };
  JSFX.prototype.gm = [0, 0];

  JSFX.prototype.call = function (name) {
    var a = Array.prototype.slice.call(arguments, 1);
    if (this.gfxHost && this.gfxHost[name]) return +this.gfxHost[name].apply(this.gfxHost, [this].concat(a)) || 0;
    var f = BUILTINS[name];
    if (!f) {
      if (!this.warned) this.warned = {};
      if (!this.warned[name] && typeof console !== 'undefined') { this.warned[name] = true; console.warn('JSFX: no ' + name + '()'); }
      return 0;
    }
    return f.apply(this, a);
  };

  // @serialize: values written in order, read back in order.
  JSFX.prototype.fileVar = function (h, cur) {
    h = Math.trunc(h);
    if (h === 0 && this.serial) {
      if (this.serial.mode === 'write') { this.serial.data.push(cur); return cur; }
      var d = this.serial.data[this.serial.pos++];
      return d === undefined ? cur : (typeof d === 'number' ? d : cur);
    }
    var f = this.files && this.files[h];
    if (f && f.pos < f.values.length) return f.values[f.pos++];
    return cur;
  };
  JSFX.prototype.serialize = function () {
    this.serial = { mode: 'write', data: [], pos: 0 };
    this.runSection('serialize');
    var data = this.serial.data;
    this.serial = null;
    return { sliders: this.file.sliders.map(function (sl) { return this.v[this.slots[sl.variable]]; }, this), data: data };
  };
  JSFX.prototype.deserialize = function (state) {
    if (!state) return;
    if (!this.initialised) this.init();
    if (state.sliders) this.file.sliders.forEach(function (sl, i) {
      if (state.sliders[i] !== undefined) this.v[this.slots[sl.variable]] = state.sliders[i];
    }, this);
    this.serial = { mode: 'read', data: state.data || [], pos: 0 };
    this.runSection('serialize');
    this.serial = null;
    this.sliderDirty = true;
  };

  // Run a line of EEL2 against this instance: how a device's own buttons
  // (Panic, Transfer to Pads...) are pressed from Middaw's controls.
  JSFX.prototype.eval = function (code) {
    var C = new Compiler(this.slots);
    C.gfx = !!opts.gfx;
    C.strConsts = this.strConsts;
    // reuse the instance's functions by recompiling them into this snippet
    var funcs = {};
    var self = this;
    ['init', 'slider', 'block', 'sample', 'serialize', 'gfx'].forEach(function (name) {
      self.file.sections[name].forEach(function (part) { try { parse(lex(part.code, part.line), funcs); } catch (e) {} });
    });
    C.funcs = funcs;
    var body = C.compileSection(code, 1);
    var fn = this.evalIn('(function () {' + C.funcCode.join('\n') + ' return function () {' + body + '}; })()');
    if (this.slots.__count > this.v.length) throw new EelError('too many new variables in eval');
    return fn();
  };

  var BUILTINS = {
    memset: function (d, val, n) { for (var i = 0; i < n; i++) this.wr(d + i, val); return d; },
    memcpy: function (d, s, n) {
      var tmp = [];
      for (var i = 0; i < n; i++) tmp.push(this.rd(s + i));
      for (var j = 0; j < n; j++) this.wr(d + j, tmp[j]);
      return d;
    },
    freembuf: function (n) { return n; },
    mem_set_values: function () { return 0; },
    time: function () { return Math.floor(Date.now() / 1000); },
    time_precise: function () { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; },
    sliderchange: function () { if (this.onSliderChange) this.onSliderChange(); return 0; },
    slider_automate: function () { if (this.onSliderChange) this.onSliderChange(); return 0; },
    slider_show: function () { return 0; },
    strlen: function (s) { return this.str(s).length; },
    strcpy: function (d, s) { return this.setStr(d, this.str(s)); },
    strcat: function (d, s) { return this.setStr(d, this.str(d) + this.str(s)); },
    strcmp: function (a, b) { var x = this.str(a), y = this.str(b); return x < y ? -1 : x > y ? 1 : 0; },
    stricmp: function (a, b) { var x = this.str(a).toLowerCase(), y = this.str(b).toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; },
    strncpy: function (d, s, n) { return this.setStr(d, this.str(s).slice(0, n)); },
    strcpy_substr: function (d, s, off, len) {
      var str = this.str(s);
      if (off < 0) off = Math.max(0, str.length + off);
      return this.setStr(d, len === undefined ? str.slice(off) : str.substr(off, Math.max(0, len)));
    },
    str_getchar: function (s, i) { var str = this.str(s); if (i < 0) i += str.length; return i >= 0 && i < str.length ? str.charCodeAt(i) : 0; },
    str_setchar: function (s, i, c) {
      var str = this.str(s); if (i < 0) i += str.length;
      if (i >= 0 && i <= str.length) this.setStr(s, str.slice(0, i) + String.fromCharCode(c) + str.slice(i + 1));
      return c;
    },
    sprintf: function (d, fmt) {
      var self = this, vals = Array.prototype.slice.call(arguments, 2);
      var f = this.str(fmt);
      // %s takes a string handle
      var vi = 0;
      var mapped = [];
      f.replace(/%[-+ 0#]*\d*(?:\.\d+)?([dixXfgecs%])/g, function (all, conv) {
        if (conv === '%') return all;
        var x = vals[vi++];
        mapped.push(conv === 's' ? { str: self.str(x) } : x);
        return all;
      });
      return this.setStr(d, eelFormat(f, mapped));
    },
    file_open: function (s) {
      var name = this.str(s);
      var vals = this.openFile ? this.openFile(name) : null;
      if (!vals) return -1;
      if (!this.files) { this.files = {}; this.nextFile = 1; }
      var h = this.nextFile++;
      this.files[h] = { values: vals.samples || vals, pos: 0, channels: vals.channels || 1, rate: vals.rate || this.srate };
      return h;
    },
    file_close: function (h) { if (this.files) delete this.files[h]; return 0; },
    file_rewind: function (h) { if (this.files && this.files[h]) this.files[h].pos = 0; return 0; },
    file_avail: function (h) {
      h = Math.trunc(h);
      if (h === 0 && this.serial) return this.serial.mode === 'write' ? -1 : this.serial.data.length - this.serial.pos;
      var f = this.files && this.files[h];
      return f ? f.values.length - f.pos : 0;
    },
    file_riff: function () { return 0; },
    file_text: function () { return 0; },
    file_mem: function (h, addr, n) {
      h = Math.trunc(h);
      if (h === 0 && this.serial) {
        if (this.serial.mode === 'write') { for (var i = 0; i < n; i++) this.serial.data.push(this.rd(addr + i)); }
        else { for (var j = 0; j < n; j++) { var d = this.serial.data[this.serial.pos++]; this.wr(addr + j, typeof d === 'number' ? d : 0); } }
        return n;
      }
      var f = this.files && this.files[h];
      if (!f) return 0;
      var k = 0;
      for (; k < n && f.pos < f.values.length; k++) this.wr(addr + k, f.values[f.pos++]);
      return k;
    },
    file_string: function (h, s) {
      h = Math.trunc(h);
      if (h === 0 && this.serial) {
        if (this.serial.mode === 'write') this.serial.data.push({ s: this.str(s) });
        else { var d = this.serial.data[this.serial.pos++]; if (d && d.s !== undefined) this.setStr(s, d.s); }
      }
      return 1;
    },
    export_buffer_to_project: function () { return this.exportBuffer ? this.exportBuffer.apply(this, arguments) : 0; },
    get_host_placement: function () { return 0; },
    get_host_numchan: function () { return 2; },
    set_host_numchan: function () { return 0; },
    get_pin_mapping: function () { return 0; },
    set_pdc: function () { return 0; },
    printf: function () { return 0; },
    gfx_getchar: function () { return 0; }
  };

  NS.JSFX = JSFX;
  NS.parseFile = parseFile;
  NS.parseSliderLine = parseSliderLine;
  NS.lexEel = lex;
  NS.parseEel = parse;
  NS.EelError = EelError;
})(typeof module === 'object' && module.exports
  ? (module.exports = (globalThis.MiddawJSFX = globalThis.MiddawJSFX || {}))
  : (globalThis.MiddawJSFX = globalThis.MiddawJSFX || {}));


/* ---- kit/gfx.js ---- */
/* REAPER's gfx_* drawing, on Max's mgraphics: the host a JSFX's @gfx runs on
 * (MiddawJSFX's runGfx). Each method takes the JSFX first, reads gfx_r, gfx_x
 * and the rest from its variables, and draws as REAPER would: text from its
 * top-left, gfx_x moved on past it, angles from twelve o'clock clockwise.
 *
 * gfx_showmenu cannot wait for a choice inside a frame, so it asks for one:
 * `menu` is set, the frame returns 0, and the device draws the menu. When an
 * item is chosen the device puts the variables back as they were at the start
 * of that frame and runs it again, and this time gfx_showmenu returns the item.
 */
var Gfx = (function () {
  'use strict';
  function Host(g) {
    this.g = g;
    this.fonts = { 0: { name: 'Arial', size: 13, flags: 0 } };
    this.font = 0;
    this.menu = null;        // { text, x, y } asked for this frame
    this.choice = 0;         // the item to give gfx_showmenu on the replayed frame
    this.slots = null;
  }
  Host.prototype.begin = function (g, fx) {
    this.g = g;
    if (!this.slots || this.fx !== fx) {
      this.fx = fx;
      var s = fx.slots;
      this.slots = { r: s.gfx_r, g: s.gfx_g, b: s.gfx_b, a: s.gfx_a, x: s.gfx_x, y: s.gfx_y, texth: s.gfx_texth,
                     mx: s.mouse_x, my: s.mouse_y, clear: s.gfx_clear };
    }
    this.menu = null;
    this.applyFont();
  };
  Host.prototype.v = function (k) { return this.fx.v[this.slots[k]]; };
  Host.prototype.set = function (k, x) { this.fx.v[this.slots[k]] = x; };
  // Every colour the script sets goes through Palette.tone: the house scheme
  // becomes Live's, other greys lose their tint, other colours stay.
  function toned(r, g, b) { return typeof Palette !== 'undefined' ? Palette.tone(r, g, b) : [clamp(r), clamp(g), clamp(b)]; }
  Host.prototype.colour = function () {
    var c = toned(this.v('r') || 0, this.v('g') || 0, this.v('b') || 0);
    this.g.set_source_rgba(c[0], c[1], c[2], clamp(this.v('a')));
  };
  // EEL2 strings are bytes; REAPER draws them as UTF-8.
  function utf8(s) { try { return decodeURIComponent(escape(s)); } catch (e) { return s; } }
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : (x || 0); }
  function num(x, d) { return x === undefined || x !== x ? d : x; }

  // ------------------------------------------------------------ colour ---
  Host.prototype.gfx_set = function (fx, r, g, b, a) {
    r = num(r, 0);
    this.set('r', r); this.set('g', num(g, r)); this.set('b', num(b, r)); this.set('a', num(a, 1));
    return 0;
  };

  // ------------------------------------------------------------ shapes ---
  Host.prototype.gfx_rect = function (fx, x, y, w, h, filled) {
    if (!(w > 0 && h > 0)) return 0;
    this.colour();
    if (num(filled, 1)) { this.g.rectangle(x, y, w, h); this.g.fill(); }
    else { this.g.set_line_width(1); this.g.rectangle(x + 0.5, y + 0.5, w - 1, h - 1); this.g.stroke(); }
    return 0;
  };
  Host.prototype.gfx_line = function (fx, x1, y1, x2, y2) {
    this.colour();
    this.g.set_line_width(1);
    this.g.move_to(x1 + 0.5, y1 + 0.5); this.g.line_to(x2 + 0.5, y2 + 0.5); this.g.stroke();
    return 0;
  };
  Host.prototype.gfx_lineto = function (fx, x, y) {
    this.gfx_line(fx, this.v('x'), this.v('y'), x, y);
    this.set('x', x); this.set('y', y);
    return 0;
  };
  Host.prototype.gfx_circle = function (fx, x, y, r, fill) {
    this.colour();
    this.g.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
    if (num(fill, 0)) this.g.fill(); else { this.g.set_line_width(1); this.g.stroke(); }
    return 0;
  };
  Host.prototype.gfx_arc = function (fx, x, y, r, a1, a2) {
    this.colour();
    this.g.set_line_width(1);
    this.g.arc(x, y, Math.max(0, r), a1 - Math.PI / 2, a2 - Math.PI / 2);
    this.g.stroke();
    return 0;
  };
  Host.prototype.gfx_roundrect = function (fx, x, y, w, h, radius) {
    this.colour();
    this.g.set_line_width(1);
    this.g.rectangle_rounded(x + 0.5, y + 0.5, w, h, radius * 2, radius * 2);
    this.g.stroke();
    return 0;
  };
  Host.prototype.gfx_triangle = function (fx) {
    var p = Array.prototype.slice.call(arguments, 1);
    if (p.length < 6) return 0;
    this.colour();
    this.g.move_to(p[0], p[1]);
    for (var i = 2; i + 1 < p.length; i += 2) this.g.line_to(p[i], p[i + 1]);
    this.g.close_path();
    this.g.fill();
    return 0;
  };
  Host.prototype.gfx_gradrect = function (fx, x, y, w, h, r, g, b, a) {
    var c = toned(r || 0, g || 0, b || 0);
    this.g.set_source_rgba(c[0], c[1], c[2], clamp(num(a, 1)));
    this.g.rectangle(x, y, w, h); this.g.fill();
    return 0;
  };

  // -------------------------------------------------------------- text ---
  // gfx_setfont(idx, name, size, flags): flags is a character code, 'b' bold, 'i' italic.
  Host.prototype.gfx_setfont = function (fx, idx, name, size, flags) {
    idx = Math.trunc(num(idx, 0));
    if (name !== undefined && idx > 0) {
      this.fonts[idx] = { name: fx.str(name) || 'Arial', size: num(size, 13), flags: Math.trunc(num(flags, 0)) };
    }
    this.font = this.fonts[idx] ? idx : 0;
    this.applyFont();
    return 1;
  };
  Host.prototype.gfx_getfont = function () { return this.font; };
  Host.prototype.applyFont = function () {
    var f = this.fonts[this.font] || this.fonts[0], fl = f.flags;
    // REAPER's names for the system face are not names Max can ask for
    var face = /^\./.test(f.name) || /^segoe/i.test(f.name) ? 'Arial' : f.name;
    var bold = fl === 98 || ((fl >> 8) & 255) === 98 || ((fl >> 16) & 255) === 98;
    var italic = fl === 105 || ((fl >> 8) & 255) === 105 || ((fl >> 16) & 255) === 105;
    this.g.select_font_face(face, italic ? 'italic' : 'normal', bold ? 'bold' : 'normal');
    this.g.set_font_size(f.size);
    this.size = f.size;
    if (this.slots) this.set('texth', Math.round(f.size));
  };
  Host.prototype.measure = function (s) {
    var m = this.g.text_measure(s);
    return [m[0], Math.max(m[1], this.size)];
  };
  Host.prototype.gfx_measurestr = function (fx, s) { this.fx.gm = this.measure(utf8(fx.str(s))); return this.fx.gm[0]; };
  Host.prototype.gfx_measurechar = function (fx, c) { this.fx.gm = this.measure(String.fromCharCode(c)); return this.fx.gm[0]; };
  Host.prototype.text = function (s, flags, right, bottom) {
    var x = this.v('x'), y = this.v('y'), m = this.measure(s);
    flags = Math.trunc(num(flags, 0));
    if (right !== undefined && !(flags & 256)) {
      if (flags & 1) x = x + (right - x - m[0]) / 2; else if (flags & 2) x = right - m[0];
      if (flags & 4) y = y + (bottom - y - m[1]) / 2; else if (flags & 8) y = bottom - m[1];
    }
    this.colour();
    this.g.move_to(x, y + this.size * 0.8);
    this.g.show_text(s);
    this.set('x', x + m[0]);
    return 0;
  };
  Host.prototype.gfx_drawstr = function (fx, s, flags, right, bottom) { return this.text(utf8(fx.str(s)), flags, right, bottom); };
  Host.prototype.gfx_drawchar = function (fx, c) { return this.text(String.fromCharCode(c)); };
  Host.prototype.gfx_drawnumber = function (fx, n, digits) { return this.text(Number(n).toFixed(Math.max(0, Math.trunc(num(digits, 0))))); };
  Host.prototype.gfx_printf = function (fx, fmt) {
    var args = Array.prototype.slice.call(arguments, 2);
    var s = fx.str(fmt).replace(/%(-?\d*)(?:\.(\d+))?([dfsxXc%])/g, function (m, w, p, k) {
      if (k === '%') return '%';
      var a = args.shift();
      if (k === 's') return fx.str(a);
      if (k === 'c') return String.fromCharCode(a);
      if (k === 'x' || k === 'X') { var h = Math.trunc(a).toString(16); return k === 'X' ? h.toUpperCase() : h; }
      return k === 'd' ? String(Math.trunc(a)) : Number(a).toFixed(p === undefined ? 6 : +p);
    });
    return this.text(utf8(s));
  };

  // ------------------------------------------------------------- input ---
  // gfx_getchar(65536) asks about the window: 1 it has focus, 2 it is shown,
  // 4 the mouse is in it. With no argument it is the next key typed, which the
  // window's [key] hands in (Host.key); with a key it asks whether it is held.
  Host.prototype.gfx_getchar = function (fx, c) {
    if (c === 65536) return 1 | 2 | (this.mouseIn ? 4 : 0);
    if (c) return 0;
    return this.keys && this.keys.length ? this.keys.shift() : 0;
  };
  // Max's key codes as REAPER's gfx_getchar gives them: the arrows and the
  // editing keys are four-letter codes there.
  var KEYS = { 28: 0x6C656674, 29: 0x72676874, 30: 0x7570, 31: 0x646F776E, 127: 0x64656C, 8: 8, 9: 9, 13: 13, 27: 27,
               '-9': 0x6C656674, '-10': 0x72676874, '-11': 0x7570, '-12': 0x646F776E };
  Host.prototype.key = function (code) {
    (this.keys = this.keys || []).push(KEYS[code] !== undefined ? KEYS[code] : code);
    if (this.keys.length > 32) this.keys.shift();
  };
  Host.prototype.gfx_showmenu = function (fx, s) {
    if (this.choice) { var k = this.choice; this.choice = 0; return k; }
    this.menu = { text: utf8(fx.str(s)), x: this.v('x'), y: this.v('y') };
    return 0;
  };
  Host.prototype.gfx_setcursor = function () { return 0; };
  Host.prototype.gfx_getdropfile = function () { return 0; };
  Host.prototype.gfx_update = function () { return 0; };

  // A menu as gfx_showmenu writes it: items split by |, '#' greyed, '!'
  // ticked, '>' opens a submenu, '<' closes one. Numbered as REAPER numbers
  // them: every item that is not a submenu's title, in order, from 1.
  function parseMenu(text) {
    var out = [], depth = 0, n = 0;
    String(text).split('|').forEach(function (raw) {
      var t = raw, grey = false, tick = false, opens = false, closes = false;
      for (;;) {
        var c = t.charAt(0);
        if (c === '#') { grey = true; t = t.slice(1); } else if (c === '!') { tick = true; t = t.slice(1); }
        else if (c === '>') { opens = true; t = t.slice(1); } else if (c === '<') { closes = true; t = t.slice(1); } else break;
      }
      if (opens) { out.push({ label: t, title: true, depth: depth }); depth++; return; }
      if (t === '' && !closes) { out.push({ rule: true, depth: depth }); return; }
      n++;
      out.push({ label: t, index: n, grey: grey, tick: tick, depth: depth });
      if (closes) depth = Math.max(0, depth - 1);
    });
    return out;
  }

  // gfx_clear's colour (r + g * 256 + b * 65536) as Live draws it.
  function clearColour(c) { return toned((c & 255) / 255, ((c >> 8) & 255) / 255, ((c >> 16) & 255) / 255); }

  // The menu gfx_showmenu asked for, drawn the same in every device.
  var ITEM_H = 20;
  function drawMenu(g, r, items, hover) {
    var P = Palette.C, rgb = Palette.rgb, c;
    c = rgb(P.popup); g.set_source_rgba(c[0], c[1], c[2], 1); g.rectangle(r[0], r[1], r[2], r[3]); g.fill();
    c = rgb(P.edge); g.set_source_rgba(c[0], c[1], c[2], 1); g.set_line_width(1); g.rectangle(r[0] + 0.5, r[1] + 0.5, r[2] - 1, r[3] - 1); g.stroke();
    items.forEach(function (it, i) {
      var y = r[1] + 4 + i * ITEM_H;
      if (it.rule) { c = rgb(P.rule); g.set_source_rgba(c[0], c[1], c[2], 1); g.rectangle(r[0] + 6, y + ITEM_H / 2, r[2] - 12, 1); g.fill(); return; }
      var on = i === hover && it.index && !it.grey;
      if (on) { c = rgb(P.accent); g.set_source_rgba(c[0], c[1], c[2], 1); g.rectangle(r[0] + 2, y, r[2] - 4, ITEM_H); g.fill(); }
      c = rgb(on ? P.ink : it.grey || it.title ? P.dim : P.text);
      g.set_source_rgba(c[0], c[1], c[2], 1);
      g.move_to(r[0] + 22 + it.depth * 12, y + 14);
      g.show_text(it.label);
      if (it.tick) { g.move_to(r[0] + 7 + it.depth * 12, y + 14); g.show_text('✓'); }
    });
  }

  return { Host: Host, parseMenu: parseMenu, clearColour: clearColour, drawMenu: drawMenu, ITEM_H: ITEM_H };
})();


/* ---- kit/live.js ---- */
/* The Live set, as the family's devices need it: the song's tempo, meter and
 * scale, the notes of the clip being edited, somewhere to put new notes, and
 * a way to hear notes before they are used.
 *
 * Everything goes through the Live Object Model (LiveAPI). Times are beats,
 * which in Live are quarter notes - the unit every family engine already
 * speaks - so nothing is converted but the field names.
 */
var Live = (function () {
  'use strict';
  function api(path) { return new LiveAPI(null, path); }
  function one(a, prop) { var v = a.get(prop); return Array.isArray(v) ? v[0] : v; }
  function exists(a) { return a && Number(a.id) !== 0; }
  function json(v) {
    if (typeof v === 'string') return JSON.parse(v);
    if (Array.isArray(v) && typeof v[0] === 'string' && v.length === 1) return JSON.parse(v[0]);
    return v;
  }

  // Live 12's scale names, as ScaleView numbers its scales (1-16). A scale
  // ScaleView has no name for is left out: the device keeps its own key.
  var SCALE = {
    'Major': 1, 'Minor': 2, 'Harmonic Minor': 3, 'Dorian': 5, 'Phrygian': 6, 'Lydian': 7,
    'Mixolydian': 8, 'Major Pentatonic': 10, 'Minor Pentatonic': 11, 'Minor Blues': 13,
    'Whole Tone': 14, 'Whole-half Dim.': 15, 'Half-whole Dim.': 16
  };
  // ScaleView's eighteen roots, and the spelling a key on each pitch class
  // takes: flats for the major side, sharps where a minor key has them.
  var ROOTS = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B', 'Cb'];
  var MAJOR_SIDE = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  var MINOR_SIDE = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  var MINORISH = { 2: 1, 3: 1, 5: 1, 6: 1, 11: 1, 13: 1 };
  var SCALE_NAMES = ['Major', 'Minor (Natural)', 'Harmonic Minor', 'Ionian', 'Dorian', 'Phrygian', 'Lydian',
                     'Mixolydian', 'Aeolian', 'Major Pentatonic', 'Minor Pentatonic', 'Major Blues', 'Minor Blues',
                     'Whole Tone', 'Diminished Whole-Half', 'Diminished Half-Whole'];

  // Live's scale (a root pitch class and a name) as the family's key, or
  // null for a scale ScaleView does not have.
  function keyOf(pc, name) {
    var sc = SCALE[String(name)];
    if (!sc) return null;
    return { root: ROOTS.indexOf((MINORISH[sc] ? MINOR_SIDE : MAJOR_SIDE)[((+pc % 12) + 12) % 12]) + 1, scale: sc };
  }

  function song() {
    var s = api('live_set');
    var out = { tempo: +one(s, 'tempo') || 120, num: +one(s, 'signature_numerator') || 4,
                den: +one(s, 'signature_denominator') || 4, playing: !!+one(s, 'is_playing'),
                position: +one(s, 'current_song_time') || 0, key: null };
    var mode = s.get('scale_mode');
    if (mode !== undefined && mode !== null) {
      var name = String(one(s, 'scale_name')), pc = +one(s, 'root_note');
      out.liveScale = { on: !!+(Array.isArray(mode) ? mode[0] : mode), name: name, root: pc };
      out.key = keyOf(pc, name);
    }
    return out;
  }

  function detailClip() {
    var c = api('live_set view detail_clip');
    if (!exists(c) || !+one(c, 'is_midi_clip')) return null;
    return c;
  }

  // A clip's notes that start in a stretch of it, every field as Live has it.
  function notesIn(clip, from, span) {
    var raw = json(clip.call('get_notes_extended', 0, 128, from, span));
    if (!raw || !Array.isArray(raw.notes)) throw new Error('its notes can’t be read');
    return raw.notes;
  }

  // The clip being edited: its selected notes if any are selected, else every
  // note in its loop. Starts are from the start of what was taken.
  function clipNotes() {
    var c = detailClip();
    if (!c) return null;
    var from = +one(c, 'loop_start') || 0, to = +one(c, 'loop_end') || 0;
    var raw = null, selected = false;
    try { raw = json(c.call('get_selected_notes_extended')); selected = raw && raw.notes && raw.notes.length > 0; } catch (e) { raw = null; }
    if (!selected) raw = json(c.call('get_notes_extended', 0, 128, from, Math.max(0, to - from)));
    var notes = ((raw && raw.notes) || []).filter(function (n) { return !n.mute; }).map(function (n) {
      return { start: n.start_time, len: n.duration, pitch: n.pitch, vel: Math.round(n.velocity), id: n.note_id };
    });
    var first = selected && notes.length ? Math.min.apply(null, notes.map(function (n) { return n.start; })) : from;
    var beats = to - from;
    if (selected) {
      var bar = 4, end = 0;
      notes.forEach(function (n) { end = Math.max(end, n.start + n.len); });
      first = Math.floor(first / bar) * bar;
      beats = Math.ceil((end - first) / bar) * bar;
    }
    var ids = notes.map(function (n) { return n.id; });
    notes.forEach(function (n) { n.start -= first; delete n.id; });
    notes.sort(function (a, b) { return a.start - b.start || a.pitch - b.pitch; });
    return { notes: notes, beats: beats, name: String(one(c, 'name') || ''), selected: selected, drums: drumTrack(),
             clip: Number(c.id), from: first, sets: [ids] };   // where This Clip puts a result back
  }

  // A track whose instrument is a Drum Rack plays drums: its note numbers name
  // drums, not pitches, and the engines treat them that way.
  function drumTrack() {
    try {
      var track = api('this_device canonical_parent'), n = track.getcount('devices');
      for (var i = 0; i < n; i++) if (+one(api(track.unquotedpath + ' devices ' + i), 'can_have_drum_pads')) return true;
    } catch (e) { /* not known: not drums */ }
    return false;
  }

  function liveNotes(notes, lowest) {
    lowest = lowest || 0;
    return { notes: notes.map(function (n) {
      return { pitch: Math.max(0, Math.min(127, Math.round(n.pitch))), start_time: Math.max(lowest, n.start),
               duration: Math.max(1 / 128, n.len), velocity: Math.max(1, Math.min(127, Math.round(n.vel || 100))), mute: 0 };
    }) };
  }

  function undoable(fn) {
    var s = api('live_set');
    try { s.call('begin_undo_step'); } catch (e) { /* Live before 11.1 */ }
    try { return fn(); } finally { try { s.call('end_undo_step'); } catch (e2) { /* as above */ } }
  }

  // A change to the set is whole, or it does not happen. `fn` is given `undo`,
  // to say how to take back each thing it makes as it makes it; Live refuses
  // most things silently, so `fn` checks each one and throws. What was made is
  // then taken back, last first, inside the same undo step.
  function whole(fn) {
    return undoable(function () {
      var back = [];
      try { return fn(function (f) { back.push(f); }); } catch (e) {
        var left = false;
        while (back.length) { try { back.pop()(); } catch (e2) { left = true; } }
        return { ok: false, message: 'Live couldn’t finish this: ' + String(e.message || e) + '. ' +
                 (left ? 'Part of the change is still there. Use Undo in Live to take it back.' : 'So nothing was changed.') };
      }
    });
  }
  function must(ok, why) { if (!ok) throw new Error(why); }
  // Writes notes to a clip just made. None there afterwards means a refusal.
  function fill(clip, notes, beats) {
    if (!notes.length) return;
    clip.call('add_new_notes', liveNotes(notes));
    must(notesIn(clip, 0, Math.max(beats, 1)).length > 0, 'the notes weren’t added');
  }

  function show(clip) {
    try { api('live_set view').set('detail_clip', 'id', Number(clip.id)); } catch (e) { /* the clip is made either way */ }
  }

  function selectedScene() {
    var scene = api('live_set view selected_scene'), n = api('live_set').getcount('scenes');
    for (var i = 0; i < n; i++) if (Number(api('live_set scenes ' + i).id) === Number(scene.id)) return i;
    return 0;
  }
  function thisTrack() {
    var track = api('this_device canonical_parent');
    if (!exists(track) || !+one(track, 'has_midi_input')) return null;
    return track;
  }
  // Where this device's track is in the set, for putting new tracks beside it.
  function trackIndex(track) {
    var n = api('live_set').getcount('tracks');
    for (var i = 0; i < n; i++) if (Number(api('live_set tracks ' + i).id) === Number(track.id)) return i;
    return n - 1;
  }
  function clipInSlot(slot, notes, beats, name, undo) {
    slot.call('create_clip', Math.max(1, beats));
    var clip = api(slot.unquotedpath + ' clip');
    must(exists(clip), 'the clip wasn’t made');
    undo(function () { slot.call('delete_clip'); });
    if (name) clip.set('name', name);
    fill(clip, notes, beats);
    return clip;
  }
  function freeSlot(track, from) {
    var n = track.getcount('clip_slots');
    for (var k = 0; k < n; k++) {
      var at = (from + k) % n, slot = api(track.unquotedpath + ' clip_slots ' + at);
      if (!+one(slot, 'has_clip')) return { slot: slot, at: at };
    }
    return null;
  }
  function arrangementClipOn(track, notes, beats, name, at, undo) {
    var before = track.getcount('arrangement_clips');
    try { track.call('create_midi_clip', at, Math.max(1, beats)); } catch (e) { /* checked below */ }
    var count = track.getcount('arrangement_clips');
    if (!(count > before)) return false;
    for (var i = 0; i < count; i++) {
      var clip = api(track.unquotedpath + ' arrangement_clips ' + i);
      if (Math.abs((+one(clip, 'start_time') || 0) - at) < 1e-6) {
        undo(function () { track.call('delete_clip', 'id', Number(clip.id)); });
        if (name) clip.set('name', name);
        fill(clip, notes, beats);
        return true;
      }
    }
    throw new Error('the new clip can’t be found');
  }

  // New notes, as a new clip in the first free slot on this device's track,
  // from the selected scene down. `more` are further parts ({name, notes}),
  // each on a new MIDI track after this one, in the same scene. Returns what
  // happened, for the status line.
  function newClip(notes, beats, name, more) {
    var track = thisTrack();
    if (!track) return { ok: false, message: 'This device needs to be on a MIDI track.' };
    var free = freeSlot(track, selectedScene());
    if (!free) return { ok: false, message: 'Every clip slot on this track is full. Add a scene, then try again.' };
    return whole(function (undo) {
      var clip = clipInSlot(free.slot, notes, beats, name, undo);
      var made = newTracks(track, more, undo, function (t) {
        clipInSlot(api(t.unquotedpath + ' clip_slots ' + free.at), this.notes, beats, this.name, undo);
      });
      show(clip);
      return { ok: true, message: 'Added a clip in scene ' + (free.at + 1) + (made ? ', and ' + made + ' on new tracks beside it.' : '.') };
    });
  }

  // New notes on a new MIDI track beside this one, in the selected scene:
  // a suggestion goes with the music it was made for, not over it.
  function newTrackClip(notes, beats, name, more) {
    var track = thisTrack();
    if (!track) return { ok: false, message: 'This device needs to be on a MIDI track.' };
    var scene = selectedScene();
    return whole(function (undo) {
      var parts = [{ name: name, notes: notes }].concat(more || []);
      newTracks(track, parts, undo, function (t) { show(clipInSlot(api(t.unquotedpath + ' clip_slots ' + scene), this.notes, beats, this.name, undo)); });
      return { ok: true, message: parts.length === 1 ? 'Added a track beside this one, with the clip in scene ' + (scene + 1) + '.'
                                                     : 'Added ' + parts.length + ' tracks beside this one, with the clips in scene ' + (scene + 1) + '.' };
    });
  }

  // Each further part on a new MIDI track, in order, after this one.
  function newTracks(track, more, undo, put) {
    if (!more || !more.length) return '';
    var at = trackIndex(track), song = api('live_set');
    more.forEach(function (part, k) {
      // Checked before it is named: a refusal would leave the next track, the user's own, in its place.
      var before = song.getcount('tracks');
      song.call('create_midi_track', at + 1 + k);
      must(song.getcount('tracks') > before, 'the track wasn’t made');
      undo(function () { song.call('delete_track', at + 1 + k); });
      var t = api('live_set tracks ' + (at + 1 + k));
      t.set('name', part.name);
      put.call(part, t);
    });
    return more.length === 1 ? 'one more part' : more.length + ' more parts';
  }

  function remove(clip, ids, from, span) {
    function left() {
      var there = {};
      notesIn(clip, from, span).forEach(function (n) { there[n.note_id] = true; });
      return ids.some(function (id) { return there[id]; });
    }
    for (var i = 0; i < ids.length; i += 128) clip.call.apply(clip, ['remove_notes_by_id'].concat(ids.slice(i, i + 128)));
    if (ids.length && left()) clip.call('remove_notes_by_id', ids);   // the ids as one list
    must(!ids.length || !left(), 'the old notes weren’t removed');
  }
  // A note as Live gave it, in the fields add_new_notes takes.
  function asRead(n) {
    var out = {};
    ['pitch', 'start_time', 'duration', 'velocity', 'mute', 'probability', 'velocity_deviation', 'release_velocity'].forEach(function (k) {
      if (n[k] !== undefined) out[k] = n[k];
    });
    return out;
  }
  function sameNotes(a, b) {
    function key(list) {
      return list.map(function (n) { return [n.pitch, n.start_time, n.duration, +n.mute].join(' '); }).sort().join('|');
    }
    return key(a) === key(b);
  }

  // New notes in the clip being edited, in place of what was there. `taken` is
  // what clipNotes gave when the music was read. Selected notes, in the clip
  // they came from, are replaced where they were and nothing else is touched;
  // otherwise the result takes the place of every note in the loop. Notes that
  // are not heard - muted, or outside the loop - always stay.
  function replaceInClip(notes, beats, taken) {
    var c = detailClip();
    if (!c) return { ok: false, message: 'No MIDI clip is open. Open one in Detail View, then try again.' };
    var name = '“' + (String(one(c, 'name') || '') || 'the clip') + '”';
    var loopStart = +one(c, 'loop_start') || 0, loopEnd = +one(c, 'loop_end') || 0;
    var part = !!(taken && taken.selected && taken.clip === Number(c.id));
    var from = part ? taken.from : loopStart, span = part ? beats : Math.max(beats, loopEnd - loopStart);
    var before, old;
    try { before = notesIn(c, from, span); } catch (e) {
      return { ok: false, message: 'The notes in ' + name + ' can’t be read, so nothing was changed.' };
    }
    if (part) {
      // The notes last put here, or the ones first taken if Undo brought them back.
      var here = {};
      before.forEach(function (n) { here[n.note_id] = true; });
      taken.sets.forEach(function (ids) { if (ids.length && ids.every(function (id) { return here[id]; })) old = ids; });
      if (!old) return { ok: false, message: 'The notes taken from ' + name + ' have changed. Select them, click Use Clip, then try again.' };
    } else {
      if (before.some(function (n) { return n.start_time >= loopEnd; })) {
        return { ok: false, message: name + ' has notes after its loop, where this would go. Choose New Clip instead.' };
      }
      old = before.filter(function (n) { return !+n.mute; }).map(function (n) { return n.note_id; });
    }
    return whole(function (undo) {
      undo(function () {
        if (+one(c, 'loop_end') !== loopEnd) c.set('loop_end', loopEnd);
        if (sameNotes(notesIn(c, from, span), before)) return;
        c.call('remove_notes_extended', 0, 128, from, span);
        if (before.length) c.call('add_new_notes', { notes: before.map(asRead) });
        var now = notesIn(c, from, span);
        must(sameNotes(now, before), 'the notes weren’t put back');
        // Put back, they have new ids: match them so the selection is still known.
        if (part) {
          var spare = now.slice();
          taken.sets.push(before.filter(function (n) { return old.indexOf(n.note_id) >= 0; }).map(function (n) {
            for (var i = 0; i < spare.length; i++) if (sameNotes([spare[i]], [n])) return spare.splice(i, 1)[0].note_id;
          }));
        }
      });
      remove(c, old, from, span);
      var kept = {};
      notesIn(c, from, span).forEach(function (n) { kept[n.note_id] = true; });
      c.call('add_new_notes', liveNotes(notes.map(function (n) {
        return { start: n.start + from, len: n.len, pitch: n.pitch, vel: n.vel };
      }), from));
      var added = notesIn(c, from, span).map(function (n) { return n.note_id; }).filter(function (id) { return !kept[id]; });
      must(!notes.length || added.length > 0, 'the new notes weren’t added');
      if (!part && loopEnd < from + beats) {
        c.set('loop_end', from + beats);
        must(+one(c, 'loop_end') >= from + beats - 1e-6, 'the loop couldn’t be made longer');
      }
      if (part) taken.sets.push(added);
      return { ok: true, message: 'Replaced ' + (part ? 'the selected notes' : 'the notes') + ' in ' + name + '.' };
    });
  }

  // New notes in the Arrangement at the insert marker, on this device's track
  // (Track.create_midi_clip, Live 12.2 and later); further parts as above.
  function arrangementClip(notes, beats, name, more) {
    var track = thisTrack();
    if (!track) return { ok: false, message: 'This device needs to be on a MIDI track.' };
    var at = +one(api('live_set'), 'current_song_time') || 0;
    return whole(function (undo) {
      if (!arrangementClipOn(track, notes, beats, name, at, undo)) {
        return { ok: false, message: 'This version of Live can\u2019t add Arrangement clips from a device. Choose New Clip instead.' };
      }
      var made = newTracks(track, more, undo, function (t) {
        must(arrangementClipOn(t, this.notes, beats, this.name, at, undo), 'the clip wasn’t made');
      });
      return { ok: true, message: 'Added a clip to the Arrangement at beat ' + (Math.round(at * 100) / 100 + 1) +
               (made ? ', and ' + made + ' on new tracks beside it.' : '.') };
    });
  }

  // ------------------------------------------------------------ player ---
  // Notes heard through this device's MIDI out: the instrument after it on
  // the track plays them. A Task ticks every few milliseconds and sends what
  // is due; nothing waits on the transport.
  function Player(send) {
    this.send = send; this.events = []; this.pos = 0; this.t0 = 0; this.task = null; this.sounding = {};
    this.onEnd = null;
  }
  Player.prototype.play = function (notes, tempo, onEnd) {
    this.stop();
    var ms = 60000 / (tempo || 120), ev = [];
    notes.forEach(function (n) {
      ev.push({ t: n.start * ms, on: true, pitch: n.pitch, vel: n.vel || 100 });
      ev.push({ t: (n.start + n.len) * ms - 1, on: false, pitch: n.pitch });
    });
    ev.sort(function (a, b) { return a.t - b.t || (a.on === b.on ? 0 : a.on ? 1 : -1); });
    this.events = ev; this.pos = 0; this.t0 = Date.now(); this.onEnd = onEnd || null;
    var self = this;
    this.task = new Task(function () { self.tick(); }, this);
    this.task.interval = 4;
    this.task.repeat();
    this.tick();
  };
  Player.prototype.tick = function () {
    var now = Date.now() - this.t0;
    while (this.pos < this.events.length && this.events[this.pos].t <= now) {
      var e = this.events[this.pos++];
      if (e.on) { this.sounding[e.pitch] = (this.sounding[e.pitch] || 0) + 1; this.send([0x90, e.pitch, Math.max(1, Math.min(127, Math.round(e.vel)))]); }
      else if (this.sounding[e.pitch]) { this.sounding[e.pitch]--; this.send([0x80, e.pitch, 0]); }
    }
    if (this.pos >= this.events.length) {
      var end = this.onEnd;
      this.stop();
      if (end) end();
    }
  };
  Player.prototype.playing = function () { return !!this.task; };
  Player.prototype.stop = function () {
    if (this.task) { this.task.cancel(); this.task.freepeer && this.task.freepeer(); this.task = null; }
    var self = this;
    Object.keys(this.sounding).forEach(function (p) {
      for (var i = 0; i < self.sounding[p]; i++) self.send([0x80, +p, 0]);
    });
    this.sounding = {};
    this.onEnd = null;
  };

  return { song: song, clipNotes: clipNotes, newClip: newClip, newTrackClip: newTrackClip, replaceInClip: replaceInClip,
           arrangementClip: arrangementClip, drumTrack: drumTrack, Player: Player, ROOTS: ROOTS, SCALE_NAMES: SCALE_NAMES,
           keyOf: keyOf };
})();


/* ---- actions.js ---- */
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


/* ---- kit/jsfx_device.js ---- */
/* A family JSFX as a Max for Live MIDI effect: the .jsfx itself, unchanged,
 * on Middaw's EEL2 runtime, with its own @gfx window drawn in this [v8ui].
 *
 * The [v8ui] sits in the device's window subpatcher, which the device strip's
 * Show Window button opens. Its code runs whether the window is open or not.
 *
 * A Task ticks every few milliseconds: the MIDI that arrived since the last
 * tick goes in, a block as long as the time that passed is run, and what the
 * plug-in sends comes straight out. Live's tempo, meter, transport and song
 * position are what REAPER would give it.
 *
 * Expects, before it: Gfx, Live, MiddawJSFX, and DEVICE = { main, files,
 * actions? }. A device's own buttons (Load Clip, Insert the Take) are in
 * ACTIONS, defined in the repository's ableton/actions.js, which shares this
 * file's global scope: its own functions must not reuse a name defined here
 * (send, say, load, tick...), or this file's takes its place.
 * Inlet 0: bang (Live is ready), MIDI bytes, restore, and the strip's
 * commands. Outlets: 0 MIDI bytes, 1 the saved state to [pattr], 2 the
 * strip's status line.
 *
 * DEVICE.audio: the sound is gen~'s (ableton/kit/jsfx2gen.js), not this
 * file's. The plug-in here runs @init, @slider and @gfx only, for its window;
 * what its sliders say goes to gen~ (outlet 3, "sliderN value"), with Live's
 * tempo and transport, and MIDI goes to gen~ through the buffer~ the patcher
 * names in "mqname" (three values a message, the count at 0).
 */
inlets = 1;
outlets = DEVICE.audio ? (DEVICE.drops ? 5 : 4) : 3;
mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

var SR = 48000;
var ACTIONS = typeof ACTIONS === 'undefined' ? {} : ACTIONS;

// The bundle keeps files as bytes; the runtime reads a .jsfx as text.
function source(name) {
  var t = DEVICE.files[name];
  if (t === undefined) return null;
  try { return decodeURIComponent(escape(t)); } catch (e) { return t; }
}
var fx = new MiddawJSFX.JSFX(source(DEVICE.main), { gfx: true, sampleRate: SR, readImport: source });
fx.init(SR);

var D = {
  ready: false, pending: null, task: null, last: 0, beat: 0, pos: 0,
  midiIn: [], running: [], status: '', host: new Gfx.Host(mgraphics),
  mouse: { x: -1, y: -1, cap: 0, wheel: 0 }, release: false, frameSaw: true,
  menu: null, menuSnap: null, menuMouse: null, frames: 0, song: { tempo: 120, num: 4, den: 4, playing: false }
};

function say(msg) { D.status = msg || ''; outlet(2, 'set', D.status); }
function send(data) { for (var i = 0; i < data.length; i++) outlet(0, data[i]); }

// ---------------------------------------------------------------- MIDI --
// [midiin] gives a byte at a time; a message is whole once its data are in.
function msg_int(b) {
  b = b & 255;
  if (b >= 0xF8) return;                      // real-time: not passed to the plug-in
  if (b & 0x80) { D.running = [b]; return; }
  if (!D.running.length) return;
  D.running.push(b);
  var st = D.running[0] & 0xF0, need = (st === 0xC0 || st === 0xD0) ? 2 : 3;
  if (D.running[0] >= 0xF0) { D.running = []; return; }  // system messages are not passed on
  if (D.running.length === need) {
    D.midiIn.push(need === 2 ? [D.running[0], D.running[1], 0] : D.running.slice());
    D.running = [D.running[0]];
  }
}

// --------------------------------------------------------------- clock --
function readSong() {
  try {
    var s = Live.song();
    D.song = { tempo: s.tempo, num: s.num, den: s.den, playing: s.playing, position: s.position };
  } catch (e) { /* outside Live */ }
}
// ------------------------------------------------------------ gen~ ----
var GEN = { sent: {}, mq: null, written: 0, CAP: 256, every: 0 };
function mqname(name) {
  try { GEN.mq = new Buffer(String(name)); } catch (e) { GEN.mq = null; }
}
function toGen() {
  fx.file.sliders.forEach(function (sl) {
    var v = fx.sliderByIndex(sl.index);
    if (GEN.sent[sl.index] !== v) { GEN.sent[sl.index] = v; outlet(3, 'slider' + sl.index, v); }
  });
  (DEVICE.fromWindow || []).forEach(function (n) {
    var v = fx.getVar(n);
    if (GEN.sent['w_' + n] !== v) { GEN.sent['w_' + n] = v; outlet(3, 'w_' + n, v); }
  });
  if ((GEN.every++ % 12) === 0) {
    outlet(3, 'tempo', D.song.tempo); outlet(3, 'play_state', D.song.playing ? 1 : 0);
    outlet(3, 'beat_position', D.song.playing ? D.song.position : D.beat);
    outlet(3, 'ts_num', D.song.num); outlet(3, 'ts_denom', D.song.den);
  }
}
function midiToGen(data) {
  if (!GEN.mq) return;
  var at = 1 + 3 * (GEN.written % GEN.CAP);
  GEN.mq.poke(1, at, [data[0], data[1], data[2]]);
  GEN.written++;
  GEN.mq.poke(1, 0, GEN.written);
}

function tick() {
  if (DEVICE.audio) {
    if ((D.frames++ & 63) === 0) readSong();
    if (D.midiIn.length) { D.midiIn.forEach(midiToGen); D.midiIn = []; }
    if ((D.frames % 5) === 0) toGen();
    if (ACTIONS.tick) ACTIONS.tick(fx);
    if ((D.frames & 511) === 0) save();
    return;
  }
  var now = Date.now();
  var ms = Math.min(100, Math.max(0, now - D.last));
  D.last = now;
  if ((D.frames++ & 63) === 0 || D.song.playing) readSong();
  var n = Math.max(1, Math.round(ms * SR / 1000));
  var spb = SR * 60 / D.song.tempo;
  fx.setTime({ tempo: D.song.tempo, num: D.song.num, den: D.song.den, playState: D.song.playing ? 1 : 0,
               beat: D.song.playing ? D.song.position : D.beat, seconds: (D.song.playing ? D.song.position : D.beat) * 60 / D.song.tempo });
  if (!D.song.playing) D.beat += n / spb;
  var midi = D.midiIn.map(function (data) { return { offset: 0, data: data }; });
  D.midiIn = [];
  var out = fx.process(n, null, null, midi);
  for (var i = 0; i < out.length; i++) send(out[i].data);
  if (ACTIONS.tick) ACTIONS.tick(fx);
  if ((D.frames & 511) === 0) save();
}
function start() {
  if (D.task) return;
  D.last = Date.now();
  D.task = new Task(tick, this);
  D.task.interval = 4;
  D.task.repeat();
  var draw = new Task(function () { mgraphics.redraw(); }, this);
  draw.interval = 33;
  draw.repeat();
  D.drawTask = draw;
}

// ------------------------------------------------------------ messages --
function bang() {
  D.ready = true;
  readSong();
  if (D.pending) { load(D.pending); D.pending = null; }
  start();
}
function restore(text) {
  var st = null;
  try { st = JSON.parse(String(text)); } catch (e) { return; }
  if (!D.ready) { D.pending = st; return; }
  load(st);
}
function load(st) {
  if (st && st.v === 1 && st.fx) { fx.deserialize(st.fx); fx.runSection('slider'); lastSaved = JSON.stringify(st); GEN.sent = {}; }
}
// The plug-in's @serialize, kept with the Live set: written when it changes,
// so an untouched device does not mark the set as changed.
var lastSaved = '';
function save() {
  var s = JSON.stringify({ v: 1, fx: fx.serialize() });
  if (s === lastSaved) return;
  lastSaved = s;
  outlet(1, 'set', s);
}
// The strip's buttons: "action <name>".
function action(name) {
  var a = ACTIONS[name];
  if (!a) return;
  try { var msg = a(fx, Live); if (msg) say(msg); } catch (e) { say(String(e.message || e)); }
  save();
  mgraphics.redraw();
}
// Keys typed while the window has focus, from its [key].
function key(code) { D.host.key(code); mgraphics.redraw(); }
function anything() {
  var a = ACTIONS[messagename];
  if (a) action(messagename);
}

// --------------------------------------------------------------- paint --
function size() {
  var r = (typeof box !== 'undefined' && box.rect) ? box.rect : [0, 0].concat(fx.file.gfxSize || [800, 600]);
  return [r[2] - r[0], r[3] - r[1]];
}
function paint() {
  var g = mgraphics, sz = size(), h = D.host;
  var clear = fx.getVar('gfx_clear');
  var c = clear >= 0 ? clear : 0;           // REAPER keeps the last frame for -1; a [v8ui] cannot
  var k = Gfx.clearColour(c);
  g.set_source_rgba(k[0], k[1], k[2], 1);
  g.rectangle(0, 0, sz[0], sz[1]);
  g.fill();
  if (D.menu) { frame(g, sz, D.menuMouse); drawMenu(g, sz); return; }
  var snap = new Float64Array(fx.v);
  var mouse = { x: D.mouse.x, y: D.mouse.y, cap: D.mouse.cap, wheel: D.mouse.wheel };
  D.mouse.wheel = 0;
  frame(g, sz, mouse);
  D.frameSaw = true;
  if (D.release) { D.release = false; D.mouse.cap = 0; }
  if (h.menu) { D.menu = { items: Gfx.parseMenu(h.menu.text), x: mouse.x, y: mouse.y, hover: -1 }; D.menuSnap = snap; D.menuMouse = mouse; }
}
function frame(g, sz, mouse) {
  D.host.begin(g, fx);
  D.host.mouseIn = mouse.x >= 0 && mouse.y >= 0 && mouse.x < sz[0] && mouse.y < sz[1];
  try { fx.runGfx(D.host, sz[0], sz[1], mouse); } catch (e) { say('The window stopped: ' + (e.message || e)); }
}

// The menu gfx_showmenu asked for, over the window.
var ITEM_H = Gfx.ITEM_H;
function menuRect(sz) {
  var m = D.menu, w = 40;
  mgraphics.select_font_face('Arial', 'normal', 'normal');
  mgraphics.set_font_size(12);
  m.items.forEach(function (it) { if (it.label) w = Math.max(w, mgraphics.text_measure(it.label)[0] + 40 + it.depth * 12); });
  var h = m.items.length * ITEM_H + 8;
  var x = Math.min(m.x, sz[0] - w - 2), y = Math.min(m.y, sz[1] - h - 2);
  return [Math.max(0, x), Math.max(0, y), w, h];
}
function drawMenu(g, sz) {
  g.select_font_face('Arial', 'normal', 'normal'); g.set_font_size(12);
  Gfx.drawMenu(g, menuRect(sz), D.menu.items, D.menu.hover);
}
function menuAt(x, y) {
  var r = menuRect(size());
  if (x < r[0] || x >= r[0] + r[2] || y < r[1] + 4 || y >= r[1] + r[3] - 4) return -1;
  return Math.floor((y - r[1] - 4) / ITEM_H);
}
function chooseMenu(i) {
  var m = D.menu, it = i >= 0 ? m.items[i] : null;
  if (it && (!it.index || it.grey)) return;          // a title, a rule or a greyed item: the menu stays
  D.menu = null;
  // The frame that asked runs again from where it started, and gets the answer.
  fx.v.set(D.menuSnap);
  D.host.choice = it ? it.index : 0;
  if (!it) { D.host.choice = 0; D.host.cancelled = true; }
  var g = mgraphics, sz = size();
  if (it) frame(g, sz, D.menuMouse);
  D.host.choice = 0;
  D.mouse.cap = 0;
  save();
  mgraphics.redraw();
}

// --------------------------------------------------------------- mouse --
// REAPER's mouse_cap: 1 left, 2 right, 4 Command, 8 Shift, 16 Option, 32 Control.
function caps(but, cmd, shift, opt, ctrl) {
  return (ctrl ? 2 : 1) | (cmd ? 4 : 0) | (shift ? 8 : 0) | (opt ? 16 : 0);
}
function onclick(x, y, but, cmd, shift, capslock, opt, ctrl) {
  if (D.menu) { chooseMenu(menuAt(x, y)); return; }
  D.mouse.x = x; D.mouse.y = y; D.mouse.cap = caps(but, cmd, shift, opt, ctrl);
  D.frameSaw = false;
  mgraphics.redraw();
}
function ondrag(x, y, but) {
  if (D.menu) return;
  D.mouse.x = x; D.mouse.y = y;
  if (!but) {
    // A click shorter than a frame is still seen down for one frame.
    if (D.frameSaw) D.mouse.cap = 0; else D.release = true;
    save();
  }
  mgraphics.redraw();
}
function onidle(x, y) {
  if (D.menu) { var i = menuAt(x, y); if (i !== D.menu.hover) { D.menu.hover = i; mgraphics.redraw(); } return; }
  D.mouse.x = x; D.mouse.y = y;
}
function onidleout() { if (!D.menu) { D.mouse.x = -1; D.mouse.y = -1; } }
function onwheel(x, y, dx, dy) { D.mouse.wheel += Math.round(dy * 120); mgraphics.redraw(); }


/* ---- look.js ---- */
/* The device's colours are Live's (kit/palette.js), and a [v8ui] has none of the
 * images REAPER fades between, so the effect is told its host does both: it
 * draws in the house scheme, which the palette turns into Live's, without
 * fades, and leaves Theme and Fades out of its View menu. A [v8ui] is also
 * drawn anew each time, so no frame is ever left out (every_frame). The
 * pictures blend their colours from the accent, and the palette only knows the
 * yellow itself, not its blends: so the accent is Live's amber from the start. After
 * kit/jsfx_device.js, which makes fx, and before the window is first drawn. */
fx.setVar('kt_host', 1);
fx.setVar('every_frame', 1);
fx.setVar('C_ACCENT', Palette.C.accent);

