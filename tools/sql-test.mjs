/* Runs every supabase/schema*.sql twice (they must be re-runnable) on a local Postgres (PGlite) with a stand-in
   auth.uid(), then checks the friends, gifts and room-number functions. Usage: cd tools && node sql-test.mjs
   Add a check here whenever a schema file adds a function. schema2.sql needs Supabase extensions and is skipped. */
import {PGlite} from '@electric-sql/pglite';import fs from 'fs';
const D=new URL('../supabase/',import.meta.url).pathname,db=new PGlite();let fail=0;
const ok=(name,got,want)=>{const p=JSON.stringify(got)===JSON.stringify(want);if(!p)fail++;console.log(`${p?'ok  ':'FAIL'} ${name}${p?'':` → got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`)};
await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true),'')::uuid $$; create publication supabase_realtime;`);
await db.exec(`create schema extensions; create function extensions.crypt(a text,b text) returns text language sql immutable as $$ select 'h:'||a $$;
create table public.admin_config(id int primary key,pass_hash text not null); alter table public.admin_config enable row level security; insert into public.admin_config values (1,'h:secret');`);
const files=fs.readdirSync(D).filter(f=>/^schema\d*\.sql$/.test(f)&&f!=='schema2.sql').sort();
for(const f of[...files,...files]){try{await db.exec(fs.readFileSync(D+f,'utf8'))}catch(e){fail++;console.log('FAIL running',f,e.message)}}
console.log('ran',files.join(', '),'(twice)');
const [A,B,C]=['a','b','c'].map(x=>'00000000-0000-0000-0000-00000000000'+x);await db.query('insert into auth.users values ($1),($2),($3)',[A,B,C]);
const as=async(u,sql,p)=>{await db.exec(`select set_config('test.uid','${u}',false)`);return(await db.query(sql,p)).rows};
const one=async(u,sql,p)=>{const r=(await as(u,sql,p))[0];return r?Object.values(r)[0]:null};
/* @ID and friends */
await one(A,`select my_profile('あお','#112233','JP')`);await one(B,`select my_profile('びー','#445566','KR')`);await one(C,`select my_profile('しー','#778899','')`);
ok('set_handle ok',await one(A,`select set_handle('@Aoi')`),'ok');
ok('set_handle taken',await one(B,`select set_handle('aoi')`),'taken');
ok('set_handle invalid',await one(B,`select set_handle('x!')`),'invalid');
await one(B,`select set_handle('bee_1')`);
ok('find_user case-insensitive',(await one(B,`select find_user('@AOI')`))?.handle,'aoi');
ok('request sent',await one(B,`select request_friend('aoi')`),'sent');
ok('request again',await one(B,`select request_friend('aoi')`),'already');
ok('A sees received',(await as(A,`select handle,state from list_friends()`)),[{handle:'bee_1',state:'received'}]);
ok('accept',await one(A,`select respond_friend('bee_1',true)`),'ok');
await as(B,`select join_room('grand')`);ok('claim seat',await one(B,`select claim_seat('grand-1',3,false,'びー','#445566')`),'ok');
ok('seat keeps country',await one(B,`select country from seat_claims where user_id=$1`,[B]),'KR');
ok('A sees B in grand',(await as(A,`select map_id from list_friends()`))[0]?.map_id,'grand');
ok('handle_of seated',await one(A,`select handle_of($1)`,[B]),'bee_1');
const ch=await one(C,`select (my_profile(null,null,null))->>'handle'`);
await one(C,`select request_friend('aoi')`);ok('block',await one(A,`select block_user($1)`,[ch]),'ok');
ok('blocked cannot find',await one(C,`select find_user('aoi')`),null);
ok('blocked cannot request',await one(C,`select request_friend('aoi')`),'not_found');
ok('invite once',await one(C,`select claim_invite('bee_1')`),'ok');ok('invite twice',await one(C,`select claim_invite('aoi')`),'already');
ok('invited count',await one(B,`select (my_profile(null,null,null))->>'invited'`),'1');
/* music and gifts */
await as(B,`select set_music('piano')`);ok('music',await one(B,`select music from seat_claims where user_id=$1`,[B]),'piano');
await as(B,`select set_music('evil')`);ok('bad music ignored',await one(B,`select music from seat_claims where user_id=$1`,[B]),'');
ok('gift',await one(A,`select send_gift($1)`,[B]),'ok');ok('gift daily limit',await one(A,`select send_gift($1)`,[B]),'limit');ok('gift self',await one(A,`select send_gift($1)`,[A]),'no');
ok('take gifts once',(await as(B,`select handle from take_gifts()`)).map(r=>r.handle),['aoi']);ok('take gifts empty',(await as(B,`select * from take_gifts()`)).length,0);
/* room numbers */
ok('room n1',await one(A,`select join_room_n('obs',1)`),'obs-1');ok('room n2',await one(A,`select join_room_n('obs',2)`),'obs-2');ok('room too far',await one(A,`select join_room_n('obs',9)`),'too_far');
/* schema8: room chat, reports, friends ranking, study plans */
const D4='00000000-0000-0000-0000-00000000000d',E5='00000000-0000-0000-0000-00000000000e',F6='00000000-0000-0000-0000-00000000000f';
await db.query('insert into auth.users values ($1),($2),($3)',[D4,E5,F6]);
ok('chat before age check',await one(B,`select send_room_message('grand-1','text','やあ')`),'age');
ok('read before age check',(await as(A,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,0);
for(const u of[A,B,C,D4,E5])await one(u,`select set_chat_age('2008-04')`);
const Y=new Date().getFullYear();ok('age under 13',await one(F6,`select set_chat_age('${Y-10}-01')`),'under');
ok('age cannot be changed',await one(F6,`select set_chat_age('2000-01')`),'under');ok('age invalid',await one(F6,`select set_chat_age('abc')`),'invalid');
const ng=async x=>(await db.query('select _chat_ng($1) v',[x])).rows[0].v;
for(const x of['オンラインで勉強中','サブスクの話','いいところすき','数学ばかり','ラインマーカー買った','ノート12ページ','2026年12月','ディスコグラフィー'])ok('allowed: '+x,await ng(x),false);
for(const x of['LINE交換しよ','ラ イ ン 教えて','０９０-１２３４-５６７８','09012345678','https://x.y','abc.com見て','@taro_123','会おうよ','死 ね','インスタやってる？'])ok('blocked: '+x,await ng(x),true);
ok('chat not seated',await one(A,`select send_room_message('grand-1','text','こんにちは')`),'not_seated');
ok('chat ok',await one(B,`select send_room_message('grand-1','text','がんばろう')`),'ok');
ok('chat too fast',await one(B,`select send_room_message('grand-1','text','もう一回')`),'too_fast');
await db.exec(`reset role; update room_messages set created_at=now()-interval '10 seconds'`);
ok('chat ng url',await one(B,`select send_room_message('grand-1','text','見て https://x.example')`),'ng');
ok('chat ng phone',await one(B,`select send_room_message('grand-1','text','090-1234-5678')`),'ng');
ok('chat ok ばかり',await one(B,`select send_room_message('grand-1','text','数学ばかりやってる')`),'ok');
await db.exec(`reset role; update room_messages set created_at=now()-interval '10 seconds'`);
ok('stamp ok',await one(B,`select send_room_message('grand-1','stamp','s3')`),'ok');
await db.exec(`reset role; update room_messages set created_at=now()-interval '10 seconds'`);
ok('stamp invalid',await one(B,`select send_room_message('grand-1','stamp','hello')`),'invalid');
ok('A reads chat',(await as(A,`select body from room_messages_since('grand-1',0) order by id`)).map(r=>r.body),['がんばろう','数学ばかりやってる','s3']);
ok('blocked C cannot read B? (C not blocked by B)',(await as(C,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,3);
const mid=await one(A,`select min(id) from room_messages_since('grand-1',0)`);
ok('report',await one(A,`select report_message($1,'わるぐち')`,[mid]),'ok');ok('report twice',await one(A,`select report_message($1,'')`,[mid]),'already');
ok('report own',await one(B,`select report_message($1,'')`,[mid]),'no');
await one('00000000-0000-0000-0000-00000000000d',`select report_message($1,'')`,[mid]);await one('00000000-0000-0000-0000-00000000000e',`select report_message($1,'')`,[mid]);
ok('hidden after 3 reports',(await as(A,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,2);
await db.exec(`reset role; insert into sessions(id,user_id,started_at,ended_at,minutes) values ('s1','${B}',now(),now(),40),('s2','${A}',now(),now(),25)`);
ok('friends month',(await as(A,`select handle,minutes,me from friends_month()`)),[{handle:'bee_1',minutes:40,me:false},{handle:'aoi',minutes:25,me:true}]);
ok('plan create',await one(A,`select create_plan('数学 2時間','grand',now()+interval '1 hour',60)`),'ok');
ok('plan bad',await one(A,`select create_plan('','grand',now()+interval '1 hour',60)`),'invalid');
const pid=await one(B,`select id from list_plans()`);ok('friend sees plan',pid!=null,true);
ok('friend joins',await one(B,`select join_plan($1,true)`,[pid]),'ok');ok('members 2',await one(A,`select members from list_plans()`),2);
ok('stranger cannot see',(await as(C,`select count(*)::int n from list_plans()`))[0].n,0);ok('stranger cannot join',await one(C,`select join_plan($1,true)`,[pid]),'no');
/* schema9: moderation */
ok('under 13 cannot report',await one(F6,`select report_message($1,'')`,[mid]),'no');
ok('admin wrong pass',(await one(A,`select admin_reports('x')`)).error,'bad_pass');
const rep=(await one(A,`select admin_reports('secret')`)).reports;ok('admin sees report',[rep.length,rep[0].n,rep[0].hidden,rep[0].handle],[1,3,true,'bee_1']);
ok('keep',await one(A,`select admin_moderate('secret',$1,'keep')`,[mid]),'ok');ok('kept is back',(await as(A,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,3);
ok('moderate wrong pass',await one(A,`select admin_moderate('x',$1,'ban')`,[mid]),'bad_pass');
ok('ban',await one(A,`select admin_moderate('secret',$1,'ban')`,[mid]),'ok');ok('banned cannot send',await one(B,`select send_room_message('grand-1','text','まだ？')`),'banned');
ok('unban',await one(A,`select admin_moderate('secret',$1,'unban')`,[mid]),'ok');
/* tables closed, anonymous visitors locked out */
await db.exec(`reset role; grant usage on schema public to authenticated; grant select on all tables in schema public to authenticated; set role authenticated`);
ok('profiles closed (RLS)',(await db.query('select count(*)::int n from profiles')).rows[0].n,0);
await db.exec(`reset role; set role anon`);let anon='open';try{await db.query(`select find_user('aoi')`)}catch(e){anon='locked'}ok('anon locked out',anon,'locked');
let anon2='open';try{await db.query(`select room_messages_since('grand-1',0)`)}catch(e){anon2='locked'}ok('anon chat locked out',anon2,'locked');
let a3='open';try{await db.query('select * from chat_members')}catch(e){a3='locked'}ok('anon cannot read chat_members',a3,'locked');
console.log(fail?`\n${fail} check(s) failed`:'\nall checks passed');process.exit(fail?1:0);
