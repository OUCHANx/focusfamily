# UI guidelines

How a screen should look. The parts in `component-guidelines.md`, tokens in `design-system.md`, patterns to avoid in `anti-ai-patterns.md`.

## The hierarchy of every screen
1. **The world** (3D town or room) — the hero. Panels never cover more than ~45% of a phone screen at rest.
2. **The one action** — a single yellow button `.btn.main` (入る, はじめる, the first 受け取る). If two buttons look equal, demote one.
3. **State** — where am I, how far is the goal, what do I have (the plate top left), what is happening (timer).
4. **Everything else** — in the More sheet or behind a tap.

## Surfaces
- One containment level per surface. A sheet holds rows and groups, not cards. Groups are separated by `--space-5` and a `--line` divider. [Impeccable, ralabs]
- What lies over the 3D picture is a sign (`--sign`) or a sheet (`--panel`), opaque. No backdrop blur. [developersdigest]
- Pages are plain paper: groups with a heading, rows (`u-row`), a line between them. No cards.
- What belongs to the edge reaches the edge: the sky of 記録, the wall under the windows, photographs. Not everything has the same margin and the same width.
- Stat figures sit in a strip: label `--fs-2 --soft`, number `--fs-6/7` `--fw-title`. Not one card per number. [Refactoring UI]

## Buttons
| Kind | Look | Where |
|---|---|---|
| Main `.btn.main` | `--lit`, `--on-lit`, arched (`--arch-go`), 56 high | exactly one per view |
| Second `.btn` | outline `--go` | other actions |
| Pale `.btn.soft` | `--card2`, no outline | beside something more important |
| Quiet `.btn.quiet` | words in `--wax`, no line under them | close, cancel, later |
| Danger `.btn.danger`, `.last` | red outline; red all over only in the last question | remove, block, delete |
- Label = the result: 入る, 申請する, 受け取る. Never OK / 送信 / はい alone. [Vercel, frontend-design]
- Height 44, the main one 56. Corners `--r-s`.
- Icon-only buttons need `aria-label` in Japanese and a ≥44px hit area even if the icon is 24px.

## Icons
- `js/icons.js` holds every icon as a drawing in code: 48 points wide, one solid shape in the colour of the words, with the same cuts and corners. The page shows them with `icon(name)` or `data-ic="name"`; a picture that leaves the page takes `iconSVG(name)`.
- A new one is drawn there with the same small helpers and the colour names of that file, looked at in 20 px and 46 px on white and on navy.
- Only home, door, places, store and quest have a lit window; the others are ink alone. The meaning always stands in the word beside them.
- An icon stands where it helps to find something: bar, rows, a button with a picture of what happens. Not before a heading or a sentence, never on a coloured tile.
- No emoji as interface icons, no picture files, nothing from a generator.
- Stars, hearts and paper strips (`js/fx.js`) only at a reward, one at a time, nothing when motion is reduced.

## Text
- Start-align. Centre only titles of dialogs, single numbers and the empty-state line.
- Max 2 text colours per block (`--ink`, `--soft`) plus one accent for a number.
- Never below 12px. Bar labels are 13px.
- Headings: `text-wrap: balance`. Avoid a single character on a line.

## Colour use
- Yellow = light: a lit window, the star of あかり, the one main button. `--go` = ink that acts or is chosen; `--pick` = the chosen row; `--stamp` = はなまる; subjects have their own colours; `--danger`, `--red` = destructive. Anything else is ink on paper.
- Every colour state also has text or an icon.
- Look at each new screen by day, in the evening (`data-night`) and in one other colour set: only tokens may differ.
- 3D materials use `PAL` and the palette of `js/world.js`.

## Chips, tags, badges
- Chips (`u-chip`) have small corners and are 44px tall; the chosen one is filled with `--go`.
- Names in the 3D picture are signs.
- Badge dot only for "something to collect" (quests claimable, friend request, a new part of the story).

## Empty, loading, error
- Empty: ともる says in one line what will appear (`UI.say`), with one button to make it appear.
- Loading > 300ms: show the travel screen or a "…中" label on the button; keep the label width.
- Error: what happened + what to do, in a toast (short) or inline under the control (forms). Never only a colour.
