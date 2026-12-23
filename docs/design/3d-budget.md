# 3D budget: how heavy the app may be

A student on a phone, on a train, on a data-capped plan pays for every kilobyte and every triangle. This file holds the limits; `tools/budget.mjs` checks them and fails when a number is over its limit **or a file in `assets/` or `places/` has no line here**. So a new model, picture or effect always spends from a known allowance.

```
cd tools
node budget.mjs files     # sizes only, one second
node budget.mjs visit     # what a first visit loads (browser)
node budget.mjs scenes    # triangles and draw calls per scene (browser, about 4 minutes)
node perf.mjs cost        # average frame of a scene left alone
node budget.mjs           # all of budget.mjs, before every pull request that touches 3D, pictures or the loaders
```

Going over a limit: first make something lighter. If the weight is worth it, change the line here in the same pull request and say why. Limits go down when a scene gets lighter; they are not a target to fill up.

## What travels (kB over the wire)

Text counts gzipped, .glb, pictures and letters as they are: GitHub Pages does not compress them. Everything comes from our own address. Phone, empty browser, until the town stands on the screen, with the copy that lets the app open without a connection next time (0.27 MB more: small room pictures, signs, a few scripts; `worker.js`); then until the room files that are fetched ahead have arrived. Nothing is sent twice: the worker takes what the page has loaded from the browser's own cache, and `budget.mjs` fails when the same file leaves the server a second time.

| What | Limit (kB) | Measured 2026-12-23 | Before |
|---|---|---|---|
| `first visit: town` | 3400 | 3,293 | 12,535 |
| `first visit: first room` | 3650 | 3,522 | 12,548 |

Hard ceiling for the first town view: 5 MB. Of today's 3.3 MB: 3D files 2.1 MB, letters 0.35 MB, the page 0.27 MB, three.js 0.23 MB, small pictures, icons and scripts 0.3 MB, the server's script 0.06 MB.

## Files (kB)

No single .glb over 1.5 MB. A line with `*` is the sum of the files it matches.

| File | Limit (kB) | When it is loaded |
|---|---|---|
| `assets/chibi.glb` | 640 | always, first: people, creator, closet |
| `assets/plaza.glb` | 620 | town |
| `assets/plaza.json` | 5 | town |
| `assets/buildings.glb` | 430 | town |
| `assets/bld/library.glb` | 450 | town |
| `assets/props.glb` | 20 | rooms, My Home (fetched ahead 4 s after the town stands) |
| `assets/kaykit.glb` | 190 | rooms, My Home (same) |
| `assets/kit.glb` | 30 | rooms, My Home (same) |
| `assets/town.glb` | 40 | only when a town file fails (the older village) |
| `assets/chars.glb` | 105 | only when chibi.glb fails |
| `all 3D files` | 2500 | |
| `assets/ui/*.webp` | 130 | with the panels |
| `assets/ui/fx/*.webp` | 75 | with a reward |
| `assets/items/*.png` | 420 | in the shop, one by one |
| `assets/skins/*.png` | 240 | in the closet, one by one |
| `places/s/*.webp` | 160 | lists of rooms, only the cards in view |
| `places/*.webp` | 470 | the big room card, one at a time (without a connection the small one takes its place) |
| `assets/fonts/zen-maru-*.woff2` | 5700 | letters: three files at once (160 kB), then only the pieces a page needs |
| `assets/fonts/zen-maru.css` | 62 | which piece holds which letters |
| `assets/fonts/OFL.txt` | 5 | never in the app (licence) |
| `assets/icon-*.png` | 145 | app icon |
| `assets/og.jpg` | 165 | link previews, never in the app |
| `assets/pages/*.webp` | 190 | pictures of the page about/, never in the app |

## One frame (triangles, draw calls)

Counted at the WebGL calls, normal quality, 1280x800, with the sample people. `<room>` is the view from above, `<room>-seat` the seated view. The first pair is an ordinary frame. The second pair is the frame that also draws the shadows, and with them everybody outside the picture: only when somebody sits down, stands up or walks (in the town at most 4 times a second), never for breathing or the train. The simple rooms have no shadows; there the second pair is only the frame after a change.

