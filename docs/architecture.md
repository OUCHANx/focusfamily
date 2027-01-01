# How the app is built

A map for whoever changes the code. `node tools/docstest.mjs` checks that every file and every landmark named here still exists; keep it passing when something is moved or split.

## The pieces
| Piece | What it does |
|---|---|
| `index.html` | the page of the app: head, first picture, the list of the parts, the markup of all sheets |
| `js/app/` | the program, one file for each subject, and its style sheet `js/app/app.css`; one statement per line (`tools/fmt.mjs`) |
| `admin.html` | operator page: reports, voices, numbers without names, news, and what the database still needs. Every call sends the operator's password to a server function; without it nothing is returned |
| `vendor/`, `assets/fonts/` | three.js, the database client and the letters, kept here so that nothing is loaded from another company |
| `worker.js`, `version.json` | the offline worker and the number of the version. `sw.js` is the worker of the first versions and must stay byte for byte as it is (why: top of `worker.js`) |
| `js/avatar.js`, `js/chibi.js`, `js/people/` | options and skins of a character; the 3D character itself: `makeAvatar` for one, `Crowd` for everybody else; its joints, poses, hands, face, cloth, straps over any top (`js/people/straps.js`), the shade under hands and things (`js/people/touch.js`) and light (docs/character/people.md); very simple people when their file does not come (`js/people/plain.js`). Pictures of the closet and of the faces in the creator: `assets/skins/`, `assets/wear/` (`tools/skinshots.mjs`) |
| `js/faces.js`, `js/colours.js` | small pictures of people and of single things to wear, drawn on the device from the 3D figure; `flatFigure`: the same person drawn flat, for a device without 3D; the Japanese names of colours |
| `js/letters.js` | 文字のきせかえ: the sheet with the letters and the clock figures to choose; the files come from `tools/letters.py` |
| `js/toon.js` | the light of every 3D scene: a short edge between light and shade, colours as they were picked. three.js is always loaded through it (`three()`) |
| `js/world.js` | the one material of the town: palette, patterns, windows that light up, lamps that warm the walls; the halos and the beams of the lighthouse at night |
| `js/ground.js` | the ground of the town in one sheet: lawn, square, roads, paths, computed from `assets/plaza.json` |
| `js/floor.js` | where one can walk in a room: the furniture and the chairs laid on a grid of 10 cm (`walkPlan`), only the largest piece of floor counts; on top of it everybody who sits there now, the way round tables and people, and the step aside when somebody sits down where I stand (`roomFloor`) |
| `js/meadow.js` | the country around My Home, the greenhouse and the roof terrace: meadow with paths, round hills, colours by the hour |
| `js/sky.js` | the sky of the town, My Home and the roof terrace: colours of the hour, small clouds with a flat foot, stars, sun and moon |
| `js/nature.js` | wind, seasons by the date in Japan, petals, leaves, snow, birds, smoke, lights in December |
| `js/paint.js` | patterns for walls and floors of the rooms and leaves of the plants, computed in the shader (`paint(kind, …)` in `js/app/scene3d.js`): no pictures |
| `js/lens.js` | where the camera goes when something hides my own figure: over the shelves of a room; which chair or person a finger means (`finger`); the pictures of a seat (`LOOKS`, from which 自動 chooses, and `SHOTS`) |
| `js/sight.js` | the town: its real roofs and walls as small cubes, taken once; from them the side, height and distance from which the camera sees my figure behind a house, and how strongly my outline shows through while it cannot |
| `js/chairs.js` | the chairs of all rooms and of My Home, one mesh for each kind, made in code: `chair(THREE, room, {seat, back, legs})` |
| `js/day.js` | the rules of today's goal, the three small tasks, the rhythm of the week, the reward sums, rest at night and on long days, the calendar file (`docs/design/rewards.md`); no screen, no storage |
| `js/journey.js` | the road: when places, looks, chapters, episodes and forms of the character open; the character drawn as SVG |
| `js/icons.js` | every icon of the app, drawn in code; `icon("home")` points to it, `iconSheet()` puts the drawings into the page once |
| `js/scene.js` | the street of the town as a flat drawing: `sceneSVG("town")`, for loading, the way to a place and a device without 3D; also the head of the pages beside the app that show it to somebody new |
| `js/stamps.js` | the twelve stamps of the room chat |
| `js/parts.js` | the shared parts of all screens as text for `innerHTML` (rows, tabs, chips, person, speech …); shown on `tools/parts.html` |
| `js/fx.js` | the small celebration: stars, hearts and paper strips that fly once |
| `js/tomoru.js` | ともる, the little star that hands out the quests: one drawing for the page, the story and the icon of the app (`tools/ui/app-icon.mjs`) |
| `js/windows.js` | lit windows, one for five minutes: the strip of the timer, the houses of the week, the lighthouse of the quests, the small house of the goal |
| `js/marks.js` | the red marks: はなまる, the small round mark and the stamp できた |
| `js/quests.js` | the quest book: ten chapters of five tasks, what counts, when a chapter opens; no screen, no storage |
| `js/folk.js` | the people who walk through the town and read on its benches: where everybody is follows from the time and from the real number of students (`townLife` in `js/app/town.js`) |
| `js/story.js` | words and pictures of the story, loaded when a part is shown |
| `js/log.js` | the rules of the records: two tabs, corrections and deletions, sums of weeks and months, shares, hours of the day; no screen, no storage |
| `js/plan.js` | the rules of the plan (templates, today's subjects), of the exams (several days, the hours for one exam, the card of the day) and of the scores; no screen, no storage |
| `js/friends.js` | the rules of the friends page: times of a promise, exam week of a group, this week beside the last one, the line of the cheers, the picture of a group's week; no screen, no storage |
| `js/qr.js`, `js/week.js`, `js/share.js` | QR codes; the picture of one week for the parents; 絵にする, the picture of a day or a week to pass on (`Pic` in `js/app/pictures.js`; my figure at the desk comes from `Map3D.photo`). They are loaded only when they are needed |
| `config.js` | address and public key of the database; empty = preview between tabs of one browser |
| `tools/pages.mjs`, `tools/pages/` | print the pages outside the app, `robots.txt` and `sitemap.xml` from `site.config.json`, with the tokens, letters, icons and the street of the app; also the tokens and icons in `admin.html`. The pictures in the pages: `tools/pageshots.mjs`, `assets/pages/` |
| `assets/*.glb`, `assets/plaza.json` | the 3D files: people (`assets/folk.glb`, `assets/folk/` one file a thing that is worn; `docs/character/people.md`), the town (`assets/plaza.glb`, `assets/bld/library.glb`; the older village `assets/town.glb` when they fail), rooms (`assets/props.glb`, `assets/kaykit.glb`, `assets/kit.glb`), My Home (`assets/home.glb`, `assets/houses.glb`). Made by `tools/blender/` (the people: `tools/blender/folk/`, plain forms without a script in `tools/models/folk/`) and `tools/build-assets.sh`, limits in `docs/design/3d-budget.md` |
| `assets/items/`, `places/`, `assets/ui/`, `assets/og.jpg` | pictures of the furniture (`tools/itemshots.mjs`), of the rooms, of the two looks of the picture in 設定, of the link preview (`tools/og.mjs`) |
| `tools/csscheck.mjs` | colours, shadows, layers, sizes and widths come from one place: no raw value outside the tokens, no `!important` without its reason, no border that is not in the list at the top of `js/app/app.css`; the colours of the first picture in `index.html` are the ones of the sheet; every token that is asked for exists, also in `admin.html` and the printed pages; a colour of `:root` has its evening value. What may stay stands in its tables `MAY` and `SAME` |
| `tools/cssdead.mjs` | finds rules, `@keyframes` and own properties of the style sheet that nothing uses, and takes the rules out |
| `supabase/` | tables and functions, in numbered files that are run once each |

There is no build step for the app: what is in `main` is what the browser gets. But after every change `node tools/fmt.mjs` writes the fingerprints of all files (`FILES`, `?v=`) and the Content-Security-Policy into the pages, and before a release `node tools/release.mjs` writes the number of the version.

## Inside index.html
From top to bottom: what search engines and shared links read; the policy line; the first picture (`#first`), which stands until the style sheet is there; the short script that has to come before everything else (`APP_VER`, `Oops` catches faults and offers 「開き直す」, `Tone` day and evening, `Letters` 文字のきせかえ, `FILES` the fingerprint of every own file); the short answer without a connection; the addresses of all scripts (import map); the list of the parts of the program in the order in which they run; what the 3D will need, asked for at once but behind the program (`fetchpriority="low"`), so that buttons work first on a slow line (`js/app/village.js`, the plain town that stands in when files of the town do not come, is among them: it is needed when the line is gone); then the page itself: bar, pages, sheets, dialogs.

## The look: js/app/app.css
Letters, then the tokens in `:root` (colours, sizes, distances, shadows, layers) and the list of all borders of the window (`BORDERS`); then `THE BASE PARTS` (docs/design/component-guidelines.md), which say how a button, a row, a sheet or a sign looks; after them the screens, which say only where a part stands and how large it is. The four colour sets and the evening colours stand right after `/* ===== picture-book UI (2026-12-24)`.

## The program: js/app/
One file for each subject. The parts run one after the other in the order of this table (and of the list in `index.html`), as if they were one long program: a part may use everything of the parts above it at once, and everything of the later ones inside functions. What a part takes from the others and what it gives them stands between two marks at its top; `node tools/fmt.mjs` writes these lines, nobody keeps them by hand. So a name is simply used. What belongs to another part can be read there, but only its owner changes it: with a small function (`setSel(…)`), and `node tools/fmt.mjs` says so when it is forgotten. A new part is a file in this folder, a line in the list and a row here.

| Part | What stands there |
|---|---|
| `js/app/words.js` | all words on screen (`I18N`). Every new sentence goes into a dictionary, never straight into the code, so that the app can be translated one day. The words of the newer parts stand in those parts, `Object.assign(I18N.ja, {…})` |
| `js/app/base.js` | small helpers everybody uses: `$`, `esc()`, which sheet is open, the heights of sheets and panels (`Float`), `asset("path")` gives the address of an own file, the study day that begins at 04:00 (`dayKey`) |
| `js/app/store.js` | everything kept on the device (`focusfamily.v1.*`): `store`, what happens when it is full or damaged (`Saver`), two tabs that write at the same time |
| `js/app/prefs.js` | `P`, settings and choices of the student: `setP({goal: 60})` changes and keeps, `saveP()` keeps what was changed inside a field; `setPlace({town: true})` alone says where the student is, `indoors()`, `atDesk()`, `placeId()` ask for it (`Bar.seated()`: on a chair or at the desk); `MIGRATIONS`: steps that bring saved data of older versions up to date, new ones only at the end; `t(key, values)` for the words |
| `js/app/seats.js` | `MAPS`: one layout per room, neighbours for solo cards, the little pictures on the boards at the doors |
| `js/app/records.js` | finished sessions, `Rec` (corrections and deletions), the queue for the server, today and the week (`Day`), the plan (`Plan`), the scores; `track()` for usage numbers |
| `js/app/clock.js` | the state `S` (`S.phase`: idle, focus, paused, break, exam), its times and sums; `Tabs`: only one of two tabs runs the timer |
| `js/app/toast.js` | one message at a time: `msg("key")`, where it stands (`Slot`), what waits until the session is over (`Toast`) |
| `js/app/timer.js` | `check()` moves the state on by the wall clock, `finish()`, chime, notifications, strict mode; the clock for exams: 共通テスト (`examBlocks`) and own timetables (`OWN_DEF`). The exam pages for search engines read their times from here |
| `js/app/together.js` | いっせいスタート: everybody who waits begins together at :00 and :30 |
| `js/app/todo.js` | today's list, the small window beside other programs, the time away from the app, the screen that stays on |
| `js/app/timerview.js` | the timer on the screen: panel, chips of the subjects, lengths, the loop that runs once a second, taking a seat |
| `js/app/calm.js` | the calm view while a session runs (`Calm`), the dark picture, and the words of despair (`CARE`, `careTalk`, `plain`): such words are never sent; `careStop` for a field |
| `js/app/net.js` | the line to the server: settings, time limits, and which functions a newer or older database has (`New` = with schema12.sql, `Old` = before, between them only the way to the server differs) |
| `js/app/presence.js` | the live room: who sits where, chat, gifts, head counts. `Presence`: what the student does happens here at once, one background call `tick` tells the server; `Net` is the one line about a lost connection |
| `js/app/seating.js` | who sits on which chair, sample people (`Ambient`, 見本), the clock of the server, the bonus of friends |
| `js/app/room.js` | sitting down, getting up, the panel of the room |
| `js/app/places.js` | when a place opens, how many people are there, the card at the door, the sheet with all of them |
| `js/app/music.js` | `Music`: tunes and rain made in the browser |
| `js/app/panel.js` | the panel beside the picture: chosen seat, days until the exam, lists of people, which panel gives way to which |
| `js/app/shop.js` | points (あかり, `MC`), the garden and its things (`CATALOG`), the furniture shop, `bought()` (every purchase can be taken back for five seconds), the switch `PAY` |
| `js/app/chat.js` | `Chat`: stamps for the room, words for friends and group members; the safety rules are in `CLAUDE.md` |
| `js/app/speaker.js` | the speaker: which sound to study with |
| `js/app/friends.js` | `Friends`: @ID, requests, invite link, block; `Faces`: the small pictures of people |
| `js/app/groups.js` | `Groups`: invitation code, plans, public groups |
| `js/app/circle.js` | `Circle`: cheers, invitations that count, promises for two, the board of the week, the own switches for board and totals. Works from schema14.sql on; on an older database the page stays as it was. `GroupWeek`: the week of a group as a picture (schema15.sql) |
| `js/app/visit.js` | `Visit`: whose home is open, going there and back, the buttons of a visit, what friends may see of the own home and who came (schema16.sql). `Visit.of` is the friend on the screen or null |
| `js/app/safe.js` | safe with other people: `Safe` is what the server knows of age, stop and privacy, card プライバシー; `Ask` the app's own questions, `Age` month of birth |
| `js/app/lock.js` | `Lock`: あんしんロック, a number that keeps chat and friends closed |
| `js/app/move.js` | 引っこし to a new phone (`Move`), deleting everything (`Wipe`) |
| `js/app/people.js` | `People` report and block, `Blocks` the list; `InApp`: opened inside LINE and the like; what a link may carry (`?f=`, `?g=`, `?go=`) |
| `js/app/bar.js` | the bar at the bottom (`Bar`), その他 and the room numbers |
| `js/app/closet.js` | ストア and クローゼット: trying on, wearing, the list of clothes |
| `js/app/buy.js` | coins and premium, not shown while `PAY` is false |
| `js/app/quests.js` | Tomoru's quest book: `Quests` feeds `js/quests.js` |
| `js/app/today.js` | today's goal on the screen: ring, stamp, the sheet 今日の目標; the rules stand in `js/day.js` |
| `js/app/reward.js` | the card after a session: `showReward()`, `First` (the first reward in three cards), `OFFERS` (the one offer of a card), `Tomorrow` (the line and the calendar file) |
| `js/app/profile.js` | the card of a person, the people of the room; `changed()`: something happened, redraw what shows it |
| `js/app/files3d.js` | loading and unpacking the 3D files, falling back when one is missing |
| `js/app/go.js` | the way to another place (`goPlace`, `switchMap`), keys; `No3D`: the card in place of the picture (no connection, no 3D on this device), and the drawn place behind the big clock while a session runs there |
| `js/app/map3d.js` | the frame of the 3D: `Quality`, when to draw, one WebGL renderer, the hours of the day (`GRADE`), then `build3D()`, which loads the large rest |
| `js/app/log.js` | 記録: `renderLog`, `renderMonth`, `drawHist`, `RecSheet` (the sheet of one record) |
| `js/app/plans.js` | `PlanSheet`, `ExamDay` (the card in the morning and on the day after), `ScoreSheet`, `renderScores`; the rules stand in `js/plan.js` |
| `js/app/exam.js` | 受験・テスト: exams, plan, 本番モード |
| `js/app/settings.js` | 設定, usage switch |
| `js/app/install.js` | `Ver`: the line that a new version is there; `Install`: putting the app on the home screen; `keepFiles()` tells the offline worker what to keep |
| `js/app/look.js` | letters, colours, `PAGES` (links to the pages outside), the kind card (`openCare`) |
| `js/app/pictures.js` | 今週のまとめ, 絵にする (`Pic`), さつえいモード (`Film`), the switches for sounds and notifications |
| `js/app/backup.js` | `Backup`: copy, file, putting back, undo |
| `js/app/road.js` | `Road` (next station, news, dot), the page 物語, the reader; rules in `js/journey.js`, pages in `js/story.js` |
| `js/app/coach.js` | 感想, `Coach` (first visit step by step), `Hint` |
| `js/app/creator.js` | the card of the first visit: making the own character |
| `js/app/hello.js` | `Start` (the one choice after the first character) and `Hello`, the welcome card of every later day |
| `js/app/boot.js` | `show()` for `#room` `#log` `#exam` `#story` `#prefs`, `NavBack` (Back closes a sheet), what happens to an unfinished session, start |

Loaded later, when the 3D picture is built: only the place that is shown, the others wait.

| Part | What stands there |
|---|---|
| `js/app/scene3d.js` | `buildScene()`: camera, light, people, chairs, signs, taps, walking; asks for the place it needs (`PLACES`) |
| `js/app/town.js` | the town: square, fountain, houses, railway, the people who walk there (`plazaCity`, `townLife`) |
| `js/app/village.js` | the older village; only when the files of the town do not come |
| `js/app/guests.js` | a visit: the friend in front of the house, the student who comes up the path, the camera that shows the two |
| `js/app/myhome.js` | My Home: the house, the garden with the things of the student, the ground around it |
| `js/app/roomkit.js` | what stands in several study rooms: shelves, tables, curtains, cups, plants on the sill, the cat, the view from the windows |
| `js/app/room-grand.js` | 中央図書館 |
| `js/app/room-class.js` | 教室 |
| `js/app/room-bloom.js` | 花の自習室 |
| `js/app/room-train.js` | 列車 |
| `js/app/room-cafe.js` | カフェ |
| `js/app/room-light.js` | 灯台 |
| `js/app/room-obs.js` | 天文台 |
| `js/app/room-green.js` | 温室 |
| `js/app/room-wa.js` | 和の自習室 |
| `js/app/room-roof.js` | 屋上テラス |
| `js/app/room-night.js` | 深夜の自習室 |
| `js/app/words-en.js` | the words in English. Nobody loads this file: it waits for the day when the app speaks English, too |

A place gets everything it needs from `buildScene()` in one object: `gardenRoom({THREE, scene, …})`. The last lines of every place say what it gives back (where the camera stands, what moves).

## Four things to know before changing something
1. **Time is the wall clock.** Browsers slow down hidden pages, so `S` stores when something began and `check()` works out what is due. Never count ticks.
2. **The device is first.** Records are written there at once and sent later. A new saved field needs a default, a changed meaning a migration; keys are never renamed.
3. **The server decides about people.** Seats, friends, chat and age go through functions in `supabase/`; the app only shows the answer. It has to work before and after a new schema file is run.
4. **Markup is a template with words made safe.** Pages are text for `innerHTML`: whatever was saved, typed, sent or read from an address (names, ids, colours and numbers too) goes in through `esc(…)`, as a number (`+x`) or through a table of the program, once, where it is put in; attributes stand in quotation marks; no `onclick="…"`. A parameter that takes markup (`html`, `pic`, `at`, `go` in `js/parts.js`) gets it from a function that has done this.

## The four times of day (`GRADE` in js/app/map3d.js)
One table for the town, My Home and every window; the clock is the student's own. Colours are as seen from the ground, amounts 0 to 1.

| word | what it means |
|---|---|
| `sky`, `fog` | straight up, half-way, low, at the horizon; the far end of the town |
| `haze` | what the hills behind the town melt into, and how much the very edge of the land does so too |
| `rim` | My Home: how much of the light behind them the ridges of the hills catch, how much mist lies at their feet |
| `hemi`, `sun` | light from the sky, light from the ground, strength; colour, strength, where it stands (at night: the moonlight) |
| `fill`, `shadow` | how much light the bright square throws back at house fronts that turn away from the sun; how dark shadows are |
| `land`, `things` | what lawns and paths are multiplied with; everything that stands on them |
| `lamp`, `win`, `stars` | street lights and their pools; lit windows; stars |
| `heap`, `air` | the clouds under the open sky: light side, side in shade, amount; what petals, leaves, snow and birds are multiplied with |
| `orb` | sun or moon in the sky: colour, radius in degrees, glow, to the right (between two hills in the opening view) and above the horizon in degrees; `moon` 1 draws it as a sickle |
| `view` | the sky in a window: straight up, half-way, low, at the horizon; its clouds: light, middle, shade |
| `hills`, `sea` | far and near hills in a window; far water, near water, what glitters on it, how much |
| `pane`, `paper` | how bright the picture in a window is; light behind paper windows, how strong |
| `room` | the shade of a room (from above, from below, strength), its main light (sun through the windows, at night the lamps under the ceiling): colour, strength; how much the single lamps give |
| `beam` | sun or moonlight falling into a room: colour, strength of the shafts, of the patch on the floor |

## Tests that need no real server
**`tools/README.md` lists every tool**: which ones are checks and after what change to run them, which only take pictures, which write files of the app.

`node tools/ci.mjs fast` runs every check without a browser, `node tools/ci.mjs screens` the real screens (in the light 3D quality; `tools/hqtest.mjs` looks at the full one); GitHub runs both for every pull request (`.github/workflows/check.yml`: no secrets, no rights, no action from outside, versions fixed in `tools/package-lock.json`).

What one has to know before a change:
- `tools/dictcheck.mjs` and `tools/refcheck.mjs` read the program as a tree and follow keys, file names and ids to every text they can be. A new way to put a key or a file name together while the app runs needs a line in the table at the top of the one that complains.
- Three more read the same tree: `tools/statecheck.mjs` says where something that the student changed would not be kept (`setP`, `setPlace`), `tools/htmlcheck.mjs` follows every piece of every template back to where it comes from and names the ones that are neither words of the program nor made safe (`WHY=1` shows the way), `tools/csscheck.mjs` finds colours, shadows and widths that do not come from the one place where they are kept (the tokens and the list `BORDERS` at the top of `js/app/app.css`), and tokens that nobody has made. The first comment of each says what it cannot see.
- `tools/lib/app.mjs` opens the app for every check: local server, never the live database, a way to look inside the program. `tools/tap.mjs` taps like a finger, `tools/mock-supabase.mjs` stands in for the server when several students are needed.
- `<html data-ready="town">` (`"home"`, `"room:grand"`) says that the 3D picture stands and its cover is gone; `ready(page, "town")` waits for it. It is written by `pictureStands()` in `js/app/go.js`, goes away while another picture is built and never comes where there is no 3D. A new check never waits a number of seconds for a picture.
- The oldest browser that has to open the app is Safari 15.4 (iPhone, spring of 2022): one sign that it cannot read, and nothing starts at all. There it shows no 3D, which begins with Safari 16.4 (import maps); everything else works. `tools/syntax.mjs` finds newer words of the language, not of the style sheet: a newer unit or function there gets a line before it that the old one understands. `ENGINE=webkit DEV=phone node check.mjs` walks through the screens with the engine of Safari.
- The program may only grow within the limits in `docs/design/3d-budget.md` (`node tools/budget.mjs files`).
- A new or changed function of the database: `tools/sql-test.mjs`, then `tools/allsql.mjs`, which writes `supabase/all.sql` for a new database and `supabase/update.sql` with the files the database in use is still missing: one paste for the owner.
