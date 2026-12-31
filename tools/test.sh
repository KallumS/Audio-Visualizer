#!/bin/sh
# The case check (EEL2 names ignore case), then every suite, against the real
# effect in ysfx. Builds the host the first time (needs cmake).
cd "$(dirname "$0")/.." || exit 1
[ -x tools/build/host ] || tools/build_host.sh || exit 1
python3 -c 'import sys; sys.path.insert(0, "tests"); import host; host.the_song()' || exit 1
fail=0
printf '%-18s ' case_check.py
if python3 tools/case_check.py; then echo "no name hidden by case"; else fail=1; fi
for s in test_listen test_visuals test_ui; do
  python3 tests/$s.py > tools/build/$s.log 2>&1 &
  eval "pid_$s=$!"
done
for s in test_listen test_visuals test_ui; do
  eval "wait \$pid_$s" || fail=1
  printf '%-18s ' $s.py; tail -40 tools/build/$s.log
done
exit $fail
