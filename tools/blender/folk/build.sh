#!/bin/sh
# The parts of the people.   sh tools/blender/folk/build.sh [name ...]      names = the scripts beside this file without .py (hair2, hats, top_vest …); without a name: all (about 4 minutes)
#   tools/models/folk/ (finished forms that no script makes: head, the first two hairs, pleated skirt, socks, loafers, ribbon, headphones)
#   + every script here -> tools/build/folk/ (plain, not in git) -> tools/pack-folk.mjs -> assets/folk.glb, assets/folk/
# DIR=<folder> writes the plain parts there instead (for a trial); PACK=0 does not pack. Afterwards: node tools/fmt.mjs
cd "$(dirname "$0")/../../.." || exit 1
PY="${FF_PYTHON:-tools/.venv/bin/python}"
[ -x "$PY" ] || { echo "no Python with bpy, numpy and opencv: set FF_PYTHON (see tools/blender/run.sh)" >&2; exit 1; }
D=${DIR:-tools/build/folk}; H=tools/blender/folk; bad=0; n=0
mkdir -p "$D/index"
# hair is laid on the finished head, so the finished forms come first
for f in tools/models/folk/*.* tools/models/folk/index/*; do t="$D/${f#tools/models/folk/}"; [ -f "$f" ] && { cmp -s "$f" "$t" || cp "$f" "$t"; }; done
[ $# -gt 0 ] || set -- $(ls $H/*.py | sed 's/.*\///; s/\.py$//')
for s in "$@"; do
  { nice -n 5 "$PY" "$H/$s.py" "$D" > "$D/$s.log" 2>&1 || { echo "FAILED $s:"; tail -12 "$D/$s.log"; touch "$D/.failed"; }; } &
  n=$((n + 1)); [ $((n % ${JOBS:-3})) = 0 ] && wait
done
wait
if [ -f "$D/.failed" ]; then rm "$D/.failed"; exit 1; fi
rm -f "$D"/*.log
[ "$PACK" = 0 ] || node tools/pack-folk.mjs "$D"
