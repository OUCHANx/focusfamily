# The people in the app

New in January 2027: four heads tall, with a drawn face (the person chose this direction on 28 December 2026: 「B 4頭身で作る」). Everybody is made of parts that can be combined freely. How a part is made: `tools/blender/folk/README.md`. What can be worn, the ready-made looks, how a look is saved: `js/avatar.js`. How they must look: the skill `focusfamily-character-design`.

Metres, floor y = 0, the face looks to -z, **+x is the RIGHT hand** of the figure, 1.56 m tall.

## Files

| File | What |
|---|---|
| `js/chibi.js` | `makeAvatar` one dressed person with a face of their own (me, creator, closet, pictures) · `Crowd` everybody else · `lookOf` a saved look as words · `piecesOf` which parts these words become · `lacks` the names of what somebody wears whose near shape has not come yet |
| `js/people/bones.js` | 22 joints (`BONES`, their places in `REST`); `solve` makes one matrix a joint of a pose, for my own figure, the room and people far away alike |
| `js/people/look.js` | one program for skin, hair, cloth and the outline: three colours a part (`WORDS`), shade in two steps, a line that stands a little behind its surface; hair under a hat (`ffHat`, `underHat`); `readParts` |
| `js/people/face.js` | the drawn faces: 6 shapes of eyes x 7 moods, brows, mouths |
| `js/people/poses.js`, `js/people/desk.js` | poses in numbers; what somebody does at a desk (write, turn the page, think, sip, type) |
| `js/people/hands.js` | both hands, made of numbers: one mesh in five shapes (`SHAPES`: flat, loose, pen, fist, peace); the graphics chip goes from one to the other |
| `js/people/straps.js` | lays bags, capes and wings on whatever top is worn (also over the straps and the bib of the overall), and long hair over them |
| `js/people/touch.js` | the soft shade on the table, on the page and on the seat, under hands, arms and things: one draw call for all near desks, no shadow map; every place asks how far away the next thing is. On the seat it has the form of whoever sits there: the round hem of a skirt, or two soft legs of trousers |
| `js/people/plain.js` | very simple people of the same measures when `assets/folk.glb` does not arrive |
| `assets/folk.glb` | what every scene needs: head, socks, the simple shape of every thing (`far_<name>`) with its words (colours, hem …), the shades of the fringes, pencil and book |
| `assets/folk/<name>.glb` | the near shape and the picture of one thing that can be worn. It is fetched when somebody near wears it (`P.want`, `nearWant` in js/app/files3d.js); until it is there they are drawn as from afar |
| `tools/models/folk/` | the finished plain forms that no script makes: head, the first two hairs, pleated skirt, socks, loafers, ribbon, headphones at the neck (and the first hands: the ones seen from near are now made by js/people/hands.js). Their first shapes came from an image-to-3D service (CLAUDE.md, Third-party assets); skeleton, weights, simple shapes and pictures are ours |
| `tools/blender/folk/` | one script a part or family for all others; `sh tools/blender/folk/build.sh` makes everything and packs it |
| `tools/pack-folk.mjs <folder>` | packs the parts into these files; then `node tools/fmt.mjs` |

## How a person is drawn

- **A hand at a place**: `toR/L` [x, y, z, 0, [way of the elbow], [way of the fingers, way of the palm]]. `curlR/L` how far the fingers are closed, `hip` turns the pelvis alone, `goR/L` how much of `toR/L` counts while one pose goes over into another.
- **`book`**: a book held to the chest with both arms (the thing `hold_note`); it stays there while somebody walks. `hold`: something in the right hand.
- **Skirts on a chair** (`SKIRT` in js/people/look.js): one cloth over the whole lap, from the hem of the jacket to the seat, a little wider than the hips, flat on the cushion and down before its front edge, closed from below. It follows the skirt bones, so every skirt does it by itself, near, far, as a line and in the shadow. Over a skirt the hands lie higher than over trousers, over a long coat a little higher still: `makeAvatar` takes `seat_skirt`, `floor_skirt`, `seat_coat` and `floor_coat` by itself (`pose()` in js/chibi.js asks `wears`).
- **A top on a chair** goes one of three ways, by what its maker says:
  - `lap: 1` (every top with a knitted band: hoodies, pullovers, cardigan, open jackets): the whole band rides up over the thighs and goes down again at the sides, the body above gives way over 24 cm (`ffBand` in js/people/look.js). Over a skirt it lies 1.6 cm higher. Straps, bags and the cape on such a top are lifted with it.
  - `hem.low` (duffle coat, raincoat, smock): it hangs on the bones of a skirt and lies over the lap like one.
  - neither (blazer, gakuran, sailor blouse, T-shirt, pyjamas, space suit): over trousers the shirt in the middle lies on the lap in one piece and an open jacket ends where it meets the thighs (`ffOnLap`); over a skirt the front turns up (`CLOTH.coat` in js/people/bones.js is [over a skirt, over trousers]).
