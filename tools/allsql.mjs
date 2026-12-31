/* Writes two files from supabase/schema*.sql. Run it after every change of a schema file.
   supabase/all.sql     every file in the order they are run, for a new, empty database
   supabase/update.sql  the files that the database in use is still missing (everything after LIVE), so that the owner pastes once
   Usage: node tools/allsql.mjs          writes both
          node tools/allsql.mjs --check  says whether they are up to date (exit 1 when not)
   LIVE = the last file the owner has run. When the owner has run update.sql, put the last file's number here (16 since 2026-12-26); the checks at the top of update.sql follow by themselves. */
import fs from 'fs';import {SQL_DIR,schemaFiles,sqlOf} from './sql-env.mjs';
export const LIVE='16';
const files=schemaFiles(),had=schemaFiles(LIVE),missing=files.filter(f=>!had.includes(f)),joined=l=>l.map(f=>`\n-- ==================== ${f} ====================\n${sqlOf(f).trimEnd()}\n`).join('');
const last='できました。これで終わりです（all.sql）。運営の合言葉はまだありません。schema11.sql のはじめに書いてあるやり方で決めてください';
export const allSql=()=>`-- Focusfamily: 新しい、空のデータベースを1回で用意するファイル（${files[0]} から ${files.at(-1)} までを順番につなげたもの）
-- このファイルは node tools/allsql.mjs が作る。手で直さない（直すのは、もとの schema ファイル）。
-- 使い方: 新しいプロジェクトの SQL Editor で、このファイルを丸ごと1回実行する。もう使っているデータベースでは何もしないで止まる（足りない schema ファイルだけを実行する）。

do $$ begin
  if to_regclass('public.maps') is not null or to_regclass('public.seat_claims') is not null then
    raise exception 'このデータベースはもう使っています。all.sql は空のデータベース用です。足りない schema ファイルだけを実行してください（何も変わっていません）';
  end if;
end $$;

${joined(files)}
select '${last}' as "結果";
`;
/* the number of the last file, and whether a file has been run: every file since schema14.sql writes its number into schema_version */
const end=missing.at(-1)?.match(/\d+/)[0],ran=n=>`exists (select 1 from public.schema_version where file = '${n}')`;
/* An old copy of this file says so too: on 26 December 2026 somebody pasted the text of the day before and believed that everything was done. So it names the last file it knows */
export const upToDate=n=>`もう新しくなっています（この文が知っているのは schema${n}.sql まで）。もっと大きい番号が必要だと言われているときは、この文が古い写しです。GitHub のページを開きなおして、コピーからやりなおしてください（何も変わっていません）`;
export const updateSql=()=>missing.length?`-- Focusfamily: いま動いているデータベースを、1回で新しくするファイル（${missing.join('、')}${missing.length>1?' を順番につなげたもの':''}）
-- このファイルは node tools/allsql.mjs が作る。手で直さない（直すのは、もとの schema ファイル）。
-- 使い方: 新しいアプリがサイトに出たあとで、SQL Editor にこのファイルを丸ごと貼って、1回実行する。書き換えるところはない。いちばん下に「できました。schema${end}.sql まで新しくなりました」と出たら終わり。
-- とちゅうで止まったときは、何も変わっていない。

do $$ begin
  if to_regclass('public.schema_version') is null then
    raise exception '先に schema${LIVE}.sql を実行してください（何も変わっていません）';
  end if;
  if ${ran(end)} then
    raise exception '${upToDate(end)}';
  end if;
  if not ${ran(LIVE)} then
    raise exception '先に schema${LIVE}.sql を実行してください（何も変わっていません）';
  end if;
end $$;
${joined(missing)}
select 'できました。schema${end}.sql まで新しくなりました。これで終わりです（update.sql）' as "結果";
`:`-- Focusfamily: いま動いているデータベースを新しくするファイル。いまは足りないものがないので、実行しても何も変わらない。
-- このファイルは node tools/allsql.mjs が作る。手で直さない（直すのは、もとの schema ファイル）。

select 'いまは、することがありません。データベースは新しいままです（schema${LIVE}.sql まで）' as "結果";
`;
if(process.argv[1]?.endsWith('allsql.mjs')){let old=0;
  for(const[name,make,n]of[['all.sql',allSql,files.length],['update.sql',updateSql,missing.length]]){const next=make(),out=SQL_DIR+name;
    if(!process.argv.includes('--check')){fs.writeFileSync(out,next);console.log(`supabase/${name}: ${n} files, ${Math.round(Buffer.byteLength(next)/1000)} kB`);continue}
    const good=fs.existsSync(out)&&fs.readFileSync(out,'utf8')===next;if(!good)old=1;console.log(good?`supabase/${name} is up to date (${n} files)`:`supabase/${name} is old: run node tools/allsql.mjs`)}
  process.exit(old)}
