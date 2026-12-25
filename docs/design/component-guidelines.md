# Component guidelines

## The shared parts (24 December 2026): use these, make none of your own

All of them on one page, in every state, by day and in the evening: `tools/parts.html` (through a local server; `?theme=sakura` for another colour set). The drawings: `js/scene.js`, `js/icons.js`, `js/tomoru.js`. The texts for `innerHTML`: `js/parts.js`, in the parts of `js/app/` as `UI`. The look: the end of the style sheet, classes `u-…`. Where the table below says something else, this section wins.

`js/parts.js` makes words safe (`title`, `sub`, `val`, `name`, `say`, `text`). Not made safe: `pic`, `right`, `html`, `mid`, `more` and `at` (attributes as text: `at: 'data-a="open" id="x"'`).

**Drawn world.** Kinds: record, exam, settings, story, friends, store, quest, plan, home, offline. The upper left stays empty for the title.
```html
<div class="scene" data-scene="quest"></div>          <!-- in the page: drawn when it is first seen -->
el.innerHTML = `<div class="scene">${sceneSVG("offline")}</div>`   // in a text made by the script
<div class="scene" style="height:240px;--scene-h:150px">…</div>   <!-- more sky over the same drawing -->
```

**Page head.** Stands once in the page (`#hdScene`, `#hd`); `show()` changes title and scene. The first card of a page lies 24 px over the picture by itself: no `margin-top` on it. One action at most: a `.btn` as the last child of `#hd`.

**Sheet head.** The first child of `dialog.sheet`, `.places` or `.drawer`. Title 20 px, icon before it, ✕ at the right edge, handle on touch: all from the style sheet. It stays in sight while the sheet moves. A `.scene` directly before it makes a tall sheet (hidden below 600 px of height). ✕ of a dialog closes as before (`.close`); in 友だち, その他 and 場所 `data-shut` does it.
```html
<dialog class="sheet" id="x" aria-labelledby="xT"><div class="scene" data-scene="plan"></div><div class="sh"><span class="sh-ic" data-ic="calendar"></span><h2 id="xT" tabindex="-1" autofocus>1週間の計画</h2><button type="button" class="close" aria-label="閉じる">✕</button></div>…
UI.sheetHead("友だち", "friends", {tag: "h3", scene: "friends"})   // when the inside is written anew
```

**Rows in a group.** The whole row is the target. Tones of the square: sky, sun, mint, coral, rose, lilac.
```js
UI.group("音とお知らせ", [
	UI.row({ic: "bell", tone: "coral", title: "終わりの音", sub: "休憩の終わりにも鳴ります", sw: P.snd, at: 'id="p-snd"'}),   // switch
	UI.row({ic: "person", title: "名前と顔", val: P.nick, at: 'data-go="me"'}),   // button with value and arrow
	UI.row({ic: "book", tone: "lilac", title: "利用のルール", href: "rules/"})
], "speaker")
```
A switch that exists keeps its id and gets `class="u-sw" role="switch"` inside `<label class="u-row">`.

**Tabs, chips, stepper.** The chosen key comes back in `data-k`; the chosen one has `aria-selected` / `aria-pressed`.
```js
UI.tabs([["week", "今週"], ["all", "これまで"]], tab, "期間")          // two or three, never more
UI.chips([["en", "英語"], ["ma", "数学"]], sj, "科目")                 // one row that scrolls; a dot: <i style="--c:#5cb8e6"></i>
UI.stepper({v: 25, min: 5, max: 120, step: 5, name: "集中する時間", id: "len"});  UI.onStep($("len"), n => …)
```

**Person row.** `state`: focus (coral), break (yellow), on (green), off (grey). The state is also said in words (`say`), never by the dot alone. With `at` the row is a button.
```js
UI.person({name: f.name, state: "focus", say: "中央図書館で25分", color: f.color, pic: '<img src="…" alt="">', at: 'data-h="…"'})
```

**ともる speaks.** Empty lists, hints, praise. One on a screen, one button at most. Moods: happy, wave, wow, sleep.
```js
UI.say("友だちと同じ部屋で集中すると、あかりが2倍になります。", {title: "いっしょに勉強しよう", btn: "リンクを送る", at: 'data-a="copy"', main: true})
```

