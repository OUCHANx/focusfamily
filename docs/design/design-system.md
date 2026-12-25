# Design system: tokens

All tokens live in `:root` of `js/app/app.css`; the evening set in `:root[data-night]`, the colour sets in `:root[data-theme=…]`. Use the token, never a raw value: `node tools/csscheck.mjs` (one of the quick checks) finds raw colours, shadows, layers, sizes in px, widths that are not in the list and `!important` without a reason. If no token fits, add one here and in `:root` in the same PR: one for a meaning, not one for a value. The pages beside the app and `admin.html` get the same values from `tools/pages.mjs`.

## Colour
| Token | Day | Evening | Use |
|---|---|---|---|
| `--bg` | #e6f0ff | #141b45 | the page |
| `--card`, `--panel`, `--chip` | #fff | #263069 | cards, sheets, chips |
| `--card2` | #eef4ff | #313d7e | what lies inside a card: fields, hover, quotes |
| `--line` | #d8e3f7 | #3a4689 | dividers |
| `--edge` / `--ledge` | #cfdcf5 / #b9caee | #4c59a6 / #111843 | rim of cards and buttons / the solid ledge under them |
| `--ink` / `--soft` | #26305f / #545f8d | #fff / #c5cdf3 | text / second text |
| `--accent`, `--shine`, `--on-accent` | #1c6fe0, #fff | the same | the one main button and a switch that is on |
| `--accent-deep` / `--accent-ledge` | #1559bd / #114fae | #1559bd / #0f3f8c | pressed / its ledge |
| `--accent2`, `--wax` | #1a66cf | #93cbff | bars of progress and focus ring / links and numbers that matter |
| `--pick`, `--pick-edge`, `--pick-ink` | #dbe8ff, #1c6fe0, #134fa8 | #35509f, #8fc6ff, #fff | what is chosen: tab, chip, row |
| `--sun`, `--sun-ledge`, `--on-sun`, `--deco` | #ffc93c, #dd9a12, #4a3200 | the same, `--deco` #ffd257 | joy: star, あかり, dots; words on it only in `--on-sun` |
| `--mint`, `--mint-ink`, `--mint-edge`, `--mint-ledge` | #cdf3e4, #0b5540 … | #1f6a62, #d6fff0 … | break, done, friendly second button |
| `--tile-sky` `-sun` `-mint` `-coral` `-rose` `-lilac` | pale | deep, one family of indigo, violet and teal: no brown, no olive on the navy cards | soft squares behind icons |
| `--green` `--purple` `--pink` `--gold` | #0f7555 #6547c9 #c42e6d #8a5a00 | light tones | words: open / solo card / cosmetics / closed by `PAY` |
| `--st-focus`, `--st-on`, `--off` | #ff7f5f, #3cbf8f, #8c98bd | – | dots of a person, always with words |
| `--danger` / `--red`, `--red-ledge` | #c92a45 / #cf3249 | #ffb7c2 / #cf3249 | red words / the last question before deleting |
| `--stamp` | #c62828 | #ff938a | only the stamp of a reached goal |
| `--cal1`…`--cal4`, `--track` | #d3e4ff … #6ea8fb | #38488f … #a9ceff | calendar and the empty part of bars |
| `--sc-…` | 50 colours | 50 colours | only the drawn world (`js/scene.js`): sky, land, roofs, windows |
| `--fv-…`, `--ck-…` | – | – | the plate of a running session and the colours of the clock figures |
| `--shade` | 38,48,95 | 4,6,22 | the colour of every soft shadow, as numbers for `rgba()` |
| `--veil` / `--veil-2` | `--shade` 50 % / 60 % | the same | the page behind an open sheet / behind the book |
| `--knob` | #fff | the same | the round knob of a switch and of a slider |
| `--clock-wall` | #26356f → #16204f | the same | behind the clock figures in 文字のきせかえ |
| `--stick`, `--stick-rim`, `--stick-knob` | dark 45 %, white 25 %, cream 85 % | the same | the stick for walking; it lies on the 3D picture |
| `--swatch-rim`, `--any-colour` | black 15 %, a ring of six colours | the same | the dot that shows a colour set, the button for a colour of one's own |
| `--tick`, `--tick-s`, `--tick-ink` | a white tick | the same; `--tick-ink` #263069 | pictures of a tick: on `--st-on`, on `--accent`, on `--green` and `--accent2` (light in the evening) |
| `--dark-full` | #000 | the same | もっと暗く: a black screen saves the battery |

Contrast: `--ink` and `--soft` hold 4.5:1 on `--bg`, `--card` and `--card2` in every set. 3D colours come from `PAL` (`K` in `js/paint.js`) and the palette of `js/world.js`; UI colours appear in the 3D world only as state colours.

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
| `--fs-clock` | clamp(72px, 6.4vw, 96px) | the time of a running session; `--fs-clock-s` clamp(62px, 17vw, 72px) up to 599px wide or lower than 500px, `--fs-clock-h` clamp(52px, 16vw, 72px) on phones when it shows hours |
| `--fs-bar` | 13, from 1024px 14 | labels of the bottom bar |

