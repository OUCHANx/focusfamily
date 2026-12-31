---
name: focusfamily-character-production
description: How Focusfamily's people are made and put into the app without paid services — a part as a small Python file with our own kits (no window), pictures, packing, closet pictures, tests. Use for any new or changed hairstyle, outfit, hat, thing, face, pose or character material; read together with focusfamily-character-design (how it must look).
---

# Making a part of the people

New parts come from code: Python with `bpy`, `numpy` and `opencv` for forms and pictures, three.js for colour, light and faces. No generator, no bought model, no credits: the kits make everything that is missing. (The first shapes of the head, two hairs, the pleated skirt, socks, loafers, the ribbon and the headphones at the neck came from an image-to-3D service in December 2026; their finished plain forms stand in `tools/models/folk/`. The jackets, trousers and sneakers of that time have been replaced by our own scripts.) Asking such a service again needs the person's yes.

The handbook with the kits for hair, tops, hats, bags and things is `tools/blender/folk/README.md`; how the app uses the parts, words, bones and poses: `docs/character/people.md`.

| Change | File |
|---|---|
| a form | `tools/blender/folk/<name>.py`, kits in `common/` (`locks` `ties` `braids` `tufts` `waves` hair · `cloth` with `knit` `hoods` `sewn` `long` tops, jackets, thin clothes, coats · `below` trousers, skirts, shoes · `hat` `part` hats and things · `straps` bags) |
| face, moods | `js/people/face.js` |
| colour, light, outline, hair under hats, skirt on a chair | `js/people/look.js` |
| pose, walk, wave · what people do at a desk | `js/people/poses.js` · `js/people/desk.js` |
| what can be worn, ready-made looks, first choice, people in the rooms | `js/avatar.js` (`CATALOG`, `PRESETS`, `STARTS`, `CROWD`) |

## The loop
```
export FF_PYTHON=<Python with bpy, numpy, opencv>          # tools/blender/run.sh says how
sh tools/blender/folk/build.sh                             # once at the beginning: all parts into tools/build/folk (not in git), then packed
sh tools/blender/folk/build.sh top_vest                    # one script again, packed
node tools/fmt.mjs                                         # fingerprints: without it a browser keeps the old file
cd tools && node charlab.mjs <folder> "view=grid&who=wear:hair_bob.3-top_vest.f5f0e3-bottom_pants.7a86a8&cam=r0_1.0_.92_1,r.79_1.0_.92_1,r2.36_1.0_.92_1,r3.14_1.0_.92_1"
```
1. **Look first.** Take a picture of what is there and write down what is wrong with it.
2. Change one part. Build, pack, picture. `view=grid` puts one person into each cell; all words stand at the top of `tools/charlab.html` (`who=wear:… | start | crowd | sets | eyes:…`, `pose=`, `cam=`, `chair=grand|class|cafe|wa`, `simple=1` = as from afar, `light=day|evening|night`).
3. Look at the sheet with your own eyes, large enough. Pictures from behind first.
4. Repeat until nothing disturbs, then the app itself: `node tools/scenes.mjs shoot <folder> grand-seat town` with `AT=12`, `17`, `20`.
5. A second pair of eyes that gets only the pictures.

## Into the app
```
node tools/skinshots.mjs            # assets/skins, assets/wear: after every change that is seen in them (names after the command: only those)
sh tools/char-gate.sh               # every thing has its part, triangles, weights, old saved looks, cloth against skin
node tools/budget.mjs files         # weights
node tools/fmt.mjs                  # renews the policy line
```
Then the `focusfamily-check` skill. Tests that belong to the people: `chairtest` (soles and hands at a desk), `folktest` (the town), `weartest` (creator and closet: what was chosen stays, every picture comes; run it alone).

## Learned
- After a change in `common/` build every part that uses it again (`cloth.py`: all tops), then look at two old ones too.
- Two surfaces never in one place: cloth and lining .0045 apart. A corner shared by two bones over a long way folds like an accordion: the change from one bone to the next is short (22 mm).
- On a chair is where clothes go wrong: a knitted band needs the word `lap=1`, a coat hangs on the bones of a skirt (`hem.low`). Look at `pose=seat,write,floor` with trousers and with both skirts.
- A wrong id in `who=wear:…` silently shows the standard clothes: check that the picture shows what you asked for.
- A plate turned inside out is drawn by the outline as a dark disc: `tools/pack-folk.mjs` says `!!`.
- The far form needs a clear tip or notch every 30 to 45 degrees, else a flat face goes through the skull.
- The first picture of a crowd costs many programs for the graphics chip: a new kind of material is dear, a new colour is free.
- Picture memory: a near thing has 512 points, a small one 256, a pin 128; iPhones reload the page when there is too much.
