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
- 部屋にいるあいだは `tick` 1つで、席を保つ・自分の様子を送る・変わった人とチャットと贈り物を受け取る（`schema12.sql`）。集中を始めるときに終わる予定を送るので、画面を消しても予定の終わり＋2分まで席が残る。予定がないときは90秒で空席に戻る
- `schema12.sql` の前からあるアプリは、30秒ごとに `heartbeat` で状態を送る（90秒で空席に戻る）
- 部屋が9割埋まると `join_room` が同じマップの部屋を自動で増やす（grand-2, grand-3 …）
- 記録は端末に先に保存し、つながっているときにサーバーへ送る（通信がなくても消えない）

## 第3段階：受験生テスト
- `supabase/schema2.sql` … 匿名の利用計測・感想・運営ダッシュボード用。書き換えずに実行。運営の合言葉は `schema11.sql` のあとで決める（決め方は `schema11.sql` のはじめに書いてある）
- `supabase/schema3.sql` … 2つ目の部屋「放課後の教室」（30席）の席の並び。そのまま実行
- `supabase/schema4.sql` … 街の建物を11個に（カフェ・ブルーム・夜行列車・カフェ・灯台・天文台・温室・和室・屋上・深夜の自習室の9部屋）。schema3 のあとにそのまま実行
- `supabase/schema5.sql` … 友だち機能（@ID・検索・申請・ブロック・招待・国旗）。schema4 のあとにそのまま実行
- `supabase/schema6.sql` … プロフィールの「聴いている曲」と「灯りを贈る」。schema5 のあとにそのまま実行
- `supabase/schema7.sql` … 部屋番号を選んで入る（複数サーバー）。schema6 のあとにそのまま実行
- `supabase/schema8.sql`〜`schema10.sql` … 部屋のチャット・友だちランキング・勉強の約束・グループ。番号の順に実行
- `supabase/schema11.sql` … 安全の強化。部屋のチャットは、スタンプは部屋のみんなに、文字は友だちと招待コードで入る同じグループの人のうち、画面に名前が出ている人だけに届く（2026-12-23に決定）。先にアプリを新しくして、サイトが新しくなったら実行
- `supabase/schema12.sql` … 画面を消しても席が残る・通信をまとめる・人数だけを返す関数。schema11 のあとにそのまま実行（新しいアプリの公開の前でも後でもよい）
- `supabase/schema12b.sql` … 席の表を直接読む入口を閉じる。新しいアプリが公開されて1日以上たってから実行
- Supabase の Authentication → Rate Limits で、匿名の新しい利用者の上限（1時間・1つのネットワークあたり。はじめは30）を300にする（学校の1つの Wi-Fi からクラス全員が始められるように）
- テスターには `https://ouchanx.github.io/focusfamily/?t=T01` のようにテスター番号つきURLを渡す
- 運営ダッシュボード：`https://ouchanx.github.io/focusfamily/admin.html`（合言葉で開く）
- 計測は設定画面でオフにできる。名前・メール・位置情報は集めない
