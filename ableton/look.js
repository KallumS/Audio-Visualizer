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
