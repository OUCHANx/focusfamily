# UX guidelines

## Core flow
First day: character → まず25分やってみる → focus. Later: open app → 続きから → focus. The walk is the other way in, never the only one:
Open app → town (I see people studying) → pick a building (card shows who's inside and what opens next) → 入る (walk in, standing) → tap a free chair → set minutes → はじめる → focus → reward (あかり, streak) → stay or leave.
Every change must keep this flow at most one tap per step.

## Principles
1. **The town answers first.** Before any text, the 3D world shows status: people at their desks, each name tag with a dot (orange = focusing, green = on a break, purple = solo card); locked buildings dimmed with a lock and "あと◯分".
2. **One decision per moment.** The building card asks one thing (入る). The timer asks minutes (with a preset) and subject (optional).
3. **Never trap.** Every panel closes by ×, Esc, tapping outside (dialogs) or dragging down (phone sheets). 町 in the bar always leads one step back: it closes what is open, leaves a page, asks どこへ行く？ on a seat, and leads out of a room or マイホーム.
4. **Explain locked things.** A disabled control states the condition and the progress (あと30分集中すると開きます).
5. **Undo over confirm.** Buying something, removing a friend or deleting a record shows a toast with 元に戻す for 5 s; confirm dialogs only for blocking and data reset.
6. **Remember.** Last place, seat, minutes, subject and view persist (`focusfamily.v1.*`).
7. **Feedback within 100ms.** Every tap shows a pressed state; async actions show "…中".
8. **Respect focus.** During a session the screen is one block with the time over the room; every button goes after 4 s. Nothing pops up except a pause, the end of the timer and, for whoever has switched it on, one line five minutes before a promise with friends (later it would be untrue): other messages wait or are only read aloud (`Toast.MUTE`), dots stay away. What wakes the screen never presses anything.
9. **Safe by design for minors.** Strangers exchange only stamps; written words reach only friends and members of the same invitation-code group, and the panel names who will read them (nobody else gets them); a stranger's nickname is not shown beside a stamp; friend requests need approval; block always reachable from a profile.
10. **Honest.** Sample people carry the word 見本 in every view, also in the views from the seat, wear the soft colours of a pastel drawing (never one chalk white), do not sit right in front of the student, three at most, gone where three real students sit, and never part of a number. Where few people are, one true line stands instead (今日ここで◯人が勉強しました, from three up); payments say 準備中.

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
- Bottom bar, the same five places on every screen: 町 · 記録 · はじめる · 友だち · その他 (`Bar` in js/app/bar.js, `tools/navtest.mjs`).
  - 町: closes an open sheet; from a page back to the 3D view; on a seat どこへ行く？; in a room or マイホーム out to the town; in the town the list of places.
  - はじめる: without a seat a free seat in the last used room with the timer sheet open (the first time 中央図書館); on a seat it starts with the subject and minutes shown above the bar (「英語・25分 変える」 opens the sheet). While a session runs the button shows the time and opens the panel (list of today, seat, music), a second tap folds it; from a page it leads back to the room. In a pause it says 再開する, in a break 続ける.
- その他, one sheet: あなたの町 (マイホーム, クローゼット, ストア, クエスト, 物語) / 勉強 (受験・テスト, カレンダー: the month in 記録) / アプリ (音楽, 設定, 使い方, 感想を送る). No numbers, no forms, no news in it.
- 「続きから 中央図書館・英語・25分」 above the bar in the town (after the first seat): last room, subject and length, seated and running with that one tap.
- First visit: character card → one choice (`Start`): まず25分やってみる (seat at a long table of the library, 25 minutes, starts at once: two taps in all, one load) or 町を歩いてみる (the walk with the coach, six taps at most). `tools/firstvisit.mjs` walks both ways.
- Chapter 1 of the story is the present for the first session. It is offered when the next room is entered or the second reward card is closed (`Ch1`), with two plain buttons, until it was answered; then it waits under 物語. The first reward itself is three short cards (`First`): what was earned, the character and its name, tomorrow and what is open now.
- Until the first finished session there is no wallet, no dot for quests and no ストア in その他.
- Every later day begins with one welcome card (`Hello`): yesterday, the week, the first open to-do and one button that starts the timer. It is not a dialog: the bottom bar works beside it, and it goes when anything else is opened.
- A room before a session: view button top right 席 → 全体 → 歩く (which angle 席 shows is a setting: 席からの見え方); 席を立つ in the timer sheet and on the own name tag; 音楽と環境音 in the timer sheet and under その他.
- おまかせ and はじめる choose a seat at a long table near real people (`freeSeat`); booths and single seats are only taken by those who choose them.
- Place chip (top left): the list of places; on top the summary of the town or the room (who is here, free seats, days until the exam, 町へ出る).
- Today's goal (`docs/design/rewards.md`): a small house in the place chip whose windows light with the share, and one row on top of the place list, in the timer sheet and in 記録; all rows open the same sheet 今日の目標 (goal, three tasks, week). Only before a session: while one runs none of it is drawn.
- あかり chip (town and マイホーム, not in study rooms): the store.
- A running session: the block with the time, nothing else. A tap anywhere, a key or the mouse brings for 4 s: the bar, the chips and above the bar 一時停止 · 終わる · やること (opens the panel with the list of today in sight; 音楽と環境音 above it, the seat below). A used pause leaves that row, a break has only 続ける in the bar; the panel holds the rest. A panel or page that was open never changes the picture of the room. Whatever ends a running session asks first and names the minutes, also 席を立つ at home. (`tools/edgetest.mjs`) 一時停止: the buttons stay, 再開する is the middle of the bar. 60 s without a touch: the dark picture; one tap leads back. (`tools/calmtest.mjs`)
- 今日やること (`renderTodo`): the box ticks, a tap on the words takes the to-do for the next session with its subject and length (they come from its words or its last session). The running one is marked いま, the reward card offers to tick it, 記録 keeps the finished ones with their minutes.
- 記録, one page: today, goal and to-do; this week beside the last one up to the same day; then one month with ‹ ›: calendar (a tap on a day shows its records), records with 記録を足す, share of the subjects, hours of the day, finished to-dos. A tap on a record opens the sheet to correct or delete it. (`tools/logtest.mjs`)
- 1週間の計画 (`PlanSheet`, `js/plan.js`), one sheet, opened from 受験・テスト, 記録, 設定 and the bars in the timer sheet: what for (template), the exam, the hours of each subject. The hours are `subjects[].goal`; today's goal is written into `goalMin` (there is no second goal). Up to three subjects of today stand in 今日やること; a tap sets the timer, ✕ puts one away for today, 計画を出さない puts all away. A week that is behind is never made up for.
- An exam: days until it in the town; one card in the morning (がんばってきてください); from the day after one card with all hours for it and つぎの目標は？. Never a question about the result. The card stays under 終わった試験.
- Scores (`ScoreSheet`, `renderScores`): only on this device, never beside those of others, no praise and no blame: the last one, the one before, one line.
- Pages (記録, 受験・テスト, 物語, 設定): one row with back and title.

## Review questions (ralabs)
1. What is the one job of this screen? 2. Which decisions here are Focusfamily-specific? 3. What could be removed? 4. Where does hierarchy come from structure, not containers?
