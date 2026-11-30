# UI guidelines

How a screen should look. Tokens in `design-system.md`; patterns to avoid in `anti-ai-patterns.md`.

## The hierarchy of every screen
1. **The world** (3D town or room) — the hero. Panels never cover more than ~45% of a phone screen at rest.
2. **The one action** — a single `--lamp` button (入る, はじめる, 受け取る). If two buttons look equal, demote one.
3. **State** — where am I (place chip), what do I have (wallet), what is happening (timer).
4. **Everything else** — in the More sheet or behind a tap.

## Surfaces
- One containment level per surface. A sheet holds rows and groups, not cards. Groups are separated by `--space-5` and a `--line` divider. [Impeccable, ralabs]
- Floating panels over 3D use `--panel` (near-opaque). No backdrop blur. [developersdigest]
- Page cards (records, exam, settings) use `--card` on `--bg`; inside them use rows, not cards.
- Stat figures sit in a strip: label `--fs-2 --soft`, number `--fs-6/7` 900 `--wax`. Not one card per number. [Refactoring UI]

## Buttons
| Kind | Look | Where |
|---|---|---|
| Primary `.btn.main` | `--lamp` fill, `--on-lamp` text, 700 | exactly one per view |
| Secondary `.btn` | `--line` border, transparent | other actions |
| Quiet | text only, `--soft` → `--ink` on hover | close, cancel, links |
| Danger | `--danger` text, outline | remove, block, delete |
- Label = the result: 入る, 申請する, 受け取る. Never OK / 送信 / はい alone. [Vercel, frontend-design]
- Height 44 (touch), 52 for the session bar. Radius `--r-m`.
- Icon-only buttons need `aria-label` in Japanese and a ≥44px hit area even if the icon is 24px.

## Icons
- From `ICONS` only, 2px round stroke, sizes 16/20/24. No emoji as interface icons. Emoji are allowed as content (a building's emoji in its own name).

## Text
- Start-align. Centre only titles of dialogs, single numbers and the empty-state line.
- Max 2 text colours per block (`--ink`, `--soft`) plus one accent for a number.
- Never below 12px. Bar labels are 12px.
- Headings: `text-wrap: balance`. Avoid a single character on a line.

## Colour use
- `--lamp` = act/selected; `--lamp2` = progress; `--green` = open/break/success; `--purple` = solo; `--gold` = premium; `--pink` = cosmetics; `--danger` = destructive.
- Every colour state also has text or an icon.
- 3D materials use `PAL`.

## Chips, tags, badges
- Chips (place, wallet, filters) are pills, 44px tall on touch.
- 3D name tags are pills; tags for buildings are rounded rectangles (`.tag.big`).
- Badge dot only for "something to collect" (quests claimable, friend request).

## Empty, loading, error
- Empty: one line saying what will appear + one button to make it appear.
- Loading > 300ms: show the travel screen or a "…中" label on the button; keep the label width.
- Error: what happened + what to do, in a toast (short) or inline under the control (forms). Never only a colour.
