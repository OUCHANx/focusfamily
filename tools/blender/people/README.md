# The people: how a part is made

Everybody in the app is put together from parts: head, hair, top, sleeve, skirt or trousers, leg, shoe, hands, things. Every part is a small Python file in `parts/` that writes `out/<part>.glb` (plain, not in git). Colour, pattern, shade and face come from the materials (`js/people/look.js`, `js/people/face.js`), never from a picture file. How the app uses the parts: `docs/character/people.md`.

| folder | what |
|---|---|
| `common/` | `clay.py` forms as distances (egg, stick, ring, prism, blend, cut, carve, grow) · `kit.py` strands, fans, cords, pieces of cloth, limbs, baked shade · `base.py` measures of the figure, hats, saving · `strands.py` how hair lies on a head |
| `parts/` | one file for each part or family. `w_tools.py` (clothes), `s_tools.py` (hats, bags), `waves.py` (wavy hair) only hold tools |
| `out/` | the parts, plain; `tools/pack-people.mjs` makes `assets/chibi.glb` and `assets/wardrobe.glb` of them |

```
export FF_PYTHON=<a Python with bpy, numpy, opencv>            # see tools/blender/run.sh
sh tools/blender/people/build.sh hair1 cap                     # some seconds each; all = everything
sh tools/blender/people/build.sh check hair1                   # triangles, open edges, scalp, eyes, hair under every hat
node tools/pack-glb.mjs chibi wardrobe && node tools/fmt.mjs   # into the app
cd tools && node charlab.mjs shots/charlab "view=looks" "view=hair&turn=2.6" "view=eyes" "view=far" "view=desk&light=night"
```
`sh tools/build-assets.sh chibi` does the first and the third step for all parts.

## Rules for every part
- Model at the standing figure of `base.py`: feet y 0, hip .40, shoulder .838, middle of the head 1.24, face to **-z**, **+x is the right hand**. Heads, hair, hats, pins: round the middle of the head. Arms: round the shoulder, hanging. Legs: round the hip. Shoes: on the ground under the ankle. Things in the hand: round the hand. `save()` turns it into metres.
- Names decide where a part goes: `hairN`, `top_x` + `arm_x`, `skirt_x` or `hips_x` + `leg_x`, `shoe_x`, `hat_x`, `pin_x`, `neck_x`, `back_x`, `hold_x`.
- Triangles: hair 6,000, everything else 1,400. Six people, three colours (dark, middle, light), front, 45, side, back, small, day and night before a part is finished.
- Colour numbers (`zone`): 0 the colour of the piece, 2 deeper, 3 lighter, 13 first accent, 14 second accent, 1 white, 8 dark, 11 metal; fixed ones: `PAL` in js/people/look.js. Patterns (`pat`): 1 ribs, 2 cable, 3 checks on pleats, 4 ribs with two lines, 5 shiny, 7 stripes of a tie, 8 wide ribs, 12 stripes across, 13 paint, 14 stars, 15 lines of a check.
- Two surfaces never in one place: a print lies .002–.004 above the cloth (`onto`), cloth that nobody sees is thrown away (`hide=grow(BODY, .012)`).

## A hair (parts/hair1.py)
```python
from base import *; from strands import *
def strands_():
    L = []; add = adder(L, 3)                       # 3 = any number, for the small differences
    e = lambda phi, th, off=0.0: s(phi, th, off, E0)   # a place on the round form: phi 0 front, 90 right, 180 back; th degrees down from the top; off above it
    whirl = e(165, 12, -.012)
    L.append(cap(lambda p: 50 + 72 * smooth(30, 95, turned(p)), E0, -.030))    # ground: no skin between the locks
    add([whirl, e(130, 54), e(122, 82, .006), *tail(121, [(0, .322, -.105), (0, .280, -.215), (12, .396, -.318)])],   # one lock: points from the whirl to the tip
        blade(.092, .10, .42, 1.9, 1.0), PUFF(.038), n=18, roll=3)      # half width: root, widest at 42 %, soft thin tip; height; roll lifts one side over the neighbour
    return L
if __name__ == "__main__": save_hair("hair1", strands_())
```
Forms: `E0` bob, `E1` short, `E2` tails, `E3` half long. From below to above: `cap`, dark ground (`under(L[-1])`), long locks, short upper layer, fringe, two or three loose hairs. `fan` combs hair to a tie, `bundle` makes a tail.
- Three widths, few and large tips that turn the same way; upper layers at most .02 above the lower ones, else a dark slit opens; no thin lock starts in the open (first point under another lock).
- Fringe ends above the eyes (th up to about 100); `check.py` counts how much of the eyes is covered.
- **Tails and plaits**: put them through `loose(...)` and give `save_hair(..., tail=(outward, down, back))`: that is how far the tie moves when a hat is worn, so that it hangs below the edge. Bows for ties: `save(..., ff_tie=1)`.
- **The back** is one piece: `sculpt(env, whirl, edges, valleys, tips, body, ...)` in `common/strands.py` makes 5 to 7 broad locks side by side that share their borders, `ground(...)` lays the dark sheet below. No single locks on the back: they become a comb.
- **From far** a hair and a closed hat are one smooth form (`shell()` in `common/base.py`, written as the second node `far_<name>`; `save_hat(..., far=None)` for open things such as a crown). See all of them together: `node charlab.mjs shots/charlab "view=hats&side=back"`.
- `save_hair` bakes the shade, draws the shadow of the fringe for the face and finds the place for clips.

