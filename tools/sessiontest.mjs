/* Starting and stopping a session, mostly on a phone. One line per check; exits 1 when one fails.
   node tools/sessiontest.mjs [outdir]      (CHROME=/path/to/chrome to choose the browser; ONLY=a,b,c to run some parts; ROOT=/other/checkout to test another copy)
   a  timer setup sheet on phones: はじめる can be tapped at 390x844, 390x664, 360x640, 320x568 and 844x390 (returning student)
   b  the same on a first visit with the coach card
   c  PC: はじめる is not clipped by the panel
   d  reward card: stays, its main button starts the next session during the break; the invitation after a break stays and works
   e  終わる: at once under 60 s; after that the first press arms, the second ends, and the armed state goes away after 4 s (also by keyboard)
   f  standing up during a session: どこへ行く？ says the session is recorded up to now and ended, with the minutes; no browser dialog
   g  phone Back: closes the top dialog / sheet and stays in the app; the app's own page changes still work; Back is never a dead press
   h  end signal: chime + vibration at the end of a session and of a break, the dim screen wakes, 終わりの音 off is silent, the notification question only after the student's tap,
      a notification only while the page is hidden, and a page that was frozen past the end handles it at once
   i  screen wake lock: taken while focusing, let go on pause / break / end, taken again when the page is visible again; off by setting; always in strict mode; no error where it is missing or refused
   j  strict mode: leaving for more than 15 s ends the session with only the minutes before leaving, no あかり, no dim screen and one message; a short look away changes nothing; the timer does not complete while away
   k  pause limit: the paused timer shows the time left and the rule; after 5 minutes the session ends, recorded as it stood when the pause began, with its あかり, and one line says so (also when the student comes back later); a shorter pause still resumes
   l  exam / test modes: every block pays あかり like a session of its length (docs/design/rewards.md), block changes ring, the end shows one reward card with the sum and no dim screen; stopping early pays the minutes done
   m  "were you studying?": a focus session whose page was gone for more than 10 minutes is not cut silently: a card asks; さいごまで勉強した records the planned minutes, とちゅうでやめた / やめていた the saved ones,
      勉強していた、続ける goes on with the wall clock; no card after 12 hours, in exam mode, in strict mode or for a paused session; the answer is sent as a usage event
   n  よそ見: counted only when the screen wake lock was held when the page was hidden
   o  reward card on low screens: without any scrolling もう1回集中する, the second button and ✕ are on screen and tappable, also with the pause note, an exam sum, a newly opened building and on the invitation
   p  the sound engine is opened inside the tap that starts or resumes a session (also with the room music off), so the end chime may ring on an iPhone; never when 終わりの音 is off
   q  the middle button of the bar shows the running timer and starts the next session from a break; 場所 stays open during a session and a break; windows up to 600 px wide use the sheet; the sheet has a handle and closes by dragging down;
      a session closed under one minute says one thing, not two opposite ones
   (h-q use stand-ins for sound, vibration, notifications, the screen wake lock and a hidden page: see STUB) */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=process.env.ROOT||path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=process.argv[2]||path.join(ROOT,'tools','shots','session');fs.mkdirSync(OUT,{recursive:true});
const ONLY=(process.env.ONLY||'').split(',').filter(Boolean),on=k=>!ONLY.length||ONLY.includes(k);
setTimeout(()=>{console.log('FAIL timeout');process.exit(1)},(+process.env.LIMIT||1200)*1e3);   /* the whole run takes about 8 minutes on a slow machine; ONLY=m,n runs single parts */
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}
  s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')||f.endsWith('.mjs')?'text/javascript':f.endsWith('.json')?'application/json':f.endsWith('.webp')?'image/webp':f.endsWith('.png')?'image/png':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const URL0=`http://127.0.0.1:${srv.address().port}/index.html`;
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{}).catch(()=>chromium.launch({channel:'chrome'})).catch(()=>chromium.launch({executablePath:'/opt/pw-browsers/chromium'}));
const W=ms=>new Promise(r=>setTimeout(r,ms));let fail=0;const ok=(n,c,x='')=>{if(!c)fail++;console.log(c?'ok  ':'FAIL',n,c?'':x)};
const PHONES=[[390,844],[390,664],[360,640],[320,568],[844,390]];
/* a student who has used the app before and whose seat is restored on load (prefs.onboarded=false gives the first visit with the coach card) */
async function open(prefs={},opt={}){
  const {clock,first,stub,fix,running,...copt}=opt;const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ja-JP',timezoneId:'Asia/Tokyo',...copt});
  /* a moved clock starts at three in the afternoon in Japan, before the saved data is made: late in the evening it would run past midnight into another day */
  if(clock)await ctx.clock.install({time:new Date().toISOString().slice(0,10)+'T06:00:00Z'});
  await ctx.addInitScript(pr=>{if(!/^http/.test(location.protocol)||localStorage.getItem('focusfamily.v1.prefs'))return;const now=Date.now();
    localStorage.setItem('focusfamily.v1.prefs',JSON.stringify(Object.assign({nick:'テスト',onboarded:true,helloD:'2999-12-31',qc:Object.fromEntries('1-first 1-home 1-decor 1-exam 2-hour 2-streak2 2-friend 2-gift 3-five 3-streak5 3-open5 3-rooms3'.split(' ').map(k=>[k,true])),qb:{1:true,2:true,3:true},avatar:{hair:1,hc:3,skin:0},color:'#7a2f3a',city:false,map:'grand',seat:5,hintN:9,closetOpen:true,lp:true,dim:false},pr)));
    localStorage.setItem('focusfamily.v1.sessions',JSON.stringify([{id:'s0',start:now-864e5-36e5,end:now-864e5,min:30,subj:'',subjName:'英語',cat:'lang',memo:'',mode:25,pauses:0,pausedMin:0,leaves:0,seat:3,map:'grand'}]))},prefs);
  if(fix)await ctx.addInitScript(f=>{if(!/^http/.test(location.protocol)||sessionStorage.getItem('fixed'))return;sessionStorage.setItem('fixed','1');const now=Date.now();
    for(const [k,v] of Object.entries(f)){if(k==='timer')for(const x of ['start','seg','hb','pauseAt','hiddenAt','bStart','breakEnd'])if(typeof v[x]==='number')v[x]+=now;localStorage.setItem('focusfamily.v1.'+k,JSON.stringify(v))}},fix);
  await ctx.addInitScript(()=>{if(!/^http/.test(location.protocol))return;const r=sessionStorage.getItem('refix');if(r){sessionStorage.removeItem('refix');localStorage.setItem('focusfamily.v1.timer',r)}});
  if(stub)await ctx.addInitScript(STUB,stub===true?{}:stub);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message+' @ '+String(e.stack).split('\n').slice(1,3).join(' / ').slice(0,200)));p.on('dialog',d=>{errs.push('browser dialog: '+d.message());d.accept()});
  await p.goto(URL0+'#room');
  if(opt.first){await W(9000);return{ctx,p,errs}}   /* brand-new visitor: leave the opening dialog alone */
  /* running: the saved fixture has a session in progress, so the セッションを始める bar is not there and a start-up dialog must stay */
  await p.waitForFunction(run=>document.getElementById('loading')?.hidden!==false&&(run||!document.getElementById('sessBar').hidden),!!running,{timeout:60e3}).catch(()=>{});await W(1500);
  if(!running)await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  return{ctx,p,errs}}
/* stand-ins that count what the app asks the device to do: window.__t = {osc: sound notes made, vib: vibrations, ntf: notifications, ask: permission questions, wl: wake lock requests / releases / held now}.
   window.__hide(true|false) makes the page hidden or visible the way a phone does (the browser lets go of the wake lock when the page hides). o.perm / o.grant: notification permission now / after asking; o.wl=false: no wake lock in this browser. */