- **`makeAvatar(P, av, {rest})`**: the pose of somebody who waits, instead of the one `restOf` gives them by their id. **`tick(dt, {to})`**: the head stays turned to whoever looks at the picture (creator, closet).
- **`"ears": 0`** in `index/<hair>.json`: hair that covers the ears; they take its colour, so that no piece of skin shows between two locks.
- A sleeve that shares its corners between two bones over a long way folds like an accordion inside the elbow, and every fold draws its own line: there the change from one bone to the other is short (about 22 mm to both sides of the joint).
- **The outline** (`wayOf`, `LINE`): when a part is read, all corners at one place get one way for the line (else it gapes at a hard edge), and how wide it may be there: a lock that ends in a point ends with a fine line. Hair, headphones, ribbons and glasses (`CLOSE`) lie on something else: their line stands only just behind them. Whoever has a line sees the inside of their hair in it already (`uLined`); drawn by the hair as well, it stood as a row of dark dots along every lock.
- **The light on the hair** (`ffBand`): one joined band round the upper third of the head, soft above, with a tooth of its own length for each of 19 strands below. It stands a little higher when somebody looks at the head from above, ends towards the outline, and is half as strong behind. Which tooth is long comes from the number of the head (`headNo` in js/chibi.js: hair, colours, eyes). Single drops looked like dents in a helmet (taken out on 28 December 2026).
- **Cloth never has the colour of skin** (`tones.cover`): jackets, sleeves, skirts, trousers and socks that come too near to the skin beside them or to its shade go the shortest way to a clear khaki, pink, orange, yellow, brown or white (`COVERS`), and a hood goes with its top; shirts and ribbons stay as they are. `node tools/clothcheck.mjs` counts all pairs of cloth and skin and runs with every quick check.
- **What goes under what** (`piecesOf` in js/chibi.js):
  - Trousers and skirt go under every top. Of a skirt under a long coat only what looks out below is drawn (`hem.low`), and nothing when that would be less than about six centimetres.
  - The overall goes **over** a short top, of which nothing is drawn below its waist (`bib`); under a coat one sees only its legs. Straps of a bag, a rucksack or a cape lie over the straps and the bib of the overall.
  - Legs and trousers go into the rain boots (`into`). Long trousers hang over laced boots (`into` with `over`), bare legs and shorts go into them.
  - Long hair lies over a bag or a cape, wings come out of it (`free`).
  - Under a worn hood the hood that a top has on its back is pressed flat. The cat hood and the rain hood have a round collar (`wraps`): bow and tie are not drawn below it. Under the space helmet headphones at the neck are not drawn.
