# Component guidelines: the parts of every screen (31 December 2026)

Every screen is built from these parts and from nothing else. Their rules stand once, at the top of `js/app/app.css` between `THE BASE PARTS` and `end of the base parts`; their HTML comes from `js/parts.js` (`import * as UI from "../parts.js"`). **A screen says only where a part stands and how large it is.** If a part is missing something, change the part. All of them in every state, by day and in the evening: `tools/parts.html` (through a local server; `?theme=sakura` for another colour).

`js/parts.js` makes words safe (`title`, `sub`, `val`, `name`, `say`, `text`). Not made safe: `pic`, `right`, `html`, `mid`, `more` and `at` (attributes as text: `at: 'data-a="open" id="x"'`).

## The five rules behind them
1. **A window is study time**: one lit window = 5 minutes, one evening of the week, one step of a chapter, one quarter of the goal. Nothing else is a window.
2. **The star is あかり**: flat, own shape, one yellow (`--star`), always `UI.price(n)` or `icon("spark")`. Never as decoration.
3. **Yellow is light** (`--lit`): lit windows, the star and **one** main button in a view. All other buttons have an outline in ink or a pale ground.
4. **Groups are parted by a line and by room**, not by boxes. No card in a card, no shadow under what can be pressed, no ledge.
5. **Small corners** (`--r-s`) for everything. Round above and straight below (`--arch`, `--arch-go`) only for windows, the main button and pictures of places and people.

## The tokens a part uses (all of them with their values: `design-system.md`)
| Token | For |
|---|---|
| `--ink` `--soft` `--line` `--off` | words, second words, lines between groups, rim of a field and a switch that is off |
| `--bg` `--card` `--panel` `--card2` | page, sheet, pale ground of chips and tiles |
| `--go` `--on-go` | the ink accent of the chosen colour: outline of a button, chosen chip, toast, line under a tab |
| `--lit` `--on-lit` `--star` | light: window, main button, star |
| `--wall` `--unlit` `--sky1…5` | the dark ground under windows, a dark window, the five bands of the sky |
| `--on-sky` `--on-sky-soft` | words on the sky bands: ink by day, light in the evening. Never across the edge of a band |
| `--fv-ink` `--fv-soft` | words on `--wall`, by day too |
| `--pick` `--pick-ink` `--pick-edge` `--press` | the chosen row or picture (pale, never yellow); while it is pressed |
| `--sign` `--sign-ink` `--sign-soft` `--sign-line` `--sh-sign` | what lies over the 3D picture: white by day, dark in the evening |
| `--hs-…` | the drawn houses: by day light walls, roofs of the 3D town and a lawn, in the evening one dark shape |
| `--house` `--house-roof` `--house-off` | the little house of the goal |
| `--stamp` | the red of はなまる and できた; nothing else |
| `--danger`, `--red` + `--on-red` | words and rim of a warning; the last button before something is deleted |
| `--r-s` 6, `--r-l` 20, `--r-ticket` 14 | every small corner; sheets and dialogs; the ticket |
| `--arch`, `--arch-go`, `--arch-l` | picture or window; main button; a whole round head, for a large window with a person or a place in it |
| `--sh-3`, `--sh-sign`, `--sh-rule`, `--sh-tab`, `--sh-on` | sheet, sign, line under a stuck head, line under a tab, line over the bar |
| `--title` | "FF Daimei": page titles, chapters, names of places, from 24 px up. Nowhere else |

Colours of subjects come from `catCol(cat)` (`js/app/log.js`) as `style="--c:…"`.

## Letters and numbers
- `UI.num(25, "分")` → `.num`: **every number of time**, round, bold, figures of one width, a small unit. Give it a size with `font-size` (`--fs-4` in a row, `--fs-7`/`--fs-8` in a head, larger on the clock). Only the study clock takes the figures the student chose (`--fig`).
- `.u-big`: the same style as the largest number of a view. One in a view.
- Titles of pages (`#hd h1`) and sheets (`.sh`) are done by the part. A heading inside a page is `.u-group>h3` in round letters.

