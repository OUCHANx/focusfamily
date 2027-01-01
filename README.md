# Focusfamily

中学生・高校生が、3Dの町を歩いて部屋に入り、席に座って、みんなと静かに勉強するウェブアプリです。
集中タイマー、科目ごとの記録、共通テストや定期テストの本番タイマー、友だちとグループがあります。登録、カメラ、マイクはいりません。
いまはテスト中で、全部無料です。

- アプリ：https://ouchanx.github.io/focusfamily/
- どんなアプリか：[Focusfamilyとは](https://ouchanx.github.io/focusfamily/about/)・[保護者の方へ](https://ouchanx.github.io/focusfamily/parents/)・[先生の方へ](https://ouchanx.github.io/focusfamily/teachers/)

## どこに何があるか
| 場所 | 中身 |
|---|---|
| `index.html` | アプリのページ |
| `js/app/` | アプリのプログラム（テーマごとに1つのファイル）と見た目（`js/app/app.css`）。どこに何があるかは `docs/architecture.md` |
| `admin.html` | 運営の画面。合言葉がないと何も見えない |
| `config.js` | データベース（Supabase）の住所と、公開してよいキー。空にすると、同じブラウザのタブどうしだけで動く |
| `js/` | キャラクター、QRコード、1週間のまとめの部品 |
| `assets/`、`places/` | 3Dの形、絵、アイコン |
| `about/` `parents/` `teachers/` `privacy/` `rules/` `help/` | アプリの外の説明ページ |
| `kyotsu-test/` `teiki-test/` `moshi/` | 検索から来る人のための、試験のタイマーのページ |
| `site.config.json` | サイトの住所、運営者の名前、連絡先。ページはここから作られる |
| `robots.txt`、`sitemap.xml` | 検索サイトに読ませる地図 |
| `vendor/` | ほかの人が作ったプログラム（three.js、supabase-js）。直さない |
| `worker.js`、`sw.js`、`manifest.webmanifest` | ホーム画面に置くため、通信がないときに開くため。`sw.js` は直さない |
| `version.json` | いまの版の番号。`tools/release.mjs` が書く |
| `supabase/` | データベースの設定 |
| `tools/` | 作る道具と確かめる道具。アプリは使わない |
| `docs/` | 見た目の決まり（`docs/design/`）、キャラクター（`docs/character/`）、古い報告（`docs/archive/`） |
| `CLAUDE.md`、`DESIGN.md` | 作るときの決まり |

`main` に入れると、1分ほどでサイトに出ます。

## 手元で動かす
```bash
python3 -m http.server 8000     # このフォルダで。http://localhost:8000/ を開く
```
`config.js` を `window.FOCUSFAMILY_CONFIG={};` にすると、本物のデータベースにつながりません。試すときは必ずこうします。

## 直したあと
```bash
cd tools && npm ci
node fmt.mjs          # index.html・admin.html・js/app/ の形をそろえる
node pages.mjs        # 説明ページ、robots.txt、sitemap.xml を作り直す
node ci.mjs fast      # すばやい検査（言葉、ファイル、データベース、重さなど。1分くらい）
node ci.mjs screens   # 画面とタイマーの検査（Chrome で、スマホとパソコンの画面。20分くらい）
```
`main` への変更（プルリクエスト）を出すと、GitHub が同じ検査を自動でします（`.github/workflows/check.yml`）。GitHub では5つに分けて同時にするので、15分くらいで終わります（スマホの画面は、iPhone の Safari と同じ部品でも見ます）。🔴 のときは Merge を押さずに、Claude に伝えてください。
**知らない人から来たプルリクエストは、🟢 でも Merge しないでください。** 検査のしかたそのものも、その人が書き変えられるからです。先に Claude に見てもらいます。

画面を確かめる手順は `.claude/skills/focusfamily-check/SKILL.md` にあります。説明ページを直すときは、`about/` などの中ではなく `tools/pages/` の文を直します。

## 外のサーバーを使わない
- プログラムも文字の形（フォント）も、このサイトの中のファイルだけを読む。外とのやりとりは `config.js` に書いた Supabase だけ
- `vendor/` … three.js 0.170.0 と supabase-js 2.119.0（どちらも MIT、ライセンスは各フォルダの中）。`node tools/vendor.mjs` で作り直し、`node tools/vendor.mjs check` で中身を確かめる
- `assets/fonts/` … M PLUS Rounded 1c・Nunito・Zen Maru Gothic（SIL Open Font License 1.1）から作った文字を小さく分けたもの（決まりは `docs/design/typography.md`）。`python3 tools/fonts.py` で作り直す
- 各ページの `Content-Security-Policy` の行が、ほかの住所からの読みこみや送信を止める。**`config.js` の住所や、ページの中のプログラムを直したら `cd tools && node fmt.mjs` を実行する**（しないとアプリが動かない）
- 確かめる：`node tools/nettest.mjs`（外への通信、つながらないとき、立体表示ができない端末、オフライン）

## 新しいバージョンを出すとき
- main に入れる前に1回 `node tools/release.mjs` を実行する。`index.html` の `APP_VER` と `version.json` の番号が新しくなり、開いたままのアプリに「新しいバージョンがあります」と出る（集中中は出ない。自動では開き直さない）
- プログラム・絵・3Dファイルの住所には中身の印（`?v=…`）がつく。`cd tools && node fmt.mjs` が書き変えるので、**ファイルを1つでも直したら実行する**。変わっていないファイルは二度と読みこまれない
- `worker.js` … 電波が弱いとき（3秒まつ）やつながらないときに、前にしまったページとファイルで開く。`sw.js` は最初の版のもので、前からの利用者のために残してある。**`sw.js` は1文字も変えない**（理由は `worker.js` のはじめ）
- うまく動かなかったときの記録は、利用計測の `err`（文・行・バージョンだけ、1日5件まで）
- 確かめる：`node tools/release.mjs --check`、`node tools/vertest.mjs`

## データベース（Supabase）
はじめて作るとき：
1. Authentication → Sign In / Providers → 「Allow anonymous sign-ins」をオンにする
2. SQL Editor に、`supabase/all.sql`（下の全部を1つにまとめたもの）を貼って1回 Run する。書き換えない。すでに動いているデータベースでは使わない（下の `supabase/update.sql` を使う）
3. `config.js` に Project URL と公開キー（publishable / anon）を入れる。**service_role のキーは絶対に入れない**
4. 運営の合言葉を決める。決め方は `supabase/schema11.sql` のはじめに書いてある
5. Authentication → Rate Limits で、匿名の新しい利用者の上限（1時間・1つのネットワークあたり。はじめは30）を300にする。学校の1つの Wi-Fi から、クラス全員が始められるようにするため

| 順番 | ファイル | 中身 |
|---|---|---|
| 1 | `supabase/schema.sql` | 席と勉強の記録 |
| 2 | `supabase/schema2.sql` | 使い方の数字、感想、運営の画面 |
| 3 | `supabase/schema3.sql` | 部屋「放課後の教室」 |
| 4 | `supabase/schema4.sql` | 部屋を11こに |
| 5 | `supabase/schema5.sql` | 友だち、ブロック、招待 |
| 6 | `supabase/schema6.sql` | 聴いている曲、あかりを贈る |
| 7 | `supabase/schema7.sql` | 部屋の番号を選ぶ |
| 8 | `supabase/schema8.sql` | 部屋のチャットと通報、友だちランキング、勉強の約束 |
| 9 | `supabase/schema9.sql` | チャットの安全（13歳から、言葉の確認、利用停止） |
| 10 | `supabase/schema10.sql` | グループ |
| 11 | `supabase/schema11.sql` | 知らない人どうしはスタンプだけ。文字は、画面に名前が出ている友だちと同じグループの人だけに届く |
| 12 | `supabase/schema12.sql` | 画面を消しても席が残る、通信をまとめる、町には人数だけを返す |
| 13 | `supabase/schema12b.sql` | 席の表を直接読む入口を閉じる。新しいアプリがサイトに出たあとで Run する（前のアプリを開いたままの人は、読み込み直すまで、部屋のほかの人が見えない） |
| 14 | `supabase/schema13.sql` | 人の通報、ブロックした人の一覧、友だち申請の決まり（13歳未満には招待リンクからだけ）、友だちに見せるもの、利用停止の段、グループ、@IDの決まり、古いデータの片付け、データを消す・書き出す、機種変更のコード |
| 15 | `supabase/schema14.sql` | 運営の画面（通報・名前のない数字・お知らせ・感想）、データベースの番号、招待の数え方、週のまとめ、応援、約束の返事、グループの目標 |
| 16 | `supabase/schema15.sql` | グループの1週間のまとめ（名前は、出してよいと決めた人だけ）、テスト週間にまとめて参加する、招待のおそろいの服 |
| 17 | `supabase/schema16.sql` | 友だちの家に遊びに行く（見せると決めた人の庭とキャラクターを、友だちだけが見られる） |

13 の `supabase/schema12b.sql` は、14 のあとに Run しても大丈夫です。14 より後を Run したあとで古いファイルをもう一度 Run したときは、最後に `supabase/schema11.sql`、`supabase/schema13.sql`、`supabase/schema14.sql`、`supabase/schema15.sql`、`supabase/schema16.sql` の順でもう一度 Run します。足りないファイルや順番の間違いは、運営の画面（`admin.html`）のいちばん上に出ます。

**いま動いているデータベースを新しくするとき**は、`supabase/update.sql` を貼って1回 Run します。そのデータベースにまだ足りないファイルだけが、順番に入っています（2026年12月26日に `supabase/schema16.sql` まで終わったので、いまは足りないものはありません）。先に `main` に入れてサイトが新しくなってから、Run します。

`supabase/schema*.sql` を変えたら `node tools/allsql.mjs` で `supabase/all.sql` と `supabase/update.sql` を作り直します。新しい設定は、いつも次の番号のファイルになります。

## しくみ
- 記録はまず使っている人の端末に保存し、つながっているときにサーバーへ送ります。メモは送りません
- 席はサーバーの関数だけが書き込めるので、同じ席に2人は座れません。ひとり札の両どなりも空けます
- 部屋にいるあいだの通信は `tick` 1つです。席を保ち、自分の様子を送り、変わった人・チャット・贈り物を受け取ります。集中を始めるときに終わる時間も送るので、画面を消しても、予定の終わりの2分あとまで席が残ります。予定がないときは、90秒とだえると席が空きます
- 部屋がいっぱいに近づくと、同じ部屋がもう1つできます
- どこから来たかを数えるには、住所のうしろに `?s=line`、`?s=x`、`?s=ig`、`?s=qr`、`?s=card` のどれかをつけて配ります。はじめての人の分だけを数えます
- テストの人には、住所のうしろに `?t=T01` のような番号をつけて渡すと、運営の画面で分けて見られます
- 住所のうしろに `?go=exam-ct`（共通テスト）、`?go=exam-high`（高校入試）、`?go=exam-teiki`（定期テスト）、`?go=exam-moshi`（模試）、`?go=exam-shikaku`（資格・検定）をつけると、その本番タイマーが開きます

## 使っているもの
- three.js（MIT）、supabase-js（MIT）、文字の形 M PLUS Rounded 1c・Nunito・Zen Maru Gothic（SIL Open Font License 1.1）。どれも `vendor/` と `assets/fonts/` の中にあり、ライセンスの文も入っている
- KayKit の3D部品（Kay Lousberg、CC0）
- キャラクターの一部（頭、2つの髪型、制服のブレザーなど）は、AIの助けをかりて作った形を、自分たちで直したものです。骨組み、顔、ほかの服と髪型は自分たちのプログラムで作っています
- ほかの絵と3Dは自分たちで作ったものです。作り方と使える条件は `CLAUDE.md` の「Third-party assets」に書いてあります

このプログラムと絵を、ほかの人が使ってよいという許可はまだ決めていません（ライセンスのファイルがありません）。
