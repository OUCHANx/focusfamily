# Materials & lighting

- `skinMaterial`: MeshStandard roughness 0.78, metalness 0, emissive #3a2620, envMapIntensity 0.5 + `warmFill` (adds 16 % of the base colour as emission → no grey lower face at night).
- `hairMaterial`: roughness 0.72, vertex colours (AO), DoubleSide. `clothMaterial`: roughness 0.9, vertex colours.
- Light mode (P.lp) uses Lambert versions.
- Renderer: ACES filmic, exposure ~0.98, RoomEnvironment at 0.28; bloom threshold 0.95 — faces must stay under it (no pure-white emissive on faces).
- Custom shader patches chain with the curved-world bend (`onBeforeCompile` is wrapped, cache keys include "|bend").
