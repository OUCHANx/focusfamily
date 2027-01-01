# Design system: tokens

All tokens live in `:root` of `js/app/app.css`; the evening set in `:root[data-night]`, the colour sets in `:root[data-theme=…]`. Use the token, never a raw value: `node tools/csscheck.mjs` (one of the quick checks) finds raw colours, shadows, layers, sizes in px, widths that are not in the list and `!important` without a reason. If no token fits, add one here and in `:root` in the same PR: one for a meaning, not one for a value. The pages beside the app and `admin.html` get the same values from `tools/pages.mjs`.

## Colour
Ink on white paper, one accent, and yellow for light. The four 画面の色 (そら, さくら, ラベンダー, ミント) and the evening change these values and nothing else; the table shows そら.

| Token | Day | Evening | Use |
|---|---|---|---|
| `--bg`, `--card`, `--panel`, `--chip` | #fff | #11173a, the others #171e49 | page; sheets, signs, fields |
| `--card2` | #eff1f8 | #242d63 | pale ground of tiles, `.btn.soft`, quotes |
| `--ink` / `--soft` | #1a2148 / #565f85 | #f4f2ea / #bcc4e8 | words / second words |
| `--line` / `--edge` / `--off` | #dadeec / #c0c7de / #878fb0 | #343e78 / #5a65a3 / #7c87bd | line between groups / rim of a thing in rest / rim of a field, a switch that is off |
| `--go`, `--on-go` | #1f2b6b, #fff | #f4f2ea, #171e49 | the ink accent: outline of a button, chosen chip, message, line under a tab |
| `--accent2`, `--wax` | #2a3a8f | #a9c4ff | focus and progress; links and `.btn.quiet` |
| `--pick`, `--pick-edge`, `--pick-ink`, `--press` | #dfe5fb, #1a2148 … | #3b478c, #f4f2ea … | the chosen row or picture (never yellow); while it is pressed |
| `--sun` = `--lit` = `--star`, `--on-lit` | #ffc93c, #1a2148 | the same, #171e49 | **light**: a lit window, the star of あかり, the one main button. Nothing else is yellow |
| `--wall`, `--unlit` | #141a40, #4a58a6 | #0a0e29, #4a569e | the dark ground under windows, in the evening the houses too; a dark window |
| `--sky1` … `--sky5` | #a9d3f7 … #f7fbff | #141b4a … #94669c | the five bands of the sky; `--on-sky`, `--on-sky-soft` are the words on them |
| `--sign`, `--sign-ink`, `--sign-soft`, `--sign-line` | `--card`, `--ink` … | `--wall`, `--fv-ink` … | what lies over the 3D picture |
| `--hs-wall`, `--hs-1` … `--hs-4`, `--hs-rim`, `--hs-off` | #ffe3c4, `--sc-teal` `--sc-red` `--sc-pink` `--sc-blue`, #c8502f, `--house-off` | `--wall`, no rim, `--unlit` | the drawn houses, the lighthouse and the street of `js/scene.js`: wall, roofs, the warm frame of every window, lit or not |
| `--hs-land`, `--hs-day`, `--hs-now`, `--hs-now-ink` | `--sc-grass`, `--ink`, `--go`, `--on-go` | `--wall`, `--fv-soft`, `--fv-ink`, `--sky` | the ground under them, the days of the week on it, the sign of today |
| `--house`, `--house-roof`, `--house-off` | `--go`, `--hs-2`, #8b97cf | `--unlit`, `--unlit`, `--wall` | the little house of the goal: small on a white sign, so its walls stay dark by day |
| `--stamp` | #c62828 | #ff938a | はなまる and できた; nothing else |
| `--danger` / `--red`, `--on-red` | #c92a45 / #cf3249, #fff | #ffb7c2 / the same | red words / the last question before deleting |
| `--st-focus`, `--st-on` | #ff7f5f, #3cbf8f | the same | dots of a person, always with words |
| `--mint…`, `--green`, `--purple`, `--pink`, `--gold` | | | break and done, small words of state, colours of the clock figures |
| `--sc-…` | 11 colours | 11 colours | roofs of the drawn street (`js/scene.js`), land and paths of the round map |
| `--fv-…`, `--ck-…` | | | light words on `--wall`; colours of the clock figures |
| `--shade`, `--veil`, `--veil-2` | 38,48,95 | 4,6,22 | colour of every soft shadow as numbers for `rgba()`; the page behind an open sheet, behind the book |
| `--stick…`, `--dark`, `--dark-full`, `--clock-wall`, `--code-paper`, `--any-colour`, `--knob` | | | single things: stick for walking, the dark screen, the wall behind the clock figures to choose, paper of a camera code, a colour of one's own, knob of a switch |

