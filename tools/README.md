# The tools

Nothing in this folder is part of the app. `cd tools && npm ci` once, then `node <tool>`. What a tool can be asked for stands at the top of its file. The browser is the installed Chrome, or `CHROME=/path`. Pictures go to the folder shots in here (not in git).

**Before every pull request:** `node fmt.mjs`, then `node ci.mjs fast` (under a minute). After a change on the screen also `node check.mjs`, and from the table below the check of what was changed. GitHub runs `node ci.mjs fast` and `node ci.mjs screens` again for every pull request.

**A new tool** opens the app with `lib/app.mjs` and waits with its `ready(page, "town")`, never for a number of seconds: the app says itself when its picture stands. It gets a line in exactly one of the four tables; `docstest.mjs` fails otherwise.

## Checks
They end with exit 1 when something is wrong. Time: S = seconds, M = one to three minutes, L = up to ten, XL = longer (on a machine without a graphics chip; one check at a time is faster than four at once).

| Tool | Who runs it | Time | What it looks at |
|---|---|---|---|
| `ci.mjs` | GitHub, and by hand before a pull request | S / XL | runs the checks marked GitHub: `fast` without a browser, `screens` with one |
| `syntax.mjs` | GitHub | S | the browser can read every program, an older one (Safari 15.4) too |
| `dictcheck.mjs` | GitHub | S | every word on the screen has its Japanese text, no English slipped in |
| `refcheck.mjs` | GitHub | S | every file, id and icon that is named exists |
| `statecheck.mjs` | GitHub | S | what the student changes is kept on the device, and only one function says where the student is |
| `htmlcheck.mjs` | GitHub | S | no word that a person wrote, the server sent or the device saved can become a part of the page |
| `csscheck.mjs` | GitHub | S | colours, shadows and widths come from the one place where they are kept |
| `clothcheck.mjs` | GitHub | S | no cloth looks like bare skin: every thing in every colour on every skin |
| `docstest.mjs` | GitHub | S | README, `docs/architecture.md` and this page fit the files |
| `publish.mjs` | GitHub | S | every file is either needed by the site or named as not needed |
| `workertest.mjs` | GitHub | S | the offline worker, with a stand-in browser |
| `seatcheck.mjs` | GitHub | S | the app and the database have the same seats |
| `doortest.mjs` | GitHub | S | the own home: 5,000 days by chance (several tabs, a bad line, the lock, words that arrive late), and what was closed stays closed; `SHOW=1 node doortest.mjs 1 <day>` shows one of them step by step |
| `tabstest.mjs` | GitHub | S | one running session in several pages of one browser: known cases, then 1,500 days by chance (closed, killed, frozen, put away, brought back, no locks); it is recorded once and with all its minutes. `SHOW=1 node tabstest.mjs 1 <day>` shows one of them step by step |
| `sql-test.mjs` | GitHub | M | every schema file, twice, and the rules of the database; `node sql-test.mjs 14` for one part |
| `sql-test14.mjs` | started by `sql-test.mjs` | M | the part of it for schema14.sql and schema15.sql |
| `sql-test16.mjs` | started by `sql-test.mjs` | S | the part of it for schema16.sql: visiting the home of a friend |
| `budget.mjs` | GitHub (`files`), by hand after a change of 3D, pictures or loading | S / L | program, files, first visit and one frame against `docs/design/3d-budget.md` |
| `firstvisit.mjs` | GitHub | L | from the first tap to the running timer, four sizes, both ways |
| `check.mjs` | GitHub | L | all screens on a PC and a phone: English, buttons without a name, screens that do not open |
| `letterstest.mjs` | GitHub | L | 文字のきせかえ and the clock faces |
| `weartest.mjs` | GitHub | L | closet and character creator: choose, try on, go back |
| `flattest.mjs` | GitHub | M | a device that draws no 3D: seats as a list, the same timer, a browser that is too old |
| `hqtest.mjs` | GitHub | L | the 3D in full quality; the others see the light one |
| `sessiontest.mjs` | GitHub, in three parts | XL | the timer from the start to the reward |
| `audit.mjs` | by hand: anything people see | XL | 8 widths: overflow, contrast, tap areas, names, covered buttons (every count 0; it does not exit with 1) |
| `firsttest.mjs` | by hand: first visit, hints, coach | XL | what surrounds the first visit: links, invited friends, returning students |
| `navtest.mjs` | by hand: bar, その他, rooms | L | the one navigation, with real taps |
| `calmtest.mjs` | by hand: the running session | L | the calm view and the dark picture |
| `edgetest.mjs` | by hand: bar, sheets, cards, lists | L | low and narrow screens, Tab, what covers what; a mouse that slips; the place of the keyboard in a list that is drawn anew; the space bar after a click |
| `studytest.mjs` | by hand: to-do, own timetable, story | M | carrying over, 本番モード, every page of the story |
| `logtest.mjs` | by hand: 記録 | L | records typed in, corrected, deleted, sums |
| `plantest.mjs` | by hand: 受験・テスト | L | plan of the week, exams, the exam day, scores |
| `daytest.mjs` | by hand: goals and rewards | L | today's goal, small tasks, the sums of あかり, rest at night, the road of 物語 |
| `questtest.mjs` | by hand: store, quests | L | what is bought can be taken back, every chapter can be finished alone |
| `sharetest.mjs` | by hand: 絵にする, さつえいモード | L | the pictures to pass on |
| `voicetest.mjs` | by hand: messages, words | L | what the app says and where: no connection, inviting, one message at a time, narrow phones |
| `qrtest.mjs` | by hand: `js/qr.js` | S | another program can read our QR codes |
| `savetest.mjs` | by hand: saving, start-up, `js/app/store.js` | L | nothing a student did is lost: damaged data, backup, two tabs, 04:00 |
| `waketest.mjs` | by hand (Linux): `store.awake()`, `Tabs` in `js/app/clock.js` | L | a page of the real browser stands still while its session ends in another one: one record, nothing old goes over the new; a press in that moment is done once; what was deleted meanwhile does not come back |
| `nettest.mjs` | by hand: loading, the policy line | L | nothing from another address, no connection, no 3D |
| `vertest.mjs` | by hand: versions, `worker.js` | L | the notice of a new version, faults at the start, the home screen |
| `pagestest.mjs` | by hand: pages beside the app, what is sent | L | the pages without a program, words of despair, what leaves the device |
| `opstest.mjs` | by hand: numbers, news, feedback | L | what the app tells the operator and gets back |
| `admintest.mjs` | by hand: `admin.html` | L | the operator's page on five databases |
| `seattest.mjs` | by hand: `js/app/presence.js`, seats | L | two students in one room, a locked phone, a lost connection |
| `togethertest.mjs` | by hand: いっせいスタート, reminders | L | waiting, starting and ending together |
| `chattest.mjs` | by hand: every change of the chat | L | who gets which words, stamps, filter, report |
| `safetest.mjs` | by hand: friends, reports, privacy | L | report, block, month of birth, stopped and moved accounts |
| `friendtest.mjs` | by hand: friends page | M | cheers, invitations, promises, board, week of a group |
| `friendguard.mjs` | by hand: friends page | L | what must never happen there: under 13, blocked, locked, too late |
| `visittest.mjs` | by hand: the home of a friend, My Home, the place where one is | L | `way`: the question, going there, cheering, every way back, nothing of it on the device; `own`: はじめる, who came, the switch; `no`: turned off, locked, offline, wrong data, no 3D; `safe`: a home that was closed never opens by itself, what is taken over from others; `near`: large things never hide one of the two, the way back to the same chair; `pics`: four sizes, `NIGHT=1`, `EMPTY=1` |
| `grouptest.mjs` | by hand: groups (start `mock-supabase.mjs` first) | M | making a group, joining with the code, a plan |
| `movetest.mjs` | by hand: move, lock, deleting | L | the lock for families, a new phone, everything deleted |
| `wipetest.mjs` | by hand: the sheet データを消す, the sign-in, a storage that is full | L | the hard cases of deleting: no room for a word, a key held down, two windows, the app closed before the answer, an older phone after a move, called off in the last moment |
| `perf.mjs` | by hand: anything that draws | L | draws only when there is something to see, gives everything back |
| `fallbacktest.mjs` | by hand: 3D files | L | the app starts when 3D files fail |
| `hourtest.mjs` | by hand: light, sky | L | the four times of day |
| `looktest.mjs` | by hand: picture quality | M | くっきり and レトロ, the setting works on the spot |
| `viewtest.mjs` | by hand: camera | L | the opening view, near and far, the rooms from above |
| `camall.mjs` | by hand: rooms, seats, camera | XL | the view from every seat |
| `walktest.mjs` | by hand: 3D of a room | M | enter, stand, tap a chair, walk there, sit |
| `stucktest.mjs` | by hand: walking | M | who is stuck sits down all the same |
| `furntest.mjs` | by hand: furniture | L | nobody walks through furniture |
| `chairtest.mjs` | by hand: chairs, people | M | colours of the chairs, soles and hands where they belong |
| `folktest.mjs` | by hand: `js/folk.js` | M | the people in the streets |
| `char-gate.sh` | by hand: every change of the people | S | the gate for characters: `peoplecheck.mjs` and `clothcheck.mjs` |
| `peoplecheck.mjs` | by hand: `assets/folk.glb`, `assets/folk/` | S | everything of the catalogue has its own part near and far, triangles and weights fit `docs/character/model-sheet.json`, pictures of the closet, looks saved by older versions |

