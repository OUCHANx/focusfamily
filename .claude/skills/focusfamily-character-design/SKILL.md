---
name: focusfamily-character-design
description: What Focusfamily's people must look like — proportions, faces, hair, clothes, hats, colours, poses, the view from behind at the seat, and what counts as finished. Read it before any change to a hairstyle, garment, hat, face, mood, pose, avatar option or character material (tools/blender/people, js/chibi.js, js/people/, js/avatar.js, assets/chibi.glb, assets/wardrobe.glb), together with focusfamily-character-production (how it is made).
---

# How the people look

The people were made new in December 2026. The person who owns the app said on 24 December: every building, icon and button, 特にキャラクタ, shall change, and become the cute design that everybody wants. This look is ours: a drawn storybook figure, made by code. Never take shapes, faces, hair or outfits from another game or app, never use a generator for pictures or models.

## The figure
- About **2.25 heads tall** (hair included), big round head that is widest just under the eyes and ends in a small round chin, slim body, small hands and feet. All measures: `tools/blender/people/common/base.py`; the numbers that are checked: `docs/character/model-sheet.json`.
- Standing 1.44 to 1.62 m with hair. On a chair everybody's head is at the same height (seat .505, table .77, soles on a bar at .327).
- No question for a sex anywhere. Calm looks and cute looks stand side by side.

## The face carries the charm
- It is drawn into the skin by `js/people/face.js`: 6 shapes of eyes, 7 moods (`open blink focus happy calm surprised sleepy`), brows, mouths, cheeks. Never eyes made of balls.
- Big eyes with a strong upper lid, a dark upper half and a light lower half of the iris, two points of light, a small warm smile. A little blush low and outside.
- `focus` is the face of somebody who studies: lids a little lower, eyes on the page, content. Never angry, never tired.
- The fringe ends above the eyes (at most 8 % of an eye is covered). Eyes and mouth must be read in a picture of **40 px** (`js/faces.js`, view `bust`) and on the darkest and the lightest skin.

## Hair
- Single locks in three widths with few large soft tips that turn the same way; a broken ring of light; tips lighter than the roots. No helmet, no zigzag, no thin lock that starts in the open, no dark slit between the layers.
- **From behind is the view that a student has for the whole session.** A hair is finished only when its back is as lovely as its front.
- Hair goes under every hat by itself (`ffPress`). Nobody makes a second version of a hair.

## Clothes, hats, things
- Clear forms that can be read when small: collar, hem, cuff, one mark. White cloth has shade in lavender, black cloth is a dark blue or brown, never pure black or white.
- Hats are soft and round. No dents, no flat facets, no dark creases: look from behind at 45 degrees. Brows stay free.
- Nothing pokes through: hem and hand while walking, heel and trousers, skirt and seat, hair and chair, hood and hair.
- A bib comes with its trousers (`ff_with`); a jacket closes over it (`ff_over`).

## Light
Two steps (light and shade) with a short soft edge, warm rose in the shade of skin, lilac in the shade of cloth, the colour of the hair deeper in its own shade. The figure takes the light of the scene: noon, golden evening, night with lamps. Faces must stay warm and readable at night. No shine on faces, no plastic.

## Words
Names in the closet are Japanese, short and easy. Ids and saved colours never change (`docs/character/people.md`).

## Finished when
1. seen standing, walking, at a desk; from the front, the side, 45 degrees behind and behind; by day, 17 and 20 o'clock;
2. seen on light, middle and dark skin, with dark, middle and light hair;
3. seen small (40 px, and across a room);
4. `sh tools/char-gate.sh` is green and the weights of `docs/design/3d-budget.md` hold;
5. somebody who sees only the pictures finds nothing that is stiff, cut, poking through, too dark or strange.