- **No shoes on straw mats**: in the Japanese room (`wa`) everybody wears `shoe_socks` (`unshod` in js/app/scene3d.js), heel and toes in the second colour of the sock. What was chosen is not changed; in the town and in every other room the shoes are back.
- **The neck** (`NECK` in js/people/bones.js) holds the head 2 cm higher than the files do. What hangs over a head (my name in the town: `js/app/town.js`) counts from there.
- **A pose changes the files too**: `tools/pack-folk.mjs` lays the edges at elbow and knee so that few triangles turn inside out in the poses people have most (`BENDS`: writing, breaks, `book`, `pockets`, `straps`, `seat`). After a change of one of them pack the jackets again.
- **The skull** (`FACEON`) has the colour of the hair wherever hair lies on it (above 1.43 m, behind the temples, the ears under long hair): no crumb of skin shines through between two locks. Not the forehead: the locks of a fringe stand up to 38 mm before it, seen from the side the parting then gets a dark tip (tried on 28 December 2026 and taken out). Brows and eyes show through the fringe by half at the most.
- **Every plate looks outside.** A plate that is turned inside out as a whole (its corners agree with it, so no other check sees it) is drawn by the pass of the line and stands there as a dark disc. `tools/pack-folk.mjs` says `!!` with the name of the part.
- **White cloth** keeps its folds in the light and has a light blue-grey shade, warmer near the neck and the wrists (`white` in `SHINE`); all other colours are shaded as before.
- **Tables** all have one height, 0.78 m (`TABLES` in js/app/scene3d.js: height and edges for every kind of seat); what lies on them stands there and never over an edge.
- **Programs for the graphics chip**: every kind of part is one, and its outline another (somebody in trousers 8, in a skirt 12). A phone makes them anew for every stage, so what only one kind of part needs stands behind a word: `FF_SKIRT` for parts that hang on the skirt bones (`hangs`), nothing of the face in an outline. A number is better than a word where both do (`uHem`). The small stages of the creator and the closet wait for them without stopping the page (`previewReady` in js/app/closet.js) and make no shape for shadows (`shades: false`).
- **Nobody near me has my head** (`made.like`, `crowdOne`, `likeHair` in js/avatar.js; in the rooms, in the town and on the cards): somebody made up who would have my hair in my colour gets another natural colour and stays who they are otherwise; only when no colour is far enough from mine does somebody else sit there. Students who are really there are never changed.
- **In the town** the camera walks 17 m behind me and looks down by 17° (`WALK`), close by 6.8 m and 9° (`HOLD`, js/app/scene3d.js). What stands between us: behind a house the camera goes round me and a little up until my side or my face is seen, at most 45° down and never through a wall (`js/sight.js`; who holds a key goes on in the same direction); while it is on its way, or a train stands before me, a navy outline of my figure shows through (`ghostMat`, `through()` of the figure); trees and the arch of the gate melt where they cover me (`uMe`, `uWay` in js/world.js); small things of the square, a signpost, a lamp, the letter box, go as a whole and come back as a whole (`SMALL` with their sizes and `stepAside` in js/app/town.js, `OFF` places at a time). Half a signpost looks broken. This holds in the light quality too. When I stand still my figure looks round to the lens every 8 to 13 s. The lights on a tree in December go with it (`uClear` in js/nature.js). Whoever walks by goes round my figure, .95 m beside it, from 5 m on (`townLife`).
- **Limits**: `docs/character/model-sheet.json` (`node tools/peoplecheck.mjs`): dressed and near about 14,000 triangles, far 1,700.

## Rules

- **Ids never change.** Saved looks hold ids and colours. A new thing gets a new id in `CATALOG`; `wear` says with which parts and colours it is drawn. A thing whose part is missing is replaced (`pick`), never an error.
- **A colour somebody chose stays.** Colours that only came with a thing are in `CAME_WITH` and may be changed there.
- **Eyes**: 0 まるい (whoever has never chosen, girls and boys alike: a clean lid with a short thick outer corner, no single lash), 1 たれ目, 2 すっきり (narrow, straight, calm), 3 ぱっちり (long lashes), 4 ねこ目, 5 ねむたげ (never on somebody made up). Single lashes only in 1, 3 and 4; a look that wants them says so itself (`uni_blazer` and `CROWD[0]` ask for 3). 0 to 3 are older; their numbers stay.
- **No question for a sex.** The first choice (`STARTS`) shows calm and cute looks side by side.
- **At the desk**: seat .505, table .78, soles at .185 (`FOOT`) on a bar between the front legs of the chair (`foot` in js/chairs.js), both hands on the table, eyes on the page, a calm face (`focus`, never angry).
- **Other people** wear one of twelve looks (`CROWD`, `crowdLook`) by who they are, with other skin, hair colour and the colour they chose for their top. A school uniform is only drawn in its own colours: whoever chose a red top gets another look, not a red uniform (`inColour`). More looks mean more draw calls for the far ones.

## Many people

`Crowd`: `begin()`, `add(look, matrix, pose, {mood, near, seen, hold})` for each person, `end()`. Nobody is kept from one picture to the next.

