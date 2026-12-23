/* Writes supabase/all.sql: every supabase/schema*.sql in the order they are run, as one file for a new, empty database
   (a database that is already in use only gets the files it is missing). Run it after every change of a schema file.
   Usage: node tools/allsql.mjs          writes the file
          node tools/allsql.mjs --check  says whether the file is up to date (exit 1 when not) */
import fs from 'fs';import {SQL_DIR,schemaFiles,sqlOf} from './sql-env.mjs';
const files=schemaFiles(),out=SQL_DIR+'all.sql',last='できました。これで終わりです（all.sql）。運営の合言葉はまだありません。schema11.sql のはじめに書いてあるやり方で決めてください';
export const allSql=()=>`-- Focusfamily: 新しい、空のデータベースを1回で用意するファイル（${files[0]} から ${files.at(-1)} までを順番につなげたもの）
-- このファイルは node tools/allsql.mjs が作る。手で直さない（直すのは、もとの schema ファイル）。
-- 使い方: 新しいプロジェクトの SQL Editor で、このファイルを丸ごと1回実行する。もう使っているデータベースでは何もしないで止まる（足りない schema ファイルだけを実行する）。

do $$ begin
  if to_regclass('public.maps') is not null or to_regclass('public.seat_claims') is not null then
    raise exception 'このデータベースはもう使っています。all.sql は空のデータベース用です。足りない schema ファイルだけを実行してください（何も変わっていません）';
  end if;
end $$;

${files.map(f=>`\n-- ==================== ${f} ====================\n${sqlOf(f).trimEnd()}\n`).join('')}
select '${last}' as "結果";
`;
if(process.argv[1]?.endsWith('allsql.mjs')){const now=fs.existsSync(out)?fs.readFileSync(out,'utf8'):'',next=allSql();
  if(process.argv.includes('--check')){const good=now===next;console.log(good?`supabase/all.sql is up to date (${files.length} files)`:'supabase/all.sql is old: run node tools/allsql.mjs');process.exit(good?0:1)}
  fs.writeFileSync(out,next);console.log(`supabase/all.sql: ${files.length} files, ${Math.round(next.length/1000)} kB`)}
