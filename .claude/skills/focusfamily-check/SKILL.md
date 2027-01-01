---
name: focusfamily-check
description: Check Focusfamily before a pull request or after any change to index.html, js/, admin.html or supabase/*.sql — syntax check, Japanese-only scan (including 3D sign text and aria-labels), screenshots of every screen on PC and phone, accessibility scan, SQL tests on a local Postgres, and two-user tests against a stand-in Supabase. Use it whenever the person asks to check, verify, review or ship Focusfamily work.
---

# Focusfamily check

Run these in order. Fix what they find, then run them again. Only open a PR when all of them pass and you have looked at the screenshots yourself.

## 1. Everything quick, with one command
```bash
cd tools && npm ci && node fmt.mjs && node ci.mjs fast
```
- `fmt.mjs` re-prints `index.html`, `admin.html`, the program and the style sheet in `js/app/` (one statement per line), writes what the parts take from each other (`tools/parts.mjs`), the fingerprints and the policy line; it stops without writing if anything but white space would change.
- `ci.mjs fast` (under a minute, no browser): syntax, layout, `csscheck.mjs` (raw colours, shadows by hand, widths that are not in the list, the colours of the first picture), `dictcheck.mjs` (keys written twice, missing keys, families of keys, English in the dictionary, the page and the programs), `refcheck.mjs` (every file, id, icon and name that is used exists), `statecheck.mjs` (what the student changes is kept: `setP`, `setPlace`; what is not kept on purpose has a row with its reason in its tables), `htmlcheck.mjs` (nothing that a person wrote, the server sent or the device saved can become markup: `esc(…)`, a number or a table), pages, documents, files of the site, version, vendor, seats, database, sizes. `node ci.mjs fast words db` runs single ones.
- `htmlcheck.mjs` names file, line and piece: write `esc(…)`, `+x` or a table lookup there. Only when the piece is markup by intent and cannot be followed it gets a row with a reason in `EXCEPT` at the top of the file.
- A new way to put a key or a file name together at run time needs one line in the table at the top of `dictcheck.mjs` or `refcheck.mjs`; the message says which. Latin words that a Japanese text may contain stand in `japanese.mjs`, for all checks.
- `node ci.mjs screens` (about 20 minutes; GitHub runs it in parts at the same time, and the phone screens also with the engine of Safari): first visit, all screens (part 2), the 3D in full quality (`hqtest.mjs`) and the timer in the installed Chrome. Everything but `hqtest.mjs` runs in the light 3D quality.
- GitHub runs both commands for every pull request (`.github/workflows/check.yml`) and writes the result in Japanese on the page of the run. Red = fix it before the person merges. A new check goes into the table in `ci.mjs`, with a sentence that says what a red one means for a student.

## 2. Screens, Japanese-only and accessibility
```bash
cd tools && node check.mjs
```
- Serves the repo locally with the live database switched off (config.js is replaced), opens it in the installed Google Chrome (`CHROME=/path` for another Chromium), with an English browser locale on purpose, and walks 33 screens on a PC (1280×800) and a phone (390×844): town, places, building card, friends, quests, store/closet/premium, calendar, entering a room, timer setup, focusing (with buttons, without, dark), reward, floor plan, profile, My Home, home desk, character creator, records, exam, story, settings.
- Exit 1 on: visible English (only "Focusfamily" is allowed), English `aria-label`s, English text drawn on 3D signs (`fillText`), buttons with no name, JavaScript errors, a button of the walk that is gone, a screen that does not open (`see.mjs` says what must be seen after each step). Warns on buttons under 32 px.
- Then **look at the screenshots**: open `tools/shots/index.html` or read the PNGs. Check especially the phone ones for overlapping panels, text under buttons, and things covered by the right-hand menu. Send the person the screenshots that changed.
- `ENGINE=webkit DEV=phone node check.mjs` (Linux, about a minute): the same walk with the engine of Safari, which draws every page on an iPhone. `NO3D=1 node check.mjs`: a device that draws no 3D.
- When you add a new screen or panel, add a step for it in `check.mjs` and what must be seen in `see.mjs`.

## 2a. UI audit (any change people see)
- `node tools/audit.mjs`: 20 screens × 8 widths (320–1920). Every count must stay at 0: overflow, contrast (incl. text < 12px), tap targets (44px on touch), unnamed, unlabeled, offscreen, covered, console errors. Details: the `ui-audit` skill.
- Run it after `check.mjs` (check.mjs clears `tools/shots`).

## 2b. Characters, buildings, walking
- `node tools/portrait.mjs grand` and `node tools/portrait.mjs bloom shots/p-bloom.png`: front close-ups of seated characters.
- `node tools/townshot.mjs <x> <z> <zoom> <out.png>`: a building from close (library -12.5 -19). Where each one stands: `slots` in `assets/plaza.json`; stand about 9 m in front of its door, towards the fountain (from a point inside a building the walker goes back to the start).
- `node tools/walktest.mjs grand` (and `bloom`): enter from the town (must arrive standing, seat -1), tap a free green chair found in the screenshot (must walk there and sit). Run it after any change that touches the 3D scene: raycasting the scene early can break chair taps.
- Look at each picture against DESIGN.md: one standout per screen, nothing covering the bottom bar, faces readable, no sharp boxes.

## 2c. Saved data, own files, versions (any change of start-up, saving, loading or files)
- `node tools/navtest.mjs`: the bottom bar, その他, the rooms before a session, one main (yellow) button per screen. `node tools/firstvisit.mjs`: taps to the first running timer.
- `node tools/calmtest.mjs`: the running session: buttons go after 4 s and come back without pressing anything, no messages, the dark picture draws nothing. `node tools/camall.mjs shots`: the picture of every seat shows people or a window, no wall (after any change of a room, seats or the camera). `node tools/edgetest.mjs`: low and narrow screens, Tab behind the bar, cards and panels in sight, no old messages, the picture that stays.
- `node tools/savetest.mjs`: saving that fails, damaged data, backup and restore, two tabs, the day change at 04:00.
- `node tools/nettest.mjs`: nothing from another address, the policy line, no connection, no 3D, offline after one visit. `node tools/vendor.mjs check`: the bundled libraries are the published ones.
- `node tools/vertest.mjs`: update notice, offline worker, faults, home screen.
- `node tools/release.mjs --check`: version number, `?v=` fingerprints and policy line fit together.
- A test that talks to a stand-in server on another port needs `bypassCSP: true` in its browser context.

## 2d. Pages beside the app, documents, what is sent
- `node tools/pages.mjs --check`: every page is what the tool would write, and fits what the app does. `node tools/pagestest.mjs`: the pages without a program, what is sent and what is not, words of despair, the week picture, links with and without a connection.
- `node tools/workertest.mjs`: the offline worker with a stand-in browser (a second): an update on a slow line, a script that does not come, a tap on a notification. Run it after every change in `worker.js`.
- `node tools/docstest.mjs`: README and `docs/architecture.md` fit the files. `node tools/publish.mjs`: every folder is either needed by the site or named as not needed.

## 3. Database (only when supabase/*.sql changed)
```bash
cd tools && node sql-test.mjs
```
- Runs every `supabase/schema*.sql` twice on PGlite (files must be re-runnable) and checks friends, gifts, room numbers, RLS and that anonymous visitors are locked out. Add checks for every new function.
- For behaviour across two users, run `node mock-supabase.mjs` (port 8790; `node mock-supabase.mjs 11 8791` or `FF_SQL_MAX=11 MOCK_PORT=8791` stops after schema11.sql to act as a server without the newer files), serve a copy of the site whose `config.js` points at `http://localhost:8790`, and open it on `http://localhost:…` and `http://127.0.0.1:…` (two origins = two users). The app asks for news by itself every 6 to 80 s. `node seattest.mjs 12b` (also `12` and `11`) starts its own stand-in and tests the seat of a locked phone, taken seats, a second screen and a lost connection; run it after every change to `Presence`. `node togethertest.mjs 12` (also `11`) does the same for the shared start (いっせいスタート), the sample people, はじめる in the town and the notifications; both use `roomlab.mjs`.
- After the PR is merged, the person must run the new schema file once in the Supabase SQL Editor. You can confirm it ran without writing anything: call the new function on the live project with only the publishable key; `permission denied` means it exists, `PGRST202` means it is missing (send the function's real parameters).

## 4. Rules to re-check by eye
- Original look; nothing copied from Focustown.
- Room chat: between strangers only stamps; written words reach only friends and members of the same invitation-code group in the same room, with the readers named, and nobody else gets them; a stranger's nickname is not shown beside a stamp (the person's decision of 2026-12-23). After a chat change run `node chattest.mjs` (three students, starts its own stand-in servers). After a change to reports, blocks, friends, groups or the card プライバシー run `node safetest.mjs 13` and `node safetest.mjs 12b`. Friend requests need approval; block stays available.
- Purchases show 準備中; Premium is free during the test.
- Saved data keeps working (no renamed localStorage keys without migration).
