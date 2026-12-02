# Character review 11 (image-only, independent)

Inputs: concept `ref/base-design.png`, `ref/skin-lineup.png`, `ref/base-expressions-outfits.png`; renders `turn-day.png`, `face-day.png`, `expr-day.png`, `lineup-day.png`, `skins10-day.png`, `hair-night.png` (review11 scratchpad). Only images were looked at.

## Scores

| Area | Score /10 | Evidence | Gap vs concept |
|---|---|---|---|
| Silhouette | 6 | Front reads as a cute chibi. Arms hang straight as tubes, and the hands stick out sideways like puck mittens. From the back, the hair is a dome with a hard horizontal ledge at the nape. Side view: the hair wedges stick out behind a flat face plane. | The concept has a soft, rounded, lumpy outline with a slight arm splay, chunky cuffs and a tufted crown. The render's outline is boxier and more mechanical. |
| Proportions | 7 | The head (with hair) is about 50% of the height and the legs are about 20%, close to the concept's 53/27/20 at about 2.2 heads. The torso is a little short and the sweater stops high. | Close. The sweater body needs to be longer and fuller, and the shoes are slightly small. |
| Face | 7 | Tall brown oval eyes, thin arched brows, a tiny nose dot, a small smile and soft blush, all well placed. The highlight is a single small dot. In side view the face looks like a flat mask and the ear sits far back. | The concept's eyes have a bigger, glossier highlight and a warmer gradient, and the cheeks are fuller in 3/4 and side views. |
| Hair | 5 | Scalloped "helmet" cap with saw-tooth fringe edges. The crown has no upward cowlick tufts. From the back it is a bowl with a ledge. Twin-tail and long styles flare out like wings at the hem (hair-night, lineup #3). Campus Beat hair shows as black spikes poking out under the beanie. | The concept has soft rounded clumps (やわらかな束), 2–3 upward tufts at the crown, volume over the ears and layered clumps at the nape. This is the biggest gap. |
| Clothing | 6 | Knit sweater with roll neck and ribbed hem works. The trousers are plain cylinders with no rolled cuff. Several skins drift from the concept: the nightcap is a flat sailor-hat disc instead of a floppy cone with pompom; Campus Beat is a teal top with a yellow beanie instead of a backwards cap, varsity jacket and headphones; the cat hood ears read as small pig/horn nubs; Explorer overalls are cream, not brown; the artist smock has one dot instead of paint splats; the astronaut has no chest panel. | The concept has a chunky turtleneck, rolled trouser cuffs, shoes with a visible white sole and distinctive costume props per skin. |
| Materials / colour | 7 | The knit rib texture is pleasant, the skin is matte clay and the palette is soft and on-brand. The hair gradient is light on top and almost black underneath (strong contrast). The pyjama star print is so small it reads as snow or noise. The astronaut visor is milky and opaque, so the face behind it washes out pale. | The concept has warm, even hair tones with soft strand grooves, a readable large print (moons/stars), and a clear glass visor. |
| Expressions | 5 | 7 faces are readable (normal, にっこり, わくわく open mouth, 集中, びっくり "o", two sleepy variants). Brows barely move, and 集中 has only slight brow tilt. The two sleepy faces are near duplicates. The body pose is identical in all, and there are no effect marks. | The concept has strong angled brows for 集中, sparkle marks for わくわく/びっくり, and "Zz" for ねむい. |
| Consistency | 7 | The same body, face and lighting across turnaround, lineup, skins and night. The skin-tone variety works, and night lighting holds up. Some skins break the shared silhouette (astronaut helmet blob, witch hat). | Good base consistency. Costume fidelity to the concept varies a lot between skins. |

**Total: 50 / 80 = 62.5 / 100**

## Top 6 fixes (by impact)

1. **Rebuild hair as soft clumps.** 8–12 rounded, bevelled clumps (no saw-tooth edges). 2–3 crown cowlick tufts rising at least 8% of head height. Back: layered clumps ending at the nape with no horizontal ledge. Side silhouette at most 1.1x head depth. Long/twin-tail hair should hang within 1.15x shoulder width (no wing flare). Hair under hats must stay inside the hat brim (fix Campus Beat spikes).
2. **Expression amplitude.** Brows rotate ±15–25° per expression (集中 inward-down, びっくり raised 10% of eye height). Make the two sleepy faces distinct or drop one. Add effect sprites (sparkle for わくわく, "!" marks for びっくり, Zz for ねむい) and a per-expression head tilt of 5–10°.
3. **Fix costume mismatches vs skin-lineup.** Floppy cone nightcap with pompom. Campus Beat: backwards cap + varsity jacket + headphones. Triangular cat ears (height at least 15% of head). Brown overalls for Explorer. 4–6 paint splats on the artist smock. A chest panel on the astronaut. Pyjama moons/stars at least 3% of torso width each, 10–15 motifs, not dense noise.
4. **Astronaut visor transparency.** A clear visor with high transmission and a rim highlight only. The face luminance behind the glass should be within 10% of the unhelmeted face, and the skin tone must not change.
5. **Clothing form.** Sweater 10–15% longer, down to the hip, with a thicker roll neck and ribbed cuffs. Rolled trouser cuffs. Shoes at least 0.45x head width long with a visible white sole. Arms splayed 10–15° with a slight elbow bend, and hands rotated palm-in instead of poking sideways.
6. **Face depth and eye gloss.** Round the cheeks and muzzle forward so the 3/4 and side views don't read as a flat mask. Move the ear forward about 5% of head depth. Main eye highlight at least 30% of iris width plus a small second highlight. Soften the hair underside so the darkest hair value stays above roughly 25% luminance.

## Flags

- **Uncanny:** Astronaut, where the fogged helmet makes the face look pale and ghostly and hides the skin tone. In the side view, the flat face plane with the ear far back reads as a mask on a ball. The flared long hair at night reads as wings.
- **Animal Crossing likeness (moderate):** The big round head, tall dark oval eyes with a single white dot highlight, tiny nose, blush circles and ~2-head body sit very close to Animal Crossing's human villager face. It is not a direct copy, but fix #6 (glossier two-highlight eyes like the concept, fuller cheeks) and the clumpy concept hair will make it clearly its own. Avoid the AC-style flat-cut bangs.
- **FocusTown:** Nothing seen that looks copied.
