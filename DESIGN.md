# Focusfamily design rules

Read this before changing anything people see. CLAUDE.md has the product rules; this file has the look.

## The idea
A small town like a picture from a bright anime storybook, where people sit down and focus together. The 3D town is the star of every screen; panels, bars and cards stay calm around it. Cute and toy-like (chunky, rounded, soft), never realistic, never copied from Animal Crossing or Focustown.

No motto under the name, no desk lamps and no floor lamps in the study rooms: the person dropped them on 2026-12-22, do not bring them back. A person's state shows as the dot on their name tag (orange focusing, green on a break, purple solo card).

## Look: cozy paper (2026-12-01)
All UI is cream paper with brown ink over the night-town 3D, built token → component → block → screen (see research_notes/ui/focustown-tobimori-ui.md and the BONO video notes):
- Surfaces `--panel`/`--card` cream, text `--ink` dark brown (never black), rims `--edge` brown 2–2.5px, a solid `--ledge` under every raised thing (buttons press down 3px).
- One primary per view: orange `--lamp` with a dark-orange ledge; everything else is a cream button with a brown rim. On every screen that is はじめる in the middle of the bottom bar; while an open panel has an orange button of its own, the middle one turns cream (`Bar.quiet`). What is chosen (tabs, chips) is cream with a 2.5px `--ink` rim and bold ink letters; a status is a cream pill with a coloured dot; titles are ink. Only switches stay orange when on.
- Bottom bar is a rounded paper tray; 3D name tags are small paper labels; toasts, hints and the coach are the same speech bubble; one message at a time, and while a session runs only messages about it.
- The UI is paper at every hour; the 3D world follows the student's own clock: 朝 5–9, 昼 9–16, 夕方 16–18, 夜 18–5. All its colours and lights come from the one table `GRADE` in index.html (town, My Home, every window, the roof terrace, the greenhouse). By day clear true colours, a sky of deep blue with heaped white clouds, a short clean edge between light and a blue-violet shade; in the evening gold and pink, and the lawn stays green; at night deep blue, with warm yellow windows, halos and pools of light. Faces stay readable (at least 60 % of the brightness of the day). The night train, the observatory and the late-night study hall are always at night, as their names say.
- Light on the ground is a soft pool (`pools`, `poolMat`): brightest and a little warmer in the middle, no edge, under street lights, doors and lit windows, gone by day. No hard discs, and no new lamp objects.

## Colour (CSS variables in :root)
- Night: `--bg` #1d1530, panels `--panel`, chips `--chip`, lines `--line`
- Text: `--ink` (main), `--soft` (secondary)
- Accent (the tokens keep the name lamp): `--lamp` #ff9a4a for actions only (one main button per view), `--lamp2` #ffc46b for meters and progress, `--wax` #ffe2a8 for highlighted numbers, `--gold` #f2c14e only for premium/crowns
- `--stamp` #b8402c: only the stamp of a reached goal
- States: `--green` break/open, `--purple` solo card, `--pink` cosmetics only, `--danger` destructive (remove, block, delete)
- The town: colours by name from the palette in `js/world.js` (clear, never greyed), patterns computed, no pictures. Shapes are toys: large, round, one big sign per house, one idea each. Seasons come with the date and stay quiet (`docs/design/3d-budget.md`). A new thing for the town is a script in `tools/blender/town/` and wears that palette.
- Rooms and My Home: every plain material snaps to the palette `PAL` in index.html, the colours `K` of `js/paint.js` (woods, creams, stones, greens, night blues, brick reds, pinks, warm golds, one purple). Add a colour to `PAL` rather than inventing one per object.

### A palette card for every room
Three base colours for the large surfaces, one accent for small things (at most a tenth of the picture), one colour of the light. Something new in a room takes a colour of its card or a wood or plant colour from `PAL`; a second loud colour does not belong there. The people, their clothes and their books may have any colour: they are what one should look at.

