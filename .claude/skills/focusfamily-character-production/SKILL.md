---
name: focusfamily-character-production
description: Produce or change Focusfamily's 3D characters end to end without paid services — reference study, proportion variants, Blender build (headless Python), Blender turnaround renders, numeric comparison with the references (Pillow/NumPy/OpenCV), independent image-only review, GLB export into the app. Use for any new hairstyle, outfit, face, body change or character re-design; read together with focusfamily-character-design (design rules).
---

# Focusfamily character production

Free tools only: Blender 5.3 (headless, `/Applications/Blender.app/Contents/MacOS/Blender`), Python venv `tools/.venv` (Pillow, NumPy, OpenCV), Node + Playwright (in-app renders). No paid APIs, no image/3D generators, no Blender MCP needed.

## Design target
The client's Notion spec v1.0 is the primary target: read `references/notion-spec-v1.md` first. ACNH and FocusTown are secondary references for shared principles only.

## The loop
1. **References** (only Animal Crossing: New Horizons and FocusTown). Individual high-resolution images, never search-result grids. Keep them in `research_notes/character/refs/` (git-ignored) with `SOURCES.txt`. See `references/sources.md`.
2. **Measure the references**: `tools/.venv/bin/python scripts/compare_character.py measure <ref.png>` (transparent PNGs measure best; others use `--tol`).
3. **Variants**: `bash scripts/variants.sh <outdir> "A .20 1.12" "B .32 1.06" "C .40 1.0"` (name, leg length, head scale) → GLB + Blender renders + numbers + IoU vs ACNH and FocusTown + diff images.
4. **Build** the chosen settings: `Blender -b -P scripts/build_character.py -- assets/chibi.glb` (env `FF_LEG`, `FF_HS`, `FF_HW`, `FF_BOX`; defaults are the approved values). Leg length/head scale go into glTF extras; `js/chibi.js` reads them, so the app needs no code change.
5. **Render**: `Blender -b -P scripts/render_character.py -- assets/chibi.glb <outdir> --light both` (front/45/side/back/top, day & night, transparent film; clay — no face) and `node tools/charlab.mjs` + `node tools/charshots.mjs grand` (with faces, in the app).
6. **Compare**: put renders beside the references at the same height (variants.sh does it for the front) and **look**. Numbers: `scripts/compare_character.py compare render.png ref.png --out diff.png`; `sh tools/char-gate.sh` for the model-sheet gate.
7. **Independent review**: a separate agent that sees only references + renders (no notes, no scores, no effort). It scores face, silhouette, hair, head/body, limbs, clothing, materials, colour, consistency, gap to commercial games.
8. Fix the top items, re-render, compare before/after at the same camera/light. Max 5 loops per method; if the score stalls, change the modelling method (see `references/modeling.md` for the history).
9. Integrate: `node tools/walktest.mjs grand`, `node tools/check.mjs`, `node tools/audit.mjs`, `node tools/perf.mjs grand`, then PR.

## Targets (measured from the references, 2026-11-30)
| | ACNH (Pleased/Confident) | FocusTown | Focusfamily |
|---|---|---|---|
| heads tall | 2.26 | 1.97–2.04 | 2.15 |
| head (with hair) width / height | 1.20 | 1.09–1.27 | 1.21 |
| head width / torso width | 2.0–2.4 | 1.3–2.5 | 2.3 |
| legs / height | 0.21–0.22 | 0.14–0.16 | 0.216 |
See `references/character-proportions.md`.

## References
notion-spec-v1 · art-direction · character-proportions · modeling · hair · face · clothing · materials · animation · quality-checklist · sources

## Done when
Numbers inside the target ranges, the reviewer finds no uncanny/copied issues, the renders sit naturally beside the references, and all app checks pass.
