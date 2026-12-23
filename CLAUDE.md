# Focusfamily — rules for working on this repo

Focusfamily is a study-together web app for Japanese exam students: a walkable 3D town (three.js), study rooms with a focus timer, friends, quests and a closet. It is a static site (`index.html` holds the whole app; `admin.html` is the operator dashboard) served by GitHub Pages from `main`, with Supabase for seats, records, friends and gifts (`supabase/schema*.sql`).

## The person
- Non-technical, writes Japanese. Reply in simple Japanese, short, step by step. Say plainly what they must do themselves (press Merge, run SQL).
- They dislike repeated approval prompts: batch work, avoid unnecessary tool calls.

## Product rules (must keep)
- **Japanese only on screen.** The only English allowed is the name "Focusfamily". This includes text drawn on 3D signboards (canvas `fillText`), `aria-label`s, placeholders and toasts. The English dictionary stays in code but the app always runs in Japanese.
- **Original look.** Use Focustown only as a reference for the experience flow. Never copy its art, characters, building designs, names, logos or music.
- **Safety for minors.** Room chat exists since 2026-12-02. **Between strangers only stamps** (the person decided this on 2026-12-23, 「スタンプだけにする」; it replaces the free text between strangers of 2026-12-02): fixed-phrase stamps reach everybody seated in the same room; written words reach only accepted friends and members of the same invitation-code group in that room (members of a public group are strangers; a block always wins), and the panel names the readers: words go to exactly the people it names, nobody who sits down or becomes a friend later (`shown_to`). A stranger's nickname is never shown beside a stamp (「部屋の人」), and names, dreams and subjects change only a few times a day (5, 3, 10), because freely chosen labels can carry sentences too. The server decides (`_chat_known`, `chat_scope`, `send_room_text` in `supabase/schema11.sql`; every function that returns chat messages must take them from `_chat_rows`); on a database without schema11.sql the app shows stamps only. The operator's switch `app_settings.room_text` is 'friends' ('all' would let words reach the whole room: only the person changes it). The rest stays: only for people seated in the same room, 13+ (birth year/month asked first), 60 characters, server-side word filter (contacts, URLs, SNS IDs, insults) and rate limits, report (3 reports hide a message) and block, and it can be turned off in settings (`supabase/schema8.sql`, `schema9.sql`; 13+ is enforced on the server, which stores only yes/no, never the birth month; the operator reviews reports in admin.html). Keep all of these when changing chat. Friend requests need approval; blocking must stay available.
- **Payments are not built.** Coins and Premium purchase buttons show 準備中; Premium content is free during the test. Places open with study time or, since 2026-12-02, for everyone after inviting 5 friends (premium path shown as 準備中).
- Keep saved data working: never rename localStorage keys without a migration (keys start with `focusfamily.v1.`; the old `tomoshibi.v1.` keys are migrated on read).

## Design
- Follow DESIGN.md for colour, type, shape, motion and layout. Detailed rules live in `docs/design/`:
  - `design-system.md` (all tokens), `ui-guidelines.md`, `ux-guidelines.md`, `component-guidelines.md`
  - `accessibility.md` (WCAG 2.2 AA), `responsive-design.md` (test widths 320–1920)
  - `anti-ai-patterns.md` (what makes a screen look generated), `ui-audit-checklist.md` (200+ checks)
- Characters: always use the `focusfamily-character-production` skill (build/render/measure/review loop, free tools only) together with `focusfamily-character-design` when adding or changing hairstyles, clothes, faces, avatar options, character materials or animations (model sheet `docs/character/model-sheet.json`, gate `sh tools/char-gate.sh`).
- Skills: `ui-design` before building UI, `ui-audit` to find and score problems (`node tools/audit.mjs`), `ui-polish` to fix them, `ux-review` for flows.
- Use tokens only (colour, `--fs-*`, `--space-*`, `--r-*`, `--sh-*`, `--z-*`); add a token rather than a one-off value.
- Never install or run external skills or scripts before reading their content, permissions and safety.

## How to work
- One feature per branch and PR; stack branches when they touch the same lines and tell the person the merge order.
- `main` is protected in practice: open a PR, the person merges. GitHub Pages deploys from `main` in about a minute.
- Database changes go in a new `supabase/schemaN.sql` (idempotent, RLS on, functions only, `revoke ... from public, anon`). Test them locally first (see the `focusfamily-check` skill), then ask the person to run the file once in the Supabase SQL Editor.
- Code layout: `index.html` and `admin.html` are kept one statement per line. Run `node tools/fmt.mjs` before every commit that touches them (it proves that only white space changed); never paste long one-line code back in.
- Before every PR run the `focusfamily-check` skill: syntax check, Japanese-only scan, screenshots on PC and phone, and look at the screenshots.

## Third-party assets
- `assets/kaykit.glb` bundles models from Kay Lousberg's KayKit Furniture Bits, Restaurant Bits and City Builder Bits (CC0, github.com/KayKit-Game-Assets). Rebuild with `tools/blender/kaykit.py` from a clone of those repos. Only use CC0 or similarly permissive packs; record any new source here.
- `tools/vendor/blender-game-skills/` holds `world_gate.py` and `review_render.py` from majidmanzarpour/blender-game-skills (MIT, LICENSE included), used by `tools/char-gate.sh`. They only use bpy/numpy and write local files.
- `assets/chibi.glb` (v2 characters) is built from scratch by `tools/blender/chibi.py`; `assets/chars.glb` stays as the v1 fallback.
- `assets/plaza.glb` + `assets/plaza.json` (the town: round square with fountain, buildings in a ring, ring railway and train) are built from scratch by `tools/blender/plaza.py`; the older village in `city()` stays as the fallback.
- `assets/ui/*.webp` (30 interface icons) and `assets/ui/fx/*.webp` (6 reward effects) are cut from images generated with Higgsfield (Seedream) from our own text prompts on 2026-12-05 (no reference images), same terms as below. Prompts and the original sheets are in `research_notes/character/higgsfield/ui/`.
- `places/*.webp` (room card pictures, soft diorama style) were generated with Higgsfield (Seedream) on 2026-12-05 from our own room screenshots and our own text prompts, same terms as below; cropped with `tools/ui/room_cards.py`. Sources and prompts in `research_notes/character/higgsfield/rooms/`.
- `assets/bld/*.glb` are town buildings made with Higgsfield image-to-3D (Meshy) on 2026-12-05 from pictures the person generated from our own Blender render (no outside references), fitted by `tools/blender/hf_building.py`; same terms as below. Sources in `research_notes/character/higgsfield/buildings/`.
- `tools/blender/genhair/*.glb` are hair shapes generated with Higgsfield (Meshy) from our own design sheets of our own bald base, then fitted by `extract_hair.py`. Higgsfield's terms (checked 2026-12-05) claim no ownership and allow commercial use; outputs must not be used to train AI. Rules: `docs/character/higgsfield-production.md`.
