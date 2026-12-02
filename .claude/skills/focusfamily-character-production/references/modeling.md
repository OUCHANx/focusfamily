# Modeling (what worked, what did not)
| Method | Result | Use |
|---|---|---|
| three.js primitives (v1) | spheres, floating eyes, plastic | retired (fallback only) |
| Petal locks + voxel remesh | torn edges, holes, grooves, "brain" look | retired |
| **Metaball lobes + negative cuts** (face, ears, sides, neck) | smooth sculpted caps like the references | **current hair method** |
| Soft clumps (metaballs, oriented ellipsoids) on a cap — `hair_clumps`, FF_HAIR0=clumps | smoother, side part, but still one shell; review 12 = 62.5 (no gain), head w/h fell to 0.98 | kept as an option, not default |
| Superellipse-deformed sphere | rounded-box head with cheeks, nose bump, big ears | head |
| Lathe profiles | torso, hips, sleeves, legs | body |
Rules: build each part around its pivot (head centre, shoulder, hip); AO in vertex colours; budgets hair ≤ 6k tris, head 3.6k, others ≤ 1.4k; export GLB with extras. Sculpt mode does not work headless — use metaballs, remesh, numpy falloff edits instead.
Next methods to try if stalled: Geometry-Nodes SDF/volume hair, skinned single mesh with weights (EL4CTEO bind_mesh) for bending elbows/knees.