Contrast: `--ink` and `--soft` hold 4.5:1 on `--bg`, `--card` and `--card2` in every set. Yellow on white has 1.5:1: never words, lines or a ring in it; a lit window stands on `--wall`, the star beside its number. 3D colours come from `PAL` (`K` in `js/paint.js`) and the palette of `js/world.js`.

**Why yellow is only light.** The first look had lamp yellow as its main colour, on cream paper with wood; it went on 24 December, when the person asked for a new design of everything, and white cards with a blue button came. Lamp yellow as the main colour, cream paper and wood stay away. Yellow came back on 31 December in one role: a window that is lit by study, the star, and the one action that lights the next window. Whoever uses it for a frame, a ground, a chip or a second button takes that meaning away.

## Type
| Token | px | Use |
|---|---|---|
| `--fs-0` | 12 | only labels of その他 below 375px |
| `--fs-1` | 13 | labels under icons, second line of a chip |
| `--fs-2` | 14 | small text, meta, tags |
| `--fs-3` | 16 | body, buttons, fields |
| `--fs-4` | 18 | card headings, big buttons |
| `--fs-5` | 20 | headings in a page |
| `--fs-title` | 30 | titles of pages and sheets (`--title`, "FF Daimei") |
| `--fs-6` | 26 | names of places, second key numbers |
| `--fs-7` / `--fs-8` | 36 / 44 | key numbers / reward |
| `--fs-clock-card` | 48 | the time on a small sheet; the running session has 56, with hours 48, from 600 px 72 |

Bar: `--bar-go` (its middle column), `--bar-gap` (66 px and the safe area: where sheets end above it), `--dock-w` 372 (friends column on a PC).

The sizes stand in rem (16px = 1rem) and follow the setting of the browser up to 20px. The table of roles, the reasons and the build of the files: `typography.md`.

- Families: "FF Maru" (`--font`) for everything, "FF Daimei" (`--title`) only for titles of pages and sheets, chapters and names of places from 24 px up; our own files (`tools/fonts.py`, `tools/titlefont.py`). Weights: `--fw-text` 500, `--fw-strong` 700, `--fw-title` 800 (evening 700; only from 18px), `--fw-clock` 800. No other weight exists.
- Line height: `--lh-one` 1 (clock), `--lh-num` 1.2 (numbers, chips), `--lh-tight` 1.35 (headings, buttons), `--lh-small` 1.5 (notes), `--lh-body` 1.7 (sentences), `--lh-story` 1.9 (the book).
- Distance: `--ls-text` .02em (evening .03em) on everything, `--ls-num` 0 for numbers, `--ls-label` .04em in the bar, `--ls-code` .12em for codes. Never negative.
- Numbers that change: `font-variant-numeric: tabular-nums`.
- Form inputs on phones: 16px minimum (iOS zoom).

## Spacing (4px base, steps ≥ 25% apart)
`--space-1` 4 · `--space-2` 8 · `--space-3` 12 · `--space-4` 16 · `--space-5` 24 · `--space-6` 32 · `--space-7` 48 · `--space-8` 64
- Inside a control: 1–3. Inside a group: 2–3. Between groups: 5–6. Between page sections: 7–8.
- Floating panels sit `--space-3` (12px) from the screen edge, `--space-2` on phones.

## Radius
| Token | Value | Use |
|---|---|---|
| `--r-s` | 6 | every small corner: buttons, chips, fields, tiles, signs |
| `--r-l` | 20 | sheets and dialogs |
| `--r-ticket` | 14 | the ticket 続きから |
| `--arch` / `--arch-go` / `--arch-l` | 14 14 3 3 / 26 26 4 4 / a whole round head | picture or window / the main button / a large window with a person or a place in it |

