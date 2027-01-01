# The people four heads tall: parts made by our own scripts

One script a part or family. Running it writes the finished part into a folder: `<name>.glb` (near), `far_<name>.glb`, `<name>.mask.png` (which colour is where), `<name>.shade.png` (light and dark, 204 = as the colour), hair also `<name>.fringe.png` (its shade on the face), and `index/<name>.json`. What every file must look like stands at the top of `tools/pack-folk.mjs`.

```
export FF_PYTHON=<a Python with bpy, numpy, opencv>
$FF_PYTHON tools/blender/folk/hair2.py <folder with the parts>      # about 6 seconds a hair; the folder must hold head.glb
node tools/pack-folk.mjs <folder with the parts> && node tools/fmt.mjs
cd tools && node charlab.mjs <out> "view=grid&who=wear:hair_long.3-top_blazer.3b4678&cam=r0_1.3_1.45_1.42,r2.36_1.3_1.45_1.42"
```
Metres, floor y 0, the face looks to **-z**, **+x is her right hand**. Eyes y 1.31, brows 1.37, chin 1.19, top of the ear 1.35.

## Hair (`common/locks.py`, `common/ties.py`)
| file | what |
|---|---|
| `hair2.py` | ロング: straight, over the shoulders to the chest and down the back |
| `hair11.py` | ポニーテール, and its tie `pin_scrunchie` |
| `hair7.py` | ウェーブ: to the shoulders, parted at the side, one soft wave round the whole head |
| `hair5.py` | ゆるふわカール: long, smooth above, large loose curls from the cheeks down |
| `hair4.py` | くせ毛: short, locks that swing and roll up at their ends, a round top, ears free |
| `hair8.py` | もこもこ: a cloud of sixty curls with fine tails, two rows over the forehead laid by hand, small ones along the hairline, ears free |

A hair is a list of locks that lie on a smooth outside (`Shell`). A lock is a way of places `(degrees round the head, height, metres above the shell)` and some words: how wide, where the point begins (`tip`), how round (`bulge`), which side lies over the neighbour (`lean`), where the tip swings (`hook`). `comb()` is hair combed flat to a tie: one closed surface, with a ridge between any two ways (`bulge`). A `Tail` is a shell of its own along a curved line. `inside=` of `build` gives long hair a **lining**: one calm surface seen past cheeks and neck. Without it the under sides of the locks stand there like loose tiles. The kit does the rest: what nobody can see goes, strands and shade are painted, the shape for far away is one calm mantle measured from the finished hair.

A new hair, in this order:
1. **Outside** (`WALL`): where the long hair hangs, from the picture. Behind the shoulders at least 2 cm from the back, or it goes through hoods.
2. **Five to nine large locks** from the crown down, widest in the middle. The one behind lies a little over the one before it: `lean` about half of `bulge` below, a fifth of it at the crown (a calm crown has no lines).
3. **Fringe**: five to seven groups, one opening. The camera of a study session stands above the eyes, so tips look 1.5 cm lower there: the longest one ends at y 1.334 between the eyes.
4. **Narrow locks** over the valleys, a **lower layer** (`dark`) under the gaps between the tips, **locks beside the face** before the ear.
5. **`weights`**: what lies on chest and back follows the chest, everything else the head. A lock before the shoulder is `loose=True`: a hood takes it in as a whole and does not cut it.
6. **Bound hair**: the edge goes over the ear and behind it in one soft line, one tucked lock covers the skin there. The line of a tail bends in a circle wider than the tail is thick, else it folds. To be seen from the front the tail goes up over the tie, then falls beside the head.
7. Look at it from eight sides, with the varsity hood, far away (`&simple=1`), under a hat, in gold and white (dark hair hides mistakes) and in black. Then in the real app: the creator, and **all three cameras of a study session**. She leans forward there, and tips come before the cheek or into the writing arm.

Tips: neighbours turn the same way, one of five the other way. A tip seen edge-on breaks into dots: `turn` shows its broad side to the front. Limits: 4,200 triangles near, 350 far, 55 kB.

