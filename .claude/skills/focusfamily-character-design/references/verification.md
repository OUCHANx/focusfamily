# Verification

1. `sh tools/char-gate.sh` (set OUT=… for the gate files):
   - lab measure: front/side silhouette IoU against `model-sheet.json` + heads tall, head w/h, head/torso, legs.
   - vendored `tools/vendor/blender-game-skills/world_gate.py`: world-registered IoU, reference-only %, model-only %, 10 band width differences; `diff_*.png` (grey both, red target only, blue model only).
   - Stage gates (from Blender Game Skills): blockout IoU ≥ 0.85, bands within ±0.05; forms IoU ≥ 0.90, bands within ±0.03.
2. Renders: `node tools/charlab.mjs` (turn day/night, face day + focus/happy, lineup, hair, top) and `node tools/charshots.mjs grand` + `RY=3.1 node tools/townshot.mjs 0 22 30 …`.
3. Independent review agent, image-only, scoring 10 × 10: silhouette, proportions, face, hair, clothing, materials, colour, lighting, pose/expressions, consistency. It must not see code, notes or previous scores. Target ≥ 85.
4. Performance: count tris per part (Blender print), draw calls (`renderer.info.render.calls`), GLB size.
