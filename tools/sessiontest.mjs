/* Starting and stopping a session, mostly on a phone. One line per check; exits 1 when one fails.
   node tools/sessiontest.mjs [outdir]      (CHROME=/path/to/chrome to choose the browser; ONLY=a,b,c to run some parts; ROOT=/other/checkout to test another copy)
   a  timer setup sheet on phones: はじめる can be tapped at 390x844, 390x664, 360x640, 320x568 and 844x390 (returning student)
   b  the same on a first visit with the coach card
   c  PC: はじめる is not clipped by the panel
   d  reward card: stays, its main button starts the next session during the break; the invitation after a break stays and works
   e  おわる: at once under 60 s; after that the first press arms, the second ends, and the armed state goes away after 4 s (also by keyboard)
   f  standing up during a session: どこへ行く？ says the session is recorded up to now and ended, with the minutes; no browser dialog
   g  phone Back: closes the top dialog / sheet and stays in the app; the app's own page changes still work; Back is never a dead press */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=process.env.ROOT||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=process.argv[2]||path.join(ROOT,'tools','shots','session');fs.mkdirSync(OUT,{recursive:true});
const ONLY=(process.env.ONLY||'').split(',').filter(Boolean),on=k=>!ONLY.length||ONLY.includes(k);
setTimeout(()=>{console.log('FAIL timeout');process.exit(1)},420e3);
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}
  s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')||f.endsWith('.mjs')?'text/javascript':f.endsWith('.json')?'application/json':f.endsWith('.webp')?'image/webp':f.endsWith('.png')?'image/png':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const URL0=`http://127.0.0.1:${srv.address().port}/index.html`;
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}).catch(()=>chromium.launch({channel:'chrome'})).catch(()=>chromium.launch({executablePath:'/opt/pw-browsers/chromium'}));
const W=ms=>new Promise(r=>setTimeout(r,ms));let fail=0;const ok=(n,c,x='')=>{if(!c)fail++;console.log(c?'ok  ':'FAIL',n,c?'':x)};
const PHONES=[[390,844],[390,664],[360,640],[320,568],[844,390]];
/* a student who has used the app before and whose seat is restored on load (prefs.onboarded=false gives the first visit with the coach card) */
async function open(prefs={},opt={}){
  const {clock,first,...copt}=opt;const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ja-JP',timezoneId:'Asia/Tokyo',...copt});
  await ctx.addInitScript(pr=>{if(!/^http/.test(location.protocol)||localStorage.getItem('focusfamily.v1.prefs'))return;const now=Date.now();
    localStorage.setItem('focusfamily.v1.prefs',JSON.stringify(Object.assign({nick:'テスト',onboarded:true,avatar:{hair:1,hc:3,skin:0},color:'#7a2f3a',city:false,map:'grand',seat:5,hintN:9,closetOpen:true,lp:true,dim:false},pr)));
    localStorage.setItem('focusfamily.v1.sessions',JSON.stringify([{id:'s0',start:now-864e5-36e5,end:now-864e5,min:30,subj:'',subjName:'英語',cat:'lang',memo:'',mode:25,pauses:0,pausedMin:0,leaves:0,seat:3,map:'grand'}]))},prefs);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message+' @ '+String(e.stack).split('\n').slice(1,3).join(' / ').slice(0,200)));p.on('dialog',d=>{errs.push('browser dialog: '+d.message());d.accept()});
  if(opt.clock)await p.clock.install();
  await p.goto(URL0+'#room');
  if(opt.first){await W(9000);return{ctx,p,errs}}   /* brand-new visitor: leave the opening dialog alone */
  await p.waitForFunction(()=>document.getElementById('loading')?.hidden!==false&&!document.getElementById('sessBar').hidden,null,{timeout:60e3}).catch(()=>{});await W(1500);
  await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  return{ctx,p,errs}}
/* a real tap; a tap that something else swallows is a failure */
const tap=async(p,sel)=>{try{await p.locator(sel).first().click({timeout:6000});return true}catch(e){console.log('     tap failed:',sel,String(e.message).split('\n').slice(0,4).join(' / ').slice(0,300));return false}};
/* the element is inside the screen and is the top thing at its own centre */
const hit=(p,sel)=>p.evaluate(sel=>{const s=document.querySelector(sel);if(!s||s.hidden)return{ok:false,why:'hidden'};const r=s.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  const inView=r.width>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;return{ok:inView&&!!t&&(t===s||s.contains(t)),y:Math.round(r.top),h:Math.round(r.height),top:t?(t.id||t.className):null}},sel);
const sheet=p=>p.evaluate(()=>{const $=x=>document.getElementById(x),h=$('hudL').getBoundingClientRect(),m=$('menu').getBoundingClientRect(),c=$('coach'),cr=c&&!c.hidden?c.getBoundingClientRect():null,s=$('b-start').getBoundingClientRect(),kids=[...$('hudL').children].filter(k=>!k.hidden&&getComputedStyle(k).display!=='none').map(k=>k.id||k.className);
  const lv=$('b-leave').getBoundingClientRect();
  return{pct:Math.round(h.height/innerHeight*100),aboveBar:h.bottom<=m.top+1,coachClear:!cr||cr.bottom<=h.top+1||cr.right<=h.left+1,timerFirst:kids.indexOf('timer')<kids.indexOf('seatCard'),leaveSmaller:lv.width*lv.height<s.width*s.height&&!!($('dur').compareDocumentPosition($('b-leave'))&Node.DOCUMENT_POSITION_FOLLOWING)}});