## A top (parts/hoodie.py)
```python
B0 = blend(grow(BODY, .036), egg((0, .530, .002), (.162, .085, .142)), k=.08)        # thickness of the cloth, wider at the hem
B  = carve(cut(cut(B0, above(.478), k=.02), below(.885), k=.02), NECK, k=.02)       # cut at hem and neck, k = roundness of the edge
M  = [piece(B, .012, 336, 0, hide=grow(BODY, .012))]                                # form, fineness, triangles, colour number, pattern
M += [onto(star(.03, .5, 5, (-.07, .75)), B0, .0025, 13, on=M[0])]                   # a print on the chest; side=1 = on the back
save("top_hoodie", top(M), "body")
S = sleeve(.062, .062, .058, -.285, -.028)                                          # radius at shoulder, elbow, wrist; length; bent a little
save("arm_hoodie", cloth([limb(S, sleeve_axis(-.285, -.028), RINGS + (-.250, -.283))]), "limb")
```
- A sleeve and a leg are rings (`limb`); the shader bends them at elbow and knee, so nothing may stick out there. Several tops may share a sleeve: `save("top_vest", …, "body", ff_arm="shirt")`.
- Trousers: hem at -.32, wide enough to hang round the shaft of the shoes (parts/trousers.py). Skirts and long coats are bent for sitting by `onSeat` in js/people/body.js. Bare legs with socks: `save("leg_x", …, ff_bare=1)`, colour 0 is skin.
- Edges of hoods and collars: one smooth `tube(...)`, not a carved form. A coat with a hood that is up is a hat (below).
- Things in the hand: `ff_grip=[x, y, z, turns]` in the hand, `ff_level=[…]` stands upright whatever the arm does (notebook, cup), `ff_pen=1` a pen. Clear glass, raincoat: `ff_clear=.7`. Under a clear top there is no body: model a shirt inside the same part.

## A hat (parts/cap.py)
All hats are modelled on one common form, `HATFORM`. In the browser the hair above the edge of the hat is pressed into that form (`ffPress` in js/people/look.js), below the edge it stays as it is, tails slide down with their tie. So **every hat fits every hair**, and nobody makes a second version of a hair.
```python
EDGE = hat_edge(front=.185, back=.055, side=0)        # height of the edge at the forehead (above .17: brows stay free) and behind; side = tilted
form = grow(HATFORM, .022)                             # cloth: at least .014 above the common form
M  = [dome(form, EDGE, n=32, rows=8)]                  # everything above the edge as clean rings
M += [dome(grow(HATFORM, .026), EDGE, up=-.004, low=.024, rows=1, zone=2)]    # the band
save_hat("hat_cap", M, EDGE)                           # writes ff_hat; size=1.15: a helmet with room for the hair
```
- Bobble hat, straw hat, crown, witch hat: `dome` + `tube` / `spin` / `piece`. Beret: the form is a flat egg melted with HATFORM (parts/beret.py). Every ray from the middle of the head must meet the form once.
- **A hood that is up**: a steep edge, `hat_edge(front=.30, back=-.30)`, hair behind it vanishes, the fringe stays. **A helmet**: `size=1.15`. **Headphones on the ears, a hairband, a small crown**: `save(..., "head")` without a hat edge, nothing is pressed.
- `build.sh check hat_x`: less than 1 % of the hair may come through.
- A part that comes with another one: `ff_with` (the bib of the overalls); shorts: `ff_bare=1, ff_short=1`; a coat over the knees: `ff_long=1`; a tie that belongs to one hair: `ff_tie=1`.
