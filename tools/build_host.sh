#!/usr/bin/env bash
# Build tools/host.cpp: the effect run and drawn without REAPER, by ysfx, which
# has REAPER's own EEL2 and drawing (as Reverberator's tests, its ADR 0009).
# Everything goes in tools/build, which git ignores. A few minutes the first time.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
B="$HERE/build"
mkdir -p "$B"
YSFX_COMMIT=5c3452fee62583aa3d1b7e877d0c758c4024af89   # Kalibre's
JOBS="$(sysctl -n hw.ncpu 2>/dev/null || nproc 2>/dev/null || echo 2)"
if [ ! -d "$B/ysfx/include" ]; then
  mkdir -p "$B/ysfx"
  git -C "$B/ysfx" init -q
  git -C "$B/ysfx" remote add origin https://github.com/JoepVanlier/ysfx
  git -C "$B/ysfx" fetch -q --depth 1 origin "$YSFX_COMMIT"
  git -C "$B/ysfx" checkout -q FETCH_HEAD
  git -C "$B/ysfx" submodule update -q --init --recursive --depth 1
fi
cmake -S "$B/ysfx" -B "$B/ysfx/build-gfx" -DCMAKE_BUILD_TYPE=Release -DYSFX_PLUGIN=OFF -DYSFX_GFX=ON > "$B/cmake.log" 2>&1
cmake --build "$B/ysfx/build-gfx" -j"$JOBS" > "$B/build.log" 2>&1
if [ "$(uname)" = Darwin ]; then    # macOS draws text itself
  LIBS=(-framework Cocoa -framework Carbon -framework Metal -framework QuartzCore)
else
  LIBS=(-lfreetype -lfontconfig -lpthread -ldl)
fi
PARTS=()
while IFS= read -r f; do PARTS+=("$f"); done < <(find "$B/ysfx/build-gfx" -name '*.a' ! -name libysfx.a)
c++ -O2 -std=c++17 -I"$B/ysfx/include" "$HERE/host.cpp" "$B/ysfx/build-gfx/libysfx.a" ${PARTS[@]+"${PARTS[@]}"} "${LIBS[@]}" -o "$B/host"
echo "built: $B/host"