async function setupAt(name,prefs){const {ctx,p,errs}=await open(prefs);
  ok(`${name}: ▶ セッションを始める can be tapped`,await tap(p,'#b-sess'));await W(900);
  for(const [w,h] of PHONES){await p.setViewportSize({width:w,height:h});await W(1300);const r=await hit(p,'#b-start'),s=await sheet(p);
    ok(`${name} ${w}x${h}: はじめる is on screen and tappable`,r.ok,JSON.stringify(r));
    ok(`${name} ${w}x${h}: sheet covers at most 72% of the height and ends above the bottom bar`,s.pct<=72&&s.aboveBar,JSON.stringify(s));
    ok(`${name} ${w}x${h}: timer comes before the seat; 席を立つ is after the time control and smaller than はじめる`,s.timerFirst&&s.leaveSmaller,JSON.stringify(s));
    if(prefs.onboarded===false)ok(`${name} ${w}x${h}: coach card does not cover the sheet`,s.coachClear,JSON.stringify(s));
    await p.screenshot({path:path.join(OUT,`setup-${name}-${w}x${h}.png`)})}
  await p.setViewportSize({width:390,height:664});await W(900);
  ok(`${name}: a real tap on はじめる starts the session`,await tap(p,'#b-start')&&await p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.timer')).phase==='focus'));
  ok(`${name}: no script errors`,!errs.length,errs.join(' | '));await ctx.close()}
if(on('a'))await setupAt('returning',{});
if(on('b'))await setupAt('first-visit',{onboarded:false});
if(on('c'))for(const [w,h] of [[1280,720],[1280,800]]){const {ctx,p,errs}=await open({}, {viewport:{width:w,height:h},isMobile:false,hasTouch:false});
  ok(`pc ${w}x${h}: セッションを始める can be clicked`,await tap(p,'#b-sess'));await W(1200);
  const g=await p.evaluate(()=>{const h=document.getElementById('hudL').getBoundingClientRect(),s=document.getElementById('b-start').getBoundingClientRect();return{clip:Math.max(0,Math.round(s.bottom+4-h.bottom)),inCard:document.getElementById('b-start').closest('#timer')!==null}});
  ok(`pc ${w}x${h}: はじめる is not clipped by the panel and stays inside the timer card`,g.clip===0&&g.inCard&&(await hit(p,'#b-start')).ok,JSON.stringify(g));
  await p.screenshot({path:path.join(OUT,`setup-pc-${w}x${h}.png`)});ok(`pc ${w}x${h}: no script errors`,!errs.length,errs.join(' | '));await ctx.close()}
const st=p=>p.evaluate(()=>{const g=k=>JSON.parse(localStorage.getItem('focusfamily.v1.'+k)||'null'),$=x=>document.getElementById(x),vis=e=>!!e&&!e.hidden&&e.getBoundingClientRect().width>0&&getComputedStyle(e).visibility!=='hidden',tm=g('timer')||{},ss=g('sessions')||[];
  return{phase:tm.phase,mode:tm.mode,subj:tm.subjName,n:ss.length,lastMin:ss.length?ss[ss.length-1].min:0,reward:vis($('reward')),rewardTxt:vis($('reward'))?$('reward').innerText.replace(/\s+/g,' '):'',toast:vis($('toast'))?$('toast').innerText.replace(/\s+/g,' '):'',bcard:vis($('bcard'))?$('bcard').innerText.replace(/\s+/g,' '):'',end:vis($('b-end'))?$('b-end').innerText.trim():null,seat:(g('prefs')||{}).seat}});
/* fake clock: minutes pass one at a time so the app's own 1 s loop sees each of them */
const ff=async(p,min)=>{for(let i=0;i<min;i++){await p.clock.fastForward(60e3);await W(90)}await W(900)};
const begin=async p=>{await tap(p,'#b-sess');await W(700);const r=await tap(p,'#b-start');await W(900);return r};
if(on('d')){const {ctx,p,errs}=await open({}, {clock:true});
  ok('d: session starts with real taps',await begin(p)&&(await st(p)).phase==='focus');
  await ff(p,26);let s=await st(p);ok('d: after 25 min the reward card shows and a break runs',s.reward&&s.phase==='break'&&s.n===2&&s.lastMin===25,JSON.stringify(s));
  await ff(p,2);s=await st(p);ok('d: reward card is still there 2 minutes later',s.reward,JSON.stringify(s));await p.screenshot({path:path.join(OUT,'reward.png')});
  await p.evaluate(()=>{const r=document.getElementById('reward').getBoundingClientRect();document.elementFromPoint(r.left+6,r.top+r.height/2).click()});await W(300);ok('d: a tap on the empty paper of the card does not close it',(await st(p)).reward);
  ok('d: もう1回集中する can be tapped',await tap(p,'#rwAgain'));await W(1200);s=await st(p);
  ok('d: it starts the next session at once, same length and subject, with the n-th session toast',s.phase==='focus'&&s.mode===25&&s.subj==='英語'&&!s.reward&&/2回目/.test(s.toast),JSON.stringify(s));
  await ff(p,26);s=await st(p);ok('d: second session completes',s.reward&&s.phase==='break'&&s.n===3,JSON.stringify(s));
  ok('d: 休憩する closes the card',await tap(p,'#rwRest')&&!(await st(p)).reward);
  await ff(p,6);s=await st(p);ok('d: when the break ends an invitation with もう1回集中する shows',s.phase==='idle'&&s.reward&&/休憩おわり/.test(s.rewardTxt)&&/もう1回集中する/.test(s.rewardTxt),JSON.stringify(s));
  await ff(p,2);s=await st(p);ok('d: the invitation is still there 2 minutes later',s.reward,JSON.stringify(s));await p.screenshot({path:path.join(OUT,'invitation.png')});
  ok('d: its main button starts the third session',await tap(p,'#rwAgain')&&(await W(1000),s=await st(p),s.phase==='focus'&&s.mode===25&&!s.reward),JSON.stringify(s));
  ok('d: no script errors, no browser dialogs',!errs.length,errs.join(' | '));await ctx.close()}
const unfold=async p=>{if(await p.evaluate(()=>document.getElementById('hudL').classList.contains('min')))await tap(p,'#timer');await W(600)};
if(on('e')||on('f')){const {ctx,p,errs}=await open({}, {clock:true,viewport:{width:390,height:664}});
 if(on('e')){
  await begin(p);await unfold(p);await p.clock.fastForward(20e3);await W(300);
  ok('e: under 60 s one tap on おわる ends',await tap(p,'#b-end')&&(await W(500),(await st(p)).phase==='idle'));
  await begin(p);await unfold(p);await ff(p,3);
  ok('e: after 3 min the first tap only arms the button',await tap(p,'#b-end')&&(await W(500),true)&&await p.evaluate(()=>{const b=document.getElementById('b-end');return b.innerText.trim()==='もう一度押すとおわります'&&document.getElementById('endSay').textContent==='もう一度押すとおわります'&&JSON.parse(localStorage.getItem('focusfamily.v1.timer')).phase==='focus'}));
  ok('e: the armed button is on screen and tappable',(await hit(p,'#b-end')).ok);await p.screenshot({path:path.join(OUT,'end-armed.png')});
  await p.clock.fastForward(4500);await W(500);let s=await st(p);ok('e: 4 s later it is おわる again and the session still runs',s.end==='おわる'&&s.phase==='focus',JSON.stringify(s));
  await p.focus('#b-end');await p.keyboard.press('Enter');await W(700);s=await st(p);ok('e: keyboard: first Enter arms',s.end==='もう一度押すとおわります'&&s.phase==='focus',JSON.stringify(s));
  await p.keyboard.press('Enter');await W(900);s=await st(p);ok('e: keyboard: second Enter ends and records 3 min',s.phase==='idle'&&s.lastMin===3,JSON.stringify(s));
  await p.evaluate(()=>{document.getElementById('reward').hidden=true})}
 if(on('f')){
  await begin(p);await ff(p,5);
  ok('f: 立つ in the bottom bar can be tapped during a session',await tap(p,'#m-out'));await W(700);let s=await st(p);
  ok('f: どこへ行く？ says the session is recorded with 5分 and ended',/どこへ行く/.test(s.bcard)&&/5分で記録しておわります/.test(s.bcard)&&s.phase==='focus',JSON.stringify(s));await p.screenshot({path:path.join(OUT,'whereto.png')});
  const n0=s.n;ok('f: 席を変える works in one tap (no extra step)',await tap(p,'#bcard [data-w="seat"]')&&(await W(1200),s=await st(p),s.phase==='idle'&&s.n===n0+1&&s.lastMin===5&&s.seat===-1),JSON.stringify(s));
  await p.evaluate(()=>{document.getElementById('reward').hidden=true});await tap(p,'#b-quick');await W(2500);
  ok('f: without a running session the sheet has no such line',await tap(p,'#m-out')&&(await W(600),s=await st(p),/どこへ行く/.test(s.bcard)&&!/おわります/.test(s.bcard)),JSON.stringify(s));
  /* my home: 立つ has no sheet, so the toast right after says it */
  await tap(p,'#bcard [data-w="home"]');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).mine===true,null,{timeout:20e3}).catch(()=>{});await W(6000);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  ok('f: home: タイマー sits at the desk and はじめる is tappable',await tap(p,'#m-timer')&&(await W(1200),(await hit(p,'#b-start')).ok)&&await tap(p,'#b-start'));await W(800);await ff(p,2);
  ok('f: home: 立つ ends and says 2分を記録して',await tap(p,'#m-out')&&(await W(200),/2分を記録して集中をおわりました/.test(await p.evaluate(()=>document.getElementById('msg').textContent)))&&(s=await st(p),s.phase==='idle'&&s.lastMin===2),JSON.stringify(s))}
 ok('e/f: no script errors, no browser dialogs',!errs.length,errs.join(' | '));await ctx.close()}