| Room | Base colours | Accent | Light |
|---|---|---|---|
| 中央図書館 `grand` | honey parquet #f1c994, white pillars #fff6e6, sea green #2fa7a8 (runner, desk leather) | coral #ff8d6e (seats) | #ffeccb, the sun through the tall windows |
| 放課後の教室 `class` | light oak #f0c48e, cream wall #fff1d8, mint panels #a5e0c2 | sky blue doors #7fb2ec | #ffeccb, low from the window side |
| カフェ・ブルーム `bloom` | rose #ffe4ea, floor #fff6ec with #ffd9df, mint #9fe0c0 | coral pink #f77f9f | #ffdfa8, a soft morning through round windows |
| 夜行列車ほしぞら号 `train` | night blue #4a5cb4, cream with stars #fff0d2, warm wood #e0ac78 | red runner #f27a6c | #ffd9a8, globes under the ceiling; blue windows |
| カフェ・よあけ `cafe` | cream wall #fff0d8 with bricks #f6b999, teal #35b3c2, oak #eec191 | coral #ff8d6e | #ffeccb by day, #ffd9a8 from the hanging lamps |
| 大灯台の展望室 `light` | white #fff4e6, sky blue #7cc4ee, light oak #f1cc9a | coral roof and rail #ff8d6e | #ffeccb, the sea all around |
| 天文台 `obs` | lilac #d3c2ff, night blue #6f78d4, white #ffffff | gold stars #ffe9a8 | #ffd9a8 from the middle, blue from outside |
| 温室 `green` | cream #fff3df and peach #f7c3a2 tiles, white iron #ffffff, fresh leaves #6cc65f | yellow and pink flowers #ffd35c | #ffeccb, noon through glass |
| 和の自習室 `wa` | fresh straw #e3e6a8, warm white #fff0dc, light wood #e6bd8a | one red doll #ea5463, blue cushions, quiet green-brown seams #b3b283 | #fffdf6 through the paper, at night #ffd9a4 |
| 屋上テラス `roof` | light deck #f0cd9c, white #fffaf0, sky blue #5f7fc0 | yellow seats #ffd35c | #ffeccb, at night the bulbs #ffd9a8 |
| 深夜の自習室 `night` | violet #7d74d2, lilac with stars #c3b6f0, warm desks #e0ac78 | gold #ffe08a | #ffd9a8, rings under the ceiling; the lit town in the window |

- Every room is a page of the same bright picture book: two or three clear leading colours that match its house in the town, white that stays white, light warm wood, fresh leaves. The shade is coloured (lilac, blue, rose), never grey and never brown.
- Large surfaces get a computed pattern (`paint(kind, …)`, `WM()` for wood; `js/paint.js`): boards, parquet, tiles, bricks, straw mats, stars, dots. No picture files for them, joints of two shades of the same colour, and the pattern fades out before it could flicker.
- Plants are heaps of leaves or flat fans of long leaves (`heap()`, `plant()`), in two or three greens, with a few flowers; never round balls on a stick alone.
- The same light everywhere (`GRADE.room`): one main light with a direction, a coloured sky light, lamps as accents. Evening is golden with violet shade, night is blue with lit lamps; a room is never so dark that one cannot read its colours.
- The creator and the closet use `previewLight` (soft from the front, on a small round stand) before the pastel background `--figure`.
- Furniture of the rooms comes from one kit (`tools/blender/props.py` → `props.glb`): `top`, `legs`, `trestle`, `foot`, `counter`, `frame`, `cushion` and `board`. In the app `piece(name, w, h, d, …)`, `table()`, `deskEach()` and `counterAt()` pull a part to its size without stretching the round corners. Do not build a new desk, bench or counter from sharp boxes.
- Chairs come from `js/chairs.js`: one family with rounded legs, a cushion with piping and a back that belongs to the room (a book in the library, a star on the steel chair of the classroom, hearts and spindles in the cafés, a life belt in the lighthouse, a moon in the observatory, an armchair that goes around the shoulders in the night hall). One mesh for each kind, about 650 to 950 triangles, drawn once for all seats. The height of the seat (0.505 m) and the bar for the feet stay.
- At my own place lie an open notebook, a pencil case and a cup, also while I rest; books have clear, light covers.
- People at a desk do things (`doing()`): write line by line, turn a page, look up, sip, nod, stretch; every person has a time of their own. The camera of a seat shows my face turned by about 30 degrees where there is room, otherwise it looks from high over my shoulder (the back of the head at most 15 % of the picture); what is nearer than 1 m to the lens is not drawn (`veil()`).
- The furniture and plants from KayKit are pulled towards `PAL` when their file is built (`tint()` in tools/blender/kaykit.py). The app only lifts their dark browns, in one place (`kaykitParts`); the cactus stands in the rooms are plants of our own.
- 和の自習室: people sit on the floor, on flat chairs without legs at low tables (`SINK` in index.html moves tables, people and cameras of the seats down together; the pose is `floor` in `js/people/poses.js`). In front two doors stand open to a garden with a pond, a pine and a maple, painted anew when the light changes. It has no lanterns: by day the light comes through the paper of the shoji with the shade of the bamboo on it, at night from the walkway behind them.
- 天文台: the telescope stands in the middle on a fork and looks up at the stars, beside it a small table with a star map; every two neighbours share a table, in two rings around it.
- The pictures of the rooms on their cards are photographs of the real rooms (`node tools/ui/room_cards.mjs`), each at the hour that suits it. Take them again when a room changes.
- 深夜の自習室 is the calm room of the serious ones, not an office: no white desks, no plain colours on the partitions, a window with the lit town, rings of light under the ceiling, no lamps on the desks.
- The 灯り精 on my desk (`sprShape`) is a small figure with a face, one more thing about it in every stage (たね火: a tuft of fire, ほたる: wings, ろうそく: a flame, ランタン: cap and handle, 灯台: a roof). It is matte, stands beside the book and looks at the student; its shine is soft and weak, strongest at night. It must never look like a lamp.

