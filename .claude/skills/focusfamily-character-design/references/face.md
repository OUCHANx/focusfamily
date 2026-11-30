# Face

- Drawn into a canvas atlas in `js/chibi.js` (`faceAtlas`): 4 eye styles (まんまる, やさしい, ちいさめ, まつげ) × 5 expressions (open, blink, focus, happy, calm). Index = style × 5 + expression; instanced heads read it from the per-instance attribute `aFace`.
- Projected from the front in the shader (`faceUv` = planar u,v + front weight), mixed over the skin colour; no floating meshes.
- Placement (fractions of the face window): eyes centred at x ±0.138 (head units), slightly below the middle (y −0.045); iris oval 19×25 px of 256; brows short, thick (6.5 px), dark brown; mouth at −0.165, small curve, wider when calm/happy; blush soft radial pink at ±0.205.
- Eyes: dark brown vertical gradient, two highlights (big upper-right, small lower-left); styles 0/3 get a dark upper lash line; style 1 a soft lid; focus = highlights lower + soft lid (looking down, never "bored"); blink = arc; happy = ^ ^ + open smile.
- Nose: a small bump modelled in the head (0.03 high), shading only — no drawn nose.
- Ears modelled, at eye level, visible on short/bun styles.
- Readability check: face-day/face-night lab shots and the town walker shot must read at both distances.
