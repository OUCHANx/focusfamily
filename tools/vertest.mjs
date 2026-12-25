/* New versions, the kept copy, faults of the program and the home screen. One line per check; exits 1 when one fails.
   node tools/vertest.mjs [outdir]      (CHROME=/path/to/chrome; ONLY=a,b to run some parts)
   a  service worker: the core is kept after the first view; a hanging or missing connection; one copy of the page; no page in place of a picture;
      after a new version only the changed file is loaded again and the old one is thrown away; a filter's page is not kept
   b  version number: chip in the town, never during a session, ✕, 更新する; index.html, version.json and the file addresses agree
   c  faults: a script that does not start, repeated and single faults, what is counted (no words of the student, 5 a day, the switch)
   d  home screen: reward card (first session, once more another day), the browser's prompt, the steps on iPhone, the empty app on the home screen
   e  students who still have the app's first service worker (sw.js, which must never change; the new one is worker.js): the page opens again at once, also while a big file is still
      on its way, and without a connection after one visit, all with the new version; the new worker takes over in the next tab; closed early: the copy of the old one stays; an address that moved is followed
   f  several tabs open again at the same moment (after a backup was put back they do), and a page that stops half-way: never a page that loads for ever
   g  a slow line: the first picture (sky, meadow, one sentence) stands before the style sheet is there, the line with 開き直す comes when that sheet hangs or is missing;
      the 3D part (js/app/scene3d.js) does not arrive: the card with もう一度
   h  a browser without import maps (Safari before 16.4), which asks for js/app/ without the numbers: after an update the new page gets the new parts
   The 3D picture is switched off here (getContext), the rest of the 3D files is loaded; with the picture: nettest.mjs offline. */
import {ROOT,TYPES,launch,number,site} from './lib/app.mjs';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import {spawnSync} from 'child_process';import {createHash} from 'crypto';const HERE=path.dirname(fileURLToPath(import.meta.url)),OUT=process.argv[2]||path.join(HERE,'shots','ver');fs.mkdirSync(OUT,{recursive:true});
const ONLY=(process.env.ONLY||'').split(',').filter(Boolean),on=k=>!ONLY.length||ONLY.includes(k);setTimeout(()=>{console.log('FAIL timeout');process.exit(1)},540e3);
/* what the server does differently for a check: edit(html), version, hang (addresses that never answer), lost (addresses that do not exist), page (another page for everything), half (the page begins and never ends), files (address → text: a file of the next version) */
let M={},log=[];
const srv=site({inside:true,headers:{'cache-control':'no-cache'},on:async(q,s,u,say)=>{log.push(q.url);if(M.off)return q.socket.destroy(),true;if(M.move){s.writeHead(301,{location:M.move+q.url});return s.end(),true}if(M.hang?.test(u))return true;if(M.lost?.test(u))return say('','text/plain',404);
  if(u==='/version.json')return say(JSON.stringify({v:M.v||VER}),TYPES['.json']);
  if(u==='/'||u==='/index.html'){if(M.page)return say(M.page);const h=await srv.text('index.html');if(M.half){s.writeHead(200,{'content-type':TYPES['.html'],'cache-control':'no-cache'});return s.write(h.slice(0,h.length>>1)),true}return say(M.edit?M.edit(h):h)}
  if(M.files?.[u])return say(M.files[u],TYPES['.js']);
  /* the program itself, js/app/ */
  if(M.edit&&/^\/js\/app\/.+\.js$/.test(u))return say(M.edit(await srv.text(u.slice(1))),TYPES['.js']);
  /* slow: the first half at once, the rest after M.wait ms */
  if(M.slow?.test(u)){const x=Buffer.from(await srv.text(u.slice(1))),n=x.length>>1;s.writeHead(200,{'content-type':TYPES['.js'],'cache-control':'no-cache'});s.write(x.subarray(0,n));setTimeout(()=>s.end(x.subarray(n)),M.wait);return true}}});
