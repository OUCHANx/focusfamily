/* Room chat with three students against local stand-ins (it starts its own, on ports 8792 and 8793; CHAT_PORT=8850 moves both): node chattest.mjs [11|12|12b|13] [out-dir]
   The first word is the last schema file of the database (12b when left out): 11 = before schema12.sql, 12 = after it, 12b = the seats table is closed too, 13 = with schema13.sql.
   Strangers see only stamps; friends and members of the same invitation-code group see written words, with the readers' names shown;
   a third student in the room sees nothing of it; a block ends it at once; a server without schema11.sql means stamps only.
   A stranger's free nickname is not shown beside a stamp; words go to the readers named on the panel and to nobody who sat down since.
   Also: the newest line is in sight on every size, the report question inside the panel, keyboard use, words being typed survive new messages, reports, the operator's ban, students under 13. */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),ARG=process.argv.slice(2),MODE=/^\d+b?$/.test(ARG[0]||'')?ARG.shift():'12b',OUT=ARG[0]||path.join(ROOT,'tools','shots');fs.mkdirSync(OUT,{recursive:true});
const NEW=+process.env.CHAT_PORT||8792,OLD=NEW+1,W=ms=>new Promise(r=>setTimeout(r,ms)),errs=[];let bad=0;
const ok=(n,got,want=true)=>{const p=JSON.stringify(got)===JSON.stringify(want);if(!p)bad++;console.log(`${p?'ok  ':'FAIL'} ${n}${p?'':` → got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`)};
const mock=(port,env={})=>new Promise((yes,no)=>{const c=spawn('node',[path.join(ROOT,'tools','mock-supabase.mjs')],{env:{...process.env,MOCK_PORT:port,...env},stdio:['ignore','pipe','inherit']});c.stdout.on('data',d=>/mock on/.test(d)&&yes(c));c.on('exit',x=>x&&no(new Error('mock '+port+' ended')))});
const mocks=await Promise.all([mock(NEW,{FF_SQL_MAX:MODE}),mock(OLD,{FF_SQL_MAX:10})]);
/* one site per stand-in: the first has the schema files up to the one asked for, the second stops at schema10.sql */
const site=api=>http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end(`window.FOCUSFAMILY_CONFIG={supabaseUrl:"http://localhost:${api}",supabaseKey:"test"};`);return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.js')||f.endsWith('.mjs')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const sN=site(NEW),sO=site(OLD),b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});
const user=async(srv,nick,seat,vp,birth='2008-04')=>{const phone=vp[0]<500||vp[1]<500,ctx=await b.newContext({viewport:{width:vp[0],height:vp[1]},bypassCSP:true /* the stand-in has another address than the one the page allows */,isMobile:phone,hasTouch:phone,locale:'ja-JP',timezoneId:'Asia/Tokyo'});
  await ctx.addInitScript(([n,s,bd])=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:n,onboarded:true,helloD:'2999-12-31',hintN:9,coach:9,birth:bd,chatYes:true,avatar:{hair:0,hc:1,skin:0},city:false,map:'grand',seat:s}))    /* somebody who uses the screen: the news come every few seconds (after some minutes without a touch the app asks less often) */
    setInterval(()=>dispatchEvent(new Event('pointerdown')),10e3)},[nick,seat,birth]);
  const p=await ctx.newPage();p.nick=nick;p.phone=phone;p.api=srv===sN?NEW:OLD;p.on('pageerror',e=>errs.push(nick+': '+e.message));p.on('dialog',d=>{errs.push(nick+': browser pop-up '+d.message());d.accept()});await p.goto(`http://localhost:${srv.address().port}/index.html#room`);return p};
const until=async(f,ms=30000)=>{const t=Date.now();for(;;){let v;try{v=await f()}catch(e){}if(v)return v;if(Date.now()-t>ms)return v;await W(300)}};
/* a call to the stand-in as this student */
const rpc=(p,fn,args={})=>p.evaluate(async([api,fn,args])=>{const k=Object.keys(localStorage).find(k=>/^sb-.*-auth-token$/.test(k)),tok=JSON.parse(localStorage.getItem(k)).access_token;return(await fetch(`http://localhost:${api}/rest/v1/rpc/${fn}`,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tok},body:JSON.stringify(args)})).json()},[p.api,fn,args]);
/* the answers about who can read written words get lost: they come with tick, before schema12.sql by their own call */
const mute=p=>MODE==='11'?p.route('**/rpc/chat_scope',r=>r.abort()):p.route('**/rpc/tick',async r=>{const a=await r.fetch(),j=await a.json();if(j)delete j.scope;await r.fulfill({response:a,json:j})}),unmute=p=>p.unroute(MODE==='11'?'**/rpc/chat_scope':'**/rpc/tick');
/* two calls of an open panel */
const TURN=13000;
/* a real press at the middle of the element, after checking that nothing covers it */
const press=async(p,sel,n=0)=>{
  /* a stamp lies in one of four kinds: its kind is opened first, by a press like that of a student (on a small phone all stamps stand in one row) */
  const k=/^\[data-stamp=s\d+\]$/.test(sel)&&await p.evaluate(s=>{const b=document.querySelector(s);return b&&b.hidden&&!b.getClientRects().length&&b.dataset.g},sel);if(k)await press1(p,`[data-sg=${k}]`);
  try{return await press1(p,sel)}catch(e){if(n<3&&/not attached/.test(e.message)){await W(400);return press(p,sel,n+1)}throw e}};   /* a list may be painted again between finding and pressing */
