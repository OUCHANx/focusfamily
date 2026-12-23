# UX guidelines

## Core flow
Open app → town (I see people studying) → pick a building (card shows who's inside and what opens next) → 入る (walk in, standing) → tap a free chair → set minutes → はじめる → focus → reward (glow, coins) → stay or leave.
Every change must keep this flow at most one tap per step.

## Principles
1. **The town answers first.** Before any text, the 3D world shows status: people at their desks, each name tag with a dot (orange = focusing, green = on a break, purple = solo card); locked buildings dimmed with a lock and "あと◯分".
2. **One decision per moment.** The building card asks one thing (入る). The timer asks minutes (with a preset) and subject (optional).
3. **Never trap.** Every panel closes by ×, Esc, tapping outside (dialogs) or dragging down (phone sheets). The first bar button always takes you up one level (立つ → 外へ → ホーム).
4. **Explain locked things.** A disabled control states the condition and the progress (あと30分集中すると開きます).
5. **Undo over confirm.** Removing a friend or deleting a record shows a toast with 元に戻す for 5 s; confirm dialogs only for blocking and data reset.
6. **Remember.** Last place, seat, minutes, subject and view persist (`focusfamily.v1.*`).
7. **Feedback within 100ms.** Every tap shows a pressed state; async actions show "…中".
8. **Respect focus.** During a session, nothing pops up except the end of the timer. Toasts are held.
9. **Safe by design for minors.** Strangers exchange only stamps; written words reach only friends and members of the same invitation-code group, and the panel names who will read them (nobody else gets them); a stranger's nickname is not shown beside a stamp; friend requests need approval; block always reachable from a profile.
10. **Honest.** Sample people always carry the word 見本 and are never added to the number of real people; payments say 準備中.

## Copy
- Plain, warm, short. Verbs for buttons; the toast repeats the verb in past tense (申請する → 申請しました).
- Errors: 何が起きたか + どうすればいいか. E.g. 「通信できませんでした。電波のよい所でもう一度押してください。」
- Units always: 分, 時間, 日, 人, 灯り.
- Japanese only; Focusfamily is the only English.

## Toasts
- Bottom-centre, above the session bar, never over an input or the primary button.
- Duration 2.2s + 70ms per character, ≤ 6s; held while touched. Errors that need action stay until fixed (inline).
- `role=status`, `aria-live=polite`.

## Navigation map
- Bottom bar (≤ 6): ホーム/外へ/立つ · 場所 · クエスト · ストア · タイマー · その他.
- More sheet: friends, calendar, records, exam, story, settings, closet, home, feedback.
- Pages (header nav): へや · きろく · 受験 · 物語 · せってい.

## Review questions (ralabs)
1. What is the one job of this screen? 2. Which decisions here are Focusfamily-specific? 3. What could be removed? 4. Where does hierarchy come from structure, not containers?
