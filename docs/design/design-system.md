# Design system: tokens

All tokens live in `:root` at the top of `index.html`. Use the token, never a raw value. If no token fits, add one here and in `:root` in the same PR.

## Colour
| Token | Value | Use |
|---|---|---|
| `--bg` | #1d1530 | page and 3D sky base (plum night) |
| `--card` | #281e3c | dialogs (`dialog.sheet`), page cards |
| `--card2` | #33264d | raised element inside a card (input, row hover) |
| `--panel` | rgba(30,22,47,.95) | floating panels over 3D (bcard, places, drawer, timer) |
| `--chip` | rgba(24,18,40,.9) | chips, bottom bar, 3D name tags |
| `--line` | rgba(244,236,255,.1) | dividers and control borders on dark |
| `--ink` | #f4ecff | main text (15.6:1 on --bg) |
| `--soft` | #b8acc9 | secondary text (8.0:1 on --bg); never under 12px |
| `--lamp` | #ff9a4a | the one primary action, selection |
| `--on-lamp` | #2a1608 | text on --lamp (8.3:1) |
| `--lamp-deep` | #d9730d | pressed --lamp |
| `--lamp2` | #ffc46b | meters, progress, slider |
| `--wax` | #ffe2a8 | highlighted numbers (wallet, minutes) |
| `--gold` | #f2c14e | premium only |
| `--green` | #7fd28f | open, break, success |
| `--stamp` | #b8402c | the ink of the stamp for a reached goal (reward card, calendar, sheet 今日の目標), nothing else |
| `--purple` | #b48cff | solo seats |
| `--pink` | #ff8fb0 | cosmetics only |
| `--danger` | #ff8a8a | destructive text (remove, block, delete) — 6.6:1 on --card |

3D colours come from `PAL` (about 40 colours, `K` in `js/paint.js`) via `snapC()`. UI colours never appear in the 3D world except as state colours (the chair you picked, the solo card).

## Type
| Token | px | Use |
|---|---|---|
| `--fs-0` | 12 | only labels of その他 below 375px |
| `--fs-1` | 13 | labels under icons, second line of a chip |
| `--fs-2` | 14 | small text, meta, tags |
| `--fs-3` | 16 | body, buttons, fields |
| `--fs-4` | 18 | card headings, big buttons |
| `--fs-5` | 20 | sheet titles |
| `--fs-title` | 22, from 1024px 26 | page titles |
| `--fs-6` | 26 | second key numbers |
| `--fs-7` / `--fs-8` | 36 / 44 | key numbers / reward |
| `--fs-clock` | clamp(72px, 6.4vw, 96px) | the time of a running session; `--fs-clock-s` clamp(62px, 20vw, 80px) up to 599px wide or lower than 500px, `--fs-clock-h` clamp(52px, 16vw, 72px) on phones when it shows hours |
| `--fs-bar` | 13, from 1024px 14 | labels of the bottom bar |

Bar sizes: `--bar-b` 56 / 72 (button), `--bar-go` 68 / 84 (middle button), `--bar-gap` 90 / 112 (where sheets end above it), `--dock-w` 372 (friends column on a PC).

The sizes stand in rem (16px = 1rem) and follow the setting of the browser up to 20px. The table of roles, the reasons and the build of the files: `typography.md`.

- Family: "FF Maru", our own files (`assets/fonts/`, made by `tools/fonts.py`). Weights: `--fw-text` 500, `--fw-strong` 700, `--fw-title` 800 (evening 700; only from 18px), `--fw-clock` 800. No other weight exists.
- Line height: `--lh-one` 1 (clock), `--lh-num` 1.2 (numbers, chips), `--lh-tight` 1.35 (headings, buttons), `--lh-small` 1.5 (notes), `--lh-body` 1.7 (sentences), `--lh-story` 1.9 (the book).
- Distance: `--ls-text` .02em (evening .03em) on everything, `--ls-num` 0 for numbers, `--ls-label` .04em in the bar, `--ls-code` .12em for codes. Never negative.
- Numbers that change: `font-variant-numeric: tabular-nums`.
- Form inputs on phones: 16px minimum (iOS zoom).