**Hero card, ring, bar.**
```js
UI.hero({v: 0.7, mid: icon("day"), k: "今日", big: 42, unit: "分", text: "あと18分で、今日の目標です。"})
UI.ring(0.4, icon("quest"));  UI.bar(0.8, "英語 80%", {color: "#5cb8e6"})   // or tone: sun, mint, coral
```

**Stamp and price.** `UI.stamp("達成")` red ink for what is done (large one: `dayStamp(true)`); `UI.price(120)` star and figure.

**Buttons.** One `.btn.main` in a view. `.btn` second, `.btn.quiet` text with an icon and no line under it, `.btn.danger` red words on white, `.btn.danger.last` red all over: only in the last question. `.u-round` 44 px round with an icon and an `aria-label`.

**Question.** `await Ask.yes(title, sentence, "消す")` gives true or false and is the only way to ask; no pop-up of the browser. In an own sheet: `<div class="u-ask"><button class="btn">やめる</button><button class="btn danger last">消す</button></div>`.

**Message.** `Toast.show("key", {n: 3})` or `msg("key")`; with a way back `{run, ms}`. Never a second box of your own.

**The wardrobe** (creator and クローゼット). `wd-wrap` holds the stage `stg` (the figure on its small round stand: `stg-t` tools at the top, `stg-b` round buttons, `stg-r` faces to try) and the choice beside or under it: `wd-cats` the kinds, `wd-strip` one row that scrolls or `wd-grid` a grid, `wd-i` one thing with its picture `wd-p` (`[aria-pressed=true]` chosen, `.locked` not yet open). The pictures come from the real figure (`js/faces.js`, `assets/wear/`, `assets/skins/`).

**Beside the app.** Pages of `tools/pages.mjs` use the same head, card, `.btn` and icons without any program; every `<h2>` of a page begins a card. The operator page has its tabs at the side from 1000px.

## All components

Each component: when to use, anatomy, states, a11y, Focusfamily notes. "States" always means default, hover (pointer:fine only), active/pressed, focus-visible, disabled, loading where async.

