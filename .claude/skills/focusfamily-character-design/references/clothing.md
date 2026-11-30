# Clothing

- Sweater: bell lathe with square-ish shoulders (radius 0.175 at y 0.86), slight belly, flared hem band (torus) and a rolled collar; hips/shorts piece under the hem.
- Sleeves: tapered lathe with a cuff; mitten hand with a thumb nub, larger than the cuff.
- Trousers: short straight legs (radius 0.054–0.06); shoes round, toe forward, flat sole.
- Colours: per-character instance colour for the sweater; trousers/shoes from the avatar options; matte cloth (roughness 0.9).
- Hats/glasses (closet) are code geometry scaled by `SCALE_WEAR` and lifted 0.035 to sit on v2 hair; new wear must be checked on all 4 hairstyles.
- New outfit = new part(s) in chibi.py keeping the same pivots, or a texture; never rebuild the whole character.
