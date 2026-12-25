# The people in the app

New in December 2026. Everybody is made of parts that can be combined freely; every part is drawn by one of four materials whose colours come from outside. How a part is made: `tools/blender/people/README.md`. What can be worn, the ready-made looks, how a look is saved: `js/avatar.js`.

| File | What |
|---|---|
| `js/chibi.js` | `makeAvatar` one dressed person with a face of their own (me, creator, closet, pictures) · `Crowd` everybody else · `lookOf` a saved look as words · `lacks` does somebody need the wardrobe |
| `js/people/look.js` | the materials (skin, face, hair, cloth, and one for people far away), `readParts`, hair under a hat |
| `js/people/face.js` | the drawn faces: 6 eye shapes x 7 moods, brows, mouths |
| `js/people/poses.js`, `js/people/desk.js` | poses as numbers; what people do while they study |
| `js/people/body.js` | from a pose to the places of the 11 joints, the hand at a given place, clothes on a chair |
| `js/people/plain.js` | people of balls and tubes when `assets/chibi.glb` does not arrive |
| `assets/chibi.glb`, `assets/wardrobe.glb` | what everybody in the rooms wears (always loaded); all other parts, loaded by `peopleParts` in js/app/files3d.js only for whoever wears one of them, the creator and the closet. `partsOfPeople` in `tools/pack-glb.mjs` divides them by `CROWD` in js/avatar.js |

## Rules

- **Ids never change.** Saved looks hold ids and colours. A new thing gets a new id in `CATALOG`; `wear` says with which parts and colours it is drawn. A thing whose part is missing is replaced (`pick`), never an error.
- **A colour somebody chose stays.** Colours that only came with a thing are in `CAME_WITH` and may be changed there.
- **Eyes**: 0 まるい, 1 たれ目, 2 すっきり (narrow, calm, no lashes), 3 ぱっちり (long lashes), 4 ねこ目, 5 ねむたげ. 0 to 3 are older; their numbers stay.
- **No question for a sex.** The first choice (`STARTS`) shows calm and cute looks side by side.
- **At the desk**: seat .505, table .77, soles at .327 on a bar between the front legs of the chair (`foot` in js/chairs.js), both hands on the table, eyes on the page, a calm face (`focus`, never angry).
- **Other people** wear one of twelve looks (`CROWD`, `crowdLook`) by who they are, with other skin, hair colour and the colour they chose for their top. More looks mean more draw calls for the far ones.

## Many people

`Crowd`: `begin()`, `add(look, matrix, pose, {mood, near, seen, hold})` for each person, `end()`. Nobody is kept from one picture to the next.

- **Near** (a metre has more than about 82 pixels): every kind of part is one draw call for all who wear it.
- **Far**: a whole dressed person is one shape of about 1,700 triangles (2,100 at most) (`far_<part>` side by side), one draw call for every outfit; the joints of each person travel in a small picture (`uBones`). Shadows always come from these shapes.
- 100 people with all details: about 60 draw calls and 1.3 million triangles; as they are drawn in the library, far ones simpler: 458,000 (`node tools/perf.mjs full`).

## Spaces (metres, y up, the face looks to -z, +x is the RIGHT hand of the person)
The measures are written by `tools/blender/people/common/base.py` into the extras of the part `head` and stand in `M` (js/people/look.js). `ff_k` .89 and `ff_kh` .9345: modelled measure x this = metres (body, head).

| space | origin | names |
|---|---|---|
| `head` | middle of the head, `ff_head` [0, 1.2659, -.0133] | `head`, `hairN`, `hat_x`, `pin_x` |
| `body` | floor, as somebody sits: hips on the seat `ff_seat` .505. Standing: the same parts lower by `ff_drop` .1623 | `top_x`, `skirt_x`, `hips_x`, `neck_x`, `back_x` |
| `limb`, arm | shoulder, `ff_shoulder` [±.1086, .9082, 0], hanging; elbow `ff_elbow` -.1469; hand `ff_hand` [0, -.2982, -.0356] | `arm_x`; round the hand: `hand`, `hand_open`, `hand_grip`, `hand_peace`, `hold_x` |
| `limb`, leg | hip, x ±`ff_hip` .0587, y `ff_leg` .356 standing; knee `ff_knee` -.1566 | `leg_x` |
| `limb`, shoe | on the ground under the ankle | `shoe_x` |
| own | as they are | `desk_book` (lies on a table: middle at its place), `seat_footrest` (origin on the floor under the person, like a chair) |