const AT=`http://localhost:${srv.port}`,HTML=fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),VER=HTML.match(/APP_VER = "([\d.]+)"/)[1];
const b=await launch();
const W=ms=>new Promise(r=>setTimeout(r,ms));let fail=0;const ok=(n,c,x='')=>{if(!c)fail++;console.log(c?'ok  ':'FAIL',n,c?'':typeof x==='string'?x:JSON.stringify(x))};
const PRE='focusfamily.v1.',IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const USER={v:3,nick:'ゆき',onboarded:true,helloD:'2999-12-31',avatar:{hair:0,hc:0,skin:0},city:true,map:'grand',seat:-1,hintN:9,ana:true};
async function visit({prefs=USER,ls={},init,sw='block',path:at='/index.html#room',ready=true,vp={width:390,height:844},...o}={}){
  const ctx=await b.newContext({viewport:vp,isMobile:vp.width<900,hasTouch:vp.width<900,locale:'ja-JP',timezoneId:'Asia/Tokyo',serviceWorkers:sw,bypassCSP:true,permissions:['clipboard-read','clipboard-write'],...o});
  await ctx.addInitScript(([p,l])=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){return/webgl/.test(k)?null:g.call(this,k,...a)};
    if(localStorage.getItem('test.set'))return;localStorage.setItem('test.set',1);if(p)localStorage.setItem('focusfamily.v1.prefs',JSON.stringify(p));for(const k in l)localStorage.setItem('focusfamily.v1.'+k,JSON.stringify(l[k]))},[prefs,ls]);
  if(init)await ctx.addInitScript(init);const p=await ctx.newPage();await p.goto(AT+at,{waitUntil:'commit'});if(ready)await up(p);return{ctx,p}}
const up=async p=>{await p.waitForFunction(()=>window.__in&&document.getElementById('wallet')?.dataset.ok,null,{timeout:30e3});await W(500)};
const js=(p,f)=>p.evaluate(c=>window.__in(c),`(${f})()`),shot=(p,n)=>p.screenshot({path:path.join(OUT,n+'.png')});
/* the same address with #room again would only be a jump inside the page that stands: each time another one */
let nth=0;const anew=()=>`${AT}/index.html?n=c${++nth}#room`;
const see=(p,s)=>p.evaluate(s=>{const e=document.querySelector(s);return e?.checkVisibility()?e.innerText:null},s);
const tap=async(p,sel)=>{const l=p.locator(sel).first();await l.scrollIntoViewIfNeeded({timeout:3000}).catch(()=>{});const r=await l.boundingBox({timeout:3000}).catch(()=>null);if(!r)return false;const x=r.x+r.width/2,y=r.y+r.height/2;
  if(!await p.evaluate(([s,x,y])=>!!document.elementFromPoint(x,y)?.closest(s),[sel,x,y]))return false;await p.mouse.click(x,y);await W(350);return r.height>=43.5};
