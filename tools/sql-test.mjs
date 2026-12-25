/* Runs every supabase/schema*.sql twice (they must be re-runnable) on a local Postgres (PGlite) with a stand-in
   auth.uid(), then checks the friends, gifts and room-number functions. Usage: cd tools && node sql-test.mjs [12|13|14|16]
   12 = the files up to schema12.sql, and schema12b.sql at the end (what a database looks like before schema13.sql).
   13 = the same checks with schema13.sql from the start (what it changes on purpose stands in SAME13), then the checks of schema13.sql.
   14 = the checks of schema14.sql, schema15.sql and of supabase/all.sql (sql-test14.mjs).
   16 = the checks of schema16.sql (sql-test16.mjs).
   Without a word all run, side by side.
   Add a check here whenever a schema file adds a function. schema2.sql runs with stand-ins for crypt/gen_salt; the operator
   password is set before it runs, so the test also proves that running schema2.sql again does not overwrite it.
   The word-filter sentences live in tools/filter-fixture.json. */
import {PGlite} from '@electric-sql/pglite';import fs from 'fs';import {program} from './parts.mjs';import {SQL_DIR as D,schemaFiles,sqlOf,boot} from './sql-env.mjs';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
if(!process.argv[2]){const run=m=>new Promise(res=>{let o='';const c=spawn(process.execPath,[fileURLToPath(import.meta.url),m]);for(const s of[c.stdout,c.stderr])s.on('data',x=>o+=x);c.on('close',code=>res([m,o,code]))});
  const rs=await Promise.all(['12','13','14','16'].map(run));for(const[m,o]of rs)console.log(`===== ${m>'13'?'schema'+m:'up to schema'+m} =====\n${o}`);const bad=rs.filter(x=>x[2]).map(x=>x[0]);console.log(bad.length?`FAILED: ${bad}`:'all runs passed');process.exit(bad.length?1:0)}