Bar sizes: `--bar-b` 56 / 72 (button), `--bar-go` 68 / 84 (its middle column), `--ball` 60 / 76 (the round button; 48 on a low screen), `--bar-gap` 90 / 112 (where sheets end above it), `--dock-w` 372 (friends column on a PC).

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
`--r-s` 8 (small tags, head of a table) · `--r-m` 16 (buttons, rows, fields, bar buttons) · `--r-l` 24 (cards, sheets) · `--r-pill` 999 (tags, dots, counts, the round button). Inner radius = outer radius − padding.

## Elevation: a solid ledge and one soft shade
| Token | Value | Use |
|---|---|---|
| `--sh-1` | 0 3px 0 `--ledge`, 0 6px 14px 14 % | cards, chips |
| `--sh-2` | 0 4px 0 `--ledge`, 0 10px 24px 20 % | bottom bar, messages |
| `--sh-3` | 0 5px 0 `--ledge`, 0 16px 38px 26 % | sheets, card of a house |
| `--sh-4` | 0 6px 0 `--ledge`, 0 26px 60px 36 % | dialogs, reward card |

What can be pressed stands on a ledge without a soft shade, what is chosen or round has a ring. All of them are one family in `:root`; several are written with commas (`box-shadow:var(--sh-key),var(--ring)`), and nobody writes a shadow by hand.

| Token | Value | Use |
|---|---|---|
| `--sh-key-s` / `--sh-key` / `--sh-key-l` / `--sh-key-xl` | 2 / 3 / 4 / 5px of `--ledge` | ✕ and the chosen tab / every button / large ones / what lies over the 3D picture |
| `--sh-key-in` / `--sh-key-off` | 1px / 0 | pressed |
| `--sh-go`, `--sh-go-in`, `--sh-go-off` | 4 / 1 / 0px of `--accent-ledge` | the one blue button |
| `--sh-sun`, `--sh-sun-l`, `--sh-mint`, `--sh-red` | 3 / 4 / 3 / 4px | under yellow, mint and red |
| `--ring` / `--ring-dot` / `--ring-soft` | 2 / 1.5px of `--edge`, 1.5px of `--shade` 14 % inside | rim of a round thing / of a dot of colour / the same inside a chip |
| `--ring-on-s` / `--ring-on` / `--ring-on-l` | 2 / 3px `--accent`, 4px `--pick-edge` | the chosen picture, colour, dot |
| `--ring-pick-s` / `--ring-pick` / `--ring-pick-l` | 1 / 2 / 2.5px of `--pick-edge` inside | the chosen row or card |
| `--ring-friend`, `--ring-friend-s`, `--ring-gap` | 2 / 1.5px `--st-on`, 4px `--card2` | the name of a friend / the pin over a friend / the gap around a station of 物語 |
| `--sh-card`, `--sh-tag`, `--sh-pic`, `--sh-knob`, `--sh-tile`, `--sh-stick` | soft | cards of a page, names over heads, an icon on a picture, knobs, tiles, the stick |
| `--sh-over`, `--sh-map` | ring, 5px ledge, soft | chips over the 3D picture, the round map |
| `--sh-plate`, `--sh-veil` | line and 35 %, 34 % over everything | the plate of a running session, the dark around the reward card |
| `--sh-fade`, `--sh-fade-bg`, `--sh-title` | `--card`, `--bg`, `--sc-sky1` | the head that stays fades into its paper; the glow of the sky around a title |

The soft part is `rgba(var(--shade), …)`. A coloured glow only on lights in the 3D world and at a reward (`--rw-glow`).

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
- Focus plate: `--fv-ink` #fff and `--fv-soft` #dbe5ff on `--fv-plate` (navy 88 %), at least 4.5:1 even over a white picture; track of the ring `--fv-line`; break `--fv-rest`, pause `--fv-halt`.
- Dark screen while focusing: `--dark` (80%) over the last picture, text `--sleep-ink` #a9b3dd on it (4.5:1 even over a white picture); black with もっと暗く.
- Large buttons (action row of the timer sheet): `--hit-l` 52px.
- Phone sheets: widest `--sheet-w` 440px; they stop below the chips at the top: `--top-row` 56px (one row, landscape), `--top-rows` 84px (two rows, portrait).
- Heads: `--head-h` 104px, from 900px wide 132px (the landscape of a page or a tall sheet).
- Sheets end at `--bar-gap` above the bottom; the bar itself adds `env(safe-area-inset-bottom)`.
- Top chips on phones: the second line (points, no connection) starts at `--row2` 54px.
- `--code-paper` #fff is only the paper of the camera code; a camera needs the full contrast.
- Icons: `--pic-s` 20 (in words and buttons), `--pic-m` 30 (rows, heads, bar), `--pic-l` 46 (cards).
- Buttons: 40 with a mouse, 44 on touch, 52 for the large one.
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
| `--t-slow` | 320ms | travel fade, unlock line |
| `--ease-out` | cubic-bezier(.2,.8,.2,1) | everything entering |
Close faster than open. Animate only `transform` and `opacity`. Reduced motion turns these into instant changes.
