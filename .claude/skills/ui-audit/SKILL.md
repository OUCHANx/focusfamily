---
name: ui-audit
description: Audit Focusfamily's UI for quality problems and score each screen — use when asked to review, audit, score or find problems in the look, layout, accessibility or responsiveness, or before a design-polish pass.
---

# Focusfamily UI audit

## When
"見た目をチェックして", "UIの問題を探して", before `ui-polish`, after a large UI change.

## Steps
1. `cd tools && node audit.mjs` → `tools/shots/audit/report.json` + screenshots for 14 screens × 8 widths (320…1920).
2. Read the numbers: overflow, contrast (incl. TINY < 12px), targets, unnamed, unlabeled, offscreen, covered, console errors.
3. Look at the screenshots at 320, 390, 768, 1280, 1920. Note what numbers can't see: hierarchy, card-in-card, overlap, alignment, crowding, AI-ish patterns.
4. Walk `docs/design/ui-audit-checklist.md` for each screen; record failing item numbers.
5. Write each finding: screen · file/selector · problem · cause · impact · fix · priority · principle (checklist #) · how to verify.
   - **P0** blocks use or breaks a rule (can't reach a control, unreadable, English on screen, data loss)
   - **P1** clear usability/accessibility failure (contrast, small targets, overlap)
   - **P2** visual quality and consistency
   - **P3** polish
6. Score each screen out of 100: visual 20, usability 20, information architecture 15, consistency 15, accessibility 15, responsive 10, originality 5.
7. Save as `docs/archive/ui-audit-YYYY-MM-DD.md`.

## References
docs/design/ui-audit-checklist.md · accessibility.md · responsive-design.md · anti-ai-patterns.md

## Output format
Table of findings sorted P0→P3, then a score table per screen, then the top 5 fixes.

## Done when
Every screen at every width has been opened, every number in report.json is explained or listed, and the report file exists.