- **Near** (a metre has more than about 82 pixels, `TINY` in js/app/scene3d.js): every kind of part is one draw call for all who wear it, and one more for its outline where somebody is large (`LINED`, 130 pixels a metre).
- **Far**: a whole dressed person is one shape of about 1,500 triangles (`far_<part>` side by side, `farShape`), one draw call for every outfit. Shadows always come from these shapes.
- The bones of everybody travel in one small picture of numbers (`uBones`, one line a person, new in every picture), their colours in a second one (`uWords`, only when somebody else comes).

## What stands in a part

Near: places, normals, the place in its own picture, four bones with weights a corner. The picture is four grey ones side by side: the shade, then how much of each of three colours (`ffPic` in js/people/look.js). Far: the same bones, and the three amounts with the shade at every corner, no picture.

Behind the 22 bones follow four places that every person has of their own (`HAND`, `CLIP`, `ARCH`, `TAIL` in js/people/look.js): the thing in the right hand · pins and earrings on the hair · the band of headphones or a crown, as wide and as high as the hair under it · bound hair with its tie, a little lower under a hat.

Words that come with a part (`index/<name>.json` of its maker, `extras` in the file, `userData` in the app):

| word | what it means |
|---|---|
| `col`, `rest` | the words of its three colours (`WORDS` in js/people/look.js, `own` `acc` `acc2` of a thing that is put on, or a fixed `#colour`), and of what is none of them |
| `hem` | lower edge of a top: height, half width, half depth, place in depth; trousers and skirt go under it. `low` (coats): four centimetres above the real edge. Of a skirt under such a top only what looks out below is drawn, and nothing of it when that would be less than about six centimetres (`cut`, `gone` in `piecesOf`, js/chibi.js); arms hang further out beside a wide one (`OUT`) |
| `lap` | 1 = a top whose knitted band lies on the thighs of whoever sits (`ffBand`) |
| `stand` | 1 = a collar or hood that stays as it is under a worn hood |
| `wraps` | 1 = a hood with a round collar on the shoulders: bow and tie are left out below it |
| `bib` | trousers with a bib: the height of the waist; a short top ends there |
| `into`, `over` | boots: height of their edge, legs go in · long trousers hang over them, so many metres above the hem of these the shaft is no longer drawn |
| `clip` | hair: places and ways of the pins · pin: which of them are its own, without a hat and with one |
| `band`, `lobe` | hair: how wide and high a band goes over it; for her right and her left side how much further out, lower and nearer to the front an earring hangs (1 0 0 where the ear is free) |
| `tail` | hair: the middle of the tie and how far the bend rises above it |
| `ears` | hair: 0 = it covers the ears, they take its colour · pin: 1 = an earring |
| `hat` | hat: slope to the side, slope to the back, height, size: all hair above this edge is pressed into an egg round the head |
| `clear` | which colour is glass |
| `free`, `hang` | wings: hair does not cover them · cape: hangs as one piece below the shoulders |
| `pose`, `curl` | a thing in the hand: how somebody stands who holds it, how far the hand closes |
| `sure` | the maker says that all faces look outside |

## Poses (js/people/poses.js, numbers only)
Angles in radians, places in metres in the space of the person (1.56 m tall, +x is the RIGHT hand, it looks to -z), so R stands at +x and L at -x. Sideways values are the same for both sides, + = away from the body.

| word | what it means |
|---|---|
| `at` [x, y, z] | the whole body is moved by this |
| `hip` [x, y, z] | turn of the pelvis alone; the back takes it back, so that the upper body stays as `torso` says |
| `torso` [x, y, z] | turn of the upper body: x - leans forward, y + turns to its left, z + leans to its left |
| `head` [x, y, z] | turn of neck and head: x - nods, y + looks to its left, z + tilts to its left |
| `armR/L` [a, b, c, bend, twist] | a + forward, b turned, c away from the body, bend of the elbow, turn of the lower arm |
| `toR/L` [x, y, z, 0, [way of the elbow], [way of the fingers, way of the palm]] | instead of `armR/L`: the middle of the palm goes to this place. The ways are for the right hand, x + = away from the body; the last list may be missing |
| `goR/L` 0..1 | how much of `toR/L` counts when `armR/L` is given too (while one pose goes over into another) |
| `legR/L` [a, b, c, bend] | a + thigh forward, b - toes out, c apart, bend - = knee |
| `toeR/L` | tip of the foot up +, heel up - |
| `handR/L`, `curlR/L` | "hand" (half closed), "hand_open" (flat), "hand_grip" (fist round a strap, a cup, a pen), "hand_peace", null = in the pocket; how far the fingers are closed (0..1.5), else as the word says |
| `wristR/L`, `palmR/L` 1, `upR/L` 1 | turn of the hand (with `armR/L`), flat on the table, fingers up with the palm to the front |
| `sit` 1, `flat` | seat height and `SITTING` legs; soles stay level (1) or follow the leg (0) |
| `pen` 1 | the pencil is in the right hand (and only then drawn) |

