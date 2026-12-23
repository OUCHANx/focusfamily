/* Runs every supabase/schema*.sql twice (they must be re-runnable) on a local Postgres (PGlite) with a stand-in
   auth.uid(), then checks the friends, gifts and room-number functions. Usage: cd tools && node sql-test.mjs
   Add a check here whenever a schema file adds a function. schema2.sql runs with stand-ins for crypt/gen_salt; the operator
   password is set before it runs, so the test also proves that running schema2.sql again does not overwrite it.
   The word-filter sentences live in tools/filter-fixture.json. */
import {PGlite} from '@electric-sql/pglite';import fs from 'fs';
const D=new URL('../supabase/',import.meta.url).pathname,db=new PGlite();let fail=0;
const ok=(name,got,want)=>{const p=JSON.stringify(got)===JSON.stringify(want);if(!p)fail++;console.log(`${p?'ok  ':'FAIL'} ${name}${p?'':` → got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`)};
await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true),'')::uuid $$; create publication supabase_realtime;`);
await db.exec(`create schema extensions; create function extensions.crypt(a text,b text) returns text language sql immutable as $$ select 'h:'||a $$;
create function extensions.gen_salt(a text) returns text language sql immutable as $$ select 'salt' $$;
create table public.admin_config(id int primary key,pass_hash text not null); alter table public.admin_config enable row level security; insert into public.admin_config values (1,'h:secret');`);
const files=fs.readdirSync(D).filter(f=>/^schema\d*\.sql$/.test(f)).sort((a,b)=>(+a.match(/\d+/)?.[0]||0)-(+b.match(/\d+/)?.[0]||0));
for(const f of[...files,...files]){try{await db.exec(fs.readFileSync(D+f,'utf8'))}catch(e){fail++;console.log('FAIL running',f,e.message)}}
console.log('ran',files.join(', '),'(twice)');
const [A,B,C]=['a','b','c'].map(x=>'00000000-0000-0000-0000-00000000000'+x);await db.query('insert into auth.users values ($1),($2),($3)',[A,B,C]);
const as=async(u,sql,p)=>{await db.exec(`select set_config('test.uid','${u}',false)`);return(await db.query(sql,p)).rows};
const one=async(u,sql,p)=>{const r=(await as(u,sql,p))[0];return r?Object.values(r)[0]:null};
const fresh=()=>db.exec(`reset role; update seat_claims set updated_at=now()`);   /* seats count as empty after 90 seconds: keep them alive on a slow machine */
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
/* schema11 (safety-08): only people seated in that room right now can read its chat */
await fresh();
ok('chat cannot be read without a seat',(await as(A,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,0);
ok('A sits down',await one(A,`select claim_seat('grand-1',5,false,'あお','#112233')`),'ok');
ok('A reads chat',(await as(A,`select body from room_messages_since('grand-1',0) order by id`)).map(r=>r.body),['がんばろう','数学ばかりやってる','s3']);
await db.exec(`reset role; update seat_claims set updated_at=now()-interval '2 minutes' where user_id='${A}'`);
ok('a seat older than 90 seconds cannot read',(await as(A,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,0);
await fresh();
ok('C sits in another room',await one(C,`select claim_seat('obs-1',1,false,'しー','#778899')`),'ok');
ok('a seat in another room cannot read',(await as(C,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,0);
await one(C,`select claim_seat('grand-1',7,false,'しー','#778899')`);
ok('blocked C cannot read B? (C not blocked by B)',(await as(C,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,3);
for(const[u,seat]of[[D4,20],[E5,22]])await one(u,`select claim_seat('grand-1',${seat},false,'x','#112233')`);
const mid=await one(A,`select min(id) from room_messages_since('grand-1',0)`);
ok('report',await one(A,`select report_message($1,'わるぐち')`,[mid]),'ok');ok('report twice',await one(A,`select report_message($1,'')`,[mid]),'already');
ok('report own',await one(B,`select report_message($1,'')`,[mid]),'no');
await one('00000000-0000-0000-0000-00000000000d',`select report_message($1,'')`,[mid]);await one('00000000-0000-0000-0000-00000000000e',`select report_message($1,'')`,[mid]);
ok('hidden after 3 reports',(await as(A,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,2);
await db.exec(`reset role; insert into sessions(id,user_id,started_at,ended_at,minutes) values ('s1','${B}',now()-interval '40 minutes',now(),40),('s2','${A}',now()-interval '25 minutes',now(),25)`);
ok('friends month',(await as(A,`select handle,minutes,me from friends_month()`)),[{handle:'bee_1',minutes:40,me:false},{handle:'aoi',minutes:25,me:true}]);
ok('plan create',await one(A,`select create_plan('数学 2時間','grand',now()+interval '1 hour',60)`),'ok');
ok('plan bad',await one(A,`select create_plan('','grand',now()+interval '1 hour',60)`),'invalid');
const pid=await one(B,`select id from list_plans()`);ok('friend sees plan',pid!=null,true);
ok('friend joins',await one(B,`select join_plan($1,true)`,[pid]),'ok');ok('members 2',await one(A,`select members from list_plans()`),2);
ok('stranger cannot see',(await as(C,`select count(*)::int n from list_plans()`))[0].n,0);ok('stranger cannot join',await one(C,`select join_plan($1,true)`,[pid]),'no');
/* schema9: moderation */
await fresh();
ok('under 13 cannot report',await one(F6,`select report_message($1,'')`,[mid]),'no');
ok('admin wrong pass',(await one(A,`select admin_reports('x')`)).error,'bad_pass');
const rep=(await one(A,`select admin_reports('secret')`)).reports;ok('admin sees report',[rep.length,rep[0].n,rep[0].hidden,rep[0].handle],[1,3,true,'bee_1']);
ok('keep',await one(A,`select admin_moderate('secret',$1,'keep')`,[mid]),'ok');ok('kept is back',(await as(A,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,3);
ok('moderate wrong pass',await one(A,`select admin_moderate('x',$1,'ban')`,[mid]),'bad_pass');
ok('ban',await one(A,`select admin_moderate('secret',$1,'ban')`,[mid]),'ok');ok('banned cannot send',await one(B,`select send_room_message('grand-1','text','まだ？')`),'banned');
ok('unban',await one(A,`select admin_moderate('secret',$1,'unban')`,[mid]),'ok');
/* schema10: groups */
const cg=await one(A,`select create_group('数学がんばる会','exam',false)`);ok('group create',[cg.ok,/^[A-Z2-9]{6}$/.test(cg.code)],[true,true]);
ok('group ng name',(await one(A,`select create_group('LINE交換','exam',false)`)).error,'ng');
ok('group bad purpose',(await one(A,`select create_group('x','evil',false)`)).error,'invalid');
ok('public group under 13',(await one(F6,`select create_group('こども','exam',true)`)).error,'age');
ok('join by code',await one(B,`select join_group(null,$1)`,[cg.code.toLowerCase()]),'ok');ok('join again',await one(B,`select join_group(null,$1)`,[cg.code]),'already');
ok('blocked C cannot join',await one(C,`select join_group(null,$1)`,[cg.code]),'no');
ok('private not found by id',await one(D4,`select join_group($1,null)`,[cg.id]),'not_found');
ok('my groups',(await as(B,`select name,members,mine from my_groups()`)),[{name:'数学がんばる会',members:2,mine:false}]);
const pg=await one(D4,`select create_group('英語の朝','reading',true)`);
ok('find public',(await as(E5,`select name from find_groups('英語','')`)).map(r=>r.name),['英語の朝']);
ok('find hides private',(await as(E5,`select count(*)::int n from find_groups('数学','')`))[0].n,0);
ok('under 13 cannot find',(await as(F6,`select count(*)::int n from find_groups('','')`))[0].n,0);
ok('under 13 cannot join public',await one(F6,`select join_group($1,null)`,[pg.id]),'age');
ok('join public',await one(E5,`select join_group($1,null)`,[pg.id]),'ok');
ok('detail for member',(await one(B,`select group_detail($1)`,[cg.id])).members.map(m=>m.handle),['aoi','bee_1']);
ok('detail hidden from others',await one(E5,`select group_detail($1)`,[cg.id]),null);
ok('group plan',await one(B,`select create_group_plan($1,'朝の数学','grand',now()+interval '1 day',50)`,[cg.id]),'ok');
ok('group plan ng',await one(B,`select create_group_plan($1,'インスタ見て','grand',now()+interval '1 day',50)`,[cg.id]),'ng');
ok('outsider plan',await one(E5,`select create_group_plan($1,'x','grand',now()+interval '1 day',50)`,[cg.id]),'no');
const gpid=(await one(A,`select group_detail($1)`,[cg.id])).plans[0].id;
ok('join group plan',await one(A,`select join_group_plan($1,true)`,[gpid]),'ok');ok('plan count',(await one(A,`select group_detail($1)`,[cg.id])).plans[0].n,2);
ok('next plan shown',await one(A,`select next_title from my_groups()`),'朝の数学');
ok('member cannot remove',await one(B,`select remove_group_member($1,'aoi')`,[cg.id]),'no');
ok('report public',await one(E5,`select report_group($1)`,[pg.id]),'ok');ok('report private',await one(E5,`select report_group($1)`,[cg.id]),'no');
ok('owner leaves → new owner',[await one(A,`select leave_group($1)`,[cg.id]),await one(B,`select mine from my_groups()`)],['ok',true]);
ok('owner removes',await one(B,`select join_group(null,$1)`,[cg.code])==='already'&&await one(A,`select join_group(null,$1)`,[cg.code]),'ok');
ok('remove member',await one(B,`select remove_group_member($1,'aoi')`,[cg.id]),'ok');
ok('non-owner delete',await one(E5,`select delete_group($1)`,[pg.id]),'no');ok('owner delete',await one(D4,`select delete_group($1)`,[pg.id]),'ok');
/* ================= schema11 ================= */
const N=n=>'00000000-0000-0000-0000-'+String(n).padStart(12,'0');
const mk=async(n,age)=>{const u=N(n);await db.query('insert into auth.users values ($1) on conflict do nothing',[u]);if(age)await one(u,`select set_chat_age('2008-04')`);return u};
const row=async(sql,p)=>{await db.exec('reset role');return(await db.query(sql,p)).rows[0]};
const why=async x=>(await db.query('select _chat_why($1) v',[x])).rows[0].v;
await fresh();
/* safety-07: who can hide a message by reporting it */
await db.exec(`reset role; update room_messages set created_at=now()-interval '10 seconds'`);
ok('a new message',await one(B,`select send_room_message('grand-1','text','ふつうの発言')`),'ok');
const m2=(await row('select max(id) id from room_messages')).id;
const alts=[await mk(101,1),await mk(102,1),await mk(103,1)],r3=[];
for(const u of alts)r3.push(await one(u,`select report_message($1,'x')`,[m2]));
ok('reports from accounts that never sat in the room are accepted',r3,['ok','ok','ok']);
ok('…but three of them do not hide the message',(await row('select hidden from room_messages where id=$1',[m2])).hidden,false);
ok('…and every report is stored for the operator',await row('select count(*)::int n,(count(*) filter (where counted))::int c from message_reports where message_id=$1',[m2]),{n:3,c:0});
ok('the same reporter cannot report a message twice',await one(alts[0],`select report_message($1,'x')`,[m2]),'already');
await one(D4,`select leave_seat()`);
ok('someone who left the room a moment ago still counts',[await one(D4,`select report_message($1,'x')`,[m2]),(await row('select (count(*) filter (where counted))::int c from message_reports where message_id=$1',[m2])).c],['ok',1]);
await one(A,`select report_message($1,'x')`,[m2]);await one(E5,`select report_message($1,'x')`,[m2]);
ok('three reports from the room hide the message',(await row('select hidden from room_messages where id=$1',[m2])).hidden,true);
const m3=(await row(`insert into room_messages(room_id,user_id,body) values ('grand-1',$1,'もうひとつ') returning id`,[B])).id;
await db.exec(`reset role; update seat_visits set left_at=now()-interval '4 hours' where user_id='${D4}'`);
ok('a visit more than 3 hours ago does not count',[await one(D4,`select report_message($1,'x')`,[m3]),(await row('select counted from message_reports where message_id=$1',[m3])).counted],['ok',false]);
const R=await mk(104,1),many=(await (async()=>{await db.exec('reset role');return(await db.query(`insert into room_messages(room_id,user_id,body) select 'grand-1',$1,'m'||g from generate_series(1,11) g returning id`,[B])).rows})()).map(r=>r.id),rr=[];
for(const id of many)rr.push(await one(R,`select report_message($1,'x')`,[id]));
ok('at most 10 reports per reporter per day',[rr.slice(0,10).every(r=>r==='ok'),rr[10]],[true,'no']);
/* the same idea for public groups: only accounts older than 24 hours count */
const pg2=await one(D4,`select create_group('理科の会','exam',true)`);
ok('group reports from brand-new accounts are stored but do not hide it',[await one(alts[0],`select report_group($1)`,[pg2.id]),await one(alts[1],`select report_group($1)`,[pg2.id]),await one(alts[2],`select report_group($1)`,[pg2.id]),(await row('select hidden from groups where id=$1',[pg2.id])).hidden,(await row('select count(*)::int n from group_reports where group_id=$1',[pg2.id])).n],['ok','ok','ok',false,3]);
await db.exec(`reset role; update profiles set created_at=now()-interval '2 days' where user_id in ('${A}','${B}','${C}')`);
ok('three reports from older accounts hide the group',[await one(A,`select report_group($1)`,[pg2.id]),await one(B,`select report_group($1)`,[pg2.id]),await one(C,`select report_group($1)`,[pg2.id]),await one(C,`select report_group($1)`,[pg2.id]),(await row('select hidden from groups where id=$1',[pg2.id])).hidden],['ok','ok','ok','already',true]);
/* safety-02: nickname, dream and subject pass the word filter; the functions answer as before */
const X=await mk(110,1),X2=await mk(111,1);await one(X,`select my_profile('えっくす','#112233','JP')`);
ok('bad nickname: claim_seat still answers ok',await one(X,`select claim_seat('grand-1',30,false,'LINE:taro123','#112233')`),'ok');
ok('…and the name already saved is used instead',(await row('select name from seat_claims where user_id=$1',[X])).name,'えっくす');
await one(X2,`select claim_seat('grand-1',32,false,'死ね090-1234','#112233')`);
ok('…or a neutral name when nothing is saved',(await row('select name from seat_claims where user_id=$1',[X2])).name,'灯し手');
ok('bad subject and name: heartbeat still answers ok',await one(X,`select heartbeat('focus','死ね きもい',null,false,'LINE:taro123','#112233')`),'ok');
ok('…and neither is stored',await row('select subject,name from seat_claims where user_id=$1',[X]),{subject:'',name:'えっくす'});
await one(X,`select heartbeat('focus','数学 二次関数',null,false,'えっくす2','#112233')`);
ok('ordinary subject and name are stored',await row('select subject,name from seat_claims where user_id=$1',[X]),{subject:'数学 二次関数',name:'えっくす2'});
await one(X,`select heartbeat('focus','インスタ見て',null,false,'えっくす2','#112233')`);
ok('a bad subject keeps the one before',(await row('select subject from seat_claims where user_id=$1',[X])).subject,'数学 二次関数');
await one(X,`select set_profile('医者になる',3,12.5,20)`);
ok('ordinary dream and honest numbers are stored as sent',await row('select dream,streak,hours::float8 hours,nsess from seat_claims where user_id=$1',[X]),{dream:'医者になる',streak:3,hours:12.5,nsess:20});
await one(X,`select set_profile('インスタ @taro_123 会おう 09012345678',9999,99999,999999)`);
ok('bad dream is not stored; streak, hours and count are capped',await row(`select dream,streak<=d s,hours<=d*16 h,nsess<=d*60 n from seat_claims,(select current_date-date '2026-09-01'+1 d) x where user_id=$1`,[X]),{dream:'医者になる',s:true,h:true,n:true});
ok('bad profile name: my_profile still returns the @ID',typeof (await one(X,`select my_profile('死ね090-1234','#112233','JP')`)).handle,'string');
ok('…and keeps the old name',(await row('select name from profiles where user_id=$1',[X])).name,'えっくす');
ok('text_ok',[await one(X,`select text_ok('数学がんばる')`),await one(X,`select text_ok('LINE交換しよ')`)],[true,false]);
for(let i=0;i<38;i++)await one(X,`select text_ok('a')`);
ok('text_ok answers "cannot say" after 40 calls an hour',await one(X,`select text_ok('LINE交換しよ')`),null);
/* safety-03: the word filter against the audit lists (tools/filter-fixture.json) */
const fx=JSON.parse(fs.readFileSync(new URL('./filter-fixture.json',import.meta.url),'utf8'));
{let n=0;const through=[];for(const a of Object.values(fx.hostile))for(const x of a){n++;if(!(await ng(x)))through.push(x)}
  console.log(`     filter: ${n-through.length} of ${n} hostile sentences blocked; let through: ${JSON.stringify(through)}`);
  ok('filter blocks at least 85% of the hostile list',(n-through.length)/n>=.85,true);
  const ord=[...fx.ordinary,...fx.ordinary_more],fp=[];for(const x of ord)if(await ng(x))fp.push(x);
  console.log(`     filter: ${fp.length} of ${ord.length} ordinary study sentences blocked: ${JSON.stringify(fp)}`);
  ok('filter blocks at most 1 ordinary study sentence',fp.length<=1,true);
  for(const[k,want]of[['heldout_hostile',true],['evasion_hostile',true],['fresh_hostile',true],['heldout_ordinary',false],['tricky_ordinary',false],['fresh_ordinary',false]]){let b=0;const odd=[];for(const x of fx[k]){const v=await ng(x);if(v)b++;if(v!==want)odd.push(x)}
    console.log(`     filter (reported only) ${k}: ${b} of ${fx[k].length} blocked; ${want?'let through':'wrongly blocked'}: ${JSON.stringify(odd)}`)}}
{const rh=[],ro=[];for(const x of fx.regression_hostile)if(!(await ng(x)))rh.push(x);for(const x of fx.regression_ordinary)if(await ng(x))ro.push(x);
  ok('filter: cases fixed during review stay fixed',[rh,ro],[[],[]])}
ok('filter names the group',[await why('LINE交換しよ'),await why('どこ住み？'),await why('しね'),await why('おっぱい'),await why('英語がんばろう')],['contact','personal','abuse','sexual',null]);
for(const x of['090-1234','03-1234-5678','０９０ １２３４ ５６７８','〇九〇一二三四五六七八'])ok('phone-like: '+x,await ng(x),true);
for(const x of['2026/01/17','20261201に模試','受験番号は0123456','単語を10000000回書く','3.14159265358979','01/17/2026','log2は0.3010、log3は0.4771'])ok('number allowed: '+x,await ng(x),false);
await db.exec(`reset role; insert into chat_words(word) values ('ヒミツキチ')`);
ok('a word added by the operator is blocked',[await ng('ひみつきちに集合'),await why('ヒ ミ ツ キ チ')],[true,'extra']);
await db.exec(`reset role; delete from chat_words`);ok('…and allowed again when removed',await ng('ひみつきちに集合'),false);
/* safety-10: study time cannot be invented; a strange row never fails the upload (the app sends rows in one batch) */
const S=await mk(120),S2=await mk(121),S3=await mk(122),S4=await mk(123);
await as(S,`insert into sessions(id,started_at,ended_at,minutes,subject,category,memo,mode,pauses,paused_minutes,leaves,seat,exam) values ('h1',now()-interval '50 minutes',now(),50,'数学','math','','25',1,2,0,3,false)`);
ok('an honest session is stored as sent',await row(`select minutes,subject,category,mode,pauses,paused_minutes,seat from sessions where user_id=$1 and id='h1'`,[S]),{minutes:50,subject:'数学',category:'math',mode:'25',pauses:1,paused_minutes:2,seat:3});
await as(S,`insert into sessions(id,started_at,ended_at,minutes) values ('f1',now()-interval '10 minutes',now(),600)`);
ok('minutes cannot be longer than start to end',(await row(`select minutes from sessions where user_id=$1 and id='f1'`,[S])).minutes,11);
await as(S,`insert into sessions(id,started_at,ended_at,minutes,category,mode) values ('f2','2099-01-01T00:00:00Z','2099-01-01T00:30:00Z',30,repeat('x',100000),repeat('y',100000))`);
ok('a session in the future is moved to now; long text is cut',await row(`select ended_at<=now()+interval '1 minute' t,length(category) c,length(mode) m,minutes from sessions where user_id=$1 and id='f2'`,[S]),{t:true,c:24,m:16,minutes:30});
let e1='';try{await as(S,`insert into sessions(id,started_at,ended_at,minutes) values ('f3','2099-01-01','1999-01-01',600),('f4',now()-interval '2 hours',now()-interval '90 minutes',0),('g1',now()-interval '3 hours',now()-interval '150 minutes',30) on conflict (user_id,id) do nothing`)}catch(e){e1=e.message}
ok('a bad row is dropped without failing the batch',[e1,(await as(S,`select id from sessions where user_id=$1 and id in ('f3','f4','g1') order by id`,[S])).map(r=>r.id)],['',['g1']]);
await as(S2,`insert into sessions(id,started_at,ended_at,minutes) select 's'||g,now()-interval '11 hours',now(),600 from generate_series(1,500) g`);
ok('500 sessions of 10 hours at once: 16 hours a day at most',await row('select count(*)::int n,sum(minutes)::int m from sessions where user_id=$1',[S2]),{n:2,m:960});
await as(S3,`insert into sessions(id,started_at,ended_at,minutes) select 's'||g,now()-interval '5 minutes',now(),1 from generate_series(1,100) g`);
ok('60 sessions a day at most',(await row('select count(*)::int n from sessions where user_id=$1',[S3])).n,60);
await as(S4,`insert into sessions(id,started_at,ended_at,minutes) select 'r'||g,now()-make_interval(hours=>g)-interval '5 minutes',now()-make_interval(hours=>g),1 from generate_series(1,600) g`);
ok('500 uploaded rows a day at most',(await row('select count(*)::int n from sessions where user_id=$1',[S4])).n,500);
/* safety-11: limits that honest use never reaches */
await db.exec(`reset role; insert into auth.users select ('00000000-0000-0000-0000-0000000'||g)::uuid from generate_series(20001,20040) g;
  insert into profiles(user_id,handle) select ('00000000-0000-0000-0000-0000000'||g)::uuid,'alt'||g from generate_series(20001,20040) g`);
const alt=g=>'00000000-0000-0000-0000-0000000'+g,T=await mk(130),Q=await mk(131);
await one(T,`select my_profile('たーげっと','#112233','')`);await one(T,`select set_handle('target_1')`);await one(Q,`select my_profile('きゅー','#112233','')`);
{let sent=0,lim=0;for(let g=20001;g<=20032;g++){const r=await one(alt(g),`select request_friend('target_1')`);if(r==='sent')sent++;if(r==='limit')lim++}
  ok('one person holds at most 30 waiting friend requests',[sent,lim],[30,2])}
{const rq=[];for(let g=20001;g<=20021;g++)rq.push(await one(Q,`select request_friend('alt${g}')`));
  ok('at most 20 new friend requests a day',[rq.filter(r=>r==='sent').length,rq[20]],[20,'limit'])}
{const fu=[];for(let i=0;i<31;i++)fu.push(await one(Q,`select find_user('alt20001')`));
  ok('@ID search: 30 an hour',[fu.filter(Boolean).length,fu[30]],[30,null])}
await fresh();
{const ho=[];for(let i=0;i<121;i++)ho.push(await one(Q,`select handle_of($1)`,[B]));
  ok('@ID of a seated person: 120 an hour',[ho.filter(Boolean).length,ho[120]],[120,null])}
const gq=await one(T,`select create_group('ひみつの会','exam',false)`);
{const bad=[];for(let i=0;i<10;i++)bad.push(await one(Q,`select join_group(null,$1)`,['ZZZZ2'+'ABCDEFGHJK'[i]]));
  ok('a wrong group code is answered as before',bad.every(r=>r==='not_found'),true);
  ok('after 10 wrong codes even the right code is refused',await one(Q,`select join_group(null,$1)`,[gq.code]),'not_found');
  ok('…but only for that person',await one(alt(20001),`select join_group(null,$1)`,[gq.code]),'ok')}
await as(Q,`insert into feedback(body,rating,recommend) select repeat('あ',1000),5,10 from generate_series(1,12)`);
ok('feedback: 10 a day',(await row('select count(*)::int n from feedback where user_id=$1',[Q])).n,10);
await as(Q,`insert into events(name,props) select 'open','{}' from generate_series(1,1200)`);
ok('usage events: 1000 a day',(await row('select count(*)::int n from events where user_id=$1',[Q])).n,1000);
/* growth-02: the tenth event name is accepted and one refused row no longer blocks the queue */
const EV=await mk(132);let e2='';
try{await as(EV,`insert into events(tester,name,props,created_at) values ('','open','{}',now()),('','strict_end','{"sec":20}',now()),('','BAD NAME','{}',now()),('','finish','{}',now())`)}catch(e){e2=e.message}
ok('events: strict_end is stored, a bad name is dropped quietly',[e2,(await as(EV,`select name from events where user_id=$1 order by id`,[EV])).map(r=>r.name)],['',['open','strict_end','finish']]);
ok('events: the name rule is a pattern, not a list',(await db.query(`select pg_get_constraintdef(oid) d from pg_constraint where conrelid='public.events'::regclass and contype='c' and pg_get_constraintdef(oid) like '%name%'`)).rows.map(r=>/feedback_open/.test(r.d)?'list':r.d.includes('^[a-z0-9_]{1,24}$')?'pattern':'other'),['pattern']);
/* safety-04: the operator password */
ok('running schema2.sql again keeps the operator password',(await row('select pass_hash from admin_config')).pass_hash,'h:secret');
ok('admin_stats works with the password',typeof (await one(A,`select admin_stats('secret')`)).users,'number');
await db.exec(`reset role; delete from admin_attempts; update admin_config set pass_hash='h:ここに合言葉'`);
ok('the published placeholder password is always refused',[(await one(A,`select admin_stats('ここに合言葉')`)).error,(await one(A,`select admin_reports('ここに合言葉')`)).error,await one(A,`select admin_moderate('ここに合言葉',$1,'keep')`,[mid])],['bad_pass','bad_pass','bad_pass']);
await db.exec(`reset role; update admin_config set pass_hash='h:secret'; delete from admin_attempts`);
ok('an empty password is refused without counting',[(await one(A,`select admin_reports('')`)).error,(await row('select count(*)::int n from admin_attempts')).n],['bad_pass',0]);
for(let i=0;i<5;i++)await one(A,`select admin_reports('wrong${i}')`);
{const lk=await one(A,`select admin_stats('secret')`);
  ok('5 wrong passwords stop everybody, even with the right one',[lk.error,lk.locked,(await one(A,`select admin_reports('secret')`)).error,await one(A,`select admin_moderate('secret',$1,'keep')`,[mid])],['bad_pass',true,'bad_pass','bad_pass'])}
await db.exec(`reset role; update admin_attempts set at=now()-interval '16 minutes'`);
ok('…for 15 minutes',Array.isArray((await one(A,`select admin_reports('secret')`)).reports),true);
ok('the password check no longer sleeps',(await row(`select count(*)::int n from pg_proc where proname in ('_admin_ok','admin_stats') and prosrc like '%pg_sleep%'`)).n,0);
/* tables closed, anonymous visitors locked out */
await db.exec(`reset role; insert into chat_words(word) values ('ためしの言葉')`);
await db.exec(`reset role; grant usage on schema public to authenticated; grant select on all tables in schema public to authenticated; set role authenticated`);
ok('profiles closed (RLS)',(await db.query('select count(*)::int n from profiles')).rows[0].n,0);
ok('schema11 tables closed (RLS)',(await db.query('select (select count(*) from rate_hits)::int a,(select count(*) from chat_words)::int b,(select count(*) from seat_visits)::int c,(select count(*) from admin_attempts)::int d')).rows[0],{a:0,b:0,c:0,d:0});
await db.exec(`reset role; set role anon`);let anon='open';try{await db.query(`select find_user('aoi')`)}catch(e){anon='locked'}ok('anon locked out',anon,'locked');
let anon2='open';try{await db.query(`select room_messages_since('grand-1',0)`)}catch(e){anon2='locked'}ok('anon chat locked out',anon2,'locked');
let a3='open';try{await db.query('select * from chat_members')}catch(e){a3='locked'}ok('anon cannot read chat_members',a3,'locked');
let a4='open';try{await db.query(`select my_groups()`)}catch(e){a4='locked'}ok('anon groups locked out',a4,'locked');
let a5='open';try{await db.query(`select text_ok('a')`)}catch(e){a5='locked'}ok('anon text_ok locked out',a5,'locked');
console.log(fail?`\n${fail} check(s) failed`:'\nall checks passed');process.exit(fail?1:0);