const press1=async(p,sel)=>{const e=await p.waitForSelector(sel,{state:'visible',timeout:15000});await e.scrollIntoViewIfNeeded();const r=await e.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  const hit=await e.evaluate((e,[x,y])=>{const h=document.elementFromPoint(x,y);return!!h&&(e===h||e.contains(h))},[x,y]);if(!hit)throw new Error(p.nick+': '+sel+' is covered');p.phone?await p.touchscreen.tap(x,y):await p.mouse.click(x,y)};
/* 「ブロックする」 in the sheet: the second press does it */
const block=async p=>{await press(p,'#askD [data-p=block]');await W(500);await press(p,'#askD [data-p=block]')};
const isOpen=p=>p.evaluate(()=>!document.getElementById('chatP').hidden);
const open=async p=>{if(await isOpen(p))await close(p);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await press(p,'#b-chat');await W(1500)};
const close=async p=>{if(await isOpen(p))await press(p,'#chatP [data-ch=close]')};
const state=p=>p.evaluate(()=>{const v=s=>{const e=document.querySelector(s);return!!e&&e.offsetParent!==null};return{rule:document.getElementById('chRule')?.textContent,to:v('#chTo')?document.getElementById('chTo').textContent:'',input:v('#chText'),invite:v('.ch-inv'),stamps:document.querySelectorAll('[data-stamp]').length,msg:document.getElementById('chMsg')?.textContent,
  list:[...document.querySelectorAll('.ch-list li:not(.ch-empty)>span')].map(x=>x.textContent)}});
