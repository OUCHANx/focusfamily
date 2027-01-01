# 3D budget: how heavy the app may be

A student on a phone, on a train, on a data-capped plan pays for every kilobyte and every triangle. This file holds the limits; `tools/budget.mjs` checks them and fails when a number is over its limit **or a file in `assets/` or `places/` has no line here**. So a new model, picture or effect always spends from a known allowance.

```
cd tools
node budget.mjs files     # sizes only (program, 3D files, pictures), one second; also the check "weight" of tools/ci.mjs
node budget.mjs visit     # what a first visit loads (browser)
node budget.mjs scenes    # triangles and draw calls per scene (browser, about 4 minutes)
node perf.mjs cost        # average frame of a scene left alone
node budget.mjs           # all of budget.mjs, before every pull request that touches 3D, pictures or the loaders
```

Going over a limit: first make something lighter. If the weight is worth it, change the line here in the same pull request and say why. Limits go down when a scene gets lighter; they are not a target to fill up.

## What travels (kB over the wire)

Text counts gzipped, .glb, pictures and letters as they are: GitHub Pages does not compress them. Everything comes from our own address. Phone, empty browser, until the town stands on the screen, with the copy that lets the app open without a connection next time (0.27 MB more: small room pictures, signs, a few scripts; `worker.js`); then until the room files that are fetched ahead have arrived. Nothing is sent twice: the worker takes what the page has loaded from the browser's own cache, and `budget.mjs` fails when the same file leaves the server a second time.

| What | Limit (kB) | Measured 2026-12-31 | Before |
|---|---|---|---|
| `first visit: town` | 3400 | 1,798 | 3,293 |
| `first visit: first room` | 3650 | 2,258 | 12,548 |

The first visit opens in the library since 24 December 2026, so this line counts the page with that room. The files of the town come when the student first goes there: 0.85 MB more (houses 520 kB, plaza 260, library 63, plan 5), together 3.1 MB with the offline copy.

Hard ceiling for the first town view: 5 MB. Of the 1.8 MB: the page 0.03 MB, 3D files 0.56 MB, letters 0.19 MB, three.js 0.22 MB, program, small pictures and icons 0.81 MB.

## The program (kB, gzipped)

What a phone has to read before it can show anything, and what each place costs on top. About a tenth of room over what stands there today: a new subject fits in, a block of code in the wrong place does not. `node tools/budget.mjs files` fails above it.

| Part | Limit (kB) | Measured 2026-12-25 | Why this limit |
|---|---|---|---|
| `index.html` | 29 | 26 kB; 31 December 28 | markup, first picture, list of the parts. It was 530 kB while the whole program stood in it: a block of code that comes back here is seen at once. Never more than 200 kB, whatever the reason |
| `program at the start` | 450 | 410 kB, 69 files; 31 December 442, 72 files | the parts of the list in index.html and what they take from js/: read and run before the first tap works. What only one sheet or one place needs is loaded there with `import()`, like js/week.js or js/share.js |
| `js/app/app.css` | 67 | 60 kB; 31 December 65 | nothing is shown before it is there. `node tools/cssdead.mjs` finds rules nobody needs any more |
| `js/app/words.js` | 13 | 12 kB | the words every screen needs; a newer part brings its own along |
| `js/app/scene3d.js` | 82 | 75 kB; 31 December 81 | comes with the first picture, in every place |
| `js/app/roomkit.js` | 18 | 16 kB | comes with every room: only what several rooms share |
| `largest place` | 21 | 19 kB, myhome.js | one place is loaded at a time, so the heaviest one counts. The older village counts too |
| `all of js/` | 830 | 820 kB, 111 files (31 December) | what the offline copy may grow to; no student loads all of it at once. The people four heads tall brought 50 kB (cloth on the lap, straps on any top, drawn faces, hands, poses, photographs in the creator). Looked through for code nobody uses: nothing worth a kilobyte. Whatever comes next needs room first |

## Files (kB)

No single .glb over 1.5 MB. A line with `*` is the sum of the files it matches.

