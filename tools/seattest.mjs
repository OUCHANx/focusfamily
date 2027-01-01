/* The live room with two browsers against the stand-in server (started here): node seattest.mjs [12b|12|11] [pics]
   A studies and locks the phone for 25 minutes, B still sees A focusing, A comes back and ends normally; then: a seat somebody took a moment earlier, another
   screen of the same account, the server away and back, a full sign-up limit (new, and come back with a pass that has run out), a hanging connection, the server library that does not load, the clock of the device moved
   (with the page shown and hidden), a place whose free chairs are kept by solo cards, the profile card, a page that knew the older database, and the requests of an hour.
   11 = a database without schema12.sql: everything works, but the seat of a locked phone cannot be kept there.
   Runs without the 3D scene (much faster); with "pics" the scene is built and screenshots go to tools/shots. */
import {ready} from './lib/app.mjs';import {MODE,PICS,NEW,SAFE,API,mock,W,until,b,ok,user,online,mock_,seen,world,said,pic,ghost,over} from './roomlab.mjs';

console.log(`--- schema ${MODE}`);const tA=Date.now();
const A=await user('localhost','あお'),B=await user('127.0.0.1','びー',{seat:6});
await ok('both are let in',await online(A)&&await online(B),await A.evaluate(()=>__t.Presence.room+' '+__t.Presence.old)+` ${Date.now()-tA} ms`);
await ok('the app knows which database it has',await A.evaluate(()=>__t.Presence.old)===!NEW);
/* the two are friends: minutes focused at the same time in the same room count double */
await until(()=>A.evaluate(()=>__t.Friends.ready),15e3);const hb=await until(()=>B.evaluate(()=>__t.Friends.ready&&__t.Friends.handle),15e3);await A.evaluate(h=>__t.Friends.request(h),hb);
if(!NEW)await B.evaluate(()=>__t.Friends.refresh());
await ok('friend request: the dot shows with the next call',!!await until(()=>B.evaluate(()=>!document.getElementById('frDot').hidden),30e3));
const ha=await A.evaluate(()=>__t.Friends.handle);await B.evaluate(async h=>{await __t.Presence.call('respond_friend',{p_handle:h,p_accept:true});await __t.Friends.refresh()},ha);await A.evaluate(()=>__t.Friends.refresh());
/* what the finished tasks of the story have paid: it comes with the same card, but is no friend bonus */
const tasks=()=>A.evaluate(()=>__t.Quests.CH.reduce((n,c)=>n+c.qs.reduce((m,q)=>m+(__t.P.qc?.[c.id+'-'+q.id]?q.pay??q.akari:0),0)+(__t.P.qb?.[c.id]?c.bonus?.akari??c.bonus??0:0),0));
const lamps=await A.evaluate(()=>__t.MC.akari),tasks0=await tasks();
await A.evaluate(()=>{__t.sit(3,true);__t.S.mode=50;__t.start()});
await ok('sitting and starting are shown at once',await A.evaluate(()=>__t.P.seat===3&&__t.S.phase==='focus'));
const f1=await until(async()=>{const x=await seen(B,'あお');return x?.phase==='focus'&&x},70e3);await ok('B sees A focusing',!!f1&&f1.seat===3,JSON.stringify(f1));
await ok('no permanent id of others in the page',!NEW||await B.evaluate(()=>[...__t.Presence.peers.values()].every(p=>/^[0-9a-f]{12}$/.test(p.id))));
if(PICS){await B.evaluate(()=>{const a=document.querySelector('#people button[data-s="3"]');a&&a.click()});await W(3000);await pic(B,'B-card')}

await B.evaluate(()=>{__t.S.mode=0;__t.start()});await ok('A sees the friend B focusing',!!await until(()=>A.evaluate(()=>[...__t.Presence.peers.values()].some(p=>p.friend&&p.phase==='focus')),70e3));

/* chat comes with the same call: written words between friends */
await A.evaluate(()=>__t.Chat.show());await until(()=>A.evaluate(()=>__t.Chat.scope?.text),25e3);const sent=await A.evaluate(async()=>[await __t.Chat.send('text','がんばろうね'),document.querySelector('#chatP [role=status]')?.textContent,JSON.stringify(__t.Chat.scope),__t.Presence.room]);await A.evaluate(()=>__t.Chat.close());await B.evaluate(()=>__t.Presence.push(0));
await ok('chat: a friend reads the words, the dot shows',!!await until(()=>B.evaluate(()=>__t.Chat.list.some(m=>m.body==='がんばろうね'&&m.name==='あお')&&!document.getElementById('chatDot').hidden),10e3),sent.join()+' '+await B.evaluate(()=>JSON.stringify([__t.Chat.list,__t.Chat.wanted(),__t.Chat.age(),document.getElementById('b-chat').hidden,__t.Presence.room])));