## Elevation: almost none
| Token | Use |
|---|---|
| `--sh-sign` | one soft shade under what lies over the 3D picture |
| `--sh-3`, `--sh-4` | under a sheet / a dialog |
| `--sh-rule`, `--sh-tab`, `--sh-on` | lines: under a stuck head, under the chosen tab, over the chosen place in the bar |
| `--sh-sill`, `--sh-street`, `--sh-ground` | the sill under a row of windows, the street and the ground under houses |
| `--ring-on`, `--ring-pick`, `--ring-friend` … | the chosen picture, colour, dot; the name of a friend |
| `--sh-map`, `--sh-pic`, `--sh-stick`, `--sh-veil` | round map, a sign on a photograph, the stick, the dark around the reward card |

No ledge, no shadow under a button, a row or a tile, no glow outside the 3D world. Nobody writes a shadow by hand; the soft part is `rgba(var(--shade), …)`.

## Layers (z-index)
| Token | Value | What |
|---|---|---|
| `--z-stage` | 1 | the 3D stage |
| `--z-head` / `--z-grab` | 3 / 4 | inside a sheet: title and ✕ over its picture (2) / the grab handle over the title |
| `--z-hud` | 5 | place chip, timer card, minimap |
| `--z-tools` | 6 | row above the bar |
| `--z-bar` | 7 | bottom bar, More drawer |
| `--z-panel` | 8 | building card, places panel |
| `--z-toast` | 9 | toast |
| `--z-travel` | 20 | travel / loading screen |
| `--z-alert` | 30 | the line that stays while something could not be saved (`.keepline`) |
| `--z-sleep` | 50 | sleep screen |
Native `<dialog>` uses the top layer and needs no z-index.

## Sizes
- Tap target: `--hit` 44px on touch (`pointer:coarse` or ≤768px), 32px minimum on desktop (WCAG 2.5.8 needs 24).
- Dark screen while focusing: `--dark` (80%) over the last picture, text `--sleep-ink` #a9b3dd on it (4.5:1 even over a white picture); black with もっと暗く.
- `--hit-l` 52px: rows of a menu, buttons in a row above the bar.
- Phone sheets: widest `--sheet-w` 440px; they stop below the chips at the top: `--top-row` 56px (one row, landscape), `--top-rows` 84px (two rows, portrait).
- Sheets end at `--bar-gap` above the bottom; the bar itself adds `env(safe-area-inset-bottom)`.
- `--code-paper` #fff is only the paper of the camera code; a camera needs the full contrast.
- Icons: 20 to 24 in words, buttons and the bar, `--pic-m` 30 in rows, `--pic-l` 46 alone.
- Buttons: 44, the main one 56.
- Containers: sheet ≤ 640px; floating panel ≤ 360–400px; text pages ≤ 1100px; reading text ≤ 40 Japanese characters per line.

## Breakpoints
| Name | Width | Changes |
|---|---|---|
| phone-s | ≤ 360 | bar labels may shorten; chips shrink |
| phone | ≤ 600 (`max-width:600px`, above it `min-width:600.02px`) | panels become bottom sheets with a handle; in the town the wallet moves under the place chip |
| tablet | < 900 | room page stacks (stage above panel) |
| desktop | ≥ 900 | side panels; settings in two columns, higher heads |
| wide | ≥ 1024 | large bar, friends as a column |

The whole list, with the heights, stands at the top of `js/app/app.css` (`BORDERS`): every condition uses one of its numbers, and one border is written in one way. A new number needs a line there.

Test widths: 320, 375, 390, 768, 1024, 1280, 1440, 1920.

## Motion
| Token | Value | Use |
|---|---|---|
| `--t-fast` | 120ms | press, hover |
| `--t-base` | 200ms | panel pop, sheet open |
| `--t-slow` | 320ms | travel fade, a window that lights up |
| `--ease-out` | cubic-bezier(.2,.8,.2,1) | everything entering |
Close faster than open. Animate only `transform` and `opacity`. Reduced motion turns these into instant changes.