| File | Limit (kB) | When it is loaded |
|---|---|---|
| `assets/folk.glb` | 250 | always, first: head, hands, legs, and everybody as seen from afar (`tools/pack-folk.mjs`) |
| `assets/folk/*.glb` | 3300 | one by one: the near shape and the picture of one thing that can be worn, 70 at the most. My own clothes come with the first file, the ones of other people when they are near. Nobody loads all of them |
| `assets/plaza.glb` | 300 | town: square, trees, rails, train, the country outside |
| `assets/houses.glb` | 560 | town: ten houses, one node per place |
| `assets/home.glb` | 300 | My Home, greenhouse, roof terrace: the house of the student, everything the shop sells for the garden, fence, trees and the small houses of the town in the distance, one node per thing |
| `assets/plaza.json` | 28 | town (gzipped 8). It was 15 until the little plants came in: 288 tufts of flowers, bushes and grass stand in the list of the trees, their shapes are drawn many times |
| `assets/bld/library.glb` | 70 | town |
| `assets/props.glb` | 30 | rooms, My Home (fetched ahead 4 s after the town stands). It was 20 until the furniture kit came in: round table edges, legs, a pedestal, a counter, frames and cushions of all rooms are in this one file |
| `assets/kaykit.glb` | 190 | rooms, My Home (same) |
| `assets/kit.glb` | 30 | rooms, My Home (same) |
| `assets/town.glb` | 40 | only when a town file fails (the older village) |
| `all 3D files` | 2500 | without `assets/folk/` |
| `assets/ui/*.webp` | 75 | with the panels: the home by day and in the evening (その他), the two looks (設定). It was 130 while glossy pictures stood in the sheets |
| `assets/ui/fx/*.webp` | 75 | with a reward |
| `assets/items/*.png` | 500 | in the shop, one by one as they scroll into view (32 things since the three large ones of December 2026) |
| `assets/skins/*.webp` | 300 | in the closet, one by one; eight of them (90) in the creator; `me_1` to `me_8` (10 each): the portrait in その他 and 設定 where 3D cannot be drawn |
| `assets/wear/*.webp` | 400 | in the closet, one strip of pictures when its category is opened; `face.webp` (68) in the creator |
| `places/s/*.webp` | 205 | lists of rooms, only the cards in view (about 17 kB each) |
| `places/*.webp` | 560 | the big room card, one at a time, about 48 kB (without a connection the small one takes its place). Photographs of the real rooms since 24 December 2026 (`node tools/ui/room_cards.mjs`): they have more small things in them than the drawn cards, so the limits went up by 90 and 45 kB |
| `assets/fonts/ff-maru-*.woff2` | 5800 | letters: three files at once (173 kB), the first screens and the town need no other, then only the pieces a page needs |
| `assets/fonts/ff-maru.css` | 67 | which piece holds which letters |
| `assets/fonts/title-*.woff2` | 150 | letters of the titles and names (tools/titlefont.py) in three files: names of the places (15 kB, with the first picture), kana and marks, the other kanji (with the first title that has one) |
| `assets/fonts/OFL.txt` | 5 | never in the app (licence) |
| `assets/fonts/letters.css` | 14 | after the first picture: where the letters of places, moments and clocks are (not the letters themselves) |
| `assets/fonts/sign/*.woff2` | 355 | letters of the twelve places (1–4 kB each) and of four moments (story, notes, rewards, blackboard), only while such words are on the screen |
| `assets/fonts/clock/*.woff2` | 45 | 20 faces of the clock (1–4 kB each) and four colons: the chosen one, all of them only in the sheet 文字のきせかえ |
| `assets/fonts/look/*.woff2` | 14000 | letters for the whole app: only the look a student has chosen, only the pieces a page needs (first screens 95–215 kB, small pixels 39 kB) |
| `assets/fonts/look/*.css` | 470 | which piece holds which letters, only the chosen one |
| `assets/fonts/README.md` | 10 | never in the app (makers, licences) |
| `assets/fonts/OFL-letters.txt` | 16 | never in the app (licence) |
| `assets/icon-*.png` | 35 | app icon |
| `assets/og.jpg` | 145 | link previews, never in the app |
| `assets/pages/*.webp` | 180 | pictures of the page about/, never in the app; a device loads only one of the two towns (day, evening) |

## One frame (triangles, draw calls)

Counted at the WebGL calls, normal quality, 1280x800, with the sample people. `<room>` is the view from above, `<room>-seat` the seated view. The first pair is an ordinary frame. The second pair is the frame that also draws the shadows, and with them everybody outside the picture: only when somebody sits down, stands up or walks (in the town at most 4 times a second), never for breathing or the train. The simple rooms have no shadows; there the second pair is only the frame after a change. "Pictures" is the memory of all pictures on surfaces, drawn in code or from the 3D files (4 bytes a point and a third more for the smaller copies; a picture that is drawn again counts once).

Until 2026-12-23 `scenes.mjs` photographed every room with the seats of the library (they are laid out when the page starts). "Before" still has those numbers; the limits and "Measured" are with each room's own seats. The views from above show the whole room since then: a few more draw calls (all walls, all seats, the ground, coarser shapes for people further away), fewer triangles.

Changed on 2026-12-24 with the new look of the rooms: more leaves, cushions, pictures and small things, and every room now has a main light with shadows (before, only the library and the classroom had one), so the frame that also draws the shadows is about twice the ordinary one in all rooms, as it always was in the library. That frame comes only when somebody sits down, stands up or walks; an ordinary frame stays under 165,000 triangles and 115 draw calls (library: 280,000).

Changed on 2026-12-24 with the new people: a room has fewer triangles than before (far people are one shape each), and the seated views have 10 to 20 more draw calls, because each of the three or four people close by is made of about 15 parts in their own colours. With 100 students the library costs 458,000 triangles and 97 draw calls from above, 555,000 and 147 from my chair (`node tools/perf.mjs full`, limits 900,000 and 200). All 100 with every detail, which no view asks for, would be 1.29 million and 60.