/* the phone is locked for 25 minutes */
await W(1500);await A.evaluate(()=>__lock(true));await W(700);await mock_('calls?reset=1');
await world(25,A,B);const uidA=await A.evaluate(()=>__t.Presence.uid);
await W(NEW?66e3:3e3);
const f2=NEW?await seen(B,'あお'):await until(async()=>!(await seen(B,'あお')),70e3);
if(NEW)await ok('phone locked for 25 minutes: B still sees A focusing',f2?.phase==='focus'&&f2.m>=25,JSON.stringify(f2));else await ok('old database: B sees A leave (as before)',!!f2);
await ok('a hidden page sends nothing',!(await mock_('calls')).some(c=>c.user===uidA));
await A.evaluate(()=>{__t.msgs.length=0;__lock(false)});await W(2500);
await ok('A is back on the same seat, the session runs on',await A.evaluate(()=>__t.P.seat===3&&__t.S.phase==='focus'&&__t.Presence.seat0===3),await A.evaluate(()=>[__t.P.seat,__t.S.phase,__t.Presence.seat0,Math.round((Date.now()-__t.S.start)/60e3)].join()));
await ok('the clock check did not touch the timer',!await said(A,'時計'));
await world(26,A,B);
const end=await until(()=>A.evaluate(()=>__t.S.phase==='break'&&JSON.parse(localStorage.getItem('focusfamily.v1.sessions')||'[]').at(-1)?.min),15e3);await ok('the session ends normally with 50 minutes',end===50,end);
const won=await A.evaluate(()=>__t.MC.akari-Object.values(JSON.parse(localStorage.getItem('focusfamily.v1.days')||'{}')).reduce((n,d)=>n+(d.p?.one?5:0)+(d.p?.goal?10:0)+(d.p?.more?5:0),0))-lamps,paid=await tasks()-tasks0;if(NEW)await ok('friend bonus counted from the times, also for the locked phone',won-paid>=115&&won-paid<=120,`${won-paid} (50 + 20 + up to 50), and ${paid} for finished tasks`);
await ok('B sees the break',!!await until(async()=>(await seen(B,'あお'))?.phase==='break',70e3));
await ok('the record is uploaded',!!await until(()=>A.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.outbox')||'[]').length===0),20e3));

/* a seat somebody took a moment earlier: at once here, then moved to the next free one with one line */
await B.evaluate(()=>{__t.leave();__t.msgs.length=0});await W(1500);
const g=await ghost(),room=await A.evaluate(()=>__t.Presence.room),n=+room.split('-')[1];
let g1;if(NEW)g1=await g.call('enter_room',{p_map:'grand',p_n:n,p_seat:12,p_name:'なつ七',p_color:'#aa5500'});else{await g.call('join_room_n',{p_map:'grand',p_n:n});g1={seat:12,r:await g.call('claim_seat',{p_room:room,p_seat:12,p_solo:false,p_name:'なつ七',p_color:'#aa5500'})}}
const t0=Date.now();/* B has not read the room since */await B.evaluate(()=>{__t.Presence.peers.delete(12);__t.sit(12,true)});const quick=await B.evaluate(()=>__t.P.seat);
const mv=await until(()=>B.evaluate(()=>__t.P.seat>=0&&__t.P.seat!==12&&__t.Presence.seat0===__t.P.seat&&__t.P.seat),10e3);await ok('taken seat: moved to the next free one',g1.seat===12&&quick===12&&!!mv,`first ${quick}, then ${mv}, ${Date.now()-t0} ms`);await ok('… with one line',await said(B,'空いている席に移りました'));

/* … between strangers only stamps */
if(NEW){await g.call('set_chat_age',{p_ym:'2008-04'});await g.call('tick',{p_room:room});const s1=await g.call('send_room_message',{p_room:room,p_kind:'text',p_body:'はじめまして'});await W(4e3);const s2=await g.call('send_room_message',{p_room:room,p_kind:'stamp',p_body:'s5'});await B.evaluate(()=>__t.Presence.push(0));
  await ok('chat: a stamp of a stranger arrives, the words do not',!!await until(()=>B.evaluate(()=>__t.Chat.list.some(m=>m.kind==='stamp')),10e3)&&await B.evaluate(()=>!__t.Chat.list.some(m=>m.body==='はじめまして')),[s1,s2].join())}
/* somebody who blocks B: a figure without a name or anything else, for as long as the seat is taken */
if(NEW){const tb=(await g.call('tick',{p_room:room})).people.find(p=>p.name==='びー')?.t;await ok('block by the token of the room',await g.call('block_by',{p_tok:tb})==='ok');
  await B.evaluate(()=>__t.Presence.push(0));const h=await until(()=>B.evaluate(()=>{const p=__t.Presence.peers.get(12);return p?.hidden&&JSON.stringify(p)}),30e3);await ok('blocked: the seat stays taken, by a figure without a name',!!h&&!h.includes('なつ七')&&await B.evaluate(()=>!document.body.innerText.includes('なつ七')&&__t.occ[12]?.hidden===true),h)}
/* between two calls people stand up by their own planned end; one who is still there comes back with the next call */
if(NEW){const e=await B.evaluate(async()=>{const X=__t.Presence,p=[...X.peers.values()].find(p=>p.name==='あお');if(!p)return'no あお';p.until=Date.now()-121e3;await new Promise(r=>setTimeout(r,1500));const r=X.peers.has(p.seat)?'still there':'left';X.push(0);return r});
  await ok('the planned end is over: the person stands up by the clock of this screen',e==='left',e);await ok('… and is read again when the server still has the seat',!!await until(()=>seen(B,'あお'),30e3))}

/* counts in the town */
await B.evaluate(()=>__t.goPlace('city').catch(()=>{}));const cnt=await until(()=>B.evaluate(()=>__t.Presence.cnt.grand>=2&&__t.Presence.cnt.grand),20e3)||await B.evaluate(()=>__t.Presence.cnt.grand);await ok('town: people counted per place',cnt>=2,cnt);
await ok('town: an idle seat is given back',!!await until(()=>B.evaluate(()=>__t.Presence.seat0<0),10e3));

/* the same account on a second screen (sit(n, true): a sample person may be shown on that chair) */
if(NEW){const A2=await user('localhost','あお',{},{ctx:A.context(),quick:1});await online(A2);/* right after a round of the first screen: it must not take its seat back in the second between standing up and sitting down */await A.evaluate(async()=>{const X=__t.Presence;while(X.busy||X.dueAt)await new Promise(r=>setTimeout(r,20));await X.step()});await A2.evaluate(()=>__t.leave());await W(800);await A2.evaluate(()=>{__t.sit(20,true)});
  const aw=await until(()=>A.evaluate(()=>__t.Presence.away),75e3);await ok('second screen: the first one steps back and says so',!!aw&&await said(A,'べつの画面'));
  await W(3000);await ok('… and does not fight for the seat',await A2.evaluate(()=>!__t.Presence.away&&__t.Presence.seat0===20));await A2.close();
  await A.evaluate(()=>{__t.sit(3,true)});await ok('a tap brings the first screen back',!!await until(()=>A.evaluate(()=>!__t.Presence.away&&__t.Presence.seat0===3),10e3))}

/* a second browser of the account only walks into a room while the phone studies: the seat stays, also when somebody else asks for it */
{await A.evaluate(()=>{__t.finish(false);__t.S.mode=25;__t.start()});await until(()=>A.evaluate(()=>__t.Presence.seat0===3&&!__t.Presence.dueAt&&!__t.Presence.busy),10e3);await W(1500);const ls=await A.evaluate(()=>({...localStorage})),D2=await user('localhost','x',{},{quick:1});
  await D2.evaluate(ls=>{localStorage.clear();for(const k in ls)localStorage.setItem(k,ls[k]);const p=JSON.parse(localStorage.getItem('focusfamily.v1.prefs'));p.seat=-1;p.city=true;p.roomPick={};localStorage.setItem('focusfamily.v1.prefs',JSON.stringify(p));localStorage.removeItem('focusfamily.v1.timer')},ls);await D2.reload();await D2.waitForFunction(()=>window.__t);await until(()=>D2.evaluate(()=>__t.Presence.online),40e3);const x=await ghost();await x.call('join_room_n',{p_map:'grand',p_n:1});
  for(const n of[0,2]){await A.evaluate(()=>__t.Presence.push(0));await mock_('calls?reset=1');await D2.evaluate(async n=>{__t.P.roomPick=n?{grand:n}:{};await __t.goPlace('city');await __t.switchMap('grand')},n);await W(4000);const c=(await mock_('calls')).map(c=>c.call).join(' '),r=await x.call('claim_seat',{p_room:'grand-1',p_seat:3,p_solo:false,p_name:'だれか',p_color:'#aa5500'});
    await ok('second browser walks into '+(n?'another':'the same')+' room: the seat of the session stays',r==='taken'&&!c.includes('leave_seat'),r+' '+c);if(NEW||!n)await ok('… and it says that the app is in use elsewhere',await D2.evaluate(()=>__t.Presence.away&&__t.msgs.some(m=>m.startsWith('べつの画面でこのアプリを使っています'))))}
  await ok('… the session goes on in its seat',await A.evaluate(async()=>{await __t.Presence.step();return !__t.Presence.away&&__t.Presence.seat0===3&&__t.S.phase==='focus'}));
  /* the other screen only stands somewhere, and the seat here is gone: the session takes a seat again instead of saying that the others see one over there */
  if(NEW){await A.evaluate(()=>{__t.msgs.length=0});await D2.evaluate(async()=>{const X=__t.Presence;await X.call('leave_seat');await X.call('enter_room',{p_map:'obs',p_n:null,p_seat:null})});await mock_('calls?reset=1');await A.evaluate(()=>__t.Presence.push(0));await ok('… and takes it again when the other screen only stands in a room',!!await until(async()=>(await mock_('calls')).some(c=>c.call==='rpc/enter_room') /* before that nothing has happened yet */&&A.evaluate(()=>__t.Presence.room==='grand-1'&&__t.Presence.seat0===3&&!__t.Presence.away),10e3)&&!await said(A,'べつの画面'))}
  await D2.close();await A.evaluate(()=>{__t.finish(false)})}

/* a block that got no answer: the lines and the name are gone at once, nobody can be written to, and it is sent again by itself */
{const x=await ghost(),y=await ghost(),ans=[];for(const[g,n,i]of[[x,'ぜっと',22],[y,'わい',24]])for(const[f,arg]of[['my_profile',{p_name:n,p_color:'#aa5500',p_country:'JP'}],['set_chat_age',{p_ym:'2008-04'}],['join_room_n',{p_map:'grand',p_n:1}],['claim_seat',{p_room:'grand-1',p_seat:i,p_solo:false,p_name:n,p_color:'#aa5500'}],['send_room_message',{p_room:'grand-1',p_kind:'stamp',p_body:g===x?'s1':'s5'}]])ans.push(f+' '+JSON.stringify(await g.call(f,arg)));
  await ok('two others sit down and send a stamp',ans.filter(a=>/^(claim_seat|send_room_message) "ok"$/.test(a)).length===4,ans.filter(a=>!a.startsWith('my_profile')).join(', '));
  await A.evaluate(()=>{__t.Chat.show();__t.Presence.push(0)});const find=()=>A.evaluate(()=>__t.Chat.list.find(r=>r.body==='s1'&&!r.mine)?.id);const id=await until(find,20e3);await A.route(/rpc\/(block_by|block_user)$/,r=>r.abort());await A.evaluate(async id=>{__t.msgs.length=0;const m=__t.Chat.list.find(x=>x.id===id);await __t.People.block({msg:m,tok:m.t,handle:m.handle,uid:m.user_id})},id);await A.evaluate(()=>__t.Presence.step());await W(2500);
  const st=()=>A.evaluate(()=>({line:__t.Chat.list.some(r=>r.body==='s1'&&!r.mine),other:__t.Chat.list.some(r=>r.body==='s5'&&!r.mine),name:[...__t.Presence.peers.values()].some(p=>p.name==='ぜっと'),seat:__t.Presence.peers.has(22),scope:__t.Chat.scope,wait:__t.Chat.shut.length}));let s=await st();
  await ok('a block without an answer: said, lines and name gone, the seat stays taken, no readers',!!id&&await said(A,'つながりしだいブロック')&&!s.line&&s.other&&!s.name&&s.seat&&!s.scope&&s.wait===1,JSON.stringify(s));
  await A.unroute(/rpc\/(block_by|block_user)$/);await A.evaluate(()=>__t.Presence.push(0));await ok('… sent again by itself',!!await until(async()=>(await st()).wait===0,20e3));await A.evaluate(()=>__t.Presence.step());await W(1500);s=await st();await ok('… and then the server keeps it',!s.line&&(!NEW||!s.name)&&s.other,JSON.stringify(s));await A.evaluate(()=>__t.Chat.close())}

/* the device itself is offline, right after a call: in the town and at home nothing says that the connection is back before an answer came */
for(const where of['town','home']){const T=await user('localhost','まち',{city:true},{quick:1});await until(()=>T.evaluate(()=>__t.Presence.online),40e3);if(where==='home')await T.evaluate(()=>__t.goPlace('my'));await W(2500);
  await T.evaluate(()=>{__t.msgs.length=0;__ev.length=0;window.__gone=0;setInterval(()=>{if(document.getElementById('netChip').hidden&&!navigator.onLine)__gone++},50)});await T.context().setOffline(true);await W(800);await T.evaluate(()=>{__gone=0});await W(where==='town'?200:9000);if(where==='town'){await T.click('#netChip');await T.click('#bcard [data-net]');await W(9000)}
  const r=await T.evaluate(()=>({gone:__gone,ev:__ev.filter(x=>x==='reconnect').length,off:!navigator.onLine}));await ok(`offline in the ${where}: the chip stays, no 「つながりました」, no reconnect counted`,r.off&&!r.gone&&!r.ev&&!await said(T,'つながりました'),JSON.stringify(r));
  await T.context().setOffline(false);await ok('… and it goes away when the server has answered',!!await until(()=>T.evaluate(()=>document.getElementById('netChip').hidden&&__ev.includes('reconnect')),20e3));await T.close()}

/* the server is away */
await mock_('net?mode=down').catch(()=>{});await A.evaluate(()=>{__t.finish(false);__t.start();__t.msgs.length=0});
const chipOf=p=>p.evaluate(()=>!document.getElementById('netChip').hidden&&document.getElementById('netChip').textContent);const chip=await until(()=>chipOf(A),20e3);await ok('server away: one chip',chip==='オフライン'&&await A.evaluate(()=>document.querySelectorAll('#netChip').length===1),chip);await pic(A,'A-offline');
await A.evaluate(()=>document.getElementById('netChip').click());await A.evaluate(()=>document.querySelector('#bcard [data-net]').click());await ok('… the button tries at once and says that it did not work',!!await until(()=>A.evaluate(()=>document.querySelector('#bcard .net-still')?.textContent.startsWith('まだつながりません')),12e3));await pic(A,'A-offline-card');
await ok('… and the timer runs on',await A.evaluate(()=>__t.S.phase==='focus'&&__t.P.seat===3));
/* nobody is counted as being here now after some minutes without an answer */
{const chip=()=>A.evaluate(()=>document.getElementById('placeChip').innerText.replace(/\s+/g,' ')),c0=await chip();await A.evaluate(()=>{__t.Presence.lostAt-=241e3});const c1=await until(async()=>{const x=await chip();return !x.includes('いま')&&x},18e3);await ok('offline for 4 minutes: the room no longer counts people who are here now',c0.includes('いま')&&!!c1,c0+' → '+c1)}
await mock_('net?mode=ok').catch(()=>{});const back=await until(()=>A.evaluate(()=>!__t.Presence.lost&&__t.Presence.seat0===3),80e3);await ok('server back: connected again without a reload, the card is closed',!!back&&await A.evaluate(()=>document.getElementById('bcard').hidden));await ok('… counted as reconnect',await A.evaluate(()=>window.__ev.includes('reconnect')));await pic(A,'A-back');
await ok('… and the chip goes away',!!await until(()=>A.evaluate(()=>document.getElementById('netChip').hidden),6e3));

/* a hanging connection: entering a room does not wait for it */
await A.evaluate(()=>{__t.finish(false);__t.leave()});await W(1200);await fetch(API+'/mock/net?mode=slow');
const t1=Date.now();A.evaluate(()=>{__t.switchMap('class').catch(()=>{})});const cl=await until(()=>A.evaluate(()=>__t.P.map==='class'&&__t.occ.length>0),5e3);await ok('hanging connection: the next place opens at once',!!cl,Date.now()-t1+' ms');
await ok('… and every request ends after 8 s',!!await until(()=>A.evaluate(()=>__t.Presence.fails>0),PICS?40e3:12e3));await fetch(API+'/mock/net?mode=ok');

/* the limit for sign-ups from one address */
await fetch(API+'/mock/net?mode=limit');const C=await user('localhost','でぃー',{seat:8},{quick:1});
const busy=await until(()=>chipOf(C),15e3);await ok('sign-up limit: said calmly',busy==='こみあっています',busy);if(PICS){await ready(C);await pic(C,'C-busy');await C.evaluate(()=>document.getElementById('netChip').click());await W(600);await pic(C,'C-busy-card');await C.evaluate(()=>document.querySelector('#bcard .x').click())}
await C.evaluate(()=>{__t.start()});await ok('… the student can study',await C.evaluate(()=>__t.S.phase==='focus'));await fetch(API+'/mock/net?mode=ok');
await C.evaluate(()=>{__t.Presence.waitMs=0});await ok('… and gets in later by itself',!!await until(()=>C.evaluate(()=>__t.Presence.online&&__t.Presence.seat0===8&&!__t.Presence.lost),15e3));

/* the clock of the device is moved by 50 minutes during a session: nothing is won */
if(NEW){await W(1500);await C.evaluate(()=>{__t.msgs.length=0;__clock(50*60e3)});await until(()=>said(C,'時計'),12e3);const c=await C.evaluate(()=>({ph:__t.S.phase,m:(Date.now()-__t.S.start)/60e3,n:JSON.parse(localStorage.getItem('focusfamily.v1.sessions')||'[]').length}));await ok('clock moved forward: the session goes on as before',c.ph==='focus'&&c.m<5&&!c.n&&await said(C,'時計'),JSON.stringify(c))}

/* … the same on a phone: the clock is changed in the settings, so the page is hidden meanwhile */
if(NEW){await C.evaluate(()=>{__t.msgs.length=0;__lock(true)});await W(800);await C.evaluate(()=>{__clock(51*60e3);__lock(false)});await until(()=>C.evaluate(()=>Date.now()-__t.S.start<6*60e3),12e3);const c=await C.evaluate(()=>({ph:__t.S.phase,m:(Date.now()-__t.S.start)/60e3,n:JSON.parse(localStorage.getItem('focusfamily.v1.sessions')||'[]').length}));await ok('clock changed while the page was hidden: nothing is won',c.ph==='focus'&&c.m<6&&!c.n,JSON.stringify(c));
  /* … and while it stays hidden (a hidden page looks at the clock once a minute) */
  await C.evaluate(()=>{__t.msgs.length=0;__lock(true)});await W(800);await C.evaluate(()=>__clock(51*60e3));await until(()=>C.evaluate(()=>Date.now()-__t.S.start<8*60e3),75e3);const h=await C.evaluate(()=>({ph:__t.S.phase,m:(Date.now()-__t.S.start)/60e3}));await ok('… also when the page stays hidden',h.ph==='focus'&&h.m<8,JSON.stringify(h));await C.evaluate(()=>__lock(false))}

/* the library for the server does not load: tried again after 8 seconds, without a reload */
{let hang=true,n=0;const D=await user('localhost','はん',{seat:14},{quick:1,route:p=>p.route(/supabase-js/,r=>{n++;if(!hang)r.continue()})});const f=await until(()=>D.evaluate(()=>__t.Presence.fails>0),25e3);hang=false;
  await ok('server library hangs: counted as no answer',!!f,`${n} tries`);await ok('… connected later without a reload',!!await until(()=>D.evaluate(()=>__t.Presence.online&&__t.Presence.seat0>=0),40e3),`${n} tries`);
  /* a page that found the older database notices the new functions by itself */
  if(MODE==='12b'){await D.evaluate(()=>{__t.Presence.old=true;__t.Presence.oldAt=performance.now()-61e3;__t.Presence.push(0)});await ok('a page from before the new functions finds them by itself',!!await until(()=>D.evaluate(()=>!__t.Presence.old&&__t.Presence.seat0>=0&&__t.Presence.peers.size>0),20e3))}await D.close()}

/* a student whose pass has run out (after an hour) comes back while too many ask at the same moment, a whole school behind one address: the same person as before, with the same friends.
   Only a sign-in that the server calls over makes a new person */
{const J=await user('localhost','じー',{seat:17},{quick:1}),KEY="Object.keys(localStorage).find(k=>/^sb-.*-auth-token$/.test(k))",who=()=>J.evaluate(()=>__t.Presence.uid);await online(J);
  const kept=()=>J.evaluate(`(k=>k?JSON.parse(localStorage.getItem(k)).user.id:'')(${KEY})`),
    back=async mode=>{await fetch(API+'/mock/net?mode='+mode);await J.evaluate(`(k=>{const s=JSON.parse(localStorage.getItem(k));s.expires_at=Math.floor(Date.now()/1e3)-600;localStorage.setItem(k,JSON.stringify(s));window.__t=null;location.reload()})(${KEY})`);await J.waitForFunction(()=>window.__t,null,{timeout:60e3})};
  const id=await who();await back('limit');const c=await until(()=>chipOf(J),45e3),n=await J.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('/auth/v1/token')).length);
  await ok('come back while too many ask: said calmly, the sign-in stays',c==='こみあっています'&&!!id&&await kept()===id,c);await ok('… and the device has asked once, not again and again',n===1,n+' times');
  await fetch(API+'/mock/net?mode=ok');await J.evaluate(()=>{__clock(130e3);__t.Presence.waitMs=0});await ok('… a little later the same person is in again',!!await until(()=>J.evaluate(()=>__t.Presence.online),20e3)&&await who()===id);
  /* the clock of the device is two hours behind, as somebody sets it for a game: the library takes its pass for good, the server does not any more. Then it is two hours ahead */
  {const asked=async f=>{await (await fetch(API+'/mock/calls?reset=1')).text();await f();return(await (await fetch(API+'/mock/calls')).json()).filter(c=>c.call==='token').length},
    round=()=>J.evaluate(async()=>{const X=__t.Presence;while(X.busy)await new Promise(r=>setTimeout(r,50));await X.step();return X.online&&!X.fails}),
    clock=m=>J.evaluate(m=>__clock(m*60e3),m),old=()=>fetch(API+'/mock/aged?user='+id);let r=[];
    await clock(-120);await old();let k=await asked(async()=>{for(let i=0;i<3;i++)r.push(await round())});
    await ok('a clock that is behind: the pass has run out, and nobody notices',r.every(Boolean)&&k===1&&await who()===id&&!await chipOf(J),`${r} ${k} new passes, ${await chipOf(J)}`);
    await old();r=[];k=await asked(async()=>r=await J.evaluate(()=>Promise.all([1,2,3,4].map(()=>__t.Presence.call('list_friends').then(Array.isArray,e=>e.message)))));
    await ok('… four questions at the same time: all are answered, with one new pass',r.every(x=>x===true)&&k===1,`${r} ${k}`);
    await clock(240);r=[];k=await asked(async()=>{for(let i=0;i<3;i++)r.push(await round())});
    await ok('a clock that is ahead: one new pass, not one for every question',r.every(Boolean)&&k===1&&await who()===id,`${r} ${k} new passes`);
    await clock(-120);
    /* a pass of yesterday, a clock that is nine hours ahead, and no connection: the library writes down "no, and do not ask for a minute". Then the device sets its clock right */
    await J.evaluate(`(k=>{const s=JSON.parse(localStorage.getItem(k));s.expires_at=Math.floor(Date.now()/1e3)-600;localStorage.setItem(k,JSON.stringify(s))})(${KEY})`);
    await clock(540);await fetch(API+'/mock/net?mode=down');await round();const no=await until(()=>J.evaluate(()=>!!__t.Presence.sb.auth.lastRefreshFailure),45e3);
    await fetch(API+'/mock/net?mode=ok');await clock(-540);const yes=await until(()=>round(),15e3);
    await ok('the clock is set right after a "no": the next try gets through, not one nine hours later',!!no&&!!yes&&await who()===id,`${!!no} ${!!yes}`)}
  await back('over');await ok('a sign-in that is over: a new one, without a word from the student',!!await until(()=>J.evaluate(()=>__t.Presence.online),30e3)&&!!await who()&&await who()!==id,[id,await who(),await kept()].map(x=>x?.slice(0,4)).join(' '));await fetch(API+'/mock/net?mode=ok');await J.close()}

