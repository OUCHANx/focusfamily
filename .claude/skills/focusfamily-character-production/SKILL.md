---
name: focusfamily-character-production
description: How Focusfamily's people are made and put into the app without paid services — a part as a small Python file (Blender's bpy, no window), check, pictures, packing, closet pictures, tests. Use for any new or changed hairstyle, outfit, hat, thing, face, pose or character material; read together with focusfamily-character-design (how it must look).
---

# Making a part of the people

Everything comes from code: Python with `bpy`, `numpy` and `opencv` for the forms, three.js for colour, light and faces. No generators, no bought models. The handbook with examples for a hair, a top and a hat is `tools/blender/people/README.md`; how the app uses the parts, spaces, poses and extras: `docs/character/people.md`.

| Change | File |
|---|---|
| a form | `tools/blender/people/parts/<name>.py`, tools in `common/` |
| face, moods | `js/people/face.js` |
| colour, pattern, light, hair under hats | `js/people/look.js` |
| pose, walk, wave · what people do at a desk | `js/people/poses.js` · `js/people/desk.js` |
| what can be worn, ready-made looks, first choice, people in the rooms | `js/avatar.js` (`CATALOG`, `PRESETS`, `STARTS`, `CROWD`) |

## The loop
```
export FF_PYTHON=<Python with bpy, numpy, opencv>          # tools/blender/run.sh says how
sh tools/blender/people/build.sh beret                     # writes tools/blender/people/out/*.glb (not in git; "all" once at the beginning)
sh tools/blender/people/build.sh check hat_beret           # triangles, holes, scalp, eyes, hair that comes through hats
node tools/pack-glb.mjs chibi wardrobe                     # into assets/
cd tools && SIZE=1800x900 node charlab.mjs <folder> "view=grid&who=hats:0-2-10&only=hat_beret&cam=back45&pose=stand" "view=grid&who=crowd&pose=write&cam=shoulder,front&light=night"
```
1. **Look first.** Take a picture of what is there and write down what is wrong with it.
2. Change one part. Build, check, pack, picture. `view=grid` puts one person into each cell: `who=start|crowd|sets|hair|hats:<hairs>`, `pose=stand|walk|write|…`, `cam=front|shoulder|wide|over` (the cameras of a seat) or `full|45|side|back45|back|head|hback|face|small`, `mood`, `skin`, `hc`, `light=day|evening|night`.
3. Look at the sheet with your own eyes, large enough. Pictures from behind first.
4. Repeat until nothing disturbs, then the app itself: `node tools/scenes.mjs shoot <folder> grand-seat town` with `AT=12`, `17`, `20`.
5. A second pair of eyes that gets only the pictures.

## Into the app
```
node tools/skinshots.mjs            # assets/skins, assets/wear: after every change that is seen in them (names after the command: only those)
node tools/peoplecheck.mjs          # every thing has its part, triangles, old saved looks
sh tools/char-gate.sh               # both checks together
node tools/budget.mjs files         # weights
node tools/fmt.mjs                  # renews the policy line
```
Then the `focusfamily-check` skill. Tests that belong to the people: `chairtest` (soles and hands at a desk), `folktest` (the town), `weartest` (creator and closet: what was chosen stays, every picture comes).

## Learned
- Two surfaces never in one place; what lies on cloth is .002 to .004 above it. A sleeve or a leg bends in the shader: nothing may stick out at elbow and knee.
- A round thing is made of rings (`dome`, `grid`, `spin`), not of melted forms: where a flat egg meets the head, `blend` leaves a dent with a dark edge.
- Hair flickers when all pressed layers land on one surface: `ffPress` keeps a small distance between them.
- A new hair needs `tail=` and `ff_clip` (written by `save_hair`), and its tie (`ff_tie`) in `CATALOG`.
- The first picture of a crowd costs many programs for the graphics chip: a new kind of material is dear, a new colour is free.