function STUB(o){if(!/^http/.test(location.protocol))return;const T=window.__t={osc:0,vib:[],ntf:[],ask:0,wl:{req:0,rel:0,held:0},ac:[]};
  const C=window.AudioContext||window.webkitAudioContext;if(C){for(const n of ['AudioContext','webkitAudioContext'])if(window[n])window[n]=class extends C{constructor(...a){super(...a);T.ac.push({tap:!!(navigator.userActivation&&navigator.userActivation.isActive)})}};   /* sound engines opened, and whether a tap was behind it */
    const f=C.prototype.createOscillator;C.prototype.createOscillator=function(){T.osc++;return f.call(this)}}
  Object.defineProperty(Navigator.prototype,'vibrate',{configurable:true,value(p){T.vib.push(p);return true}});
  class N{constructor(t,x){T.ntf.push({t,body:x&&x.body})}static requestPermission(){T.ask++;N.permission=o.grant||'granted';return Promise.resolve(N.permission)}}N.permission=o.perm||'default';window.Notification=N;
  const live=new Set();
  if(o.wl===false)delete Navigator.prototype.wakeLock;
  else Object.defineProperty(Navigator.prototype,'wakeLock',{configurable:true,get:()=>({request(){T.wl.req++;if(document.hidden||o.wl==='fail')return Promise.reject(new DOMException('no','NotAllowedError'));const s=new EventTarget();s.released=false;s.release=()=>{if(!s.released){s.released=true;live.delete(s);T.wl.rel++;T.wl.held=live.size;s.dispatchEvent(new Event('release'))}return Promise.resolve()};live.add(s);T.wl.held=live.size;return Promise.resolve(s)}})});
  window.__hide=h=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>h});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>h?'hidden':'visible'});
    const ev=()=>document.dispatchEvent(new Event('visibilitychange'));if(h&&o.evFirst)ev();if(h)for(const s of [...live])s.release();if(!h||!o.evFirst)ev()}}
/* a real tap; a tap that something else swallows is a failure. While a session runs the buttons are gone 4 s after the last touch (calmtest.mjs looks at that): a key brings them back first */
const tap=async(p,sel)=>{try{if(sel!=='#sleep'&&await p.evaluate(()=>document.body.classList.contains('calm')||!document.getElementById('sleep').hidden)){await p.keyboard.press('Shift');await W(400)}await p.locator(sel).first().click({timeout:6000});return true}catch(e){console.log('     tap failed:',sel,String(e.message).split('\n').slice(0,4).join(' / ').slice(0,300));return false}};
/* the element is inside the screen and is the top thing at its own centre */
const hit=(p,sel)=>p.evaluate(sel=>{const s=document.querySelector(sel);if(!s||s.hidden)return{ok:false,why:'hidden'};const r=s.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  const inView=r.width>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth;return{ok:inView&&!!t&&(t===s||s.contains(t)),y:Math.round(r.top),h:Math.round(r.height),top:t?(t.id||t.className):null}},sel);
/* その他 in the bottom bar and one of its tiles, both with real taps */
const more=async(p,k)=>await tap(p,'#b-info')&&(await W(400),await tap(p,`#drawer [data-go=${k}]`));
const sheet=p=>p.evaluate(()=>{const $=x=>document.getElementById(x),h=$('hudL').getBoundingClientRect(),m=$('menu').getBoundingClientRect(),c=$('coach'),cr=c&&!c.hidden?c.getBoundingClientRect():null,s=$('b-start').getBoundingClientRect(),kids=[...$('hudL').children].filter(k=>!k.hidden&&getComputedStyle(k).display!=='none').map(k=>k.id||k.className);
  const lv=$('b-leave').getBoundingClientRect();
  return{pct:Math.round(h.height/innerHeight*100),aboveBar:h.bottom<=m.top+1,coachClear:!cr||cr.bottom<=h.top+1||cr.right<=h.left+1,timerFirst:kids.indexOf('timer')<kids.indexOf('seatCard'),leaveSmaller:lv.width*lv.height<s.width*s.height&&!!($('dur').compareDocumentPosition($('b-leave'))&Node.DOCUMENT_POSITION_FOLLOWING)}});

async function setupAt(name,prefs){const {ctx,p,errs}=await open(prefs);
  ok(`${name}: ▶ セッションを始める can be tapped`,await tap(p,'#b-sess'));await W(900);
  for(const [w,h] of PHONES){await p.setViewportSize({width:w,height:h});await W(1300);const r=await hit(p,'#b-start'),s=await sheet(p);
    ok(`${name} ${w}x${h}: はじめる is on screen and tappable`,r.ok,JSON.stringify(r));
    ok(`${name} ${w}x${h}: sheet covers at most 76% of the height and ends above the bottom bar`,s.pct<=76&&s.aboveBar,JSON.stringify(s));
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
  const g=await p.evaluate(()=>{const h=document.getElementById('hudL').getBoundingClientRect(),s=document.getElementById('b-start').getBoundingClientRect();return{clip:Math.max(0,Math.round(s.bottom+4-h.bottom)),inCard:document.getElementById('b-start').closest('#hudL')!==null}});
  ok(`pc ${w}x${h}: はじめる is not clipped by the panel and stays inside its sheet`,g.clip===0&&g.inCard&&(await hit(p,'#b-start')).ok,JSON.stringify(g));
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
  ok('d: it starts the next session at once, same length and subject, and the n-th session is read aloud, not shown',s.phase==='focus'&&s.mode===25&&s.subj==='英語'&&!s.reward&&!s.toast&&/2回目/.test(await p.evaluate(()=>document.getElementById('live').textContent)),JSON.stringify(s));
  await ff(p,26);s=await st(p);ok('d: second session completes',s.reward&&s.phase==='break'&&s.n===3,JSON.stringify(s));
  ok('d: 休憩する closes the card',await tap(p,'#rwRest')&&!(await st(p)).reward);
  await ff(p,6);s=await st(p);ok('d: when the break ends an invitation with もう1回集中する shows',s.phase==='idle'&&s.reward&&/休憩終わり/.test(s.rewardTxt)&&/もう1回集中する/.test(s.rewardTxt),JSON.stringify(s));
  await ff(p,2);s=await st(p);ok('d: the invitation is still there 2 minutes later',s.reward,JSON.stringify(s));await p.screenshot({path:path.join(OUT,'invitation.png')});
  ok('d: its main button starts the third session',await tap(p,'#rwAgain')&&(await W(1000),s=await st(p),s.phase==='focus'&&s.mode===25&&!s.reward),JSON.stringify(s));
  ok('d: no script errors, no browser dialogs',!errs.length,errs.join(' | '));await ctx.close()}
const unfold=async p=>{if(await p.evaluate(()=>document.getElementById('hudL').classList.contains('min')))await tap(p,(await st(p)).phase==='focus'||(await st(p)).phase==='exam'?'#m-go':'#b-sess');await W(600)};
if(on('e')||on('f')){const {ctx,p,errs}=await open({}, {clock:true,viewport:{width:390,height:664}});
 if(on('e')){
  await begin(p);await unfold(p);await p.clock.fastForward(20e3);await W(300);
  ok('e: under 60 s one tap on 終わる ends',await tap(p,'#b-end')&&(await W(500),(await st(p)).phase==='idle'));
  await begin(p);await unfold(p);await ff(p,3);
  ok('e: after 3 min the first tap only arms the button',await tap(p,'#b-end')&&(await W(500),true)&&await p.evaluate(()=>{const b=document.getElementById('b-end');return b.innerText.trim()==='もう一度押すと終わります'&&document.getElementById('endSay').textContent==='もう一度押すと終わります'&&JSON.parse(localStorage.getItem('focusfamily.v1.timer')).phase==='focus'}));
  ok('e: the armed button is on screen and tappable',(await hit(p,'#b-end')).ok);await p.screenshot({path:path.join(OUT,'end-armed.png')});
  await p.clock.fastForward(4500);await W(500);let s=await st(p);ok('e: 4 s later it is 終わる again and the session still runs',s.end==='終わる'&&s.phase==='focus',JSON.stringify(s));
  await p.focus('#b-end');await p.keyboard.press('Enter');await W(700);s=await st(p);ok('e: keyboard: first Enter arms',s.end==='もう一度押すと終わります'&&s.phase==='focus',JSON.stringify(s));
  await p.keyboard.press('Enter');await W(900);s=await st(p);ok('e: keyboard: second Enter ends and records 3 min',s.phase==='idle'&&s.lastMin===3,JSON.stringify(s));
  await p.evaluate(()=>{document.getElementById('reward').hidden=true})}
 if(on('f')){
  await begin(p);await ff(p,5);
  ok('f: 町 in the bottom bar can be tapped during a session',await tap(p,'#m-town'));await W(700);let s=await st(p);
  ok('f: どこへ行く？ says the session is recorded with 5分 and ended',/どこへ行く/.test(s.bcard)&&/5分で記録して終わります/.test(s.bcard)&&s.phase==='focus',JSON.stringify(s));await p.screenshot({path:path.join(OUT,'whereto.png')});
  const n0=s.n;ok('f: 席を変える works in one tap (no extra step)',await tap(p,'#bcard [data-w="seat"]')&&(await W(1200),s=await st(p),s.phase==='idle'&&s.n===n0+1&&s.lastMin===5&&s.seat===-1),JSON.stringify(s));
  await p.evaluate(()=>{document.getElementById('reward').hidden=true});await tap(p,'#m-go');await W(2500);await tap(p,'#b-setBack');await W(500);
  ok('f: without a running session the sheet has no such line',await tap(p,'#m-town')&&(await W(600),s=await st(p),/どこへ行く/.test(s.bcard)&&!/終わります/.test(s.bcard)),JSON.stringify(s));
  await tap(p,'#bcard [data-w="home"]');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).mine===true,null,{timeout:20e3}).catch(()=>{});await W(6000);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  ok('f: home: the middle button sits at the desk and はじめる is tappable',await tap(p,'#m-go')&&(await W(1200),(await hit(p,'#b-start')).ok)&&await tap(p,'#b-start'));await W(800);await ff(p,2);
  ok('f: home: 町 says first that the session ends, 町へ出る ends it and says 2分を記録して',await tap(p,'#m-town')&&(await W(500),/2分で記録して終わります/.test((await st(p)).bcard))&&await tap(p,'#bcard [data-w=out]')&&(await W(200),/2分を記録して集中を終わりました/.test(await p.evaluate(()=>document.getElementById('msg').textContent)))&&(s=await st(p),s.phase==='idle'&&s.lastMin===2),JSON.stringify(s))}
 ok('e/f: no script errors, no browser dialogs',!errs.length,errs.join(' | '));await ctx.close()}