/* a place whose free chairs are all kept free by solo cards: a chair in the next room (or, in an older database, a line that says so) */
{for(const i of [0,3,6,9,12,15,18]){const x=await ghost();if(NEW)await x.call('enter_room',{p_map:'obs',p_seat:i,p_solo:true,p_name:'ひとり',p_color:'#335577'});else{await x.call('join_room',{p_map:'obs'});await x.call('claim_seat',{p_room:'obs-1',p_seat:i,p_solo:true,p_name:'ひとり',p_color:'#335577'})}}
  const E=await user('localhost','いー',{map:'obs',seat:1},{quick:1});
  if(NEW)await ok('solo cards beside every free chair: a chair in the next room',!!await until(()=>E.evaluate(()=>__t.Presence.room==='obs-2'&&__t.P.seat>=0&&__t.Presence.seat0===__t.P.seat),30e3));
  else await ok('solo cards beside every free chair: said as it is',!!await until(()=>said(E,'ひとり札で空けて'),30e3)&&await E.evaluate(()=>__t.P.seat<0));
  /* the same when the room closes while the student stands in it */
  if(NEW){await E.evaluate(()=>{__t.leave();__t.msgs.length=0});await W(1500);for(const i of [0,3,6,9,12,15,18]){const x=await ghost();await x.call('enter_room',{p_map:'obs',p_n:2,p_seat:i,p_solo:true,p_name:'ひとり',p_color:'#335577'})}
    await E.evaluate(()=>__t.Presence.push(0));await until(()=>E.evaluate(()=>__t.Presence.peers.size>6),15e3);const s=await E.evaluate(()=>__t.autoSeat());await ok('… also when the room closes while standing in it, with one line',s&&!!await until(()=>E.evaluate(()=>__t.Presence.room==='obs-3'&&__t.P.seat>=0&&__t.Presence.seat0===__t.P.seat),15e3)&&await said(E,'となりの部屋の席'))}
  else await ok('… the automatic seat says the same',await E.evaluate(()=>{__t.msgs.length=0;return !__t.autoSeat()})&&!!await until(()=>said(E,'ひとり札で空けて'),3e3));
  await E.close()}

