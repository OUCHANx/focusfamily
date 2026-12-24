# How the app is built

A map for whoever changes the code. `node tools/docstest.mjs` checks that every file and every landmark named here still exists; keep it passing when something is moved or split.

## The pieces
| Piece | What it does |
|---|---|
| `index.html` | the whole app: styles, page, program (one `<script type="module">`), about 47,000 lines, one statement per line (`tools/fmt.mjs`) |
| `admin.html` | operator page: reports, voices, numbers without names, news, and what the database still needs. Every call sends the operator's password to a server function; without it nothing is returned |
| `vendor/`, `assets/fonts/` | three.js, the database client and the letters, kept here so that nothing is loaded from another company |
| `worker.js`, `version.json` | the offline worker and the number of the version. `sw.js` is the worker of the first versions and must stay byte for byte as it is (why: top of `worker.js`) |
| `js/avatar.js`, `js/chibi.js`, `js/people/` | options and skins of a character; the 3D character itself: `makeAvatar` for one, `Crowd` for everybody else; its body, poses, face, cloth and light (docs/character/people.md). Pictures of the closet: `assets/skins/`, `assets/wear/` (`tools/skinshots.mjs`) |
| `js/faces.js`, `js/colours.js` | small pictures of people and of single things to wear, drawn on the device from the 3D figure; the Japanese names of colours |
| `js/letters.js` | 文字のきせかえ: the sheet with the letters and the clock figures to choose; the files come from `tools/letters.py` |
| `js/toon.js` | the light of every 3D scene: a short edge between light and shade, colours as they were picked. three.js is always loaded through it (`three()`) |
| `js/world.js` | the one material of the town: palette, patterns, windows that light up, lamps that warm the walls; the halos and the beams of the lighthouse at night |
| `js/ground.js` | the ground of the town in one sheet: lawn, square, roads, paths, computed from `assets/plaza.json` |
| `js/meadow.js` | the country around My Home, the greenhouse and the roof terrace: meadow with paths, round hills, colours by the hour |
| `js/sky.js` | the sky of the town, My Home and the roof terrace: colours of the hour, small clouds with a flat foot, stars, sun and moon |
| `js/nature.js` | wind, seasons by the date in Japan, petals, leaves, snow, birds, smoke, lights in December |
| `js/paint.js` | patterns for walls and floors of the rooms and leaves of the plants, computed in the shader (`paint(kind, …)` in index.html): no pictures |
| `js/chairs.js` | the chairs of all rooms and of My Home, one mesh for each kind, made in code: `chair(THREE, room, {seat, back, legs})` |
| `js/day.js` | the rules of today's goal, the three small tasks, the rhythm of the week, the reward sums, rest at night and on long days, the calendar file (`docs/design/rewards.md`); no screen, no storage |
| `js/journey.js` | the road: when places, looks, chapters, episodes and forms of the character open; the character drawn as SVG |
| `js/icons.js` | every icon of the app, drawn in code; `icon("home")` points to it, `iconSheet()` puts the drawings into the page once |
| `js/scene.js` | the drawn world: `sceneSVG("record")` gives a small landscape with the houses of the town, for the heads of pages and tall sheets; colours are the tokens `--sc-…` |
| `js/stamps.js` | the twelve stamps of the room chat |
| `js/parts.js` | the shared parts of all screens as text for `innerHTML` (rows, tabs, chips, person, speech …); shown on `tools/parts.html` |
| `js/fx.js` | the small celebration: stars, hearts and paper strips that fly once |
| `js/tomoru.js` | ともる, the little star that hands out the quests: one drawing for the page, the story and the icon of the app (`tools/ui/app-icon.mjs`) |
| `js/quests.js` | the quest book: ten chapters of five tasks, what counts, when a chapter opens; no screen, no storage |
| `js/folk.js` | the people who walk through the town and read on its benches: where everybody is follows from the time and from the real number of students (`townLife` in index.html) |
| `js/story.js` | words and pictures of the story, loaded when a part is shown |
| `js/log.js` | the rules of the records: two tabs, corrections and deletions, sums of weeks and months, shares, hours of the day; no screen, no storage |
| `js/plan.js` | the rules of the plan (templates, today's subjects), of the exams (several days, the hours for one exam, the card of the day) and of the scores; no screen, no storage |
| `js/friends.js` | the rules of the friends page: times of a promise, exam week of a group, this week beside the last one, the line of the cheers, the picture of a group's week; no screen, no storage |
| `js/qr.js`, `js/week.js`, `js/share.js` | QR codes; the picture of one week for the parents; 絵にする, the picture of a day or a week to pass on (`Pic` in `index.html`; my figure at the desk comes from `Map3D.photo`). They are loaded only when they are needed |
| `config.js` | address and public key of the database; empty = preview between tabs of one browser |
| `tools/pages.mjs`, `tools/pages/` | print the pages outside the app, `robots.txt` and `sitemap.xml` from `site.config.json`, with the tokens, icons and landscapes of the app; also the tokens and drawings in `admin.html`. The pictures in the pages: `tools/pageshots.mjs`, `assets/pages/` |
| `assets/*.glb`, `assets/plaza.json` | the 3D files: people (`assets/chibi.glb`, `assets/wardrobe.glb`), the town (`assets/plaza.glb`, `assets/bld/library.glb`; the older village `assets/town.glb` when they fail), rooms (`assets/props.glb`, `assets/kaykit.glb`, `assets/kit.glb`), My Home (`assets/home.glb`, `assets/houses.glb`). Made by `tools/blender/` and `tools/build-assets.sh`, limits in `docs/design/3d-budget.md` |
| `assets/items/`, `places/`, `assets/ui/`, `assets/og.jpg` | pictures of the furniture (`tools/itemshots.mjs`), of the rooms, of the two looks of the picture in 設定, of the link preview (`tools/og.mjs`) |
| `tools/cssdead.mjs` | finds rules, `@keyframes` and own properties of the style sheet that nothing uses, and takes the rules out |
| `supabase/` | tables and functions, in numbered files that are run once each |

There is no build step for the app: what is in `main` is what the browser gets. But after every change `node tools/fmt.mjs` writes the fingerprints of all files (`FILES`, `?v=`) and the Content-Security-Policy into the pages, and before a release `node tools/release.mjs` writes the number of the version.

## Inside index.html
Search for the landmark; line numbers move every day. In this order from top to bottom:

| Landmark | Section |
|---|---|
| `const Oops = {` | catches faults of the program before anything else runs, and offers 「開き直す」 when the screen cannot be used |
| `:root{` | tokens: colours, sizes, distances, layers |
| `/* ===== picture-book UI (2026-12-24)` | the look of sheets, bars, cards and buttons; the four colour sets and the evening colours stand right after it |
| `const I18N = {` | all words on screen; every new sentence goes in here, never straight into the code, so that the app can be translated one day. `ja` is used, `en` stays for later. `t(key, values)` reads them; newer words stand next to their code in `Object.assign(I18N.ja, {…})` |
| `const FILES = {` | the fingerprint of every own file, written by `tools/fmt.mjs`; `asset("path")` gives the address |
| `const store = {` | everything kept on the device (`focusfamily.v1.*`) |
| `const MIGRATIONS = [` | steps that bring saved data of older versions up to date; new ones only at the end |
| `const P = Object.assign(` | settings and choices of the student; `saveP()` keeps them |
| `/* ================= seats:` | `MAPS`: one layout per room, neighbours for solo cards |
| `/* ================= records` | finished sessions, the queue for the server, `track()` for usage numbers |
| `/* ================= timer =` | the state `S` (`S.phase`: idle, focus, paused, break, exam), `check()` moves it on by the wall clock, `finish()`, `Toast`, chime, strict mode |
| `const Tabs = {` | two tabs: only one of them runs the timer |
| `/* exam mode: real order` | 共通テスト (`examBlocks`) and own timetables (`OWN_DEF`); the exam pages for search engines read their times from here |
| `/* ================= words of despair` | `CARE`, `careTalk`, `plain`: such words are never sent; `careStop` for a field |
| `/* ================= the live room:` | who sits where, chat, gifts, head counts: `Presence` (what the student does happens here at once, one background call `tick` tells the server; `New` = with schema12.sql, `Old` = before, between tabs without config.js), `Net` (chip and card for no connection) |
| `/* ================= room panel` | seat, places, building card, drawer, which panel gives way to which |
| `/* ---------- music:` | `Ambient`: tunes and rain made in the browser |
| `/* ---------- My City:` | points (あかり, `MC`), furniture shop and inventory of My Home, `bought()` (every purchase can be taken back for five seconds), the switch `PAY` |
| `/* ---------- friends:` | `Friends`: @ID, requests, invite link, block |
| `/* ---------- room chat (` | `Chat`: stamps for the room, words for friends and group members; the safety rules are in `CLAUDE.md` |
| `/* ---------- groups (` | `Groups`: invitation code, plans |
| `/* ================= safe with other people` | `Safe`: what the server knows of age, stop and privacy, card プライバシー; `Ask` the app's own questions, `Age` month of birth, `People` report and block, `Blocks` the list. `Lock`: four digits of a parent close chat, friends and groups on this device. `Move`: the code of 12 letters for a new phone (the server sees only an encrypted box). `Wipe`: one file with everything, deleting on the server and here |
| `/* ---------- the circle of friends` | `Circle`: cheers, invitations that count, promises for two, the board of the week, the own switches for board and totals. Works from schema14.sql on; on an older database the page stays as it was |
| `const GroupWeek = {` | the week of a group as a picture (schema15.sql) |
| `const InApp = {` | opened inside LINE and the like; what a link may carry (`?f=`, `?g=`, `?go=`) |
| `/* ---------- My Home desk` | side menu, closet |
| `/* ---------- purchase screens` | coins and premium, not shown while `PAY` is false |
| `/* ---------- Tomoru's quest book` | `Quests` (feeds `js/quests.js`), rewards: `showReward()`, `First` (the first reward in three cards), `OFFERS` (the one offer of a card), `Tomorrow` (the line and the calendar file) |
| `/* ---------- today's goal on the screen` | ring, stamp, the sheet 今日の目標; `Day` (next to the records) feeds `js/day.js` |
| `function changed() {` | something happened: redraw what shows it |
| `/* ---------- the 3D files` | loading, unpacking and falling back when a file is missing |
| `const No3D = {` | the card in place of the picture: no connection, no 3D on this device |
| `/* ================= 3D library` | `Quality`, when to draw, one WebGL renderer, then `build3D()` with the town, the rooms and My Home: the largest part of the file |
| `/* ================= records view` | 記録: `renderLog`, `renderMonth`, `drawHist`, `RecSheet` (the sheet of one record); `Rec` (next to the records) changes them |
| `/* ================= the plan, the exam day` | `PlanSheet`, `ExamDay` (the card in the morning and on the day after), `ScoreSheet`, `renderScores`; `Plan` and `scores` (next to the records) feed `js/plan.js` |
| `/* ================= exam view` | 受験・テスト: exams, plan, 本番モード |
| `/* ================= settings` | 設定, backup, usage switch, `PAGES` (links to the pages outside), the kind card (`openCare`) |
| `const Ver = {` | the line that a new version is there |
| `const Install = {` | putting the app on the home screen; `keepFiles()` tells the offline worker what to keep |
| `const Backup = {` | copy, file, putting back, undo |
| `/* ================= the one road` | `Story`, `Road` (next station, news, dot), the page 物語, the reader; rules in `js/journey.js`, pages in `js/story.js` |
| `/* ================= feedback, onboarding` | 感想, `Coach` (first visit step by step), `Hint` |
| `/* ---------- character creator:` | the card of the first visit; `Start` (its one choice) and `Hello`, the welcome card of every later day |
| `/* ================= routing & boot` | `show()` for `#room` `#log` `#exam` `#story` `#prefs`, `NavBack` (Back closes a sheet), what happens to an unfinished session, start |

## Three things to know before changing something
1. **Time is the wall clock.** Browsers slow down hidden pages, so `S` stores when something began and `check()` works out what is due. Never count ticks.
2. **The device is first.** Records are written there at once and sent later. A new saved field needs a default, a changed meaning a migration; keys are never renamed.
3. **The server decides about people.** Seats, friends, chat and age go through functions in `supabase/`; the app only shows the answer. It has to work before and after a new schema file is run.

## Tests that need no real server
`node tools/ci.mjs fast` runs every check without a browser, `node tools/ci.mjs screens` the real screens (in the light 3D quality; `tools/hqtest.mjs` looks at the full one); GitHub runs both for every pull request (`.github/workflows/check.yml`: no secrets, no rights, no action from outside, versions fixed in `tools/package-lock.json`). `tools/dictcheck.mjs` and `tools/refcheck.mjs` read the program as a tree (`tools/source.mjs`) and follow keys, file names and ids to every text they can be; `tools/onscreen.mjs` finds what a program writes on the screen without the dictionary.

`tools/tap.mjs` holds the helpers (local server, real taps). By subject: `tools/sharetest.mjs` the picture of 絵にする and さつえいモード, `tools/firstvisit.mjs` and `tools/firsttest.mjs` first visit, `tools/sessiontest.mjs` timer, `tools/chattest.mjs` and `tools/grouptest.mjs` several students (stand-in server: `tools/mock-supabase.mjs`), `tools/friendtest.mjs` cheers, promises, invitations, board and the week of a group, `tools/friendguard.mjs` what must never happen there (under 13, blocked, locked, too late, no connection), `tools/safetest.mjs` report, block, month of birth, privacy, stopped and moved accounts, `tools/movetest.mjs` the lock for families, moving to a new phone, export and deleting, `tools/sql-test.mjs` database (starts `tools/sql-test14.mjs` for schema14.sql and schema15.sql; `tools/allsql.mjs` writes `supabase/all.sql` for a new database and `supabase/update.sql` with the files the database in use is still missing: one paste for the owner), `tools/admintest.mjs` operator page on five databases, `tools/opstest.mjs` numbers, news and feedback of the app, `tools/pagestest.mjs` pages and data, `tools/perf.mjs` and `tools/budget.mjs` weight and drawing, `tools/check.mjs` and `tools/audit.mjs` all screens.