const nav=p=>p.evaluate(()=>{const $=x=>document.getElementById(x);return{app:true,hash:location.hash,dlg:[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join(),sheets:['bcard','friends','places','drawer','reward','chatP','spkP','prof'].filter(i=>!$(i).hidden).join(),setup:!$('hudL').hidden&&!$('setup').hidden,room:document.body.classList.contains('inroom')}}).catch(()=>({app:false,url:p.url()}));
const goBack=async p=>{await p.goBack({timeout:5000}).catch(()=>null);await W(800);return nav(p)};
if(on('g')){const {ctx,p,errs}=await open({});const s=()=>nav(p),back=()=>goBack(p);const clean=x=>x.app&&x.hash==='#room'&&x.room&&!x.dlg&&!x.sheets&&!x.setup;let x;
  ok('g: store dialog opens',await more(p,'store')&&(await W(800),(await s()).dlg==='shop'));x=await back();ok('g: Back closes the store dialog and stays in the room',clean(x),JSON.stringify(x));
  ok('g: その他 opens',await tap(p,'#b-info')&&(await W(600),(await s()).sheets==='drawer'));x=await back();ok('g: Back closes その他',clean(x),JSON.stringify(x));
  ok('g: どこへ行く？ opens',await tap(p,'#m-town')&&(await W(600),(await s()).sheets==='bcard'));x=await back();ok('g: Back closes どこへ行く？ and the seat is kept',clean(x)&&await p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).seat)===5,JSON.stringify(x));
  ok('g: timer setup opens',await tap(p,'#b-sess')&&(await W(600),(await s()).setup));x=await back();ok('g: Back closes the timer setup sheet',clean(x),JSON.stringify(x));
  ok('g: 記録 goes to the records page',await tap(p,'#m-log')&&(await W(800),x=await s(),x.hash==='#log'&&!x.room),JSON.stringify(x));
  x=await back();ok('g: Back from 記録 returns to the room',clean(x),JSON.stringify(x));
  await p.evaluate(()=>{location.hash='#exam'});await W(700);x=await s();ok('g: a page change right after still works',x.hash==='#exam',JSON.stringify(x));x=await back();ok('g: and Back returns to the room again',clean(x),JSON.stringify(x));
  await more(p,'quest');await W(700);await p.evaluate(()=>document.querySelector('dialog[open] .close')?.click());await W(500);x=await s();ok('g: a dialog closed with its own button',clean(x),JSON.stringify(x));
  x=await back();ok('g: then Back is not a dead press (it leaves, as it would without a sheet)',!x.app,JSON.stringify(x));
  ok('g: no script errors',!errs.length,errs.join(' | '));await ctx.close();
  /* first visit: the character creator must not be skipped with Back, and Back must not be trapped */
  {const {ctx,p,errs}=await open({avatar:null,nick:'',city:true,seat:-1},{first:true});x=await nav(p);ok('g: first visit shows the character creator',x.dlg==='cc',JSON.stringify(x));
   x=await goBack(p);ok('g: Back does not skip the creator',x.app&&x.dlg==='cc',JSON.stringify(x));x=await goBack(p);ok('g: a second Back leaves',!x.app,JSON.stringify(x));await ctx.close()}}
/* ---------- step 2: the truth of a session and its end ---------- */
const QUIET={music:{grand:'off',town:'off',my:'off'}};   /* no tune, so every sound note counted is the chime */
const T=p=>p.evaluate(()=>{const $=x=>document.getElementById(x);return{...JSON.parse(JSON.stringify(window.__t)),sleep:!$('sleep').hidden,phaseTxt:$('phase').textContent,msg:$('msg').textContent,hidden:document.hidden}});
const prefsOf=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')));
/* start a session from wherever the timer panel is (folded, setup closed, invitation open) */
const begin2=async p=>{await p.evaluate(()=>{document.getElementById('reward').hidden=true});const v=i=>p.evaluate(i=>{const e=document.getElementById(i);return !!e&&!e.hidden&&e.getBoundingClientRect().width>0},i);
  if(!await v('b-start')){if(await v('b-sess'))await tap(p,'#b-sess');else await tap(p,'#m-go');await W(800)}const r=await tap(p,'#b-start');await W(900);return r&&(await st(p)).phase==='focus'};
