# Anti AI-design patterns (Focusfamily)

Patterns that make an interface look generated rather than designed. Each entry: what it is, a bad and a good example (from this codebase where possible), how to fix it, and when it is allowed here. Sources in brackets; see "Sources" at the end.

## What it was here (experiment of 31 December 2026)
The person said that the screens looked as if a machine had designed them. We photographed four screens of the real app (その他, timer, 記録, quests; phone, day and evening) in eleven versions: as they were, nine with **one** thing changed, one with all nine changed. Three judges (language models) saw only the pictures under letters without a meaning and said how generated each looks, from 0 to 10.

| Version | Looks generated (0 to 10) |
|---|---|
| as it was | 8 to 8.5 |
| one thing changed: icons as lines without tiles · no rims and ledges · small corners · no landscape · one colour · no boxes · larger, stronger type · other letters · no mascot | 5.5 to 9 |
| all nine together | 3.5 to 4 |

So there is no single culprit: one repair alone may even look worse, the sum of habits is what one sees. In the order of their weight:
1. **Glossy little pictures on pastel tiles**, one before every row.
2. **One recipe for everything**: rounded box, rim, ledge below, box in the box, all of one size, one margin and one distance.
3. **The same decoration everywhere**: the mascot with its bubble, the same strip of landscape over every sheet.
4. **Many colours without a meaning**, and type that is timid: a title hardly larger than the text, everything in one round voice.

What helped is not "plainer": with everything taken away the screens would belong to nobody. Of three new directions the one won that has **an idea of its own that carries information** (a window lights up for every five minutes). Before a new screen ask: what does this picture, colour or shape tell? If nothing, leave it out. Does it stand on the neighbouring screens in the same way? Then change the layout, not the decoration.

Chosen, not a default: round, toy-like shapes in the **3D** town, the arched main button, dark walls with lit windows. Everything below applies normally.

---

## Layout

### 1. Cards inside cards
- **Problem:** a panel inside a panel inside a sheet; borders and radii stacked three deep. [Impeccable /slop; ralabs; OpenAI frontend prompt]
- **Bad:** the ≡ sheet: a rounded drawer containing rounded `.card`s containing rounded buttons; record rows as rounded boxes inside a rounded card.
- **Good:** one surface (the sheet), groups separated by spacing and a hairline divider; list rows as plain rows with a divider.
- **Fix:** keep one containment level per surface; use `--space-*` gaps and `border-top: 1px solid var(--line)` between groups.
- **Allowed when:** the inner item is a distinct interactive object you pick or drag (a shop item, a place photo tile).

### 2. Everything in a card
- **Problem:** single numbers or one-line facts get their own box. [ralabs "containers standing in for hierarchy"]
- **Bad:** three equal stat cards (今日 / 連続日数 / 合計) each a full card.
- **Good:** one large number, and the week as a street whose windows are its minutes.
- **Fix:** remove the container, rely on size and weight.
- **Allowed when:** the content is a tool or repeated item.

### 3. Identical grids regardless of content
- **Problem:** every list is a 2- or 3-column grid of equal tiles. [Impeccable; avoid-ai-design L2]
- **Fix:** choose the layout from the content: places = photographs, the open ones first and large; quests = a lighthouse and a list; friends = list; store = shelves; その他 = two pictures and two columns of words.
- **Allowed when:** items are truly equivalent and visual (place photos, store items).

