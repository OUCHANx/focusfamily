---
name: focusfamily-character-design
description: Make or change Focusfamily's 3D characters — new hairstyles, clothes, faces/expressions, body shapes, avatar options, animations, or character materials/lighting. Covers the design spec, proportion numbers, the Blender build script, the texture face, the measurement gate against the model sheet and the independent image-only review. Use it every time character art or character code (tools/blender/chibi.py, js/chibi.js, assets/chibi.glb, people/walker code in index.html) is touched.
---

# Focusfamily character design

The characters are **original** chibis whose design standard is the *common traits* of two references:
Animal Crossing: New Horizons player characters and FocusTown avatars. Never copy either (no shapes, faces,
hairstyles, outfits or names taken from them) — and never mix in other games' styles.

## Pipeline (what exists)
| Step | File | Notes |
|---|---|---|
| Model sheet (target numbers + silhouettes) | `docs/character/model-sheet.json` | the measurable target; change it only with reasons from the references |
| Shapes | `tools/blender/chibi.py` → `assets/chibi.glb` | headless Blender Python; head, ears, nose bump, 4 hair styles, body, hips, sleeve, mitten hand, leg, shoe; AO baked into vertex colours |
| Face, materials, avatar, motion | `js/chibi.js` | face = texture atlas (4 eye styles × 5 expressions) projected in the shader; `makeAvatar()` for walker/home/creator; `readParts()` |
| In-app use | `index.html` (`V2` block, walker, home desk, creator preview) | 100 seated people are instanced per part (one draw call per part) |
| Fallback | `assets/chars.glb` + code shapes (v1) | used if chibi.glb fails to load — keep working |
| Lab | `tools/charlab.html` + `tools/charlab.mjs` | turnaround, faces, lineups, hair, top, measure |
| Gate | `sh tools/char-gate.sh` | rebuild + lab measure + vendored `world_gate.py` (Blender Game Skills, MIT) |
| App shots | `tools/charshots.mjs`, `tools/townshot.mjs` (RY=3.1 for a front view) | |

## Steps for any character change
1. Read `references/design-spec.md` and the reference file for the part you touch (face, hair, clothing, materials, animation).
2. Look at the references again (see `references/sources.md` for how to capture them locally; don't commit their images).
3. Change the Blender script / `js/chibi.js`. Keep parts in the shared spaces (head centre / seat space / pivots) so everything stays swappable.
4. `sh tools/char-gate.sh` → must print `OK` for all proportions and IoU ≥ 0.85 front, ≥ 0.80 side (Forms stage: ≥ 0.90 front).
5. `cd tools && node charlab.mjs` (turn/face/lineup/hair/top) and `node charshots.mjs grand` — look at every image yourself.
6. Independent review: spawn a separate reviewer agent that sees **only images** (refs + renders + diffs) and scores 10 categories × 10 (`references/verification.md`). Fix its top items; repeat until ≥ 85 and no "uncanny" flags.
7. `node tools/walktest.mjs grand`, `focusfamily-check` skill, then PR with before/after images and the gate numbers.

## Hard rules
- Proportions from the model sheet: ~2.2 heads tall, head ≈ 45 % of height, head wider than tall (1.0–1.15 incl. hair), head ≈ 2× torso width, legs 20–28 % of height, arms open ~30° when standing, mitten hands.
- Faces are drawn into the skin (atlas), never floating spheres. Eyes below the head's middle, wide apart, two highlights (our signature).
- Hair is ONE smooth fused mass (voxel remesh + smooth) built from a few big locks; rounded tips; no zig-zag hairline; no holes (scalp is solidified).
- Matte materials: roughness ≥ 0.7, metalness 0, warm self-fill on skin. No glow/bloom on faces.
- Japanese only on screen (creator labels, aria-labels).
- Budgets: hair ≤ 6k tris, head ≤ 3.6k, other parts ≤ 1.4k; one draw call per part type for seated people.

## References
design-spec · proportions · modeling · face · hair · clothing · materials · animation · anti-patterns · verification · external-skills · sources (all in `references/`).

## Done when
Gate numbers pass, the reviewer's score is ≥ 85 with no uncanny flags, app shots (room, focus, town, creator) look right on PC and phone, walk test passes.