const toPage=async(p,h)=>{await p.evaluate(h=>{document.getElementById('reward').hidden=true;location.hash=h},h);await W(700)};
if(on('h')){const {ctx,p,errs}=await open({...QUIET,dim:true},{clock:true,stub:true});
  let x=await T(p);ok('h: nothing asks for notification permission on load',x.ask===0,JSON.stringify(x));
  ok('h: session starts',await begin(p)&&(await st(p)).phase==='focus');
  await ff(p,2);x=await T(p);ok('h: after 60 s untouched the dim screen shows and nothing has rung',x.sleep&&x.osc===0&&x.vib.length===0,JSON.stringify(x));
  await ff(p,24);x=await T(p);let s=await st(p);
  ok('h: at the end the chime plays and the phone vibrates once',x.osc>=4&&x.vib.length===1,JSON.stringify(x));
  ok('h: the dim screen is gone, the reward card shows and nothing says 集中中',!x.sleep&&s.reward&&s.phase==='break'&&x.phaseTxt!=='集中中',JSON.stringify({x,s}));
  ok('h: no notification without the setting',x.ntf.length===0);
  const o1=x.osc;await tap(p,'#rwRest');await ff(p,6);x=await T(p);s=await st(p);
  ok('h: the end of the break rings (softer) and vibrates too',s.phase==='idle'&&x.osc>=o1+2&&x.vib.length===2,JSON.stringify({x,s}));
  /* settings: 終わりの音 off, notification on (the question comes only now) */
  await toPage(p,'#prefs/sound');ok('h: 終わりの音 is on by default and can be tapped',await p.evaluate(()=>document.getElementById('endSnd').checked)&&await tap(p,'#endSnd'));await W(300);
  ok('h: 終わりを通知で知らせる can be tapped',await tap(p,'#endNtf'));await W(500);x=await T(p);let pr=await prefsOf(p);
  ok('h: the permission question came once, after the tap, and both settings are saved',x.ask===1&&pr.endNtf===true&&pr.endSnd===false,JSON.stringify({ask:x.ask,endNtf:pr.endNtf,endSnd:pr.endSnd}));
  await p.screenshot({path:path.join(OUT,'prefs-end.png')});
  const sw=await p.evaluate(()=>['endSnd','endNtf'].map(i=>{const r=document.getElementById(i).closest('.u-row').getBoundingClientRect();return Math.round(r.height)}));ok('h: both rows are at least 44 px high',sw.every(v=>v>=44),JSON.stringify(sw));
  await toPage(p,'#room');const o2=x.osc;ok('h: next session starts',await begin2(p));
  await p.evaluate(()=>window.__hide(true));await ff(p,26);x=await T(p);s=await st(p);
  ok('h: hidden page: the end is still handled at its time, with one notification that names the minutes',s.phase==='break'&&x.ntf.length===1&&/25分/.test(x.ntf[0].body)&&x.ntf[0].t==='Focusfamily',JSON.stringify({x,s}));
  ok('h: with 終わりの音 off there is no chime, the vibration stays',x.osc===o2&&x.vib.length===3,JSON.stringify(x));
  await p.evaluate(()=>window.__hide(false));await W(600);
  /* frozen page: the clock jumps past the end without any timer running, then the page comes back */
  await toPage(p,'#prefs/sound');await tap(p,'#endSnd');await W(300);await toPage(p,'#room');x=await T(p);const o3=x.osc,v3=x.vib.length;
  await unfold(p);ok('h: third session starts',await tap(p,'#b-skip')&&(await W(500),await begin2(p)));
  await ff(p,2);await p.evaluate(()=>window.__hide(true));await W(300);const n3=(await st(p)).n;
  await p.clock.setSystemTime(await p.evaluate(()=>Date.now()+40*60e3));await W(400);s=await st(p);ok('h: frozen: nothing happens while frozen',s.phase==='focus'&&s.n===n3,JSON.stringify(s));
  await p.evaluate(()=>window.__hide(false));await W(1200);x=await T(p);s=await st(p);
  ok('h: frozen page comes back after the end: recorded 25 min at once, chime, vibration, reward card, no dim screen',s.phase==='break'&&s.n===n3+1&&s.lastMin===25&&s.reward&&!x.sleep&&x.osc>=o3+4&&x.vib.length===v3+1,JSON.stringify({x,s}));
  ok('h: no script errors, no browser dialogs',!errs.length,errs.join(' | '));await ctx.close();
  /* permission refused: one line says so and the switch goes back */
  {const {ctx,p,errs}=await open(QUIET,{stub:{grant:'denied'}});await toPage(p,'#prefs/sound');await tap(p,'#endNtf');await W(600);
   const d=await p.evaluate(()=>{const n=document.getElementById('ntfNote');return{on:document.getElementById('endNtf').checked,note:n.hidden?'':n.textContent,saved:!!JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).endNtf}});
   ok('h: permission refused: the switch goes back and one line says so',!d.on&&!d.saved&&/通知がゆるされていません/.test(d.note),JSON.stringify(d));await p.screenshot({path:path.join(OUT,'prefs-denied.png')});
   ok('h: refused: no script errors',!errs.length,errs.join(' | '));await ctx.close()}}
if(on('i')){const {ctx,p,errs}=await open(QUIET,{clock:true,stub:true,viewport:{width:390,height:664}});
  let x=await T(p);ok('i: no wake lock before a session',x.wl.req===0,JSON.stringify(x.wl));
  await begin(p);x=await T(p);ok('i: starting a session takes the screen wake lock',x.wl.held===1,JSON.stringify(x.wl));
  await unfold(p);await tap(p,'#b-pause');await W(1300);x=await T(p);ok('i: pause lets go of it',x.wl.held===0&&x.wl.rel===1,JSON.stringify(x.wl));
  await tap(p,'#b-resume');await W(1300);x=await T(p);ok('i: resume takes it again',x.wl.held===1,JSON.stringify(x.wl));
  await p.evaluate(()=>window.__hide(true));await W(400);await p.evaluate(()=>window.__hide(false));await W(1300);x=await T(p);ok('i: after the page was hidden it is taken again when visible',x.wl.held===1&&x.wl.req>=3,JSON.stringify(x.wl));
  await ff(p,26);x=await T(p);let s=await st(p);ok('i: the break lets go of it',s.phase==='break'&&x.wl.held===0,JSON.stringify(x.wl));
  await toPage(p,'#prefs/screen');const d=await p.evaluate(()=>{const a=document.getElementById('awake'),n=document.querySelector('#awakeBox small');a.scrollIntoView({block:'center'});return{on:a.checked,note:n.textContent,noteVis:n.getBoundingClientRect().height>0}});
  ok('i: the setting is on by default with one line about the battery under it',d.on&&d.noteVis&&/電池/.test(d.note),JSON.stringify(d));await W(300);await p.screenshot({path:path.join(OUT,'prefs-awake.png')});
  ok('i: turning it off is saved',await tap(p,'#awake')&&(await W(300),(await prefsOf(p)).awake===false));
  await toPage(p,'#room');await unfold(p);await tap(p,'#b-skip');await W(400);const r0=(await T(p)).wl.req;ok('i: with the setting off a session takes no lock',await begin2(p)&&(await W(1300),x=await T(p),x.wl.req===r0&&x.wl.held===0),JSON.stringify(x.wl));
  await unfold(p);await tap(p,'#b-end');await W(600);await toPage(p,'#prefs/study');ok('i: きびしいモード can be turned on',await tap(p,'#strict')&&(await W(300),(await prefsOf(p)).strict===true));
  await toPage(p,'#room');ok('i: in strict mode the lock is taken even with the setting off',await begin2(p)&&(await W(1300),x=await T(p),x.wl.held===1),JSON.stringify(x.wl));
  ok('i: no script errors, no browser dialogs',!errs.length,errs.join(' | '));await ctx.close();
  for(const [name,wl] of [['missing',false],['refused','fail']]){const {ctx,p,errs}=await open(QUIET,{stub:{wl}});
    ok(`i: wake lock ${name}: the session still starts`,await begin(p)&&(await W(1500),(await st(p)).phase==='focus'));
    if(wl===false){await toPage(p,'#prefs/screen');ok('i: wake lock missing: the setting is not shown',await p.evaluate(()=>document.getElementById('awakeBox').hidden))}
    ok(`i: wake lock ${name}: no script errors, no message about it`,!errs.length&&!/画面|ロック/.test((await st(p)).toast),errs.join(' | '));await ctx.close()}}
