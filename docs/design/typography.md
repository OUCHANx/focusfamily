# Letters: which, how large, how close

The person asked on 2026-12-24 to be particular about the letters: the font, the sizes, the distances. This page says what was decided and why. The tokens live in `:root` of `js/app/app.css`; the files are made by `tools/fonts.py`.

## The family "FF Maru"
One family for everything but the titles, in three weights, built from three free ones:

| Part | From | Why |
|---|---|---|
| kana, kanji, Latin | **M PLUS Rounded 1c** 500 / 700 / 800 | large round kana with open insides, calm in sentences, still clear at 13 px. Three judges who saw only pictures put it first or second; sets with thin text (400), tight kana or small kana lost |
| `0-9 : . , + - − / %` | **Nunito**, drawn between two of its weights | fully round ends and every figure 630 units wide, so the clock stands still. M PLUS has blunter ends and a colon as wide as a kana. The strokes are set to the strength of the Japanese beside them (500: 0.15 of the way from 600 to 700, 700: 0.4 from 700 to 800, 800: 0.75 from 800 to 900), 5 % larger, the colon lifted to the middle |
| 1,983 rare signs | **Zen Maru Gothic** 500 / 700 / 900 (the family of the app until December 2026) | M PLUS lacks 1,447 kanji of JIS level 2 (邉, 栁, 德, 濵 …). Names must never show an empty box; `tools/fonts.py` stops when a kanji of JIS level 1 or 2 is missing. These signs are a little lighter than their neighbours |

Repaired in the build:
- **Middle of the line.** 880 above, 120 below: kanji and figures stand in the middle of buttons and chips. Before, signs sat .055 em too low and figures .086 em.
- **Punctuation.** Where two of `、。」』）「『（` … meet, .46 em of the empty space goes (`kern`). It works in every browser, also where `text-spacing-trim` is unknown. A single 、 or 「 keeps its air: a set with tight punctuation looked hurried to all three judges.
- **Equal figures.** They are equal in the file. `font-variant-numeric: tabular-nums` stays in the style sheet for the fallback font only (with Zen Maru it did nothing; a clock changed its width by up to 13 px in a minute).

Licence: SIL Open Font License 1.1 for all three, no reserved font name in the files. `assets/fonts/OFL.txt` holds the text and all copyright lines and must stay beside the files.

## The titles "FF Daimei"
Since 31 December 2026 titles of pages and sheets, chapters and names of places from 24 px up have letters of their own (`--title`): **Kaisei Tokumin** ExtraBold (Font-Kai), a strong Mincho with soft ends that already wrote the sign of the night train. Why: with one round family for everything all screens spoke in one voice; judges named the timid letters as a mark of a machine. Never smaller, never for buttons, rows, labels or numbers. `tools/titlefont.py` cuts three files: `title-a` (names of the places, with the first picture), `title-b` (kana, marks), `title-c` (the other kanji, with the first title that has one). A sign that is in none of them comes from FF Maru: after a new title run it again. Who has chosen other letters (文字のきせかえ) sees the titles in those too.

**Every number of time** is FF Maru, 800, figures of one width, with a small unit (`UI.num`): sheet, clock, records and bar look the same. Only the study clock takes the figures a student has chosen.

## Roles
Sizes in rem (16 px = 1 rem). "Evening" is `:root[data-night]`.