## Buttons
| Class | When |
|---|---|
| `.btn` | the usual one: outline in ink, 44 high |
| `.btn.soft` | beside something more important: pale ground |
| `.btn.main` | the one main action: yellow, arched, 56 high. **One in a view**, in a list the first that can be taken (`.q-get.main`, 44 high) |
| `.btn.quiet` | words only: やめる, あとで |
| `.btn.danger`, `.btn.danger.last` | opens the question; really deletes. `.armed`: the second press does it |
| `.u-round` | one sign (− ＋ pencil), 44 × 44, always with `aria-label` |

While a `.btn.main` is seen over the town, `Bar.quiet()` turns はじめる in the bar into an outline. Call it after you show or hide one (`Bar.draw()` does it). The pages (受験・テスト and so on) count as well.

## Choices
| Part | HTML | When |
|---|---|---|
| Chip | `UI.chips(items, on, name)`, `.u-chip`; a row that rolls sideways `.u-chips`, one that wraps `.chips` | filter, subject; `<i style="--c:…">` is the dot of its colour |
| Tab row | `UI.tabs(items, on, name)`, `.u-tabs` | another page of the same thing; line under the chosen one |
| Joined row | `UI.seg(items, on, name)`, `.u-seg` | one of 2 to 5 short values: 15分 25分 45分, 自動 明るい 暗い |
| − value ＋ | `UI.stepper({…})` + `UI.onStep(el, fn)`, `.u-step` | a number |
| Switch | `UI.row({…, sw: true})`, `input.u-sw` | on or off, works at once |

`items` = `[[key, word, icon?], …]`. What is chosen is said by `aria-pressed` or `aria-selected`, never by a class.

## Lines
- `UI.group(title, [UI.row(…), …])` → `.u-group` > `h3` + `.u-rows` > `.u-row`. A row has an icon (`ic`) or a picture (`pic`), a title, one grey line (`sub`), a value (`val`), a switch or an arrow. The whole row is the button; 60 high; lines between rows come by themselves. No margin to the sides: a row begins where the page begins.
- `UI.person({name, state, say, pic, …})` → `.u-face`: the picture in an arch, the dot for the state.
- Fields: plain `input`, `select`, `textarea` with a `label.f` above. No class needed.
- `.u-ask` around two `.btn`: a question with two answers; the kind one at the right.
- `UI.say(text, {mood, title, btn, main})` → `.u-say`: an empty list, the first visit, praise. ともる without a bubble. **One on a screen, one button.** Other hints are plain text (`.note`).
- `UI.bar(share, name, {color})`, `UI.ring(share, html)`, `UI.price(n)`, `UI.stamp("できた", i)` (red stamp for a finished row, a little crooked by `i`).

## Heads, sheets, cards
- Page: `#hd` is one for all pages (way back and title); it gets a line when the page moves under it (`.stuck`). No landscape in a head.
- Sheet: `UI.sheetHead(title, icon, {id, tag})` → `.sh` > `h2` + `.close[data-shut]`. The title is large, the icon is not shown.
- `dialog.sheet`, `.places`, `.drawer`, `.hudL`, `.bcard`: up to 600 px they rise from the bar, as wide as the screen, round above; on larger windows a card with one soft shadow. `--pad` is the room at the sides: what shall reach the edge takes `margin-inline:calc(-1*var(--pad))`.
- A small question is a `dialog.askd`. The ✕ of `.bcard` floats over its picture.
- Over the sheet nothing yellow but its one main button.

## The frame
- **Top plate** `.stage .hud.tl` (house of the goal + place, あかり, connection) and `.hud.tright`: one white plate with thin lines; parts are `.chip` and `.round`.
- **Signs in the town** `.tag`, `.tag.big`: a closed place has the lock, an open one no mark; `.tag.me`, `.tag.friend`.
- **Ticket** `#b-cont` (`Bar.lastHTML()`): picture, place, subject, on the yellow end ▶ and the minutes. It keeps a gap to the bar; on a phone on its side without the picture, in the corner.
- **Bar** `#menu.menu`: four words with a solid shape, `.on` has a line above it. はじめる in the middle is yellow; `.quiet` = outline (something yellow leads); `.gone` = away while the timer sheet with its own はじめる is open; `data-k` = idle, run (time in an outline), paused, break.
- **Toast and hint** `.bubble`: `msg("key")`; `Slot` finds a free place.

