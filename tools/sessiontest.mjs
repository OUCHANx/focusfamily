/* Starting and stopping a session, mostly on a phone. One line per check; exits 1 when one fails.
   node tools/sessiontest.mjs [outdir]      (CHROME=/path/to/chrome to choose the browser; ONLY=a,b,c to run some parts; ROOT=/other/checkout to test another copy)
   a  timer setup sheet on phones: はじめる can be tapped at 390x844, 390x664, 360x640, 320x568 and 844x390 (returning student)
   b  the same on a first visit with the coach card
   c  PC: はじめる is not clipped by the panel */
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
  const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ja-JP',timezoneId:'Asia/Tokyo',...opt});
  await ctx.addInitScript(pr=>{if(localStorage.getItem('focusfamily.v1.prefs'))return;const now=Date.now();
    localStorage.setItem('focusfamily.v1.prefs',JSON.stringify(Object.assign({nick:'テスト',onboarded:true,avatar:{hair:1,hc:3,skin:0},color:'#7a2f3a',city:false,map:'grand',seat:5,hintN:9,closetOpen:true,lp:true,dim:false},pr)));
    localStorage.setItem('focusfamily.v1.sessions',JSON.stringify([{id:'s0',start:now-864e5-36e5,end:now-864e5,min:30,subj:'',subjName:'英語',cat:'lang',memo:'',mode:25,pauses:0,pausedMin:0,leaves:0,seat:3,map:'grand'}]))},prefs);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>{errs.push('browser dialog: '+d.message());d.accept()});
  if(opt.clock)await p.clock.install();
  await p.goto(URL0+'#room');await p.waitForFunction(()=>document.getElementById('loading')?.hidden!==false&&!document.getElementById('sessBar').hidden,null,{timeout:60e3}).catch(()=>{});await W(1500);
  await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  return{ctx,p,errs}}
/* a real tap; a tap that something else swallows is a failure */
const tap=async(p,sel)=>{try{await p.locator(sel).first().click({timeout:6000});return true}catch(e){return false}};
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
await b.close();srv.close();console.log(fail?`\n${fail} check(s) FAILED`:'\nall checks passed');process.exit(fail?1:0);
