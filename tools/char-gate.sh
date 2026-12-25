#!/bin/sh
# The gate for the people: the parts themselves (tools/blender/people/check.py: triangles, holes, scalp, eyes, hair under every hat; needs FF_PYTHON) and
# the packed files against docs/character/model-sheet.json. Usage: sh tools/char-gate.sh
cd "$(dirname "$0")/.." || exit 1
bad=0
if [ -x "${FF_PYTHON:-tools/.venv/bin/python}" ] && [ -f tools/blender/people/out/head.glb ]; then sh tools/blender/people/build.sh check | grep -E '^!|wrong|fine' ; else echo "parts not checked: no Python with bpy, or tools/blender/people/out is empty"; fi
node tools/peoplecheck.mjs || bad=1
exit $bad
