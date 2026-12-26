# Responsive design

Test widths: **320, 375, 390, 768, 1024, 1280, 1440, 1920** (`node tools/audit.mjs`).

## Rules
0. A condition uses a number from the list `BORDERS` at the top of `js/app/app.css`, written as it stands there (`node tools/csscheck.mjs`).
1. No horizontal scroll at any width.
2. The bottom bar (`.menu` in `.over`, over every page and the 3D view) fits at 320: up to `--sheet-w` it spans the width, five columns with a wider middle one, labels 12px; from 1024px 72px columns with 14px labels.
3. Floating panels end above the bar (`bottom: --bar-gap`). On phones they become bottom sheets with a grab handle, max 62% of the height, internal scroll.
4. その他, 友だち and the timer card never overlap the bar; an open sheet takes the room of the row above it (`#sessBar`).
   From 1024px 友だち is a column of its own (`--dock-w`, `body.dock-fr`): the 3D view, the bar and the pages give it room, and it stays open. While a session runs it lies over the picture and goes and comes with the buttons. The block of a running session (`#fview`) stands at the top centre at every width, digits 56–76px: up to 600px below the chips over the full width, above that beside them on a round shade, on a phone held sideways (lower than 500px) as a column on the left with the picture on the right. The camera aims at the part that stays free (`freeRect`, `offCentre`).
   全体 turns the room so that it fills the part of the screen between the chips and the bar (on a phone its long side runs down the screen).
   The timer panel is a bottom sheet when the screen is up to 600px wide **or** lower than 500px (`PHONE` in js/app/base.js, same media query in the CSS): at most 70% of the height, a grab handle on top (drag down closes the setup or folds a running timer), timer first and seat second, and the action row (はじめる) pinned at its bottom edge. Chat, speaker and the profile card never share the screen with it. `node tools/sessiontest.mjs` fails when はじめる cannot be tapped at 390x844, 390x664, 360x640, 320x568 or 844x390.
   The reward card and the break-end invitation keep their two buttons and ✕ in view on every screen; only the words between them scroll (`.rbody`; picture and buttons keep their size).
5. A message (`.bubble`) is at most `100vw - 24px` wide and closes around its balanced lines. `Slot.find` puts it in the lowest free place: above the bottom and session bar, above an open sheet, never over something that can be pressed.
6. Desktop is not a stretched phone: panels keep their max widths, the 3D view fills the rest.
7. Use `svh/dvh` for heights that depend on the viewport; account for `env(safe-area-inset-*)`.
8. Inputs ≥ 16px on phones; the virtual keyboard must not hide the focused input (sheets scroll).
9. Touch layouts (`pointer:coarse`) get 44px targets even on large tablets.
10. Text pages (records, exam, settings) max 1100px wide; two columns from 1000px.

## Layout per width
| Width | Town | Room | Pages |
|---|---|---|---|
| 320–600 | full 3D, chips top, bar full width, panels as bottom sheets | 3D, timer as bottom sheet; running: the block below the chips | one column |
| 601–900 | full 3D, panels float left/right | stage above panel | one column |
| 901–1023 | full 3D, panels float | 3D with timer card right; running: the block at the top centre | one/two columns |
| 1024–1440 | full 3D, panels float, 72px bar, friends as a column | the same | one/two columns |
| 1920 | same, panels don't grow | same | max 1100px centred |