Raised on 2026-12-24 (triangles of `home`, `class-seat`, `train-seat`, `light`, `obs`, `wa`, `bloom-seat`, `night-seat`): desks, tables and counters have round edges and turned legs (furniture kit), everybody has arms in two parts with an elbow, a pencil and a cup, and the classroom got a back wall and a ceiling. My Home got a hill with trees and hills around it instead of a flat plate. None of them is the heaviest: the classroom from above and the library stay in front.

Raised on 2026-12-24 (`home`): the line of 81,000 was measured before the things of the garden got the shapes of the new town. With them the sample garden (26 things, houses among them) already cost 160,913 triangles and 117 draw calls, every frame counted with its shadows. The flowers along the fence and the path (two shapes drawn many times, no shadow, half of them in the light quality) and the terrace with its cloth roof add 10,700 triangles and three draw calls. It stays far below the town.

Raised on 2026-12-23: `night` and `night-seat`, because the late-night hall got its window wall with the town, pin boards, a kettle corner and round partitions (it now costs as much as the café); `wa-seat`, because its walls are real shoji and shelves instead of flat pictures (the four lanterns are gone); the seats of `obs` and `light` by two draw calls for the 灯り精 on my desk (body, eyes, shine, light on the desk: up to 4 calls, 1,600 to 2,800 triangles).

Changed on 2026-12-24 with the chairs of `js/chairs.js`: every chair of a room is one mesh of 730 to 930 triangles, drawn once for all seats (before: seat, back, legs and foot bar, four draw calls), so the seated views have one or two draw calls less although a pencil case came to the desks. The limits of `roof` and `green` go up because the new town and its trees stand around them (measured without the new chairs: 296,036 and 213,918 triangles, so the chairs are not the reason), those of the seated views because everybody close by wears more parts and the desks carry more things.

Raised on 2026-12-24, last step (`grand-seat`, `wa-seat`, `green-seat`, `night-seat`, `obs-seat`, draw calls of `town`): in every room the camera now stands opposite the chair, so that students see their own face over the book. Behind the face lies the whole room with its chairs, plants and people, no longer the wall or the window in front of the desk. In the town the lit lamps, windows and garlands of the evening are five draw calls more than by day. The heaviest seat, the library, stays below the library from above.