## Spacing (4px base, steps ≥ 25% apart)
`--space-1` 4 · `--space-2` 8 · `--space-3` 12 · `--space-4` 16 · `--space-5` 24 · `--space-6` 32 · `--space-7` 48 · `--space-8` 64
- Inside a control: 1–3. Inside a group: 2–3. Between groups: 5–6. Between page sections: 7–8.
- Floating panels sit `--space-3` (12px) from the screen edge, `--space-2` on phones.

## Radius
`--r-s` 8 (inputs, small buttons) · `--r-m` 14 (buttons, rows, bar buttons) · `--r-l` 22 (panels, sheets, cards) · `--r-pill` 999 (chips, tags, segmented filters only). Inner radius = outer radius − padding (nested radii).

## Elevation (shadows are neutral, two-part)
| Token | Value | Use |
|---|---|---|
| `--sh-1` | 0 1px 2px rgba(0,0,0,.3), 0 2px 8px rgba(0,0,0,.25) | chips, small floating controls |
| `--sh-2` | 0 2px 4px rgba(0,0,0,.3), 0 10px 30px rgba(0,0,0,.35) | bottom bar, timer, toasts |
| `--sh-3` | 0 4px 8px rgba(0,0,0,.3), 0 14px 40px rgba(0,0,0,.45) | building card, places panel |
| `--sh-4` | 0 8px 16px rgba(0,0,0,.35), 0 24px 60px rgba(0,0,0,.55) | dialogs, reward card |
Glow (`0 0 Npx` coloured) only on things that are lights: lights in the 3D world, the reward glow, the "you" tag.

## Layers (z-index)
| Token | Value | What |
|---|---|---|
| `--z-stage` | 1 | the 3D stage |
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
- Focus block: `--fv-ink` #fff8ea and `--fv-soft` #eaddc8 on `--fv-shade` (night 76%), at least 4.5:1 even over a white picture; track of the thin line `--fv-line`.
- Dark screen while focusing: `--dark` (80%) over the last picture, text `--sleep-ink` #a99db6 on it (4.5:1 even over a white picture); black with もっと暗く.
- Large buttons (action row of the timer sheet): `--hit-l` 52px.
- Phone sheets: widest `--sheet-w` 440px; they stop below the chips at the top: `--top-row` 56px (one row, landscape), `--top-rows` 84px (two rows, portrait), plus `--coach-h` 72px while the first-visit card shows.
- Bottom bar: `--bar-h` 68px (button 56 + padding) + `env(safe-area-inset-bottom)`; panels end at `--bar-gap` 86px above the bottom.
- Top chips on phones: the second line (points, no connection) starts at `--row2` 50px, 66px under 375 px width.
- `--code-paper` #fff is only the paper of the camera code; a camera needs the full contrast.
- Icons: 16 (inline with text), 20 (chips), 24 (bar and tools). 2px round stroke.
- Buttons: small 36 (desktop only), default 44, big 52.
- Containers: sheet ≤ 640px; floating panel ≤ 360–400px; text pages ≤ 1100px; reading text ≤ 40 Japanese characters per line.

## Breakpoints
| Name | Width | Changes |
|---|---|---|
| phone-s | ≤ 360 | bar labels may shorten; chips shrink |
| phone | ≤ 600 | panels become bottom sheets with a handle; in the town the wallet moves under the place chip |
| tablet | ≤ 900 | room page stacks (stage above panel) |
| desktop | > 900 | side panels; hover states |
| wide | ≥ 1000 | settings two columns |
Test widths: 320, 375, 390, 768, 1024, 1280, 1440, 1920.

## Motion
| Token | Value | Use |
|---|---|---|
| `--t-fast` | 120ms | press, hover |
| `--t-base` | 200ms | panel pop, sheet open |
| `--t-slow` | 320ms | travel fade, unlock line |
| `--ease-out` | cubic-bezier(.2,.8,.2,1) | everything entering |
Close faster than open. Animate only `transform` and `opacity`. Reduced motion turns these into instant changes.