## Pictures and numbers to look at
They say nothing about right or wrong.

| Tool | What it shows |
|---|---|
| `scenes.mjs` | every 3D scene with the clock standing still; `compare` two versions point by point. `CAM=`, `SEAT=`, `AT=`, `W=`, `H=` for another camera, seat, hour or screen |
| `portrait.mjs` | people in a room from close, with the front camera |
| `townshot.mjs` | one place of the town from close |
| `hovertest.mjs` | the name of a building under the mouse |
| `charlab.mjs` | people without the app: all looks, at the desk, from far; `chair=grand` puts a real chair under them, `who=eyes:campus` shows all eyes (all words: `charlab.html`) |
| `parts.html` | the shared parts of all screens, in a browser |
| `typo.mjs` | which letters, sizes, corners and button heights the main screens use, counted |

## Makers
They write files of the app. Look at `git diff` afterwards.

| Tool | What it writes |
|---|---|
| `fmt.mjs` | before **every** commit: one statement a line, the links between the parts, fingerprints, policy line. GitHub runs it with `--check` |
| `release.mjs` | the number of the version, once before going live. GitHub runs it with `--check` |
| `pages.mjs` | the pages beside the app, from `tools/pages/`. GitHub runs it with `--check` |
| `vendor.mjs` | `vendor/`: three.js and the database client. GitHub runs it with `check` |
| `allsql.mjs` | `supabase/all.sql` and `supabase/update.sql` from the numbered files |
| `cssdead.mjs` | with `--write` it takes rules nobody uses out of the style sheet; without, it only names them |
| `build-assets.sh` | the 3D files, with Blender and the three packers below |
| `pack-glb.mjs` | packs a 3D file; called by `build-assets.sh` |
| `pack-folk.mjs` | packs the parts of the people four heads tall into `assets/folk.glb` and `assets/folk/` (docs/character/people.md); `!!` = a plate of that part is turned inside out |
| `pack-clay.mjs` | the same for the town |
| `skinshots.mjs` | pictures of the closet and the creator: `assets/skins/` (one a set), `assets/wear/` (one strip a kind of thing; `wear_face` = eyes, brows, mouths, cheeks, heights, builds). Names behind the command: only those |
| `itemshots.mjs` | pictures of the furniture, `assets/items/` |
| `pageshots.mjs` | pictures of the pages beside the app, `assets/pages/` |
| `og.mjs` | the picture of a shared link, `assets/og.jpg` |
| `ui/room_cards.mjs` | pictures of the rooms, `places/` |
| `ui/look_cards.mjs` | pictures of the two looks, `assets/ui/` |
| `ui/app-icon.mjs` | the icon of the app |
| `fonts.py` | the letters of the app, FF Maru |
| `titlefont.py` | the letters of the titles, FF Daimei |
| `letters.py` | the letters and clock faces of 文字のきせかえ, the signs of the places |