| Scene | Triangles | Draw calls | Triangles, moved | Draw calls, moved | Measured 2026-12-23 | Before |
|---|---|---|---|---|---|---|
| `town` | 265,000 | 114 | 530,000 | 202 | 253,863 / 107, 508,399 / 193 | 253,863 / 152, 508,331 / 282 |
| `home` | 30,000 | 147 | 30,000 | 147 | 25,495 / 139, 25,495 / 139 | 12,765 / 80, 25,495 / 139 |
| `grand` | 380,000 | 112 | 730,000 | 164 | 363,152 / 105, 702,827 / 156 | 1,390,163 / 524, 2,755,457 / 828 |
| `grand-seat` | 280,000 | 81 | 770,000 | 154 | 265,706 / 75, 745,005 / 146 | 1,333,568 / 153, 2,677,329 / 450 |
| `class` | 170,000 | 109 | 360,000 | 167 | 162,395 / 102, 346,245 / 159 | 1,195,023 / 336, 2,380,939 / 536 |
| `class-seat` | 135,000 | 87 | 350,000 | 132 | 129,007 / 81, 337,661 / 125 | 1,165,747 / 84, 2,345,005 / 277 |
| `train` | 135,000 | 85 | 150,000 | 86 | 127,568 / 79, 142,150 / 80 | 1,169,675 / 136, 1,169,675 / 136 |
| `train-seat` | 100,000 | 67 | 145,000 | 69 | 94,661 / 62, 138,021 / 64 | 1,157,091 / 72, 1,157,091 / 72 |
| `cafe` | 140,000 | 101 | 155,000 | 102 | 132,534 / 95, 146,574 / 96 | 1,175,147 / 153, 1,175,147 / 153 |
| `cafe-seat` | 105,000 | 69 | 150,000 | 71 | 99,195 / 64, 142,555 / 66 | 1,158,455 / 69, 1,158,455 / 69 |
| `light` | 125,000 | 66 | 150,000 | 76 | 116,915 / 61, 142,337 / 70 | 1,161,780 / 85, 1,161,780 / 85 |
| `light-seat` | 85,000 | 59 | 130,000 | 61 | 76,272 / 54, 119,632 / 56 | 1,150,266 / 54, 1,150,266 / 54 |
| `obs` | 135,000 | 66 | 150,000 | 76 | 127,953 / 61, 141,993 / 70 | 1,171,916 / 101, 1,171,916 / 101 |
| `obs-seat` | 95,000 | 57 | 140,000 | 59 | 88,568 / 52, 131,928 / 54 | 1,162,974 / 63, 1,162,974 / 63 |
| `green` | 130,000 | 82 | 145,000 | 83 | 122,675 / 76, 134,547 / 77 | 1,182,329 / 294, 1,182,329 / 294 |
| `green-seat` | 80,000 | 68 | 130,000 | 70 | 75,352 / 63, 120,880 / 65 | 1,158,416 / 106, 1,158,416 / 106 |
| `wa` | 140,000 | 81 | 155,000 | 90 | 131,559 / 75, 146,683 / 84 | 1,167,174 / 100, 1,167,174 / 100 |
| `wa-seat` | 90,000 | 61 | 135,000 | 63 | 81,042 / 56, 124,402 / 58 | 1,157,636 / 57, 1,157,636 / 57 |
| `roof` | 175,000 | 100 | 190,000 | 101 | 165,614 / 94, 178,028 / 95 | 1,185,481 / 178, 1,185,481 / 178 |
| `roof-seat` | 105,000 | 67 | 150,000 | 69 | 97,704 / 62, 143,232 / 64 | 1,161,010 / 89, 1,161,010 / 89 |
| `bloom` | 140,000 | 95 | 155,000 | 96 | 132,168 / 89, 145,124 / 90 | 1,175,793 / 249, 1,175,793 / 249 |
| `bloom-seat` | 105,000 | 69 | 150,000 | 71 | 99,217 / 64, 142,577 / 66 | 1,159,647 / 77, 1,159,647 / 77 |
| `night` | 150,000 | 85 | 160,000 | 86 | 141,166 / 79, 153,038 / 80 | 1,181,893 / 111, 1,181,893 / 111 |
| `night-seat` | 130,000 | 65 | 175,000 | 67 | 123,417 / 60, 166,777 / 62 | 1,170,441 / 57, 1,170,441 / 57 |

The rule behind the lines: averaged over the frames of a scene left alone, any room stays under 500,000 triangles and 150 draw calls, the town under 300,000 and 150 (`node perf.mjs cost`). What keeps it there:

- Only people who are there and in the picture are in the instance buffers (`count`; `userData.seat[k]` says whose seat instance `k` is). An empty seat costs a chair, nothing else.
- People so far away that 4.5 cm are only two pixels get coarser shapes (`coarse()`, made in the browser from the same file).
- Scenery that never moves is drawn together, one shape per material (`mergeStill()`). A building is marked `userData.unit`, so that it is skipped as a whole when out of view; anything that moves by itself must sit below a group with `userData.moves`.
- The shadow map is drawn again only after `shade = true`: set it when something that throws a shadow has moved. 1024 points wide on screens under 900 px, 2048 above.