## その他, places, settings, the card of a person
- **Portrait** `myPortrait()`, `portraitOf(who, color, smp)` (`js/app/friends.js`): head and shoulders of the own 3D person in an arch, taken by `js/faces.js` (view `me`). Where 3D cannot be drawn stands the most similar of `assets/skins/me_1…8.webp`. Friends in one list get different ones as long as enough of them fit the colour of their hair (`photoOf`), the same friend always the same. In lists of people `myFace()` and the small faces stay.
- **その他** `.mg`: home and portrait, two halves, two columns of words (`.mg-cols`, `.mg-l`) whose lines meet; on a phone on its side the pictures stand at the left.
- **Place** `.bcl`, `#plList`: a closed place has only the lock. Only the next one to open has the wall of windows (`nextWall()` in `js/app/places.js`, `.nx-w`); every other says its time in words, because a window is 5 minutes and ten hours would be 120 of them. Twelve in a row; from three hours on they are smaller.
- **Songs** `.sp-song`, letters `.lt-*`, kinds of figures: rows with a line between them, a tick on the chosen one; clock figures stand on the dark wall as in the session.

## Timer, running session, reward
- **Timer sheet:** the row 15/25/45/60 (`#modes`) is a ruler: 3, 2, 4 and 3 of twelve columns, so each length ends under its own window. Subjects are tabs of a file (`.tsj`, edge `--c`) on one line that rolls sideways. `Snug` (`js/app/timerview.js`, called by `Float`) ends the sheet where a group ends; 席・音楽 (`#b-down`) leads to the rest and back.
- **Running session:** `.fv-plate` is a sign like those of the town, its foot the wall with the windows (`.w-pass`; `.now` fills from its sill, `--o`). The windows are taller than wide and stand evenly over the wall (from the 13th on close together), in the colours of the timer sheet and the reward: an unlit window looks the same everywhere. No windows in a break. While it stands there the bar shows its sign only (`.go.still`). The buttons above the bar are one sign with equal parts.
- **Reward:** the wall with the windows of this session (`.rglow`), はなまる only when today's goal was reached with it.

## Drawings
| Call | What |
|---|---|
| `icon("name")` (`js/icons.js`) | one solid shape in the colour of the words, 48 × 48. `.ik`/`.iks` = cut out (shows `--cut`), `.il` = a door or window, `.ia` = the star. Only home, door, places, store and quest have a window |
| `goalHouse(share, done)` (`js/windows.js`) | the small house whose four windows light up with the goal of the day |
| `wall(min, max)`, `lightsOf`, `passingHTML(n)` | the strip of windows, 5 minutes each |
| `house(i, minutes, state)` | one house of the week. `st-hit` has a small はなまる over it; always give the minutes as text, too. Three windows in a row up to two hours, four smaller ones up to four hours, then five, so a long day never reaches the words |
| `dayWindow(n)` | one day of the calendar: a window with four panes, `n` of them lit |
| `lighthouse(done, all, lamp, guest)` | the chapter; `lamp` lights the room above, `guest` = a mood puts ともる on the gallery |
| `hanamaru(cls, small)`, `maru(i)`, `seal(word, i)` (`js/marks.js`) | the red marks. The large はなまる once in a view |
| `tomoruSVG(mood)` (`js/tomoru.js`) | ともる, flat: happy, sleep, wow, wave |
| `spiritSVG({step, col, mood, near})` (`js/journey.js`) | the plant that grows with the study, ten forms: flat, the eyes, the ink and the line of ともる. Glad: arms or wings up; at rest: under a leaf. No shine, no glow, no blush |
| `sceneSVG(kind)` (`js/scene.js`) | the street of the town, dark houses with the roof colours of the 3D town on the sky of 記録 (`--sky1` …): for loading, the way to a place, a device without 3D and the head of the pages that show the app to somebody new. Nowhere else |

