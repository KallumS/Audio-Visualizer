// The effect without REAPER: ysfx, which has REAPER's own EEL2 and drawing,
// told what to do a line at a time, answering a line at a time. tests/host.py
// and tools/shot.py talk to it.
//
//   size W H SCALE        the window
//   audio FILE            raw float32 stereo at 48 kHz to feed it, from its start
//   run N [B]             N frames: B samples of sound (800), then @gfx, a clock
//                         that moves by as much (host_clock), the song playing
//   play 0|1 [TEMPO]      the song stopped or playing
//   stop                  the host stops running the effect: frames without sound
//   slider N V | get N    a slider, set or read
//   mouse X Y BUTTONS [WHEEL] [MODS]   in points; stays until the next
//   key CODE [MODS]       pressed and let go before the next frame
//   menu ITEM...          what to choose when a menu opens (its words)
//   var NAME | mem A N    read a variable, or memory
//   poke NAME V           set a variable
//   diff                  the largest change the effect has made to the sound
//   time                  milliseconds an @gfx has taken: mean, worst; then again from 0
//   menus                 the last menu's text
//   save | load           @serialize, there and back in a new effect
//   shot FILE             the picture, as BGRA
#include "ysfx.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <iostream>
#include <memory>
#include <sstream>
#include <string>
#include <vector>

static std::string answer, lastMenu;
static void logr (intptr_t, ysfx_log_level l, const char* m) { if (l == ysfx_log_error) { fprintf (stderr, "%s\n", m); } }
static int32_t menu (void*, const char* spec, int32_t, int32_t)
{
    lastMenu = spec;
    ysfx_menu_t* m = ysfx_parse_menu (spec);
    int32_t chosen = 0;
    for (uint32_t i = 0; m && i < m->insn_count; ++i)
        if (m->insns[i].opcode == ysfx_menu_item && m->insns[i].name)
        {
            std::string n = m->insns[i].name;
            n = n.substr (0, n.find ('\t'));
            if (n == answer) chosen = (int32_t) m->insns[i].id;
        }
    ysfx_menu_free (m);
    return chosen;
}
static void cursor (void*, int32_t) {}
static const char* drop (void*, int32_t) { return nullptr; }