- Standing: `stand easy pockets onepocket hip behind strap sling straps hold pencil book peace`. Feet are given as places on the floor (`stands`): both soles stay on it whatever hip and back do.
- Sitting: `seat` (hands on the thighs), `write` and `listen` (js/people/desk.js makes them from the clock: the tip of the pencil on the line, the other hand flat on the page), `floor` (on a cushion, on the knees). The top of the table is at .777 (`TOP`), the middle of the book at [-.01, -.565] (`BOOK`), seen from the hips. In a skirt `seat_skirt` and `floor_skirt`, in a long coat `seat_coat` and `floor_coat` are taken by themselves: the same with the hands higher (13 and 27 mm, 20 and 36 mm).
- On a bench in the town: `dangle(p, floor, t)` gives the legs of a sitting pose; one foot swings a little, then the other. `floor` = how high the ground lies for a person of size 1, so small and tall people have their feet on it and never in it. With less motion `t` stands still.
- `walk(ph, speed)`: ph runs 2π for two steps = .72 m, so `ph = way * 2π / .72`. The foot on the floor goes back exactly as fast as the person goes on · `wave(t, "L" | "R")`: seconds.
- `gait(metres a second)` gives for a person of 1.56 m how fast `ph` has to run and how much of a run it is (0 … 1, from 1.2 m/s on): the step grows with the pace, in a run both feet leave the floor and the elbows are bent, and no foot slides. `tick({moving})` of a figure takes the same metres a second. Pose word for pictures: `run0.9`.
- Somebody who stands and waits: `restOf(id, wears(look, parts))` gives the name of their pose (weight on one leg, hands in the pockets or behind the back, a hand on the hip or the strap; a book stays in the arm). **Pocket rule** (`wears` in js/chibi.js): hands go only into pockets that are drawn there (`pocket` names the tops: a new top with pockets at the side needs its name in that line), never under an overall and never with a skirt; no hand on the hip of a wide coat, none behind the back where a bag or wings hang. The same id always stands the same way; `makeAvatar(..., {id})` uses it.
- `{base: "write", head: [0, .5, 0]}` changes one thing of a pose. From one pose to the other: `blend(a, b, 0…1)` in js/chibi.js (hands change half-way).
- What somebody carries stays in the arms while they walk or wave (`carry`).

## The numbers of an eye (`EYES` in js/people/face.js)
Millimetres from the middle of the eye, +x to the ear, +y up.

| word | what it means |
|---|---|
| `iris` [x, y, half width, half height] | the coloured part |
| `lid` | the edge of the upper lid from the inner corner to the outer one, [x, y, thickness of the lashes there] |
| `low` | the lower lid from the outer corner back |
| `wing` | where the lashes run out beyond the corner |
| `flick` [place along the lid 0..1, length, how far they lean outwards] | single lashes |
| `tick` [x, length] | lashes below |
| `fold`, `tail` | distance of the fold of the lid; how strong the outer corner is drawn downwards |
| `brow` [height, inner end, outer end, bow, tilt, thickness] | tilt: inner end higher (+) or lower (-) |
| `hatch`, `side` | small lines in the blush; the whole eye nearer to the nose (-) |

## Checks

`sh tools/char-gate.sh` (every part is there, triangles, weights, old looks, cloth against skin) · `node tools/charlab.mjs` (pictures without the app; `view=grid` puts one person into each cell, `who=wear:hair_long.3-top_blazer.3b4678` dresses them, `chair=grand|class|cafe|wa` puts the real chair of that room under everybody who sits, `who=eyes:campus` shows all shapes of eyes) · `node tools/chairtest.mjs` (soles and hands at a desk in the app) · `node tools/folktest.mjs` (the town) · `node tools/weartest.mjs` (creator and closet) · `node tools/skinshots.mjs` (new pictures for the closet and the first choice after a change of parts or colours).