| Component | Use | Anatomy / size | States & rules | A11y |
|---|---|---|---|---|
| **Button** | an action | label (verb), optional 20px icon; 44px (touch), 52px session bar; `--r-m` | `.main` blue (1 per view), `.btn` white with a ledge, `.quiet` words, `.danger`; loading keeps width + "…中" | `<button>`; icon-only needs `aria-label` |
| **Input** | short text (nickname, @ID) | label above, 44px, `--card2` fill, `--r-m`, 16px on phones | focus ring `--accent2`; error text below in `--danger` + icon | `<label for>`; `aria-describedby` for hint/error |
| **Textarea** | memo, feedback, backup | as Input, min 3 rows | counter when limited | needs a label (backup box was missing one) |
| **Select** | subject, sort | native `<select>`, 44px; its list follows `color-scheme` of the page | — | label |
| **Checkbox** | multi-choice in settings | 20px box inside 44px row | checked uses `--accent` | native input + label |
| **Radio / Segmented** | one of few (minutes 25/50/90, store tabs) | `u-tabs`, 44px each, selected: `--pick` with `--pick-ink` | arrow keys move | `aria-pressed` or radio group |
| **Toggle** | on/off setting | `u-sw`, 44×28, inside a `u-row` with the label left | on `--accent`, off `--off` | `role=switch` `aria-checked` or checkbox |
| **Dropdown / Popover** | small menus (sort, view) | `--panel`, `--sh-2`, `--r-m`, ≤ 280px | closes on outside tap/Esc; not clipped | focus first item |
| **Tooltip** | desktop-only hint on icon buttons | `--fs-2`, `--chip` | never the only label | `aria-label` carries the text |
| **Dialog / Modal** | blocking choice, forms, store, quests | `dialog.sheet`: head `sh` (icon, h2, ✕ 44px), before it a `.scene` when the sheet is tall, body scroll, ≤ 640px, `--r-l`, `--sh-4` | Esc, close button, backdrop click; phone: handle + drag down | native dialog, focus returns |
| **Drawer** | その他 | centred above the bar at every width (≤ `--sheet-w`); on a low screen the group names stand left of their tiles | three groups of picture tiles, ≥ 64px each, no cards, numbers or forms inside | `aria-label` on the region |
| **Sidebar** | not used (3D is the main surface) | — | — | — |
| **Navigation (bottom bar)** | five places on every screen | 56px buttons (72px from 1024px), icon 28 + label `--fs-bar` 13px (14px from 1024px); the middle one is round (`--ball` 60px, 76px), blue, with a star, and stands out of the tray | here = pale blue behind icon and bold label; badge dot for what can be collected; `.quiet` = round button white while a sheet has the blue one; `[data-k=run]` = white with the time | `<nav aria-label="メニュー">`, labels visible, `aria-current=page`, `aria-expanded` for 友だち and その他 |
| **Page header** | pages | landscape (`#hdScene`, `--head-h`) with one row of 56px over it (`#hd`): back button 44px, title `--fs-title`; tabs lie in the first card | stays at the top while scrolling (`.stuck`: plain `--bg`) | `<header>` with the `h1` |
| **Tabs** | store categories | `u-tabs` 44px, two or three | selected: `--pick`; locked shows the lock | `aria-pressed`/`aria-selected` |
| **Table** | records list on desktop | rows with dividers, tabular numbers, right-aligned numbers | zebra not needed | `<table>` with headers |
| **List** | friends, quests, places | `u-row` in `u-rows`, 68px: `u-tile` or face, title + second line, value and arrow | `--line` between rows; no boxed rows | `<ul>`; action buttons named |
| **Card** | a distinct, pickable object (building card, store item, place photo) | `--card`, 2px `--edge`, `--sh-1`, `--r-l`, padding `--space-4` | only clickable cards lift on hover | the whole card is one button or has one |
| **Badge** | counts, "new", premium | tag with corners `--r-s`, `--fs-1`, on a `--tile-…` colour | colour + text | text, not colour only |
| **Toast** | result of an action | `--card`, `--r-m`, `--sh-2`, above the session bar | 2.2s + 70ms/char ≤ 6s; held on touch; after a purchase one quiet button 元に戻す for 5 s, 20 s when bought with the keyboard (`Toast.show(key, values, {run, ms, at})`) | `role=status` |
| **Alert (inline)** | form error, connection problem | row with icon + text + action | stays until resolved | `role=alert` for errors |
| **Pagination** | calendar months | ‹ › buttons 44px + month label | disabled at bounds | names "前の月" "次の月" |
| **Search** | friend @ID | input + button 申請; Enter submits | shows result row or "見つかりませんでした" | label |
| **Skeleton** | lists that load from Supabase | grey rows the same height as real rows | ≤ 300ms → nothing; > 300ms skeleton | `aria-busy` |
| **Empty state** | no friends/records/quests | ともる (`UI.say`): one line + one button | — | — |
| **Error state** | network/database failure | what happened + 再試行 button | keeps entered data | `role=alert` |
| **Chip** | place, あかり, filters (`u-chip`) | 44px at every width, `--r-m`, `--chip`, ledge | truncate long text with ellipsis; the place chip never cuts the people | named |
| **View button** | study rooms | 44px, picture and name of the view of now (`#b-view`) | 席, 全体, 歩く | the name says the view of now and the next one |
| **Row above the bar** | town, rooms (`#sessBar`) | one white button 52px: 続きから or 「英語・25分 変える」; during a session 一時停止 · 終わる · やること | gone while a sheet is open, and 4 s after the last touch of a session | says what it does |
| **Tools of a thing** | My Home, while something is put down, moved or chosen (`#myAct`) | card over the bar, picture and words of the thing, buttons 64px in one row; on a phone held sideways 248px wide at the right | the garden turns into sight from above until the thing stands in the middle of the part that stays free (`showHand`), at once with less motion; done at the desk: the view of the desk again | `role=group` with a name |
| **Focus block** | a running session (`#fview`), the dark screen (`#sleep`) | white letters `--fv-ink` / `--fv-soft` on a round plate `--fv-plate`: phase `--fs-3` with a dot, digits `--fs-clock` in `--fig`, subject, a yellow ring at its rim, people `--fs-2` | takes no taps; the same place on both, so nothing jumps; hidden under a sheet and the reward | digits are text; not a live region |
| **Progress / meter** | quest progress, unlock, timer | `UI.bar`, `UI.ring`: `--accent2`, `--sun` or `--mint` on `--track` + number | — | `role=progressbar` with values or text |
| **3D tag** | people and buildings in the world | pill / rounded rect, `--fs-2`, 30px+ on touch | hidden when a panel opens | buttons with names |
