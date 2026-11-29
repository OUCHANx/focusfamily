# ともしび（ウェブ版）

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
