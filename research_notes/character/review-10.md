# Character review 10 (image-only, independent)

Inputs: concept `ref/base-design.png`, `ref/skin-lineup.png`, `ref/base-expressions-outfits.png`; renders `turn-day.png`, `face-day.png`, `expr-day.png`, `lineup-day.png`, `skins10-day.png`, `hair-night.png`. No code or notes read.

## Scores

| Area | Score /10 | Evidence | Gap vs concept |
|---|---|---|---|
| Silhouette | 6 | turn-day: the head reads as a mushroom/helmet. The hair is a single bowl with a flat, even lower edge. In the side view (3rd figure) the hair sticks out behind the skull as a wedge or duck-tail. A small knot sits on top of the crown in every view. | The concept has a soft, fluffy rounded mass with a cowlick tuft and an irregular edge. Its side view follows the skull. |
| Proportions | 7 | turn-day front: the head is about 53% of the height, which matches the about 2.2-head spec. But the head is clearly wider than tall (about 1.2:1 in face-day), and the lower face and jaw are broad. Arms and legs are short and stubby. Shoes are thin. | The concept head is closer to a circle (about 1.05:1). Its shoes are chunkier, with a white sole you can see. |
| Face | 7 | face-day: tall oval brown eyes with one highlight, a pink dot nose, blush and a thin smile. All are clean and close to the concept. The eyes are slightly small and set wide. The blush is faint. The brows are thin and sit high. | The concept eyes are about 10–15% larger and slightly closer together. Its blush is a little stronger and its brows are softer and thicker. |
| Hair | 5 | face-day: the fringe is an evenly scalloped bowl cut (about 8 identical lobes). turn-day back: the back of the head is a large flat dark-brown slab with heavy occlusion and no locks. lineup-day: the long blonde hair is flat ribbons. hair-night: the style variety is good (bob, long, twin-tail). | The concept has asymmetric, side-swept soft locks with varied lengths, volume on the crown, a cowlick, and layered locks at the back. |
| Clothing | 6 | turn-day: the knit texture, ribbed hem and cuffs are good, but the collar is a turtleneck roll, not a crew neck. skins10: raincoat with frog pouch, cat hoodie, witch and explorer read well. The pyjama nightcap is a flat beret-like disk (the concept has a droopy cone with a pompom). The varsity outfit is teal with a yellow cap and has no headphones. The scholar has no glasses. The painter has no beret or paint splashes. The moon on the lavender sweater can't be read. | Too many signature props are missing or under-scaled compared with skin-lineup. |
| Materials / colour | 7 | Soft clay shading, a warm palette and good night lighting (hair-night). Problems: the hair undersides are almost black (turn-day back). The astronaut helmet (skins10, far right) is a frosted white fog that washes out the whole character. The palest skin tone (lineup-day 2nd and 6th) reads grey/ashen next to white hands. | The concept has warm, light shadows and a clear glass helmet. |
| Expressions | 5 | expr-day: the 7 faces are different but subtle at game scale. The render order does not match the stated order (open, blink, happy, focus, surprised, sleepy, excited). As seen: 1 is closed down-arcs + frown (reads grumpy/sleepy), 2 is open eyes + "o" mouth (surprised), 3 is ^^ + smile (happy), 4 is an open-mouth smile (excited), 5 is small pupils + small mouth (focus, but reads neutral), 6 is flat lines (sleepy), 7 is neutral. "Focus" has no lowered brows. "Surprised" has no raised brows or wider eyes. "Excited" has no sparkle. | The concept expressions are larger and more graphic: angled brows for focus, raised brows and round eyes for surprise, a wide-open mouth for excited, Zz/spark marks. |
| Consistency | 6 | The base body is the same across all skins (good). But the hair language varies: base bowl vs smooth bob vs flat long ribbons. The helmet breaks readability. Several skins have the topknot nub poking through. | The concept keeps one soft-lock hair language for all styles. |

**Total: 49 / 80 = 61 / 100**

## Top 6 fixes (by impact)

1. **Base hair rebuild.** Replace the even bowl fringe with 5–6 separate fringe locks. Vary their length by ±20%, sweep them to one side (part about 1/3 from the left) and round the tips. Add 10–15% crown volume. Replace the top knot with 2–3 cowlick tufts. At the back, split the slab into 6–8 layered locks. Lighten the underside occlusion so the darkest hair value is at least 60% of the mid-tone. In side view, pull the back hair in so it is no more than 8% of head depth beyond the skull (no wedge).
2. **Expressions readable at 120 px head size.** Fix the render/label order. Focus: inner brows down about 15°, flat mouth. Surprised: brows up by 6–8% of face height, eyes 1.2x, "o" mouth 2x. Excited: open mouth 1.5x plus eye sparkle or spark marks. Sleepy: half-closed drooping lids plus a Zz. Blink must differ from happy: straight lines vs ^^ arcs. The left-most face must not frown.
3. **Astronaut helmet.** Glass opacity at most 0.25, no white fog, a thin rim highlight only. Face contrast inside the helmet should be within 10% of the unhelmeted face.
4. **Head shape.** Width:height from about 1.2 to about 1.05. Narrow the lower jaw and cheeks by about 8%. Eyes 10–15% larger and moved 5% closer together. Blush opacity +30%.
5. **Skin signature props, each at least 6% of body height.** Pyjamas: droopy cone nightcap with a pompom. Painter: beret plus 3–4 paint splashes. Varsity: navy jacket, cream sleeves, headphones. Scholar: round glasses. Lavender sweater: a moon you can see. The base topknot must never poke through hats or hoods.
6. **Clothing and feet.** Change the turtleneck roll to a ribbed crew neck. Make the shoes 15% taller and chunkier with a visible white sole. Warm up the palest skin tone (no grey cast) and keep the hands the same colour as the face unless gloves are intended.

## Uncanny flags
- Back of head (turn-day, 4th figure): a flat dark slab reads like a helmet or wig.
- Side view hair wedge sticking out behind the head (turn-day, 3rd figure).
- Astronaut: the frosted helmet makes a ghost-like white figure (skins10, far right).
- Pale skin tone looks grey and bloodless (lineup-day 2nd and 6th).
- Expression 1 (closed eyes plus frown) reads unhappy or ill rather than a blink.

## Copy flags
- No direct copying of Animal Crossing or FocusTown assets seen. Moderate risk: the very wide round head with small low features, dot nose and plain sweater sits close to the Animal Crossing villager look. Fixes 1 and 4 (rounder head, larger eyes, soft-lock hair, cowlick) move it back toward the original concept. Avoid leaf or fruit hair clips and AC-style flat bowl fringes.