const nav=p=>p.evaluate(()=>{const $=x=>document.getElementById(x);return{app:true,hash:location.hash,dlg:[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join(),sheets:['bcard','friends','places','drawer','reward','chatP','spkP','prof'].filter(i=>!$(i).hidden).join(),setup:!$('hudL').hidden&&!$('setup').hidden,room:document.body.classList.contains('inroom')}}).catch(()=>({app:false,url:p.url()}));
const goBack=async p=>{await p.goBack({timeout:5000}).catch(()=>null);await W(800);return nav(p)};
if(on('g')){const {ctx,p,errs}=await open({});const s=()=>nav(p),back=()=>goBack(p);const clean=x=>x.app&&x.hash==='#room'&&x.room&&!x.dlg&&!x.sheets&&!x.setup;let x;
  ok('g: store dialog opens',await tap(p,'#m-store')&&(await W(800),(await s()).dlg==='shop'));x=await back();ok('g: Back closes the store dialog and stays in the room',clean(x),JSON.stringify(x));
  ok('g: その他 opens',await tap(p,'#b-info')&&(await W(600),(await s()).sheets==='drawer'));x=await back();ok('g: Back closes その他',clean(x),JSON.stringify(x));
  ok('g: どこへ行く？ opens',await tap(p,'#m-out')&&(await W(600),(await s()).sheets==='bcard'));x=await back();ok('g: Back closes どこへ行く？ and the seat is kept',clean(x)&&await p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).seat)===5,JSON.stringify(x));
  ok('g: timer setup opens',await tap(p,'#b-sess')&&(await W(600),(await s()).setup));x=await back();ok('g: Back closes the timer setup sheet',clean(x),JSON.stringify(x));
  await tap(p,'#b-info');await W(600);ok('g: その他 → きろく goes to the records page',await tap(p,'#drawer [data-go="#log"]')&&(await W(800),x=await s(),x.hash==='#log'&&!x.room),JSON.stringify(x));
  x=await back();ok('g: Back from きろく returns to the room',clean(x),JSON.stringify(x));
  await p.evaluate(()=>{location.hash='#exam'});await W(700);x=await s();ok('g: a page change right after still works',x.hash==='#exam',JSON.stringify(x));x=await back();ok('g: and Back returns to the room again',clean(x),JSON.stringify(x));
  await tap(p,'#m-quest');await W(700);await p.evaluate(()=>document.querySelector('dialog[open] .close')?.click());await W(500);x=await s();ok('g: a dialog closed with its own button',clean(x),JSON.stringify(x));
  x=await back();ok('g: then Back is not a dead press (it leaves, as it would without a sheet)',!x.app,JSON.stringify(x));
  ok('g: no script errors',!errs.length,errs.join(' | '));await ctx.close();
  /* first visit: the character creator must not be skipped with Back, and Back must not be trapped */
  {const {ctx,p,errs}=await open({avatar:null,nick:'',city:true,seat:-1},{first:true});x=await nav(p);ok('g: first visit shows the character creator',x.dlg==='cc',JSON.stringify(x));
   x=await goBack(p);ok('g: Back does not skip the creator',x.app&&x.dlg==='cc',JSON.stringify(x));x=await goBack(p);ok('g: a second Back leaves',!x.app,JSON.stringify(x));await ctx.close()}}
await b.close();srv.close();console.log(fail?`\n${fail} check(s) FAILED`:'\nall checks passed');process.exit(fail?1:0);