int main (int argc, char** argv)
{
    if (argc < 2) return 1;
    auto make = [&]() -> ysfx_t*
    {
        ysfx_config_t* c = ysfx_config_new();
        ysfx_set_log_reporter (c, &logr);
        ysfx_guess_file_roots (c, argv[1]);
        ysfx_t* fx = ysfx_new (c);
        ysfx_config_free (c);
        if (! ysfx_load_file (fx, argv[1], 0) || ! ysfx_compile (fx, 0)) { printf ("compile failed\n"); exit (2); }
        ysfx_set_sample_rate (fx, 48000);
        ysfx_set_block_size (fx, 256);
        ysfx_init (fx);
        return fx;
    };
    ysfx_t* fx = make();
    int W = 1040, H = 640; double scale = 1;
    std::vector<uint8_t> px;
    ysfx_gfx_config_t gc {};
    auto setup = [&]
    {
        px.assign ((size_t) (W * scale) * (size_t) (H * scale) * 4, 0);
        gc.pixel_width = (uint32_t) (W * scale); gc.pixel_height = (uint32_t) (H * scale); gc.pixel_stride = gc.pixel_width * 4;
        gc.pixels = px.data(); gc.scale_factor = scale;
        gc.show_menu = &menu; gc.set_cursor = &cursor; gc.get_drop_file = &drop;
        ysfx_gfx_setup (fx, &gc);
    };
    setup();
    std::vector<float> audio; size_t pos = 0;
    double clock = 1000, sum = 0, worst = 0, beats = 0, tempo = 120, changed = 0; int frames = 0; bool playing = true, stopped = false;
    int mx = -1, my = -1, mb = 0, mods = 0; double wheel = 0;
    ysfx_state_t* state = nullptr;
    printf ("ready\n"); fflush (stdout);
    std::string line;
    while (std::getline (std::cin, line))
    {
        std::istringstream in (line); std::string what; in >> what;
        std::ostringstream out;
        if (what == "size") { in >> W >> H >> scale; setup(); }
        else if (what == "audio")
        {
            std::string f; std::getline (in >> std::ws, f); audio.clear(); pos = 0;
            if (FILE* h = fopen (f.c_str(), "rb")) { float b[4096]; size_t n; while ((n = fread (b, 4, 4096, h)) > 0) audio.insert (audio.end(), b, b + n); fclose (h); }
            out << audio.size() / 2;
        }
        else if (what == "play") { int p; in >> p; playing = p != 0; double t; if (in >> t) tempo = t; stopped = false; }
        else if (what == "stop") stopped = true;
        else if (what == "run")
        {
            int n = 1, B = 800; in >> n; in >> B; if (B <= 0) B = 800;
            std::vector<float> l ((size_t) B), r ((size_t) B), ol ((size_t) B), orr ((size_t) B);
            for (int k = 0; k < n; ++k)
            {
                clock += B / 48000.0;
                if (! stopped)
                {
                    for (int i = 0; i < B; ++i)
                    {
                        const bool have = pos + 1 < audio.size();
                        l[(size_t) i] = have ? audio[pos] : 0.f; r[(size_t) i] = have ? audio[pos + 1] : 0.f;
                        if (have) pos += 2;
                    }
                    ysfx_time_info_t t {}; t.tempo = tempo; t.playback_state = playing ? ysfx_playback_playing : ysfx_playback_paused;
                    t.beat_position = beats; t.time_position = beats * 60 / tempo; t.time_signature[0] = 4; t.time_signature[1] = 4;
                    ysfx_set_time_info (fx, &t);
                    for (int at = 0; at < B; at += 256)
                    {
                        const int m = std::min (256, B - at);
                        const float* ins[2] { l.data() + at, r.data() + at }; float* outs[2] { ol.data() + at, orr.data() + at };
                        ysfx_process_float (fx, ins, outs, 2, 2, (uint32_t) m);
                    }
                    for (int i = 0; i < B; ++i) changed = std::max (changed, (double) std::max (std::abs (l[(size_t) i] - ol[(size_t) i]), std::abs (r[(size_t) i] - orr[(size_t) i])));
                    if (playing) beats += B / 48000.0 * tempo / 60;
                }
                if (auto* v = ysfx_find_var (fx, "host_clock")) *v = clock;
                ysfx_gfx_update_mouse (fx, (uint32_t) mods, (int) (mx * scale), (int) (my * scale), (uint32_t) mb, wheel, 0); wheel = 0;
                const auto a = std::chrono::steady_clock::now();
                ysfx_gfx_run (fx);
                const double ms = std::chrono::duration<double, std::milli> (std::chrono::steady_clock::now() - a).count();
                sum += ms; worst = std::max (worst, ms); ++frames;
            }
        }
        else if (what == "slider") { int n; double v; in >> n >> v; ysfx_slider_set_value (fx, (uint32_t) (n - 1), v, true); }
        else if (what == "get") { int n; in >> n; out << ysfx_slider_get_value (fx, (uint32_t) (n - 1)); }
        else if (what == "mouse") { mods = 0; in >> mx >> my >> mb; in >> wheel; in >> mods; }
        else if (what == "key") { uint32_t c, m = 0; in >> c; in >> m; ysfx_gfx_add_key (fx, m, c, true); ysfx_gfx_add_key (fx, m, c, false); }
        else if (what == "menu") { answer.clear(); std::getline (in >> std::ws, answer); }
        else if (what == "menus") { out << lastMenu; }
        else if (what == "var") { std::string n; in >> n; auto* v = ysfx_find_var (fx, n.c_str()); out.precision (17); if (v) out << *v; else out << "none"; }
        else if (what == "poke") { std::string n; double v; in >> n >> v; if (auto* p = ysfx_find_var (fx, n.c_str())) *p = v; else out << "none"; }
        else if (what == "mem") { uint32_t a, n; in >> a >> n; std::vector<ysfx_real> d (n); ysfx_read_vmem (fx, a, d.data(), n); out.precision (9); for (auto v : d) out << v << ' '; }
        else if (what == "diff") out << changed;
        else if (what == "time") { out << (frames ? sum / frames : 0) << ' ' << worst; sum = worst = 0; frames = 0; }
        else if (what == "save") { if (state) ysfx_state_free (state); state = ysfx_save_state (fx); out << (state ? state->data_size : 0); }
        else if (what == "load") { ysfx_t* made = make(); ysfx_load_state (made, state); ysfx_free (fx); fx = made; setup(); }
        else if (what == "shot") { std::string f; std::getline (in >> std::ws, f); if (FILE* h = fopen (f.c_str(), "wb")) { fwrite (px.data(), 1, px.size(), h); fclose (h); } }
        else out << "unknown " << what;
        printf ("%s\n", out.str().c_str()); fflush (stdout);
    }
    ysfx_free (fx);
    return 0;
}
