# Rewards: today's goal, small tasks, the week, the sums

What a student gets, when, and why. The rules stand in `js/day.js` (no screen, no storage: it is handed the records and answers), the screen in `index.html` (`const Day`, `today's goal on the screen`). `node tools/daytest.mjs` checks both. Change the numbers here and there in the same commit.

## The three rules behind it
1. **It is fine to stop.** Every day has an end that can be reached. When the goal is reached the app says so and does not ask for more.
2. **Nothing is taken away.** No counter jumps back to 0, no list of what was missed, no points lost, no word like 途切れた or 失敗. The best record is always shown.
3. **While a session runs there is nothing but the time.** No ring, no tasks, no points.

## The day
- The study day begins at 04:00 (`dayKey`). A session belongs to the day in which it began.
- **Goal in minutes**, proposed from いちばんの目標: 受験 60, 定期テスト 30, 資格 45, 読書 20, そのほか and no answer 30. The student changes it any time, 15 to 480 in steps of 5.
- Reached: the reward card shows the stamp 「きょうの目標、達成！」 and that today is enough; the day has the stamp in the calendar. The stamp stays with the goal of that moment: a goal changed afterwards counts from the next day.
- The ring stands in the place chip (town and rooms) and in the timer sheet, only before a session. It is the way to the sheet 今日の目標.

## Three small tasks a day
| Task | Done when | あかり |
|---|---|---|
| 1回集中する | one session is recorded | 5 |
| 今日の目標まで集中する | the goal is reached | 10 |
| one that changes | see below | 5 |

The one that changes: ten minutes of the subject that was marked むずかしかった yesterday, if there is one; otherwise by turns a second subject and one to-do of 今日やること. With only one subject it is always the to-do.

They are paid by themselves with the reward card. What was done but not paid yet (a to-do ticked after the last session, a session in strict mode) comes with the next card within 7 days. The very first card only explains あかり and pays no task. A task that was not done is never mentioned again.

## The week
- 「今週 4/5日」, Monday to Sunday. Five days are the aim, two are free. In the first week only as many as were still possible (whoever begins on a Wednesday: 3).
- A day counts from the first recorded minute.
- Longer: weeks in a row, all reached weeks, and the best row. A week below the aim ends the row, but the screen then shows the sum and the best, not a 0.
- Looks: 夜更かしの星 opens after 3 days in one week, 雨の日の散歩人 after 5. Once open they stay open; whoever had them from a row of days before keeps them.
- Other people never see any of this.

## あかり for a session
One per minute, and a bonus for finishing:

| Length | Bonus | Together, at the shortest |
|---|---|---|
| under 15 min | 0 | 5 min: 5 |
| 15 min | 5 | 20 |
| 25 min | 10 | 35 |
| 50 min | 20 | 70 |
| 90 min | 30 | 120 |

- Stopped before the end: the minutes, no bonus. The blocks of an exam timetable count like sessions of their length.
- Sessions count towards looks and quests from 15 minutes. Shorter ones are recorded and paid by the minute. Those recorded before this rule still count.
- Why: with the same bonus for every length, five sessions of 5 minutes paid more than twice as much as one of 25.

## はなれた時間
Minutes in which the screen was off or another app was in front are written into the record as はなれた時間. They are shown as they are, with the note that studying on paper is among them. They change neither the minutes nor the reward, and stay on the device.