/* the points for the sessions alone: what the small tasks of the day paid (daytest.mjs) is taken off */
const akari=p=>p.evaluate(()=>((JSON.parse(localStorage.getItem('focusfamily.v1.mycity')||'{}').akari)||0)-Object.values(JSON.parse(localStorage.getItem('focusfamily.v1.days')||'{}')).reduce((n,d)=>n+(d.p?.one?5:0)+(d.p?.goal?10:0)+(d.p?.more?5:0),0));
if(on('j')){const {ctx,p,errs}=await open({...QUIET,dim:true,strict:true},{clock:true,stub:true,viewport:{width:390,height:664}});
  const a0=await akari(p),n0=(await st(p)).n;ok('j: strict session starts',await begin(p)&&(await st(p)).phase==='focus');
  await ff(p,3);await p.evaluate(()=>window.__hide(true));await p.clock.fastForward(10e3);await W(200);await p.evaluate(()=>window.__hide(false));await W(900);
  let s=await st(p);ok('j: 10 s away changes nothing',s.phase==='focus'&&s.n===n0,JSON.stringify(s));
  await ff(p,2);let x=await T(p);ok('j: the dim screen is on before leaving (untouched for a minute)',x.sleep,JSON.stringify(x));
  await p.evaluate(()=>window.__hide(true));await ff(p,26);s=await st(p);ok('j: while away the timer does not complete (no reward for the minutes away)',s.phase==='focus'&&s.n===n0,JSON.stringify(s));
  await p.evaluate(()=>window.__hide(false));await W(1200);s=await st(p);x=await T(p);const a1=await akari(p);
  ok('j: back after 26 min away: ended, and only the 5 minutes before leaving are recorded',s.phase==='idle'&&s.n===n0+1&&s.lastMin===5,JSON.stringify(s));
  ok('j: no あかり and no reward card',a1===a0&&!s.reward,JSON.stringify({a0,a1,reward:s.reward}));
  ok('j: the dim screen is gone and nothing says 集中中',!x.sleep&&!/集中中/.test(x.phaseTxt),JSON.stringify(x));
  ok('j: one message, with the recorded minutes, and no opposite one',/離れたので/.test(s.toast)&&/5分/.test(s.toast)&&!/灯りがともりました/.test(s.toast+x.msg),JSON.stringify({toast:s.toast,msg:x.msg}));
  await p.screenshot({path:path.join(OUT,'strict-end.png')});
  /* the page is dropped while away and opened again a few minutes later */
  await p.clock.fastForward(8e3);await W(300);ok('j: next strict session starts',await begin2(p));await ff(p,2);await p.evaluate(()=>window.__hide(true));await p.clock.fastForward(1000);await W(300);
  await p.clock.fastForward(4*60e3);await p.reload();await p.waitForFunction(()=>document.getElementById('loading')?.hidden!==false,null,{timeout:60e3}).catch(()=>{});await W(2500);await p.clock.fastForward(2000);await W(600);
  s=await st(p);ok('j: page dropped while away and reopened: ended with the 2 minutes before leaving',s.phase==='idle'&&s.n===n0+2&&s.lastMin===2&&await akari(p)===a0,JSON.stringify(s));
  ok('j: no script errors, no browser dialogs',!errs.length,errs.join(' | '));await ctx.close()}
if(on('k')){const {ctx,p,errs}=await open(QUIET,{clock:true,stub:true,viewport:{width:390,height:664}});
  const a0=await akari(p),n0=(await st(p)).n;ok('k: session starts',await begin(p)&&(await st(p)).phase==='focus');
  await ff(p,3);await unfold(p);ok('k: 一時停止 can be tapped',await tap(p,'#b-pause'));await W(600);await p.clock.fastForward(20e3);await W(1200);
  let d=await p.evaluate(()=>{const e=document.getElementById('sub'),r=e.getBoundingClientRect(),h=document.getElementById('hudL').getBoundingClientRect();return{sub:e.textContent,vis:r.height>0&&r.top>=h.top&&r.bottom<=h.bottom+1&&r.right<=innerWidth}});
  ok('k: while paused the time left and the rule are shown',/あと\s*04:\d\d/.test(d.sub)&&/5分をこえると/.test(d.sub)&&/記録/.test(d.sub)&&d.vis,JSON.stringify(d));await p.screenshot({path:path.join(OUT,'paused-390x664.png')});
  await p.setViewportSize({width:320,height:568});await W(1200);d=await p.evaluate(()=>{const e=document.getElementById('sub'),r=e.getBoundingClientRect();return{w:Math.round(r.width),right:Math.round(r.right),h:Math.round(r.height)}});
  ok('k: 320 px wide: the line stays inside the screen and 再開する can be tapped',d.right<=320&&d.h>0&&(await hit(p,'#b-resume')).ok,JSON.stringify(d));await p.screenshot({path:path.join(OUT,'paused-320x568.png')});await p.setViewportSize({width:390,height:664});await W(900);
  const o0=(await T(p)).osc;await ff(p,5);let s=await st(p),x=await T(p),a1=await akari(p);
  ok('k: 5 minutes of pause: the session is over and recorded with the 3 minutes before the pause',s.phase==='idle'&&s.n===n0+1&&s.lastMin===3,JSON.stringify(s));
  ok('k: the あかり for those 3 minutes is paid and the end rings',a1===a0+3&&x.osc>o0&&x.vib.length===1,JSON.stringify({a0,a1,osc:[o0,x.osc],vib:x.vib}));
  ok('k: the reward card says why, and one message gives the minutes',s.reward&&/一時停止が5分をこえたので/.test(s.rewardTxt)&&/一時停止が5分をこえたので、3分で記録しました/.test(x.msg)&&!/再開しました/.test(x.msg+s.toast),JSON.stringify({r:s.rewardTxt,msg:x.msg,toast:s.toast}));
  await p.screenshot({path:path.join(OUT,'pause-over.png')});
  /* away from the app when the limit passes: the line comes when the student is back */
  await p.clock.fastForward(8e3);await W(300);ok('k: next session starts',await begin2(p));await ff(p,2);await unfold(p);await tap(p,'#b-pause');await W(500);await p.evaluate(()=>window.__hide(true));await ff(p,6);
  s=await st(p);ok('k: away during the pause: ended at 5 minutes with the 2 minutes studied',s.phase==='idle'&&s.n===n0+2&&s.lastMin===2,JSON.stringify(s));
  await p.clock.fastForward(30*60e3);await W(300);const m0=(await T(p)).msg;await p.evaluate(()=>window.__hide(false));await W(900);s=await st(p);x=await T(p);
  ok('k: back half an hour later: the line is said on return and the card that says why is still there',!/一時停止が5分/.test(m0)&&/一時停止が5分をこえたので、2分で記録しました/.test(x.msg)&&s.reward&&/一時停止が5分をこえたので/.test(s.rewardTxt),JSON.stringify({m0,msg:x.msg,r:s.rewardTxt}));
  /* a pause shorter than 5 minutes resumes and its time is not study */
  await p.clock.fastForward(8e3);await W(300);ok('k: third session starts',await begin2(p));await ff(p,1);await unfold(p);await tap(p,'#b-pause');await W(400);await ff(p,3);ok('k: 再開する can be tapped after 3 minutes of pause',await tap(p,'#b-resume')&&(await W(600),(await st(p)).phase==='focus'));
  await ff(p,23);s=await st(p);ok('k: the paused minutes are not counted as study (27 min after the start the 25 min timer still runs)',s.phase==='focus',JSON.stringify(s));
  await ff(p,2);s=await st(p);ok('k: it completes after 25 studied minutes',s.phase==='break'&&s.lastMin===25,JSON.stringify(s));
  ok('k: no script errors, no browser dialogs',!errs.length,errs.join(' | '));await ctx.close()}
