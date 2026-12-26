# UI guidelines

How a screen should look. Tokens in `design-system.md`; patterns to avoid in `anti-ai-patterns.md`.

## The hierarchy of every screen
1. **The world** (3D town or room) — the hero. Panels never cover more than ~45% of a phone screen at rest.
2. **The one action** — a single blue button `.btn.main` (入る, はじめる, 受け取る). If two buttons look equal, demote one.
3. **State** — where am I (place chip), what do I have (wallet), what is happening (timer).
4. **Everything else** — in the More sheet or behind a tap.

## Surfaces
- One containment level per surface. A sheet holds rows and groups, not cards. Groups are separated by `--space-5` and a `--line` divider. [Impeccable, ralabs]
- Floating panels over 3D use `--panel`. No backdrop blur. [developersdigest]
- Pages are white cards (`--card`, 2 px `--edge`, `--sh-1`) on `--bg`; inside them use rows (`u-row`), not cards. The first card lies 24 px over the landscape.
- Stat figures sit in a strip: label `--fs-2 --soft`, number `--fs-6/7` `--fw-title`. Not one card per number. [Refactoring UI]

## Buttons
| Kind | Look | Where |
|---|---|---|
| Primary `.btn.main` | `--shine` over `--accent`, white words, ledge `--accent-ledge` | exactly one per view |
| Second `.btn` | white, rim `--edge`, ledge `--ledge` | other actions |
| Friendly `.btn.green` | `--mint` with `--mint-ink` | break, done |
| Quiet `.btn.quiet` | words in `--wax`, no line under them | close, cancel, links |
| Danger `.btn.danger`, `.last` | red words on white; red all over only in the last question | remove, block, delete |
- Label = the result: 入る, 申請する, 受け取る. Never OK / 送信 / はい alone. [Vercel, frontend-design]
- Height 44 on touch, 52 for the large one. Radius `--r-m`.
- Icon-only buttons need `aria-label` in Japanese and a ≥44px hit area even if the icon is 24px.

## Icons
- `js/icons.js` holds every icon as a drawing in code: 48 points wide, round and thick, two or three tones, light from the upper left. The page shows them with `icon(name)` or `data-ic="name"`; a picture that leaves the page takes `iconSVG(name)`.
- A new one is drawn there with the same small helpers and the colour names of that file, looked at in 20 px and 46 px on white and on navy.
- Icons carry their own colour; the meaning always stands in the word beside them.
- An icon stands where it helps to find something: bar, rows, head of a sheet, buttons with a picture of what happens. Not before every heading or sentence.
- No emoji as interface icons, no picture files, nothing from a generator.
- Stars, hearts and paper strips (`js/fx.js`) only at a reward, one at a time, nothing when motion is reduced.

## Text
- Start-align. Centre only titles of dialogs, single numbers and the empty-state line.
- Max 2 text colours per block (`--ink`, `--soft`) plus one accent for a number.
- Never below 12px. Bar labels are 13px.
- Headings: `text-wrap: balance`. Avoid a single character on a line.

## Colour use
- Blue `--accent` = act (one button per view); `--pick` = chosen; `--accent2` = progress; `--sun` = joy, never a button; `--mint` = break, done; `--purple` = solo; `--pink` = cosmetics; `--danger`, `--red` = destructive.
- Every colour state also has text or an icon.
- Look at each new screen by day, in the evening (`data-night`) and in one other colour set: only tokens may differ.
- 3D materials use `PAL` and the palette of `js/world.js`.

## Chips, tags, badges
- Chips (filters, subjects: `u-chip`) have corners `--r-m` and are 44px tall on touch; the chosen one is pale blue with a blue rim.
- 3D name tags are pills; tags for buildings are rounded rectangles (`.tag.big`).
- Badge dot only for "something to collect" (quests claimable, friend request, a new part of the story).

## Empty, loading, error
- Empty: ともる says in one line what will appear (`UI.say`), with one button to make it appear.
- Loading > 300ms: show the travel screen or a "…中" label on the button; keep the label width.
- Error: what happened + what to do, in a toast (short) or inline under the control (forms). Never only a colour.