| Role | Size | Weight | Line | Distance |
|---|---|---|---|---|
| Clock of a session | 56 (3.5rem), with hours 48, from 600 px 72; on the dark picture 72 and 56 | `--fw-title` 800, also in the evening | 1.1 | `--ls-num` 0 |
| Clock on the seat card | `--fs-clock-card` 48, phone `--fs-7` 36 | 800 | 1 | 0 |
| Key number | `--fs-7` 36, `--fs-6` 26; reward `--fs-8` 44 | `--fw-title` 800, evening 700 | `--lh-num` 1.2 | 0 |
| Unit beside it | 14–16 | 500–700 | on the same line | 0 |
| Title of a page or sheet, name of a place, chapter | `--fs-title` 30, `--fs-6` 26 | "FF Daimei" | `--lh-tight` 1.35 | .01 em |
| Heading in a page | `--fs-5` 20 | `--fw-title` | 1.35 | `--ls-text` |
| Heading of a small group | `--fs-4` 18 | `--fw-title` | 1.35 | `--ls-text` |
| Text, rows, fields | `--fs-3` 16 | `--fw-text` 500 | `--lh-body` 1.7 | `--ls-text` .02 em, evening .03 em |
| Small text | `--fs-2` 14 | 500, one word 700 | 1.7, notes in a card `--lh-small` 1.5 | `--ls-text` |
| Button | `--fs-3` 16, big `--fs-4` 18 | `--fw-strong` 700 | 1.2–1.35 | `--ls-text` |
| Label under an icon, second line of a chip | `--fs-1` 13 (bar from 1024 px 14) | 700 | 1.2–1.35 | `--ls-label` .04 em in the bar, 0 in その他 |
| Smallest | `--fs-0` 12 | 700 | 1.2 | only その他 below 375 px |
| Code to copy | 20–26 | 700–800 | 1.35 | `--ls-code` .12 em |
| Story book | 18–20 | 500 | `--lh-story` 1.9 | `--ls-text` |

## Rules
1. Size, weight, line and distance come from a token. A new value is a new token here first.
2. 800 only from 18 px up. Smaller bold words are 700: 町, 家具 and 録 fill up in 800. `b` and `strong` are 700.
3. In the evening titles go from 800 to 700 and the distance grows by .01 em, because light strokes on dark look thicker. The clock keeps its weight. Sizes never shrink.
4. No sentence below 14 px, no label below 13 px (12 only as in the table), fields 16 px (a smaller one makes an iPhone zoom).
5. Never a negative distance. When a word does not fit, use a shorter word or fewer columns (合計 for これまでの合計, 人数は不明 for 人数はわかりません, four columns in その他).
6. The distance is set once on `body` and inherited as a length: small text gets relatively more of it, large text less. Buttons and fields take it too.
7. Figure and unit never break apart; the unit is smaller and stands on the same line.
8. Titles are balanced (`text-wrap: balance`), sentences keep no lonely last sign (`pretty`), lines break between words (`word-break: auto-phrase`), small kana never begin a line (`line-break: strict`). No automatic gap between figures and kanji (`text-autospace: no-autospace`): 25分 is one word.
9. Text painted on a canvas (signs in the town and the rooms, the picture of the week) uses `"FF Maru"` with 500, 700 or 800, or letters of its own (`wordTex`, see "Letters a student can choose"). Ask for the letters with a hidden line in the page (see `js/week.js`), not with `document.fonts.load(text)`: that takes every file whose range touches the text (it cost 210 kB in the town).

## Letters a student can choose
文字のきせかえ (sheet `#letters`, `js/letters.js`) has two tabs, 文字 and 時計の数字. Everything is free and can be changed at any time. Who chooses nothing sees FF Maru, and the letters of places and moments as designed below.

**Looks.** まるもじ (FF Maru) and thirteen others:

