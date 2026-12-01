# Hair
- One metaball object per style: a crown mass slightly larger than the skull + 2–4 fringe lobes + temples + nape/back masses; negative ellipsoids cut the face window, ears, sides below the temples (CUT_SIDES) and the neck.
- Ends at the temples (short, bun) so ears show; bob/long may cover the sides but must keep the cheeks visible.
- Fringe lobes stay within ~0.03 of the skull front (no pompadour); nape ≤ 0.2 behind the head centre.
- Check front/45/side/back/top renders. Matte with a soft sheen (roughness ~0.6–0.72).

## Flow and parting (2026-11-30)
- Positive "lock" metaballs on top of the mass looked lumpy (cauliflower) and made a spike at the crown — don't.
- Negative metaballs as grooves only make point dents — don't.
- **Works:** `carve(o, lines)` after the mass is built: each line is projected onto the real hair surface by ray-casting from the head centre, then nearby vertices are pushed in along their normals with a gaussian falloff (width ~0.022, depth ~0.018; parting 0.018/0.026). Short: side part at θ=24° + strands sweeping away; bob/long: centre part + strands down; bun: strands sweeping up to the bun. Hair budget 8k tris so the grooves survive decimation.