### 4. Equal sizes for unequal importance
- **Problem:** primary and secondary actions look the same size and weight. [Refactoring UI; adhamdannaway #12]
- **Fix:** one yellow `.btn.main` per view; `.btn` second; `.btn.quiet` third.

### 5. Center everything
- **Problem:** long text and lists centred. [adhamdannaway #9]
- **Fix:** start-align text; centre only short headings, single numbers and dialogs' single call to action.

### 6. Panels covering the primary navigation
- **Problem:** a sheet or panel slides over the bottom bar so its buttons can't be reached. (Found in this app, 2026-11-30.)
- **Fix:** every overlay ends at `--bar-gap` (the bottom bar and the safe area) or hides the bar on purpose with a visible close.

### 7. Monotonous spacing
- **Problem:** the same gap everywhere, so groups don't read as groups. [Impeccable; Refactoring UI "more space around groups than inside"]
- **Fix:** inside a group `--space-2`/`--space-3`; between groups `--space-5`/`--space-6`.

## Colour

### 8. Purple-blue gradient accents
- **Problem:** indigo→violet gradients on buttons, headers, text. [avoid-ai-design C1; OpenAI]
- **Fix:** solid colours. The sky has bands with hard edges, not a gradient.

### 9. Gradient text
- **Bad:** `background-clip:text` on headings. [avoid-ai-design C6]
- **Fix:** solid `--ink`; emphasis by size or weight. Never allowed.

### 10. Decorative glow
- **Problem:** coloured glows and blur blobs on UI that isn't a light. [developersdigest #8; avoid-ai-design C11]
- **Fix:** glow only on lights in the 3D world and on the character of the reward card. A lit window in the interface is flat yellow on a dark wall.
- **Allowed when:** the element represents light (Focusfamily brand).

### 11. Several accents fighting
- **Problem:** blue, yellow, purple, pink and green all used for emphasis. [ralabs #3; adhamdannaway #13]
- **Fix:** yellow = light (window, star, the one main button), ink = everything else, `--stamp` = はなまる, a subject has its own colour. The colourful things are the town and the people.

### 12. Colour as the only signal
- **Bad:** a green dot alone meaning "open". [Vercel; WCAG 1.4.1]
- **Good:** green pin + name; lock icon + "あと30分" for locked.
- **Fix:** pair every colour state with an icon or text.

### 13. Low-contrast muted text
- **Problem:** grey words under 4.5:1; tiny 10–11px labels. [Impeccable; adhamdannaway #2]
- **Fix:** `--soft` is the lightest text there is; never under 12px; check with `tools/audit.mjs`, by day and in the evening.

### 14. Glassmorphism
- **Problem:** blurred translucent cards over busy backgrounds. [developersdigest #17]
- **Fix:** panels are opaque. No backdrop blur.

## Typography

### 15. ALL-CAPS / spaced-out labels and eyebrows
- **Problem:** tiny tracked uppercase labels above every heading. [developersdigest #16; Impeccable]
- **Fix:** Japanese has no case; don't add English eyebrow labels at all. Labels are plain `--fs-2` `--soft`.

### 16. One accented word in a headline
- **Problem:** one word coloured or italic for flair. [Impeccable; avoid-ai-design SD5] **Fix:** whole headline one style.

### 17. Headline too big / hierarchy too flat
- **Fix:** use the scale of `typography.md` only; at most two sizes per card (title + body); numbers that matter use `--fs-7`.

### 18. Too many weights / fonts
- **Fix:** two voices: "FF Daimei" for titles, "FF Maru" for the rest (other letters are the choice of the student, never of a screen); weights 500 (body), 700 (emphasis), 800 (titles and numbers from 18px).

### 19. Unbalanced line breaks
- **Fix:** `text-wrap: balance` on headings, `pretty` on paragraphs; avoid single-character orphans in Japanese (e.g. "ム" alone on a line).

### 20. Jittering numbers
- **Fix:** `font-variant-numeric: tabular-nums` on timers, wallet, counts, tables. [Vercel]

## Components

### 21. Icon on every item
- **Problem:** decorative icon tiles above every heading. [Impeccable; developersdigest #12]
- **Fix:** icons where they speed recognition (bottom bar, rows of a menu, signs in the town), one solid shape in the colour of the words, no tile behind it; not on headings or body text.

### 22. Emoji as interface icons
- **Problem:** emoji render differently per OS and read as unfinished. [UI UX Pro Max; developersdigest #15]
- **Fix:** `js/icons.js`. What is missing there is drawn there.

### 23. Pills everywhere
- **Problem:** every control a 999px pill. [avoid-ai-design K2]
- **Fix:** no pills. Small corners (`--r-s`) for what can be pressed, `--r-l` for sheets; an arch only for windows, the main button and pictures of places and people.

### 24. Ghost cards (hairline border + big soft shadow)
- **Fix:** no card at all: a heading, rows, a line. A shadow only under a sheet and under a sign over the 3D picture. [avoid-ai-design K9]

### 25. Several primary buttons in one view
- **Fix:** exactly one `.btn.main` visible per view, the bar included: `Bar.quiet()` turns はじめる into an outline. In a list only the first 受け取る is yellow. [Refactoring UI]

### 26. Non-interactive things that look clickable / clickable things that don't
- **Fix:** hover/active state on every interactive element; nothing else gets a pointer cursor or hover lift. [Vercel "no dead zones"]

### 27. Disabled without reason
- **Bad:** a greyed "まだ入れません" with no explanation. **Good:** "あと30分集中すると開きます" + progress.
- **Fix:** every disabled control states why and what to do.

## Motion

### 28. Everything animates
- **Fix:** one standout per screen (reward glow, unlock line, hop); panels pop ≤ 220 ms; no scroll-triggered reveals. [Taste; Vercel]

### 29. Bounce/elastic easing on routine UI
- **Fix:** ease-out, no overshoot, for dialogs and sheets. [Impeccable]

### 30. `transition: all`, animating layout properties
- **Fix:** list properties; animate only `transform` and `opacity`. [Vercel]

### 31. Ignoring reduced motion
- **Fix:** every motion behind `REDUCED`/`REDUCED_UI` or the CSS media query. Already in place; keep it.

### 32. Constant decorative motion
- **Fix:** ambient motion is limited to the 3D world (petals, clouds, breathing people); UI chrome is still.

## Copy

### 33. Vague buttons ("OK", "送信", "続ける")
- **Fix:** name the result: "入る", "申請する", "あかりを贈る ✨5", "受け取る". The toast echoes the same verb ("申請しました").

### 34. Explaining the UI in the UI
- **Problem:** permanent hints describing how to use the app. [OpenAI frontend prompt]
- **Fix:** hints show on the first visits only (`hintN`), then disappear.

### 35. Invented numbers
- **Problem:** fake user counts or stats. [avoid-ai-design L4]
- **Fix:** sample people are labelled 見本 on their name tags, by a small sign in the views from the seat, in profiles and in the list of the room, are paler than real people, three at most (none where three real students sit), are in no number, and have no invented flag, streak or hours; never present samples as real users in marketing or stats.

### 36. Errors that don't help
- **Bad:** "うまくいきませんでした". **Good:** "通信できませんでした。電波のよい所でもう一度「申請」を押してください。"
- **Fix:** say what happened and what to do.

### 37. Empty screens with nothing to do
- **Fix:** every empty state has one next action button. [Refactoring UI; Vercel]

## Sources
- Impeccable — https://impeccable.style/slop (62 detector rules), https://github.com/pbakaus/impeccable
- avoid-ai-design — references/ai-tells-catalog.md (first ~40k chars read)
- Taste Skill — skills/taste-skill/SKILL.md v2.5.1
- UI UX Pro Max — data/ux-guidelines.csv (141 rows)
- Vercel Web Interface Guidelines — AGENTS.md
- Refactoring UI notes — maibuith.com/notes/refactoring-ui
- 16 UI tips — adhamdannaway.com
- AI design slop — developersdigest.tech; ralabs.org
- OpenAI frontend prompt — developers.openai.com/api/docs/guides/frontend-prompt
- Not readable: sloppatterns.com (client-rendered), Practical UI and Refactoring UI full content (paid).
