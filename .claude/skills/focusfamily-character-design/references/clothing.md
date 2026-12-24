# Clothing

- Sweater: bell lathe with square-ish shoulders (radius 0.175 at y 0.86), slight belly, flared hem band (torus) and a rolled collar; hips/shorts piece under the hem.
- Sleeves: tapered lathe with a cuff; mitten hand with a thumb nub, larger than the cuff.
- Trousers: short straight legs (radius 0.054–0.06); shoes round, toe forward, flat sole.
- Colours: per-character instance colour for the sweater; trousers/shoes from the avatar options; matte cloth (roughness 0.9).
- Hats and glasses of the closet are the shapes `wear_*` in chibi.glb, the same for my own character and for everybody else, made for plain hair (hair1). `HAT_SIT` in js/chibi.js says how much higher and further back each hat sits on each of the 13 hair styles. After a change of a hat or a hair style: `$FF_PYTHON tools/blender/hatfit.py -- tools/build/chibi.glb js/chibi.js <sheet.png> [angle]` measures the table again, writes it and draws every hat on every hair style; look at the sheet from the front, the side and the back.
- New outfit = new part(s) in chibi.py keeping the same pivots, or a texture; never rebuild the whole character.