/* chat lines and readers are asked for only when somebody could see them: the panel or the dot */
{const H=await user('localhost','えっち',{map:'wa',seat:4},{quick:1});await online(H);await until(()=>H.evaluate(()=>__t.Presence.seat0===4&&!__t.Presence.busy),20e3);
  const asks=(what,f)=>H.evaluate(async([f])=>{const X=__t.Presence,a=X.api;let got=null;while(X.busy)await new Promise(r=>setTimeout(r,50));X.api=function(k,x){if(k==='tick'&&!got)got={chat:x.msg!=null,scope:!!x.scope};return a.call(this,k,x)};const un=await new Function('return '+f)()();await X.step();X.api=a;un?.();return JSON.stringify(got)},[f]).then(async g=>ok('chat asked for: '+what[0],g===JSON.stringify({chat:what[1],scope:what[2]}),g));
  await asks(['panel closed, dot on the button',true,false],"()=>{}");
  await asks(['panel open: lines and readers',true,true],"()=>{__t.Chat.show();return()=>__t.Chat.close()}");
  await asks(['chat turned off in the settings',false,false],"()=>{__t.P.chatOff=true;return()=>{__t.P.chatOff=false}}");
  await asks(['… also with the panel open',false,false],"()=>{__t.P.chatOff=true;__t.Chat.open=true;return()=>{__t.P.chatOff=false;__t.Chat.open=false}}");
  await asks(['under 13',false,false],"()=>{const b=__t.P.birth;__t.P.birth=(new Date().getFullYear()-10)+'-01';return()=>{__t.P.birth=b;__t.Chat.under=false}}");
  await asks(['age not asked yet',false,false],"()=>{const b=__t.P.birth,s=__t.Safe.st;__t.P.birth='';__t.Safe.st=s&&{...s,age:'none'};return()=>{__t.P.birth=b;__t.Safe.st=s;__t.Chat.under=false}}");
  await asks(['rules of the chat not read yet',false,false],"()=>{__t.P.chatYes=false;return()=>{__t.P.chatYes=true}}");
  await asks(['no chat button on the screen',false,false],"()=>{const b=document.getElementById('b-chat');b.hidden=true;return()=>{b.hidden=false}}");
  await asks(['behind the dim screen',false,false],"()=>{const b=document.getElementById('sleep');b.hidden=false;return()=>{b.hidden=true}}");
  /* the pauses between two calls */
  const ev=f=>H.evaluate(f=>new Function('return '+f)()(),f);
  const p=await ev("()=>{const X=__t.Presence,C=__t.Chat,out=[],z=document.getElementById('sleep'),keep=X.peers;X.touchAt=performance.now();X.peers=new Map();out.push(X.every());X.peers=new Map([[1,{seat:1}]]);out.push(X.every());C.open=true;C.liveAt=performance.now();out.push(X.every());C.liveAt=performance.now()-61e3;out.push(X.every());C.open=false;__t.S.phase='focus';out.push(X.every());z.hidden=false;out.push(X.every());z.hidden=true;__t.S.phase='idle';X.touchAt=performance.now()-181e3;out.push(X.every());X.peers=keep;return out.map(x=>x/1e3).join()}");await ok('pauses: alone 30 s, with others 20, chat 6, quiet chat 10, session 60, dim 80 (60 before schema12.sql), untouched 60',p===`30,20,6,10,60,${NEW?80:60},60`,p);
  await H.close()}

