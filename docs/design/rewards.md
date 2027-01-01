# Rewards: today's goal, small tasks, the week, the sums

What a student gets, when, and why. The rules stand in `js/day.js`, `js/journey.js` and `js/quests.js` (no screen, no storage: it is handed the records and answers), the screen in `js/app/records.js` (`Day`) and `js/app/today.js`. `node tools/daytest.mjs` checks both. Change the numbers here and there in the same commit.

## The three rules behind it
1. **It is fine to stop.** Every day has an end that can be reached. When the goal is reached the app says so and does not ask for more: from that card on the quiet answer is the yellow one, no next station is named, and the break ends with ここまでにしますか？.
2. **Nothing is taken away.** No counter jumps back to 0, no list of what was missed, no points lost, no word like 途切れた or 失敗. The best record is always shown.
3. **While a session runs there is nothing but the time.** No house of the goal, no tasks, no points.

## The day
- The study day begins at 04:00 (`dayKey`). A session belongs to the day in which it began.
- **Goal in minutes**, proposed from いちばんの目標: 受験 60, 定期テスト 30, 資格 45, 読書 20, そのほか and no answer 30. The student changes it any time, 15 to 480 in steps of 5.
- Reached: the reward card shows the stamp 「今日の目標、達成！」 and that today is enough; the day has the stamp in the calendar. The stamp stays with the goal of that moment: a goal changed afterwards counts from the next day.
- A small house whose four windows light with the share of the goal stands in the place chip (town and rooms) and in the timer sheet, only before a session. It is the way to the sheet 今日の目標.

## Three small tasks a day
| Task | Done when | あかり |
|---|---|---|
| 1回集中する | one session is recorded | 5 |
| 今日の目標まで集中する | the goal is reached | 10 |
| one that changes | see below | 5 |

The one that changes: ten minutes of the subject that was marked 難しかった yesterday, if there is one; otherwise by turns a second subject and one to-do of 今日やること. The ten minutes also stand as the first line of 今日やること; one tap sets subject and length. With only one subject it is always the to-do.

Records typed in (手入力) light the windows and give the stamp, but no task is paid for them: 「手入力を含むので、あかりはつきません」 stands beside the goal until the timer alone gets there (`E` in `js/day.js` holds the measured records).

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
- 記録を足す in 記録: subject, minutes (1 to 600), day, note, how it went; marked 手入力. It counts in the student's own sums, the goal, the week and the subject goals, never for あかり, places, looks, quests, the story, the profile or a ranking, and it is never sent (`timed` in `js/app/records.js` = the records without them).
- Every record can be corrected. A measured one can only become shorter (its first length stays in `was`). Deleting has 元に戻す for 5 seconds. あかり that were paid stay; places and looks follow the records; a stamp that is not true any more goes unless it was paid.
- A record that was sent is deleted on the server (`delete_session`, schema14.sql) and sent again under the same id when it still exists. Until there is a connection and the function, the ids wait (`sessdel`).

## The reward card
- **Order**: minutes and あかり, what opened, rest, how it went and the to-do, today's goal, tomorrow, what was paid, the next station. What opened must be in sight without scrolling at 390x664, 360x640 and 320x568: on such a card the line about tomorrow is left out, and on low screens also the subject and the next station; several tasks become one line.
- A thing is only paid when the student did it: the furniture of a new home (`STARTER`) does not count as placed.
- One tap, never needed: よくできた / まあまあ / 難しかった (`feel` in the record, only on the device, no あかり for it), and the to-do of the session with a box to tick. Not on the very first card.
- Quests that are finished are paid in the same card, together with the tasks (`Day.card`, `Quests.settle`): three lines at most, one on a low screen. What was finished without a session can still be taken in the quest book.
- **One offer on a card**, the first of the list `OFFERS` in `js/app/reward.js` that is due: a new part of the story, backup, home screen, exam date (受験, three cards at most), a plan for tomorrow, the way to My Home. A new offer goes into this list and nowhere else.
- **The first reward** is three short cards (`First`): what was earned and what あかり are for; the character is born and gets a name (it stays on the device, `prefs.spName`); tomorrow, and what is open now. とばす and ✕ end them.
- **Until the first finished session** there is no wallet, no dot for quests and no store in その他.

## The quest book (ともるのクエスト帳)
Ten chapters with the names and the numbers of the story; rules in `js/quests.js`, `node tools/questtest.mjs` checks them.
- **Any four of five tasks** finish a chapter, so that nobody is locked out by one of them. The fifth can still be done and is paid.
- **Every chapter can be finished alone.** A task with other people asks for time next to somebody, sample people (見本) included. Nothing needs a friend, a message or a gift.
- **A chapter opens at the hours of the story chapter with the same number** (first day, 3, 8, 15, 25, 40, 60, 85, 120, 160 h), once the one before it is finished. One chapter runs at a time.
- **Only what happens after a chapter opened counts**: sessions that end later, things that the student put down (not the starter furniture), days whose goal was reached later. A chapter opens after a session was counted, so the session that opens it counts for none of its tasks. A thing counts while it stands in the garden (`p` on the item: when it was put down): the same bench placed three times is one thing. Reading a chapter of the story counts whenever it was read.
- Paid with the reward card (`Quests.settle`) or by a tap in the book: 15 to 100 あかり a task; chapters pay 40, 110, 240, 250, 300, 300, 350, 350, 400, 500.
- Saved: `prefs.qAt` (when a chapter opened), `prefs.qn` (counts without a record: minutes next to somebody, change of clothes, to-dos), `prefs.qc` (taken tasks, also those of older versions), `prefs.qb` (finished chapters).

