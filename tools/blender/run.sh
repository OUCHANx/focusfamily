#!/bin/sh
# Runs a Blender build script: tools/blender/run.sh script.py arguments...
# Uses $BLENDER, else the Blender app, else the bpy module in a Python venv ($FF_PYTHON or tools/.venv: python -m venv tools/.venv && tools/.venv/bin/pip install bpy).
D=$(cd "$(dirname "$0")/.." && pwd); F=$1; shift
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
[ -x "$B" ] || B=$(command -v blender || true)
if [ -n "$B" ]; then exec "$B" -b --python-exit-code 1 -P "$F" -- "$@"; fi
PY=${FF_PYTHON:-$D/.venv/bin/python}
[ -x "$PY" ] || { echo "Blender not found: set BLENDER or FF_PYTHON (a Python with the bpy module)" >&2; exit 1; }
exec "$PY" "$F" -- "$@"