/* the 3D is drawn again only when something in the room is different: 20 answers without news draw nothing (light quality, no movement) */
{const d=await user('localhost','どろー',{map:'light',seat:3,q:'low'},{quick:1,q:'?3d',vp:{width:360,height:640}});await d.emulateMedia({reducedMotion:'reduce'});/* one fixed picture of the seat: the automatic one changes every 22 s */await d.evaluate(()=>localStorage.setItem('focusfamily.v1.cam','"front"'));await d.reload();await d.waitForFunction(()=>window.__ffDraw?.by.first,null,{timeout:120e3});await online(d);
  const g=await ghost(),is=ph=>NEW?g.call('tick',{p_room:'light-1',p_phase:ph,p_ago:0,p_left:1500}):g.call('heartbeat',{p_phase:ph,p_subject:'',p_since:null,p_solo:false,p_name:'なつ八',p_color:'#aa5500'});if(NEW)await g.call('enter_room',{p_map:'light',p_n:1,p_seat:6,p_name:'なつ八',p_color:'#aa5500'});else{await g.call('join_room_n',{p_map:'light',p_n:1});await g.call('claim_seat',{p_room:'light-1',p_seat:6,p_solo:false,p_name:'なつ八',p_color:'#aa5500'})}await is('focus');await until(()=>d.evaluate(()=>{__t.Presence.push(0);return __t.Presence.peers.has(6)}),20e3);await W(3000);
  /* the minutes of the others ("for 12 minutes") are news once a minute, so one of three rounds may see a picture for them; a picture without news would show in every round */
  let r;for(let k=0;k<3&&r!=='{}';k++)r=await d.evaluate(async()=>{const X=__t.Presence,a={...__ffDraw.by};for(let i=0;i<20;i++){while(X.busy)await new Promise(r=>setTimeout(r,20));await X.step()}await new Promise(r=>setTimeout(r,1500));const o={};for(const[k,v]of Object.entries(__ffDraw.by))if(v!==(a[k]||0)&&k!=='rest')o[k]=v-(a[k]||0);return JSON.stringify(o)});
  await ok('20 answers without news draw no frame',r==='{}',r);
  await is('break');const n0=await d.evaluate(()=>__ffDraw.n);await d.evaluate(()=>__t.Presence.push(0));await ok('… a break of somebody does',!!await until(()=>d.evaluate(n=>__ffDraw.n>n&&[...__t.Presence.peers.values()].some(p=>p.phase==='break'),n0),15e3));await d.close()}