### Waves and curls (`common/waves.py`)
A lock can have a shape of its own (its word `form`, a class made from `Blade`). Three are there, each with a small function that takes the words of `lock()` and a few more:
- **`wave()` with a `Swing`**: all locks of a hair swing by one clock, so hills and valleys run round the head as bands. `late` lets a lock swing a little earlier or later than its neighbour (0.3 at the most, else the bands break). `lean` as three numbers (root, middle, tip) keeps the crown calm.
- **`curl()`**: below `begin` a lock winds like a ribbon round a stick. Its lines across stay level, else a wide ribbon folds in its own bends. Neighbours turn the same way and begin at mixed heights, 3 to 5 cm apart; at one height all bends stand in one dark belt. `roll` near 0 gives round ends (short hair), 1 lets the tip roll over (long hair).
- **`comma()`**: a plump lock for short curly hair: it comes down calm and rolls up at its end. You name the middle of the roll (angle, height), how long the calm part is (`down`), how far it rolls (`turn`) and whether it swings on its way (`sway`). Its rims go steeply down (`deep`), so two neighbours meet in one clean line. It does not work within 5 cm of the whorl: there use `plump()`.
- **`plump()`**: a short curl like a piece of a ring with a fine tail, for a cloud of them. `hair8.py` lays every next one where the hair is still most open, so no gap stays and no two look the same.
- **`ground()`**: calm hair below curls instead of the dark cap (`low=` high on the crown), from the whorl to 3 to 5 mm above the skin at the edge. With it nobody sees a scalp or the background between two curls.
- **`curls(folder, name)`** after `build()`: tells the app to leave out the joined band of light on this hair; every curl gets a soft light of its own (`ffOwn` in `js/people/look.js`, the green of `<name>.mask.png`).
- Two words for a lock: `"all": True` keeps every triangle of it (a ground is seen through many small gaps), `"bare": True` leaves out its under side and with it the ink line (no lines inside a cloud).

What makes a curl look like hair and not like food, above all in gold: a fine tail (never two round ends), 4 or 5 thin painted hairs at uneven steps (even ones look like ribbed noodles, none at all like nuts), no black line inside the cloud, no small bright spots, hair and no brown scalp in the gaps. `far_curls()` is the shape far away: every second corner stands out and is light.
Count the places where the background shows through from 24 directions before you call a curly hair finished.
The skull is painted in hair colour above y 1.355 beside the forehead and behind the ear. Hair with free ears needs small locks there, 5 mm above the skin, or its blurred edge shows.

What the scripts tell the app (`js/people/look.js`, `js/chibi.js`):
- **Combed hair** is painted into the blue mask. There the app leaves its own strands out, and small streaks run only along loose hair.
- **`<name>.fringe.png`** says two things. Up to 0.92: shade of the fringe on the skin. Full white: hair lies before this place from the front, both sides and above, so the app paints the skin in hair colour and no crumb of forehead shines through.
- **`"tail": [x, y, z, rise]`**: the middle of the tie, and how far the bend rises above it. Under a hat the tie moves below the edge, and the bend is laid flat below a brim. Tail and tie hang on the bone `TAIL`; under hoods both disappear.
- What other locks cover (dark in the shade picture) is pressed deeper under a hat than the locks above it, so nothing dark looks out at the edge.

### Bound hair (`common/braids.py`)
| file | what |
|---|---|
| `hair10.py` | ふたつ結び: a parting, high ties, both tails hang in an S behind the ears; its bows `pin_bows` |
| `hair3.py` | おだんご: combed up all round, a wound bun on the crown |
| `hair6.py` | 三つ編み: two plump braids of ten passes before the shoulders, their beads `pin_beads` |
| `hair15.py` | ハーフアップ: long hair open below, two twisted strands climb to a high tie with a standing bow `pin_halfbow` and a short tail |

Words: `parted()` and `over()` = ways that leave a parting; both halves dive under each other there, that makes the furrow. `gather()`, `between()`, `fan()` = ways that run together at a tie. `combed(ways)` = the comb itself, a word given as a list is one value for each panel. `pair()`, `flip()` = the other side of the head. `Bun`, `plait()`, `cord()` (a twisted strand), `ribbon()` (a bow seen from all sides), `temple()` (the lock before the ear).

- **Ways of a comb never cross**, or the surface folds. Broad calm ways and narrow ones between them, never the same on both sides: equal lines look like a pumpkin.
- **A round crown**: where a combed way is seen as the outline of the head its `bulge` stays at 2.5 mm or less, a broad way has four columns. Else the head gets corners.
- **A lock below a tie** takes `loose="hood"`: it stays on the head and only a hood takes it away. `loose=True` would hang it on the bone of the tail, and a hat that pushes the tie down tears it off.
- **An outline of its own**: beside the open hair of the same length a bound one must be known as a black shape from all five sides, also from afar.
- What stands above the head (bun, bow) counts for the camera of a study session: `tallOf()` in `js/chibi.js`.