const EXAM=(mins)=>({timer:{phase:'exam',mode:25,custom:40,subj:'',memo:'',kind:'teiki',blocks:[{k:'国語',name:'国語',min:mins[0],cat:'lang'},{k:'brk',min:1,brk:1},{k:'数学',name:'数学',min:mins[1],cat:'math'}],i:0,bStart:0,start:0,hb:0,leaves:0}});
if(on('l')){{const {ctx,p,errs}=await open({...QUIET,dim:true},{clock:true,stub:true,fix:EXAM([3,2]),running:true,viewport:{width:390,height:664}});
  const a0=await akari(p),n0=(await st(p)).n;let x=await T(p);ok('l: the saved test timetable is running',(await st(p)).phase==='exam'&&/定期テスト/.test(x.phaseTxt),JSON.stringify(x.phaseTxt));
  await ff(p,3);let s=await st(p);x=await T(p);ok('l: first block (3 min, done) is recorded and pays 3 あかり: no bonus below 15 minutes',s.n===n0+1&&s.lastMin===3&&await akari(p)===a0+3,JSON.stringify({s,a:await akari(p)-a0}));
  ok('l: the block change rings and says what is next',x.vib.length===1&&x.osc>0&&/つぎは「休憩」です/.test(x.msg),JSON.stringify({vib:x.vib,osc:x.osc,msg:x.msg}));
  await ff(p,1);x=await T(p);ok('l: the end of the break between blocks rings too',x.vib.length===2&&/つぎは「数学」です/.test(x.msg),JSON.stringify({vib:x.vib,msg:x.msg}));
  await ff(p,1);x=await T(p);ok('l: the dim screen comes on during a block (untouched for a minute)',x.sleep,JSON.stringify(x.sleep));
  await ff(p,1);s=await st(p);x=await T(p);const a1=await akari(p);
  ok('l: last block done: idle, 2 records, 5 あかり in all',s.phase==='idle'&&s.n===n0+2&&s.lastMin===2&&a1===a0+5,JSON.stringify({s,d:a1-a0}));
  ok('l: it ends on the reward card with the sum (5 min, +5, 定期テスト)',s.reward&&/5\s*分/.test(s.rewardTxt)&&/\+ ?5 /.test(s.rewardTxt)&&/定期テスト/.test(s.rewardTxt),s.rewardTxt);
  ok('l: no dim screen, nothing says 集中中, and the end rang',!x.sleep&&!/集中中|本番モード \d/.test(x.phaseTxt)&&x.vib.length===3,JSON.stringify({sleep:x.sleep,ph:x.phaseTxt,vib:x.vib}));
  await p.screenshot({path:path.join(OUT,'exam-end.png')});ok('l: no script errors, no browser dialogs',!errs.length,errs.join(' | '));await ctx.close()}
  {const {ctx,p,errs}=await open(QUIET,{clock:true,stub:true,fix:EXAM([30,30]),running:true,viewport:{width:390,height:664}});
  const a0=await akari(p),n0=(await st(p)).n;await ff(p,4);await unfold(p);ok('l: 本番モードをやめる can be tapped',await tap(p,'#b-exitExam'));await W(900);const s=await st(p),a1=await akari(p);
  ok('l: stopped after 4 minutes: 4 minutes recorded, 4 あかり, reward card',s.phase==='idle'&&s.n===n0+1&&s.lastMin===4&&a1===a0+4&&s.reward&&/4\s*分/.test(s.rewardTxt),JSON.stringify({s,d:a1-a0}));
  ok('l: stop: no script errors',!errs.length,errs.join(' | '));await ctx.close()}}
/* saved-state fixtures: times are minutes relative to now. FOCUS(50,60,2) = a 50 min timer started 60 min ago whose last heartbeat is 2 min after its start */
const MIN=60e3,FOCUS=(mode,ago,saved,x={})=>({phase:'focus',mode,custom:40,subj:'',subjName:'英語',cat:'lang',memo:'',start:-ago*MIN,acc:0,seg:-ago*MIN,pauses:0,pausedMs:0,leaves:0,hb:(saved-ago)*MIN,...x});
const refix=async(p,timer,prefs)=>{await p.evaluate(([tm,pr])=>{const now=Date.now();for(const k of ['start','seg','hb','pauseAt','hiddenAt','bStart','breakEnd'])if(typeof tm[k]==='number')tm[k]+=now;sessionStorage.setItem('refix',JSON.stringify(tm));   /* put in place by the init script of open() on the next load, after the leaving page has saved its own state */
    if(pr)localStorage.setItem('focusfamily.v1.prefs',JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('focusfamily.v1.prefs')),pr)))},[timer,prefs||null]);
  await p.reload();await p.waitForFunction(()=>document.getElementById('loading')?.hidden!==false,null,{timeout:60e3}).catch(()=>{});await W(1800)};
const away=p=>p.evaluate(()=>{const d=document.getElementById('away'),$=i=>document.getElementById(i),r=i=>{const b=$(i).getBoundingClientRect();return{h:Math.round(b.height),in:b.top>=0&&b.bottom<=innerHeight&&b.left>=0&&b.right<=innerWidth}},tm=JSON.parse(localStorage.getItem('focusfamily.v1.timer')||'{}');
  return{open:!!d&&d.open,txt:d&&d.open?d.innerText.replace(/\s+/g,' '):'',yes:($('awayYes')||{}).textContent,no:($('awayNo')||{}).textContent,by:d&&d.open?r('awayYes'):null,bn:d&&d.open?r('awayNo'):null,hbAgo:Math.round((Date.now()-(tm.hb||0))/60e3),clock:$('clock').textContent}});
const evs=p=>p.evaluate(()=>(JSON.parse(localStorage.getItem('focusfamily.v1.evq')||'[]')).filter(e=>e.name==='away_ask').map(e=>e.props));
if(on('m')){const {ctx,p,errs}=await open({...QUIET,ana:true},{clock:true,stub:true,fix:{timer:FOCUS(50,60,2)},running:true,viewport:{width:390,height:664}});
  let s=await st(p),d=await away(p);const n0=s.n,a0=await akari(p);
  ok('m: 50 min timer, page gone at minute 2, back after 60: nothing is recorded silently and the card asks',d.open&&s.phase==='focus'&&/勉強していましたか/.test(d.txt)&&/50分/.test(d.txt)&&/2分まで/.test(d.txt),JSON.stringify({s,d}));
  ok('m: the two answers are さいごまで勉強した / とちゅうでやめた, both at least 44 px high and on screen',d.yes==='さいごまで勉強した'&&d.no==='とちゅうでやめた'&&d.by.h>=44&&d.bn.h>=44&&d.by.in&&d.bn.in,JSON.stringify(d));
  await p.screenshot({path:path.join(OUT,'away-ask-390x664.png')});
  for(const [w,h] of [[320,568],[844,390]]){await p.setViewportSize({width:w,height:h});await W(900);const q=await away(p);ok(`m: ${w}x${h}: both answers are on screen`,q.open&&q.by.in&&q.bn.in,JSON.stringify(q));await p.screenshot({path:path.join(OUT,`away-ask-${w}x${h}.png`)})}
  await p.setViewportSize({width:390,height:664});await W(600);
  await p.keyboard.press('Escape');await W(400);await p.clock.fastForward(45e3);await W(600);d=await away(p);ok('m: Esc does not close it, and waiting does not refresh the heartbeat or end the session',d.open&&d.hbAgo>=58&&(await st(p)).n===n0,JSON.stringify(d));
  await p.reload();await p.waitForFunction(()=>document.getElementById('loading')?.hidden!==false,null,{timeout:60e3}).catch(()=>{});await W(1800);d=await away(p);ok('m: closing the app without an answer: it asks again next time',d.open&&(await st(p)).n===n0,JSON.stringify(d));
  ok('m: さいごまで勉強した can be tapped',await tap(p,'#awayYes'));await W(1200);s=await st(p);let a1=await akari(p);
  ok('m: the full 50 minutes are recorded with the reward (50 + 20 あかり) and the card is closed',s.n===n0+1&&s.lastMin===50&&a1===a0+70&&s.reward&&/50\s*分/.test(s.rewardTxt)&&!(await away(p)).open,JSON.stringify({s,d:a1-a0}));
  ok('m: the break that is already over is not started',s.phase==='idle',s.phase);
  let e=await evs(p);ok('m: the answer is sent as a usage event',e.length===1&&e[0].ans==='full'&&e[0].planned===50&&e[0].savedMin===2,JSON.stringify(e));
  /* とちゅうでやめた */
  await refix(p,FOCUS(50,60,2));d=await away(p);ok('m: second case asks again',d.open,JSON.stringify(d));ok('m: とちゅうでやめた can be tapped',await tap(p,'#awayNo'));await W(1200);s=await st(p);
  ok('m: only the 2 saved minutes are recorded',s.phase==='idle'&&s.n===n0+2&&s.lastMin===2&&await akari(p)===a1+2,JSON.stringify(s));e=await evs(p);ok('m: usage event says quit',e.length===2&&e[1].ans==='quit',JSON.stringify(e));
  /* planned end not reached */
  await refix(p,FOCUS(50,20,2));d=await away(p);ok('m: end not reached (20 of 50 min): the answers are 勉強していた、続ける / やめていた',d.open&&d.yes==='勉強していた、続ける'&&d.no==='やめていた'&&/2分まで/.test(d.txt),JSON.stringify(d));
  ok('m: 勉強していた、続ける can be tapped',await tap(p,'#awayYes'));await W(1200);s=await st(p);d=await away(p);
  ok('m: the session goes on with the wall clock (about 29 minutes left) and nothing is recorded yet',s.phase==='focus'&&s.n===n0+2&&/^(29|28):/.test(d.clock)&&d.hbAgo===0,JSON.stringify({s,d}));
  await ff(p,31);s=await st(p);ok('m: it then completes with the full 50 minutes',s.phase==='break'&&s.n===n0+3&&s.lastMin===50,JSON.stringify(s));
  await refix(p,FOCUS(50,20,2));ok('m: やめていた can be tapped',(await away(p)).open&&await tap(p,'#awayNo'));await W(1200);s=await st(p);ok('m: やめていた records the 2 saved minutes',s.phase==='idle'&&s.n===n0+4&&s.lastMin===2,JSON.stringify(s));
  /* stopwatch */
  await refix(p,FOCUS(0,40,3));d=await away(p);ok('m: stopwatch: asks with 続ける / やめていた',d.open&&d.yes==='勉強していた、続ける'&&/3分まで/.test(d.txt),JSON.stringify(d));
  await tap(p,'#awayYes');await W(1200);d=await away(p);s=await st(p);ok('m: stopwatch goes on from 40 minutes',s.phase==='focus'&&/^4[01]:/.test(d.clock),JSON.stringify(d));
  /* no question: 13 hours, strict mode, paused, exam */
  const n1=s.n;await refix(p,FOCUS(50,13*60+5,5));d=await away(p);s=await st(p);ok('m: gap over 12 hours: no card, recorded up to the last save (5 min)',!d.open&&s.phase==='idle'&&s.n===n1+1&&s.lastMin===5,JSON.stringify({s,d}));
  await refix(p,{phase:'paused',mode:25,custom:40,subj:'',subjName:'英語',cat:'lang',memo:'',start:-30*MIN,acc:4*MIN,seg:-30*MIN,pauseAt:-26*MIN,pauses:1,pausedMs:0,leaves:0,hb:-15*MIN});d=await away(p);await p.clock.fastForward(2000);await W(600);s=await st(p);
  ok('m: paused and gone: no card, ended by the pause limit with the 4 minutes studied',!d.open&&s.phase==='idle'&&s.n===n1+2&&s.lastMin===4,JSON.stringify({s,d}));
  await refix(p,{...EXAM([30,30]).timer,start:-25*MIN,bStart:-25*MIN,hb:-19*MIN});d=await away(p);s=await st(p);ok('m: exam mode: no question, the block is recorded up to the last save (6 min) and shown on the reward card',!d.open&&s.phase==='idle'&&s.n===n1+3&&s.lastMin===6&&s.reward&&/6\s*分/.test(s.rewardTxt),JSON.stringify({s,d}));
  await refix(p,FOCUS(50,60,2),{strict:true});d=await away(p);s=await st(p);ok('m: strict mode: no card, recorded up to the last save (2 min)',!d.open&&s.phase==='idle'&&s.n===n1+4&&s.lastMin===2,JSON.stringify({s,d}));
  ok('m: no script errors, no browser dialogs',!errs.length,errs.join(' | '));await ctx.close()}
