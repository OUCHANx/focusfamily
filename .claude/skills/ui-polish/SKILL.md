---
name: ui-polish
description: Fix Focusfamily UI problems found by an audit — spacing, contrast, tap sizes, overlaps, card-in-card, inconsistent components — without redesigning or breaking features. Use when asked to polish, clean up, tidy or improve the look.
---

# Focusfamily UI polish

## When
After `ui-audit`, or when asked to "きれいにして / 整えて / 改善して".

## Steps
1. Start from the latest `docs/design/ui-audit-*.md` (run `ui-audit` if none is recent). Save `tools/shots/audit` as the "before".
2. Fix in priority order P0 → P1 → P2 → P3. One concern per commit when possible.
3. Prefer token and component fixes (one CSS rule) over one-off overrides. Never `!important` unless overriding an existing `!important`.
4. Don't change behaviour, IDs, localStorage keys or Supabase calls. Don't remove features.
5. After each group: `node tools/audit.mjs`, compare counts with before, look at the changed screenshots.
6. Run `node tools/csscheck.mjs` (no raw colour, shadow, layer or width). Run `node tools/walktest.mjs grand` if anything in the room/3D layer changed, and the `focusfamily-check` skill before the PR.

## Rules
- Spacing from `--space-*`; inside group < between groups.
- Remove a container before adding one.
- One primary per view; no new glows, gradients, pills or emoji icons.
- Text ≥ 12px; targets ≥ 44px on touch.

## Checklist
- [ ] Audit counts went down, none went up
- [ ] Before/after screenshots at 320, 390, 1280
- [ ] walktest and check pass
- [ ] DESIGN.md / design-system.md updated if a token changed

## Output
PR with: fixed findings (IDs from the audit), before/after counts, screenshots.

## Done when
All P0 and P1 are fixed or explicitly deferred with a reason, and checks pass.
