# 3D budget: how heavy the app may be

A student on a phone, on a train, on a data-capped plan pays for every kilobyte and every triangle. This file holds the limits; `tools/budget.mjs` checks them and fails when a number is over its limit **or a file in `assets/` or `places/` has no line here**. So a new model, picture or effect always spends from a known allowance.

```
cd tools
node budget.mjs files     # sizes only, one second
node budget.mjs visit     # what a first visit loads (browser)
node budget.mjs scenes    # triangles and draw calls per scene (browser, about 4 minutes)
node budget.mjs           # all three, before every pull request that touches 3D, pictures or the loaders
```

Going over a limit: first make something lighter. If the weight is worth it, change the line here in the same pull request and say why. Limits go down when a scene gets lighter; they are not a target to fill up.

## What travels (kB over the wire)

Text counts gzipped (GitHub Pages) or brotli (jsDelivr), .glb and pictures as they are: GitHub Pages does not compress them. Phone, empty browser, until the town stands on the screen; then until the room files that are fetched ahead have arrived.

| What | Limit (kB) | Measured 2026-12-23 | Before |
|---|---|---|---|
| `first visit: town` | 3600 | 3,290 | 12,535 |
| `first visit: first room` | 3900 | 3,532 | 12,548 |

Hard ceiling for the first town view: 5 MB. Of today's 3.3 MB: 3D files 2.1 MB, fonts 0.6 MB, three.js 0.3 MB, the page 0.2 MB, icons and scripts 0.1 MB.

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
| `places/*.webp` | 470 | the big room card, one at a time |
| `assets/icon-*.png` | 145 | app icon |
| `assets/og.jpg` | 165 | link previews, never in the app |

## One frame (triangles, draw calls)

Counted at the WebGL calls in the heaviest frame, shadow pass included, normal quality, 1280x800, with the sample people. `<room>` is the view from above, `<room>-seat` the seated view. (Where a room has shadows, only every second frame or so draws them; the rest costs about half.)

| Scene | Triangles | Draw calls | Measured 2026-12-23 |
|---|---|---|---|
| `town` | 515,000 | 289 | 508,331 / 282 |
| `home` | 30,000 | 143 | 25,495 / 139 |
| `grand` | 2,785,000 | 846 | 2,755,457 / 828 |
| `grand-seat` | 2,705,000 | 460 | 2,677,329 / 450 |
| `class` | 2,405,000 | 548 | 2,380,939 / 536 |
| `class-seat` | 2,370,000 | 284 | 2,345,005 / 277 |
| `train` | 1,185,000 | 140 | 1,169,675 / 136 |
| `train-seat` | 1,170,000 | 75 | 1,157,091 / 72 |
| `cafe` | 1,190,000 | 158 | 1,175,147 / 153 |
| `cafe-seat` | 1,175,000 | 72 | 1,158,455 / 69 |
| `light` | 1,175,000 | 88 | 1,161,780 / 85 |
| `light-seat` | 1,165,000 | 57 | 1,150,266 / 54 |
| `obs` | 1,185,000 | 105 | 1,171,916 / 101 |
| `obs-seat` | 1,175,000 | 66 | 1,162,974 / 63 |
| `green` | 1,195,000 | 301 | 1,182,329 / 294 |
| `green-seat` | 1,175,000 | 110 | 1,158,416 / 106 |
| `wa` | 1,180,000 | 103 | 1,167,174 / 100 |
| `wa-seat` | 1,170,000 | 60 | 1,157,636 / 57 |
| `roof` | 1,200,000 | 183 | 1,185,481 / 178 |
| `roof-seat` | 1,175,000 | 92 | 1,161,010 / 89 |
| `bloom` | 1,190,000 | 255 | 1,175,793 / 249 |
| `bloom-seat` | 1,175,000 | 80 | 1,159,647 / 77 |
| `night` | 1,195,000 | 115 | 1,181,893 / 111 |
| `night-seat` | 1,185,000 | 60 | 1,170,441 / 57 |

Where we are going (the drawing part of the work lowers the lines above): any room under 500,000 triangles and 150 draw calls, the town under 300,000 and 150. Almost all of a room's million triangles are people who are not there: every seat holds a full set of parts, hidden under the floor.

## How a 3D file gets small

`tools/build-assets.sh` is the only way a file gets into `assets/`: Blender script → plain file in `tools/build/` → `tools/pack-glb.mjs` → `assets/`. Packing takes out shapes no code uses, stores positions with 14 bits (people, props) or 16 bits (town: thin layers lie on each other) and normals with 10 bits, drops picture coordinates where there is no picture, turns pictures into WebP and compresses with EXT_meshopt_compression. Names, places, materials and extras stay. It stops when a shape is lost, changes its size or loses visible triangles.

Ways to call it: `sh tools/build-assets.sh` (all), `sh tools/build-assets.sh plaza props` (some), `PICTURES=1` (also preview pictures in `tools/shots/build/`, Cycles, works without a screen), `PACK_ONLY=1` (no Blender, only pack again), `KAYKIT=<folder with clones of the KayKit repos>` (rebuild that master). `chibi` is built by `build_character.py` of the character skill; `kit.glb` and `town.glb` both come from `town.py`.

Tools, development only (`cd tools && npm install`): gltfpack, meshoptimizer and glTF Transform (MIT), sharp (Apache-2.0). In the app the files are read by three.js's own `meshopt_decoder.module.js`, same version and same server as three itself.

- Blender cannot open the packed files. Use the plain ones: `tools/build/<name>.glb`, or `tools/models/` for the two files without a script here (kaykit, library).
- Shapes must look the same after packing: `node scenes.mjs shoot <folder>` before and after, then `node scenes.mjs compare <before> <after>`. On 2026-12-23 all 42 pictures differed in at most 0.1 % of the pixels, single dots along edges.
- A rebuild from unchanged scripts gives the same names, triangles and outer sizes. Two known differences, both from Blender versions and platforms: which of two equal corners is kept (a few bytes) and, in `chibi.glb`, the closed top of the sleeve inside the shoulder (1.4 mm). The shipped `chibi.glb` is packed from the plain file reviewed in December.
- When a file fails to load, the fallback must still appear: `node fallbacktest.mjs`.