/* the profile card: no @ID of a stranger, a request by the button, live name and friend mark */
{const F=await user('127.0.0.1','えふ',{map:'wa',seat:2},{quick:1}),G=await user('localhost','じー',{map:'wa',seat:6},{quick:1});await online(F);await online(G);await until(()=>F.evaluate(()=>__t.Friends.ready&&__t.Friends.handle),20e3);const hg=await until(()=>G.evaluate(()=>__t.Friends.ready&&__t.Friends.handle),20e3);
  await F.evaluate(()=>__t.Presence.push(0));await until(()=>seen(F,'じー'),30e3);const card=()=>F.evaluate(()=>document.getElementById('prof').innerText);await F.evaluate(()=>__t.select(6));
  /* requests from strangers are off until the other student allows them (schema13.sql); an older database cannot say who allows them, so there is no button */
  const add=()=>F.evaluate(()=>!!document.querySelector('#prof [data-pa=add]'));await until(async()=>(await card()).includes('じー'),10e3);await W(2500);await ok('card: no button for a request to a stranger'+(NEW?', and no @ID':''),!(await add())&&(await card()).includes('じー')&&(!NEW||!(await card()).includes('@')));
  if(SAFE){await G.evaluate(async()=>{await __t.Presence.sb.rpc('set_chat_age',{p_ym:'2008-04'});await __t.Presence.sb.rpc('set_privacy',{p_strangers:true})});await F.evaluate(()=>{__t.Presence.cards.clear();__t.select(-1);__t.select(6)});await ok('… the other student allows requests: the button is there',!!await until(add,10e3));await F.evaluate(()=>document.querySelector('#prof [data-pa=add]').click())}
  else await F.evaluate(h=>__t.Friends.request(h),hg);
  await ok('… sent'+(SAFE?', with the name':''),!!await until(()=>said(F,'に申請しました'),10e3)&&(!SAFE||!!await until(async()=>(await card()).includes('申請中'),10e3)));
  const hf=await F.evaluate(()=>__t.Friends.handle);await G.evaluate(async h=>{await __t.Presence.call('respond_friend',{p_handle:h,p_accept:true});__t.P.nick='じーに';__t.Presence.push(0)},hf);await W(1500);await F.evaluate(()=>__t.Friends.refresh().then(()=>__t.Presence.push(0)));
  await ok('… accepted: the card says friend and shows the new name',!!await until(async()=>{const x=await card();return x.includes('じーに')&&!x.includes('申請中')&&!!await F.evaluate(()=>__t.occ[6]?.friend)},30e3),(await card()).replace(/\s+/g,' ').slice(0,90));await F.close();await G.close()}

/* requests of one hour (intervals counted at 60 times the speed would need fake timers: the plan is read instead, the real rate is measured for 2 minutes) */
if(process.argv.includes('rate')){await mock_('calls?reset=1');const uid=await C.evaluate(()=>__t.Presence.uid);await W(120e3);const r=(await mock_('calls')).filter(c=>c.user===uid);await ok('requests in a session: under 150 an hour',r.length*30<150,`${r.length} in 2 min: ${[...new Set(r.map(c=>c.call))]}`)}
await over();