if(process.argv[2]==='14')await import('./sql-test14.mjs');
if(process.argv[2]==='16')await import('./sql-test16.mjs');
const M13=process.argv[2]==='13';   /* schema13.sql is there from the start */
/* checks whose answer schema13.sql changes on purpose: name → what is right with it */
const SAME13={
  'seat keeps country':'','A sees B in grand':null,'invite twice':'not_found',
  'tick: own seat and the people of the room':w=>[...w.slice(0,6),[[2,'びい','idle',null]]],
  '…and the friends list agrees':{map_id:'town',phase:'study'},
  'card':w=>({t:w.t,cc:'',ask:false,name:w.name,asked:false,color:w.color,dream:w.dream,hours:w.hours,music:'',nsess:20,friend:true,handle:w.handle,streak:3}),
  'own profile row cannot be read directly (RLS)':'refused','chat tables cannot be read directly':Array(4).fill('refused'),'after schema12b nobody reads the seats table':[0,'refused'],
  'changing the seat keeps the running session':w=>[w[0],{...w[1],dream:'医者になる'}],
};
const DREAM=M13?`(select dream from people where people.user_id=seat_claims.user_id)`:'dream';   /* schema13.sql keeps the dream apart from the seats */
/* many records below are from the last two hours. In the first three hours of a month (it begins at 04:00 in Japan, at 00:00 world time in the files up to schema12.sql) those belong
   to the month before, and the lists of the month would be empty: then this test runs with a clock that is three hours behind (the database asks the same clock) */
{const now=Date.now.bind(Date),young=h=>(d=>d.getUTCDate()===1&&d.getUTCHours()<3)(new Date(now()+h*36e5));if(young(0)||young(5))globalThis.Date=class extends Date{constructor(...a){a.length?super(...a):super(now()-108e5)}static now(){return now()-108e5}}}
const db=new PGlite();let fail=0;
const ok=(name,got,want)=>{if(M13&&name in SAME13)want=typeof SAME13[name]==='function'?SAME13[name](want):SAME13[name];const p=JSON.stringify(got)===JSON.stringify(want);if(!p)fail++;console.log(`${p?'ok  ':'FAIL'} ${name}${p?'':` → got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`)};
await boot(db);
/* the files that end in b close what an older app still needs: they run at the end of this test */
const files=schemaFiles('12').filter(f=>!f.endsWith('b.sql')),again11=async()=>{await db.exec(sqlOf('schema11.sql'));if(M13)await db.exec(sqlOf('schema13.sql'))},again12=()=>db.exec(sqlOf(M13?'schema13.sql':'schema12.sql'));
for(const f of[...files,...files,...M13?['schema13.sql','schema13.sql']:[]]){try{await db.exec(sqlOf(f))}catch(e){fail++;console.log('FAIL running',f,e.message)}}
console.log('ran',files.join(', '),M13?'schema13.sql':'','(twice)');
/* CLAUDE.md: every table is locked by row level security; without it every visitor with the public key could read it */
ok('every table has row level security',(await db.query(`select relname from pg_class where relnamespace='public'::regnamespace and relkind in ('r','p') and not relrowsecurity order by 1`)).rows.map(r=>r.relname),[]);
/* the one question behind every written word in a room: do these two know each other? A block wins over the same group and over friendship, in both directions */
{const [x,y]=['1','2'].map(k=>'00000000-0000-0000-0000-0000000000a'+k),known=async()=>Object.values((await db.query('select _chat_known($1,$2) a,_chat_known($2,$1) b',[x,y])).rows[0]),got=[];
  await db.exec(`insert into auth.users values ('${x}'),('${y}');insert into groups(id,name,code,owner) overriding system value values (999999,'g','ZZZZZZ','${x}')`);got.push(await known());
  await db.exec(`insert into group_members(group_id,user_id) values (999999,'${x}'),(999999,'${y}')`);got.push(await known());
  await db.exec(`insert into friendships values ('${x}','${y}','accepted','${x}');insert into blocks values ('${x}','${y}')`);got.push(await known());
  await db.exec(`delete from blocks where blocker='${x}';delete from groups where id=999999`);got.push(await known());
  ok('who knows whom: strangers, same group, blocked, friends',got,[[false,false],[true,true],[false,false],[true,true]]);
  await db.exec(`delete from auth.users where id in ('${x}','${y}')`)}
const [A,B,C]=['a','b','c'].map(x=>'00000000-0000-0000-0000-00000000000'+x);await db.query('insert into auth.users values ($1),($2),($3)',[A,B,C]);
/* as(user, sql): runs like the app does, as the Postgres role "authenticated" (or "anon" when user is '') under row level security,
   with the privileges a Supabase project gives by default. Anything else in this file (db.query, row, su) runs as the owner. */
const as=async(u,sql,p)=>{await db.exec(`reset role; select set_config('test.uid','${u}',false); set role ${u?'authenticated':'anon'}`);try{return(await db.query(sql,p)).rows}finally{await db.exec('reset role')}};
const one=async(u,sql,p)=>{const r=(await as(u,sql,p))[0];return r?Object.values(r)[0]:null};
const tryAs=async(u,sql,p)=>{try{return(await as(u,sql,p)).length}catch(e){return 'refused'}};   /* rows returned, or 'refused' */
const fresh=()=>db.exec(`reset role; update seat_claims set updated_at=now()`);   /* seats count as empty after 90 seconds: keep them alive on a slow machine */
/* @ID and friends */
const grown=(...u)=>M13&&db.query('insert into chat_members(user_id,ok) select x,true from unnest($1::uuid[]) x on conflict do nothing',[u]);   /* schema13: only people who have answered that they are 13 or over get requests and cheers from everybody */
await grown(A,B,C);await one(A,`select my_profile('あお','#112233','JP')`);await one(B,`select my_profile('びー','#445566','KR')`);await one(C,`select my_profile('しー','#778899','')`);
ok('set_handle ok',await one(A,`select set_handle('@Aoi')`),'ok');
ok('set_handle taken',await one(B,`select set_handle('aoi')`),'taken');
ok('set_handle invalid',await one(B,`select set_handle('x!')`),'invalid');
await one(B,`select set_handle('bee_1')`);
/* schema11: an @ID that is itself a contact is answered like a name that is already used (the app knows that answer) */
ok('@ID that is a contact is refused',[await one(C,`select set_handle('line_taro123')`),await one(C,`select set_handle('insta_taro12')`),await one(C,`select set_handle('090_1234_5678')`),await one(C,`select set_handle('id_taro_0123')`)],['taken','taken','taken','taken']);
ok('ordinary @ID still fine',[await one(C,`select set_handle('study_cat7')`),await one(C,`select set_handle('taro0123')`),await one(C,`select (my_profile(null,null,null))->>'handle'`)],['ok','ok','taro0123']);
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
/* these older checks are about words that everybody in the room can read: switch room_text = 'all'. The default ('friends') has its own block "safety-20" below */
ok("room_text is 'friends' unless the operator changes it",(await db.query(`select value from app_settings where key='room_text'`)).rows[0].value,'friends');
await db.exec(`reset role; update app_settings set value='all' where key='room_text'`);
const D4='00000000-0000-0000-0000-00000000000d',E5='00000000-0000-0000-0000-00000000000e',F6='00000000-0000-0000-0000-00000000000f';
await db.query('insert into auth.users values ($1),($2),($3)',[D4,E5,F6]);
await db.exec('delete from chat_members');
ok('chat before age check',await one(B,`select send_room_message('grand-1','text','やあ')`),'age');
ok('read before age check',(await as(A,`select count(*)::int n from room_messages_since('grand-1',0)`))[0].n,0);
for(const u of[A,B,C,D4,E5])await one(u,`select set_chat_age('2008-04')`);
await db.exec(`reset role; update chat_members set created_at=now()-interval '2 days'`);   /* schema11: reports count toward auto-hide only from accounts older than 24 hours */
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
/* skeptic round 2: brand-new accounts that sit down for one call must not be able to hide a message */
const m4=(await row(`insert into room_messages(room_id,user_id,body) values ('grand-1',$1,'ねらわれた発言') returning id`,[B])).id;
const sit=[await mk(105,1),await mk(106,1),await mk(107,1)],r4=[];
for(const[i,u]of sit.entries()){await one(u,`select claim_seat('grand-1',${40+i},false,'alt','#112233')`);if(i===2)await one(u,`select leave_seat()`);r4.push(await one(u,`select report_message($1,'x')`,[m4]))}
ok('three brand-new accounts that sit down (or sit and leave) and report get ok…',r4,['ok','ok','ok']);
ok('…but do not hide the message; the reports are kept for the operator, not counted',await row('select m.hidden,(select count(*)::int from message_reports r where r.message_id=m.id) n,(select count(*)::int from message_reports r where r.message_id=m.id and r.counted) c from room_messages m where m.id=$1',[m4]),{hidden:false,n:3,c:0});
const m5=(await row(`insert into room_messages(room_id,user_id,body) values ('grand-1',$1,'一日あと') returning id`,[B])).id;
await db.exec(`reset role; update chat_members set created_at=now()-interval '25 hours' where user_id in ('${sit[0]}','${sit[1]}','${sit[2]}'); update seat_claims set updated_at=now(); update seat_visits set left_at=now()`);
for(const u of sit)await one(u,`select report_message($1,'x')`,[m5]);
ok('the same accounts one day later do count',(await row('select hidden from room_messages where id=$1',[m5])).hidden,true);
/* 10 reports a day count; up to 100 a day are still stored for the operator (nothing an honest victim reports is thrown away) */
const R=sit[0],many=(await (async()=>{await db.exec('reset role');return(await db.query(`insert into room_messages(room_id,user_id,body) select 'grand-1',$1,'m'||g from generate_series(1,101) g returning id`,[B])).rows})()).map(r=>r.id),rr=[];
await db.exec(`reset role; delete from message_reports where reporter='${R}'`);
for(const id of many){rr.push(await one(R,`select report_message($1,'x')`,[id]))}
ok('reports 11 to 100 of a day are answered ok and stored, the 101st is refused',[rr.slice(0,100).every(r=>r==='ok'),rr[100]],[true,'no']);
ok('…but only the first 10 of a day count toward hiding',await row(`select count(*)::int n,(count(*) filter (where counted))::int c from message_reports where reporter=$1`,[R]),{n:100,c:10});
/* the same idea for public groups: only accounts older than 24 hours count */
const pg2=await one(D4,`select create_group('理科の会','exam',true)`);
ok('group reports from brand-new accounts are stored but do not hide it',[await one(alts[0],`select report_group($1)`,[pg2.id]),await one(alts[1],`select report_group($1)`,[pg2.id]),await one(alts[2],`select report_group($1)`,[pg2.id]),(await row('select hidden from groups where id=$1',[pg2.id])).hidden,(await row('select count(*)::int n from group_reports where group_id=$1',[pg2.id])).n],['ok','ok','ok',false,3]);
await db.exec(`reset role; update profiles set created_at=now()-interval '2 days' where user_id in ('${A}','${B}','${C}')`);
{await db.exec(`reset role; insert into groups(name,purpose,is_public,code,owner) select 'g'||g,'exam',true,'ZZZZ'||chr(65+g/8)||chr(65+g%8),'${D4}' from generate_series(1,11) g`);
  const gs=(await db.query(`select id from groups where name ~ '^g[0-9]+$' order by id`)).rows.map(r=>r.id),gr=[];await db.exec(`update profiles set created_at=now()-interval '2 days' where user_id='${E5}'`);await one(E5,`select my_profile('いー','#112233','')`);await db.exec(`reset role; update profiles set created_at=now()-interval '2 days' where user_id='${E5}'; delete from group_reports where reporter='${E5}'`);
  for(const id of gs)gr.push(await one(E5,`select report_group($1)`,[id]));
  ok('group reports: the 11th of a day is stored but not counted',[gr.every(r=>r==='ok'),await row(`select count(*)::int n,(count(*) filter (where counted))::int c from group_reports where reporter=$1`,[E5])],[true,{n:11,c:10}]);
  await db.exec(`reset role; delete from groups where name ~ '^g[0-9]+$'`)}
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
ok('ordinary dream and honest numbers are stored as sent',await row(`select ${DREAM},streak,hours::float8 hours,nsess from seat_claims where user_id=$1`,[X]),{dream:'医者になる',streak:3,hours:12.5,nsess:20});
await one(X,`select set_profile('インスタ @taro_123 会おう 09012345678',9999,99999,999999)`);
ok('bad dream is not stored; streak, hours and count are capped',await row(`select ${DREAM},streak<=d s,hours<=d*16 h,nsess<=d*60 n from seat_claims,(select current_date-date '2026-09-01'+1 d) x where user_id=$1`,[X]),{dream:'医者になる',s:true,h:true,n:true});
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
  for(const[k,want]of[['heldout_hostile',true],['evasion_hostile',true],['fresh_hostile',true],['held2_hostile',true],['heldout_ordinary',false],['tricky_ordinary',false],['fresh_ordinary',false],['held2_ordinary',false],['held3_hostile',true],['held3_ordinary',false]]){let b=0;const odd=[];for(const x of fx[k]){const v=await ng(x);if(v)b++;if(v!==want)odd.push(x)}
    console.log(`     filter (reported only) ${k}: ${b} of ${fx[k].length} blocked; ${want?'let through':'wrongly blocked'}: ${JSON.stringify(odd)}`)}}
{const rh=[],ro=[];for(const x of fx.regression_hostile)if(!(await ng(x)))rh.push(x);for(const x of fx.regression_ordinary)if(await ng(x)&&!(M13&&(await row(`select _care($1) v`,[x])).v))ro.push(x);   /* schema13: words of despair have an answer of their own */
  ok('filter: cases fixed during review stay fixed',[rh,ro],[[],[]])}
ok('filter names the group',[await why('LINE交換しよ'),await why('どこ住み？'),await why('しね'),await why('おっぱい'),await why('英語がんばろう')],['contact','personal','abuse','sexual',null]);
for(const x of['090-1234','03-1234-5678','０９０ １２３４ ５６７８','〇九〇一二三四五六七八'])ok('phone-like: '+x,await ng(x),true);
for(const x of['2026/01/17','20261201に模試','受験番号は0123456','単語を10000000回書く','3.14159265358979','01/17/2026','log2は0.3010、log3は0.4771'])ok('number allowed: '+x,await ng(x),false);
await db.exec(`reset role; insert into chat_words(word) values ('ヒミツキチ')`);
ok('a word added by the operator is blocked',[await ng('ひみつきちに集合'),await why('ヒ ミ ツ キ チ')],[true,'extra']);
await db.exec(`reset role; delete from chat_words`);ok('…and allowed again when removed',await ng('ひみつきちに集合'),false);
/* skeptic round 2: an operator word made only of symbols or emoji must not block every sentence, and re-running schema11.sql must never wipe names */
{const refused=[];for(const w of['🍆💦','!!','ーー','・・','。。。','あ']){try{await db.exec('reset role');await db.query('insert into chat_words(word) values ($1)',[w]);refused.push('stored')}catch(e){refused.push('refused')}}
  ok('a word with fewer than 2 letters after tidying cannot be added',refused,['refused','refused','refused','refused','refused','refused']);
  await db.exec(`reset role; delete from rate_hits where action='text_ok'; alter table chat_words disable trigger user; insert into chat_words(word) values ('🍆💦'),('!!'); alter table chat_words enable trigger user`);await one(X2,`select my_profile('えっくすに','#112233','')`);
  ok('…and if one is in the table anyway it blocks nothing',[await why('英語がんばろう'),await one(X,`select text_ok('すうがく')`)],[null,true]);
  await db.exec(`reset role; insert into chat_words(word) values ('えっくす') on conflict do nothing; update profiles set name='えっくす' where user_id='${X}'; update seat_claims set name='えっくす',dream='医者になる' where user_id='${X}'`);
  await db.exec(`update profiles set name='LINE:taro123' where user_id='${X2}'`);
  let e='';try{await again11()}catch(x){e=x.message}
  ok('running schema11.sql again changes no saved name (the tidy-up runs only the first time)',[e,(await row('select name from profiles where user_id=$1',[X])).name,await row(`select name,${DREAM} from seat_claims where user_id=$1`,[X]),(await row('select name from profiles where user_id=$1',[X2])).name,(await row(`select count(*)::int n from chat_words where word in ('🍆💦','!!')`)).n],['','えっくす',{name:'えっくす',dream:'医者になる'},'LINE:taro123',0]);
  await db.exec(`reset role; update seat_claims set subject='インスタ見て' where user_id='${X}'`);
  const nclean=(await row('select _clean_saved_text() n')).n;
  ok('the tidy-up itself removes contact text but keeps a name that only an operator word hits',[nclean,(await row('select name from profiles where user_id=$1',[X])).name,(await row('select name from profiles where user_id=$1',[X2])).name,(await row('select subject from seat_claims where user_id=$1',[X])).subject],[2,'えっくす','','']);
  await db.exec(`reset role; delete from chat_words`)}
for(const x of['キモト','バカボン'])ok('ordinary nickname allowed: '+x,await ng(x),false);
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
/* skeptic round 2: a big offline outbox must arrive whole (the app empties its outbox when the insert succeeds) */
const hourly=(a,b)=>`insert into sessions(id,started_at,ended_at,minutes) select 'r'||g,now()-make_interval(hours=>g)-interval '5 minutes',now()-make_interval(hours=>g),1 from generate_series(${a},${b}) g on conflict (user_id,id) do nothing`;
await as(S4,hourly(1,276));await as(S4,hourly(277,780));
ok('276 rows and then a 504-row outbox on the same day are all stored',(await row('select count(*)::int n from sessions where user_id=$1',[S4])).n,780);
await as(S4,hourly(1,780));
ok('sending the same rows again stores nothing twice and does not use up the daily allowance',[(await row('select count(*)::int n from sessions where user_id=$1',[S4])).n,(await row(`select coalesce(sum(n),0)::int n from rate_hits where user_id=$1 and action='sessions'`,[S4])).n],[780,780]);
const S5=await mk(124);await as(S5,hourly(1,2100));
ok('2000 uploaded rows a day at most',(await row('select count(*)::int n from sessions where user_id=$1',[S5])).n,2000);
/* skeptic round 2: backdated sessions must not win the friends ranking */
{const Y1=await mk(125),Y2=await mk(126);await grown(Y1,Y2);await one(Y1,`select my_profile('わい','#112233','')`);await one(Y2,`select my_profile('ぜっと','#112233','')`);await one(Y1,`select set_handle('yy_1')`);await one(Y2,`select set_handle('zz_1')`);
  await one(Y1,`select request_friend('zz_1')`);await one(Y2,`select respond_friend('yy_1',true)`);
  await as(Y2,`insert into sessions(id,started_at,ended_at,minutes) values ('h1',now()-interval '100 minutes',now(),100)`);
  await as(Y1,`insert into sessions(id,started_at,ended_at,minutes) select 'b'||d||'_'||k,date_trunc('month',now())+make_interval(days=>d,hours=>k*9),date_trunc('month',now())+make_interval(days=>d,hours=>k*9+8),480 from generate_series(0,30) d, generate_series(0,1) k where date_trunc('month',now())+make_interval(days=>d,hours=>k*9+8)<now()`);
  const fm=await as(Y2,`select handle,minutes from friends_month() order by handle`);
  ok('sessions sent more than 3 days after they ended do not count in the friends ranking',[fm.find(r=>r.handle==='yy_1').minutes<=4*960,fm.find(r=>r.handle==='zz_1').minutes],[true,100]);
  await db.exec(`reset role; delete from sessions where user_id='${Y1}'; insert into sessions(id,user_id,started_at,ended_at,minutes) values ('late','${Y1}',now()-interval '3 hours',now()-interval '2 hours',60),('intime','${Y1}',now()-interval '90 minutes',now()-interval '1 hour',30); update sessions set created_at=ended_at+interval '4 days' where user_id='${Y1}' and id='late'`);
  ok('…a session sent in time counts, a late one does not',(await as(Y2,`select minutes from friends_month() where handle='yy_1'`))[0].minutes,30);
  ok('…and the late one is still in the own record',(await as(Y1,`select count(*)::int n from sessions`))[0].n,2)}
/* safety-11: limits that honest use never reaches */
await db.exec(`reset role; insert into auth.users select ('00000000-0000-0000-0000-0000000'||g)::uuid from generate_series(20001,20040) g;
  insert into profiles(user_id,handle) select ('00000000-0000-0000-0000-0000000'||g)::uuid,'alt'||g from generate_series(20001,20040) g`);
if(M13)await db.query(`insert into chat_members(user_id,ok) select user_id,true from profiles on conflict do nothing`);
const alt=g=>'00000000-0000-0000-0000-0000000'+g,T=await mk(130,M13),Q=await mk(131,M13);
await one(T,`select my_profile('たーげっと','#112233','')`);await one(T,`select set_handle('target_1')`);await one(Q,`select my_profile('きゅー','#112233','')`);
{let sent=0,lim=0;for(let g=20001;g<=20032;g++){const r=await one(alt(g),`select request_friend('target_1')`);if(r==='sent')sent++;if(r==='limit')lim++}
  ok('one person holds at most 30 waiting friend requests',[sent,lim],[30,2])}
/* skeptic round 2: someone whose request was declined cannot fill the list again at once */
{const fr=n=>row(`select count(*)::int n from friendships where requested_by=$1 and status='pending' and (a=$2 or b=$2)`,[alt(n),T]);
  ok('T declines a request',[await one(T,`select respond_friend('alt20001',false)`),(await fr(20001)).n],['ok',0]);
  ok('the declined sender is answered as before but nothing is stored for 3 days',[await one(alt(20001),`select request_friend('target_1')`),(await fr(20001)).n],['sent',0]);
  await db.exec(`reset role; update friend_declines set at=now()-interval '73 hours'`);
  ok('…after 3 days the request goes through again',[await one(alt(20001),`select request_friend('target_1')`),(await fr(20001)).n],['sent',1]);
  await one(T,`select respond_friend('alt20002',false)`);
  ok('the person who declined can still send the request herself, and the other side accepts by asking',[await one(T,`select request_friend('alt20002')`),await one(alt(20002),`select request_friend('target_1')`)],['sent','accepted']);
  await one(alt(20003),`select remove_friend('target_1')`);
  ok('taking back your own request is not a decline',[await one(alt(20003),`select request_friend('target_1')`),(await fr(20003)).n],['sent',1])}
{const rq=[];for(let g=20001;g<=20021;g++)rq.push(await one(Q,`select request_friend('alt${g}')`));
  ok('at most 20 new friend requests a day',[rq.filter(r=>r==='sent').length,rq[20]],[20,'limit'])}
{const fu=[];for(let i=0;i<31;i++)fu.push(await one(Q,`select find_user('alt20001')`));
  ok('@ID search: 30 an hour',[fu.filter(Boolean).length,fu[30]],[30,null])}
await fresh();
if(M13)await one(B,'select set_privacy(true)');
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
ok('events: strict_end is stored, a bad name is dropped quietly',[e2,(await db.query(`select name from events where user_id=$1 order by id`,[EV])).rows.map(r=>r.name)],['',['open','strict_end','finish']]);
ok('events: the name rule is a pattern, not a list',(await db.query(`select pg_get_constraintdef(oid) d from pg_constraint where conrelid='public.events'::regclass and contype='c' and pg_get_constraintdef(oid) like '%name%'`)).rows.map(r=>/feedback_open/.test(r.d)?'list':r.d.includes('^[a-z0-9_]{1,24}$')?'pattern':'other'),['pattern']);
/* safety-04: the operator password */
ok('running schema2.sql again keeps the operator password',(await row('select pass_hash from admin_config')).pass_hash,'h:secret');
ok('admin_stats works with the password',typeof (await one(A,`select admin_stats('secret')`)).users,'number');
await db.exec(`reset role; delete from admin_attempts; update admin_config set pass_hash='h:ここに合言葉'`);
ok('the published placeholder password is always refused',[(await one(A,`select admin_stats('ここに合言葉')`)).error,(await one(A,`select admin_reports('ここに合言葉')`)).error,await one(A,`select admin_moderate('ここに合言葉',$1,'keep')`,[mid])],['bad_pass','bad_pass','bad_pass']);
await db.exec(`reset role; update admin_config set pass_hash='h:secret'; delete from admin_attempts`);
ok('an empty password is refused without counting',[(await one(A,`select admin_reports('')`)).error,(await row('select count(*)::int n from admin_attempts')).n],['bad_pass',0]);
/* skeptic round 3: the owner copies SQL by hand. Whatever sample text the schema files print must never open the operator page,
   and running the header line without changing it must fail loudly and change nothing. */
{const txt=files.map(f=>fs.readFileSync(D+f,'utf8')).join('\n'),samples=[...new Set([...txt.matchAll(/(?:crypt|_set_admin_pass)\('([^']+)'/g)].map(m=>m[1]).concat('ここを新しい合言葉にする'))];
  const got=[];for(const x of samples)for(const p of[x,` ${x} `,`「${x}」`]){await db.exec(`reset role; delete from admin_attempts`);await db.query('update admin_config set pass_hash=$1',['h:'+p]);
    got.push((await one(A,`select admin_stats($1)`,[p])).error,(await one(A,`select admin_reports($1)`,[p])).error,await one(A,`select admin_moderate($1,$2,'keep')`,[p,mid]))}
  ok('every sample phrase written in the schema files is refused on all three functions',[samples.includes('ここに合言葉'),got.length>=18,[...new Set(got)]],[true,true,['bad_pass']]);
  await db.exec(`reset role; update admin_config set pass_hash='h:secret'; delete from admin_attempts`);
  const lines=[...txt.matchAll(/^-- +(select public\._set_admin_pass\(.*\);)$/gm)].map(m=>m[1]);
  const set=async q=>{try{return Object.values((await db.query(q)).rows[0])[0]}catch(e){return e.message.startsWith('合言葉は変わっていません')?'refused':e.message}};
  const res=[];for(const q of lines)res.push(await set(q));
  ok('the owner line copied without changing it stops with a Japanese error',[lines.length,[...new Set(res)]],[2,['refused']]);
  const weak=[];for(const p of['','みじかい','12345678901234567890','ああああああああああああああああ','focusfamily2026focusfamily','合言葉合言葉合言葉合言葉合言葉','ねこ2026120120261201'])weak.push(await set(`select public._set_admin_pass('${p}')`));
  ok('a short or easy phrase cannot be set, and the old one stays',[[...new Set(weak)],(await row('select pass_hash from admin_config')).pass_hash],[['refused'],'h:secret']);
  /* the race: strangers win every look at a short phrase. A long one must not depend on that at all. */
  const L='むらさき きりん 毛布 taiyaki',old=(await one('',`select admin_stats('secret')`));
  ok('a short phrase still works and the answer says it is short',[typeof old.users,old.short],['number',true]);
  ok('a long phrase can be set in one line, and it ends the old passes',[await set(`select public._set_admin_pass('${L}')`),(await one('',`select admin_reports($1)`,[old.session])).error,(await one('',`select admin_reports('secret')`)).error],['合言葉を変えました','bad_pass','bad_pass']);
  const shut=()=>db.exec(`reset role; delete from admin_attempts; insert into admin_attempts(at) select clock_timestamp()+interval '1 hour' from generate_series(1,6)`);
  await shut();const st=await one('',`select admin_stats($1)`,[L]);
  ok('while strangers keep the gate shut, the long phrase gets in at the first try on all three functions',[(await one('',`select admin_stats('junk')`)).retry,typeof st.users,st.short===undefined,Array.isArray((await one('',`select admin_reports($1)`,[L])).reports),await one('',`select admin_moderate($1,$2,'keep')`,[L,mid])],[true,'number',true,true,'ok']);
  await db.exec(`reset role; delete from admin_attempts`);const odd=[];
  for(let i=0;i<200;i++){const w=await one('',`select admin_stats($1)`,['a long wrong guess '+i]);if(w.error!=='bad_pass'||w.retry)odd.push(w)}
  await one('',`select admin_stats($1)`,['tok:'+'0'.repeat(64)]);await one('',`select admin_stats($1)`,['x'.repeat(5000)]);
  ok('long wrong guesses are refused, leave nothing behind and slow nobody down',[odd,(await row('select count(*)::int n from admin_attempts')).n,typeof (await one('',`select admin_stats($1)`,[L])).users],[[],0,'number']);
  await shut();const tk=(await row('select public._admin_session() t')).t;
  ok('the way in written in the header (a pass made in the SQL Editor) works while the gate is shut, also with spaces around it',[typeof (await one('',`select admin_stats($1)`,[tk])).users,Array.isArray((await one('',`select admin_reports($1)`,[' '+tk+'\n'])).reports)],['number',true]);
  ok('nobody but the SQL Editor can set the phrase',[await tryAs(A,`select _set_admin_pass('${L}!')`),await tryAs('',`select _set_admin_pass('${L}!')`)],['refused','refused']);
  await db.exec(`reset role; delete from admin_attempts; delete from admin_sessions; update admin_config set pass_hash='h:secret'`)}
/* skeptic round 3: one account that reports 100 newer messages must not push a real report out of the operator's list */
{const ex=(await row(`select coalesce(max(id),0) m from room_messages`)).m;await db.exec('reset role');
  const real=(await row(`insert into room_messages(room_id,user_id,kind,body) values ('grand-1','${B}','text','ほんとうに困る発言') returning id`)).id;
  await db.exec(`insert into message_reports(message_id,reporter,reason,counted) values (${real},'${A}','x',true),(${real},'${C}','x',true);
    insert into room_messages(room_id,user_id,kind,body) select 'grand-1','${B}','text','ざつおん'||g from generate_series(1,120) g;
    insert into message_reports(message_id,reporter,reason,counted) select id,'${T}','x',false from room_messages where id>${real}`);
  const rs=(await one('',`select admin_reports('secret')`)).reports;
  const at=rs.findIndex(x=>x.id===real),junk=rs.findIndex(x=>/^ざつおん/.test(x.body));
  ok('a real report stays above 120 junk reports in the list, with the number that counted',[rs.length,at>=0&&at<junk,rs[at]?.n,rs[at]?.counted,rs[junk]?.counted],[100,true,2,2,0]);
  await db.exec(`reset role; delete from message_reports where message_id>${ex}; delete from room_messages where id>${ex}; delete from admin_sessions; delete from admin_attempts`)}
/* skeptic round 2: anybody can call these functions with the public key, so wrong guesses must never shut the operator out.
   This is the old, short kind of phrase (under 15 letters). After 5 wrong guesses in 15 minutes a guess is looked at only when the newest wrong one is more than 3 seconds old; the right password then always gets in. */
const adm=async(fn,p,extra='')=>one('',`select ${fn}($1${extra})`,[p]),misses=async()=>(await row('select count(*)::int n from admin_attempts')).n;
for(let i=0;i<5;i++)await adm('admin_reports','junk'+i);
await db.exec(`reset role; update admin_attempts set at=clock_timestamp()+interval '1 hour'`);   /* "a wrong guess a moment ago", whatever the speed of this machine */
{const w=await adm('admin_stats','secret');
  ok('right after wrong guesses the answer is "try again in a moment", not a lock',[w.error,w.retry,(await adm('admin_reports','secret')).error,await adm('admin_moderate','secret',`,${mid},'keep'`)],['bad_pass',true,'bad_pass','bad_pass'])}
{const before=await misses();for(let i=0;i<50;i++)await adm('admin_stats','flood'+i);
  ok('guesses made during the pause are not looked at and add nothing',await misses()-before,0)}
await db.exec(`reset role; update admin_attempts set at=clock_timestamp()-interval '4 seconds'`);
ok('5 wrong guesses by a stranger do not keep the right password out (3 seconds later it works, on all three functions)',[typeof (await adm('admin_stats','secret')).users,Array.isArray((await adm('admin_reports','secret')).reports),await adm('admin_moderate','secret',`,${mid},'keep'`)],['number',true,'ok']);
{const before=await misses();await adm('admin_stats','guess1');const mid1=await misses();
  await db.exec(`reset role; update admin_attempts set at=clock_timestamp()+interval '1 hour' where id=(select max(id) from admin_attempts)`);
  await adm('admin_stats','guess2');await adm('admin_reports','guess3');
  ok('at most one wrong guess is looked at every 3 seconds',[mid1-before,await misses()-mid1],[1,0])}
await db.exec(`reset role; update admin_attempts set at=clock_timestamp()-interval '4 seconds'`);
{const w3=await adm('admin_stats','guess5');ok('…wrong and looked at: no "try again" flag',[w3.error,w3.retry===undefined],['bad_pass',true])}
/* a 12-hour pass: once in, the operator screens keep working while a stranger keeps guessing */
await db.exec(`reset role; update admin_attempts set at=clock_timestamp()-interval '4 seconds'`);
{const st=await adm('admin_stats','secret'),tk=st.session;
  ok('the right password also hands out a 12-hour pass',/^tok:[0-9a-f]{64}$/.test(tk||''),true);
  await db.exec(`reset role; insert into admin_attempts(at) select clock_timestamp()+interval '1 hour' from generate_series(1,5)`);
  const viaTok=await adm('admin_stats',tk);
  ok('with the pass all three functions work even while guesses are not being looked at',[typeof viaTok.users,viaTok.session===undefined,Array.isArray((await adm('admin_reports',tk)).reports),await adm('admin_moderate',tk,`,${mid},'keep'`),(await adm('admin_stats','secret')).retry],['number',true,true,'ok',true]);
  ok('the pass is not kept in readable form, a made-up one is refused, and trying one adds no session',[(await row('select count(*)::int n from admin_sessions where token_hash=$1',[tk])).n,(await adm('admin_reports','tok:'+'0'.repeat(64))).error,(await row('select count(*)::int n from admin_sessions')).n<=20],[0,'bad_pass',true]);
  await db.exec(`reset role; delete from admin_attempts; update admin_config set pass_hash='h:changed'`);
  ok('changing the password ends every pass handed out under the old one',[(await adm('admin_reports',tk)).error,typeof (await adm('admin_stats','changed')).users],['bad_pass','number']);
  await db.exec(`reset role; delete from admin_attempts; update admin_config set pass_hash='h:secret'`);
  ok('…(the pass works again only because the test puts the old password back)',Array.isArray((await adm('admin_reports',tk)).reports),true);
  await db.exec(`reset role; update admin_sessions set expires_at=now()-interval '1 minute'`);
  ok('the pass stops working after 12 hours',(await adm('admin_reports',tk)).error,'bad_pass');
  await db.exec(`reset role; delete from admin_attempts`);
  for(let i=0;i<25;i++)await adm('admin_stats','secret');
  ok('at most 20 passes are alive at once',(await row('select count(*)::int n from admin_sessions')).n,20)}
await db.exec(`reset role; update admin_attempts set at=clock_timestamp()-interval '16 minutes'`);
{const before=await misses();for(let i=0;i<4;i++)await adm('admin_stats','slow'+i);ok('fewer than 5 wrong guesses in 15 minutes: every guess is looked at',await misses()-before,4);
  ok('…and the right password works at once',typeof (await adm('admin_stats','secret')).users,'number')}
await db.exec(`reset role; delete from admin_attempts`);
ok('the password check no longer sleeps',(await row(`select count(*)::int n from pg_proc where proname in ('_admin_ok','admin_stats') and prosrc like '%pg_sleep%'`)).n,0);
/* safety-20: between strangers only stamps; written words reach accepted friends and members of the same invitation-code group who are seated in this room */
{const sw=v=>db.exec(`reset role; update app_settings set value='${v}' where key='room_text'`),wait=()=>db.exec(`reset role; update room_messages set created_at=created_at-interval '10 seconds'`);
  const[P1,P2,P3,P4,P5,K]=[await mk(801,1),await mk(802,1),await mk(803,1),await mk(804,1),await mk(805,1),await mk(806)];
  await one(K,`select set_chat_age('${Y-10}-01')`);
  const nm={[P1]:'いち',[P2]:'に',[P3]:'さん',[P4]:'よん',[P5]:'ご',[K]:'ちび'},hd={};
  for(const u in nm)hd[u]=(await one(u,`select my_profile('${nm[u]}','#112233','')`)).handle;
  const fr=async(x,y)=>{if(M13)await one(x,`select open_link($1,$2)`,[hd[y],(await one(y,'select my_link()')).key]);await one(x,`select request_friend('${hd[y]}')`);return one(y,`select respond_friend('${hd[x]}',true)`)};
  const sit=async(u,seat,room='obs-1')=>one(u,`select claim_seat('${room}',${seat},false,'x','#112233')`);
  await db.exec(`reset role; delete from seat_claims where room_id='obs-1'`);
  const free=(await (async()=>{await db.exec('reset role');return(await db.query(`select seat from (select generate_series(0,40) seat) g where not exists (select 1 from seat_claims where room_id='obs-1' and seat=g.seat) order by seat`)).rows})()).map(r=>r.seat).filter(x=>x%2===0);
  /* like the app: words go to the readers that chat_scope has just named */
  const text=(u,body,to)=>one(u,`select send_room_text('obs-1',$1,$2)`,[body,to]);
  const say=async(u,body,kind='text')=>{await wait();return kind==='text'?text(u,body,(await scope(u)).to):one(u,`select send_room_message('obs-1','${kind}',$1)`,[body])};
  const sees=async u=>(await as(u,`select body from room_messages_since('obs-1',0) order by id`)).map(r=>r.body),scope=u=>one(u,`select chat_scope('obs-1')`);
  const none={text:false,n:0,names:[]},same=(x,y)=>[x.text,x.n,x.names,x.all??null].join('|')===[y.text,y.n,y.names,y.all??null].join('|');
  ok("in 'all' the scope says so",same(await (async()=>{await sit(P1,free[0]);return scope(P1)})(),{text:true,n:0,names:[],all:true}),true);
  await sw('friends');
  ok('alone in the room: no words',[same(await scope(P1),none),await say(P1,'だれかいる？')],[true,'no_friend']);
  await sit(P2,free[1]);await sit(P3,free[2]);
  ok('strangers in the room: no words, nothing stored',[same(await scope(P1),none),await say(P1,'はじめまして'),(await row(`select count(*)::int n from room_messages where user_id='${P1}'`)).n],[true,'no_friend',0]);
  ok('the other answers stay as they were and come first',[await say(P1,'https://x.example'),await one(P1,`select send_room_message('obs-1','stamp','hello')`),await one(P1,`select send_room_text('grand-1','やあ','{}')`),await text(K,'やあ',[])],['ng','invalid','not_seated','age']);
  ok('stamps reach everybody',[await say(P1,'s1','stamp'),await sees(P2),await sees(P3)],['ok',['s1'],['s1']]);
  ok('stamps s1 to s12, nothing else',[await say(P1,'s12','stamp'),await say(P1,'s13','stamp'),await say(P1,'s0','stamp'),await say(P1,'s1x','stamp')],['ok','invalid','invalid','invalid']);
  ok('a request alone does not make somebody known',[await one(P1,`select request_friend('${hd[P2]}')`),same(await scope(P1),none),await say(P1,'やあ')],['sent',true,'no_friend']);
  await one(P2,`select respond_friend('${hd[P1]}',true)`);
  ok('a friend in the room: words and the name of the reader',[same(await scope(P1),{text:true,n:1,names:['に']}),same(await scope(P2),{text:true,n:1,names:['いち']}),same(await scope(P3),none)],[true,true,true]);
  ok('the friend reads it, the third student in the room does not',[await say(P1,'数学の宿題終わった'),(await sees(P1)).at(-1),(await sees(P2)).at(-1),await sees(P3)],['ok','数学の宿題終わった','数学の宿題終わった',['s1','s12']]);
  const last=async()=>(await row('select max(id) id from room_messages')).id,m1=await last();
  ok('a message that was never shown to somebody is like one that does not exist: no report, no trace',[await one(P3,`select report_message($1,'x')`,[m1]),await one(P3,`select report_message(999999999,'x')`),await one(P3,`select report_message($1,'x')`,[m1]),(await row('select count(*)::int n from message_reports where message_id=$1',[m1])).n],['no','no','no',0]);
  ok('the friend can report it',[await one(P2,`select report_message($1,'x')`,[m1]),await one(P2,`select report_message($1,'x')`,[m1])],['ok','already']);
  /* groups */
  const g1=await one(P1,`select create_group('よるの勉強','exam',false)`),g2=await one(P1,`select create_group('みんなの勉強','exam',true)`);
  const g2id=(await row(`select id from groups where code='${g2.code}'`)).id;
  ok('P3 joins the public group',await one(P3,`select join_group(${g2id},null)`)!=null,true);
  ok('members of a public group stay strangers',[(await row(`select count(*)::int n from group_members where group_id=${g2id} and user_id='${P3}'`)).n,same(await scope(P3),none),(await sees(P3)).includes('数学の宿題終わった')],[1,true,false]);
  await one(P3,`select join_group(null,'${g1.code}')`);
  ok('members of the same invitation-code group are known',[same(await scope(P3),{text:true,n:1,names:['いち']}),same(await scope(P1),{text:true,n:2,names:['に','さん']}),await say(P3,'グループからこんにちは'),(await sees(P1)).at(-1),(await sees(P2)).includes('グループからこんにちは')],[true,true,'ok','グループからこんにちは',false]);
  /* the friend leaves the room; a seat without a sign of life for 90 seconds does not count either */
  await one(P3,`select leave_seat()`);await one(P2,`select leave_seat()`);
  ok('friends who left the room do not count',[same(await scope(P1),none),await say(P1,'まだいる？')],[true,'no_friend']);
  await sit(P2,free[1]);await db.exec(`reset role; update seat_claims set updated_at=now()-interval '2 minutes' where user_id='${P2}'`);
  ok('a friend whose seat is older than 90 seconds does not count',[same(await scope(P1),none),await say(P1,'まだいる？')],[true,'no_friend']);
  await fresh();
  ok('chat_scope answers only somebody seated in that room',[same(await one(P1,`select chat_scope('grand-1')`),none),same(await scope(P4),none),same(await one(P1,`select chat_scope(null)`),none)],[true,true,true]);
  /* a friend under 13 or suspended is not a reader */
  await fr(P4,K);await sit(P4,free[3]);await sit(K,free[4]);
  ok('a friend under 13 is not a reader and reads nothing',[same(await scope(P4),none),await say(P4,'やあ'),await sees(K),same(await scope(K),none)],[true,'no_friend',[],true]);
  await fr(P4,P5);await sit(P5,free[5]);ok('a friend of 13 or over is',same(await scope(P4),{text:true,n:1,names:['ご']}),true);
  await db.exec(`reset role; update chat_members set banned_until=now()+interval '1 day' where user_id='${P5}'`);
  ok('a suspended friend is not a reader',[same(await scope(P4),none),await say(P4,'やあ'),same(await scope(P5),none)],[true,'no_friend',true]);
  /* ending a friendship or blocking ends it at once, in both directions; words already received can still be reported */
  await say(P1,'さいごの文字');const m2x=await last();
  ok('the friend reads the last words',(await sees(P2)).at(-1),'さいごの文字');
  await one(P1,`select block_user('${hd[P2]}')`);
  ok('a block ends words and stamps in both directions',[same(await scope(P1),none),same(await scope(P2),none),await say(P2,'おーい'),await sees(P2),(await sees(P1)).includes('おーい')],[true,true,'no_friend',[],false]);
  ok('words that were shown to somebody can be reported after the author blocked them',[await one(P2,`select report_message($1,'x')`,[m2x]),await one(P3,`select report_message($1,'x')`,[m2x])],['ok','no']);
  await sit(P3,free[2]);await one(P3,`select block_user('${hd[P1]}')`);
  ok('a block wins over a common group',[same(await scope(P1),none),same(await scope(P3),none)],[true,true]);
  /* more than five known readers: five names and the number */
  await db.exec(`reset role; delete from seat_claims where room_id='obs-1' and user_id in ('${P1}','${K}')`);
  {const F=[];for(let i=0;i<6;i++){const u=await mk(820+i,1);hd[u]=(await one(u,`select my_profile('友${i}','#112233','')`)).handle;await fr(u,P5);await sit(u,[free[0],free[4],free[6],free[7],free[8],free[9]][i]);F.push(u)}
    await db.exec(`reset role; update chat_members set banned_until=null where user_id='${P5}'; delete from friendships where '${P4}' in (a,b)`);
    ok('five names at most, and the number',same(await scope(P5),{text:true,n:6,names:['友0','友1','友2','友3','友4']}),true)}
  /* the readers on the panel and nobody else (new people of their own, in a room of their own) */
  {const room='obs-1',L={};await db.exec(`reset role; delete from seat_claims where room_id='obs-1'`);
    for(const[i,k]of['A','B','C','D'].entries()){const u=await mk(840+i,1);hd[u]=(await one(u,`select my_profile('名${k}','#112233','')`)).handle;L[k]=u}
    const texts=async u=>(await as(u,`select body from room_messages_since('obs-1',0) where kind='text' order by id`)).map(r=>r.body);
    await fr(L.A,L.B);await fr(L.A,L.C);await sit(L.A,free[0]);await sit(L.B,free[1]);
    const to=(await scope(L.A)).to;await sit(L.C,free[2]);await wait();
    ok('a friend who sits down after the names were shown does not read what was typed for the others',[to.length,await text(L.A,'ないしょの話',to),await texts(L.B),await texts(L.C)],[1,'ok',['ないしょの話'],[]]);
    const secret=await last();ok('…and cannot report it either: for them it does not exist',await one(L.C,`select report_message($1,'x')`,[secret]),'no');
    ok('with the new names it reaches both',[(await scope(L.A)).to.length,await say(L.A,'三人だね'),await texts(L.B),await texts(L.C)],[2,'ok',['ないしょの話','三人だね'],['三人だね']]);
    await wait();ok('marks that belong to somebody else, or none, reach nobody',[await text(L.A,'やあ',['abc']),await text(L.A,'やあ',[]),await text(L.A,'やあ',null),await text(L.B,'やあ',to)],Array(4).fill('no_friend'));
    await sit(L.D,free[3]);await fr(L.D,L.A);ok('somebody who becomes a friend later does not get earlier words',await texts(L.D),[]);
    await one(L.A,`select remove_friend('${hd[L.C]}')`);ok('after the friendship ended: words that were received can be reported, but not read again',[await one(L.C,`select report_message($1,'x')`,[(await row(`select id from room_messages where body='三人だね'`)).id]),await texts(L.C)],['ok',[]]);
    /* the previous app sends words through send_room_message and does not know 'no_friend' */
    await wait();ok('the previous app: words reach friends only; without one it gets an answer it can show',[await one(L.B,`select send_room_message('obs-1','text','まえのアプリから')`),(await texts(L.A)).at(-1),(await texts(L.D)).length,await one(L.C,`select send_room_message('obs-1','text','やあ')`)],['ok','まえのアプリから',0,'error']);
    /* the name beside a stamp */
    await wait();await one(L.C,`select send_room_message('obs-1','stamp','s1')`);
    const names=async u=>(await as(u,`select distinct on (user_id) user_id, name from room_messages_since('obs-1',0) order by user_id, id desc`)).map(r=>r.name).sort();
    const nameOf=async u=>{const ids=(await db.query(`select id from room_messages where user_id='${u}' and room_id='obs-1'`)).rows.map(r=>r.id);return(await as(L.A,`select name from room_messages_since('obs-1',0) where id=any($1) limit 1`,[ids]))[0].name};
    ok('a stranger’s stamp comes without the freely chosen name; friends have theirs',[await nameOf(L.C),await nameOf(L.B),(await as(L.C,`select name from room_messages_since('obs-1',0) where mine limit 1`))[0].name],['','名B','名C']);
    /* a friend who cannot read yet, and one who has switched the chat off */
    const u=await mk(850);hd[u]=(await one(u,`select my_profile('まだ','#112233','')`)).handle;await sit(u,free[4]);await fr(L.C,u);
    ok('a friend who has not answered the age question: no words, but the panel hears that somebody is there',[same(await scope(L.C),none),(await scope(L.C)).wait,(await scope(L.B)).wait??null],[true,true,null]);
    await one(u,`select set_chat_age('2008-01')`);ok('…after the answer they can read',[(await scope(L.C)).n,(await scope(L.C)).wait??null],[1,null]);
    ok('chat switched off: not named, nothing arrives; on again: back',[await one(u,`select set_chat_on(false)`),(await scope(L.C)).n,(await scope(L.C)).wait,await say(L.C,'よめるかな'),await one(u,`select set_chat_on(true)`),(await scope(L.C)).n,await one(await mk(851),`select set_chat_on(false)`)],['ok',0,true,'no_friend','ok',1,'none']);
    /* numbers tell the time, not how much others write */
    const own=async()=>(await row(`select id, floor(extract(epoch from created_at)*1000000)::bigint::text at from room_messages where user_id='${L.C}' order by id desc limit 1`));
    await db.exec(`reset role; update room_messages set created_at=created_at-interval '10 seconds'`);await one(L.C,`select send_room_message('obs-1','stamp','s2')`);const n1=await own();
    ok('the number of a message is its time (to a second), a safe whole number',[Math.abs(Number(n1.id)-Number(n1.at))<1e6,Number.isSafeInteger(Number(n1.id))],[true,true]);
    /* names, subjects and dreams change a few times a day, whichever function stores them */
    const seat=async()=>row(`select name,subject,${DREAM} from seat_claims where user_id='${L.D}'`),hb=(n,sj)=>one(L.D,`select heartbeat('focus',$1,now(),false,$2,'#112233')`,[sj,n]);
    const seen=new Set();for(const w of['きみの','ことが','すきだ','えきの','まえで','まって','いるよ']){await one(L.D,`select my_profile('${w}','#112233','')`);await hb(w,'');seen.add((await seat()).name);seen.add((await row(`select name from profiles where user_id='${L.D}'`)).name)}
    ok('at most five different names a day, on the seat and in the profile together',[seen.size<=5,(await seat()).name===(await row(`select name from profiles where user_id='${L.D}'`)).name],[true,true]);
    const back=[...seen][0];await one(L.D,`select my_profile('${back}','#112233','')`);await hb(back,'');ok('going back to a name of today is free',[(await seat()).name,(await row(`select name from profiles where user_id='${L.D}'`)).name],[back,back]);
    await one(L.D,`select claim_seat('obs-1',${free[3]},false,'べつの名','#112233')`);ok('a new seat does not get round it',(await seat()).name,back);
    const sj=new Set(),dr=new Set();for(let i=0;i<14;i++){await hb(back,'科目'+'あいうえおかきくけこさしすせ'[i]);sj.add((await seat()).subject)}for(let i=0;i<6;i++){await as(L.D,`select set_profile('夢${'あいうえおか'[i]}',1,1,1)`);dr.add((await seat()).dream)}
    ok('ten subjects and three dreams a day',[sj.size,dr.size],[10,3]);
    await db.exec(`reset role; update rate_hits set bucket=bucket-interval '1 day' where user_id='${L.D}'`);await hb('あしたの名','');ok('the next day a new name works again',(await seat()).name,'あしたの名');
    /* the operator sees the name that was used */
    const id=(await row(`select id from room_messages where body='s2' and user_id='${L.C}' order by id desc limit 1`)).id;await one(L.C,`select my_profile('かえた名','#112233','')`);await one(L.A,`select report_message($1,'x')`,[id]);
    ok('a report keeps the name at the time of sending, with the present one beside it',(({name,name_now})=>[name,name_now])((await one('',`select admin_reports('secret')`)).reports.find(r=>r.id==id)),['名C','かえた名']);
    ok('the new helpers are closed to the app',[await tryAs(L.A,`select _chat_send('${L.B}','obs-1','stamp','s1',null)`),await tryAs(L.A,`select * from _chat_rows('${L.B}','obs-1',0)`),await tryAs(L.A,`select _chat_key('${L.A}','${L.B}')`),await tryAs(L.A,`select _label_ok('${L.B}','nm','x',5)`),await tryAs('',`select send_room_text('obs-1','x','{}')`),await tryAs('',`select set_chat_on(false)`)],Array(6).fill('refused'));
    await db.exec(`reset role; delete from seat_claims where room_id='obs-1'`);await sit(P4,free[3]);await sit(P5,free[5]);await sit(P3,free[2]);await sit(N(820),free[0]);
  }
  /* the switch */
  await sw('all');ok("switch 'all': everybody in the room reads words again, a block still wins",[await say(P4,'みんなこんにちは'),(await sees(P5)).at(-1),(await scope(P4)).all,(await one(P1,`select leave_seat()`),await one(N(820),`select leave_seat()`),await sit(P1,free[0]),await say(P1,'きこえる？')),(await sees(P5)).at(-1),(await sees(P3)).includes('きこえる？')],['ok','みんなこんにちは',true,'ok','きこえる？',false]);
  await again11();
  ok('running schema11.sql again keeps the choice of the operator',(await row(`select value from app_settings where key='room_text'`)).value,'all');
  await sw('friends');ok("back to 'friends': the words of strangers are gone from the answer",(await sees(P5)).filter(x=>!/^s\d+$/.test(x)),[]);
  ok('a mistyped value is refused',await sw('everyone').then(()=>'stored',()=>'refused'),'refused');
  ok('the setting and the helpers are closed to the app',[await tryAs(P1,'select * from app_settings'),await tryAs(P1,`update app_settings set value='all' returning 1`),await tryAs('','select * from app_settings'),await tryAs(P1,`select _chat_known('${P1}','${P2}')`),await tryAs(P1,`select _chat_visible('${P1}','${P2}','text')`),await tryAs(P1,`select _chat_readers('${P1}','obs-1')`),await tryAs('',`select chat_scope('obs-1')`),await tryAs('',`select send_room_message('obs-1','stamp','s1')`)],Array(8).fill('refused'));
}
/* tables closed: every check below runs as the role the app uses (authenticated) or as a visitor (anon), with Supabase's default privileges */
await db.exec(`reset role; insert into chat_words(word) values ('試しの言葉'); insert into seat_visits(user_id,room_id) values ('${A}','grand-1') on conflict do nothing; insert into admin_attempts default values`);
ok('own profile row cannot be read directly (RLS)',await tryAs(A,'select * from profiles'),0);
ok('chat tables cannot be read directly',[await tryAs(A,'select * from room_messages'),await tryAs(A,'select * from message_reports'),await tryAs(A,'select * from chat_members'),await tryAs('','select * from chat_members')],[0,0,0,0]);
ok('schema11 tables are closed to the app',[await tryAs(A,'select * from rate_hits'),await tryAs(A,'select * from chat_words'),await tryAs(A,'select * from seat_visits'),await tryAs(A,'select * from admin_attempts'),await tryAs(A,'select * from friend_declines'),await tryAs(A,'select * from schema_done'),await tryAs(A,'select * from admin_config'),await tryAs('','select * from admin_sessions')].map(r=>r===0||r==='refused'),[true,true,true,true,true,true,true,true]);
ok('the app cannot write reports, visits, words or seats directly',[await tryAs(A,`insert into message_reports(message_id,reporter,reason,counted) values (${mid},'${A}','x',true)`),await tryAs(A,`insert into seat_visits(user_id,room_id) values ('${A}','obs-1')`),await tryAs(A,`insert into chat_words(word) values ('ことば')`),await tryAs(A,`update seat_claims set room_id='obs-1' where user_id='${A}' returning 1`),await tryAs(A,`update chat_members set created_at=now()-interval '9 days' where user_id='${A}' returning 1`),await tryAs(A,`delete from admin_attempts returning 1`)].map(r=>r===0||r==='refused'),[true,true,true,true,true,true]);
ok('study records: only your own, no changing or deleting afterwards',[await tryAs(A,`insert into sessions(id,user_id,started_at,ended_at,minutes) values ('zz','${B}',now()-interval '5 minutes',now(),5)`),await tryAs(A,`update sessions set minutes=600 returning 1`),await tryAs(A,`delete from sessions returning 1`),await tryAs(A,`select * from sessions where user_id<>'${A}'`),await tryAs('',`insert into sessions(id,user_id,started_at,ended_at,minutes) values ('zz','${B}',now()-interval '5 minutes',now(),5)`)].map(r=>r===0||r==='refused'),[true,true,true,true,true]);
ok('helper functions cannot be called by the app',[await tryAs(A,`select _chat_why('a')`),await tryAs(A,`select _rate('${A}','x',1,60)`),await tryAs(A,`select _admin_check('secret')`),await tryAs(A,`select _admin_ok('secret')`),await tryAs('',`select _admin_session()`),await tryAs(A,`select _clean_saved_text()`),await tryAs(A,`select _was_in_room('${A}','grand-1')`)],['refused','refused','refused','refused','refused','refused','refused']);
ok('visitors (anon) are locked out of the app functions',[await tryAs('',`select find_user('aoi')`),await tryAs('',`select room_messages_since('grand-1',0)`),await tryAs('',`select my_groups()`),await tryAs('',`select text_ok('a')`),await tryAs('',`select report_message(${mid},'x')`),await tryAs('',`select set_handle('abc')`),await tryAs('',`select friends_month()`)],['refused','refused','refused','refused','refused','refused','refused']);
/* ================= schema12 ================= seats that hold, one call for everything, only the own room is visible */
await again12();   /* a test above ran schema11.sql alone; the rule is: schema12.sql again afterwards */
{const U=n=>`00000000-0000-0000-0012-${String(n).padStart(12,'0')}`;let un=0;
  const mk=async(nick,adult=true)=>{const u=U(++un);await db.query('insert into auth.users values ($1)',[u]);const h='t12_'+un;await one(u,`select my_profile($1,'#112233','JP')`,[nick]);await one(u,`select set_handle($1)`,[h]);if(adult)await one(u,`select set_chat_age('2008-04')`);return{u,h,nick}};
  const args=a=>Object.keys(a).map((k,i)=>`p_${k}=>$${i+1}`).join(','),call=(who,fn,a={})=>one(who.u,`select ${fn}(${args(a)})`,Object.values(a));
  const tick=(who,a={})=>call(who,'tick',a),enter=(who,a)=>call(who,'enter_room',{name:who.nick,color:'#112233',...a});
  /* lets time pass for one person's seat: every time stored in the row moves back */
  const wait=(who,min)=>db.query(`update seat_claims set updated_at=updated_at-make_interval(secs=>$2),since=since-make_interval(secs=>$2),until_at=until_at-make_interval(secs=>$2) where user_id=$1`,[who.u,min*60]);
  const seatOf=who=>row(`select room_id,seat,phase,solo,expires_at>now() live from seat_claims where user_id=$1`,[who.u]);
  const sweepNow=()=>db.exec(`reset role; update server_state set at='epoch'`);
  await db.exec(`reset role; delete from seat_claims; delete from room_now; delete from room_days`);await sweepNow();
  const a=await mk('えい'),b=await mk('びい'),c=await mk('しい'),d=await mk('でぃい');

  /* entering */
  const ea=await enter(a,{map:'cafe',seat:3});ok('enter a room and sit in one call',[ea.res,ea.room,ea.n,ea.seat,ea.solo,ea.moved],['ok','cafe-1',1,3,false,false]);
  const eb=await enter(b,{map:'cafe',seat:3});ok('a seat that is taken: the next free one of the same kind',[eb.res,eb.seat,eb.moved],['ok',2,true]);
  ok('enter without a seat',await enter(c,{map:'cafe'}),{n:1,res:'ok',room:'cafe-1',moved:false});
  ok('unknown place, a number too far (goes to an open room)',[(await enter(d,{map:'moon'})).res,(({res,room,note})=>[res,room,note])(await enter(d,{map:'cafe',n:9}))],['unknown_map',['ok','cafe-1','too_far']]);
  ok('entering again keeps room and seat',(({room,seat})=>[room,seat])(await enter(a,{map:'cafe'})),['cafe-1',3]);
  {const r=await enter(d,{map:'cafe',seat:0,solo:true});ok('a solo card where a neighbour is free',[r.seat,r.solo],[0,true]);
    ok('the seat next to a solo card is refused; entering moves on to the next one',[await one(c.u,`select claim_seat('cafe-1',1,false,'しい','#112233')`),(await enter(c,{map:'cafe',seat:1})).seat],['blocked',4]);
    await one(c.u,'select leave_seat()');await one(d.u,'select leave_seat()')}

  /* the lease */
  await wait(b,0);let t=await tick(a,{room:'cafe-1',rev:0,phase:'focus',subject:'数学',ago:0,left:1500});
  ok('tick: own seat and the people of the room',[t.res,t.room,t.seat,t.solo,t.all,t.seats,t.people.map(p=>[p.seat,p.name,p.phase,p.cc])],['ok','cafe-1',3,false,true,[2],[[2,'びい','idle','JP']]]);
  ok('no permanent id in the answer',[JSON.stringify(t).includes(b.u),JSON.stringify(t).includes(b.h),/^[0-9a-f]{12}$/.test(t.people[0].t)],[false,false,true]);
  await wait(a,25);await sweepNow();
  t=await tick(b,{room:'cafe-1',rev:0});ok('phone locked for 25 minutes: others still see the person focusing',t.people.map(p=>[p.seat,p.phase,p.subject,Math.round((p.until-t.now)/60e3),Math.round((t.now-p.since)/60e3)]),[[3,'focus','数学',0,25]]);
  ok('…the seat cannot be taken',await one(b.u,`select claim_seat('cafe-1',3,false,'びい','#112233')`),'taken');
  ok('…and the friends list agrees',await (async()=>{await one(b.u,`select request_friend($1)`,[a.h]);await one(a.u,`select respond_friend($1,true)`,[b.h]);return(await as(b.u,`select map_id,phase from list_friends()`))[0]})(),{map_id:'cafe',phase:'focus'});
  t=await tick(a,{room:'cafe-1',rev:0,phase:'idle'});ok('coming back and ending normally: same seat',[t.res,t.seat,(await seatOf(a)).phase],['ok',3,'idle']);
  await tick(a,{room:'cafe-1',phase:'focus',ago:0,left:1500});await wait(a,28);await sweepNow();
  t=await tick(b,{room:'cafe-1',rev:0});ok('3 minutes after the planned end the seat is free and tidied away',[t.seats,(t.people||[]).length,await seatOf(a)],[[],0,undefined]);
  ok('…the person learns it with the next call',(({res,room,seat})=>[res,room,seat])(await tick(a,{room:'cafe-1',phase:'idle'})),['no_seat','cafe-1',undefined]);
  await enter(a,{map:'cafe',seat:3});
  const lease=async(o,ms='min')=>{await tick(a,{room:'cafe-1',...o});return Math.round((await row(`select extract(epoch from until_at-now())/60 m from seat_claims where user_id=$1`,[a.u])).m)};
  ok('longest leases in minutes: planned, stopwatch, break, pause, wait',[await lease({phase:'focus',ago:0,left:99999}),await lease({phase:'exam',ago:0,left:3000}),await lease({phase:'idle'}),await lease({phase:'focus',ago:0}),await lease({phase:'break',left:99999}),await lease({phase:'paused',left:99999}),await lease({phase:'wait',left:99999})],[240,50,0,60,60,10,35]);
  await tick(a,{room:'cafe-1',phase:'focus',ago:0});await wait(a,20);ok('stopwatch: the hour is renewed on contact',await lease({phase:'focus',ago:1200}),60);
  ok('ending gives the long lease back at once',await (async()=>{await tick(a,{room:'cafe-1',phase:'idle'});await wait(a,2);return(await seatOf(a)).live})(),false);
  ok('an unknown state is ignored',await (async()=>{await tick(a,{room:'cafe-1',phase:'flying'});return(await seatOf(a)).phase})(),'idle');
  ok('a late contact brings the seat back while nobody tidied it',(await seatOf(a)).live,true);
  /* old heartbeat: 90 seconds, as the older app expects */
  ok('the older app: heartbeat still answers and holds 90 seconds',[await one(a.u,`select heartbeat('focus','英語',now(),false,'えい','#112233')`),await (async()=>{await wait(a,2);return(await seatOf(a)).live})()],['ok',false]);
  ok('…a pause or break without a start time stays without one',[await one(a.u,`select heartbeat('break','',null,false,'えい','#112233')`),(await row('select since from seat_claims where user_id=$1',[a.u])).since],['ok',null]);

  /* only what changed */
  await tick(a,{room:'cafe-1',phase:'idle'});t=await tick(b,{room:'cafe-1',rev:0});let rev=t.rev;
  t=await tick(b,{room:'cafe-1',rev});ok('nothing new: no people in the answer, only the taken seats',[t.people,t.all,t.seats,t.rev===rev,JSON.stringify(t).length<150],[undefined,undefined,[3],true,true]);
  await tick(a,{room:'cafe-1',phase:'idle'});await db.query(`update seat_claims set updated_at=now()-interval '20 seconds' where user_id=$1`,[a.u]);await tick(a,{room:'cafe-1',phase:'idle'});
  ok('keeping alive is not a change',(await tick(b,{room:'cafe-1',rev})).people,undefined);
  await tick(a,{room:'cafe-1',phase:'focus',ago:0,left:1500});t=await tick(b,{room:'cafe-1',rev});ok('a start is',[t.people.length,t.people[0].phase,t.rev>rev],[1,'focus',true]);rev=t.rev;
  await wait(a,1);await tick(b,{room:'cafe-1',rev}).then(x=>rev=x.rev);await tick(a,{room:'cafe-1',phase:'focus',ago:61,left:1439});ok('a second of delay in the planned end is not',(await tick(b,{room:'cafe-1',rev})).people,undefined);
  ok('a friend is marked',(await tick(b,{room:'cafe-1',rev:0})).people[0].friend,true);
  ok('a subject the filter refuses keeps the one before',await (async()=>{await tick(a,{room:'cafe-1',subject:'国語'});await tick(a,{room:'cafe-1',subject:'LINE交換しよ',name:'死ね'});return row('select subject,name from seat_claims where user_id=$1',[a.u])})(),{subject:'国語',name:'えい'});

  /* who may look where */
  ok('another room is not shown',await tick(d,{room:'obs-1',rev:0}).then(x=>[x.res,x.room,x.people,x.seats]),['elsewhere','cafe-1',undefined,undefined]);
  const e=await mk('いい');ok('nobody who has not entered sees people',await tick(e,{room:'cafe-1',rev:0}).then(x=>[x.res,x.room,x.people,x.seats]),['no_room',undefined,undefined,undefined]);
  ok('in the town: only gifts and requests, the seat is not touched',Object.keys(await tick(a)).sort(),['now','req','res']);
  ok('a second device in another room does not disturb the first seat',[(await tick(a,{room:'obs-1',phase:'idle'})).res,(await seatOf(a)).phase],['elsewhere','focus']);
  {const f=await mk('えふ');let r;for(let i=0;i<61;i++)r=await enter(f,{map:i%2?'obs':'wa'});ok('60 changes of room an hour',[r.res,await one(f.u,`select claim_seat('cafe-1',9,false,'','#112233')`)],['limit','limit'])}

  /* a second screen of the same account walks into a room without asking for a seat: a session keeps its seat, an idle seat is given back as before */
  {const g=await mk('じい'),keep=async()=>(({room_id,seat,phase,live})=>[room_id,seat,phase,live])(await seatOf(g));await enter(g,{map:'wa',seat:7});await tick(g,{room:'wa-1',phase:'focus',ago:0,left:1500});await wait(g,20);
    ok('walking in without a seat leaves the seat of a running session alone: same room, other place',[await enter(g,{map:'wa'}),await enter(g,{map:'wa',n:2}),await enter(g,{map:'obs'}),await keep()],[...Array(3).fill({res:'elsewhere',room:'wa-1'}),['wa-1',7,'focus',true]]);
    await tick(g,{room:'wa-1',phase:'break',left:300});ok('…also during a break',[(await enter(g,{map:'obs'})).res,await keep()],['elsewhere',['wa-1',7,'break',true]]);
    ok('…a seat that is asked for: the session moves there',[(({res,room,seat})=>[res,room,seat])(await enter(g,{map:'wa',seat:9})),await keep()],[['ok','wa-1',9],['wa-1',9,'break',true]]);
    ok('tick from another room says where the seat is',(({res,room,seat})=>[res,room,seat])(await tick(g,{room:'obs-1'})),['elsewhere','wa-1',9]);
    await tick(g,{room:'wa-1',phase:'idle'});ok('…an idle seat is given back',[(await enter(g,{map:'obs'})).res,await seatOf(g)],['ok',undefined]);
    ok('…somebody who only stands elsewhere has no seat in the answer',(({res,seat})=>[res,seat])(await tick(g,{room:'wa-1'})),['elsewhere',undefined]);await db.query('delete from auth.users where id=$1',[g.u]);await db.query(`delete from room_days where map_id='wa'`)}

  /* card, gift, block: by the token of the room */
  t=await tick(b,{room:'cafe-1',rev:0});const ta=t.people.find(p=>p.seat===3).t;await as(a.u,`select set_profile('医者になる',3,12.5,20)`);
  ok('card',await call(b,'seat_card',{tok:ta}),{t:ta,cc:'JP',name:'えい',asked:false,color:'#112233',dream:'医者になる',hours:12.5,music:'',nsess:20,friend:true,handle:a.h,streak:3});
  ok('card: not from outside, not for a made-up token',[await call(e,'seat_card',{tok:ta}),await call(b,'seat_card',{tok:'ffffffffffff'})],[null,null]);
  ok('gift by token, once a day, not from outside',[await call(b,'gift_to',{tok:ta}),await call(b,'gift_to',{tok:ta}),await call(e,'gift_to',{tok:ta})],['ok','limit','no']);
  t=await tick(a,{});ok('gift arrives',t.gifts.map(g=>g.name),['びい']);ok('…again until the app says it has it',(await tick(a,{})).gifts.length,1);
  const g0=t.gifts[0].id;ok('…then no more',[(await tick(a,{gift:g0})).gifts,(await tick(a,{})).gifts],[undefined,undefined]);
  await one(e.u,`select request_friend($1)`,[a.h]);ok('waiting requests are counted',[(await tick(a,{})).req,(await tick(e,{})).req],[1,0]);

  /* chat */
  await one(a.u,`select send_room_message('cafe-1','text','がんばろう')`);
  t=await tick(b,{room:'cafe-1',rev:0,msg:0});ok('chat comes with tick, with the token and without ids',[t.chat.map(m=>[m.body,m.name,m.t===ta,m.mine]),JSON.stringify(t.chat).includes(a.u)||JSON.stringify(t.chat).includes(a.h)],[[['がんばろう','えい',true,undefined]],false]);
  const m0=t.chat[0].id;ok('chat: nothing new, not asked for, standing, age unanswered',[(await tick(b,{room:'cafe-1',msg:m0})).chat,(await tick(b,{room:'cafe-1'})).chat,(await tick(d,{room:'cafe-1',msg:0})).chat,await (async()=>{const k=await mk('こども',false);await enter(k,{map:'cafe',seat:20});const r=(await tick(k,{room:'cafe-1',msg:0})).chat;await db.query('delete from seat_claims where user_id=$1',[k.u]);return r})()],[[],undefined,undefined,undefined]);
  await db.query(`update seat_claims set updated_at=now()-interval '2 minutes' where user_id=$1`,[b.u]);await db.query(`update seat_claims set phase='focus',until_at=now()+interval '20 minutes' where user_id=$1`,[b.u]);
  ok('a held seat without a contact in the last 90 seconds: the chat functions stay closed',[(await seatOf(b)).live,await one(b.u,`select send_room_message('cafe-1','text','やあ')`),(await as(b.u,`select * from room_messages_since('cafe-1',0)`)).length],[true,'not_seated',0]);
  ok('…the next tick is a contact',[(await tick(b,{room:'cafe-1',msg:0,phase:'idle'})).chat.length,await one(b.u,`select send_room_message('cafe-1','text','やあ')`)],[1,'ok']);

  {const z=await mk('ぜっと');await enter(z,{map:'cafe',seat:18});await one(z.u,`select send_room_message('cafe-1','stamp','s2')`);await db.query(`insert into room_messages(room_id,user_id,kind,body) values ('cafe-1',$1,'text','しらない人の文字')`,[z.u]);
    t=await tick(b,{room:'cafe-1',msg:m0});ok('chat in tick: from somebody who is not known here only stamps arrive, without the name',t.chat.filter(m=>m.t&&m.t!==ta).map(m=>[m.kind,m.body,m.name]),[['stamp','s2','']]);
    ok('…the same lines as room_messages_since',t.chat.map(m=>[m.id,m.name,m.body]),(await as(b.u,`select id,name,body from room_messages_since('cafe-1',$1)`,[m0])).reverse().map(m=>[+m.id,m.name,m.body]));
    ok('…message numbers are safe numbers for the app',t.chat.every(m=>Number.isSafeInteger(m.id)&&m.id>1e15),true);
    ok('…a text that did not arrive cannot be pointed at',await call(b,'block_by',{msg:(await row(`select id from room_messages where user_id=$1 and kind='text'`,[z.u])).id}),'none');
    /* the readers of written words: the answer of chat_scope itself, only when asked for */
    const sc=(await tick(b,{room:'cafe-1',scope:true})).scope;ok('scope in tick is the answer of chat_scope',[sc,sc.names,sc.text],[await one(b.u,`select chat_scope('cafe-1')`),['えい'],true]);
    ok('…only when asked for, only when seated and 13 or over',[(await tick(b,{room:'cafe-1',msg:0})).scope,(await tick(d,{room:'cafe-1',scope:true})).scope,await (async()=>{const k=await mk('こども二',false);await enter(k,{map:'cafe',seat:20});const r=(await tick(k,{room:'cafe-1',msg:0,scope:true}));await db.query('delete from seat_claims where user_id=$1',[k.u]);return[r.res,r.chat,r.scope]})()],[undefined,undefined,['ok',undefined,undefined]]);
    /* words written before a friend sat down do not come later with tick */
    await db.query(`update room_messages set created_at=created_at-interval '4 seconds'`);await one(b.u,`select send_room_text('cafe-1','えいさんへ',$1)`,[sc.to]);await one(z.u,'select request_friend($1)',[b.h]);await one(b.u,'select respond_friend($1,true)',[z.h]);
    ok('words reach the readers who were named, nobody who became a friend later',[(await tick(a,{room:'cafe-1',msg:0})).chat.some(m=>m.body==='えいさんへ'),(await tick(z,{room:'cafe-1',msg:0})).chat.some(m=>m.body==='えいさんへ')],[true,false]);
    ok('a friend is named again',(await tick(b,{room:'cafe-1',msg:0})).chat.filter(m=>m.t&&m.t!==ta&&m.kind==='stamp').map(m=>m.name),['ぜっと']);await db.query('delete from auth.users where id=$1',[z.u])}

  /* blocking hides both ways, at once, and leaves the seat taken */
  rev=(await tick(b,{room:'cafe-1',rev:0})).rev;const reva=(await tick(a,{room:'cafe-1',rev:0})).rev;
  await one(a.u,'select leave_seat()');ok('a token still works after the person stood up',[(await call(b,'seat_card',{tok:ta})),await one('',`select 1`)],[null,1]);
  await enter(a,{map:'cafe',seat:5});t=await tick(b,{room:'cafe-1',rev});ok('same room again: same token',t.people.map(p=>[p.seat,p.t===ta]),[[5,true]]);rev=t.rev;
  ok('block by token',[await call(b,'block_by',{tok:ta}),await call(e,'block_by',{tok:ta}),(await as(b.u,'select * from list_friends()')).length],['ok','none',0]);
  t=await tick(b,{room:'cafe-1',rev,msg:0});const t2=await tick(a,{room:'cafe-1',rev:reva,msg:0});
  ok('blocked: a neutral figure in both directions, no chat, no card',[t.people,t2.people.find(p=>p.seat===2),t.chat.filter(m=>!m.mine).length,t2.chat.filter(m=>!m.mine).length,await call(b,'seat_card',{tok:ta}),await call(b,'gift_to',{tok:ta})],[[{seat:5,hidden:true}],{seat:2,hidden:true},0,0,null,'no']);
  await db.query('delete from blocks where blocker=$1',[b.u]);ok('unblocked: shown again',(await tick(b,{room:'cafe-1',rev:t.rev})).people.map(p=>p.name),['えい']);
  {const m=(await db.query(`insert into room_messages(room_id,user_id,kind,body) values ('cafe-1',$1,'stamp','s1') returning id`,[b.u])).rows[0].id;ok('block by message',[await call(a,'block_by',{msg:m}),await call(a,'block_by',{msg:m0})],['ok','none']);await db.query('delete from blocks where blocker=$1',[a.u])}

  /* moving seats keeps the session; the room choice */
  await tick(a,{room:'cafe-1',phase:'focus',subject:'理科',ago:600,left:900});ok('changing the seat keeps the running session',[await one(a.u,`select claim_seat('cafe-1',11,false,'えい','#112233')`),await row(`select seat,phase,subject,until_at>now() u,${DREAM} from seat_claims where user_id=$1`,[a.u])],['ok',{seat:11,phase:'focus',subject:'理科',u:true,dream:''}]);
  await db.query(`insert into auth.users select ('00000000-0000-0000-0013-'||lpad(g::text,12,'0'))::uuid from generate_series(1,40) g`);
  await db.exec(`insert into seat_claims(room_id,seat,user_id) select 'light-1',g-1,('00000000-0000-0000-0013-'||lpad(g::text,12,'0'))::uuid from generate_series(1,15) g on conflict do nothing`).catch(async()=>{await db.exec(`insert into rooms values ('light-1','light',1) on conflict do nothing; insert into seat_claims(room_id,seat,user_id) select 'light-1',g-1,('00000000-0000-0000-0013-'||lpad(g::text,12,'0'))::uuid from generate_series(1,15) g`)});
  ok('a room that is nine tenths full: the next one',[await one(e.u,`select join_room('light')`),(await enter(e,{map:'light',n:1,seat:0})).seat],['light-2',15]);
  await db.exec(`update seat_claims set updated_at=now()-interval '2 minutes' where room_id='light-1' and seat<15`);ok('empty again: the first one',await one(d.u,`select join_room('light')`),'light-1');
  /* a chair for everybody who asks for one, also when the empty ones are kept free by solo cards; a request by the number of the room, a cheer only for friends and people of the room */
  {const G=i=>({u:`00000000-0000-0000-0013-${String(i).padStart(12,'0')}`}),r=[];for(let i=0;i<14;i++)r.push(await enter(G(i+20),{map:'obs',seat:i*3%20,solo:i<8}));
    ok('14 students into 20 seats, 8 with a solo card: all sit, the later ones in the next room',[r.filter(x=>x.seat==null).length,r.slice(0,7).every(x=>x.room==='obs-1'),r.slice(7).every(x=>x.room==='obs-2'),r[7].solo],[0,true,true,true]);
    ok('…by the number of the room: full, so automatic',await enter(G(35),{map:'obs',n:1,seat:1}).then(x=>[x.note,x.room,x.seat]),['full','obs-2',3]);
    ok('…standing in the room and asking for a chair: the next room',[(await enter(G(36),{map:'obs',n:1})).room,(await enter(G(36),{map:'obs',seat:1})).room],['obs-1','obs-2']);
    ok('…join_room of the older app: a room with a free chair',await one(G(37).u,`select join_room('obs')`),'obs-2');
    const p=await mk('ぴい'),q=await mk('きゅう'),o=await mk('おお');if(M13)await one(p.u,'select set_privacy(true)');await enter(p,{map:'wa',seat:3});await enter(q,{map:'wa'});const tp=(await tick(q,{room:'wa-1',rev:0})).people[0].t;
    const c0=await call(q,'seat_card',{tok:tp});ok('card of a stranger: no @ID',[c0.handle,c0.friend,c0.asked],['',false,false]);
    ok('friend request by the token, not from outside',[await call(o,'friend_by',{tok:tp}),await call(q,'friend_by',{tok:tp}),await call(q,'friend_by',{tok:tp})],['not_found','sent','already']);
    ok('…the card and the list say it is waiting, without the permanent number',[(await call(q,'seat_card',{tok:tp})).asked,(await as(q.u,'select user_id,state from list_friends()')).map(x=>[x.user_id,x.state])],[true,[[null,'sent']]]);
    await one(o.u,'select request_friend($1)',[p.h]);ok('cheer by the permanent number: only friends and people of the same room',[await one(o.u,'select send_gift($1)',[p.u]),await one(q.u,'select send_gift($1)',[p.u])],['no','ok']);
    await one(p.u,'select respond_friend($1,true)',[o.h]);ok('…an accepted friend',[await one(o.u,'select send_gift($1)',[p.u]),(await as(o.u,'select user_id from list_friends()'))[0].user_id===p.u],['ok',true]);
    await db.query(`delete from auth.users where id=any($1) or id::text like '00000000-0000-0000-0013-0000000000__' and right(id::text,2)::int>=20`,[[p.u,q.u,o.u]])}

  /* numbers */
  await sweepNow();let n=await call(e,'room_counts');ok('counts: numbers only',[n.maps,n.rooms,n.focus,n.wait,n.today],[{cafe:2,light:1},{'cafe-1':2,'light-1':1},1,0,{cafe:1}]);
  await one(e.u,'select leave_seat()');ok('counts are kept for 10 seconds',(await call(b,'room_counts')).maps,{cafe:2,light:1});
  await tick(a,{room:'cafe-1',phase:'idle'});await tick(b,{room:'cafe-1',phase:'focus',ago:60,left:900});await tick(b,{room:'cafe-1',phase:'idle'});await sweepNow();n=await call(b,'room_counts');
  ok('studied today: 5 minutes or more, also after standing up',[n.maps,n.today,n.focus],[{cafe:2},{cafe:1},0]);
  /* tidying at most every 30 seconds */
  await db.exec(`reset role; update seat_claims set updated_at=now()-interval '9 minutes',until_at=null where user_id='${a.u}'; update server_state set at=now()-interval '20 seconds' where key='sweep'`);await tick(b,{room:'cafe-1'});const kept=!!(await seatOf(a));
  await db.exec(`reset role; update server_state set at=now()-interval '31 seconds' where key='sweep'`);await tick(b,{room:'cafe-1'});ok('old seats are tidied at most every 30 seconds',[kept,!!(await seatOf(a))],[true,false]);

  /* overlapping study time */
  const s=await mk('えす');await as(s.u,`insert into sessions(id,started_at,ended_at,minutes) values ('o1',now()-interval '60 minutes',now()-interval '10 minutes',50),('o2',now()-interval '50 minutes',now()-interval '5 minutes',45),('o3',now()-interval '10 minutes 30 seconds',now(),10)`);
  ok('a session that overlaps another by more than a minute is stored and marked',(await as(s.u,'select id,overlap from sessions order by id')).map(r=>[r.id,r.overlap]),[['o1',false],['o2',true],['o3',false]]);
  ok('…and not counted in the ranking',await one(s.u,'select minutes from friends_month()'),60);

  /* schema12.sql leaves the rules of the chat, of names and of profiles where they are */
  ok('schema12.sql defines nothing of the chat, names and profiles',[...sqlOf('schema12.sql').matchAll(/create or replace function public\.(\w+)/g)].map(m=>m[1]).filter(f=>['send_room_message','send_room_text','room_messages_since','chat_scope','report_message','my_profile','_label_guard','_may_read','_chat_rows'].includes(f)),[]);
  {const db2=new PGlite();await boot(db2);for(const f of schemaFiles('10'))await db2.exec(sqlOf(f));const run=f=>db2.exec(sqlOf(f)).then(()=>'ran',e=>e.message.slice(0,11));ok('schema12.sql stops when schema11.sql has not run, schema12b.sql when schema12.sql has not',[await run('schema12.sql'),await run('schema12b.sql')],['先に schema11','先に schema12']);await db2.close()}

  /* closed to visitors and to the app where it should be */
  ok('schema12: tables and helpers are closed',[await tryAs(a.u,'select * from room_now'),await tryAs(a.u,'select * from room_days'),await tryAs(a.u,'select * from server_state'),await tryAs(a.u,`select nextval('seat_rev')`),await tryAs(a.u,`select _by_token('${a.u}','x')`),await tryAs(a.u,`select _take_seat('${b.u}','cafe-1',0,false,'','')`),await tryAs(a.u,`select _touch('${b.u}',true,'idle','',0,0,false,'','','')`),await tryAs(a.u,'select _tidy()'),await tryAs(a.u,`select _here('${b.u}','cafe-1')`)],Array(9).fill('refused'));
  ok('schema12: visitors are locked out',[await tryAs('','select tick()'),await tryAs('',`select enter_room('cafe')`),await tryAs('','select room_counts()'),await tryAs('',`select seat_card('x')`),await tryAs('',`select gift_to('x')`),await tryAs('',`select friend_by('x')`),await tryAs('',`select block_by('x')`)],Array(7).fill('refused'));
  await db.query('delete from auth.users where id=$1',[b.u]);ok('deleting an account with a seat works',await seatOf(b),undefined);

  /* ================= schema12b ================= the seats table is closed; everything above keeps working */
  await enter(a,{map:'cafe',seat:3});await enter(c,{map:'cafe',seat:5});
  ok('before schema12b the older app still reads the seats',await tryAs(c.u,'select * from seat_claims')>0,true);
  await db.exec(sqlOf('schema12b.sql'));ok('schema12b.sql a second time',await db.exec(sqlOf('schema12b.sql')).then(()=>'ran',e=>e.message.slice(0,9)),M13?'もう閉じてあります':'ran');
  ok('after schema12b nobody reads the seats table',[await tryAs(a.u,'select * from seat_claims'),await tryAs('','select * from seat_claims')],[0,0]);
  ok('…it is no longer sent to everybody',(await row(`select count(*)::int n from pg_publication_tables where tablename='seat_claims'`)).n,0);
  await again12();ok('…and running schema12.sql again does not open it',[await tryAs(a.u,'select * from seat_claims'),await tryAs(a.u,`select * from room_messages_since('cafe-1',0)`),await tryAs(a.u,`select handle_of('${c.u}')`)],[0,'refused','refused']);
  t=await tick(c,{room:'cafe-1',rev:0,msg:0,phase:'focus',ago:0,left:1500});ok('tick, card, counts and the older calls work after schema12b',[t.res,t.people.map(p=>p.name),(await call(c,'seat_card',{tok:t.people[0].t})).name,await one(c.u,`select heartbeat('focus','',now(),false,'しい','#112233')`),await one(c.u,`select claim_seat('cafe-1',7,false,'しい','#112233')`),(await call(c,'room_counts')).at>0],['ok',['えい'],'えい','ok','ok',true]);
}
/* ================= schema13 ================= people are safe here: requests, blocks, reports, groups, bans, @IDs */
if(M13){
  const S13=sqlOf('schema13.sql'),YEAR=new Date().getFullYear();
  /* a database of its own with the files up to schema12.sql (and schema12b.sql); before = what happens there before schema13.sql comes */
  const world=async(closed,before)=>{const d=new PGlite();await boot(d);for(const f of schemaFiles('12').filter(f=>!f.endsWith('b.sql')))await d.exec(sqlOf(f));if(closed)await d.exec(sqlOf('schema12b.sql'));
    const as=async(u,sql,p)=>{await d.exec(`reset role; select set_config('test.uid','${u}',false); set role ${u?'authenticated':'anon'}`);try{return(await d.query(sql,p)).rows}finally{await d.exec(`reset role; select set_config('test.uid','',false)`)}};
    const one=async(u,sql,p)=>{const r=(await as(u,sql,p))[0];return r?Object.values(r)[0]:null},row=async(sql,p)=>(await d.query(sql,p)).rows[0],num=async(sql,p)=>+Object.values(await row(sql,p))[0];
    const call=(p,fn,a={})=>{const k=Object.keys(a);return one(p.u??p,`select ${fn}(${k.map((x,i)=>`p_${x}=>$${i+1}`).join(',')})`,k.map(x=>a[x]))};
    const no=async(u,sql,p)=>{try{return(await as(u,sql,p)).length}catch(e){return 'refused'}};let n=0;
    /* age: 'ok' 13 or over, 'under', '' not answered */
    const mk=async(name,age='ok')=>{const u=`00000000-0000-0000-0000-${String(++n).padStart(12,'0')}`,h='p13_'+n;await d.query('insert into auth.users values ($1)',[u]);await one(u,`select my_profile($1,'#112233','JP')`,[name]);await d.query('update profiles set handle=$2 where user_id=$1',[u,h]);
      if(age)await one(u,'select set_chat_age($1)',[age==='ok'?'2008-04':`${YEAR-9}-01`]);return{u,h,name}};
    const ways=()=>d.exec(`update rate_hits set n=0; delete from rate_hits where action like 'nm:%' or action like 'sj:%' or action like 'dr:%'`);
    await before?.({d,as,one,row,num,call,no,mk});let last;for(let i=0;i<2;i++)last=(await d.exec(S13)).at(-1).rows[0];
    return{d,as,one,row,num,call,no,mk,ways,last}};
  const sit=(W,p,seat,map='cafe')=>W.call(p,'enter_room',{map,seat,name:p.name,color:'#112233'}),look=(W,p,o={})=>W.call(p,'tick',{room:'cafe-1',rev:0,msg:0,...o}),tokOf=async(W,me,x)=>(await look(W,me)).people.find(p=>p.name===x.name)?.t,friends=(W,p)=>W.as(p.u,'select * from list_friends()');

  /* a database that was used before: what is already there */
  {let A,B,C,K,M,U,PG;const W=await world(true,async X=>{[A,B,C,M]=[await X.mk('あき'),await X.mk('びん'),await X.mk('ちか'),await X.mk('まり')];K=await X.mk('けい','');U=await X.mk('ゆの','under');
      await sit(X,A,3);await X.one(A.u,`select set_profile('獣医になる',3,5,9)`);await X.call(B,'request_friend',{handle:K.h});await X.call(C,'claim_invite',{handle:K.h});await X.call(C,'request_friend',{handle:K.h});await X.call(B,'request_friend',{handle:A.h});
      PG=await X.call(A,'create_group',{name:'みんな',purpose:'exam',public:true});for(const p of[K,U])await X.call(p,'join_group',{id:null,code:PG.code});await X.call(A,'block_user',{handle:M.h});await X.d.query(`update chat_members set banned_until=now()+interval '3 days' where user_id=$1`,[B.u])});
    ok('schema13: ends with a Japanese line',W.last,{'結果':'できました。これで終わりです（schema13.sql）'});
    ok('…a dream that was saved moves away from the seats',[(await W.row('select dream from seat_claims where user_id=$1',[A.u])).dream,(await W.row('select dream from people where user_id=$1',[A.u])).dream],['','獣医になる']);
    ok('…no country is left',await W.num(`select (select count(*) from profiles where country<>'')+(select count(*) from seat_claims where country<>'')`),0);
    ok('…waiting requests to somebody who has not answered are out of sight, the senders still see them, and those of people who are not stopped arrive with the answer "13 or over"',[(await friends(W,K)).length,(await friends(W,B)).find(f=>f.handle===K.h)?.state,await W.one(K.u,`select set_chat_age('2008-04')`),(await friends(W,K)).map(f=>[f.handle,f.state]).sort()],[0,'sent','ok',[[C.h,'received']]]);
    ok('…a public group is left by those who are not 13 or over, the others stay',(await W.as(A.u,`select * from group_detail(${PG.id})`))[0].group_detail.members.map(m=>m.name),['あき']);
    ok('…a request to somebody of 13 or over stays',(await friends(W,A)).map(f=>f.handle),[B.h]);
    ok('…an old block can be undone',await (async()=>{const b=(await W.as(A.u,'select * from my_blocks()'));return[b.length,b[0].name,await W.call(A,'unblock',{id:b[0].id})]})(),[1,'まり','ok']);
    ok('…a running stop counts as the first one',(({ban})=>[ban.n,ban.forever,ban.until>Date.now()])(await W.call(B,'my_safety')),[1,false,true]);await W.d.close()}

  /* the order of the files */
  {const d=new PGlite();await boot(d);for(const f of schemaFiles('11'))await d.exec(sqlOf(f));const run=f=>d.exec(sqlOf(f)).then(()=>'ran',e=>e.message);
    ok('schema13.sql stops when schema12.sql has not run',await run('schema13.sql'),'先に schema12.sql を実行してください（何も変わっていません）');await run('schema12.sql');await run('schema13.sql');
    ok('schema12.sql stops after schema13.sql',(await run('schema12.sql')).slice(0,13),'schema13.sql ');
    const opened=()=>d.query(`select count(*)::int n from pg_policies where tablename='seat_claims'`).then(r=>r.rows[0].n);
    ok('schema12b.sql after schema13.sql closes the table once and then says that there is nothing to do; schema13.sql leaves it closed',[await opened(),await run('schema12b.sql'),await opened(),(await run('schema12b.sql')).slice(0,9),await run('schema13.sql'),await opened()],[1,'ran',0,'もう閉じてあります','ran',0]);await d.close()}

  for(const closed of[true,false]){const W=await world(closed),T=closed?'12b+13: ':'12+13: ',{one,as,call,row,num,mk,no,d}=W;
    /* everything the older files put back is put right again by schema13.sql */
    const snap=async()=>JSON.stringify([(await d.query(`select p.oid::regprocedure::text f, md5(pg_get_functiondef(p.oid)) m, has_function_privilege('anon',p.oid,'execute') a, has_function_privilege('authenticated',p.oid,'execute') u from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by 1`)).rows,
      (await d.query(`select tablename,policyname,qual from pg_policies order by 1,2`)).rows,(await d.query(`select tgrelid::regclass::text t,pg_get_triggerdef(oid) x from pg_trigger where not tgisinternal order by 1,2`)).rows,(await d.query('select * from pg_publication_tables')).rows]);
    const s0=await snap();for(const f of schemaFiles('11'))await d.exec(sqlOf(f));const s1=await snap();await d.exec(S13);const s2=await snap();
    if(s2!==s0){const x=JSON.parse(s0),y=JSON.parse(s2);for(let i=0;i<4;i++)for(const r of y[i])if(!x[i].some(q=>JSON.stringify(q)===JSON.stringify(r)))console.log('     differs:',JSON.stringify(r).slice(0,200))}
    ok(T+'all older files again, then schema13.sql: functions, rights, rules and triggers are as before',[s1!==s0,s2===s0],[true,true]);

    /* who may ask whom */
    const ad=await mk('おとな'),ad2=await mk('おとに'),kid=await mk('こども','under'),kid2=await mk('こどに','under'),un=await mk('みとう','');
    const ask=(x,y)=>call(x,'ask_friend',{handle:y.h}),old=(x,y)=>call(x,'request_friend',{handle:y.h}),st=async(x,y)=>(await friends(W,x)).find(f=>f.handle===y.h)?.state;
    ok(T+'@ID typed: 13 or over gets the request, under 13 and unanswered do not, and the sender cannot tell',[await ask(ad,ad2),await st(ad2,ad),await ask(ad,kid),await st(kid,ad),await ask(ad,kid),await ask(ad,ad2),await old(ad,un),await st(un,ad),(await call(kid,'tick')).req,(await friends(W,ad)).map(({user_id,name,handle,color,country,state,...f})=>[user_id,name===handle,state,Object.values(f).some(v=>v!=null)])],['sent','received','sent',undefined,'already','already','sent',undefined,0,Array(3).fill([null,true,'sent',false])]);
    {const v1=await mk('ぶいい'),v2=await mk('ぶいに','');ok(T+'…it arrives when the other one says 13 or over; it can be taken back before',[await ask(v1,v2),await call(v1,'remove_friend',{handle:v2.h}),await st(v1,v2),await ask(v1,v2),await ask(ad2,v2),await call(v2,'set_chat_age',{birth:'2008-04'}).catch(()=>one(v2.u,`select set_chat_age('2008-04')`)),await st(v2,v1),await st(v2,ad2),await st(v1,v2)],['sent','',undefined,'sent','sent','ok','received','received','sent'])}
   
    ok(T+'…the child types the ID too: friends at once',[await old(kid,ad),await st(ad,kid)],['accepted','friend']);
    ok(T+'…two children who type each other\'s ID',[await ask(kid,kid2),await st(kid2,kid),await ask(kid2,kid),await st(kid,kid2)],['sent',undefined,'accepted','friend']);
    ok(T+'…a child asks somebody of 13 or over by the ID',[await ask(kid2,ad2),await st(ad2,kid2)],['sent','received']);
    ok(T+'a link without a key counts the invitation, and the request waits like a typed one; with the key of the own link it arrives',[await call(ad2,'claim_invite',{handle:un.h}),await old(ad2,un),await st(un,ad2),await st(ad2,un),await call(ad2,'open_link',{handle:un.h,key:(await call(un,'my_link')).key}),await ask(ad2,un),await st(un,ad2),await call(un,'respond_friend',{handle:ad2.h,accept:true})],['ok','sent',undefined,'sent','already','sent','received','ok']);
    {const s1=await mk('そと'),s0=await mk('そとに',''),k0=await mk('こぜろ','under'),n0=await mk('のぜろ',''),o=[];for(const s of[s1,s0])for(const t of[k0,n0])for(const f of['claim_invite','open_link']){await call(s,f,{handle:t.h});await old(s,t);await ask(s,t);o.push(await st(t,s),(await call(t,'tick')).req)}ok(T+'…before my_link() was ever called too: nobody reaches under 13 or unanswered by the @ID alone',o,Array(8).fill([undefined,0]).flat())}
    ok(T+'…a link opened by somebody who was invited by another person before counts too',[await call(ad2,'claim_invite',{handle:kid2.h}),await call(ad2,'claim_invite',{handle:kid2.h})],['already','already']);
    /* the link with a key */
    const k3=await mk('こどさ','under'),z1=await mk('ぜいち'),z2=await mk('ぜに'),z3=await mk('ぜさん');const L=await call(k3,'my_link'),L2=await call(k3,'my_link');
    ok(T+'my_link: the same key every time',[L.handle,/^[0-9a-f]{12}$/.test(L.key),L.key===L2.key],[k3.h,true,true]);
    ok(T+'…without the key or with a wrong one the link opens no way to a child',[await call(z1,'open_link',{handle:k3.h}),await ask(z1,k3),await st(k3,z1),await call(z2,'open_link',{handle:k3.h,key:'000000000000'}),await ask(z2,k3),await st(k3,z2)],['ok','sent',undefined,'ok','sent',undefined]);
    ok(T+'…with the key it does',[await call(z3,'open_link',{handle:k3.h,key:L.key}),await ask(z3,k3),await st(k3,z3)],['ok','sent','received']);
    {const z5=await mk('ぜご');await call(z5,'open_link',{handle:k3.h,key:L.key});await call(k3,'my_link',{new:true});ok(T+'…a new key also ends links that were already opened',[await ask(z5,k3),await st(k3,z5)],['sent',undefined])}
    const L3=await call(k3,'my_link',{new:true});ok(T+'…a new key ends the old link',[L3.key!==L.key,await call(z1,'open_link',{handle:k3.h,key:L.key}),await ask(z1,k3),await st(k3,z1),await call(z1,'open_link',{handle:k3.h,key:L3.key}),await ask(z1,k3),await st(k3,z1)],[true,'already','already',undefined,'already','sent','received']);
    await d.query(`update friend_ways set at=now()-interval '8 days'`);const z4=await mk('ぜよん');await call(z4,'open_link',{handle:k3.h,key:L3.key});await d.query(`update friend_ways set at=now()-interval '8 days'`);ok(T+'…an opened link is good for 7 days',[await ask(z4,k3),await st(k3,z4)],['sent',undefined]);
    ok(T+'find_user says no name of people one does not know, whatever their age',[(await call(z4,'find_user',{handle:kid.h})).name,(await call(z4,'find_user',{handle:ad.h})).name,(await call(kid2,'find_user',{handle:kid.h})).name,(await call(z4,'find_user',{handle:ad.h})).country],['','','こども','']);

    /* the card of somebody in the room */
    const s1p=await mk('しらあ'),s2p=await mk('しらい'),kc=await mk('ちびこ','under'),nc=await mk('まだこ','');await sit(W,s1p,1);await sit(W,s2p,3);await sit(W,kc,5);await sit(W,nc,7);
    const t2=await tokOf(W,s1p,s2p),tk=await tokOf(W,s1p,kc),tn=await tokOf(W,s1p,nc),t1=await tokOf(W,s2p,s1p),card=async(x,t)=>(({ask,asked,handle,cc})=>({ask,asked,handle,cc}))(await call(x,'seat_card',{tok:t}));
    ok(T+'strangers: no request from the card unless the other one wants it',[await card(s1p,t2),await call(s1p,'friend_by',{tok:t2}),await st(s2p,s1p)],[{ask:false,asked:null,handle:'',cc:''},'not_found',undefined]);
    ok(T+'the switch: off at first, on by choice, never on for somebody under 13 or without an answer',[(await call(s2p,'my_safety')).strangers,(await call(s2p,'set_privacy',{strangers:true})).strangers,(await call(kc,'set_privacy',{strangers:true})).strangers,(await call(nc,'set_privacy',{strangers:true})).strangers],[false,true,false,false]);
    ok(T+'…switched on: the request arrives, for a child it does not, and a child cannot send one from the card',[await card(s1p,t2),await call(s1p,'friend_by',{tok:t2}),await st(s2p,s1p),await call(s1p,'friend_by',{tok:tk}),await call(s1p,'friend_by',{tok:tn}),await call(kc,'friend_by',{tok:await tokOf(W,kc,s2p)}),await st(kc,s1p),(await card(s1p,t2)).asked],[{ask:true,asked:false,handle:'',cc:''},'sent','received','not_found','not_found','not_found',undefined,true]);
    ok(T+'…the asked person can answer from the card as well',[await call(s2p,'friend_by',{tok:t1}),await st(s1p,s2p)],['accepted','friend']);
    ok(T+'cheers from strangers do not arrive at a child or an unanswered person, and the sender cannot tell; those of friends do',[await call(s1p,'gift_to',{tok:tk}),await call(s1p,'gift_to',{tok:tk}),await call(s1p,'gift_to',{tok:tn}),(await call(kc,'tick')).gifts,(await as(kc.u,'select * from take_gifts()')).length,(await call(nc,'tick')).gifts,await call(s1p,'gift_to',{tok:t2})],['ok','limit','ok',undefined,0,undefined,'ok']);
    ok(T+'…a cheer names only friends',[(await call(s2p,'tick')).gifts.map(g=>g.name),await call(kc,'gift_to',{tok:await tokOf(W,kc,s2p)}),(await call(s2p,'tick')).gifts.map(g=>g.name),(await as(s2p.u,'select name,handle from take_gifts()'))],[['しらあ'],'ok',['しらあ',''],[{name:'しらあ',handle:s1p.h},{name:'だれか',handle:''}]]);

    /* sentences on the card */
    await one(s2p.u,`select set_profile('先生になる',1,2,3)`);await look(W,s2p,{phase:'focus',subject:'きみとはなす',ago:0,left:1500});const other=await mk('よその');await sit(W,other,9);const seen=async(x,y)=>{const p=(await look(W,x)).people.find(p=>p.name===y.name);return[p.subject,(await call(x,'seat_card',{tok:p.t})).dream,'cc' in p]};
    ok(T+'dream and a subject made up by the student: friends read them, strangers do not',[await seen(s1p,s2p),await seen(other,s2p)],[['きみとはなす','先生になる',false],[undefined,'',false]]);
    await look(W,s2p,{phase:'focus',subject:'数学①（数学Ⅰ・A）',ago:0,left:1500});ok(T+'…the usual subjects are for everybody',(await seen(other,s2p))[0],'数学①（数学Ⅰ・A）');
    const G1=await call(s2p,'create_group',{name:'高3の会',purpose:'exam',public:false});await call(other,'join_group',{id:null,code:G1.code});ok(T+'…members of the same invitation-code group read the dream',(await seen(other,s2p))[1],'先生になる');
    ok(T+'…and may ask from the card; a child of the group is not reached that way and looks the same',await (async()=>{await call(kc,'join_group',{id:null,code:G1.code});const tko=await tokOf(W,other,kc);return[(await card(other,t2)).ask,await call(other,'friend_by',{tok:t2}),(await card(other,t2)).asked,(await card(other,tko)).ask,await call(other,'friend_by',{tok:tko}),(await card(other,tko)).asked,await st(kc,other)]})(),[true,'sent',true,true,'sent',true,undefined]);
    const Pg=await call(s2p,'create_group',{name:'みんなの英語',purpose:'exam',public:true}),pub=await mk('こうかい');await sit(W,pub,11);await call(pub,'join_group',{id:Pg.id,code:null});ok(T+'…members of a public group do not',(await seen(pub,s2p))[1],'');
    await one(s2p.u,`select set_profile('LINE:abc12',1,2,3)`);ok(T+'a dream the filter refuses keeps the one before; three a day; back is free; it can be taken away',[(await row('select dream from people where user_id=$1',[s2p.u])).dream,await (async()=>{const o=[];for(const x of['あ','い','う','え','先生になる','']){await one(s2p.u,'select set_profile($1,1,2,3)',[x]);o.push((await row('select dream from people where user_id=$1',[s2p.u])).dream)}return o})()],['先生になる',['あ','い','い','い','先生になる','']]);
    if(!closed)ok(T+'the older app that reads the seats finds no dream and no country there',await (async()=>{await one(s2p.u,`select set_profile('先生になる',1,2,3)`);return(await as(other.u,'select dream,country from seat_claims where user_id=$1',[s2p.u]))})(),[{dream:'',country:''}]);

    /* what friends see */
    const fl=async()=>(({map_id,room_id,phase,since})=>[map_id,room_id,phase,since!=null])((await friends(W,s1p)).find(f=>f.handle===s2p.h));
    ok(T+'friends see that somebody studies, the room only when it is allowed, and nothing while the friend only sits',[await fl(),(await call(s2p,'set_privacy',{room:true})).room,await fl(),(await call(s2p,'set_privacy',{room:false})).room,await (async()=>{await look(W,s2p,{phase:'break',ago:0,left:300});return fl()})()],[['town',null,'study',false],true,['cafe','cafe-1','focus',true],false,[null,null,null,false]]);
    ok(T+'no flag in the list',(await friends(W,s1p)).every(f=>f.country===''),true);
    await look(W,s2p,{phase:'focus',ago:0,left:1500});const mem=async(x,g,y)=>(await call(x,'group_detail',{id:g})).members.find(m=>m.handle===y.h);await call(s1p,'join_group',{id:null,code:G1.code});
    ok(T+'group members: 勉強中 without the room; a friend with the switch on shows it',[(({studying,map_id})=>[studying,map_id])(await mem(other,G1.id,s2p)),await (async()=>{await call(s2p,'set_privacy',{room:true});const r=[(await mem(other,G1.id,s2p)).map_id,(await mem(s1p,G1.id,s2p)).map_id];await call(s2p,'set_privacy',{room:false});return r})()],[[true,null],[null,'cafe']]);

    /* chat: the number of the room instead of the person, for strangers */
    await one(pub.u,`select send_room_message('cafe-1','stamp','s1')`);const rows=await as(s1p.u,`select * from public._chat_rows('${s1p.u}','cafe-1',0)`).catch(()=>'refused');ok(T+'the rows of the chat are not for the app itself',rows,'refused');
    const inner=(await d.query(`select user_id,name,handle,mine from _chat_rows($1,'cafe-1',0)`,[s1p.u])).rows;ok(T+'a stranger in the chat: no person, no @ID, no name',inner,[{user_id:null,name:'',handle:'',mine:false}]);
    const tpub=await tokOf(W,s1p,pub);ok(T+'…tick gives the number of the room',(await look(W,s1p)).chat.map(m=>[m.t===tpub,m.name,m.user_id,m.handle]),[[true,'',undefined,undefined]]);
    if(!closed){const r=(await as(s1p.u,`select user_id,name,handle from room_messages_since('cafe-1',0)`))[0];ok(T+'the older app: the number of the room stands in the handle, and its block button works with it',[r,await call(s1p,'block_user',{handle:r.handle}),await num('select count(*) from blocks where blocker=$1 and blocked=$2',[s1p.u,pub.u])],[{user_id:null,name:'',handle:':'+tpub},'ok',1]);
      ok(T+'…a blocked person is not in the table it reads, in both directions',[(await as(s1p.u,'select user_id from seat_claims')).some(x=>x.user_id===pub.u),(await as(pub.u,'select user_id from seat_claims')).some(x=>x.user_id===s1p.u),(await as(s1p.u,'select user_id from seat_claims')).some(x=>x.user_id===other.u)],[false,false,true]);
      const far=await mk('とおい');await sit(W,far,17);const h0=await one(s1p.u,'select handle_of($1)',[far.u]);await call(far,'set_privacy',{strangers:true});
      ok(T+'…handle_of: friends, and strangers who want requests',[await one(s1p.u,'select handle_of($1)',[s2p.u]),h0,await one(s1p.u,'select handle_of($1)',[far.u]),await one(s1p.u,'select handle_of($1)',[nc.u])],[s2p.h,null,far.h,null]);await one(far.u,'select leave_seat()')}
    else ok(T+'the table of seats stays closed',[await no(s1p.u,'select * from seat_claims'),await no(s1p.u,`select handle_of('${s2p.u}')`),await no(s1p.u,`select * from room_messages_since('cafe-1',0)`)],[0,'refused','refused']);

    /* blocking: every way one could still meet */
    await W.ways();const x=await mk('えっく'),y=await mk('わいい');await sit(W,x,13);await sit(W,y,15);const ty=await tokOf(W,x,y),tx=await tokOf(W,y,x);await ask(x,y);await call(y,'respond_friend',{handle:x.h,accept:true});await call(x,'create_plan',{title:'数学',map:'cafe',starts:new Date(Date.now()+36e5).toISOString(),minutes:60});const pl=(await as(y.u,'select id from list_plans()'))[0].id;await call(y,'join_plan',{id:pl,join:true});
    const g2=await call(other,'create_group',{name:'朝の会',purpose:'exam',public:false});for(const p of[x,y])await call(p,'join_group',{id:null,code:g2.code});await call(x,'create_group_plan',{group:g2.id,title:'朝の英語',map:'cafe',starts:new Date(Date.now()+36e5).toISOString(),minutes:60});const gpl=+(await row('select id from group_plans where group_id=$1',[g2.id])).id;
    const g3=await call(x,'create_group',{name:'えの会',purpose:'exam',public:false});await call(y,'join_group',{id:null,code:g3.code});await one(x.u,`select send_room_message('cafe-1','stamp','s2')`);await one(y.u,`select send_room_message('cafe-1','stamp','s3')`);
    const meet=async(a,b,t)=>{const k=await look(W,a),gd=await call(a,'group_detail',{id:g2.id}),mine=(await as(a.u,'select * from my_groups()')).find(g=>+g.id===+g2.id);return{room:k.people.some(p=>p.name===b.name),chat:k.chat.filter(m=>!m.mine&&m.t===t).length,card:!!await call(a,'seat_card',{tok:t}),list:(await friends(W,a)).some(f=>f.handle===b.h),find:!!await call(a,'find_user',{handle:b.h}),month:(await as(a.u,'select handle from friends_month()')).some(f=>f.handle===b.h),
      plans:(await as(a.u,'select owner_handle from list_plans()')).some(p=>p.owner_handle===b.h),member:gd.members.some(m=>m.handle===b.h),gplan:gd.plans.some(p=>!p.mine),next:mine.next_title,members:mine.members,readers:(await one(a.u,`select chat_scope('cafe-1')`)).names.includes(b.name)}};
    ok(T+'before a block they meet everywhere',await meet(y,x,tx),{room:true,chat:1,card:true,list:true,find:true,month:true,plans:true,member:true,gplan:true,next:'朝の英語',members:3,readers:true});
    ok(T+'block by the @ID',await call(x,'block_user',{handle:y.h}),'ok');const gone={room:false,chat:0,card:false,list:false,find:false,month:false,plans:false,member:false,gplan:false};
    ok(T+'…the blocked person meets the other one nowhere',await meet(y,x,tx),{...gone,next:null,members:2,readers:false});ok(T+'…and the other way round',await meet(x,y,ty),{...gone,next:'朝の英語',members:2,readers:false});
    ok(T+'…no request, link, cheer or group leads past it',[await ask(y,x),await call(y,'open_link',{handle:x.h}),await call(y,'friend_by',{tok:tx}),await call(y,'gift_to',{tok:tx}),await call(y,'join_group',{id:null,code:(await call(x,'group_detail',{id:g3.id})).code}),await call(y,'join_group_plan',{id:gpl,join:true}),await num('select count(*) from plan_members where user_id=$1',[y.u])],['not_found','not_found','not_found','no','no','no',0]);
    ok(T+'…a group led by the person who blocks is left at once',await (async()=>{const g=await call(x,'group_detail',{id:g3.id});return[g.members.length,g.code!==g3.code,(await as(y.u,'select id from my_groups()')).some(q=>+q.id===+g3.id)]})(),[1,true,false]);
    const bl=await as(x.u,'select * from my_blocks()');ok(T+'the list of blocked people: name and @ID as known, no permanent number, nobody else sees it',[bl.map(b=>[b.name,b.handle,/^[0-9a-f]{32}$/.test(b.id)]),JSON.stringify(bl).includes(y.u),(await as(y.u,'select * from my_blocks()')).length,(await call(x,'my_safety')).blocked,(await call(y,'my_safety')).blocked],[[['わいい',y.h,true]],false,0,1,0]);
    ok(T+'…only the person who blocked can end it',[await call(y,'unblock',{id:bl[0].id}),await call(x,'unblock',{id:'x'}),await call(x,'unblock',{id:bl[0].id}),(await look(W,y)).people.some(p=>p.name===x.name),(await friends(W,x)).length],['none','none','ok',true,0]);
    ok(T+'block by the number of the room: the list keeps the name of that moment and no @ID',await (async()=>{await call(x,'block_by',{tok:ty});await d.query(`update profiles set name='かえた' where user_id=$1`,[y.u]);const r=(await as(x.u,'select name,handle from my_blocks()'));await one(x.u,'select unblock(id) from my_blocks()');return r})(),[{name:'わいい',handle:''}]);

    /* reports about people */
    await W.ways();const rep=(p,o)=>call(p,'report_user',o);
    ok(T+'report by the number of the room, by @ID, by a child, by somebody without an answer',[await rep(kc,{who:await tokOf(W,kc,s2p),reason:'contact',place:'card'}),await rep(nc,{who:'@'+s2p.h,reason:'meet',place:'friend'}),await rep(x,{who:s2p.h,reason:'sexual',place:'group'}),await rep(x,{who:s2p.h,reason:'sexual',place:'group'}),await rep(x,{who:s2p.h,reason:'words',place:'nowhere'}),await rep(x,{who:'ffffffffffff',reason:'words'}),await rep(x,{who:x.h,reason:'words'}),await rep(x,{who:null,reason:'words'})],['ok','ok','ok','already','ok','no','no','no']);
    ok(T+'…what stood there is kept, an unknown place is "other"',(await d.query(`select reason,place,name,subject,room_id,handle from user_reports where reporter=$1 order by id`,[x.u])).rows.map(r=>[r.reason,r.place,r.name,r.room_id,r.handle]),[['sexual','group','しらい','cafe-1',s2p.h],['words','other','しらい','cafe-1',s2p.h]]);
    const mid=+(await row(`select id from room_messages where user_id=$1`,[pub.u])).id;ok(T+'report by the number of a message; a message one could not see: no',[await rep(x,{who:null,reason:'words',place:'chat',msg:mid}),await rep(z4,{who:null,reason:'words',place:'chat',msg:mid}),(await row(`select body from user_reports where message_id=$1`,[mid])).body],['ok','no','s1']);
    await one(y.u,'select leave_seat()');ok(T+'report and block still reach somebody who stood up, also after a block',[await rep(x,{who:ty,reason:'words',place:'card'}),await call(x,'block_by',{tok:ty}),await rep(x,{who:ty,reason:'meet',place:'card'})],['ok','ok','ok']);
    ok(T+'20 reports a day',await (async()=>{const o=[];for(let i=0;i<21;i++)o.push(await rep(other,{who:'@'+(i%2?s2p:x).h,reason:['contact','meet','words','sexual','other'][i%5]}));return[o.filter(r=>r==='ok').length,o.at(-1)]})(),[10,'limit']);
    ok(T+'nobody reads the reports',[await no(s2p.u,'select * from user_reports'),await no(s2p.u,`select admin_people('x')`),(await call(s2p,'admin_people',{pass:'x'})).error,await call(s2p,'admin_person',{pass:'x',id:1,act:'ban'})],['refused',1,'bad_pass','bad_pass']);

    /* the operator and the steps of a stop */
    const adm=()=>one('',`select admin_people('secret')`),rid=async p=>(await adm()).people.find(r=>r.handle===p.h)?.id,act=async(p,a,id)=>one('',`select admin_person('secret',$1,$2)`,[id??await rid(p),a]);
    const a0=(await adm()).people.find(r=>r.handle===s2p.h);ok(T+'the operator sees one entry per person with every reason',[a0.n,a0.reports.length>=4,a0.banned,a0.bans,JSON.stringify(a0).includes(s2p.u)],[4,true,false,0,false]);
    const id2=a0.id;await call(s2p,'claim_invite',{handle:ad.h});const until=async p=>(await row(`select round(extract(epoch from until-now())/86400) d from user_bans where user_id=$1 and until<'infinity'`,[p.u]))?.d,back=async()=>{await d.exec(`update user_bans set at=now()-interval '2 days'`)};
    ok(T+'first stop: 7 days, pressing again on the same day changes nothing, then 30 days, then for good',[await act(s2p,'ban'),+await until(s2p),await act(s2p,'ban',id2),+await until(s2p),await back(),await act(s2p,'ban',id2),+await until(s2p),await back(),await act(s2p,'ban',id2),(await call(s2p,'my_safety')).ban],['ok',7,'ok',7,undefined,'ok',30,undefined,'ok',{n:3,forever:true}]);
    ok(T+'…a done report leaves the list',await rid(s2p),undefined);
    const stopG=await call(other,'create_group',{name:'夜の会',purpose:'exam',public:false});ok(T+'…stopped: chat, requests, cheers, groups; an older app gets answers it knows',[await one(s2p.u,`select send_room_message('cafe-1','stamp','s1')`),await ask(s2p,ad),await old(s2p,ad),await call(s2p,'friend_by',{tok:t1}),await call(s2p,'gift_to',{tok:t1}),await call(s2p,'create_group',{name:'また',purpose:'exam',public:false}),await call(s2p,'join_group',{id:null,code:stopG.code}),await call(s2p,'create_group_plan',{group:G1.id,title:'集まろう',map:'cafe',starts:new Date(Date.now()+36e5).toISOString(),minutes:60}),(await look(W,s2p)).ban,(await look(W,s1p)).ban],['banned','banned','limit','limit','no',{error:'limit',banned:true},'limit','limit',true,undefined]);
    const mark=(await call(s2p,'my_safety')).mark,nw=await mk('あたら',''),nw2=await mk('むかん');ok(T+'the mark on the device: a new account is stopped too, also after its age answer; a wrong mark does nothing',[await call(nw,'carry_ban',{key:mark}),await one(nw.u,`select set_chat_age('2008-04')`),(await row('select banned_until>now() b from chat_members where user_id=$1',[nw.u])).b,(await call(nw,'my_safety')).ban,await ask(nw,ad),await call(nw2,'carry_ban',{key:'0'.repeat(32)}),await call(nw2,'carry_ban',{key:"' or 1"}),(await call(nw2,'my_safety')).mark],['banned','ok',true,{n:3,forever:true},'banned','ok','ok',undefined]);
    ok(T+'the end of a stop, for both accounts, one step back',[await act(s2p,'unban',id2),(await call(s2p,'my_safety')).ban,(await call(nw,'my_safety')).ban,(await row('select n from user_bans where user_id=$1',[s2p.u])).n],['ok',undefined,undefined,2]);
    const mm=await one('',`select admin_moderate('secret',$1,'ban')`,[mid]);ok(T+'stop from a chat message: the same steps',[mm,+await until(pub),(await call(pub,'my_safety')).ban.n,await one('',`select admin_moderate('secret',$1,'unban')`,[mid]),(await call(pub,'my_safety')).ban],['ok',7,1,'ok',undefined]);
    ok(T+'the operator can empty name and dream',[await act(y,'clear'),(await row('select name from profiles where user_id=$1',[y.u])).name],['ok','']);

    /* groups */
    await W.ways();const ld=await mk('りいだ'),m1=await mk('めんい'),m2=await mk('めんに','under'),m3=await mk('めんさ');const g=await call(ld,'create_group',{name:'三組',purpose:'test',public:false});for(const p of[m1,m2,m3])await call(p,'join_group',{id:null,code:g.code});
    await call(m1,'create_group_plan',{group:g.id,title:'放課後',map:'cafe',starts:new Date(Date.now()+36e5).toISOString(),minutes:60});
    ok(T+'taken out of a group: the code changes, and neither code lets the person in again',[await call(ld,'remove_group_member',{group:g.id,handle:m1.h}),...await (async()=>{const c=(await call(ld,'group_detail',{id:g.id}));return[c.code!==g.code,c.members.length,c.plans.length,await call(m1,'join_group',{id:null,code:g.code}),await call(m1,'join_group',{id:null,code:c.code}),(await as(m1.u,'select * from my_groups()')).length]})()],['ok',true,3,0,'not_found','no',0]);
    ok(T+'every member can report the group, a child too, and whoever was taken out; strangers not, the leader not',[await call(m2,'report_group',{id:g.id}),await call(m2,'report_group',{id:g.id}),await call(m3,'group_report',{id:g.id,reason:'meet'}),await call(other,'group_report',{id:g.id,reason:'words'}),await call(ld,'report_group',{id:g.id}),await call(m1,'group_report',{id:g.id,reason:'words'})],['ok','already','ok','no','no','ok']);
    ok(T+'the operator sees the reason and can close the group for new people or delete it',[(await adm()).groups.find(q=>+q.id===+g.id).reports.map(r=>r.reason).sort(),await one('',`select admin_group('secret',$1,'hide')`,[g.id]),(await adm()).groups.length,await call(nw2,'join_group',{id:null,code:(await call(ld,'group_detail',{id:g.id})).code}),await one('',`select admin_group('secret',$1,'keep')`,[g.id]),await call(nw2,'join_group',{id:null,code:(await call(ld,'group_detail',{id:g.id})).code}),await one('',`select admin_group('secret',$1,'delete')`,[g.id]),await num('select count(*) from group_bans where group_id=$1',[g.id])],[['meet','other','words'],'ok',0,'not_found','ok','ok','ok',0]);
    ok(T+'public groups stay for 13 or over, by number and by code',[(await call(m2,'create_group',{name:'こうか',purpose:'exam',public:true})).error,await call(m2,'join_group',{id:Pg.id,code:null}),await call(m2,'join_group',{id:null,code:Pg.code}),await call(await mk('みとに',''),'join_group',{id:null,code:Pg.code}),await call(m3,'join_group',{id:null,code:Pg.code}),(await as(m2.u,`select * from find_groups('','')`)).length],['age','age','age','age','ok',0]);

    /* @ID */
    const h1=await mk('いど');const ch=v=>call(h1,'change_handle',{handle:v});
    ok(T+'@ID: names of other services, numbers and insults are refused, ordinary ones are not',[await (async()=>{const o=[];for(const v of['line_taro','taroinsta','ig_taro','x_taro','tiktoktaro','snaptaro','a08012345678','omae_baka','korosu_1','sex_1','eroyuki','shindekure','papakatsu','yuki_twi','yukiline0412','taro20100412'])o.push((await call(h1,'_handle_ng',{p:v}).catch(()=>null),(await row('select _handle_ng($1) v',[v])).v));return o})(),await (async()=>{const o=[];for(const v of['aoi','online_kid','caroline','lineup','snappy','hero_3','instant_1','taro2008','suzai','fox_men','shine_on','ffa1b2c3','kenta_id','linefan','snap_on','a1234567','sora_x','mail_boat','hage_yama','online2024','skyline123','eron_3','shindeki'])o.push((await row('select _handle_ng($1) v',[v])).v);return o})()],[Array(16).fill(true),Array(23).fill(false)]);
    ok(T+'…three in a week, back to one of them is free, the older app hears "taken"',[await ch('@Neko_1'),await ch('neko_2'),await ch('neko_2'),await ch('neko_3'),await ch('neko_4'),await call(h1,'set_handle',{handle:'neko_4'}),await ch('neko_1'),await ch(h1.h),await ch('line_neko'),await call(h1,'set_handle',{handle:'line_neko'}),await ch('あ')],['ok','ok','ok','ok','limit','taken','ok','ok','ng','taken','invalid']);
    ok(T+'…an ID that was given up stays free of others for 7 days',[await call(nw2,'change_handle',{handle:'neko_2'}),await (async()=>{await d.query(`update handle_log set picked_at=picked_at-interval '8 days',left_at=left_at-interval '8 days'`);return[await call(nw2,'change_handle',{handle:'neko_2'}),await ch('neko_4')]})()],['taken',['ok','ok']]);

    /* schema11.sql alone once more: what the tables themselves still hold */
    await W.ways();await d.exec(sqlOf('schema11.sql'));const q1=await mk('きゅい'),q2=await mk('きゅに','under');const g5=await call(q1,'create_group',{name:'五組',purpose:'test',public:false});await call(q2,'join_group',{id:null,code:g5.code});await call(q1,'remove_group_member',{group:g5.id,handle:q2.h});const c5=(await call(q1,'group_detail',{id:g5.id})).code;
    await call(q1,'request_friend',{handle:q2.h});await call(q2,'join_group',{id:null,code:c5});await call(q2,'join_group',{id:null,code:Pg.code});for(const v of['mori_1','mori_2','mori_3','mori_4','tiktok_q'])await call(q1,'set_handle',{handle:v});await sit(W,q1,17);await one(q1.u,`select set_profile('海へ行く',1,1,1)`);
    ok(T+'schema11.sql alone once more: requests, groups, @IDs, dreams and countries keep the new rules',[(await friends(W,q2)).length,await num('select count(*) from group_members where user_id=$1',[q2.u]),(await row('select handle,country from profiles where user_id=$1',[q1.u])),(await row('select dream from seat_claims where user_id=$1',[q1.u])).dream,(await row('select dream from people where user_id=$1',[q1.u])).dream],[0,0,{handle:'mori_3',country:''},'','海へ行く']);await d.exec(S13);

    /* rights */
    const app=[...closed?[]:['can_see(uuid)'],'my_safety()','set_privacy(boolean,boolean)','carry_ban(text)','my_link(boolean)','open_link(text,text)','ask_friend(text)','report_user(text,text,text,bigint)','group_report(bigint,text)','my_blocks()','unblock(text)','change_handle(text)'],op=['admin_people(text)','admin_person(text,bigint,text)','admin_group(text,bigint,text)'];
    const right=async(f,r)=>(await row(`select has_function_privilege($1,('public.'||$2)::regprocedure,'execute') v`,[r,f])).v,made=[...S13.matchAll(/create or replace function public\.(_\w+)\(/g)].map(m=>m[1]);
    ok(T+'rights: students use the new functions, visitors do not, the operator functions ask for the pass',[await Promise.all(app.map(f=>right(f,'authenticated'))).then(a=>a.every(Boolean)),(await Promise.all(app.map(f=>right(f,'anon')))).some(Boolean),(await Promise.all(op.map(f=>right(f,'anon')))).every(Boolean),await right('can_see(uuid)','authenticated')],[true,false,true,!closed]);
    ok(T+'…helpers are closed to everybody, every function with the owner’s rights has its search_path',[(await d.query(`select proname from pg_proc where pronamespace='public'::regnamespace and proname=any($1) and (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute'))`,[made])).rows,(await d.query(`select proname from pg_proc where pronamespace='public'::regnamespace and proname=any($1) and prosecdef and proconfig is null`,[[...S13.matchAll(/create or replace function public\.(\w+)\(/g)].map(m=>m[1])])).rows],[[],[]]);
    ok(T+'…the new tables are closed and have row level security',[await Promise.all(['people','friend_ways','handle_log','group_bans','user_bans','user_reports'].map(async t=>[await no(s1p.u,`select * from ${t}`),(await row('select relrowsecurity v from pg_class where oid=$1::regclass',['public.'+t])).v].join())).then(a=>[...new Set(a)]),await no(s1p.u,`select nextval('user_reports_id_seq')`)],[['refused,true'],'refused']);
    ok(T+'my_safety is about oneself only',Object.keys(await call(un,'my_safety')).sort(),['age','blocked','room','strangers']);ok(T+'…the age answer',[(await call(un,'my_safety')).age,(await call(kid,'my_safety')).age,(await call(ad,'my_safety')).age],['none','under','ok']);
    for(const p of[s2p,x,kid])await d.query('delete from auth.users where id=$1',[p.u]);ok(T+'an account that is deleted leaves no row in the new tables',await num(`select (select count(*) from people where user_id=any($1))+(select count(*) from friend_ways where sender=any($1) or target=any($1))+(select count(*) from handle_log where user_id=any($1))+(select count(*) from group_bans where user_id=any($1))+(select count(*) from user_bans where user_id=any($1))+(select count(*) from user_reports where target=any($1) or reporter=any($1))+(select count(*) from blocks where blocker=any($1) or blocked=any($1))`,[[s2p.u,x.u,kid.u]]),0);
    if(closed)ok('the month begins on the first at 04:00 in Japan',await Promise.all(['2026-12-31T18:59:00Z','2026-12-31T19:01:00Z','2026-06-30T23:00:00Z'].map(async t=>(await row('select _month_start($1::timestamptz) v',[t])).v.toISOString())),['2026-11-30T19:00:00.000Z','2026-12-31T19:00:00.000Z','2026-06-30T19:00:00.000Z']);
    await d.close()}

  /* the server's data: words of despair, what is not kept, clean-up, records for the operator, delete, export, a new phone */
  for(const closed of[true,false]){const T=closed?'12b+13 data: ':'12+13 data: ';let old1;
    const W=await world(closed,async X=>{old1=await X.mk('まえのひ');await X.one(old1.u,`insert into sessions(id,started_at,ended_at,minutes,subject,memo) values('m1',now()-interval '1 hour',now()-interval '30 minutes',30,'数学','学校のこと')`).catch(()=>0);
      await X.one(old1.u,`insert into feedback(name,rating,body) values('まえのひ',5,'いい')`).catch(()=>0);await X.d.query(`update profiles set name='消えたい' where user_id=$1`,[old1.u])}),{d,as,one,call,row,num,mk,no}=W;
    const rows=async(sql,p)=>(await d.query(sql,p)).rows,step=async(k=8)=>{for(let i=0;i<k;i++)await d.exec('select _clean_step()')},say=(p,k,b,to=null)=>one(p.u,to?`select send_room_text('cafe-1',$1,$2)`:`select send_room_message('cafe-1','${k}',$1)`,to?[b,to]:[b]);
    /* every row of every table in which a user id stands: {table: rows} */
    const trace=async u=>{const o={};for(const{t}of await rows(`select c.oid::regclass::text t from pg_class c where relkind='r' and relnamespace='public'::regnamespace order by 1`)){const n=await num(`select count(*) from ${t} x where x::text like $1`,[`%${u}%`]);if(n)o[t]=n}return o};
    ok(T+'what was saved before: no memo, no name beside feedback, no such nickname',[await num(`select count(*) from sessions where memo<>''`),await num(`select count(*) from feedback where name<>''`),(await row('select name from profiles where user_id=$1',[old1.u])).name,await num('select count(*) from sessions')],[0,0,'',1]);

    const A=await mk('あやか'),B=await mk('ぶんた'),C=await mk('ちひろ'),K=await mk('けいこ','under');for(const[p,s]of[[A,1],[B,3],[C,5],[K,7]])await sit(W,p,s);
    await call(A,'ask_friend',{handle:B.h});await call(B,'respond_friend',{handle:A.h,accept:true});
    if(closed){const care=JSON.parse(fs.readFileSync(new URL('./care-fixture.json',import.meta.url),'utf8')),src=program(),talk=new Function(src.slice(src.indexOf('const CARE = (() => {'),src.indexOf('const plain = s =>'))+';return careTalk')();
      const sql=async a=>(await rows('select _care(x) v from unnest($1::text[]) with ordinality t(x,i) order by i',[a])).map(r=>r.v);
      ok('care: every sentence of the list, and no study talk or insult',[(await sql(care.care)).every(Boolean),(await sql([...care.ordinary,...care.hostile])).some(Boolean)],[true,false]);
      /* the words of the page and of the server must stay the same: pieces of the sentences put together anew */
      const all=[...care.care,...care.ordinary,...care.hostile],bits=all.flatMap(x=>[x.slice(0,Math.ceil(x.length/2)),x.slice(Math.ceil(x.length/2))]);let r=7;const rnd=n=>(r=(r*1103515245+12345)%2147483648,Math.floor(r/65536)%n),mix=[...all,...Array.from({length:4000},()=>bits[rnd(bits.length)]+['',' ','ー','。','ほんとに'][rnd(5)]+bits[rnd(bits.length)])],db1=await sql(mix);
      ok('care: the server and the page agree on 4000 mixed sentences',[mix.filter((x,i)=>talk(x)!==db1[i]).slice(0,3),db1.filter(Boolean).length>300],[[],true])}
    const n0=await num('select count(*) from room_messages');await W.ways();const to=(await one(A.u,`select chat_scope('cafe-1')`)).to;
    ok(T+'words of despair: the answer is care, nothing is stored; an older app hears an answer it knows; an insult stays an insult',[await say(A,'text','もう死にたい',to),await say(A,'text','しに たい です'),await say(K,'text','消えてしまいたい',['x']),await say(A,'text','死ね',to),await say(A,'text','おつかれ！',to),await num('select count(*) from room_messages')-n0],['care','ng','care','ng','ok',1]);
    ok(T+'…nor as a nickname, dream or subject',await (async()=>{await one(A.u,`select my_profile('死にたい','#112233','')`);await one(A.u,`select set_profile('消えたい',1,1,1)`);await look(W,A,{phase:'focus',subject:'死にたい',ago:0,left:900});await one(A.u,`insert into sessions(id,started_at,ended_at,minutes,subject,memo) values('c1',now()-interval '40 minutes',now()-interval '10 minutes',30,'死にたい','つらい')`).catch(()=>0);
      return[(await row('select name from profiles where user_id=$1',[A.u])).name,await num('select count(*) from people where user_id=$1 and dream<>\'\'',[A.u]),(await row('select subject from seat_claims where user_id=$1',[A.u])).subject,await one(A.u,`select text_ok('死にたい')`),await rows(`select subject,memo,minutes from sessions where user_id=$1`,[A.u])]})(),['あやか',0,'',false,[{subject:'',memo:'',minutes:30}]]);

    /* what is not kept */
    for(const p of[A,B,C,K])await one(p.u,`insert into events(name,props) values('open','{}')`).catch(()=>0);await one(B.u,`insert into feedback(name,rating,body) values('ぶんた',4,'たのしい')`).catch(()=>0);
    ok(T+'usage numbers of somebody under 13 are not kept, feedback has no name',[await num('select count(*) from events where user_id=$1',[K.u]),await num('select count(*) from events'),(await row('select name,body from feedback where user_id=$1',[B.u]))],[0,3,{name:'',body:'たのしい'}]);
    {const y=await mk('ようこ','');await one(y.u,`insert into events(name,props) values('open','{}')`).catch(()=>0);const n=await num('select count(*) from events where user_id=$1',[y.u]);await one(y.u,'select set_chat_age($1)',[`${YEAR-9}-01`]);ok(T+'…and go away when the answer is "under 13"',[n,await num('select count(*) from events where user_id=$1',[y.u])],[1,0])}

    /* clean-up: for every kind one row that is too old and one that is not */
    const put=(sql,...p)=>d.query(sql,p),H="now()-interval ",msg=async(id,u,body,age)=>{await put(`insert into room_messages(id,room_id,user_id,kind,body,created_at,sent_name,shown_to) overriding system value values($1,'cafe-1',$2,'text',$3,${H}'${age}','そのとき',array[$4]::uuid[])`,id,u,body,B.u);return id};
    await d.exec('set session_replication_role=replica');   /* the rows are written as they would stand there after a long time */
    await msg(101,C.u,'ふるい','31 days');await msg(102,C.u,'つうほうされた','31 days');await msg(103,C.u,'まだ','29 days');await put(`insert into message_reports(message_id,reporter,reason,created_at) values(102,$1,'いや',${H}'30 days'),(102,$2,'いや',${H}'31 days')`,A.u,B.u);
    await put(`insert into gifts(sender,receiver,seen,created_at) values($1,$2,true,${H}'91 days'),($1,$2,true,${H}'89 days'),($1,$2,false,${H}'91 days'),($1,$2,false,${H}'366 days')`,A.u,B.u);
    await put(`insert into events(user_id,name,created_at) values($1,'old_one',${H}'14 months'),($1,'new_one',${H}'12 months')`,A.u);await d.exec(`update events set id=-id where name='old_one'`);await put(`insert into feedback(id,user_id,body,created_at) values(-1,$1,'ふるい',${H}'13 months'),(-2,$1,'まだ',${H}'11 months')`,A.u);
    await put(`insert into study_plans(owner,title,starts_at,minutes) values($1,'ふるい',${H}'8 days',30),($1,'まだ',${H}'6 days',30)`,A.u);await put(`insert into rate_hits values($1,'x',${H}'3 days',1),($1,'y',${H}'1 day',1)`,A.u);
    await put(`insert into friend_declines values($1,$2,${H}'4 days'),($2,$1,${H}'2 days')`,C.u,K.u);await put(`insert into friend_ways values($1,$2,'link',${H}'8 days'),($1,$2,'typed',${H}'8 days'),($2,$1,'typed',${H}'31 days')`,C.u,K.u);await put(`insert into handle_log values($1,'oldid',${H}'8 days',${H}'8 days'),($1,'newid',null,${H}'6 days')`,C.u);
    await put(`insert into user_reports(target,reporter,reason,created_at) values($1,$2,'words',${H}'181 days'),($1,$2,'meet',${H}'179 days')`,C.u,A.u);await put(`insert into moderation_cases(kind,ref,body,delete_at) values('message',-1,'x',${H}'1 minute'),('message',-2,'y',now()+interval '1 day')`);
    await put(`insert into ban_marks values('a',1,null,${H}'366 days'),('b',1,${H}'300 days',${H}'400 days'),('c',3,'infinity',${H}'900 days')`);await put(`insert into seat_visits(user_id,room_id,left_at) values($1,'obs-1',${H}'4 hours'),($2,'obs-1',${H}'2 hours')`,C.u,B.u);
    await put(`insert into account_moves(user_id,code_hash,box,expires_at) values($1,'x','box',${H}'1 second')`,C.u);await d.exec('set session_replication_role=origin');
    /* only what a student does: ticks in the town, half a minute apart */
    for(let i=0;i<9;i++){await d.exec(`update server_state set at=now()-interval '31 seconds' where key='sweep'`);await call(B,'tick')}
    const left=async()=>({messages:(await rows('select id from room_messages where id<1000 order by id')).map(r=>+r.id),gifts:await num('select count(*) from gifts'),events:(await rows(`select name from events where name like '%_one'`)).map(r=>r.name),feedback:await num('select count(*) from feedback where id<0'),plans:(await rows('select title from study_plans')).map(r=>r.title),hits:(await rows(`select action from rate_hits where action in('x','y')`)).map(r=>r.action),
      declines:await num('select count(*) from friend_declines'),ways:(await rows('select how from friend_ways')).map(r=>r.how),ids:(await rows(`select handle from handle_log where handle in('oldid','newid')`)).map(r=>r.handle),reports:(await rows('select reason from user_reports')).map(r=>r.reason),marks:(await rows('select key from ban_marks order by 1')).map(r=>r.key),visits:await num(`select count(*) from seat_visits where room_id='obs-1'`),moves:await num('select count(*) from account_moves'),err:(await row(`select body->>'err' e from server_state where key='clean'`)).e});
    ok(T+'clean-up while students use the app: the old rows are gone, the others stay',await left(),{messages:[103],gifts:2,events:['new_one'],feedback:1,plans:['まだ'],hits:['y'],declines:1,ways:['typed'],ids:['newid'],reports:['meet'],marks:['b','c'],visits:1,moves:0,err:null});
    const cs=await rows('select kind,ref::int,name,body,reports,reasons,hidden,reviewed,round(extract(epoch from delete_at-now())/86400)::int days from moderation_cases order by ref');
    ok(T+'…a reported line is kept for the operator, 180 days from the last report; a record whose time is over is gone',cs,[{kind:'message',ref:-2,name:'',body:'y',reports:0,reasons:[],hidden:false,reviewed:false,days:1},{kind:'message',ref:102,name:'そのとき',body:'つうほうされた',reports:2,reasons:['いや'],hidden:false,reviewed:false,days:150}]);
    const adm=(f,...a)=>one('',`select ${f}('secret'${a.map((_,i)=>`,$${i+1}`).join('')})`,a),rep1=async()=>(await adm('admin_reports')).reports.map(r=>[+r.id,r.body,r.n,r.reviewed,r.hidden,r.banned]);
    ok(T+'…the operator page still lists it and can act on it with the same number',[await rep1(),await adm('admin_moderate',102,'ban'),(await call(C,'my_safety')).ban.n,await rep1(),(await row('select acts from moderation_cases where ref=102')).acts.map(a=>a.act),await adm('admin_moderate',102,'unban'),(await call(C,'my_safety')).ban,await adm('admin_moderate',101,'hide'),await adm('admin_moderate',102,'x')],[[[102,'つうほうされた',2,false,false,false]],'ok',1,[[102,'つうほうされた',2,true,true,true]],['ban'],'ok',undefined,'no','no']);
    await d.exec(`create function boom() returns trigger language plpgsql as $$ begin raise exception 'boom'; end $$; create trigger boom before delete on gifts for each row execute function boom(); update gifts set seen=true,created_at=now()-interval '100 days'`);const t5=[];for(let i=0;i<9;i++){await d.exec(`update server_state set at=now()-interval '31 seconds' where key='sweep'`);t5.push((await call(B,'tick')).res)}
    ok(T+'…a job that fails stops nobody and leaves its reason',[[...new Set(t5)],(await left()).err],[['ok'],'6: boom']);await d.exec('drop trigger boom on gifts; drop function boom(); update gifts set seen=true,created_at=now()');
    /* many old lines go in small steps, not at once */
    await d.exec('set session_replication_role=replica');await put(`insert into room_messages(id,room_id,user_id,kind,body,created_at) overriding system value select 1000+g,'cafe-1',$1,'stamp','s1',${H}'40 days' from generate_series(1,2000) g`,C.u);await d.exec(`set session_replication_role=origin; update server_state set body='{"job":0}' where key='clean'`);const c0=()=>num('select count(*) from room_messages where id between 1001 and 3000'),many=[];for(const k of[0,1,1,1]){await step(k);many.push(await c0())}ok(T+'…at most 900 rows at a time',[many[0]-many[1]<=900,many[1]-many[2]<=900,many[2]>0,many[3]],[true,true,true,0]);

    /* the export */
    await W.ways();await d.exec(`update room_messages set created_at=created_at-interval '1 minute' where created_at>now()-interval '10 seconds'`);const gr=await call(A,'create_group',{name:'三年の会',purpose:'exam',public:false});await call(B,'join_group',{id:null,code:gr.code});await call(C,'join_group',{id:null,code:gr.code});await call(A,'create_plan',{title:'数学',map:'cafe',starts:new Date(Date.now()+36e5).toISOString(),minutes:60});await call(A,'block_user',{handle:K.h});
    await one(A.u,`select set_profile('獣医',1,1,1)`);const ex=await call(A,'my_data');
    ok(T+'export: everything about oneself',[ex.profile.handle,ex.profile.dream,ex.age.over13,ex.sessions.length,ex.friends.map(f=>[f.handle,f.state]),ex.blocks.map(b=>b.name),ex.groups.map(g=>[g.name,g.leader]),ex.plans.some(p=>p.title==='数学'&&p.mine),ex.messages.some(m=>m.body==='おつかれ！'),ex.events.length>0,ex.feedback.length>0,ex.seat.room],[A.h,'獣医',true,1,[[B.h,'friend']],['けいこ'],[['三年の会',true]],true,true,true,true,'cafe-1']);
    ok(T+'…no permanent number of anybody else, not told: reports about oneself; six an hour',[[B,C,K].filter(p=>JSON.stringify(ex).includes(p.u)).length,JSON.stringify(await call(C,'my_data')).includes('meet'),await (async()=>{let x;for(let i=0;i<6;i++)x=await call(A,'my_data');return x})(),await no('',`select my_data()`)],[0,false,{error:'limit'},'refused']);

    /* delete */
    await W.ways();await call(C,'report_user',{who:'@'+B.h,reason:'words',place:'friend'});await d.exec(`update user_bans set at=now()-interval '2 days'`);await say(C,'stamp','s4');const mC=+(await row(`select id from room_messages where user_id=$1 and body='s4'`,[C.u])).id;await one(B.u,`select report_message($1,'いや')`,[mC]);
    await call(C,'group_report',{id:gr.id,reason:'words'});await adm('admin_moderate',mC,'ban');const mark=(await call(C,'my_safety')).mark;
    const seen0=await trace(C.u);ok(T+'before: the account stands in many tables',Object.keys(seen0).length>=10,true);
    ok(T+'delete: ok, and no table knows the account any more',[await call(C,'delete_my_account'),await trace(C.u),await num('select count(*) from auth.users where id=$1',[C.u])],['ok',{},0]);
    ok(T+'…the reported line and the reports stay for the operator without the account, the name, the @ID and the dream',[(await adm('admin_cases',false)).cases.filter(c=>c.gone&&c.kind==='message'&&c.body!=='y').map(c=>[c.body,c.name,c.handle,c.detail.dream??'',c.detail.subject??'']),(await adm('admin_people')).people.map(p=>[p.handle,p.n]),(await adm('admin_cases',true)).cases.filter(c=>c.kind!=='message').map(c=>[c.kind,c.reasons,c.gone]).sort(),await adm('admin_moderate',mC,'ban'),await adm('admin_moderate',mC,'keep')],[[['s4','','','',''],['つうほうされた','','','','']],[[B.h,1]],[['group',['words'],false],['person',['meet'],true]],'no','ok']);
    const nw=await mk('またきた','');ok(T+'…a stop goes on: the mark of the device is still known, and the next step is the next one',[await call(nw,'carry_ban',{key:mark}),(await call(nw,'my_safety')).ban.n,await call(nw,'ask_friend',{handle:B.h}),await (async()=>{await call(B,'report_user',{who:nw.h,reason:'words'});await d.exec(`update user_bans set at=now()-interval '2 days'; update ban_marks set at=now()-interval '2 days'`);const id=(await adm('admin_people')).people.find(p=>p.handle===nw.h).id;return[await adm('admin_person',id,'ban'),(await call(nw,'my_safety')).ban.n,(await row('select n from ban_marks where key=$1',[mark])).n]})()],['banned',1,'banned',['ok',2,2]]);
    ok(T+'delete: a group gets a new leader and goes on, its report stays; the last member takes the group along',await (async()=>{const r=[await call(A,'delete_my_account'),await trace(A.u),(await as(B.u,'select name,mine,members from my_groups()'))];r.push(await call(B,'delete_my_account'),await num('select count(*) from groups'),(await adm('admin_cases',false)).cases.filter(c=>c.kind==='group').map(c=>[c.name,c.gone]));return r})(),['ok',{},[{name:'三年の会',mine:true,members:1}],'ok',0,[['三年の会',true]]]);
    ok(T+'…visitors cannot; pressed once more: ok',[await no('','select delete_my_account()'),await call(A,'delete_my_account')],['refused','ok']);
    ok(T+'an account removed in the dashboard: the same (the place of today goes with the next clean-up)',await (async()=>{const p=await mk('けすひと'),q=await mk('ともだち'),z=await mk('さんにん');await sit(W,p,9);await sit(W,q,11);await call(p,'ask_friend',{handle:q.h});await call(z,'ask_friend',{handle:p.h});await say(p,'stamp','s5');const m=+(await row(`select id from room_messages where user_id=$1`,[p.u])).id;await one(q.u,`select report_message($1,'いや')`,[m]);await call(q,'report_user',{who:p.h,reason:'sexual',place:'friend'});await call(p,'create_group',{name:'ひとりの会',purpose:'exam',public:false});
      await d.query('delete from auth.users where id=$1',[p.u]);const t=await trace(p.u);delete t.seat_visits;delete t.room_days;return[t,(await adm('admin_cases',true)).cases.slice(0,2).map(c=>[c.kind,c.gone]).sort()]})(),[{},[['message',true],['person',true]]]);

    /* a new phone */
    await W.ways();const key=c=>c.repeat(64),O=await mk('ふるいひと'),N=await mk('あたらしい',''),F=await mk('ともだに'),G=await mk('ともださ'),Q=await mk('もんだい'),R=await mk('りえ');
    for(const[p,s]of[[O,13],[F,15],[Q,17],[R,1]])await sit(W,p,s);for(const p of[F,G]){await call(O,'ask_friend',{handle:p.h});await call(p,'respond_friend',{handle:O.h,accept:true})}await call(R,'ask_friend',{handle:O.h});await call(O,'block_user',{handle:Q.h});
    await one(O.u,`select set_profile('船長になる',1,1,1)`);await call(O,'set_privacy',{strangers:true,room:true});await call(O,'change_handle',{handle:'sencho'});await call(O,'gift_to',{tok:await tokOf(W,O,F)});await say(O,'text','こんにちは',(await one(O.u,`select chat_scope('cafe-1')`)).to);await say(F,'text','やあ',(await one(F.u,`select chat_scope('cafe-1')`)).to);
    for(const p of[O,N]){await one(p.u,`insert into sessions(id,started_at,ended_at,minutes,subject) values('same',now()-interval '3 hours',now()-interval '150 minutes',30,'英語')`).catch(()=>0);await one(p.u,`insert into events(name,props) values('open','{}')`).catch(()=>0)}await one(O.u,`insert into sessions(id,started_at,ended_at,minutes) values('mine',now()-interval '2 hours',now()-interval '90 minutes',30)`).catch(()=>0);
    const g1=await call(O,'create_group',{name:'船の会',purpose:'exam',public:false});await call(F,'join_group',{id:null,code:g1.code});await call(N,'join_group',{id:null,code:g1.code});const lk=await call(O,'my_link');await call(R,'claim_invite',{handle:'sencho'});await call(Q,'report_user',{who:'@sencho',reason:'words'});await call(N,'open_link',{handle:G.h});
    /* the new device has already met one of the friends and asked another one */
    await one(N.u,'select set_chat_age($1)',['2008-04']);await call(N,'ask_friend',{handle:F.h});await call(N,'ask_friend',{handle:O.u.slice(0,3)});const box='FF2.'+'A'.repeat(4000);
    ok(T+'move: the code is announced, ten minutes; wrong answers',[(({ok,until})=>[ok,Math.round((until-Date.now())/6e4)])(await call(O,'move_start',{key:key('a'),box})),await call(O,'move_start',{key:'x',box}),await call(O,'move_start',{key:key('a'),box:''}),await call(O,'move_start',{key:key('a'),box:'x'.repeat(1000001)}),(await call(O,'move_state')).state,(await call(N,'move_state')).state],[[true,10],{error:'invalid'},{error:'invalid'},{error:'size'},'waiting','none']);
    ok(T+'…the server keeps neither the code nor what the device sent for it',JSON.stringify(await rows('select * from account_moves')).includes(key('a')),false);
    ok(T+'…a second code makes the first one useless',[(await call(O,'move_start',{key:key('b'),box})).ok,await call(N,'move_take',{key:key('a')}),await call(O,'move_take',{key:key('b')}),await call(N,'move_finish',{key:key('b')})],[true,{error:'no'},{error:'self'},'no']);
    ok(T+'…five wrong codes, then a pause of ten minutes; another device is not held up',[await (async()=>{const o=[];for(let i=0;i<6;i++)o.push((await call(R,'move_take',{key:key(String(i))})).error);return o})(),(await call(R,'move_take',{key:key('b')})).error],[['no','no','no','no','limit','limit'],'limit']);
    const tk=await call(N,'move_take',{key:key('b')});ok(T+'…the new device gets the box, twice if it must; nobody else does; nothing has moved yet',[tk.box===box,(await call(N,'move_take',{key:key('b')})).ok,(await call(G,'move_take',{key:key('b')})).error,(await call(G,'move_finish',{key:key('b')})),(await call(O,'move_state')).state,(await call(O,'my_safety')).moved,(await friends(W,O)).length],[true,true,'no','no','taken',undefined,3]);
    const before=await trace(O.u);
    ok(T+'…finish: once more gives the same answer',[await call(N,'move_finish',{key:key('b')}),await call(N,'move_finish',{key:key('b')}),(await call(G,'move_take',{key:key('b')})).error,await call(O,'move_state')],['ok','ok','no',{moved:true,state:'moved'}]);
    ok(T+'…every row has moved: the old account stands only in the note about the move',[Object.keys(before).length>=15,await trace(O.u),(await row('select box from account_moves where user_id=$1',[O.u])).box],[true,{account_moves:1},null]);
    ok(T+'…the new device has the @ID, friends, blocks, groups, records, dream, answers, link',[(await call(N,'my_profile',{name:null,color:null,country:null})),(await friends(W,N)).map(f=>[f.handle,f.state]).sort(),(await as(N.u,'select name from my_blocks()')).map(b=>b.name),(await as(N.u,'select name,mine,members from my_groups()')),(await rows('select id from sessions where user_id=$1 order by id',[N.u])).map(r=>r.id),(await row('select dream from people where user_id=$1',[N.u])).dream,(({age,strangers,room,moved})=>[age,strangers,room,moved])(await call(N,'my_safety')),(await call(N,'my_link')).key===lk.key,(await adm('admin_people')).people.some(p=>p.handle==='sencho')],
      [{handle:'sencho',invited:1},[[F.h,'friend'],[G.h,'friend'],[R.h,'received']].sort(),['もんだい'],[{name:'船の会',mine:true,members:2}],['mine','same'],'船長になる',['ok',true,true,undefined],true,true]);
    ok(T+'…the friend still reads the lines, the blocked person still meets nobody',await (async()=>{await sit(W,N,13);const a=(await look(W,F)).chat.filter(m=>m.body==='こんにちは').length,b=(await look(W,N)).chat.filter(m=>m.body==='やあ').length,c=(await look(W,Q)).people.find(p=>p.seat===13);return[a,b,c]})(),[1,1,{seat:13,hidden:true}]);
    ok(T+'…the older device: a new app can tell, an older app goes on as a new person',[(await call(O,'tick')).moved,(await call(O,'tick')).res,(await call(O,'my_safety')).moved,await call(O,'ask_friend',{handle:F.h}),await call(O,'change_handle',{handle:'sencho2'}),await call(O,'report_user',{who:F.h,reason:'words'}),await call(O,'open_link',{handle:F.h}),(await call(O,'move_start',{key:key('c'),box})).error,await (async()=>{const p=await call(O,'my_profile',{name:'ふるいひと',color:null,country:null});return[p.moved,/^ff[0-9a-f]{6}$/.test(p.handle)]})(),(await sit(W,O,9)).res,(await look(W,O)).seat,await call(O,'request_friend',{handle:F.h}),(await friends(W,O)).length],[true,'ok',true,'moved','moved','moved','moved','moved',[true,true],'ok',9,'limit',0]);
    /* what waits, groups and stops fit the answer that is left */
    {const a=await mk('じゅうご'),s=await mk('しらない'),c=await mk('じゅうに','under'),pg=await call(s,'create_group',{name:'だれでも会',purpose:'exam',public:true});await call(s,'ask_friend',{handle:a.h});await call(a,'join_group',{id:null,code:pg.code});const seen=(await friends(W,a)).map(f=>f.state);await call(a,'move_start',{key:key('1'),box});await call(c,'move_take',{key:key('1')});
      ok(T+'move from 13 or over to a device that answered under 13: the waiting request is out of sight, public groups are left',[seen,await call(c,'move_finish',{key:key('1')}),(await call(c,'my_safety')).age,(await friends(W,c)).length,(await friends(W,s)).map(f=>f.state),(await as(c.u,'select * from my_groups()')).length],[['received'],'ok','under',0,['sent'],0]);
      const u0=await mk('みとさ',''),a2=await mk('じゅうろく');await call(s,'ask_friend',{handle:u0.h});await call(u0,'move_start',{key:key('2'),box});await call(a2,'move_take',{key:key('2')});ok(T+'…from unanswered to 13 or over: the request arrives',[await call(a2,'move_finish',{key:key('2')}),(await friends(W,a2)).map(f=>f.state)],['ok',['received']]);
      const o=[];for(const[i,oa,na]of[['3','','ok'],['4','ok','']]){const p=await mk('とまる',oa),q=await mk('とまに',na),st=i==='3'?p:q;await d.query(`insert into user_bans(user_id,n,until,key) values($1,1,now()+interval '5 days',$2)`,[st.u,i.repeat(32)]);await call(p,'move_start',{key:key(i),box});await call(q,'move_take',{key:key(i)});await call(q,'move_finish',{key:key(i)});await sit(W,q,17);o.push(await say(q,'stamp','s1'))}ok(T+'…a stop of the one account stops the chat of both together, whoever had answered',o,['banned','banned'])}
    {const i=await mk('まねき'),w=await mk('きたひと');await call(w,'claim_invite',{handle:i.h});const b=(await call(w,'my_data')).profile.invited_by;await call(i,'block_user',{handle:w.h});ok(T+'export: who invited, but not after a block',[b,(await call(w,'my_data')).profile.invited_by],[i.h,undefined])}
    /* stricter wins, and back to the first device */
    const U=await mk('ゆうき','under'),V=await mk('ぶいさん');await d.query(`insert into user_bans(user_id,n,until,key) values($1,2,now()+interval '20 days',$2)`,[V.u,'f'.repeat(32)]);await call(V,'move_start',{key:key('d'),box});await call(U,'move_take',{key:key('d')});await call(U,'move_finish',{key:key('d')});
    ok(T+'move: the stricter one stays (under 13, a stop, the place outside a group)',[(await call(U,'my_safety')).age,(await call(U,'my_safety')).ban.n,(await call(U,'my_safety')).mark,(await call(V,'my_safety')).ban.n],['under',2,'f'.repeat(32),2]);
    await call(N,'move_start',{key:key('e'),box});await call(O,'move_take',{key:key('e')});ok(T+'…back to the first device: it is the account again, the other one has moved',[await call(O,'move_finish',{key:key('e')}),(await call(O,'my_safety')).moved,(await call(N,'my_safety')).moved,(await call(O,'my_profile',{name:null,color:null,country:null})).handle,await trace(N.u)],['ok',undefined,true,'sencho',{account_moves:1}]);
    ok(T+'a code can be taken back; after ten minutes it is over',[(await call(F,'move_start',{key:key('9'),box})).ok,await call(F,'move_cancel'),await call(F,'move_cancel'),(await call(G,'move_take',{key:key('9')})).error,await (async()=>{await call(F,'move_start',{key:key('8'),box});await d.exec(`update account_moves set expires_at=now()-interval '1 second' where moved_at is null`);return[(await call(G,'move_take',{key:key('8')})).error,(await call(F,'move_state')).state]})()],[true,'ok','none','no',['no','none']]);
    ok(T+'delete also works after a move, for both',[await call(N,'delete_my_account'),await call(O,'delete_my_account'),await trace(O.u),await trace(N.u)],['ok','ok',{},{}]);

    /* hardening */
    await sit(W,F,15);await one(F.u,`select heartbeat('focus','英語','2000-01-01',false,'ともだに','#112233')`);const age=()=>num(`select round(extract(epoch from now()-since)/3600) from seat_claims where user_id=$1`,[F.u]),h1=await age();await look(W,F,{phase:'idle'});await look(W,F,{phase:'focus',ago:9e8,left:60});
    ok(T+'a session began at most 12 hours ago',[h1,await age()],[12,12]);ok(T+'nobody without a sign-in changes anything',[await call({u:''},'respond_friend',{handle:F.h,accept:true}).catch(()=>'refused')],['refused']);
    ok(T+'visitors have no right on any table and only the operator functions; no helper can be called',[(await rows(`select c.relname from pg_class c where relkind='r' and relnamespace='public'::regnamespace and (has_table_privilege('anon',oid,'select') or has_table_privilege('anon',oid,'insert') or has_table_privilege('anon',oid,'update') or has_table_privilege('anon',oid,'delete') or has_table_privilege('authenticated',oid,'update') or has_table_privilege('authenticated',oid,'delete') or has_table_privilege('authenticated',oid,'truncate'))`)).map(r=>r.relname),
      [...new Set((await rows(`select proname from pg_proc where pronamespace='public'::regnamespace and has_function_privilege('anon',oid,'execute')`)).map(r=>r.proname.split('_')[0]))],(await rows(`select proname from pg_proc where pronamespace='public'::regnamespace and proname like '\\_%' and has_function_privilege('authenticated',oid,'execute')`)).map(r=>r.proname),(await rows(`select relname from pg_class where relkind='r' and relnamespace='public'::regnamespace and has_table_privilege('authenticated',oid,'select') order by 1`)).map(r=>r.relname),(await rows(`select relname from pg_class where relkind='r' and relnamespace='public'::regnamespace and not relrowsecurity`)).length],[[],['admin'],[],['maps','rooms','seat_claims','seat_layout','sessions'],0]);
    ok(T+'codes of groups: six letters of the alphabet without look-alikes',(await rows('select _gcode() c from generate_series(1,300)')).every((r,i,a)=>/^[A-HJ-NP-Z2-9]{6}$/.test(r.c)&&a.findIndex(x=>x.c===r.c)===i),true);
    /* schema11.sql alone once more: what the tables themselves still hold */
    await d.exec(sqlOf('schema11.sql'));await say(F,'stamp','s6');const m6=+(await row(`select max(id) id from room_messages where user_id=$1`,[F.u])).id;await one(G.u,`insert into sessions(id,started_at,ended_at,minutes,memo) values('z',now()-interval '1 hour',now(),30,'メモ')`).catch(()=>0);await d.query(`insert into message_reports(message_id,reporter) values($1,$2)`,[m6,G.u]);await d.query('delete from room_messages where id=$1',[m6]);
    ok(T+'schema11.sql alone once more: no memo, reported lines are kept, delete and move work',[(await row(`select memo from sessions where user_id=$1`,[G.u])).memo,await num(`select count(*) from moderation_cases where ref=$1`,[m6]),(await call(F,'move_start',{key:key('7'),box})).ok,await call(F,'delete_my_account'),await trace(F.u)],['',1,true,'ok',{}]);
    await d.close()}
}
console.log(fail?`\n${fail} check(s) failed`:'\nall checks passed');process.exit(fail?1:0);