Raised on 2026-12-31 with the people four heads tall (all scenes measured anew, "Measured" is this state; the town at 19 o'clock with three 見本 people, My Home with 26 things):

- `grand-seat` (triangles 268,000 to 305,000, moved 535,000 to 545,000, calls 106 to 114, pictures 48,500 to 55,500), `light-seat` (82,000 to 102,000, 76 to 80 calls) and `obs-seat` (78 to 89 calls): somebody close by has about 14,000 triangles, drawn a second time for the line round them, and every kind of thing they wear is a draw call, one more for its line, and a picture of its own (1.4 MB). Only the few people near the chair are drawn like this, everybody else is one simple shape.
- `green` (230,000 to 240,000) and `roof` (316,000 to 328,000): seen from above everybody is the simple shape, but it has 1,500 to 1,700 triangles now, with hair and clothes of its own. The town and its trees are the heavy part there, as before.
- `town` (pictures 46,500 to 48,000): the few people nearest to the camera wear near clothes with their pictures.

Raised on 2027-01-01: `light-seat` (102,000 to 116,000, 80 to 86 calls). The picture looks in over the rail and shows my face, so the great lens, the chairs and the plants of the whole round room stand behind me; before, it looked along the sill. It is still one of the lightest seated views.

The seated views depend on who sits beside me: `class-seat`, `train-seat`, `cafe-seat`, `wa-seat` and `bloom-seat` were measured without anybody close by, so their limits stay where they were with neighbours and are not lowered.

| Scene | Triangles | Draw calls | Triangles, moved | Draw calls, moved | Pictures (kB) | Measured 2026-12-31 | Before |
|---|---|---|---|---|---|---|---|
| `town` | 265,000 | 86 | 460,000 | 110 | 48,000 | 237,203 / 82, 410,258 / 105, 46,612 kB | 246,983 / 92, 485,909 / 155 |
| `home` | 175,000 | 122 | 175,000 | 122 | 58,500 | 171,140 / 120, 171,140 / 120, 16,841 kB | 12,765 / 80, 25,495 / 139 |
| `grand` | 295,000 | 102 | 544,000 | 153 | 48,500 | 276,191 / 90, 485,503 / 117, 45,964 kB | 1,390,163 / 524, 2,755,457 / 828 |
| `grand-seat` | 305,000 | 114 | 545,000 | 145 | 55,500 | 296,738 / 110, 533,325 / 140, 53,846 kB | 1,333,568 / 153, 2,677,329 / 450 |
| `class` | 164,000 | 105 | 305,000 | 161 | 50,000 | 140,597 / 88, 232,526 / 115, 41,769 kB | 1,195,023 / 336, 2,380,939 / 536 |
| `class-seat` | 181,000 | 119 | 305,000 | 161 | 50,000 | 112,964 / 75, 186,283 / 100, 36,177 kB | 1,165,747 / 84, 2,345,005 / 277 |
| `train` | 112,000 | 89 | 207,000 | 141 | 52,000 | 88,720 / 68, 136,393 / 88, 41,769 kB | 1,169,675 / 136, 1,169,675 / 136 |
| `train-seat` | 127,000 | 101 | 234,000 | 138 | 52,000 | 91,040 / 72, 126,421 / 88, 36,177 kB | 1,157,091 / 72, 1,157,091 / 72 |
| `cafe` | 116,000 | 104 | 203,000 | 161 | 58,000 | 98,895 / 79, 142,215 / 100, 42,817 kB | 1,175,147 / 153, 1,175,147 / 153 |
| `cafe-seat` | 95,000 | 96 | 191,000 | 129 | 58,000 | 73,659 / 69, 105,423 / 87, 37,224 kB | 1,158,455 / 69, 1,158,455 / 69 |
| `light` | 107,000 | 75 | 211,000 | 120 | 49,000 | 73,448 / 61, 118,308 / 81, 34,823 kB | 1,161,780 / 85, 1,161,780 / 85 |
| `light-seat` | 116,000 | 86 | 173,000 | 106 | 49,000 | 108,559 / 80, 154,476 / 99, 44,487 kB | 1,150,266 / 54, 1,150,266 / 54 |
| `obs` | 114,000 | 85 | 216,000 | 141 | 49,000 | 84,168 / 65, 135,045 / 87, 39,918 kB | 1,171,916 / 101, 1,171,916 / 101 |
| `obs-seat` | 115,000 | 89 | 216,000 | 120 | 49,000 | 104,038 / 86, 139,519 / 106, 39,994 kB | 1,162,974 / 63, 1,162,974 / 63 |
| `green` | 240,000 | 117 | 324,000 | 185 | 53,500 | 234,081 / 107, 311,349 / 145, 40,721 kB | 1,182,329 / 294, 1,182,329 / 294 |
| `green-seat` | 265,000 | 135 | 350,000 | 187 | 53,500 | 251,794 / 116, 317,308 / 150, 45,181 kB | 1,158,416 / 106, 1,158,416 / 106 |
| `wa` | 127,000 | 87 | 238,000 | 135 | 53,000 | 85,544 / 69, 131,432 / 86, 45,962 kB | 1,167,174 / 100, 1,167,174 / 100 |
| `wa-seat` | 118,000 | 98 | 178,000 | 133 | 53,000 | 73,932 / 64, 112,968 / 80, 40,370 kB | 1,157,636 / 57, 1,157,636 / 57 |
| `roof` | 328,000 | 117 | 392,000 | 178 | 48,000 | 319,573 / 100, 380,438 / 124, 34,778 kB | 1,185,481 / 178, 1,185,481 / 178 |
| `roof-seat` | 308,000 | 112 | 399,000 | 153 | 48,000 | 292,785 / 105, 353,724 / 126, 44,442 kB | 1,161,010 / 89, 1,161,010 / 89 |
| `bloom` | 148,000 | 107 | 257,000 | 167 | 55,500 | 116,350 / 83, 173,919 / 111, 45,700 kB | 1,175,793 / 249, 1,175,793 / 249 |
| `bloom-seat` | 133,000 | 107 | 253,000 | 150 | 55,500 | 85,330 / 75, 128,070 / 100, 40,108 kB | 1,159,647 / 77, 1,159,647 / 77 |
| `night` | 171,000 | 113 | 310,000 | 173 | 50,000 | 142,332 / 89, 228,112 / 114, 41,595 kB | 1,181,893 / 111, 1,181,893 / 111 |
| `night-seat` | 151,000 | 107 | 280,000 | 149 | 50,000 | 149,523 / 95, 234,898 / 118, 40,463 kB | 1,170,441 / 57, 1,170,441 / 57 |
The rule behind the lines: averaged over the frames of a scene left alone, any room stays under 500,000 triangles and 150 draw calls, the town under 300,000 and 150 (`node perf.mjs cost`). What keeps it there:

- Only people who are there and in the picture are in the instance buffers (`count`; `userData.seat[k]` says whose seat instance `k` is). An empty seat costs a chair, nothing else.
- People from about eight metres on are drawn as one shape each, of about 1,500 triangles and one draw call for every outfit (`far_*` parts, `Crowd` in js/chibi.js, docs/character/people.md). Shadows always come from these shapes.
- Scenery that never moves is drawn together, one shape per material (`mergeStill()`). A building is marked `userData.unit`, so that it is skipped as a whole when out of view; anything that moves by itself must sit below a group with `userData.moves`.
- The shadow map is drawn again only after `shade = true`: set it when something that throws a shadow has moved. 1024 points wide on screens under 900 px, 2048 above.

### Rooms: patterns are computed
Boards, parquet, tiles, bricks, panels, straw mats, stars, dots and the cells of a crown of leaves come from `js/paint.js`: a few lines of shader per kind, in metres of the surface, two or three shades of one colour, joints without a hard edge that fade out where they would be finer than a point of the screen. They cost no picture and no memory of the graphics chip; the same kind is one shader however many colours use it. Everything in a room is `MeshLambertMaterial` (people too). In かるい the rooms wear the same patterns and colours, only without shadows and glow. The new rooms have more leaves, cushions and small things: up to 45,000 triangles and 15 draw calls more than before, with fewer kinds of material to switch between.

## Pixels and smooth edges

| Look, 画質 | Pixels per point | Smooth edges | Drawn into |
|---|---|---|---|
| くっきり (default), きれい | device, at most 1.5; at most 2 while a session runs (4 to 10 pictures a second then, and the student looks at the own figure for 25 minutes); never more than 4.2 million in all | 4 samples; 2 above 2.5 million pixels or after step 3 of the watchdog | one buffer with 16-bit colour and depth, then glow and colours |
| くっきり, かるい | 1 | by the canvas itself | the canvas, no effects |
| レトロ | exactly 1/2 of the device's (1/3 from 2.5 pixels a point) | none, the steps are the look (かるい: by the canvas) | as above |

What smoothing costs on a graphics chip, counted, not timed (here the processor paints, and its times say nothing about phones):

- Draw calls and triangles: none more (`budget.mjs scenes` before and after).
- Fill: every pixel's colour is still computed once; only pixels on an edge are stored in several versions. After the scene and after the glow the versions are put together: two extra copies of the picture.
- Memory: 48 bytes a pixel instead of 12 for this buffer. Phone 390x844: 585x1266 pixels, 36 MB instead of 9 (during a session 780x1688, 63 MB); PC 1280x800: 1920x1200, 111 MB with 4 samples; the largest picture (4.2 million, 2 samples) 101 MB. The first buffer has no depth any more and only exists in レトロ.
- The canvas never smooths a second time in きれい. A canvas cannot change that later, so a change of the quality between きれい and かるい makes a new one; a change of the look does not.

## Bright things and the pictures in the windows

- A shining material is at most 1.6 times its colour (`SHINE`, applied by `glowCol`); glow strength 0.3, radius 0.4. Lanterns and globes use `shadeM` (darker ends), so that they keep their shape. White desks and marble have a base colour below 85 %. Check: no part of a picture may be plain white except paper.
- The colours of the sky, the light, the ground and the windows come from the table `GRADE`, one row per time of day. `byHour(f)` runs `f` with the row of now and again when the next one begins; `tone(material, kind)` marks what is ground (`land`, `water`), stands on it (`things`) or shines (`lamp`, `win`). A new outdoor place calls `openAir` (light, haze, `skyDome`); a new window uses `skyPane(skyTex(…))`; a new light on the ground is one more line in the list for `pools` (all pools of a scene are one draw call, 2 triangles each).
- `skyDome` (town, My Home, roof terrace, greenhouse) is one ball drawn after everything else, so only points where sky is seen are computed; no picture memory. In the town its horizon follows the line of the hills (`skyFollow`), so that sun and moon stand above them from every height: whoever changes the opening view runs `node tools/hourtest.mjs`, which looks for the moon and for a sun brighter than its sky on five screens. A sun or moon that would be cut by the upper edge comes down by at most 3 degrees.
- Light on a floor (`floorLight`, used by `pools`) multiplies the colour of the floor in きれい, so that grass stays green; in かるい it is added.
- `skyTex` draws the sky in a window for the time of day (stars and the Milky Way at night, clouds by day): 512x256 points (0.7 MB); only where the window fills the view 1024x512 (cafe, night train: 2.8 MB each) or 1024x256 (lighthouse, all round: 1.4 MB). One picture serves all windows of a room, each shows another part (`skyPart`).
- The largest picture of the people is the sheet with the faces, 1792x1536 points (15 MB; one figure alone, in the creator: 11 MB). Every thing that somebody near wears adds 1.4 MB, small ones less.

## The camera

- **Town** (`town` in `buildScene`): long lens (32 degrees, upright screens 40), so that far houses stay big. One number leads the camera, `d`, the distance to the point it looks at; slope, height and the point itself follow from it in `follow`, before every picture. Three places: the opening view (computed from the boxes of the houses and the screen: the whole ring, on upright screens the near half with the fountain), `WALK` (17 m, looking down by 17 degrees; it was 23 m and 30 until December 2026) and `HOLD` (6.8 m and 9 degrees, close to my character; a tap on it or on its name). My character is 1.5 times as tall as in the rooms (`TALL`). When a house hides me, the camera goes round me, a little up and if need be nearer (`js/sight.js`, its place never nearer than 4 m; one spring moves it, while I walk to the best of some 150 places tried a second ahead, while I stand along the shortest free way): the roofs and walls stand there as cubes of 25 cm (1.2 MB, about 0.1 s while the town is built, a house at a time), so a picture costs a few reads and no raycast; an outline of my figure, one draw call, is drawn only while I am hidden; after a change of clothes the town stands as it stood (`Map3D.again`); trees and the arch of the gate melt where they cover me, small things of the square (signpost, lamps, letter box) go as a whole (`stepAside` in js/app/town.js, no draw call more).
- The first town of a visit comes down slowly for 5.5 s; a touch, a key or the wheel ends that; not with less motion. It is counted by pictures, so a slow first picture does not swallow it.
- **Rooms from above**: the table `ROOM` has the size of each room, `frameOn` finds the nearest camera that sees it between the buttons. Wide screens show the whole room, upright ones all seats (the library: its middle), and the train along its length. A new room needs a line in `ROOM` and a colour in `GROUND`. While I walk and a shelf or a partition hides me, the camera looks from higher up (`overTop`), and my name stands over me. What hangs on a wall belongs to the group of that wall, books too, so that it goes with it.
- **The ground around a room** (`landUnder`) is one draw call with 2 triangles and no picture: the colour of the room, a soft shadow at the foot of its walls, no edge. Under the night train it is a landscape that passes. It is only drawn from above, never from a seat.
- **Places under the open sky** (roof terrace, greenhouse) stand on `garden(way, …)`: lawn, sand paths and the shade at the foot of the house, painted by the chip (2 numbers per path, no picture). `many` draws all houses, roofs, windows or trees of a kind in one call; `trees`, `shades`, `scatter` place them. Nothing may float: a new outdoor place gets a ground, and its pictures are looked at by day too (`AT=12 node tools/scenes.mjs shoot <folder> roof roof-seat`).
- `node tools/viewtest.mjs` checks all of this on four screen sizes.

## When a frame is drawn

There is no loop. A new size of the stage empties the canvas, so `fit` draws the next picture in the same step. `request(reason)` asks for one frame; `Draw` and `beat()` decide what may move by itself. `window.__ffDraw` counts the frames by reason.

| Where | Frames |
|---|---|
| Page hidden, dark screen (the last picture stays under it), a dialog or a panel over the whole stage, another page of the app | none; what was asked for meanwhile is drawn once afterwards |
| Town, up to 20 s after the last touch, or while walking, moving the camera or during its slow first look | up to 30 a second |
| Town, later | 10 a second while the train is in the picture; none after 60 s |
| Room, while the camera moves (also once when a session starts or ends: 2.6 s to the shot that suits the clock) | up to 30 a second |
| Night train seen from above, up to 20 s after the last touch | up to 30 a second (the landscape passes); then the train slows down and stands. Not in かるい, not with less motion |
| Room, up to 10 s after a touch | 10 a second (the hands of the people who write) |
| Room, later | 4 a second; one every 5 s in かるい or with reduced motion |
| Another time of day begins (5, 9, 16, 18 o'clock) | one, with new light and shadows; the pictures in the windows are drawn again in the same memory |
| Somebody sits, stands, starts, ends; another minute; a seat is chosen; new size; graphics context given back | one at once (changes of other people at most once a second) |
| Previews in the creator and the closet | up to 30 a second, 1.5 pixels per point, given back when the dialog closes |

One renderer lives for the whole visit. A scene puts everything it must clear into `bin` or registers it with `life` (an abort signal); `destroy()` clears both, also when a build is stopped half-way. Building yields to the browser every 12 ms (`await slice()`), so put one into every new long loop.

Quality (settings, 画質): 自動 starts light with 4 GB of memory or less, with 4 cores or less on a small screen (not on iPhones and iPads, which hide their cores), or for a week after the first ten frames took more than 40 ms on average. While it runs it only steps down when frames stay slow for 3 s: shadows, glow, pixels and samples, breathing.

The light quality must be as bright as the normal one, because weak phones see it first: both take the same colours and lights from `GRADE`, only patterns, glow and lamps near by are left out. `node tools/perf.mjs bright <room>` compares both; a new room needs a number when it is more than 15 % off.

The graphics context can go away at any moment, also in the middle of building (a room is opened, then another app). A build that stops because of that starts again when the context is back, or on a new canvas after 4 s; compiling ahead is only a head start and may fail. `node tools/perf.mjs lost` takes the context away at nine different moments.

`node tools/perf.mjs` checks all of this and exits 1 when a rule is broken; run it before every pull request that touches the scene, the render loop or the presence messages.

## Soft shade: why things stand and do not float

- **Baked** (`shade()` in `tools/blender/common.py`): Cycles measures on the processor how open every corner of a shape is, and writes it into its vertex colours; the material multiplies its colour with it. It costs no picture, no draw call and about 70 kB in all. The town, the furniture, chairs and books have it; people keep their own weaker one, faces have none. `kaykit` and `library` have no script here, so `tools/blender/shade.py` adds it to the masters in `tools/models/`. The colours of KayKit's own picture are pulled towards `PAL` on the way (`tint()` in `tools/blender/kaykit.py`), so its furniture belongs to the same world; after a change of `PAL` run `sh tools/build-assets.sh kaykit` and then `node tools/itemshots.mjs` (the pictures in the shop).
- The darkest corner keeps at least 55 % of its colour (`tools/pack-glb.mjs` stops below that). Shapes that are nearly evenly bright carry no shade.
- In the files of `shade: 1` (`tools/pack-glb.mjs`) only the red channel holds the shade, which packs three times smaller; `greyShade` in js/app/files3d.js makes it grey again. A new file of this kind needs its name in `SHADE_FILES`. `props.glb` has real colours instead: alpha 1 keeps the own colour (pages, bands), alpha 0 takes the colour of the desk, .25 and .5 are the two upper covers of a pile, which get one of four colours each by their place (`bookMat`).
- **On the ground** (`standOn` in js/app/scene3d.js): one draw call paints a soft dark rim around the foot of everything that stands on the floor of a room, 2 triangles each, also in かるい. It reads the places from the shapes themselves, so a new shelf or plant needs nothing. The shade of a wall goes away with the wall (`uShown`), and My Home gets a new one at every change (`my.stands`). In the town the places come from the layout of the houses, trees and lamps.
- **A free chair** is a pale ring on the floor (`freeRing`, one draw call), only while the student is choosing. Chairs have the colours of their room (`CHAIR`, a new room needs a line; a fourth colour for the ring where the floor is white). In the late-night hall and the library the desks hide the floor: there it lies around the back of the chair (`closed`). Whoever sits gets clothes that end on the seat (`SKIRT` and `LAP` in js/people/look.js) and a bar under the feet: every chair of a room has one at .327 (`foot` in js/chairs.js). Check: `node tools/chairtest.mjs`.

## The town shows who studies

- **Houses** (`tools/blender/town/houses/`, one script each): every house is one toy with one large sign of what it is (cup, flower, books, moon, star, planets), its own colour of roof, warm windows. The opening view looks at the ring from the south and from above, so the front houses show their back: no wall is empty. A house is one shape and one draw call; what moves (a sign, a wheel, a flag) is a node `<name>__<part>` with `spin` or `sway` in its extras.
- **The library** is a painted model in its first look; its shape is not changed. It wears the same light (`matt` in `plazaCity`).
- **A visit to a friend's home** (`js/app/guests.js`): the garden of My Home and two people, about 26,000 triangles each with their shadow. Measured by `node tools/visittest.mjs pics` on 25 December: a garden with 29 things 151,447 triangles / 96 calls as My Home, 203,459 / 154 at the most in a visit (the walk up the path, with shadows), 143,138 / 78 when both stand still. The two are drawn 30 times a second while somebody walks or waves, 12 times while they only breathe, 4 times after a minute; in かるい and with less motion they stand still and nothing is drawn.
- **People** (`js/folk.js`, `townLife`): as many as really study now, 24 at the most (12 in the light quality). While hardly anybody is there, up to three 見本 people in soft colours with their sign, by the same rule as in a room. A figure stands for a number, never for a person. One draw call for each outfit in the picture, and one each for the shade and the signs. They move by the clock of the train and obey its rules: nothing moves with less motion, 20 s after the last touch 10 frames a second, none after 60 s.
- **Numbers**: a board at every door shows the real number, 「あいています」 while nobody is there or the number is unknown, or how much study time a closed place still needs. The windows of a house are brighter the more people study inside (`litBy`), by day too. From far away the number stands beside the name of an open place; on phones a closed place shows only its lock where the name would be wider than the house.
- `node tools/folktest.mjs` checks all of this.

## The town: colours are numbers, patterns are computed

Everything new in the town is without a picture. A corner carries four numbers (`COLOR_0`): how open it is (soft shade), the number of its colour in the palette, a free number (how much wind takes it, how far a light is), the number of its pattern; `TEXCOORD_0` is the place in the pattern in metres. One material (`js/world.js`) reads them and paints tiles, planks, bricks, leaves, windows in the pixel, always as wide as a pixel needs, so nothing flickers from far away.

- **One source for colours**: the list in `js/world.js`; `tools/blender/town/common/town.py` reads it from there. A colour is changed in one place.
- **Only what is seen** (`sparse` in `plazaCity`): the far trees (108 round, 112 pines) and the little plants (284) are one shape each, drawn many times. Before every picture the list is thinned out: a tree only when it stands in the picture, a plant only where a metre is longer than 12 points of the screen (full size from 16). Seen from the opening view of a phone the flowers would be two points high and cost 30,000 triangles. What stands just outside keeps its shadow. A new small thing with more than 20 copies belongs into this list.
- **The boards at the doors** have a light of their own (`MeshBasicMaterial`, shade written into the corners): eight of eleven doors look away from the sun, and grey words on grey cannot be read.
- **Files**: `sh tools/build-assets.sh houses` runs the ten scripts of the houses and packs `houses.glb`; `sh tools/build-assets.sh plaza` makes the square, the trees, the rails, the train and the country outside (`plaza.glb`, `plaza.json`). `tools/pack-clay.mjs` stops when a colour number, a pattern number or a place in a pattern is not exact afterwards. The packed files are squeezed once more with gzip inside the .glb (chunk `GZIP`, opened by `openGLB`), because GitHub Pages does not compress them.
- **The country outside** (My Home, greenhouse, roof terrace): `sh tools/build-assets.sh home` packs `home.glb` (`tools/blender/town/houses/home.py`); its nodes have the names of `CATALOG` in js/app/shop.js and stay inside their cells. `country()` in js/app/scene3d.js puts everything together, `js/meadow.js` paints the meadow with its paths and builds the round hills; the roof terrace also uses `houses.glb` and the library. When the file does not come, the older shapes stand there.
- **The islands** under the other rooms, seen from above, are one flat sheet (`landUnder`): meadow, sand or garden, the side of the island and the sky below it are worked out in the pixel; its clouds and stars are one picture made on a canvas.
- **The ground** (`js/ground.js`) is one sheet: lawn, square, ring road and twelve paths are computed from `plaza.json`; one draw call. The pond, the rails with their bed and the beds of flowers are shapes in `plaza.glb`; the small plants stand in the list `trees` of `plaza.json` (`tuft_*`) and are drawn many times from one shape.
- **The sky** (`js/sky.js`) is one ball drawn last: gradient, small heaped clouds with a flat foot and one step of shade, stars, sun or moon. The clouds are painted once on a canvas, two numbers a point (how light, how much cloud), and get the colours of the hour in the shader: 4096x512 points in the town, 2048x256 in かるい and everywhere else.
- **The seasons** (`js/nature.js`): `dayOf(date)` says from the date in Japan what the leaves look like, what falls and how much, whether snow lies (about one day of ten in January and February, often two days in a row; then the leaves are evergreen and nothing pink is in the picture), whether the trees wear lights (1 to 25 December) or pine and bamboo stand at the doors (1 to 7 January). Everything that flies is instanced: petals, leaves, snow, butterflies, birds, fireflies, smoke, one draw call a kind. It stands still when nobody touches the screen and with less motion, and the switch 「町に季節を出す」 in the settings turns it into a plain day in May. To look at another day: `?ff-test&day=2027-01-03`.
- **かるい**: the same shapes and colours without cell noise, joints and tufts, without wind and shadows, with halos half as strong (the pools of light carry the night there).
- **At night** a lit window is part of the material (`uGlow` of the house), the halos around lamps and lit windows are one draw call (`halos`; they give way when the camera comes close), the pools on the ground another. The lamps of a house also light its own walls (`lit`), and by day a front that looks away from the sun gets a little light back from the bright square. The lighthouse turns two beams of light (`beams`, not in かるい and not with less motion).

## How a 3D file gets small

`tools/build-assets.sh` is the only way a file gets into `assets/`: Blender script → plain file in `tools/build/` → `tools/pack-glb.mjs` → `assets/`. Packing takes out shapes no code uses, stores positions with 13 bits (furniture), 14 bits (people, props, the town) or 16 bits (older village: thin layers lie on each other) and normals with 10 bits, drops picture coordinates where there is no picture, turns pictures into WebP and compresses with EXT_meshopt_compression. Names, places, materials and extras stay. It stops when a shape is lost, changes its size or loses visible triangles.

Ways to call it: `sh tools/build-assets.sh` (all), `sh tools/build-assets.sh plaza props` (some), `PICTURES=1` (also preview pictures in `tools/shots/build/`, Cycles, works without a screen), `PACK_ONLY=1` (no Blender, only pack again), `KAYKIT=<folder with clones of the KayKit repos>` (rebuild that master). `folk` builds all parts of the people (`tools/models/folk/`, `tools/blender/folk/`) and packs them with `tools/pack-folk.mjs`: places in steps of 0.12 mm, four grey pictures in one WebP, the whole file squeezed with gzip (`openGLB` opens it), because GitHub Pages does not compress .glb; `kit.glb` and `town.glb` both come from `town.py`.

Tools, development only (`cd tools && npm install`): gltfpack, meshoptimizer and glTF Transform (MIT), sharp (Apache-2.0). In the app the files are read by three.js's own `meshopt_decoder.module.js`, same version as three itself (both in `vendor/`).

- Blender cannot open the packed files. Use the plain ones: `tools/build/<name>.glb`, or `tools/models/` for the file without a script here (kaykit).
- Shapes must look the same after packing: `node scenes.mjs shoot <folder>` before and after, then `node scenes.mjs compare <before> <after>`. On 2026-12-23 all 42 pictures differed in at most 0.1 % of the pixels, single dots along edges.
- A rebuild from unchanged scripts gives the same names, triangles and outer sizes. One known difference between Blender versions and platforms: which of two equal corners is kept (a few bytes).
- When a file fails to load, the fallback must still appear: `node fallbacktest.mjs`.
