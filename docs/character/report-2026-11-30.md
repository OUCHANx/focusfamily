# Character v2 — report (2026-11-30)

## What was built
- New character from scratch in Blender (`tools/blender/chibi.py` → `assets/chibi.glb`): head with ears and nose bump, 4 hairstyles fused into one smooth mass each, sweater body, hips, sleeves, mitten hands, legs, shoes; AO baked into vertex colours.
- Face drawn into the skin (`js/chibi.js`): 4 eye styles × 5 expressions (open, blink, focus, happy, calm), projected in the shader — the old floating eye/mouth spheres (which glowed under bloom) are gone.
- Avatar module `makeAvatar()` used by the town walker, the home desk and a live 3D preview in the character creator (new choice: 目の形). Seated people stay instanced (one draw call per part).
- Motion: walk with eased start/stop, breathing, blink, look-around; seated: breathing, blink, writing, typing, page turns, head tilt while focusing, stretch on breaks, arms resting on the desk, happy hop.
- Seat camera no longer ends up inside walls/desks or behind the head.
- Old v1 character kept as fallback (`assets/chars.glb`).

## Pipeline choice
| Option | Quality | Custom | Animation | Cost | Perf | Verdict |
|---|---|---|---|---|---|---|
| A three.js primitives (v1) | low (spheres, floating parts) | easy | rigid | low | good | replaced |
| B Blender GLB per character | high | hard per combo | skinned | high | heavier | — |
| **C Blender parts + three.js assembly** | good | swap any part/colour/face | rigid parts, instanced | medium | 1 draw/part | **chosen** |
| D image-to-3D + cleanup | varies | poor topology | needs rig | paid APIs | heavy | not used (no paid APIs) |

## Measurement (model sheet `docs/character/model-sheet.json`, `sh tools/char-gate.sh`)
| | target | v2 |
|---|---|---|
| heads tall | 1.9–2.3 | 2.30 |
| head w/h | 1.0–1.15 | 1.13 |
| head / torso | 1.8–2.4 | 2.16 |
| legs / H | 0.20–0.28 | 0.252 |
| IoU front (lab / world_gate) | ≥ 0.85 | 0.895 / 0.891 |
| IoU side | ≥ 0.80 | 0.886 / 0.874 |

## Independent image-only reviews (10 × 10)
| Round | Score | Main remaining issue |
|---|---|---|
| v1 (old) | 46 | floating glowing eyes, plastic look, helmet hair |
| 1 | 54 | zig-zag hairline, grey lower face |
| 2 | 58 | hair edges, eye spacing, short legs |
| 3 | 66 | hair grooves, phone camera behind the head |
| 4 | 64 | hair still the weakest (5/10), same outfit for everyone (5/10) |
| 5 | 59 | (hair rebuilt as smooth lobes) asymmetric short style, ear poking through, same outfits, focus face too close to neutral |
Not yet at the 85–90 goal. Next: hair rebuilt as 3–5 smooth lobes with coloured underside, outfit variety (collars, cardigan/hoodie/skirt, trouser and shoe colours), a stronger focus face.

## Performance (library, 24 people, PC 1280×800)
- Draw calls per frame: 820 (v1: 842) — v2 removes 7 instanced face/ear meshes.
- Frame time median 16.7 ms (60 fps cap) for both.
- GLB: chibi.glb 0.76 MB (v1 chars.glb 0.37 MB). Tris: hair ≤ 6k, head 3.6k, other parts ≤ 1.4k.

## Not available / not verified
- No image-generation tool was used (paid); concept sheets are Blender/lab renders and the numeric model sheet.
- Blender MCP not installed (not needed for headless; it runs arbitrary code and has telemetry).
- Reference images are not committed (copyright); see the skill's sources.md to capture them locally.
- Mobile GPU performance not measured on a real phone.

## Pipeline rebuild (second pass)
- Free tools only: Blender 5.3 headless, Python venv (Pillow/NumPy/OpenCV, `tools/.venv`, git-ignored), Node/Playwright. No paid APIs, no generators; Blender MCP not used (headless is enough; MCP runs arbitrary code + telemetry).
- References re-collected as individual high-res images (Nookipedia NH player files incl. transparent full-body PNGs; FocusTown official demo video frames), stored privately, URLs in the skill's sources.md.
- Measured: ACNH 2.26 heads, head w/h 1.20, legs .21–.22; FocusTown ~2.0 heads, head w/h 1.1–1.27, legs ~.15.
- Three variants A/B/C (1.92/2.12/2.34 heads) built, rendered in Blender and compared; B chosen → B2/L2: 2.11 heads, head w/h 1.16, legs .212, symmetry .995.
- Changes: hair ends at the temples (ears visible), bigger ears and mitten hands, eye whites, features lower, wider mouth, crown seam filled, slimmer hips, tapered sleeves, bigger shoes; leg length/head scale stored in the GLB and read by the app.
- Independent review (image-only, hi-res refs) round 6: 58/100. Remaining: directional hair locks/part, outfit variety, seated hands, lamp in front of the face in one camera angle.
- New skill: `.claude/skills/focusfamily-character-production/` (build_character.py, render_character.py, compare_character.py, variants.sh).
