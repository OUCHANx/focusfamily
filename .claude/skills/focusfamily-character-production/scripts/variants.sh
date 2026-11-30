#!/bin/bash
# Build + render + measure proportion variants. Usage: bash variants.sh OUTDIR "A .20 1.12" "B .30 1.06" ...
# (name, leg length, head scale). Each gets OUTDIR/<name>.glb, OUTDIR/<name>/*.png and a line of numbers.
set -e; cd "$(git rev-parse --show-toplevel)"
S=$1; shift; mkdir -p "$S"; B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}; F=.claude/skills/focusfamily-character-production/scripts; PY=tools/.venv/bin/python
R=research_notes/character/refs
for v in "$@"; do read -r n leg hs <<<"$v"
  FF_LEG=$leg FF_HS=$hs "$B" -b -P $F/build_character.py -- "$S/$n.glb" >/dev/null 2>&1
  "$B" -b -P $F/render_character.py -- "$S/$n.glb" "$S/$n" --light ${LIGHT:-day} --size 600 >/dev/null 2>&1
  m=$($PY $F/compare_character.py measure "$S/$n/front-day.png" | $PY -c "import json,sys;d=list(json.load(sys.stdin).values())[0];print(' '.join(f'{k}={d[k]}' for k in ('heads_tall','head_w_over_h','head_over_torso','legs','symmetry')))")
  i1=$($PY $F/compare_character.py compare "$S/$n/front-day.png" $R/acnh/NH_Player_Pleased.png --out "$S/$n-vs-acnh.png" | $PY -c "import json,sys;print(json.load(sys.stdin)['iou'])")
  i2=$($PY $F/compare_character.py compare "$S/$n/front-day.png" $R/focustown/ft-you.png --tol 30 --out "$S/$n-vs-ft.png" | $PY -c "import json,sys;print(json.load(sys.stdin)['iou'])")
  echo "$n leg=$leg hs=$hs | $m | IoU acnh=$i1 focustown=$i2"
done
