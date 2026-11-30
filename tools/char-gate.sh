#!/bin/sh
# Character gate: rebuild assets/chibi.glb, render the lab measurement (silhouette IoU + proportions vs
# docs/character/model-sheet.json) and run the vendored world_gate.py (Blender Game Skills, MIT) on front and side.
# Usage: sh tools/char-gate.sh   (from the repo root). Results: tools/shots/charlab/ and $OUT (default /tmp/ff-gate)
set -e
B=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}; OUT=${OUT:-/tmp/ff-gate}; mkdir -p "$OUT"
"$B" -b -P .claude/skills/focusfamily-character-production/scripts/build_character.py -- assets/chibi.glb - "$OUT/stand.blend" 2>&1 | grep -E "EXPORTED|SAVED|Error" || true
J=$(cd tools && node charlab.mjs "" measure:day | head -1); echo "$J" > "$OUT/measure.json"
read MPP AX GR <<EOT
$(echo "$J" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log(j.mPerPx,j.axisCol,j.groundRow)})')
EOT
for v in front:0 side:90; do n=${v%%:*}; az=${v##*:}
  "$B" -b -P tools/vendor/blender-game-skills/world_gate.py -- --blend "$OUT/stand.blend" --out "$OUT" --matte "tools/shots/charlab/matte-$n.png" --az $az --m-per-px $MPP --axis-col $AX --ground-row $GR --collections LOW --name $n 2>&1 | grep IoU || true
done
echo "$J" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s),f=j.front,t=j.spec,ok=(v,[a,b])=>v>=a&&v<=b?"OK":"NG";
console.log(`lab IoU front ${f.iou} side ${j.side.iou} (min ${t.silhouette_iou_min})`);
console.log(`heads tall ${f.headsTall} ${ok(f.headsTall,t.heads_tall)} | head w/h ${f.headWoverH} ${ok(f.headWoverH,t.head_width_over_height)} | head/torso ${f.headOverTorso} ${ok(f.headOverTorso,t.head_width_over_torso)} | legs ${f.legFraction} ${ok(f.legFraction,t.leg_fraction)}`)})'
