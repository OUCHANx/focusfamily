# Accessibility (target: WCAG 2.2 AA)

| Rule | Requirement | How we check |
|---|---|---|
| Contrast | text 4.5:1, large 3:1, UI parts and focus 3:1 | `tools/audit.mjs` (contrast) |
| Min text | 12px; inputs 16px on phones | audit TINY |
| Targets | 44×44 on touch, ≥ 24×24 everywhere (2.5.8), 8px gap | audit targets |
| Names | every control has a Japanese accessible name | check.mjs, audit unnamed/unlabeled |
| Keyboard | everything reachable with Tab; Enter/Space activate; Esc closes; arrow keys move in segmented controls | manual |
| Focus | `:focus-visible` 3px `--accent2` outline (ink blue by day, light blue in the evening), offset 2px; never removed | manual + screenshot |
| Lists that are drawn anew | whoever is on a button with the keyboard stays there: `keepFocus(box, draw)` in `js/app/base.js` | `tools/edgetest.mjs p` |
| Space bar | starts and pauses the timer; a button that the keyboard has gone to keeps it, one that was only clicked with the mouse does not (`keyOn` in `js/app/base.js`) | `tools/edgetest.mjs q` |
| Held key | is one press, never the second one of a button that asks twice (`.armed`) | `tools/wipetest.mjs hold` |
| Not obscured | focused element not hidden under the header, the bottom bar or a toast (2.4.11): `scroll-padding-block` of the page | `tools/edgetest.mjs c` |
| Dialogs | native `<dialog>`; focus moves in and returns; title via `aria-labelledby` | manual |
| Live | messages are read once from `#live` (`role=status`; the bubble itself is `aria-hidden`); timer phase changes announced once | manual |
| Colour | states also have text/icon (1.4.1) | review |
| Windows | a row of lit windows, a house, the street always has its minutes as text for a screen reader | review |
| Motion | `prefers-reduced-motion` turns off camera glides, number rolls, character life, pops | REDUCED flags |
| Reflow | no horizontal scroll at 320 CSS px (1.4.10) | audit overflow |
| Zoom | pinch zoom allowed; 200% zoom usable | manual |
| Language | `<html lang="ja">` | check.mjs |
| 3D | the canvas has a text alternative: the places list and seat list cover everything you can do by tapping 3D | review |
| Time limits | the timer is user-set; pausing is always possible | review |

## Patterns
- Icon button: `<button aria-label="閉じる"><svg aria-hidden="true">…</svg></button>`.
- Toggle: `<button aria-pressed="true">`. Segmented: `role=radiogroup` or pressed buttons with one selected.
- Inputs: visible `<label>`; hints with `aria-describedby`.
- Decorative emoji in text: wrap in `<span aria-hidden="true">`.