const leaves=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.timer')).leaves||0);
if(on('n')){for(const [name,wl,want] of [['wake lock held',undefined,1],['no wake lock in this browser',false,0],['wake lock refused','fail',0]]){const {ctx,p,errs}=await open(QUIET,{clock:true,stub:wl===undefined?true:{wl}});
    ok(`n: ${name}: session starts`,await begin(p)&&(await st(p)).phase==='focus');await ff(p,1);
    await p.evaluate(()=>window.__hide(true));await p.clock.fastForward(20e3);await W(200);await p.evaluate(()=>window.__hide(false));await W(700);ok(`n: ${name}: 20 s away is never よそ見`,await leaves(p)===0);
    await p.evaluate(()=>window.__hide(true));await p.clock.fastForward(50e3);await W(200);await p.evaluate(()=>window.__hide(false));await W(900);const l=await leaves(p),s=await st(p);
    ok(`n: ${name}: 50 s away counts ${want} よそ見 and the session goes on`,l===want&&s.phase==='focus',JSON.stringify({l,s}));
    ok(`n: ${name}: no script errors`,!errs.length,errs.join(' | '));await ctx.close()}}
/* ---------- after the review: the reward card on low screens, sound opened in the tap, small things ---------- */
const LOW=[[390,664],[393,660],[360,640],[375,553],[320,568],[844,390],[1280,640]];
/* never uses a Playwright click before looking: that would scroll the button into view first */
async function cardFits(p,name,sizes=LOW){for(const [w,h] of sizes){await p.setViewportSize({width:w,height:h});await W(1100);const a=await hit(p,'#rwAgain'),r=await hit(p,'#rwRest'),x=await hit(p,'#rwX');
  const c=await p.evaluate(()=>{const e=document.getElementById('reward'),r=e.getBoundingClientRect(),m=document.getElementById('menu').getBoundingClientRect(),k=e.querySelector('.rm,.rq').getBoundingClientRect(),chips=Math.max(0,...[...document.querySelectorAll('.hud.tl .chip')].filter(q=>q.offsetParent&&getComputedStyle(q).visibility!=='hidden').map(q=>q.getBoundingClientRect()).filter(q=>Math.min(q.right,r.right)-Math.max(q.left,r.left)>4).map(q=>q.bottom)),sc=e.querySelector('.rwin')||e;return{chips:Math.round(chips),top:Math.round(r.top),bottom:Math.round(r.bottom),bar:Math.round(m.top),first:k.top>=r.top&&k.bottom<=r.bottom,cut:sc.scrollHeight-sc.clientHeight}});
  ok(`o: ${name} ${w}x${h}: もう1回集中する, the second button and ✕ are tappable without scrolling, the minutes show, the card is between the top chips and the bar`,a.ok&&r.ok&&x.ok&&c.first&&c.bottom<=c.bar&&c.top>=c.chips,JSON.stringify({a,r,x,c}));await p.screenshot({path:path.join(OUT,`card-${name}-${w}x${h}.png`)})}}
if(on('o')){const V={clock:true,stub:true,running:true,viewport:{width:390,height:664}};
  {const {ctx,p,errs}=await open(QUIET,{...V,fix:{timer:FOCUS(50,49.5,49.4)}});await ff(p,1);let s=await st(p);ok('o: a 50 min session ends and opens a new building',s.phase==='break'&&s.reward&&/新しい場所|あたらしい場所|ひらきました|開/.test(s.rewardTxt),JSON.stringify(s));await cardFits(p,'opened');
   await p.setViewportSize({width:390,height:664});await W(800);await tap(p,'#rwRest');await ff(p,11);s=await st(p);ok('o: the invitation shows after the break',s.reward&&/休憩終わり/.test(s.rewardTxt),JSON.stringify(s));await cardFits(p,'invitation',[[390,664],[320,568],[844,390]]);ok('o: opened: no script errors',!errs.length,errs.join(' | '));await ctx.close()}
  {const {ctx,p,errs}=await open(QUIET,{...V,fix:{timer:{phase:'paused',mode:25,custom:40,subj:'',subjName:'英語',cat:'lang',memo:'',start:-12*MIN,acc:7*MIN,seg:-12*MIN,pauseAt:-4.8*MIN,pauses:1,pausedMs:0,leaves:0,hb:-6e3}}});await ff(p,1);const s=await st(p);
   ok('o: the pause limit ends the session with the note on the card',s.reward&&/5分をこえたので/.test(s.rewardTxt),JSON.stringify(s));await cardFits(p,'pause');ok('o: pause: no script errors',!errs.length,errs.join(' | '));await ctx.close()}
  {const {ctx,p,errs}=await open(QUIET,{...V,fix:EXAM([2,2])});await ff(p,6);const s=await st(p);ok('o: a test timetable ends on the card',s.phase==='idle'&&s.reward,JSON.stringify(s));await cardFits(p,'exam');ok('o: exam: no script errors',!errs.length,errs.join(' | '));await ctx.close()}}
