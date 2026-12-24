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

The one that changes: ten minutes of the subject that was marked むずかしかった yesterday, if there is one; otherwise by turns a second subject and one to-do of 今日やること. The ten minutes also stand as the first line of 今日やること; one tap sets subject and length. With only one subject it is always the to-do.

Records typed in (手入力) fill the ring and give the stamp, but no task is paid for them: 「手入力をふくむので、あかりはつきません」 stands beside the goal until the timer alone gets there (`E` in `js/day.js` holds the measured records).

They are paid by themselves with the reward card. What was done but not paid yet (a to-do ticked after the last session, a session in strict mode) comes with the next card within 7 days. A task that was not done is never mentioned again.

## The week
- 「今週 4/5日」, Monday to Sunday. Five days are the aim, two are free. In the first week only as many as were still possible (whoever begins on a Wednesday: 3).
- A day counts from the first recorded minute.
- Longer: weeks in a row, all reached weeks, and the best row. A week below the aim ends the row, but the screen then shows the sum and the best, not a 0.
- Looks: 星を数える人 opens after 3 days in one week, 雨の日の散歩人 after 5. Once open they stay open; whoever had them from a row of days before keeps them.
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

## Records typed in, corrected, deleted
- 記録を足す in きろく: subject, minutes (1 to 600), day, note, how it went; marked 手入力. It counts in the student's own sums, the goal, the week and the subject goals, never for あかり, places, looks, quests, the story, the profile or a ranking, and it is never sent (`timed` in `index.html` = the records without them).
- Every record can be corrected. A measured one can only become shorter (its first length stays in `was`). Deleting has 元に戻す for 5 seconds. あかり that were paid stay; places and looks follow the records; a stamp that is not true any more goes unless it was paid.
- A record that was sent is deleted on the server (`delete_session`, schema14.sql) and sent again under the same id when it still exists. Until there is a connection and the function, the ids wait (`sessdel`).

## The reward card
- One tap, never needed: よくできた / まあまあ / むずかしかった (`feel` in the record, only on the device, no あかり for it), and the to-do of the session with a box to tick. Not on the very first card.
- Quests that are finished are paid in the same card, together with the tasks (`Day.card`, `Quests.settle`): three lines at most, one on a low screen. What was finished without a session can still be taken in the quest book.
- **One offer on a card**, the first of the list `OFFERS` in `index.html` that is due: backup, home screen, exam date (受験, three cards at most), a plan for tomorrow, the way to My Home. A new offer goes into this list and nowhere else.
- **The first reward** is three short cards (`First`): what was earned and what あかり are for; the character is born and gets a name (it stays on the device, `prefs.spName`); tomorrow, and what is open now. とばす and ✕ end them.
- **Until the first finished session** there is no wallet, no dot for quests and no store in その他.

## Night and long days
Words and the order of the two answers. Study is never blocked and never pays less (`careOf`, `breakOf` in `js/day.js`).

| When | The card says | Main answer | Break |
|---|---|---|---|
| 23:00 to 04:00 | once a night: おそい時間になりました。… | 今日はここまで (ends the break too) | 5 / 10 min |
| three hours in a day, and each three after that | 今日は…集中しました。長めに休みましょう。 | 休憩する | 20 min |
| 90 minutes with no break of 4 minutes | …つづけて集中しました。すこし休みましょう。 | 休憩する | 10 min |

もう1回集中する is always there as the second button. After a break at night the card asks ここまでにしますか？

## Tomorrow
- One line when the goal is reached or from 20:00: which day of the week tomorrow would be, or that a day off is fine. After midnight it says つぎの日.
- あしたの同じ時間に予定を入れる saves a calendar file made on the device (`calFile`), once a day, not for sessions that began after 22:30 or before 5:00.

## The welcome card
On the first opening of a study day (`Hello`, `prefs.helloD`): name, yesterday's minutes, the days of this week, the first open to-do (or today's subjects of the plan) and one button that starts the timer with the last room, subject and length. After three days away, or with no record yet: ten minutes. Never on the first day, over a running session, or when today already has a record.

## はなれた時間
Minutes in which the screen was off or another app was in front are written into the record as はなれた時間. They are shown as they are, with the note that studying on paper is among them. They change neither the minutes nor the reward, and stay on the device.
