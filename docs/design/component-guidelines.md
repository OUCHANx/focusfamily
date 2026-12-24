# Component guidelines

Each component: when to use, anatomy, states, a11y, Focusfamily notes. "States" always means default, hover (pointer:fine only), active/pressed, focus-visible, disabled, loading where async.

| Component | Use | Anatomy / size | States & rules | A11y |
|---|---|---|---|---|
| **Button** | an action | label (verb), optional 20px icon; 44px (touch), 52px session bar; `--r-m` | primary `--lamp` (1 per view), secondary outline, quiet text, danger; loading keeps width + "…中" | `<button>`; icon-only needs `aria-label` |
| **Input** | short text (nickname, @ID) | label above, 44px, `--card2` fill, `--r-s`, 16px on phones | focus ring `--lamp2`; error text below in `--danger` + icon | `<label for>`; `aria-describedby` for hint/error |
| **Textarea** | memo, feedback, backup | as Input, min 3 rows | counter when limited | needs a label (backup box was missing one) |
| **Select** | subject, sort | native `<select>`, 44px, `color-scheme:dark` | — | label |
| **Checkbox** | multi-choice in settings | 20px box inside 44px row | checked uses `--lamp` | native input + label |
| **Radio / Segmented** | one of few (minutes 25/50/90, store tabs) | pill group, 44px each, selected: cream, 2.5px `--ink` rim, bold ink letters (never orange) | arrow keys move | `aria-pressed` or radio group |
| **Toggle** | on/off setting | 44×28 switch inside a 44px row with label left | on `--lamp`, off `--line` | `role=switch` `aria-checked` or checkbox |
| **Dropdown / Popover** | small menus (sort, view) | `--panel`, `--sh-2`, `--r-m`, ≤ 280px | closes on outside tap/Esc; not clipped | focus first item |
| **Tooltip** | desktop-only hint on icon buttons | `--fs-2`, `--chip` | never the only label | `aria-label` carries the text |
| **Dialog / Modal** | blocking choice, forms, store, quests | `dialog.sheet`: title row (h2 + close 44px), body scroll, ≤ 640px, `--r-l`, `--sh-4` | Esc, close button, backdrop click; phone: handle + drag down | native dialog, focus returns |
| **Drawer** | その他 | centred above the bar at every width (≤ `--sheet-w`); on a low screen the group names stand left of their tiles | three groups of picture tiles, ≥ 64px each, no cards, numbers or forms inside | `aria-label` on the region |
| **Sidebar** | not used (3D is the main surface) | — | — | — |
| **Navigation (bottom bar)** | five places on every screen | 56px buttons (72px from 1024px), icon 28 + label `--fs-bar` 13px (14px from 1024px); the middle button 68px (84px), the only orange one | here = icon in a disc with ink rim + bold label; badge dot for claimables; `.quiet` = middle button cream while a panel has the orange one; `[data-k=run]` = cream with the time | `<nav aria-label="メニュー">`, labels visible, `aria-current=page`, `aria-expanded` for 友だち and その他 |
| **Page header** | pages | one row of 56px (`#hd`): back button 44px, title `--fs-title`; a strip of tabs below it where a page needs one | stays at the top while scrolling | `<header>` with the `h1` |
| **Tabs** | store categories | segmented pills 44px | selected: cream, 2.5px `--ink` rim, bold; the others a light rim; locked shows lock icon | `aria-pressed`/`aria-selected` |
| **Table** | records list on desktop | rows with dividers, tabular numbers, right-aligned numbers | zebra not needed | `<table>` with headers |
| **List** | friends, quests, places | row 56–64px: icon/avatar, title + meta, trailing action | divider between rows; no boxed rows | `<ul>`; action buttons named |
| **Card** | a distinct, pickable object (building card, store item, place photo) | `--panel`/`--card`, `--r-l`, padding 14–16 | only clickable cards lift on hover | the whole card is one button or has one |
| **Badge** | counts, "new", premium | pill `--fs-2`, 20px tall | colour + text | text, not colour only |
| **Toast** | result of an action | pill, `--panel`, `--sh-2`, above the session bar | 2.2s + 70ms/char ≤ 6s; held on touch; after a purchase one quiet button 元に戻す for 5 s, 20 s when bought with the keyboard (`Toast.show(key, values, {run, ms, at})`) | `role=status` |
| **Alert (inline)** | form error, connection problem | row with icon + text + action | stays until resolved | `role=alert` for errors |
| **Pagination** | calendar months | ‹ › buttons 44px + month label | disabled at bounds | names "前の月" "次の月" |
| **Search** | friend @ID | input + button 申請; Enter submits | shows result row or "見つかりませんでした" | label |
| **Skeleton** | lists that load from Supabase | grey rows the same height as real rows | ≤ 300ms → nothing; > 300ms skeleton | `aria-busy` |
| **Empty state** | no friends/records/quests | one line + one button | — | — |
| **Error state** | network/database failure | what happened + 再試行 button | keeps entered data | `role=alert` |
| **Chip** | place, wallet, filters | pill 44px at every width, `--chip` | truncate long text with ellipsis; the place chip never cuts the people | named |
| **View button** | study rooms | pill 44px, picture and name of the view of now (`#b-view`) | 席, 全体, 歩く | the name says the view of now and the next one |
| **Row above the bar** | town, rooms (`#sessBar`) | one cream button 52px: 続きから or 「英語・25分 変える」; during a session 一時停止 · 終わる · やること | gone while a sheet is open, and 4 s after the last touch of a session | says what it does |
| **Focus block** | a running session (`#fview`), the dark screen (`#sleep`) | light letters `--fv-ink` / `--fv-soft` on `--fv-shade`: phase `--fs-3` with a dot, digits `--fs-clock` 900, subject, 3px line, people `--fs-2` | takes no taps; the same place on both, so nothing jumps; hidden under a sheet and the reward | digits are text; not a live region |
| **Progress / meter** | quest progress, unlock, timer | 8px bar `--lamp2` on `--line` + number | — | `role=progressbar` with values or text |
| **3D tag** | people and buildings in the world | pill / rounded rect, `--fs-2`, 30px+ on touch | hidden when a panel opens | buttons with names |