| On the screen (key) | Sentences | Titles, buttons | For |
|---|---|---|---|
| よみやすい (`ud`) | BIZ UDPGothic | the same, bold | people who mix up signs that look alike; it also holds on signs and in the story |
| すっきり (`seed`) | LINE Seed JP | the same, extra bold | plain and clear |
| みらい (`mirai`) | Zen Kaku Gothic New | WDXL Lubrifont JP N, a fifth wider | angular, slim |
| ゆめみるまる (`yume`) | Kiwi Maru | the same, stronger | dreamy, soft |
| まるまる文字 (`maruji`) | Kiwi Maru | Hachi Maru Pop | round handwriting of the eighties |
| もこもこ (`moko`) | kana of Hachi Maru Pop, the rest Kiwi Maru | kana of Tsukimi Rounded, the rest Mochiy Pop One | the cute one: plump titles, round kana, calm kanji. Costs two files of kana (49 kB). The kana of Cherry Bomb One were tried first: at 13 px they filled up, everything else belongs to ゆめみるまる and ぽっぷ |
| ほそペン (`hoso`) | Yomogi, kana closer together | the same, stronger | thin upright handwriting as on Korean memo sheets |
| さらさらペン (`pen`) | Zen Kurenaido | the same, stronger | the notebook of a friend |
| 教科書 (`note`) | Klee One | the same, stronger | school book, pencil |
| わくわく (`waku`) | RocknRoll One | the same, stronger | games, stickers |
| ぽっぷ (`pop`) | FF Maru | Mochiy Pop One | loud titles, calm text |
| 文庫本 (`book`) | Shippori Mincho | the same, extra bold | a novel |
| ゲーム (`dot`) | Galmuri11 | the same, half a pixel wider | pixels; comes by itself with the レトロ picture and then holds everywhere |

Rule for a look: sentences must be readable for an hour. Letters with much character stand only in the titles (まるまる文字, ぽっぷ, みらい); as text they split the students who judged them.

**What is made equal in every file** (`tools/letters.py`), so that no screen breaks: kanji and kana as large as in FF Maru, a full-width sign exactly 1 em wide, the middle of the line 880/120, all figures equally wide and at most .7 em, colon and space at most .34 em, the colon in the middle of the figures, thin pens a little stronger. A sign a look does not have comes from FF Maru, in sentences and in titles alike (a sign that only one of the two had stood too strong in a sentence).

**Clock faces.** 20 of them and まるもじ, `0-9 :` only, 1 to 4 kB each, plus hearts, stars, flowers or one round dot in the place of the colon and five colours: pale ones on the dark plate (`--fv-sakura` …), the dark text colours of the app on a card. The figures of `#clock`, `#fvClock` and `#sleepClock` come from `--fig`; the small timer window gets them from `Letters.css()`.

**Places and moments.** Never set a font for them; mark the words:

| Mark | Letters | Where |
|---|---|---|
| kind `Place` in `wordTex` | twelve sign letters: 中央図書館 Kaisei Decol, 放課後の教室 Klee One, カフェ・よあけ Zen Antique Soft, カフェ・ブルーム Mochiy Pop One, 夜行列車 Kaisei Tokumin, 和の自習室 Kaisei HarunoUmi, 大灯台 RocknRoll One, 天文台 MRT Marukoias, 温室 Kiwi Maru, 屋上テラス Yusei Magic, 深夜の自習室 Shippori Mincho, マイホーム Tsukimi Rounded | only on signs inside the 3D picture. On cards, lists and tags a name of a place has the letters of the app, as a title "FF Daimei" (31 December) |
| `data-voice="story"` | Zen Old Mincho | the story book |
| kind `Voice`, `note` | Zen Kurenaido | papers on a pin board |
| `data-voice="board"` | Chalk JP | blackboard, menu of a café |

These files hold only the signs they need. After new words in the story, the quests, a place name or on a board: `python3 tools/letters.py small`, then `check` (words that stand nowhere else: `tools/fonts/joy.txt`, `note.txt`, `board.txt`). On a canvas use `wordTex` (inside the 3D part) or `Letters.paint`: it draws at once with FF Maru and again when the letters have come.

**Names.** 151 kanji of family and first names (颯 凜 瑛 邉 髙 …, `NAMES` in `tools/letters.py`) are in the looks too, in two small files that are fetched only when such a name is on the screen. What a source does not have still comes from FF Maru: 𠮷 in nine looks, 﨑 in すっきり and わくわく, 髙 in ゲーム.

**Taken out** on 24 December because another set looked nearly the same: まんまる, ぷくぷく, まる月, まるペン, えんぴつ, 文学館, 白ばら, 道しるべ. `Letters.gone` in `index.html` shows the nearest one to those who had chosen them.