## Type
- One family, "FF Maru" (M PLUS Rounded 1c with the round figures of Nunito; rare signs from Zen Maru Gothic). Sizes, weights, lines and distances only from tokens; which role takes which, and why: `docs/design/typography.md`. Nothing under 12px.
- Numbers that change (timer, wallet, counts) use tabular numerals; counts roll to their new value instead of jumping.
- Japanese only on screen; the one English word allowed is Focusfamily.

## Shape
- Corner radii: `--r-s` 8, `--r-m` 14, `--r-l` 22, `--r-pill`. Small controls use s/m, panels and cards l, chips and tags pill.
- Icons: soft-clay picture icons made with Higgsfield (`assets/ui/*.webp`, one style sheet, cut with `tools/ui/cut_sheet.py`), drawn through `ic()`; the drawn `ICONS` line set stays for plain controls (menu "more") and as the fallback. No emoji as interface icons. Effects (`assets/ui/fx/`) only at reward moments, one per screen, none when motion is reduced.
- 3D: no sharp boxes (`box()` is rounded), soft contact shadows under things that stand on the floor, chunky proportions. Corners are softly darker (baked shade, never below 55 % of the colour). Chairs have the colour of their room, never of a state: a free seat is a pale ring on the floor (behind partitions around the back of the chair) while the student is choosing, the chosen one an orange ring. Glasses never cover the eyes. Hats sit on the hair of whoever wears them. Everything people wear is matte (roughness 0.7 or more). New shapes are modelled in Blender by script (`tools/blender/*.py` → `assets/*.glb`) and must keep a code fallback.

## Space, depth, layers
- Spacing `--space-1…8` (4/8/12/16/24/32/48/64): more space between groups than inside them.
- Shadows `--sh-1…4`, neutral and two-part; coloured glow only on lights.
- Layers `--z-stage/hud/tools/bar/panel/toast/travel/alert/sleep` (1/5/6/7/8/9/20/30/50).
- Touch targets 44px; bottom bar fits at 320px; panels end above it (`--bar-gap`).
- Full tables in `docs/design/design-system.md`.

## Motion
- One standout moment per screen: the reward card's glow lighting up, the building-unlock line, the hop when a session ends. Don't add glows or bounces elsewhere.
- Motion answers the person: panels open with a short pop (~200 ms), toasts slide in (~220 ms) and stay long enough to read (2.2 s + 70 ms per character, up to 6 s, held while touched).
- Characters always feel alive but quiet: blink, breathe, write while focusing, lean back on a break.
- Everything respects `prefers-reduced-motion` (REDUCED / REDUCED_UI flags): no camera glides, no globe spin, no rolling numbers, no character life.

## Layout
- One bottom bar everywhere (town, rooms, マイホーム, pages): 町 · きろく · はじめる · 友だち · その他. The middle button is larger and is the next step: はじめる, the time that is left, 再開する, つづける. その他 is one sheet with three groups of picture tiles and, when the operator has written news, one line お知らせ on top (dot until it was read); nothing else.
- Town: full-screen 3D; place chip (with the days until the exam) + wallet top left, speaker top right, 「つづきから」 (last room, subject, minutes: one tap to a running timer) above the bar once somebody has studied.
- Study rooms: one chip top left (room, people below it, never cut), chat and the one view button (席 → 全体 → 歩く) top right, 「英語・25分 かえる」 above the bar, nothing else. No wallet, no speaker, no second way out. 席を立つ stands in the timer sheet and on the own name tag.
- While a session runs (`Calm`): one block of light letters on a soft night shade at the top of the picture: 集中中, the time in large digits, subject and to-do, a thin line, 「この部屋で◯人が集中中」 (real people only). No paper, no rim, nothing to press on it. Bar, chips, name tags and the row 一時停止 · おわる · やること above the bar go 4 s after the last touch and come back with a tap, a key or the mouse; the first tap presses nothing. Of messages only the end is shown (a pause stands under the time and is read aloud), no quest dot, no way to change the seat.
- After 60 s without a touch (`Dim`, setting 画面を暗くする): the last picture of the room stays at low light with the same block on it; nothing is drawn. True black only for those who choose もっと暗く.
- The seat view shows people: 自動 takes the shot of a small set with other students or a window in view (`rateShot`), never one where a wall or the back of the own head fills more than 40% of the picture, and it does not move while somebody is focusing (only when everybody in it has left).
- The summary of the town or the room stands on top of the list of places (tap the place chip).
- Pages: one row of 56px with back and title; no second navigation.
- PC from 1024px: 72px bar buttons with 14px labels, 44px chips, the friends list as a column on the right.
- Phones: sheets come from the bottom with a grab handle and close by dragging down; nothing may cover the bottom bar.
- Empty states say the next step with one button.

## Checking
Run `node tools/audit.mjs` (17 screens × 8 widths: contrast, tap sizes, overflow, overlap) and walk `docs/design/ui-audit-checklist.md` for UI changes.
Run the `focusfamily-check` skill before every PR and look at the screenshots (also `tools/portrait.mjs` for character close-ups, `tools/townshot.mjs` for buildings, `tools/walktest.mjs` for walking in and sitting).
