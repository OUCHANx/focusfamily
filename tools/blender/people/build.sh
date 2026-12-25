#!/bin/sh
# sh tools/blender/people/build.sh all | name ...     names = files in parts/ without .py (hair1, blazer, ...). Every file writes its own parts into out/ (plain, not in git).
# sh tools/blender/people/build.sh check [part ...]   triangles, open edges, scalp, eyes, hair under hats (check.py)
# Then: node tools/pack-glb.mjs chibi wardrobe        (tools/build-assets.sh chibi does all of it)
cd "$(dirname "$0")" || exit 1
PY="${FF_PYTHON:-../../.venv/bin/python}"
[ -x "$PY" ] || { echo "no Python with bpy and numpy: set FF_PYTHON (see tools/blender/run.sh)" >&2; exit 1; }
if [ "$1" = check ]; then shift; exec "$PY" check.py "$@"; fi
# files that only hold tools for others write nothing
if [ "$1" = all ]; then set -- head hands $(ls parts | sed -n 's/\.py$//p' | grep -v -e '^head$' -e '^hands$' -e '_tools$' -e '^waves$'); fi
bad=0
for n in "$@"; do nice -n 5 "$PY" "parts/$n.py" || { echo "FAILED $n"; bad=1; }; done
exit $bad
