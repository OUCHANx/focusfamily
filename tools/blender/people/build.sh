#!/bin/sh
# sh build.sh all | name ...     names = files in parts/ without .py (hair1, blazer, ...). Every file writes its own parts into out/; pictures and check.py read out/ directly.
# sh build.sh join               all of out/ in one: people.plain.glb and the small people.glb (only when a set is finished)
cd "$(dirname "$0")" || exit 1
PY="${PYTHON:-../bpyenv/bin/python}"
if [ "$1" = join ]; then exec "$PY" studio/join.py; fi
if [ "$1" = all ]; then set -- head hands $(ls parts | sed -n 's/\.py$//p' | grep -v -e '^head$' -e '^hands$'); fi
for n in "$@"; do nice -n 5 "$PY" "parts/$n.py" 2>&1 | grep -v '^$'; done
