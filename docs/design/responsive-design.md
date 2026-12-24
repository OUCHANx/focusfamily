# Responsive design

Test widths: **320, 375, 390, 768, 1024, 1280, 1440, 1920** (`node tools/audit.mjs`).

## Rules
1. No horizontal scroll at any width (except the header nav, which scrolls on purpose with a fade).
2. The bottom bar fits at 320: on ≤ 600px it spans the width (`left/right: --space-2`), buttons share space equally (`flex:1`), labels 12px.
3. Floating panels end above the bar (`bottom: --bar-gap`). On phones they become bottom sheets with a grab handle, max 62% of the height, internal scroll.
4. The More drawer and the timer card never overlap the bar.
   The timer panel is a bottom sheet when the screen is up to 600px wide **or** lower than 500px (`PHONE` in index.html, same media query in the CSS): at most 70% of the height, a grab handle on top (drag down closes the setup or folds a running timer), timer first and seat second, and the action row (はじめる) pinned at its bottom edge. Chat, speaker and the profile card never share the screen with it. `node tools/sessiontest.mjs` fails when はじめる cannot be tapped at 390x844, 390x664, 360x640, 320x568 or 844x390.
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
| 320–600 | full 3D, chips top, bar full width, panels as bottom sheets | 3D, timer as bottom sheet, can fold | one column |
| 601–900 | full 3D, panels float left/right | stage above panel | one column |
| 901–1440 | full 3D, panels float | 3D with timer card left | one/two columns |
| 1920 | same, panels don't grow | same | max 1100px centred |
