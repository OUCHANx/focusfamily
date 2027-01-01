---
name: ui-design
description: Design or change any Focusfamily screen, panel, button, sheet or 3D sign text. Use before writing UI code in index.html, js/app/ or admin.html — new features, layout changes, restyling, copy changes on screen.
---

# Focusfamily UI design

## When
Any change people will see: a new panel, a button, a layout tweak, colours, text on screen, 3D sign text.

## Steps
1. Read `DESIGN.md`, then `docs/design/design-system.md` (tokens) and `docs/design/component-guidelines.md` for the component you need.
2. Write down in 3 lines: the screen's one job, the one primary action, what can be removed. (`docs/design/ux-guidelines.md` review questions.)
3. Reuse an existing component and tokens. New values → add a token in `:root` and `design-system.md` in the same change.
4. Check your plan against `docs/design/anti-ai-patterns.md` (icons on tiles, one recipe for everything, decoration that tells nothing, several yellow buttons).
5. Build it. Japanese only on screen (Focusfamily is the only English), including `aria-label`s, placeholders, toasts and canvas `fillText`.
6. Cover every state: empty, loading, error, disabled-with-reason, long text, 320px.
7. Run `node tools/audit.mjs` and look at the screenshots at 320, 390, 768 and 1280.
8. `node tools/csscheck.mjs` after every change of the look (a few seconds): colours, shadows, layers and widths come from the tokens and the list `BORDERS`. Then run the `focusfamily-check` skill before the PR.

## References
DESIGN.md · docs/design/{design-system,ui-guidelines,ux-guidelines,component-guidelines,accessibility,responsive-design,anti-ai-patterns}.md

## Checklist
- [ ] Built from the parts in `docs/design/component-guidelines.md`; one yellow `.btn.main` per view
- [ ] Only tokens (colour, `--fs-*`, `--space-*`, `--r-*`, `--sh-*`, `--z-*`)
- [ ] Text ≥ 12px, contrast ≥ 4.5:1
- [ ] Targets ≥ 44px on touch
- [ ] Nothing covers the bottom bar
- [ ] All states designed
- [ ] Japanese only; names on icon buttons
- [ ] Reduced motion respected

## Output
A short note in the PR: the screen's job, what changed, before/after screenshots at 390 and 1280, audit numbers before → after.

## Done when
audit.mjs shows no new contrast/targets/covered/offscreen issues for the changed screen, check.mjs passes, and you have looked at the screenshots.
