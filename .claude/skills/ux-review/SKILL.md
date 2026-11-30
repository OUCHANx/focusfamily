---
name: ux-review
description: Review a Focusfamily flow from the student's point of view — entering the town, choosing a building, sitting, focusing, rewards, friends, quests, store — for friction, unclear states, dead ends and safety for minors. Use when asked whether something is easy to use, confusing, or when designing a new flow.
---

# Focusfamily UX review

## When
New flow or feature; "使いやすい？", "わかりにくい所は？"; before release.

## Steps
1. Write the flow as steps (see core flow in `docs/design/ux-guidelines.md`). Count taps per step.
2. Run it for real in the browser at 390 and 1280 (`tools/walktest.mjs`, or the Browser pane). Try as: first-time student, returning student, offline, during a focus session.
3. For each step ask: Do I know where I am? What I can do? What happens next? How do I go back? What if it fails?
4. Check the principles in ux-guidelines.md (never trap, explain locked things, undo over confirm, remember, feedback < 100ms, respect focus, safe for minors, honest).
5. Check copy: verbs on buttons, toast repeats the verb, errors say what to do, Japanese only.
6. List findings with priority (P0 blocks the flow or breaks safety; P1 confusing or slow; P2 friction; P3 polish), each with the step, the problem, the fix.

## References
docs/design/ux-guidelines.md · ui-guidelines.md · accessibility.md · CLAUDE.md product rules

## Checklist
- [ ] Core flow ≤ 1 tap per step
- [ ] Every panel closable 3 ways
- [ ] Every disabled thing explains why
- [ ] Destructive actions undoable or confirmed
- [ ] No free text between strangers; block reachable
- [ ] Payments 準備中; samples labelled

## Output
A flow table (step, taps, problems, fix) + prioritised list.

## Done when
The whole flow was run in the browser at two widths and every step has an answer to the five questions.