## Short hair, and hair that stands up (`common/tufts.py`)
| file | what |
|---|---|
| `hair13.py` | センターパート: a parting like a groove from the forehead to the whorl, two large sweeps down to the cheekbones, two soft layers behind |
| `hair14.py` | ウルフ: a round layered crown, locks along the cheeks, a clear step in, long thin locks down to the collar |
| `hair12.py` | ツンツン: short close sides, on top pointed locks that rise out of a parting and all flow up and to her left, small tips over the forehead |
| `hair9.py` | ねぐせ: her right side pressed flat and combed back, three round waves stand off at her left, two thick tufts part like a V at the back of the crown; all tips are round |

Words: `dome()` = the closed calm hair below everything, from the whorl to the edge all round (for a parting take `part`). `bundle()` = one lock that ends in two or three tips of unequal length. `fall()` = the way from the whorl down to a place; `early` lets the root come out further down (neighbours need different ones, else the roots stand in a ring). `tuft()` = a lock with a closed cross-section that leaves the head. `say()` = one more word for the app.

- **Hair that stands up** is made of the same locks as the rest: `bundle(sh, sweep(sh, at, to, long, lift=…), wide, ends)`. `sweep()` runs along the head for the first third and leaves it then, so nobody sees a root. Closed tufts in rows look like petals or an artichoke, small ones like a hedgehog. All flow to one side; the highest over the forehead, behind it they get lower: two equal tips beside each other are cat ears. The row at the side where they end lies down (`lift` 0.016 to 0.022), else one looks into their dark under sides.
- **`tuft()`** (closed all round) only for one or two single tufts. Let two of them go apart in x and in z, then they are a V from every side and never a topknot.
- **A lock must not start as a tile**: let its root come out slowly (`out` -0.007 at the root, 0.001 at a third, 0.004 at two thirds, 0.008 at the tip; `root` 0.25 to 0.4), or start at the whorl or in the parting (`swept=1` = the shade of the groove). Tips of one layer at three heights, at least 2 cm apart.
- **A parting**: `part()` for the base, and the first point of every way in the same groove (`top(x, z, -0.012)`). Draw the sweep beside the face by its edge: `rim(sh, [edge from the parting to the cheekbone], wide)`.
- **What the app paints on the scalp must be covered**, else a blurred dark patch is seen: above y 1.43 in front, beside the forehead above 1.354, behind the ear above 1.245. `behind(sh, side)` does it for the ear.
- **Different sides**: `Lopsided(WALL, press=1.2)` = her right half lies closer to the head. `round=0.0045` in `bundle()` = tips like fingertips.
- `build(..., under=(root, middle, tip))` = how light the under sides are painted. 0.86, 0.92, 1.00 for hair that stands off beside the face: in light colours the inside is no dark patch.
- **Headphones and crown on tufts**: `say(out, name, band=[wide, high])`. Without it `tools/pack-folk.mjs` measures the band at the highest tip, and it floats.
- **Far shape**: `far=dict(mantle=dict(inner=(125, 2)))`. It reads tips and gaps of the finished near hair, so near and far are one haircut (the line `far edge` lists angle and height of every corner). `inner` = as far as so many degrees to both sides of the face the inside is drawn in the colour of hair, else a black line stands beside the ears. Where the far head would come through, it is pushed out. A gap that only shows in this list is a hole in the near hair too: look at the nape.

## Hands
From near a hand is made of numbers by the app itself (`js/people/hands.js`). `hands.py` writes only `far_hands.glb`, the hand of somebody far away: a round mitten with a thumb, 63 triangles, in the same place and of the same size as the near one, or it jumps when somebody comes nearer.

## Hats, glasses, pins (`common/part.py`, `common/hat.py`)
| file | what |
|---|---|
| `hats.py` | every day: cap, beret, knitted hat, straw hat, bucket hat |
| `feast.py` | crown, nightcap, wizard's hat |
| `hoods.py` | cat hood, rain hood, space helmet and its glass |
| `headphones.py` | headphones on the ears |
| `glasses.py` | round glasses, star glasses |
| `pins.py` | star pin, bow pin, star earrings |

```
$FF_PYTHON tools/blender/folk/hats.py <folder with the parts> hat_cap      # half a second; without a name: all of the file
```
A part is a list of **sheets**. A sheet is a surface `f(u, v) -> places` with its own painting: `col(q)` says which of the three colours (3 = the fourth one, `rest`), `shade(q)` light and dark (1 = as the colour). `q` knows `u, v`, the place `x, y, z`, `s` = metres along v and `r` = metres from the middle across, so a seam 1.5 mm wide is `- 0.15 * bell(d, 0.0015)`. `near` and `far` are the steps along u and v; `cut` = only this piece of v from afar. The kit finds the outer side, joins the pictures, writes all files.