## Helpers
Used by the tools above, never run by themselves (`mock-supabase.mjs` can be). Folders: `tools/blender/` (scripts for the 3D files; the people and their clothes: `tools/blender/folk/`, kits in `tools/blender/folk/common/`, handbook `tools/blender/folk/README.md`), `tools/models/` (plain masters), `tools/pages/` (texts of the pages), `tools/fixtures/` (saved data of students for the checks), `tools/vendor/` (versions for `vendor.mjs`).

| Tool | What it does |
|---|---|
| `lib/app.mjs` | serves the app without the live database, opens the browser, looks inside the program; `ready()`: the picture stands, `still()`: the camera has come to rest, `up()`: the program runs |
| `lib/webkit.mjs` | the engine of Safari for `check.mjs` (`ENGINE=webkit`), what an iPhone draws with; Linux only, the head of the file names the packages |
| `lib/webkit.py` | the window it draws in |
| `tap.mjs` | a student who taps with a finger: only what can really be reached counts |
| `applab.mjs` | the app without 3D and with a clock that can be moved |
| `roomlab.mjs` | several students against the stand-in server |
| `mock-supabase.mjs` | the stand-in server, with every schema file |
| `see.mjs` | what must stand on each screen of `check.mjs` |
| `japanese.mjs` | which words in Latin letters are allowed on the screen |
| `source.mjs` | reads the program as a tree |
| `parts.mjs` | ties the parts of the program together; `program()` gives them as one text |
| `onscreen.mjs` | finds what a program writes on the screen without the dictionary |
| `files.mjs` | fingerprints of the own files |
| `csp.mjs` | the policy line of the pages |
| `sql-env.mjs` | the list of the schema files and a stand-in for what the server has already |
| `charlab.html` | the page of `charlab.mjs` and `skinshots.mjs` |
| `care-fixture.json` | sentences of despair for the checks |
| `filter-fixture.json` | sentences for the word filter |
