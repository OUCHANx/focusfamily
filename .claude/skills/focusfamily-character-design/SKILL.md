---
name: focusfamily-character-design
description: What Focusfamily's people must look like — four heads tall with a drawn face, proportions, hair, clothes, hats, colours, poses, the view from behind at the seat, and what counts as finished. Read it before any change to a hairstyle, garment, hat, face, mood, pose, avatar option or character material (tools/blender/folk, tools/models/folk, js/chibi.js, js/people/, js/avatar.js, assets/folk.glb, assets/folk/), together with focusfamily-character-production (how it is made).
---

# How the people look

The person who owns the app chose this direction on 28 December 2026: 「B 4頭身で作る」. Students of junior high and high school, **four heads tall, with a drawn anime face**, soft cloth and a fine line round them. They are ours: never take a shape, face, hair or outfit from a game, an anime, a film or another app, never write the name of one into a text or a prompt, and never let somebody look like a figure of one.

## The figure
- 1.56 m tall with hair, head about a quarter of it, a slim neck, narrow shoulders, long legs, hands with five fingers. All measures: `REST` in `js/people/bones.js`; what is checked: `docs/character/model-sheet.json`.
- Modest, everyday and school clothes of real students. Skirts to the knee, tops that cover the waist in every pose, nothing tight, nothing that shows a body.
- On a chair everybody's head is at the same height (seat .505, table .78, soles on a bar at .185).
- No question for a sex anywhere. Calm looks and cute looks stand side by side; every thing suits everybody.

## The face carries the charm
- It is drawn into the skin by `js/people/face.js`: 6 shapes of eyes, 7 moods (`open blink focus happy calm surprised sleepy`), brows, mouths, cheeks. Clean lines, a dark upper lid, an iris that is light below, two points of light, a small warm smile, a little blush.
- Single lashes only for eyes 1, 3 and 4. Whoever has never chosen gets eyes without them, girls and boys alike.
- `focus` is the face of somebody who studies: lids a little lower, eyes on the page, content. Never angry, never tired.
- Eyes and mouth must be read in a picture of **40 px** (`js/faces.js`, view `bust`) and on the darkest and the lightest skin.

## Hair
- Large, overlapping locks with a clear flow, a few narrow ones over the valleys, fine painted hairs, one soft band of light round the head, tips lighter than the roots. No helmet, no loose tiles, no single hair standing up, no star of spikes, no spike before the eyes.
- **From behind is the view that a student has for the whole session.** A hair is finished only when its back is as lovely as its front.
- Hair goes under every hat by itself (`ffHat`). Nobody makes a second version of a hair.
- Look at it in gold and white (dark hair hides mistakes) and in black.
- Without a choice of their own the eyes take a colour that goes with the hair; on dark skin they are hazel (`eyeFor` in `js/avatar.js`), other colours shine there like lamps.

## Clothes, hats, things
- The same tailor for everything: beside the blazer, the varsity jacket, the hoodie and the gakuran nobody may find the new one. Painted folds in two tones, clean seams, few details that can be read at 100 pixels, one clear idea a thing.
- White cloth has a light blue-grey shade, black cloth is a dark blue. Cloth never has the colour of skin (`tools/clothcheck.mjs`).
- No letters, no brand marks (never three stripes), no crest. The mark of the app's own clothes is a small gold star.
- Nothing pokes through: skirt and seat, hair and hood, bag and coat, straps and overall, sleeve and table, no skin at the belly when an arm goes up.
- On a chair a hem lies on the lap, it never stands inside a thigh. Hands go only into pockets that are drawn there. On straw mats nobody wears shoes. What goes under what: `docs/character/people.md`.
- Hats: brows stay free, soft and round, no dents; look from behind at 45 degrees.

## Light
Two steps (light and shade) with a short soft edge, warm in the shade of skin, lilac in the shade of cloth. The figure takes the light of the scene: noon, golden evening, night with lamps. Faces must stay warm and readable at night. No shine on faces, no plastic.

## Words
Names in the closet are Japanese, short and easy. Ids and saved colours never change (`docs/character/people.md`).

## Finished when
1. seen standing, walking, at a desk with all three cameras, on a chair, reading, waving; from the front, 45 degrees, the side, 45 degrees behind and behind; by day, 17 and 20 o'clock;
2. seen in every colour of its palette, in black and white, on light, middle and dark skin;
3. seen small (40 px, and across a room);
4. `sh tools/char-gate.sh` is green and the weights of `docs/design/3d-budget.md` hold;
5. somebody who sees only the pictures finds nothing that is stiff, cut, poking through, too dark or strange, and nobody is reminded of a figure they know.