## When a frame is drawn

There is no loop. `request(reason)` asks for one frame; `Draw` and `beat()` decide what may move by itself. `window.__ffDraw` counts the frames by reason.

| Where | Frames |
|---|---|
| Page hidden, dim screen, a dialog or a panel over the whole stage, another page of the app | none; what was asked for meanwhile is drawn once afterwards |
| Town, up to 20 s after the last touch, or while walking or moving the camera | up to 30 a second |
| Town, later | 10 a second while the train is in the picture; none after 60 s |
| Room, while the camera moves | up to 30 a second |
| Room, up to 10 s after a touch | 8 a second |
| Room, later | 4 a second; one every 5 s in かるい or with reduced motion |
| Somebody sits, stands, starts, ends; another minute; a seat is chosen; new size; graphics context given back | one at once (changes of other people at most once a second) |
| Previews in the creator and the closet | up to 30 a second, 1.5 pixels per point, given back when the dialog closes |

One renderer lives for the whole visit. A scene puts everything it must clear into `bin` or registers it with `life` (an abort signal); `destroy()` clears both, also when a build is stopped half-way. Building yields to the browser every 12 ms (`await slice()`), so put one into every new long loop.

Quality (settings, 画質): 自動 starts light with 4 GB of memory or less, with 4 cores or less on a small screen (not on iPhones and iPads, which hide their cores), or for a week after the first ten frames took more than 40 ms on average. While it runs it only steps down when frames stay slow for 3 s: shadows, glow, pixel ratio, breathing.

The light quality must be as bright as the normal one, because weak phones see it first: its simple materials get no light from the sky picture, so `buildScene` adds an even light (`FILL`, one number per scene). `node tools/perf.mjs bright <room>` compares both; a new room needs a number when it is more than 15 % off.

The graphics context can go away at any moment, also in the middle of building (a room is opened, then another app). A build that stops because of that starts again when the context is back, or on a new canvas after 4 s; compiling ahead is only a head start and may fail. `node tools/perf.mjs lost` takes the context away at nine different moments.

`node tools/perf.mjs` checks all of this and exits 1 when a rule is broken; run it before every pull request that touches the scene, the render loop or the presence messages.

## How a 3D file gets small

`tools/build-assets.sh` is the only way a file gets into `assets/`: Blender script → plain file in `tools/build/` → `tools/pack-glb.mjs` → `assets/`. Packing takes out shapes no code uses, stores positions with 14 bits (people, props) or 16 bits (town: thin layers lie on each other) and normals with 10 bits, drops picture coordinates where there is no picture, turns pictures into WebP and compresses with EXT_meshopt_compression. Names, places, materials and extras stay. It stops when a shape is lost, changes its size or loses visible triangles.

Ways to call it: `sh tools/build-assets.sh` (all), `sh tools/build-assets.sh plaza props` (some), `PICTURES=1` (also preview pictures in `tools/shots/build/`, Cycles, works without a screen), `PACK_ONLY=1` (no Blender, only pack again), `KAYKIT=<folder with clones of the KayKit repos>` (rebuild that master). `chibi` is built by `build_character.py` of the character skill; `kit.glb` and `town.glb` both come from `town.py`.

Tools, development only (`cd tools && npm install`): gltfpack, meshoptimizer and glTF Transform (MIT), sharp (Apache-2.0). In the app the files are read by three.js's own `meshopt_decoder.module.js`, same version as three itself (both in `vendor/`).

- Blender cannot open the packed files. Use the plain ones: `tools/build/<name>.glb`, or `tools/models/` for the two files without a script here (kaykit, library).
- Shapes must look the same after packing: `node scenes.mjs shoot <folder>` before and after, then `node scenes.mjs compare <before> <after>`. On 2026-12-23 all 42 pictures differed in at most 0.1 % of the pixels, single dots along edges.
- A rebuild from unchanged scripts gives the same names, triangles and outer sizes. Two known differences, both from Blender versions and platforms: which of two equal corners is kept (a few bytes) and, in `chibi.glb`, the closed top of the sleeve inside the shoulder (1.4 mm). The shipped `chibi.glb` is packed from the plain file reviewed in December.
- When a file fails to load, the fallback must still appear: `node fallbacktest.mjs`.