Extras of other parts: `ff_space` · hair `ff_fringe` (outlines for the shade on the forehead), `ff_clip` [place, direction] for pins, `ff_tail` how far tails go down under a hat · hat `ff_hat` [slope x, slope z, height, size] · `ff_pin` sits at the clip place · `ff_tie` goes down with the tails · `ff_grip` [x, y, z, turns] in the hand · `ff_level` [x, y, z, turns] in the hand, but upright like the person · `ff_pen` a pen · `ff_bare` a leg with skin · `ff_arm` other sleeve of a top · `ff_with` the bib that comes with trousers, `ff_over` a top that closes over it · `ff_clear` 0–1 see-through. `gltfpack -ke` keeps them.

Middle of the head when sitting 1.27, the same for every height: `tall` counts only while somebody stands. Standing with `tall` 1: hair 1.50, sprout 1.55, bun 1.57.

## What every vertex knows
`POSITION`, `NORMAL`, `COLOR_0` (4 x 8 bit, linear, **not a colour**). `readParts` renames it to the attribute `clay`, else three.js would multiply it into the colour.

| | x | y | z | w |
|---|---|---|---|---|
| hair | baked shade | across the lock 0–1 | along it 0 root – 1 tip | number of the lock x .488 + .004; +.5 = tail |
| cloth, things | baked shade | colour number / 15 | place in a pattern | pattern number / 15 |
| head, hands | baked shade | – | palm (hands) | – |

Colour and pattern numbers: `tools/blender/people/README.md`, `PAL` in js/people/look.js.

## Poses (js/people/poses.js, numbers only)
Angles in radians, places in metres in the space of the person. Sideways values are the same for both sides, + = away from the body.

| word | what it means |
|---|---|
| `at` [x, y, z] | moves the whole body |
| `torso` [x, y, z] | turn at the hip; x - leans forward |
| `head` [x, y, z] | turn .20 below the middle of the head; x - nods, y + looks left, z + tilts left |
| `armR/L` [a, b, c, bend, twist, length] | a - forward, b turned, c away from the body, elbow |
| `toR/L` [x, y, z, bend, [way of the elbow]] | instead of an arm: the hand goes to this place |
| `legR/L` [a, b, c, bend, length] | a + thigh forward, b - toes out, c apart, bend - = knee |
| `handR/L` | "hand", "hand_open", "hand_grip", "hand_peace", null = in the pocket |
| `wristR/L`, `palmR/L` 1, `upR/L` 1 | turn of the hand, flat on the table, fingers up with the palm to the front |
| `sit` 1, `flat` | seat height and `SITTING` legs; soles stay level (1) or follow the leg (0) |

- Standing: `stand` arms [.04, 0, .18, .24, .1], legs [0, -.12, .01, 0] · `easy pockets onepocket hip straps hold peace`
- Sitting: `seat` (hands on the knees: [±.09, .60, -.16]), `write` (body .075 forward, torso -.18, head -.17; pen hand [.098, .806, -.505], other hand flat [-.128, .797, -.52]), `listen` (hands [±.09, .797, -.44]). `SITTING` legs [1.5, -.05, .06, -1.5, 1.08]. The table's near edge lies at z -.37, its middle at -.62, the book at [-.01, .77, -.565].
- `walk(ph, speed)`: ph runs 2π for two steps = .72 m, so `ph = way * 2π / .72`; thigh ±.52, knee to -.95, arm ±.55 and .27 away from the body (else a hand goes through wide hems), up and down .012 · `wave(t, "L" | "R")`: seconds; arm [0, .3, 1.9 ± .16, .5 ∓ .22, -1.57]
- Somebody who stands and waits: `restOf(id, wears(look, parts))` gives the name of their pose (weight on one leg, hands in the pockets or behind the back, a hand on the hip or the strap; a book stays in the arm). The same id always stands the same way; `makeAvatar(..., {id})` uses it.
- `{base: "write", head: [0, .5, 0]}` changes one thing of a pose. From one pose to the other: `blend(a, b, 0…1)` in js/chibi.js (hands change half-way).
- On a chair a skirt or a long coat gets its second form from `onSeat`, hair that reaches the back of the chair from `hangs` (js/people/body.js, made once per part, when first needed).
- A hood and a helmet hold tails and their ties inside (`HIDDEN` in js/people/look.js); under every other hat they slide down (`ff_tail`).

## Checks

`sh tools/char-gate.sh` (triangles, holes, scalp, eyes, hair under hats, measures of the body against `docs/character/model-sheet.json`) · `node tools/charlab.mjs` (pictures without the app; `view=grid` puts one person into each cell, with the cameras of a seat) · `node tools/chairtest.mjs` (soles and hands at a desk in the app) · `node tools/folktest.mjs` (the town) · `node tools/skinshots.mjs` (new pictures for the closet and the first choice after a change of parts or colours).