/* copies of the page itself; /?late and /?sound are notes of the worker */
const PAGES=u=>/^\/(index\.html)?([?#]|$)/.test(u)&&!/^\/\?(late|sound)$/.test(u);
const kept=p=>p.evaluate(async()=>{const o=[];for(const k of await caches.keys())for(const q of await(await caches.open(k)).keys())o.push(q.url.replace(location.origin,''));return o});
const evs=(p,n)=>p.evaluate(n=>JSON.parse(localStorage.getItem('focusfamily.v1.evq')||'[]').filter(e=>e.name===n).map(e=>e.props),n);
const done=(p,n=1)=>js(p,`()=>{for(let i=0;i<${n};i++)sessions.push({id:uid(),start:Date.now()-60e3*30,end:Date.now(),min:25,subj:'',subjName:'',cat:'other'});showReward(25,35,'','')}`);
/* the first card explains あかり and offers nothing: the second one does */
const second=async p=>{await done(p);await js(p,"()=>{$('reward').hidden=true}");await done(p)};
const part={
async a(){
  let{ctx,p}=await visit({sw:'allow'}),l=[];
  for(let i=0;i<30;i++){await W(700);l=await kept(p);if(l.length>60&&l.some(u=>u.includes('OutputShader')))break}
  ok('a: the core is kept after the first view',['/index.html','/config.js','/manifest.webmanifest','three.module.min.js','supabase.js','ff-maru-800-a.woff2','ff-maru.css','js/avatar.js?v=','js/chibi.js?v=','plaza.glb?v='].every(x=>l.some(u=>u.includes(x))),l);
  ok('a: one copy of the page, nothing of the operator page or the version number',l.filter(PAGES).length===1&&!l.some(u=>/admin|version|sw\.js|worker\.js/.test(u)),l.filter(u=>!u.includes('assets')));
  ok('a: files of the app are asked for by fingerprint',log.filter(u=>/^\/(js|assets|places)\//.test(u)&&!/fonts|icon-|\?v=\w{6}$/.test(u)).length===0,log.filter(u=>!/\?v=|vendor|fonts/.test(u)));
  M={hang:/^\/(index\.html|config\.js)?$/};log=[];let t=Date.now();await p.goto(AT+'/?f=abc#room',{waitUntil:'commit'});await up(p);t=Date.now()-t;ok('a: a connection that hangs: the kept page opens after 3 s',t>2500&&t<9000,String(t));console.log('     hanging connection, ready after',t,'ms');
  ok('a: nothing kept is asked for again',!log.some(u=>/\?v=|vendor/.test(u)),log);
  M={off:true};t=Date.now();await p.goto(AT+'/index.html?utm=x&g=1#room',{waitUntil:'commit'});await up(p);ok('a: without a connection it opens at once',Date.now()-t<6000,String(Date.now()-t));
  const miss=await p.evaluate(()=>fetch('assets/ui/nothing.webp').then(r=>r.headers.get('content-type')||'answer','x').catch(()=>'failed'));ok('a: a missing picture is not answered with the page',miss!=='answer'&&!/html/.test(miss),miss);
  ok('a: still one copy of the page',(await kept(p)).filter(PAGES).length===1);
  M={page:'<!DOCTYPE html><title>このページは見られません</title>'};await p.goto(AT+'/index.html?n=1',{waitUntil:'load'});ok('a: (the filter was there)',await p.title()!=='Focusfamily｜みんなで集中する、勉強の町');await W(600);M={off:true};await p.goto(AT+'/index.html?n=2#room',{waitUntil:'commit'});ok('a: the page of a filter did not take its place',await up(p).then(()=>true,()=>false));
  /* a new version: one file changed */
  const old=HTML.match(/"js\/chibi\.js": "(\w+)"/)[1],text=fs.readFileSync(path.join(ROOT,'js/chibi.js'),'utf8')+'/* the next version */\n',now=number(text);M={v:'2099.01.01',files:{'/js/chibi.js':text},edit:h=>h.replaceAll(`js/chibi.js?v=${old}`,`js/chibi.js?v=${now}`).replace(`"js/chibi.js": "${old}"`,`"js/chibi.js": "${now}"`).replace(`APP_VER = "${VER}"`,'APP_VER = "2099.01.01"')};log=[];
  await p.goto(AT+'/index.html?n=3#room',{waitUntil:'commit'});await up(p);await W(3500);l=await kept(p);
  ok('a: new version at the next start',await js(p,'()=>APP_VER')==='2099.01.01',[await js(p,'()=>APP_VER'),log]);const again=log.filter(u=>/\?v=|vendor/.test(u));ok('a: only the changed file is loaded again',again.length===1&&again[0]===`/js/chibi.js?v=${now}`,again);
  ok('a: the old file is thrown away',!l.some(u=>u.includes(old))&&l.some(u=>u.includes(now)),l.filter(u=>u.includes('chibi')));
  ok('a: admin.html comes from the network',await p.evaluate(()=>fetch('admin.html').then(r=>r.ok))&&!(await kept(p)).some(u=>u.includes('admin')));M={};await ctx.close()},
async b(){
  ok('b: version numbers and file addresses agree',spawnSync(process.execPath,[path.join(HERE,'release.mjs'),'--check']).status===0);
  M={};let{ctx,p}=await visit();await js(p,'()=>Ver.look()');ok('b: same version: no chip',await see(p,'#newver')===null);ok('b: the version stands in the settings',await js(p,"()=>$('ver').textContent")==='バージョン '+VER);
  M={v:'2099.01.01'};await js(p,'()=>Ver.look()');ok('b: newer: chip in the town',(await see(p,'#newver'))?.includes('新しいバージョンがあります'));await shot(p,'chip-390');
  await p.setViewportSize({width:320,height:568});await W(200);await shot(p,'chip-320');ok('b: fits 320',await p.evaluate(()=>{const r=document.getElementById('newver').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth}));await p.setViewportSize({width:390,height:844});
  await js(p,"()=>{S.phase='focus';S.seg=S.start=Date.now();S.acc=0;S.pausedMs=0;changed()}");ok('b: not during a session',await see(p,'#newver')===null);
  await js(p,"()=>Ver.look()");ok('b: also not when it is found during a session',await see(p,'#newver')===null);await js(p,"()=>{S.phase='idle';store.set('timer',{phase:'idle'});changed()}");ok('b: after the session it is there',await see(p,'#newver')!==null);
  ok('b: ✕ closes it',await tap(p,'#newver .x')&&await see(p,'#newver')===null);await js(p,'()=>Ver.look()');ok('b: and it stays closed for this version',await see(p,'#newver')===null);
  M={v:'2099.01.02'};await js(p,'()=>Ver.look()');log=[];const nav=p.waitForNavigation({waitUntil:'commit'});ok('b: 更新する opens the page anew',await tap(p,'#newver .btn')&&!!await nav&&log.some(u=>u.startsWith('/index.html')));await up(p);
  await js(p,'()=>Ver.look()');ok('b: the page is not there yet: no second question',await see(p,'#newver')===null);ok('b: counted',(await evs(p,'update')).length===1);
  M={v:'2020.01.01'};await js(p,'()=>Ver.look()');ok('b: an older number says nothing',await see(p,'#newver')===null);await ctx.close();
  M={v:'2099.01.01'};const v=await visit({vp:{width:1280,height:800}});await js(v.p,'()=>Ver.look()');await shot(v.p,'chip-pc');await v.p.evaluate(()=>location.hash='#prefs');await W(500);await v.p.evaluate(()=>document.getElementById('ver').scrollIntoView());await W(200);await shot(v.p,'prefs-pc');await v.ctx.close();M={}},
async c(){
  M={edit:h=>h.replace('const I18N = {','null.boom;const I18N = {')};let{ctx,p}=await visit({ready:false});await p.waitForSelector('#errline',{timeout:15e3}).catch(()=>{});
  ok('c: the script stops at its start: the line comes',(await see(p,'#errline'))?.includes('うまく動かなかったところがあります'));await shot(p,'err-390');
  M={};const nav=p.waitForNavigation({waitUntil:'commit'});ok('c: 開き直す',await tap(p,'#errline .btn')&&!!await nav);await up(p);let e=await evs(p,'err');ok('c: counted at the next good start',e.length>=1&&e.some(x=>x.m.includes('null')&&x.l>0&&x.v===VER),e);ok('c: no line on a good page',await see(p,'#errline')===null);
  /* each of these is a start of its own: with the same address the page would only jump inside itself */
  M={edit:h=>h.replace('const I18N = {','const const I18N = {')};await p.goto(anew());await W(2500);ok('c: a script that cannot be read: the line comes',!!await see(p,'#errline'));
  M={hang:/x^/,edit:h=>h.replaceAll(/\.\/js\/avatar\.js\?v=\w+/g,'./js/gone.js')};await p.goto(anew());await W(2500);ok('c: a part that does not arrive: the line comes',!!await see(p,'#errline'));
  M={};await ctx.close();({ctx,p}=await visit());
  await p.evaluate(()=>{setTimeout(()=>{throw new Error('bad name "ゆき" yuki@example.com https://x.jp/?t=1 1234567890 ゆきさん')})});await W(2500);e=await evs(p,'err');
  ok('c: a single fault is counted, no line',e.length===1&&await see(p,'#errline')===null,e);ok('c: no words of the student in it',!/ゆき|1234567|x\.jp/.test(JSON.stringify(e)),e);console.log('     sent:',JSON.stringify(e[0]));
  await p.evaluate(()=>{Promise.reject(new TypeError('Failed to fetch'));Promise.reject(new DOMException('x','NotAllowedError'));const i=new Image();i.src='assets/none.png';document.body.append(i)});await W(600);ok('c: no connection, no permission, a missing picture: not counted',(await evs(p,'err')).length===1,await evs(p,'err'));
  await p.evaluate(()=>{let n=0;const k=setInterval(()=>{if(++n>9)clearInterval(k);throw new Error('fault '+'abcdefghij'[n])},150)});await W(2500);ok('c: again and again: the line comes',!!await see(p,'#errline'));ok('c: at most 5 a day',(await evs(p,'err')).length===5,await evs(p,'err'));ok('c: the line can be closed',await tap(p,'#errline .x')&&await see(p,'#errline')===null);
  await js(p,'()=>{Oops.times=[]}');await p.evaluate(()=>{for(let i=0;i<8;i++){dispatchEvent(new ErrorEvent('error',{message:'ResizeObserver loop completed with undelivered notifications.'}));dispatchEvent(new ErrorEvent('error',{message:'Script error.'}));Promise.reject(new TypeError('Failed to fetch'))}});await W(500);ok('c: harmless messages never bring the line',await see(p,'#errline')===null);
  await js(p,'()=>{Saver.fail();Oops.line()}');ok('c: not everything stored: it does not say that the record is there',!/そのまま残って/.test(await see(p,'#errline'))&&/保存できていない/.test(await see(p,'#errline')),await see(p,'#errline'));await ctx.close();
  /* the first start after a restore fails: the state from before is one tap away */
  M={edit:h=>h.replace('const I18N = {','if ((localStorage.getItem("focusfamily.v1.prefs")||"").includes("こわれ")) null.boom;const I18N = {')};({ctx,p}=await visit());await js(p,`()=>{Backup.open();return Backup.look(JSON.stringify({app:'focusfamily',v:2,at:'2026-12-01T00:00:00Z',keys:{prefs:{nick:'こわれ',v:3},sessions:[],mycity:{}}}))}`);await tap(p,'#bkDo');await p.waitForSelector('#errline',{timeout:15e3}).catch(()=>{});
  ok('c: the start after a restore fails: the way back is offered',(await see(p,'#errline'))?.includes('戻す前のデータにする'),await see(p,'#errline'));await shot(p,'err-restore');const nv=p.waitForNavigation({waitUntil:'commit'});ok('c: and works',await tap(p,'#errline .btn')&&!!await nv&&await up(p).then(()=>js(p,"()=>P.nick==='ゆき'&&store.raw('undo')==null"),()=>false));await ctx.close();
  ({ctx,p}=await visit({prefs:{...USER,ana:false}}));await p.evaluate(()=>{setTimeout(()=>{throw new Error('x1')})});await W(500);ok('c: switch off: nothing is counted',(await evs(p,'err')).length===0);await ctx.close();
  /* the scene breaks while it is built */
  M={edit:h=>h.replace('async function build3D() {','async function build3D() { null.scene;')};({ctx,p}=await visit());await W(900);ok('c: the scene breaks: line, and the seat list instead of the cover',!!await see(p,'#errline')&&await p.evaluate(()=>!!document.getElementById('no3d')&&!document.getElementById('loading')?.checkVisibility()));ok('c: the card does not blame the device',!/この端末/.test(await see(p,'#no3d'))&&/とちゅうで止まりました/.test(await see(p,'#no3d')),await see(p,'#no3d'));await shot(p,'err-scene');await js(p,'()=>{document.getElementById("errline").remove();Ver.next="2099.1.1";Ver.draw()}');for(const[w,h]of[[320,568],[844,390],[1280,800]]){await p.setViewportSize({width:w,height:h});await W(300);ok('c: the chip of a new version stands above the words of the page '+w,await p.evaluate(()=>{const a=document.getElementById('newver').getBoundingClientRect(),b=document.querySelector('#no3d .u-bub').getBoundingClientRect();return a.height>0&&a.bottom<=b.top&&b.height>20}));await shot(p,'chip-no3d-'+w)}await ctx.close();M={}},
async g(){let{ctx,p}=await visit({ready:false});
  /* js/app/app.css: until it is there the first picture of the page stands, and also when it never comes */
  M={hang:/app\.css/};await p.goto(anew(),{waitUntil:'commit'});await p.waitForSelector('#first p',{timeout:5e3}).catch(()=>{});await W(700);ok('g: the style sheet is slow: sky, meadow and words at once',await see(p,'#first p')==='町を準備しています…'&&await p.evaluate(()=>getComputedStyle(document.getElementById('first')).backgroundImage.includes('linear-gradient')&&document.elementFromPoint(100,300)?.closest('#first')!==null));await shot(p,'first-sky');
  await W(20e3);ok('g: it hangs: after 20 s the line comes, and its button is big enough',!!await see(p,'#errline')&&await p.evaluate(()=>{const r=document.querySelector('#errline .btn').getBoundingClientRect();return r.height>=44&&r.bottom<=innerHeight}));await shot(p,'first-slow');
  M={lost:/app\.css/};await p.goto(anew(),{waitUntil:'commit'});await W(4e3);ok('g: it does not exist: the line stays, on the first picture',!!await see(p,'#errline')&&!!await see(p,'#first'));await shot(p,'first-lost');
  M={};await p.goto(anew());await up(p);ok('g: with the style sheet the first picture is gone',!await see(p,'#first')&&!await see(p,'#errline'));
  M={lost:/scene3d\.js/};await p.goto(anew());await up(p);await p.waitForSelector('#no3d',{timeout:8e3}).catch(()=>{});ok('g: the 3D part does not arrive: the card about the connection, no line about a fault',/つながりません|つながって/.test(await see(p,'#no3d')||'')&&!await see(p,'#errline'),await see(p,'#no3d'));await ctx.close();M={}},
async d(){
  const ask=()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=()=>{window.__asked=(window.__asked||0)+1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)};
  let{ctx,p}=await visit({vp:{width:390,height:664}});await done(p);ok('d: no prompt from the browser: nothing is offered',await see(p,'#reward .bkr')===null);await js(p,"()=>{$('reward').hidden=true}");
  await p.evaluate(ask);await done(p);ok('d: second finished session: offered',(await see(p,'#reward .bkr'))?.includes('ホーム画面に追加すると'),await see(p,'#reward .bkr'));await shot(p,'offer-390');
  await js(p,"()=>{$('reward').hidden=true}");await done(p);ok('d: not twice on one day',await see(p,'#reward .bkr')===null);
  await js(p,"()=>{P.inst.d='2026-01-01'}");await done(p);ok('d: once more on another day',!!await see(p,'#reward .bkr'));ok('d: the button shows the prompt',await tap(p,'#reward .bkr .btn')&&await p.evaluate(()=>window.__asked)===1&&(await see(p,'#reward .bkr'))?.includes('追加しました'));
  await p.evaluate(ask);await js(p,"()=>{P.inst.d='2026-01-02'}");await done(p);ok('d: never a third time',await see(p,'#reward .bkr')===null);await p.evaluate(()=>dispatchEvent(new Event('appinstalled')));await W(100);
  ok('d: counted',(await evs(p,'install_shown')).length===2&&(await evs(p,'install_ok')).length===1);await ctx.close();
  /* one offer on a card, in the order of the list OFFERS (the end of the three first cards is in daytest.mjs g) */
  ({ctx,p}=await visit({prefs:{...USER,goal:'juken'}}));await p.evaluate(ask);const card=async()=>{await js(p,"()=>{$('reward').hidden=true}");await done(p);return[await see(p,'#reward .bkr')!==null,await see(p,'#rwExam')!==null,await see(p,'#reward .rwhy')!==null].map(Number).join('')};
  const cards=[await card(),await card(),await card()];ok('d: never two offers on one card: the first card explains, then the home screen alone, then the exam date alone',cards.join()==='001,100,010',cards);await ctx.close();
  /* iPhone */
  for(const[n,vp]of[['390',{width:390,height:664}],['320',{width:320,height:568}],['land',{width:844,height:390}]]){({ctx,p}=await visit({vp,userAgent:IPHONE}));await second(p);ok(`d: iPhone ${n}: offered with the way to do it`,(await see(p,'#reward .bkr'))?.includes('やり方を見る')&&await tap(p,'#reward .bkr .btn'));await shot(p,'steps-'+n);
    ok(`d: iPhone ${n}: the steps fit the width`,await p.evaluate(()=>{const d=document.getElementById('inst');return d.open&&d.scrollWidth<=d.clientWidth+1}));if(n!=='land')await ctx.close()}
  ok('d: step 1 copies the backup',await tap(p,'#insCopy')&&(await p.evaluate(()=>navigator.clipboard.readText())).includes('FF2.')&&(await see(p,'#ins1'))?.includes('コピーしました'));await shot(p,'steps-copied');const code=await p.evaluate(()=>navigator.clipboard.readText());await ctx.close();
  ({ctx,p}=await visit({userAgent:IPHONE}));await js(p,"()=>{Friends.list=[{user_id:'a',handle:'b',name:'c'}]}");await second(p);ok('d: iPhone with friends: not talked into it',await see(p,'#reward .bkr')===null);await p.evaluate(()=>{location.hash='#prefs/screen'});await js(p,"()=>{$('reward').hidden=true}");await W(300);ok('d: in the settings the steps say what happens to friends',await tap(p,'#pwaBtn')&&(await see(p,'#insFr'))?.includes('友だち'));await ctx.close();
  ({ctx,p}=await visit({userAgent:IPHONE.replace('Safari/604.1','Safari/604.1 Line/14.1')}));await second(p);ok('d: inside another app: nothing is offered',await see(p,'#reward .bkr')===null);await ctx.close();
  /* the empty app on the home screen */
  const home={userAgent:IPHONE,prefs:null,init:()=>Object.defineProperty(navigator,'standalone',{value:true})};
  for(const vp of[{width:320,height:568},{width:390,height:844}]){({ctx,p}=await visit({...home,vp}));await shot(p,'home-first-'+vp.width);if(vp.width<390)await ctx.close()}
  ok('d: first screen of the empty app: バックアップから戻す',await tap(p,'.insold .btn')&&await p.evaluate(()=>document.getElementById('bkd').open));await p.evaluate(c=>{document.getElementById('bk').value=c},code);await tap(p,'#bkLook');await W(400);await shot(p,'home-look');
  const nav=p.waitForNavigation({waitUntil:'commit'});ok('d: the record is put back',await tap(p,'#bkDo')&&!!await nav);await up(p);ok('d: name and record are there, no first screen',await js(p,"()=>P.nick==='ゆき'&&sessions.length===2&&!$('cc').open"));
  ok('d: counted once as installed',(await evs(p,'install_ok')).length===1,await evs(p,'install_ok'));await second(p);ok('d: never offered inside the installed app',await see(p,'#reward .bkr')===null);await ctx.close();
  ({ctx,p}=await visit({prefs:null}));ok('d: a new student in the browser does not see it',await see(p,'.insold')===null);await ctx.close()},
async e(){
  /* the page of that time too, when git has it */
  const g=spawnSync('git',['show','20c37be:index.html'],{cwd:ROOT,encoding:'utf8',maxBuffer:1e8}),OLDPAGE=g.status===0?g.stdout:HTML;if(g.status!==0)console.log('     (no old page in git: the present one is used)');
  ok('e: sw.js is byte for byte the first one',createHash('sha256').update(fs.readFileSync(path.join(ROOT,'sw.js'))).digest('hex').slice(0,16)==='26db109bf50108ae');
  const open=async(p,at)=>{const t=Date.now(),e=await p.goto(AT+at,{waitUntil:'commit',timeout:25e3}).then(()=>'',x=>x.message.split('\n')[0]);return{e,ms:Date.now()-t}};
  const sw=p=>p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration(),s=w=>w?w.state:'-';return{wait:s(r?.waiting),act:s(r?.active),caches:(await caches.keys()).join()}});
  /* one visit with the first worker, the tab is closed, then the new version is there */
  const before=async()=>{M={edit:()=>OLDPAGE.replace(/<\/script>(?![\s\S]*<\/script>)/,'window.__in=c=>eval(c);\n</script>')};const v=await visit({sw:'allow',path:'/#room'});await W(4000);await v.p.close();v.p=await v.ctx.newPage();return v};
  for(const[n,m,early]of[['',{}],[' (reload at once)',{},true],[' (a big file is still on its way)',{slow:/plaza\.glb|chibi\.glb|sofa|quest\.webp/,wait:9e3}]]){const{ctx,p}=await before();
    M=m;await open(p,'/#room');ok('e: (the first worker is there)'+n,(await sw(p)).caches.includes('focusfamily-v1'),await sw(p));await up(p);let r;if(early){r=await open(p,'/index.html?b=3#room');ok('e: opened again right after the start'+n,!r.e&&r.ms<5e3,r);await up(p)}
    let x,t=Date.now();for(let i=0;i<50;i++){await W(1e3);x={...await sw(p),page:await p.evaluate(async()=>(await(await caches.match('./index.html'))?.text())?.match(/APP_VER = "([\d.]+)/)?.[1])};if(x.page===VER)break}ok('e: the new copies are stored and found first'+n,x.page===VER,x);console.log('     after',Date.now()-t,'ms',JSON.stringify(x));
    M={};r=await open(p,'/index.html?b=4#room');ok('e: opens again at once'+n,!r.e&&r.ms<3e3,r);await up(p);await W(1500);
    M={off:true};for(const at of['/?b=5#room','/#room','/index.html#room']){r=await open(p,at);ok('e: same tab, no connection: opens with the new version '+at+n,!r.e&&await up(p).then(()=>js(p,'()=>APP_VER===`'+VER+'`'),()=>false),r)}
    ok('e: and its files'+n,await p.evaluate(()=>Promise.all(['vendor/three-0.170.0/three.module.min.js',...performance.getEntriesByType('resource').map(e=>e.name).filter(u=>u.includes('?v='))].map(u=>fetch(u).then(r=>r.ok))).then(a=>a.length>5&&a.every(Boolean),()=>false)));
    const q=await ctx.newPage();await p.close();await W(1500);r=await open(q,'/?b=6#room');ok('e: new tab, no connection: opens, the new worker is in charge'+n,!r.e&&await up(q).then(()=>true,()=>false)&&(x=await sw(q)).wait==='-'&&x.act==='activated',[r,x]);
    M={};r=await open(q,'/?b=7#room');ok('e: and with a connection'+n,!r.e&&r.ms<3e3,r);await ctx.close()}
  /* closed before anything of the new version was kept: the copy of the old one still opens */
  {const{ctx,p}=await before();M={hang:/plaza|chibi|vendor|\.webp/};await open(p,'/index.html?c=1#room');await W(2500);const q=await ctx.newPage();await p.close();await W(2500);M={off:true};srv.closeAllConnections();const r=await open(q,'/index.html#room');ok('e: closed early: something still opens without a connection',!r.e&&await q.title()!=='',r);await ctx.close()}
  /* the site moves to another address: every old address answers with 301 (no permission for other sites in the answer) */
  {M={};const{ctx,p}=await visit({sw:'allow'});for(let i=0;i<20&&!(await kept(p)).includes('/index.html');i++)await W(700);await open(p,'/index.html#room');await up(p);
    const to=http.createServer((q,s)=>{s.writeHead(200,{'content-type':TYPES['.html']});s.end('<!DOCTYPE html><title>new home</title>')});await new Promise(r=>to.listen(0,r));const NEWAT='http://127.0.0.1:'+to.address().port;M={move:NEWAT};
    for(const at of['/?g=abc','/index.html?t=x','/']){const r=await open(p,at);await p.waitForLoadState().catch(()=>{});ok('e: a moved address is followed: '+at,p.url()===NEWAT+at&&await p.title()==='new home',[r,p.url()])}
    M={};const q=await ctx.newPage(),r=await open(q,'/index.html#room');ok('e: the kept copy is still the app',!r.e&&await up(q).then(()=>true,()=>false),r);await ctx.close();to.close();to.closeAllConnections()}M={}},
async f(){
  const{ctx,p}=await visit({sw:'allow'});for(let i=0;i<40&&!(await kept(p)).includes('/index.html');i++)await W(700);
  await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:20e3});const tabs=[p,await ctx.newPage(),await ctx.newPage()];for(const q of tabs.slice(1)){await q.goto(AT+'/index.html#room',{waitUntil:'commit'});await up(q)}
  const slow=[];for(let i=0;i<6;i++){await Promise.all(tabs.map(async(q,n)=>{const t=Date.now(),l=q.waitForEvent('load',{timeout:15e3}).then(()=>true,()=>false);q.evaluate(()=>{setTimeout(()=>location.reload(),0)}).catch(()=>{});if(!await l)slow.push(`round ${i} tab ${n}: ${Date.now()-t} ms`)}));await W(300)}
  ok('f: three tabs open again at once, six times',!slow.length,slow);for(const q of tabs.slice(1))await q.close();
  M={half:true};let t=Date.now();await p.goto(AT+'/index.html?h=1#room',{waitUntil:'commit',timeout:25e3}).catch(()=>{});ok('f: a page that stops half-way: the kept one opens',await up(p).then(()=>true,()=>false)&&Date.now()-t<12e3,Date.now()-t);
  M={};t=Date.now();await p.goto(AT+'/index.html?h=2#room',{waitUntil:'commit',timeout:25e3}).catch(()=>{});ok('f: and the next time the new one again',await up(p).then(()=>true,()=>false)&&Date.now()-t<12e3,Date.now()-t);srv.closeAllConnections();await ctx.close()},
async h(){
  /* Chrome behaves like that browser when the list is no import map any more, and nothing asks for the parts beforehand */
  const plain=h=>h.startsWith('<!')?h.replace('type="importmap"','type="importmap-off"').replace(/<link rel="modulepreload"[^>]*>/g,''):h;M={edit:plain};
  const{ctx,p}=await visit({sw:'allow',init:()=>{HTMLScriptElement.supports=()=>false}});for(let i=0;i<40&&!(await kept(p)).includes('/index.html');i++)await W(700);await p.goto(anew(),{waitUntil:'commit'});await up(p);
  const l=await p.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name).filter(u=>/js\/app\/.+\.js/.test(u)));ok('h: the parts are asked for without their numbers',l.length>40&&!l.some(u=>u.includes('?v=')),l.length);ok('h: none of them is kept without its number',!(await kept(p)).some(u=>/\.js$/.test(u)&&u.startsWith('/js/')),(await kept(p)).filter(u=>/^\/js\/.*\.js$/.test(u)));
  /* the next version: a new part takes something from a part that has changed. With the old copy of that one nothing at all would start */
  const was=await srv.text('js/app/base.js'),base=was+'\nexport const NEXT = 1;\n',a=number(was),n=number(base),more='import {NEXT} from "./base.js";\nwindow.__next = NEXT;\n';
  M={v:'2099.01.01',files:{'/js/app/base.js':base,'/js/app/next.js':more},edit:h=>plain(h).replaceAll(`js/app/base.js?v=${a}`,`js/app/base.js?v=${n}`).replace('import "./js/app/hello.js";','import "./js/app/hello.js";\nimport "./js/app/next.js";').replace(/"\.\/js\/app\/base\.js": /,m=>`"./js/app/next.js": "./js/app/next.js?v=${number(more)}",\n${m}`)};
  const good=async()=>[await up(p).then(()=>true,()=>false),await p.evaluate(()=>window.__next)].join();await p.goto(anew(),{waitUntil:'commit'});let r=await good();ok('h: after an update the new page starts, with the new parts',r==='true,1',r);await W(1500);
  M={off:true};await p.goto(anew(),{waitUntil:'commit'});r=await good();ok('h: and without a connection too',r==='true,1',r);await ctx.close();M={}}
};
for(const k in part)if(on(k))try{M={};log=[];await part[k]()}catch(e){ok(k+' ran to the end',false,e.message.split('\n').slice(0,2).join(' '))}
await b.close();srv.close();console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0);