## Snippets
```js
UI.group("音とお知らせ", [
	UI.row({ic: "bell", title: "終わりの音", sub: "休憩の終わりにも鳴ります", sw: P.snd, at: 'id="p-snd"'}),   // switch
	UI.row({ic: "person", title: "名前と顔", val: P.nick, at: 'data-go="me"'}),   // button with value and arrow
	UI.row({ic: "book", title: "利用のルール", href: "rules/"})
])
UI.stepper({v: 25, min: 5, max: 120, step: 5, name: "集中する時間", id: "len"});  UI.onStep($("len"), n => …)
UI.person({name: f.name, state: "focus", say: "中央図書館で25分", color: f.color, pic: '<img src="…" alt="">', at: 'data-h="…"'})
UI.say("友だちと同じ部屋で集中すると、あかりが2倍になります。", {title: "いっしょに勉強しよう", btn: "リンクを送る", at: 'data-a="copy"', main: true})
await Ask.yes(title, sentence, "消す")      // the only way to ask; no pop-up of the browser
Toast.show("key", {n: 3}, {run, ms})        // or msg("key"); run = 元に戻す
```
`state` of a person: focus, break, on, off; it is also said in words (`say`), never by the dot alone. A switch that exists keeps its id and gets `class="u-sw" role="switch"` inside `<label class="u-row">`. The first child of `dialog.sheet`, `.places` or `.drawer` is the head `.sh`; ✕ of a dialog is `.close`, elsewhere `data-shut`.

**The wardrobe** (creator and クローゼット): `wd-wrap` holds the stage `stg` (a large window with the figure on its round floor) and the choice beside or under it: `wd-cats`, `wd-strip` or `wd-grid`, `wd-i` one thing with its picture `wd-p` (`[aria-pressed=true]` chosen, `.locked` not yet open). The pictures come from the real figure.

**The store:** `#shopGrid`, a section `shs` for each kind, its things `sc` on one line with name and price under them, no box. A price from `FAR` (1,500) on gets a whole row with a bar that tells how far it is.

## States
Every part has default, hover (only with a mouse), pressed, focus (`--accent2`, 3 px wide), disabled and, where it waits, loading (the word stays and gets 中). Besides that:

| What | Rule |
|---|---|
| Not possible now | the reason stands in the control or beside it: 「一時停止は25分ごとに1回」, 「あと30分集中すると開きます」 |
| Message | 2.2 s + 70 ms a character, 6 s at most, held while touched; after a purchase 元に戻す for 5 s, 20 s with the keyboard. `Slot` keeps it off everything that can be pressed |
| Error in a form | in words under the field, `role=alert`, what was typed stays; from the network: what happened and what to press |
| Empty | `UI.say`, one line, one button |
| Loading | under 300 ms nothing; longer the street or a word with 中; no jump when it is there |
| Table | rows with lines, figures at the right, a real `<table>` with headers |
| Name in the 3D picture | a sign, 30 px high on touch, gone when a panel opens |
| Tools of a thing in the garden (`#myAct`) | one sign over the bar, picture and words of the thing, buttons 64 px in one row; on a phone on its side 248 px wide at the right |
| Running session (`#fview`), dark screen (`#sleep`) | take no taps, stand at the same place on both, hidden under a sheet and the reward; digits are text, not a live region |

## Beside the app
The pages of `tools/pages.mjs` have the same letters, tokens, buttons and lines without any program: every `<h2>` begins a group with a line above it. The street stands only over the pages that show the app to somebody new (`scene` in the page: about, parents, teachers, the exam timers); rules, privacy and help begin with their title. The operator page has no picture, its tabs stand at the side from 1000 px. The picture of a shared link (`tools/og.mjs`) is the town with a sign.

## Before a commit
`node tools/fmt.mjs`, `node tools/csscheck.mjs`, `node tools/cssdead.mjs`, `node tools/pages.mjs`; pictures by day and in the evening at 320 and 390, once in another colour. `app.css` may weigh 67 kB; whoever adds a rule takes one away.
