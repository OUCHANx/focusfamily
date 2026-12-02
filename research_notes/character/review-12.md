# Character review 12 (image-only, independent)

Inputs: concept `ref/base-design.png`, `ref/skin-lineup.png`, `ref/base-expressions-outfits.png`; renders `turn-day`, `face-day`, `expr-day`, `lineup-day`, `skins10-day`, `hair-night`.
I looked only at these images.

## Scores

| Area | Score /10 | Evidence | Gap vs concept |
|---|---|---|---|
| Silhouette | 6 | Big head plus short body reads well at distance. The head and hair mass is a clean ball, and the front/back views are readable. | Sleeves are separate straight tubes, the hands are loose blobs at the hip and the torso is a stiff box with a straight hem. The concept has a soft pear-shaped sweater with puffy shoulders and the arms fused to it. The top tuft looks like a small knot or stem, not a cowlick. |
| Proportions | 7 | Head is about 50% of height, legs about 20%, with a stubby 2.2-head feel. Close to the 53/27/20 sheet. | Lower face is wide and flat (jowly bun), where the concept is a rounder egg with cheeks. Torso looks a little short and narrow under the head. Legs are a touch thin and straight. |
| Face | 7 | Tall oval eyes with a highlight, dot nose, small smile and blush all match the concept. The face is clean and friendly. | Brows are about 35% too long and too thick, and sit high and wide. Iris is mid-brown with a flat gradient, where the concept is a dark, near-black brown with a larger glossy highlight. Eyes sit slightly wide apart. The face looks a bit "printed" next to the soft concept. |
| Hair | 5 | Colour family is right. The fringe edge is uneven and the night render reads as clear dark masses. | Hair is one shell with a scalloped (pie-crust/cloud) edge, not chunky separate clumps. The top is a smooth, lighter dome that reads like a cap. Side locks end in points below the ears like sideburns. The back is a flat dome with a ridge band and no clumps. Long styles (blond, purple) are flat sheets like cardboard or a cape. Bobs are helmets. |
| Clothing | 6 | Knit rib texture, roll neck, beige trousers and brown shoes are on-model. The 10 skins are mostly recognisable: witch, raincoat with frog bag, explorer with braids and overalls, beret painter, glasses scholar. | Sweater lacks the thick ribbed hem and cuffs and the cosy bulk. Skins lose signature details: the nightcap is a navy brimmed cap with no pompom, the cap/varsity skin has neither a varsity jacket nor a clear cap, the lilac skin has no star clip or moon motif, the cat hoodie's hood is a flat ring, and the astronaut bubble is frosted and hides the face. |
| Materials / colour | 6 | Soft matte clay look, gentle rim light, and readable day and night. | Green is light, desaturated sage (about #9AAE6E), where the concept is a deeper moss (about #6B8E4E). Skin leans yellow-beige, where the concept is warm peach. Hair uses the same plastic-smooth gradient on every style with no clump shading. Some palest skin tones read as white gloves (lineup #2 and #6). |
| Expressions | 6 | 7 faces with clear marks (Zz, !, sparkle) that are original and not the concept's tick lines. The closed-eye smile and excited open mouth read. | At game distance the surprised "o" and focus face are tiny. Focus has angled brows but no lid change. Sleepy has only arcs and no droop. The "— —" face is ambiguous: bored, calm or asleep? Eye size barely changes between moods. |
| Consistency | 7 | Same body, face and materials across all styles and lighting. Day and night match. | Hair quality swings by style (short = scalloped shell, long = flat sheets, bob = helmet). Skin parts are uneven: some skins are detailed (witch, explorer) and others are near-placeholder (pajama, cap). |

**Total: 50 / 80 = 62.5 / 100** (same as the previous pass).

## Top 6 fixes (by impact)

1. **Hair made of clumps, not one shell.** Rebuild the short default style from 9–13 separate tapered clumps. Each clump should be about 0.25–0.35 of the head width, overlap the next by at least 3% of the head width, and have its tip pointing down or out. Measurable targets:
   - The top silhouette shows at least 5 distinct notches.
   - The fringe is 3 pointed clumps covering 25–30% of the forehead height.
   - The side locks end at mid-ear, with no points below the ear.
   - The back has 4–6 vertical clumps ending in points at the nape.
   - Drop the light smooth "cap" dome. Shade each clump darker at the roots and lighter at the tips.

   Apply the same clump approach to long hair (3–5 tapered locks per side, each with thickness of at least 6% of the head width) and to bobs.
2. **Fuse arms and hands to the sweater.** Add a puffy shoulder with no visible seam and a sleeve that widens toward the cuff. Add a ribbed cuff band about 15% of the sleeve length. The hand should be a slightly smaller ball (about 0.8x the current size), half tucked into the cuff, with its top at the sweater hem line. Splay the arms 8–12° out from the body so they no longer read as stuck-on tubes.
3. **Cosy sweater shape and colour.**
   - Shape: a pear-shaped torso, about 10% wider at the hem than at the chest.
   - Hem: a thick ribbed hem band at 12–15% of the torso height.
   - Neck: a fatter roll neck.
   - Colour: shift the base green to about #6B8E4E, and the skin toward a peach of about #F4D0AE (less yellow). Check that the palest skin tone still separates from white cuffs or gloves (ΔL of at least 8).
4. **Face polish.**
   - Brows: shorten them by about 35%, make them about 30% thinner, and lower them by about 2% of the head height.
   - Iris: darken it to about #3A2418, fading to near-black at the top.
   - Highlights: make the main highlight 25–30% of the eye width, and add a small second highlight at lower left.
   - Eye spacing: bring the eye centres about 4% of the face width closer together.
   - Chin: taper the lower face by about 5% at the jaw, so the head reads as an egg or bun rather than a wide jowl.
5. **Expressions that read at 64 px.** Each mood must be identifiable on a 64 px thumbnail:
   - Surprised: mouth 2x larger, plus enlarged eyes (1.15x).
   - Excited: open mouth 1.3x, plus slightly raised brows.
   - Focus: a flat upper lid cutting about 30% off each eye, plus brows angled down.
   - Sleepy: half-closed drooping lids, not just arcs.
   - "— —" face: give it a distinct purpose and a marker (for example a calm sigh puff), or remove it.
6. **Restore signature skin details.** Every skin must be identifiable by silhouette alone:
   - Pajama: a floppy nightcap with a pompom, plus a moon motif.
   - Cap skin: a varsity jacket with contrast sleeves and a clear cap brim.
   - Lilac: a star hair clip plus a moon on the chest.
   - Cat hoodie: a hood that sits on the head with a face, not a flat ring.
   - Astronaut: a clear visor (about 0.2 opacity) with a solid rim ring, so the face is fully visible.

## Flags

- **Uncanny or odd:**
  - Hands float beside the hips like separate balls.
  - Sleeve tubes are disconnected from the torso.
  - The scalloped hair edge reads as a pie crust or cloud, not hair.
  - The pointed hair below the ears looks like sideburns on a child.
  - The top tuft can read as an onion stem or a swirl.
  - The frosted astronaut helmet makes the face look trapped in a jar.
  - Flat-sheet long hair looks like a cape.
- **Animal Crossing likeness (moderate risk):** The face is generic chibi, but the exact combination is very close to Animal Crossing's player-character look: vertical solid oval eyes with one white dot highlight, round pink blush, a dot nose and a short round body. Fixes #4 and #1 (darker two-tone iris with double highlight, chunky clump hair) will make it more distinctively Focusfamily. Avoid adding AC-style eyelash flicks or the AC "triangle hair" fringe.
- **FocusTown likeness:** I saw nothing that looks copied. The marks (Zz, !, sparkle) and outfits are generic motifs.
- **Concept fidelity:** The concept itself is generated art. Follow its proportions and mood, not every detail.