## The store
- A new student begins with 100 あかり and the starter furniture: the second or third session buys something chosen. Whoever had something saved before 24 December 2026 keeps what they had.
- Most things cost 5 to 800. Three large goals are for weeks: あずまや 1,500, 木の上の家 2,200, 小さな灯台 3,000. One of everything is about 12,000 あかり, more than 100 hours.
- One tap buys, and for five seconds 元に戻す gives every あかり back (`bought`), also when the thing already stands in the garden, is being moved or is worn. No question before it. Two taps on the same price within 0.6 s are one. Whoever buys the same thing again while the message stands reads 「2こ買いました」 and can take all of them back. Bought with the keyboard or a screen reader, the message stands for 20 seconds.
- あかり are the only points. Coins and プレミアム wait behind `PAY = false`; 王冠 costs 300 あかり and 星めがね 180 (they were 50 and 30 coins). Coins of older versions became 6 あかり each.
- What study opened never closes again (`prefs.placeOn`), and places are never sold.
- No lamps for the room: the floor lamp is not sold any more (`SHOP_OUT`). Who has one keeps it.

## The road (物語)
One line of stations in study hours; the page 物語 shows it. When something stands on it and how the character looks is in `js/journey.js`; the words and pictures of the story are in `js/story.js`, loaded when they are needed. `daytest.mjs` parts j, k and l check it.

| On the road | Opens at |
|---|---|
| Places, looks | the minutes in `UNLOCK` and `SKIN_UNLOCK`: change them there, the road follows |
| The character | first session, 1, 3, 10, 25, 50, 100, 200, 400 h |
| Chapters 1 to 10 | first session, 3, 8, 15, 25, 40, 60, 85, 120, 160 h |
| Episodes, one page each | every 5 h from 20 to 200 h where no chapter stands |
| Memorial stones | every 10 h from 210 h |

- **One number.** The reward card and the page name the next station only, with one bar. It is never more than 5 hours away up to 200 h, 10 after that. What comes later is drawn as an empty stone without words. The ring around the character shows the way to its next form; how long that takes is said only from 10 hours before.
- **What opened** is told once, on the reward card: a place, a chapter or a new form large, the rest in one line. 「…」を読む is then the offer of the card, except when the card asks for rest. A dot at その他 and 物語 waits until the page was opened. Things that were open before are never news.
- **Places** are no stations any more once five invited friends have opened them all.
- **Friends** (`Circle`): a cheer costs nothing, goes once a day to the same person and stands on the next reward card of whoever gets it. An invited friend counts with the first 25 minutes: one opens the next place (`P.invPlace`, no station then), three bring the pair outfit to both sides (`P.pair`), five open every place. A promise that both kept (10 minutes or more at that time) gives both 10 あかり, once.
- **The board** counts days on which the own goal was reached, then hours, 10 a day at most. Five people and the own place; whoever does not want to be on it is not. Nothing says who did not study, in a group neither.
- **Not in hours**: looks for sessions or weeks, and the quest chapter, stand beside いまここ, not on the bar.
- **The character** is born with the first session, has the colour of the most studied subject from 10 h, shines when today's goal is reached and rests under its leaf at night, on a free day once the week is reached, and when a break is due. It is never sad, never shrinks and never asks for anything.
- **The story**: ともる looks for the diary of the lighthouse and finds that it was only asleep. Two or three sentences a page, one picture of its own for each page. No motto, no lamps, and no promise that studying lights the town: 灯り belongs to the story and is not a mechanic. A new page goes into `BOOK`; the check refuses a picture that is there already.
- Read marks are kept by chapter number (`prefs.read`): never renumber.

## Night and long days
Words and the order of the two answers; the welcome card does not come from 23:00 to 04:00. Study is never blocked and never pays less (`careOf`, `breakOf` in `js/day.js`).

| When | The card says | Main answer | Break |
|---|---|---|---|
| 23:00 to 04:00 | once a night: おそい時間になりました。… | 今日はここまで (ends the break too) | 5 / 10 min |
| three hours in a day, and each three after that | 今日は…集中しました。長めに休みましょう。 | 休憩する | 20 min |
| 90 minutes with no break of 4 minutes | …続けて集中しました。すこし休みましょう。 | 休憩する | 10 min |

もう1回集中する is always there as the second button. After a break at night, or once the goal is reached, the card asks ここまでにしますか？

## Tomorrow
- One line when the goal is reached or from 20:00: which day of the week tomorrow would be, or that a day off is fine. After midnight it says つぎの日.
- あしたの同じ時間に予定を入れる saves a calendar file made on the device (`calFile`), once a day, not for sessions that began after 22:30 or before 5:00.

## The welcome card
On the first opening of a study day (`Hello`, `prefs.helloD`): name, yesterday's minutes, the days of this week, the first open to-do (or today's subjects of the plan) and one button that starts the timer with the last room, subject and length. After three days away, or with no record yet: ten minutes, for this one session only (`startOnce`: もう1回 knows them, the usual length comes back). The timetable of 定期テスト starts from here, and from 続きから, only when the student has chosen it himself. Never at night, on the first day, over a running session, or when today already has a record.

## 離れた時間
Minutes in which the screen was off or another app was in front are written into the record as 離れた時間. They are shown as they are, with the note that studying on paper is among them. They change neither the minutes nor the reward, and stay on the device.
