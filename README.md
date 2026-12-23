# Focusfamily（ウェブ版）

- `index.html` … アプリ本体（3D大図書館、タイマー、記録、受験、設定）
- `config.js` … Supabase の Project URL と anon public key（空なら同じブラウザのタブ同士だけで同期するプレビュー動作）
- `supabase/schema.sql` … データベースの設定。Supabase の SQL Editor で1回実行する

## Supabase の準備
1. Authentication → Sign In / Providers → 「Allow anonymous sign-ins」をオン
2. SQL Editor に `supabase/schema.sql` を貼って Run
3. `config.js` に Project URL と anon public key を入れる（service_role key は入れない）

## 仕組み
- 席はサーバーの関数 `claim_seat` だけが書き込める。同じ席に2人は入れず、ひとり札の両隣も拒否する
- 30秒ごとに `heartbeat` で状態を送る。90秒更新がない席は空席に戻る
- 部屋が9割埋まると `join_room` が同じマップの部屋を自動で増やす（grand-2, grand-3 …）
- 記録は端末に先に保存し、つながっているときにサーバーへ送る（通信がなくても消えない）

## 外のサーバーを使わない
- プログラムも文字の形（フォント）も、このサイトの中のファイルだけを読む。外とのやりとりは `config.js` に書いた Supabase だけ
- `vendor/` … three.js 0.170.0 と supabase-js 2.119.0（どちらも MIT、ライセンスは各フォルダの中）。`node tools/vendor.mjs` で作り直し、`node tools/vendor.mjs check` で中身を確かめる
- `assets/fonts/` … Zen Maru Gothic（SIL Open Font License 1.1）を小さく分けたもの。`python3 tools/fonts.py` で作り直す
- 各ページの `Content-Security-Policy` の行が、ほかの住所からの読みこみや送信を止める。**`config.js` の住所や、ページの中のプログラムを直したら `cd tools && node fmt.mjs` を実行する**（しないとアプリが動かない）
- 確かめる：`node tools/nettest.mjs`（外への通信、つながらないとき、立体表示ができない端末、オフライン）

## 新しいバージョンを出すとき
- main に入れる前に1回 `node tools/release.mjs` を実行する。`index.html` の `APP_VER` と `version.json` の番号が新しくなり、開いたままのアプリに「新しいバージョンがあります」と出る（集中中は出ない。自動では開き直さない）
- プログラム・絵・3Dファイルの住所には中身の印（`?v=…`）がつく。`cd tools && node fmt.mjs` が書きかえるので、**ファイルを1つでも直したら実行する**。変わっていないファイルは二度と読みこまれない
- `worker.js` … 電波が弱いとき（3秒まつ）やつながらないときに、前にしまったページとファイルで開く。`sw.js` は最初の版のもので、前からの利用者のために残してある。**`sw.js` は1文字も変えない**（理由は `worker.js` のはじめ）
- うまく動かなかったときの記録は、利用計測の `err`（文・行・バージョンだけ、1日5件まで）
- 確かめる：`node tools/release.mjs --check`、`node tools/vertest.mjs`

## 第3段階：受験生テスト
- `supabase/schema2.sql` … 匿名の利用計測・感想・運営ダッシュボード用。書き換えずに実行。運営の合言葉は `schema11.sql` のあとで決める（決め方は `schema11.sql` のはじめに書いてある）
- `supabase/schema3.sql` … 2つ目の部屋「放課後の教室」（30席）の席の並び。そのまま実行
- `supabase/schema4.sql` … 街の建物を11個に（カフェ・ブルーム・夜行列車・カフェ・灯台・天文台・温室・和室・屋上・深夜の自習室の9部屋）。schema3 のあとにそのまま実行
- `supabase/schema5.sql` … 友だち機能（@ID・検索・申請・ブロック・招待・国旗）。schema4 のあとにそのまま実行
- `supabase/schema6.sql` … プロフィールの「聴いている曲」と「灯りを贈る」。schema5 のあとにそのまま実行
- `supabase/schema7.sql` … 部屋番号を選んで入る（複数サーバー）。schema6 のあとにそのまま実行
- `supabase/schema8.sql`〜`schema10.sql` … 部屋のチャット・友だちランキング・勉強の約束・グループ。番号の順に実行
- `supabase/schema11.sql` … 安全の強化。部屋のチャットは、スタンプは部屋のみんなに、文字は友だちと招待コードで入る同じグループの人のうち、画面に名前が出ている人だけに届く（2026-12-23に決定）。先にアプリを新しくして、サイトが新しくなったら実行
- テスターには `https://ouchanx.github.io/focusfamily/?t=T01` のようにテスター番号つきURLを渡す
- 運営ダッシュボード：`https://ouchanx.github.io/focusfamily/admin.html`（合言葉で開く）
- 計測は設定画面でオフにできる。名前・メール・位置情報は集めない