const dot=p=>p.evaluate(()=>!document.getElementById('chatDot').hidden);
const shot=(p,n)=>p.screenshot({path:path.join(OUT,`chat-${n}.png`)});
const type=async(p,txt)=>{await press(p,'#chText');await p.fill('#chText','');await p.keyboard.type(txt)};
const say=async(p,txt)=>{await W(3300);await type(p,txt);await p.keyboard.press('Enter');await W(1200);return(await state(p)).msg};
const ready=p=>until(()=>p.evaluate(()=>{const e=document.getElementById('b-chat'),r=e.getBoundingClientRect();return Object.keys(localStorage).some(k=>/^sb-.*-auth-token$/.test(k))&&r.width>0&&!e.closest('[hidden]')}),60000);
/* the whole newest line is on screen, with nothing over it */
const lineSeen=p=>p.evaluate(()=>{const l=[...document.querySelectorAll('.ch-list li')].at(-1);if(!l)return false;const r=l.getBoundingClientRect(),x=l.querySelector('span')?.getBoundingClientRect();return[r.top+3,r.bottom-3].every(y=>{const h=document.elementFromPoint((x?x.left:r.left)+6,y);return!!h&&l.contains(h)})});
const names=p=>p.evaluate(()=>[...new Set([...document.querySelectorAll('.ch-list li:not(.ch-empty)>b')].map(x=>x.textContent))]);
const seated=p=>until(async()=>(await rpc(p,'send_room_message',{p_room:'grand-1',p_kind:'stamp',p_body:'bad'}))==='invalid'&&(await rpc(p,'handle_of',{p_user:null}),true));
try{
  {const keys=f=>[...fs.readFileSync(path.join(ROOT,f),'utf8').match(/const STAMPS = \{([\s\S]*?)\}/)[1].matchAll(/(s\d+): "([^"]*)"/g)].map(m=>m[1]+m[2].replace('|','')).sort();ok('the operator page knows the same twelve stamps',[keys('index.html').length,keys('admin.html')],[12,keys('index.html')])}
  const A=await user(sN,'あお',3,[390,844]);await ready(A);const B=await user(sN,'びー',5,[1280,800]);await ready(B);const C=await user(sN,'しー',7,[390,664]);await ready(C);
  for(const p of[A,B,C]){await seated(p);p.h=(await rpc(p,'my_profile',{p_name:p.nick,p_color:'#112233',p_country:''})).handle}await W(5000);
  /* 1. three strangers */
  await open(A);let s=await until(async()=>{const s=await state(A);return s.invite&&s});await shot(A,'1-strangers-390x844');
  ok('strangers: the rule, twelve stamps, no text field, a way to invite',[s?.rule.startsWith('スタンプは部屋のみんなに、文字は友だちと同じグループの人だけに届きます。'),s?.stamps,s?.input,s?.to,s?.invite],[true,12,false,'文字は、友だちが同じ部屋にいるときに送れます。',true]);
  await A.evaluate(()=>window.kept=document.querySelector('[data-stamp=s8]'));await press(A,'[data-stamp=s5]');
  ok('the closed panel of a stranger gets the dot for a stamp',await until(()=>dot(C)));
  await open(B);await open(C);
  ok('the stamp reaches everybody',[(await until(async()=>{const x=(await state(B)).list;return x.length&&x})),(await until(async()=>{const x=(await state(C)).list;return x.length&&x}))],[['ファイト！'],['ファイト！']]);
  await shot(B,'1-strangers-1280x800');await shot(C,'1-strangers-390x664');
  ok('the first eight stamps are never replaced, new ones join their kinds',await A.evaluate(()=>[kept.isConnected,document.querySelector('[data-stamp=s8]')===kept,document.querySelectorAll('[data-stamp]').length]),[true,true,12]);
  /* a nickname changed between stamps carries no words: neither the panel nor the server answer has it */
  for(const w of['きみのことが','えきのまえで']){await rpc(A,'my_profile',{p_name:w,p_color:'#112233',p_country:''});await W(3300);await rpc(A,'send_room_message',{p_room:'grand-1',p_kind:'stamp',p_body:'s5'})}
  await until(async()=>(await state(B)).list.length===3);ok('a stranger is 部屋の人, whatever the nickname says',[await names(B),(await state(B)).list,(MODE==='11'?await rpc(B,'room_messages_since',{p_room:'grand-1',p_after:0}):(await rpc(B,'tick',{p_room:'grand-1',p_msg:0})).chat).map(r=>r.name)],[['部屋の人'],['ファイト！','ファイト！','ファイト！'],['','','']]);
  await shot(B,'1-nickname-1280x800');await rpc(A,'my_profile',{p_name:'あお',p_color:'#112233',p_country:''});
  await W(3300);ok('the server refuses words between strangers',[await rpc(A,'send_room_text',{p_room:'grand-1',p_body:'はじめまして',p_to:[]}),await rpc(A,'send_room_message',{p_room:'grand-1',p_kind:'text',p_body:'はじめまして'})],['no_friend','error']);
  await close(C);
  await press(A,'.ch-inv');await W(600);ok('the button opens the friends panel',await A.evaluate(()=>[document.getElementById('friends').hidden,document.getElementById('chatP').hidden]),[false,true]);await shot(A,'1b-friends-390x844');await A.evaluate(()=>document.getElementById('b-friends').click());
  /* 2. A and B become friends */
  await rpc(B,'request_friend',{p_handle:A.h});await A.evaluate(()=>document.getElementById('friends').hidden&&document.getElementById('b-friends').click());await A.waitForSelector('#friends [data-a=ok]');await W(600);
  ok('a request: name and buttons are in sight without scrolling',await A.evaluate(()=>{const F=document.getElementById('friends');return[F.scrollTop,...['[data-a=ok]','[data-a=no]','[data-a=block]'].map(q=>{const e=F.querySelector(q),r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.bottom-3);return e.contains(h)})]}),[0,true,true,true]);await shot(A,'2a-request-390x844');
  await press(A,'#friends [data-a=ok]');await W(1200);await A.evaluate(()=>document.getElementById('b-friends').click());
  await open(A);await open(B);s=await until(async()=>{const s=await state(A);return s.input&&s});
  ok('a friend in the room: the text field and the name of the reader',[s?.to,s?.input,s?.invite],['届く人：びーさん',true,false]);
  ok('A sends words',await say(A,'がんばろうね'),'');ok('a web address is refused',(await say(A,'https://example.com 見て')).includes('送れません'));
  ok('the friend reads them',await until(async()=>(await state(B)).list.includes('がんばろうね')));await W(500);await shot(A,'2-friends-390x844');await shot(B,'2-friends-1280x800');
  await W(21000);ok('the third student gets no dot for them',await dot(C),false);await open(C);await W(TURN);
  ok('…and sees nothing of them',(await state(C)).list,['ファイト！','ファイト！','ファイト！']);
  /* 2b. a friend who sits down after the names were shown; one lost answer; a friend who switched the chat off */
  await mute(A);await rpc(A,'request_friend',{p_handle:C.h});await rpc(C,'respond_friend',{p_handle:A.h,p_accept:true});   /* the panel does not hear of C yet */
  /* somebody who does not want to live any more: not posted, no scolding, the kind card (safety-25) */
  await W(3300);await type(A,'もう消えたい');await A.keyboard.press('Enter');ok('words of despair open the kind card',!!await until(()=>A.evaluate(()=>document.querySelector('#care')?.open),8000));await shot(A,'care');
  ok('the card says that nothing was sent, the field is empty',await A.evaluate(()=>[/だれにも(とどけて|届けて)いません/.test(document.querySelector('#care').textContent),document.querySelector('#chText').value,document.querySelector('#chMsg').textContent]),[true,'','']);await press(A,'#care .close');await W(4500);
  ok('nobody got them',[(await state(A)).list,(await state(B)).list].flat().some(x=>x.includes('消えたい')),false);
  ok('words go to the readers on the panel, not to the friend who was added since',[await say(A,'しーにはないしょ'),(await state(A)).to],['','届く人：びーさん']);await W(TURN);await unmute(A);
  ok('…B has them, C has not',[(await state(B)).list.includes('しーにはないしょ'),(await state(C)).list.includes('しーにはないしょ')],[true,false]);
  /* the same when sending has to wait for the server first: the page was away for 90 seconds, or its seat has to be taken again. The words go to the people of the moment of the tap */
  for(const[why,txt]of[['the page was away','るすのあいだ'],['the seat is taken again','せきをとりなおす']]){await rpc(A,'remove_friend',{p_handle:C.h});await open(A);await until(async()=>(await state(A)).to==='届く人：びーさん');await W(3300);await type(A,txt);
    await mute(A);await rpc(A,'request_friend',{p_handle:C.h});await rpc(C,'respond_friend',{p_handle:A.h,p_accept:true});if(why!=='the page was away')await rpc(A,'leave_seat');await unmute(A);
    const at=await A.evaluate(away=>{const d=Date.now;if(away){Date.now=()=>d.call(Date)+90e3;setTimeout(()=>Date.now=d,4000)}const to=document.getElementById('chTo').textContent;document.querySelector('.ch-in button').click();return to},why==='the page was away');
    await W(4500);const got=await until(async()=>(await state(B)).list.includes(txt),15e3);await W(TURN);ok(`${why} while a friend sat down: words go only to the people named at the tap`,[at,!!got,(await state(C)).list.includes(txt),!!await until(async()=>(await state(A)).to.includes('しーさん'),40e3) /* schema 11: the readers are asked for every 20 seconds */],['届く人：びーさん',true,false,true])}
  await rpc(A,'remove_friend',{p_handle:C.h});await open(A);await until(async()=>(await state(A)).to==='届く人：びーさん');
  await type(A,'書いているとちゅう');await mute(A);await W(24000);ok('lost answers while typing: field, focus and names stay',await A.evaluate(()=>[document.getElementById('chText').value,document.activeElement.id,document.getElementById('chTo').textContent]),['書いているとちゅう','chText','届く人：びーさん']);await unmute(A);await A.fill('#chText','');
  await rpc(B,'set_chat_on',{p_on:false});await open(A);s=await until(async()=>{const s=await state(A);return!s.input&&s.to&&!s.to.includes('確かめて')&&s});ok('the friend has switched the chat off: not named, and no useless invite button',[s?.to,s?.invite],['いま文字を読める友だちがいません。友だちがチャットを開くと、送れるようになることがあります。',false]);await shot(A,'2b-wait-390x844');
  await rpc(B,'set_chat_on',{p_on:true});await open(A);await until(async()=>(await state(A)).input);
  /* 3. words being typed survive a new message */
  await type(A,'いま数学の');await rpc(B,'send_room_message',{p_room:'grand-1',p_kind:'text',p_body:'わたしは英語'});
  ok('a new message arrives while A is typing',await until(async()=>(await state(A)).list.includes('わたしは英語')));
  ok('…and the words stay in the field, with the focus',await A.evaluate(()=>[document.getElementById('chText').value,document.activeElement.id]),['いま数学の','chText']);
  /* 4. an invitation-code group with C */
  const g=await rpc(A,'create_group',{p_name:'よるの勉強',p_purpose:'exam',p_public:false});await rpc(C,'join_group',{p_id:null,p_code:g.code});
  await open(A);s=await until(async()=>{const s=await state(A);return s.to.includes('しーさん')&&s});ok('friends first, then the group',s?.to,'届く人：びーさん、しーさん');
  await open(C);ok('the group member can answer',await until(async()=>(await state(C)).input&&(await state(C)).to),'届く人：あおさん');
  ok('C sends words',await say(C,'グループからどうぞ'),'');ok('A reads them',await until(async()=>(await state(A)).list.includes('グループからどうぞ')));await W(TURN);ok('B, a stranger to C, does not',(await state(B)).list.includes('グループからどうぞ'),false);
  await shot(C,'4-group-390x664');
  /* 5. other sizes */
  for(const[w,h]of[[360,640],[320,568],[844,390]]){await A.setViewportSize({width:w,height:h});await W(900);if(!await isOpen(A))await open(A);await shot(A,`5-friends-${w}x${h}`);
    await W(3300);const nk=(await state(A)).list.length;await press(A,'[data-stamp=s1]');await until(async()=>(await state(A)).list.length>nk);await W(500);ok(`${w}x${h}: the stamp just sent is in sight`,[(await state(A)).list.at(-1),await lineSeen(A)],['がんばろう',true]);await shot(A,`5b-sent-${w}x${h}`);
    if(w<800){await press(A,'#chText');await W(900);ok(`${w}x${h}: …also while the field is used`,await lineSeen(A));await shot(A,`5c-field-${w}x${h}`);await A.evaluate(()=>document.activeElement.blur());await W(300)}
    ok(`${w}x${h}: stamps are at least 44 px, inside the panel, nothing sticks out sideways`,await A.evaluate(()=>{const P=document.getElementById('chatP'),q=P.getBoundingClientRect(),r=[...P.querySelectorAll('[data-stamp],.ch-more,.ch-in input,.ch-in button')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect());return r.every(x=>x.height>=44&&x.width>=44)&&[...P.querySelectorAll('.ch-more,.ch-in input,.ch-in button')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).every(x=>x.left>=q.left&&x.right<=q.right)&&P.scrollWidth<=P.clientWidth&&[...P.querySelectorAll('[data-stamp]')].every(e=>e.scrollWidth<=e.clientWidth)}))}
  await A.setViewportSize({width:390,height:844});await W(900);if(!await isOpen(A))await open(A);
  /* the newest line is in sight when the panel opens */
  await A.setViewportSize({width:390,height:664});await W(900);await open(A);ok('390x664: the newest line is in sight when the panel opens',await A.evaluate(()=>{const L=document.querySelector('.ch-list');return L.scrollHeight-L.scrollTop-L.clientHeight<4})&&await lineSeen(A));await shot(A,'5-friends-390x664');await A.setViewportSize({width:390,height:844});await W(900);if(!await isOpen(A))await open(A);
  /* keyboard on the PC */
  await close(B);await B.focus('#b-chat');await B.keyboard.press('Enter');await W(700);await B.keyboard.press('Tab');ok('Tab goes into the opened panel',await B.evaluate(()=>document.getElementById('chatP').contains(document.activeElement)));
  await B.keyboard.press('Escape');await W(200);ok('Escape closes it and gives the focus back',await B.evaluate(()=>[document.getElementById('chatP').hidden,document.activeElement.id]),[true,'b-chat']);
  /* 6. B blocks A in the friends panel */
  await close(B);await press(B,'#b-friends');await press(B,`#friends [data-a=block][data-h="${A.h}"]`);await block(B);await W(1500);await B.evaluate(()=>{const f=document.getElementById('friends');if(!f.hidden)document.getElementById('b-friends').click()});
  await open(B);s=await until(async()=>{const s=await state(B);return!s.input&&s.invite&&s});ok('after the block B sees nothing of A, not even stamps, and cannot write',[s?.list,s?.input,s?.to],[['わたしは英語'],false,'文字は、友だちが同じ部屋にいるときに送れます。']);
  await open(A);s=await until(async()=>{const s=await state(A);return s.to==='届く人：しーさん'&&s});ok('A sees at once that B is no longer a reader',s?.to,'届く人：しーさん');
  ok('A writes on to the group',await say(A,'まだいる？'),'');await W(TURN);ok('B does not get it',(await state(B)).list,['わたしは英語']);
  await open(A);await type(A,'だれかいる？');await C.route(/rpc\/(heartbeat|claim_seat|enter_room|tick)$/,r=>r.abort());await rpc(C,'leave_seat');await A.keyboard.press('Enter');   /* the readers were asked for a moment ago, so the field is still there */
  s=await until(async()=>{const s=await state(A);return s.msg&&!s.input&&s},8000)||await state(A);
  ok('the last reader left while A was typing: nothing is sent, the panel says why',[s.msg,s.input],['文字を読める友だちが、いまこの部屋にいません',false]);await shot(A,'6-no-friend-390x844');
  await C.unroute(/rpc\/(heartbeat|claim_seat|enter_room|tick)$/);
  /* 7. report, operator, ban, under 13 */
  await rpc(C,'claim_seat',{p_room:'grand-1',p_seat:7,p_solo:false,p_name:'しー',p_color:'#112233'});await open(C);await until(async()=>(await state(C)).list.includes('まだいる？'));
  const n0=(await state(C)).list.length;await C.evaluate(()=>[...document.querySelectorAll('.ch-list li')].find(l=>l.textContent.includes('まだいる？')).querySelector('[data-rep]').setAttribute('data-t','1'));await press(C,'[data-t="1"]');
  ok('the sheet names the student and the words, five reasons and the block',await C.evaluate(()=>[document.getElementById('askT').textContent,document.querySelectorAll('#askD [data-why]').length,!!document.querySelector('#askD [data-p=block]')]),['あおさん「まだいる？」',5,true]);await shot(C,'7-ask-390x664');
  await press(C,'#askD .close');ok('…closing it changes nothing',(await state(C)).list.length,n0);await press(C,'[data-t="1"], .ch-list li:last-child [data-rep]');await C.setViewportSize({width:844,height:390});await W(700);await shot(C,'7-ask-844x390');await C.setViewportSize({width:390,height:664});await W(700);await press(C,'#askD [data-why=words]');
  ok('the answer says that it was reported and offers the block',await until(()=>C.evaluate(()=>document.getElementById('askT').textContent==='通報しました'&&!!document.querySelector('#askD [data-p=block]'))));await shot(C,'7b-done-390x664');await block(C);
  s=await until(async()=>{const s=await state(C);return s.list.length===1&&s},10000)||await state(C);ok('report and block from the panel: the lines of A are gone',[n0>1,s.list],[true,['グループからどうぞ']]);
  const ad=await(await b.newContext({viewport:{width:1280,height:900},bypassCSP:true})).newPage();ad.on('pageerror',e=>errs.push('admin: '+e.message));ad.on('dialog',d=>d.accept());await ad.goto(`http://localhost:${sN.address().port}/admin.html`);await ad.fill('#pass','secret');await ad.press('#pass','Enter');await ad.click('#t-reps');
  ok('the operator sees the report',await until(()=>ad.evaluate(()=>document.querySelectorAll('#reps [data-act=ban]').length)),1);await ad.click('#reps [data-act=ban]');await ad.click('#reps [data-yes=ban]');await W(4000);
  if(parseInt(MODE)>12){await until(()=>A.evaluate(()=>!!document.querySelector('#chatP .calmline')),40e3);ok('after the ban A reads one calm sentence instead of the chat',await A.evaluate(()=>[/まで、チャット、友だち申請、あかり/.test(document.querySelector('#chatP .calmline')?.textContent),!!document.querySelector('[data-stamp]')]),[true,false])}
  else{await press(A,'[data-stamp=s1]');ok('after the ban A can send nothing',await until(async()=>(await state(A)).msg),'通報があったため、スタンプと文字はしばらく使えません')}
  await A.context().close();await C.context().close();await ad.context().close();
  const K=await user(sN,'ちび',9,[390,844],(new Date().getFullYear()-9)+'-01');await ready(K);await W(5000);await open(K);
  ok('nine years old: no list, no stamps, no field',await K.evaluate(()=>[document.getElementById('chatP').textContent.includes('13歳から'),!!document.querySelector('.ch-list,#chText,[data-stamp]')]),[true,false]);await K.context().close();await B.context().close();
  /* 8. a server without schema11.sql: words are not stopped there, so the app drops those of strangers */
  const D=await user(sO,'でぃー',3,[390,844]);await ready(D);const E=await user(sO,'いー',5,[1280,800]);await ready(E);
  for(const p of[D,E]){await seated(p);p.h=(await rpc(p,'my_profile',{p_name:p.nick,p_color:'#112233',p_country:''})).handle}await W(6000);
  ok('(the older server lets words of strangers through)',await until(async()=>(await rpc(E,'send_room_message',{p_room:'grand-1',p_kind:'text',p_body:'知らない人の文字'}))==='ok'));
  await W(21000);ok('older server: no dot for them',await dot(D),false);await open(D);await W(1500);s=await state(D);await shot(D,'8-old-server-390x844');
  ok('older server: stamps only, the first eight, no field, nothing of the stranger',[s.rule.startsWith('スタンプは、部屋のみんなに届きます。'),s.stamps,s.input,s.to,s.invite,s.list],[true,8,false,'',false,[]]);
  await press(D,'[data-stamp=s1]');await open(E);ok('older server: stamps work',await until(async()=>(await state(E)).list.includes('がんばろう')));
  await rpc(D,'request_friend',{p_handle:E.h});await rpc(E,'respond_friend',{p_handle:D.h,p_accept:true});await close(D);await press(D,'#b-friends');await W(2000);await D.evaluate(()=>document.getElementById('b-friends').click());await open(D);
  ok('older server: words of a friend are shown',(await until(async()=>{const x=(await state(D)).list;return x.includes('知らない人の文字')&&x})),['知らない人の文字','がんばろう']);
}catch(e){bad++;console.log('FAIL',e.message.split('\n')[0]);for(const[i,c]of b.contexts().entries())for(const p of c.pages())await p.screenshot({path:path.join(OUT,`chat-fail-${i}.png`)}).catch(()=>{})}
console.log('schema '+MODE,bad||errs.length?`FAIL (${bad})`:'PASS',errs.join(' | ')||'no page errors');
await b.close();sN.close();sO.close();for(const m of mocks)m.kill();process.exit(bad||errs.length?1:0);
