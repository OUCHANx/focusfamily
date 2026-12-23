# Focusfamily design rules

Read this before changing anything people see. CLAUDE.md has the product rules; this file has the look.

## The idea
A small night town where people sit down and focus together. The 3D town is the star of every screen; panels, bars and cards stay calm around it. Cute and toy-like (chunky, rounded, soft), never realistic, never copied from Animal Crossing or Focustown.

No motto under the name, no desk lamps and no floor lamps in the study rooms: the person dropped them on 2026-12-22, do not bring them back. A person's state shows as the dot on their name tag (orange focusing, green on a break, purple solo card).

## Look: cozy paper (2026-12-01)
All UI is cream paper with brown ink over the night-town 3D, built token → component → block → screen (see research_notes/ui/focustown-tobimori-ui.md and the BONO video notes):
- Surfaces `--panel`/`--card` cream, text `--ink` dark brown (never black), rims `--edge` brown 2–2.5px, a solid `--ledge` under every raised thing (buttons press down 3px).
- One primary per view: orange `--lamp` with a dark-orange ledge; everything else is a cream button with a brown rim. On every screen that is はじめる in the middle of the bottom bar; while an open panel has an orange button of its own, the middle one turns cream (`Bar.quiet`). What is chosen (tabs, chips) is cream with a 2.5px `--ink` rim and bold ink letters; a status is a cream pill with a coloured dot; titles are ink. Only switches stay orange when on.
- Bottom bar is a rounded paper tray; 3D name tags are small paper labels; toasts, hints and the coach are the same speech bubble; one message at a time, and while a session runs only messages about it.
- The UI is paper at every hour; the 3D world follows the student's own clock: 朝 5–9, 昼 9–16, 夕方 16–18, 夜 18–5. All its colours and lights come from the one table `GRADE` in index.html (town, My Home, every window, the roof terrace, the greenhouse). Night is the main mood: a blue hour, ground blue-green and at least a third darker than by day, cool moonlight, and only windows and street lights are warm. Faces stay readable (at least 60 % of the brightness of the day). The night train, the observatory and the late-night study hall are always at night, as their names say.
- Light on the ground is a soft pool (`pools`, `poolMat`): brightest and a little warmer in the middle, no edge, under street lights, doors and lit windows, gone by day. No hard discs, and no new lamp objects.

## Colour (CSS variables in :root)
- Night: `--bg` #1d1530, panels `--panel`, chips `--chip`, lines `--line`
- Text: `--ink` (main), `--soft` (secondary)
- Accent (the tokens keep the name lamp): `--lamp` #ff9a4a for actions only (one main button per view), `--lamp2` #ffc46b for meters and progress, `--wax` #ffe2a8 for highlighted numbers, `--gold` #f2c14e only for premium/crowns
- `--stamp` #b8402c: only the stamp of a reached goal
- States: `--green` break/open, `--purple` solo card, `--pink` cosmetics only, `--danger` destructive (remove, block, delete)
- 3D world: every plain material snaps to the 24-colour palette `PAL` in index.html (woods, creams, stones, greens, night blues, brick reds, pinks, warm golds, one purple). Add a colour to `PAL` rather than inventing one per object.

## Type
- Zen Maru Gothic for everything. Sizes only from `--fs-1`…`--fs-7` (12/13/15/17/20/26/34; nothing under 12px) plus the big timer digits.
- Numbers that change (timer, wallet, counts) use tabular numerals; counts roll to their new value instead of jumping.
- Japanese only on screen; the one English word allowed is Focusfamily.

## Shape
- Corner radii: `--r-s` 8, `--r-m` 14, `--r-l` 22, `--r-pill`. Small controls use s/m, panels and cards l, chips and tags pill.
- Icons: soft-clay picture icons made with Higgsfield (`assets/ui/*.webp`, one style sheet, cut with `tools/ui/cut_sheet.py`), drawn through `ic()`; the drawn `ICONS` line set stays for plain controls (menu "more") and as the fallback. No emoji as interface icons. Effects (`assets/ui/fx/`) only at reward moments, one per screen, none when motion is reduced.
- 3D: no sharp boxes (`box()` is rounded), soft contact shadows under things that stand on the floor, chunky proportions. Corners are softly darker (baked shade, never below 55 % of the colour). Chairs have the colour of their room, never of a state: a free seat is a pale ring on the floor while the student is choosing, the chosen one an orange ring. Hats sit on the hair of whoever wears them. Everything people wear is matte (roughness 0.7 or more). New shapes are modelled in Blender by script (`tools/blender/*.py` → `assets/*.glb`) and must keep a code fallback.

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