**Loading.** The first view asks for nothing new. `Letters` in the first script puts a chosen look on before anything is drawn (`assets/fonts/look/<key>.css`, `--font`); `assets/fonts/letters.css` with places, moments and clocks comes after the first picture, and a file only when its words are on the screen. Chosen files are handed to `worker.js`, so they are there without a connection; letters that cannot come are refused and the old ones stay.

**Kept** in the prefs, so also in the backup and on a new phone: `let` look, `fig` clock, `figd` the two dots, `figc` colour. Nothing there, or a key nobody knows, is the standard. The picture of the week has its own four (まるい, ペン, 本, ぽっぷ).

**Chosen by** two sample students (language models in the role of students, not real ones) on pictures of the real screens; where they disagreed, readability and variety decided. Makers and licences: `assets/fonts/README.md`. Test: `node tools/letterstest.mjs`.

## The size chosen in the browser
Text follows the setting of the browser (rem) up to 20 px instead of 16; `html{font-size:min(100%,20px)}`. More would push the sheets over the 3D picture off a phone. Page zoom has no limit. The clock follows the width of the screen, spaces and tap areas stay in px.

## Files and weight
`a` = kana, figures, kanji of the first screens; `b` = the other words of the app; `c`, `d` = rarer signs, one file only when a sign of it is on the screen. Three `a` files are asked for at once (173 kB), and the first screens and the town need no other; limit for the first view 220 kB. `b` comes with the first sheet that is opened (77–83 kB per weight).

    pip install fonttools brotli
    python3 tools/fonts.py          # sources from npm, compared with a checksum; about a minute
    python3 tools/fonts.py check    # which kanji of the app are in neither a nor b
    node tools/fmt.mjs && node tools/pages.mjs

New words on the first screens: add their kanji to `tools/fonts/first.txt`, others to `app.txt`.

Until the letters arrive a font of the device stands in the same box (`"FF Maru Near"`: ascent 88 %, descent 12 %), so nothing jumps up or down. Japanese signs are one em wide in both; figures may move a little.

## Older browsers
| What | From | Before that |
|---|---|---|
| `text-wrap: balance` / `pretty` | Chrome 114 / 117, iOS 17.5 / 26 | lines break as usual |
| `word-break: auto-phrase` | Chrome 119; not iOS, not Firefox | lines may break inside a word |
| `text-autospace` | Chrome 140, iOS 18.4 | no gap, as we want |
| `ascent-override` | Chrome 87, iOS 27.3 | the fallback stands a little lower for a moment; our own files are right everywhere |
| `min()` in a size | Chrome 79, iOS 11.1 | the size of the browser without our upper limit |

## Sources
Read (packages opened, files measured):
- M PLUS Rounded 1c, Nunito, Zen Maru Gothic and their licences: npm `@expo-google-fonts/*`. Widths, strokes and signs were measured in the files.
- Digital Agency of Japan, `@digital-go-jp/tailwind-theme-plugin` 2.0.0 and `design-tokens` 2.1.0: text 16 px, line 1.7, distance .02 em, smallest 14 px. Made for another family; for ours it was judged by eye.
- `@serendie/design-token`, `@freee_jp/vibes`, `@openameba/spindle-ui`, `@charcoal-ui/theme`: sizes and lines of other Japanese products.
- Apple, Human Interface Guidelines, Typography: 17 pt default, 11 pt minimum. Safari release notes 17 to 27.3.
- WCAG 2.2, read in a third-party package with the W3C data: lines of at most 40 signs (1.4.8), letters .12 em apart must fit (1.4.12).
- Browser versions: `@mdn/browser-compat-data` 8.1.14.

Only seen as an extract in a search result, so a hint and not a proof: which letters games and other apps use, studies on "cute" and "childish" letters, on reading light text on dark, on the length of a line.

Decided by eye on pictures from Linux, not proven and not yet seen on a real phone: weights, the evening step, .02 em, the choice of the figures.