- **`Rim(front, back, side, size)`** is the edge of a hat: heights at the forehead and behind. `rim.pot(profile([(w, t), ...]))` turns a hat on it: w = 1 is the head at the edge, t = metres above it. `horn()` bends a tip, `bow()`, `woolball()`, `button()`, `on()`, `stars()` are the small things.
- **Hair goes under a hat by itself**: `hat=rim.numbers` in the index line. All hair above the edge is pressed into an egg round the head (`HEAD_EGG`, `ffHat` in `js/people/look.js`, the same rule for the far shape is `underHat`). `size` is how large the egg is: the cloth must lie outside it. A brim that falls down: `low`. A wide brim: a fifth number, how far a tail stays below it (straw hat 0.035, wizard's hat 0.045). Headphones have a negative size: only a strip under the band is pressed. Hoods have a steep plane (slope z above 4): the fringe before it stays free, and a hood that the top has on its back is pressed flat under the worn one (`ffFlat`, for the far shape `flatHood`: change both together). `size + 2` (crown): one can look into it, so the hair under it is pressed flat and not round.
- **What goes by the hair**: `tools/pack-folk.mjs` measures every hair and writes three things into it. `band` = how wide and how high a band goes over it: headphones hang their band on the bone `arch`, the crown hangs on it as a whole and sits higher on fuller hair (`piecesOf` in `js/chibi.js`). `lobe` = for each side how far out, down and forward the star of an earring moves so that it hangs before the locks; where the ear is free it stays under it. `clip` = the places of the pins.
- **How tall**: `tallOf` in `js/chibi.js` = how far the highest hat stands above the hair; the camera of a session (`rateShot` in `js/app/scene3d.js`) keeps the top 12 points below the line under the clock. A new hat needs nothing for it.
- **Glass**: `clear=0, 1 or 2` = this colour is glass; paint it with `glass(alpha)`. Light is added up as light: 1 % is already seen before a dark eye. A part that is all glass is not drawn from afar.
- **Pins** are made round their own point 0 and hang on the bone `clip`. Where that is on each hair, `tools/pack-folk.mjs` works out from the hair (`PINS`: 0 beside the forehead, 1 above the left ear, 2 the same place below a hat; a fourth number turns the pin to the front); `clip=[without a hat, with a hat]`. A new hair needs nothing.
- **Hoods** hang on four arches (`FRONT, MIDDLE, BACK, SEAM`), written for the right side only. The lower edge follows the chest, the rest the head. The cape ends high (y 1.09 in front, 1.097 at the side): longer, and the sleeves come through it at the desk.
- **From afar** a sheet of its own (stripe, band) needs as many steps round as the hat under it, and must lie on the flat faces of its far shape, not on its true curve: else it stands off like a ring.
- **Yellow and gold** get a warm brown shade by themselves (`gold` in `js/people/look.js`), so they do not turn olive.

Look at a new hat on hair 0 and hair 1 from the front, 45 degrees, the side, behind and above, at the desk (`pose=write&notable=1`), far away (`simple=1`), in black and white. Limits: hats 900 near and 120 far, glasses and pins 300 and 60, crown 600; 25 kB.

## Tops by numbers (`common/cloth.py`, `common/knit.py`)
| file | what |
|---|---|
| `top_plain.py` | フーディー: soft, band, hood, pocket, cords |
| `top_gakuran.py` | 学ラン: firm, standing collar, buttons, flaps, shirt cuffs |
| `top_vest.py` | ニットベスト: a V with two coloured lines over a white shirt |
| `top_cardigan.py` | カーディガン: one border from hem to hem round the neck, five wooden buttons, two pockets |
| `top_sweater.py` | ざっくりセーター: a thick plait that stands out, rolled neck, cuffs turned up |
| `top_knit.py` | ケーブルニット (`top_cable` in the catalogue): two small ropes beside a V, lines on neck, cuffs and hem |
| `top_moonknit.py` | 月がらニット: a large moon in front, the Great Bear behind, small stars |
| `top_cathoodie.py` | ねこみみパーカー (`top_hoodie` in the catalogue): two round ears on the hood that lies behind, balls of wool on the cords, a paw print |
| `top_hoodie.py` | 星のパーカー (`top_starhoodie` in the catalogue): wide and soft, a star like a cushion on the breast, one on the back |
| `top_track.py` | ジャージ (`top_jersey` in the catalogue): closed zip, light shoulders with one curved seam |
| `top_street.py` | くろのジャケット: open over a white T-shirt, thin light lines on zip, pockets and back |
| `top_sailor.py` | セーラー服: square collar behind, two lines, a bow |
| `top_tee.py` | シンプルTシャツ (`top_tshirt` in the catalogue): short sleeves that stand away from the arm |
| `top_pajama.py`, `pants_pajama.py` | 星のパジャマ: open collar with piping, stars that lie flat on the cloth |
| `top_smock.py` | えのぐスモック: yoke with gathers, pocket with a brush, dabs of paint; lies on the lap like a skirt |
| `pants.py` | コットンパンツ: patch pockets with round corners, narrower below the knee, hems rolled up once |
| `pants_slacks.py` | 制服スラックス: pressed crease in front and behind, one welt pocket behind, a hem that falls over the shoe |
| `shoe_sneaker.py` | スニーカー: padded edge close round the ankle, toe cap, three laces, small waves, a star at the heel |
| `top_blazer.py` | the school jacket, for bow and tie: one collar round the neck with one white line, a shirt of its own below, star pin, two gold buttons |
| `neck_tie.py` | the tie of the blazer: firm knot, two pairs of slanting stripes |

All tops are cut from one net that was measured on two finished ones, so bags, worn hoods, hair, skirts and chairs fit without further work. About half a second a top. In this order:
1. **The idea**: the outline from three sides, two or three areas of colour, one detail that is still seen when the figure is 100 points high, and one from behind (in a class people see backs).
2. **The cut**: `Top(mix, rows, rings, neck, out, arm)`. mix 0 = slim as the blazer, 1 = wide as the varsity jacket. `rows` = heights from the band to the chest, `rings` = places along the arm (elbow .2003, wrist .392), close together where the outline turns. `out(angle, y)` and `arm(angle, t)` = metres wider than measured; `shaped(...)` makes `out` from a table in millimetres.
3. **The painting**: `shade=` and `col=` are rules for a place `q`: `q.x, q.y, q.z, q.P`, `q.a` = degrees round the sleeve, `q.off` = metres from the armhole, `along(q.P)` = metres down the arm. 1 = as the colour, less = darker. `fold`, `seam`, `ribs`, `arm_folds` are the brushes; the light of the body comes by itself.
4. **The pieces**: hem, cuffs, neck, borders, collar, pockets (lists at the top of both kits).
5. **`save()`**: which word of the closet is colour 0, 1, 2; `rest` = the fourth one, a colour or the word `arms`; `hem` = the ellipse inside which skirt and trousers stay.

A whole pullover (ribbed neck, cuffs and hem in the second colour):
```python
from common.knit import *
neck = lambda a: np.stack([np.sin(np.radians(a)) * .064, round_(a, 1.096, 1.137, 1.148), .0284 - np.cos(np.radians(a)) * .064], 1)
def make(folder):
    top = Top(.8, [.738, .744, .754, .775, .81, .85, .90], [.014, .04, .075, .11, .15, .2003, .24, .285, .31, .328, .34], neck, light=.85, hand=.014)
    roll = neck_roll(foot=(1.090, 1.131, 1.142), high=.030, r=(.0700, .0690, .0635, .0570), col=1)
    body = lambda q: 1 - .2 * np.exp(-np.maximum(q.y - .744, 0) / .006) + beside(q, roll) + seam(q.off - .0016) * (q.off > 0)
    arm = lambda q: 1 - .17 * np.exp(-np.maximum(.338 - along(q.P), 0) / .007) + arm_folds(q, "soft")
    cloth = [top.trunk(.685, shade=body, far=(np.linspace(0, 28, 13), [0, 3, 7, 9, 11, 13, 16])), top.sleeve(shade=arm, far=(np.arange(0, 21, 2), [0, 5, 8, 11]))]
    save(folder, "top_new", cloth + [hem(top, .685, .744, col=1), cuff(.332, .394, col=1), roll], ["cloth", "acc"], hem=dict(y=.69, rx=.12, rz=.098, cz=-.012))
run({"top_new": make})
```

What went wrong until it was right:
- **`y` of `hem=` not below .690** for a short top (a long one: next chapter): the thighs come through a skirt on a chair.
- **A knitted band needs `lap=1`** beside `hem=` in `save()`: on a chair the app lays the whole band on the thighs (`ffBand` in `js/people/look.js`). Without the word its middle turns up and the rest stands inside the thigh. The word also changes the bones that `save()` writes, so build the top again.
- **From chest to arm the bones change over 25 to 30 cm** (`held()` in `cloth.py`), shorter and the sleeve folds over beside the neck; the middle of the breast never goes with an arm. The free edge of an armhole without a sleeve takes its bones from the seam (`armband()` in `knit.py`), not from the air it stands in.
- **What lies on the cloth** (border, button band, label) takes its places from `Skin(top)`. Its corners stand at the heights of the rows of the trunk, else the flat faces of the trunk come through between two of them. Where trunk and hem meet, `Front` takes the cloth that lies further out.
- **A border is one strip.** Two halves that meet behind show a step. `mirrored()` gives one more row beyond the middle, so the light has no line there.
- **The collar of a shirt** ends free in the opening (`LEAF`) or wholly below the border (`TUCKED`). An edge that runs along on top of the border looks torn. The edge of a shirt cuff is made from the knitted one (`peek`): with the middle of the arm it came through below.
- **A button hangs on one place**: all its corners take the bones of its middle, else one is pulled out like a thorn at the desk.
- **Cables are painted**; only the plait in the middle stands out (6 mm). Over a shoulder the pattern is measured along a line that lies on the cloth (`along_cloth`, `track`). Measured by height it is squashed, along a line beside the cloth it gets eyes.
- **One point of the picture is 1.8 to 2 mm.** Lines 3.5 mm and more, small stars 14 mm and more, points of moon and stars soft (`rounded`).
- **Same colours meet**: students choose navy with navy lines and white with a white moon. A dark line is painted a breath lighter than its cloth, a sign gets a fine dark line round it.
- **From afar** a corner has the colour that the picture shows there, so cables and signs give dirty spots. Such a piece gets `far=False` and a calm copy in `only_far()`, a sign `far_sign()`. At the armhole both keep the same corners (sleeve 0, 2, 4 ...; trunk rows n, n + 2, n + 4 ...), else there is a crack.
- **Triangles**: a ring round both sleeves costs 80. Take away first where nobody sees an outline: borders lying flat, small pockets, inner sides.
- **What it reads as**: a star in the mouth of the moon is a flag, two holes in a button are a snout, a moon of few corners is a letter. Look at it small, and ask what else it could be.

Look at a new top beside the hoodie and the blazer from five sides; `pose=write,sit,walk,wave,book`; with headphones on the neck, rucksack, bag, cape, a worn hood, long hair and braids; with skirt and trousers; far away (`simple=1`); in every colour of its palette, black and white. Limits: 3,500 near, 400 far, 55 kB.

## Hoods, jackets and thin clothes (`common/hoods.py`, `common/sewn.py`)
Both kits stand on `cloth.py`: first a top as in the chapter above, then these pieces on it. `Skin(top)` in `sewn.py` is the outside of the trunk as one dense sheet; `lay(P, h)` puts any place on it, `h` metres above the cloth, over the shoulder too. Everything sewn on lies on it.

| file | what |
|---|---|
| `top_varsity.py` | スタジャン: open over a white hoodie, white sleeves from a seam below the shoulder |

| for | take |
|---|---|
| a jacket that stands open | `Front(top, wide, lift)` cuts the trunk open; `.tape()` = half of the zip round the edge, `between()` = the shirt in the opening, `open_collar()` = the collar that ends open |
| a closed zip | `zipper` (painted), `pull` (its tab) |
| signs and small things | `star`, `paw`, `ear`, `pompon`; `Print` with `scatter` for stars or dabs all over the cloth |
| a collar that lies flat | `flat_collar(skin, inner, outer, …)`: sailor square, notch of a pyjama, round collar are only tables of places; `under` paints its shade |
| cuffs, neckband, pocket, scarf | `sewn_cuff`, `rib_neck`, `edge_of_neck`, `pocket`, `scarf` |
| far away | `strip` for a thin line, `spot` for a sign |

What went wrong until it was right:
- **Whatever is sewn on takes the bones of the cloth right below it** (`sewn(top, hem)`, `Under(P)`). With bones of its own it sinks in, or a shirt comes through, as soon as an arm goes forward.
- **Two cloths over each other need 8 to 10 mm** where one hangs free (collar, skirt under a long top): the ink line gets wider in metres the further away the camera is.
- **The edge of the armhole stays where it is.** Trunk and sleeve share its corners (columns 9 and 19 of the net): a rule that moves the front (`ease_front`, `slope`) leaves them alone, else a slit opens at the shoulder.
- **Under a worn hood** everything above y .93 behind (|x| < .15, z > .102) is pressed flat and gets the first colour, so a sign on the back stays below it. A collar without a hood carries `stand=1`.
- **From afar** a corner takes its colour from the picture: keep lines, stars and dabs away from the far rows and columns (`far=`). A line down the middle needs the column 14.25 (`FAR_I`). A collar on a round back needs a far column between its corner and the middle, else its straight edge runs through the cloth.
- **Yellow in the shade looks orange**: that is the light of the app, not the painting.

## Coats and other long clothes (`common/long.py`)
| file | what |
|---|---|
| `top_duffle.py` | ダッフルコート: three toggles, a hood with tartan lining on the back, to the middle of the thigh |
| `top_raincoat.py` | レインコート: a wide bell with four large buttons, collar over a hood, to above the knee |
| `top_space.py`, `pants_space.py` | うちゅうふく: a padded suit in two parts that reads as one; it is short and not laid on the lap |

`outline(table)` = how far a coat stands from the axis at some heights, in millimetres in front, at the side and behind; it is the `out` of `Top(0, …)`. Then `toggle`, `round_button`, `strap`, `fall_collar` with `BackHood`, `tartan`, `gloss`, `neck_ring` (the list stands at the top of the file; the smock and the sleeves of others take pieces from it too).

- **A long top lies on the lap** when its cloth below the waist hangs on the two bones of a skirt: `hang(q, waist)`. The fold is at `y=CREASE` (.710) of `hem=`; at the waist (.738) a skirt comes through in the lap. The word `low` (its real edge + .04) says that it is long: of a skirt below it the app draws only what looks out, and hands on the lap lie higher.
- **What lies on the lap (below y .79) is painted**, never a piece of its own: on a chair all of it is laid on one surface, and two sheets flicker there. Buttons and pockets with a form sit above it.
- **Close it from below** (`closing`): on a chair one looks under the edge.
- **Arms hang further out beside a wide coat** by themselves (`OUT` in `js/chibi.js`, from the word `low` and the width in `hem`). `beside(q)` and `armside(q)` paint the soft shade between arm and coat.
- **A line round the hem** gets too thin far away: `far_band`, `arm_band` are only there from afar.
- `pose=seat,floor,write` with trousers, the pleated and the plain skirt, near and far: that is where a coat goes wrong.

## Trousers, skirts, shoes (`common/below.py`)
| file | what |
|---|---|
| `pants.py`, `pants_slacks.py` | cotton trousers and uniform trousers, see above |
| `pants_denim.py`, `pants_cargo.py`, `pants_shorts.py` | デニム with a broad turned-up hem · カーゴパンツ with pockets at the thigh and gathered hems · ショートパンツ |
| `pants_overall.py` | オーバーオール: bib and straps are made for the middle trunk of `common/straps.py`, the app lays them on the top that is worn |
| `skirt_plain.py`, `legs_stripe.py` | a flared skirt in eleven soft waves, and the leg with a striped knee sock |
| `shoe_boots.py`, `shoe_rainboots.py`, `shoe_slippers.py` | laced boots, rain boots, bear slippers |
| `shoe_socks.py` | feet without shoes, for the room with straw mats |

`Leg(ys, out, hem …)` = the net of the right leg with its half of the hips: `ys` heights from the hem up, `out(a, y)` metres wider than the plain trousers (a = 0 inner side, .25 front, .5 outer seam, .75 behind). `Skirt(ys, wave)`, `Shoe(rows)` = a pile of rings in millimetres, `bare_leg`, `turnup` = a rolled hem that shows its inner side, `stitch` = a sewn line, `leg_folds` with `FOLDS` = the painted folds. Save with **`finish()`**, not `save()`: it also fills the empty places of the picture, else light dots stand along every seam from a few steps away (`pants_pajama.py` and `pants_space.py` stand on the kits for tops and use `save()`).

- **A skirt must keep the round form** of `Skirt`: `ffSkirt` lays it over the lap by that form. A fold stands .010 outside of it and .013 inside at the most; the lower edge stays near `Skirt.LOW` (.452, to the knee). It is closed from below, the ring inside begins at the hem.
- **The seat of trousers is one closed piece** with one seam, no lobe and no slit: people see it at every step in the town.
- **Long trousers and boots**: `into=` in `finish()` is the height of the edge of a boot, legs go in. `over=` (laced boots, .05) lets long trousers hang over it. Hems lower than .055 behind cut a laced boot open.
- **`amounts(…)`** mixes a paler tone of the chosen colour (washed denim, the inner side of a hem). The app draws the edges of the picture sharper (power 2.6): half an amount in a far shape vanishes, take full colours there.
- **A row of small waves, never one long one** at the side of a shoe, never three stripes: these are signs of makers.

Limits: trousers and skirts 1,500 near and 200 far, legs 650 and 100, shoes 1,050 and 120.

## Things on the back and in the hand (`common/straps.py`)
| file | what |
|---|---|
| `bags.py` | satchel, rucksack, frog, oxygen pack |
| `wings.py` | small wings, cape with stars |
| `inhand.py` | book, notebook, mug, brush, pencil, cards on a ring |

- **Straps lie on every top by themselves.** A strap is made on a middle trunk (`BODY` in `common/straps.py`, the same numbers in `js/people/straps.js`). When somebody puts it on, the app measures the trunk of the top once (without sleeves, straight over the gap of an open jacket, below a hood) and moves every corner by the difference; what stands far out from the back (the bag, from 6.5 cm on) goes as one piece. Every corner of a strap also takes the bones and weights of the cloth right below it (`to.bones`), so the cloth cannot come through when an arm goes forward. A new top needs nothing. `strap(points, wide, thick)` follows a line of rough places, `strap_way()` is the line of all rucksacks, `lay(t, s, d)` is a place on the cloth. Where a strap bends (over the shoulder, round the side) it needs a corner every 3 cm and 3 mm of `lift`, else the cloth comes through between two corners; `near=(3, n)` is flat on top and gives a third more steps for the same triangles. `lift` may be a rule of the way (0 at the bag, 1 in front): high over the shoulder blade, low towards the side. In front the line must run on in one soft bend round the side (about y .81): a strap that turns there shows its narrow side and looks torn.
- **From afar** a strap is one flat band 1.3 cm above the cloth (`high`), with corners at the places `far` (`AFAR`). Give the simple shape what one knows the thing by: the star of the rucksack, eyes and mouth of the frog, collar and golden hem of the cape. `farf` is another surface, `near=None` a sheet that is only there from afar. Look at both side by side at 80 points a metre.
- **A hood** (more than 2 cm of cloth behind the neck) hides the upper end of every strap, behind and in front; a padded shoulder does not count as one. The limits stand in `trunk()` in `js/people/straps.js`. What lies below a hood is pressed to a third of its height. Close to the neck (steeper than 62 degrees seen from y .95) the hood lies on the shoulder itself: there is no room for a hose, lead it over the strap.
- **Long hair falls over it.** Hair inside a bag is laid upon it (`overThing`), gaps up to 45 degrees are bridged, above the bag it comes out slowly. A new hair needs nothing.
- **`Bag(w, h, y0, deep, top, low, ...)`** is a soft bag against the back: `f` all of it, `lid()`, `spot(a, b)` a flat place for a `button()`. `arc()` is a handle or a pipe.
- Words in the index line: `free=1` wings, they are not covered by hair but stand on it, only their straps stay on the cloth; `hang=SHELL` a cape: the table of the middle shoulders **with arms** it is made for (a row for every 15 degrees up from y .95, a column for every 15 degrees round). The app measures the worn top with its upper arms too and moves the collar by the difference; cloth and lining below y .95 hang as one piece; `pose="book"` or another name from `js/people/poses.js` = how somebody stands who holds it, `curl` = how far the right hand closes round it (.32 loose, 1.3 a fist). A satchel is held by its strap (pose `sling`), nobody puts the hands behind the back who has something there (`restOf`), whoever walks keeps in the arms what is there (`carry`).
- **On a chair** the seat is at y .59 and the back rest at z .24 (measures of somebody who stands): nothing lower than .60, nothing further behind than .23, after it has moved out for a thick jacket. Things in the hand are not drawn there, and not from afar.
- **In the hand** a thing is made round its own point 0 and hangs on the bone `hold`: `ff_level` stands upright whatever the arm does, `ff_grip` lies in the fist, `ff_pen` between thumb and first finger (the top of `inhand.py` says where x, y, z go). Look from the inside too: the thumb must lie on it and the fingers come round from behind.
- **A cape** has to be known from the front: a round collar over both shoulders with one clasp at the throat, and cloth 4 to 6 cm wider than arms and hips. Before the armpit the collar is cut out: when somebody writes, the sleeve is there. Its lining is a darker tone of the same colour.
- **Which side is out** (`out`): a sheet that is inside out is always drawn in the shade. White wings were grey-blue for this reason.
- Pictures with a face or a star need a flat sheet: on `button()` and `turned()` the painting is bent round the middle.
- Cloth and lining need the same steps and .0045 between them, else one comes through the other.

Look at a new thing with hair 1, 2 and 11 on the blazer and the varsity jacket from the front, the side, 45 degrees behind and behind; `pose=rest,write,seat,walk&chair=grand`; `simple=1`. Limits: bags 900 and 120, wings and cape 1,200 and 150, in the hand 300 and 60 (6 are enough: they carry the words); 25 kB.