if(on('p')){const V={clock:true,stub:true,viewport:{width:390,height:664}},acs=async p=>(await T(p)).ac;
  {const {ctx,p,errs}=await open(QUIET,V);ok('p: music off: no sound engine before a session',(await acs(p)).length===0);await begin(p);let a=await acs(p);
   ok('p: music off: はじめる opens the sound engine inside the tap',(await st(p)).phase==='focus'&&a.length===1&&a[0].tap,JSON.stringify(a));ok('p: and nothing is heard at the start',(await T(p)).osc===0);await ff(p,26);const x=await T(p);ok('p: the end chime plays on that same engine',x.osc>=4&&x.ac.length===1,JSON.stringify({osc:x.osc,ac:x.ac}));
   ok('p: no script errors',!errs.length,errs.join(' | '));await ctx.close()}
  {const {ctx,p}=await open(QUIET,{...V,running:true,fix:{timer:{phase:'paused',mode:25,custom:40,subj:'',subjName:'英語',cat:'lang',memo:'',start:-9*MIN,acc:7*MIN,seg:-9*MIN,pauseAt:-1*MIN,pauses:1,pausedMs:0,leaves:0,hb:-6e3}}});await unfold(p);ok('p: 再開する can be tapped',await tap(p,'#b-resume'));await W(500);const a=await acs(p);ok('p: 再開する opens it too',(await st(p)).phase==='focus'&&a.length===1&&a[0].tap,JSON.stringify(a));await ctx.close()}
  {const {ctx,p}=await open(QUIET,{...V,running:true,fix:{timer:FOCUS(25,3,2.9)}});ok('p: page opened again during a session: silent until a tap',(await acs(p)).length===0);await tap(p,'#b-info');await W(500);const a=await acs(p);ok('p: then any tap opens it',a.length===1&&a[0].tap,JSON.stringify(a));await ctx.close()}
  {const {ctx,p}=await open(QUIET,V);await p.evaluate(()=>{location.hash='#exam'});await W(900);ok('p: 本番モード can be started',await tap(p,'#b-honban'));await W(900);const a=await acs(p);ok('p: exam mode opens it too',(await st(p)).phase==='exam'&&a.length===1&&a[0].tap,JSON.stringify(a));await ctx.close()}
  {const {ctx,p}=await open({...QUIET,endSnd:false},V);await begin(p);await ff(p,26);const a=await acs(p);ok('p: 終わりの音 off: no sound engine at all',(await st(p)).phase==='break'&&a.length===0,JSON.stringify(a));await ctx.close()}}
if(on('q')){const V={clock:true,stub:true,viewport:{width:390,height:664}},vis=(p,i)=>p.evaluate(i=>{const e=document.getElementById(i);return !e.hidden&&e.getBoundingClientRect().height>0},i);
  {const {ctx,p,errs}=await open(QUIET,V);await begin(p);await tap(p,'#placeChip');await W(600);const o1=await vis(p,'places');await ff(p,1);ok('q: 場所 opens during a session and stays open',o1&&await vis(p,'places'));
   await tap(p,'#m-go');await W(700);ok('q: the time in the bar then shows the running timer',!await vis(p,'places')&&await vis(p,'timer')&&(await hit(p,'#b-end')).ok);
   await ff(p,25);ok('q: the session ended with the card',(await st(p)).reward);await tap(p,'#rwRest');await W(500);
   await tap(p,'#placeChip');await W(600);const o2=await vis(p,'places');await ff(p,1);ok('q: 場所 stays open during a break',o2&&await vis(p,'places'));
   await tap(p,'#places [data-k="m:class"]');await W(700);ok('q: choosing a building there opens its card',await vis(p,'bcard')&&!await vis(p,'places'));await tap(p,'#bcard .x');
   ok('q: 続ける in the bar ends the break and starts the next session',await tap(p,'#m-go')&&(await W(900),(await st(p)).phase==='focus'));
   ok('q: no script errors',!errs.length,errs.join(' | '));await ctx.close()}
  /* until 2026-12-25 続ける did nothing in the town, and a loose 0 stood beside the button of the garden */
  {const {ctx,p,errs}=await open(QUIET,V);await begin(p);await ff(p,26);await tap(p,'#rwRest');await W(500);const to=async w=>{await tap(p,'#m-town');await W(600);await tap(p,`#bcard [data-w=${w}]`);for(let i=0;i<60&&await p.evaluate(w=>document.documentElement.dataset.ready!==w,w);i++)await ff(p,0);await W(600)};
   await to('home');ok('q: at home in a break the row of the garden holds its buttons and nothing else',(await st(p)).phase==='break'&&await vis(p,'b-inv')&&await p.evaluate(()=>['::before','::after'].every(x=>getComputedStyle(document.getElementById('myBar'),x).content==='none')));
   await tap(p,'#m-town');for(let i=0;i<60&&await p.evaluate(()=>document.documentElement.dataset.ready!=='town');i++)await ff(p,0);await W(600);
   ok('q: in the town in a break 続ける takes a seat and opens the timer',(await st(p)).phase==='break'&&await tap(p,'#m-go')&&await (async()=>{for(let i=0;i<60&&!await vis(p,'b-start');i++)await ff(p,0);return await vis(p,'b-start')&&(await st(p)).phase==='idle'})(),JSON.stringify(await st(p)));
   ok('q: …and はじめる starts the next session',await tap(p,'#b-start')&&(await W(900),(await st(p)).phase==='focus'));
   ok('q: town and home in a break: no script errors',!errs.length,errs.join(' | '));await ctx.close()}
  {const {ctx,p,errs}=await open(QUIET,V);await tap(p,'#b-sess');await W(900);const box=()=>p.evaluate(()=>{const e=document.querySelector('#hudL .grab'),r=e&&e.getBoundingClientRect();return r&&r.width?{x:r.left+r.width/2,y:r.top+r.height/2}:null});const g=await box();ok('q: the timer sheet has a handle',!!g);
   if(g){const c=await ctx.newCDPSession(p),drag=async(dy)=>{await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:g.x,y:g.y}]});for(let i=1;i<=6;i++)await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:g.x,y:g.y+dy*i/6}]});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await W(800)};
    await drag(40);ok('q: a short drag springs back',await vis(p,'setup')&&(await hit(p,'#b-start')).ok);await drag(160);ok('q: a long drag down closes the setup sheet',!await vis(p,'hudL')&&await vis(p,'sessBar'));
    await begin(p);await unfold(p);/* the sheet of a running session is lower */Object.assign(g,await box()||{});await drag(160);ok('q: during a session it folds the timer and the session goes on',(await st(p)).phase==='focus'&&await p.evaluate(()=>document.getElementById('hudL').classList.contains('min')))}
   ok('q: handle: no script errors',!errs.length,errs.join(' | '));await ctx.close()}
  {const {ctx,p}=await open(QUIET,{...V,viewport:{width:320,height:568}});const a=await hit(p,'#b-sess'),n=await p.evaluate(()=>[...document.querySelectorAll('#sessBar button')].filter(e=>e.getClientRects().length).length);ok('q: 320x568: the row above the bar is inside the screen and holds one button',a.ok&&n===1,JSON.stringify({a,n}));await p.screenshot({path:path.join(OUT,'sessbar-320.png')});await ctx.close()}
  {const {ctx,p}=await open(QUIET,V);await tap(p,'#b-sess');for(const [w,h] of [[580,820],[600,700],[560,640]]){await p.setViewportSize({width:w,height:h});await W(1200);const r=await hit(p,'#b-start');ok(`q: ${w}x${h}: はじめる is on screen and tappable`,r.ok,JSON.stringify(r));await p.screenshot({path:path.join(OUT,`setup-${w}x${h}.png`)})}await ctx.close()}
  {const {ctx,p,errs}=await open(QUIET,{...V,running:true,fix:{timer:FOCUS(25,90,.5)}});const d=await away(p);ok('q: saved time under a minute: the question does not say 0分',d.open&&!/(^|\D)0分/.test(d.txt)&&/1分未満/.test(d.txt),d.txt);const n0=(await st(p)).n;await tap(p,'#awayNo');await W(700);const s=await st(p),x=await T(p);
   ok('q: and the answer gives one message: nothing was recorded',s.n===n0&&/記録しませんでした/.test(x.msg+s.toast)&&!/時点までで記録しました/.test(x.msg+s.toast),JSON.stringify({m:x.msg,t:s.toast}));ok('q: under a minute: no script errors',!errs.length,errs.join(' | '));await ctx.close()}}
await b.close();srv.close();console.log(fail?`\n${fail} check(s) FAILED`:'\nall checks passed');process.exit(fail?1:0);
