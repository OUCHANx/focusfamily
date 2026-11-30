# Hair

- Build: `scalp()` (a cap on a θ/φ grid from a smooth hairline up to the crown, **solidified 0.07** so it never erodes into holes) + `petal()` locks lying on the skull (lens section, wide root, rounded tip `tip ≥ 0.085`, curl at the end, optional `hang` for long hair) → **join → voxel remesh 0.0075 → smooth ×14** (`solidify()`), then hair x-scale 0.93 to hug the skull.
- Use 3–8 big locks per style: fringe 2–4 broad locks (0.17–0.24 wide), sides, back. No thin spikes, no copied/mirrored rows of identical locks.
- Hairline sits under the fringe (front 40–44°) so the edge is formed by rounded lock tips, never by the cap rim (that made the "torn paper" edge).
- Sides stop above the ears on short/bun styles so ears show.
- Check from front, 3/4, side, back **and top** (`charlab.mjs top:night`).
- Colour comes from the instance colour × baked AO; matte (roughness 0.72); `DoubleSide`.
- New style = new function in chibi.py + name `hairN` + label in `hairs` (ja/en) + it must pass the gate.
