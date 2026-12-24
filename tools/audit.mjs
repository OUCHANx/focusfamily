/* UI audit: the main screens at 8 widths (320–1920). For each screen it saves a screenshot and measures
   - horizontal overflow (page wider than the viewport, or an element sticking out)
   - text contrast (WCAG: 4.5:1 normal, 3:1 large) against the nearest solid background (canvas = night #1d1530)
   - tap targets (44px on touch widths ≤ 768, 24px otherwise)
   - icon-only controls without a name, inputs without a label, buttons covered by the bottom bar
   Usage: cd tools && node audit.mjs [widths=320,375,...]  → tools/shots/audit/report.json + index.html      TONE=night the dark colours, THEME=sakura|lavender|mint another colour set */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=path.join(ROOT,'tools','shots','audit');fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT,{recursive:true});
const WIDTHS=(process.argv[2]||'320,375,390,768,1024,1280,1440,1920').split(',').map(Number),H={320:640,375:812,390:844,768:1024,1024:768,1280:800,1440:900,1920:1080};
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const URL0=`http://127.0.0.1:${srv.address().port}/index.html?ff-test`;
const MEASURE=touch=>{const lum=c=>{const v=c.map(x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4)});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
  const rgb=s=>{const m=s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return{c:p.slice(0,3),a:p.length>3?p[3]:1}};
  const vis=el=>{const d=el.closest('dialog');if(d&&!d.open)return false;const r=el.getBoundingClientRect();if(!r.width||!r.height)return false;let e=el;while(e){const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)return false;e=e.parentElement}return r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth};
  const bgOf=el=>{let acc=null,e=el;const layers=[];while(e){const b=rgb(getComputedStyle(e).backgroundColor);if(b&&b.a>0)layers.push(b);if(b&&b.a>=.95)break;e=e.parentElement}let base=[29,21,48];for(const l of layers.reverse())base=base.map((v,i)=>v*(1-l.a)+l.c[i]*l.a);return base};
  const clipped=el=>{const r=el.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let e=el.parentElement;while(e&&e!==document.body){const o=getComputedStyle(e);if(/(auto|scroll|hidden)/.test(o.overflow+o.overflowY+o.overflowX)){const q=e.getBoundingClientRect();if(cx<q.left||cx>q.right||cy<q.top||cy>q.bottom)return true}e=e.parentElement}return false};
  const name=el=>(el.getAttribute('aria-label')||el.textContent||el.value||el.title||'').trim().replace(/\s+/g,' ').slice(0,28);
  const out={overflow:document.documentElement.scrollWidth>innerWidth+1?document.documentElement.scrollWidth-innerWidth:0,contrast:[],targets:[],unnamed:[],unlabeled:[],offscreen:[],covered:[]};
  const seen=new Set();const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){const el=n.parentElement;if(!el||!n.nodeValue.trim()||['SCRIPT','STYLE','OPTION'].includes(el.tagName)||seen.has(el)||!vis(el))continue;seen.add(el);const cs=getComputedStyle(el),fg=rgb(cs.color);if(!fg)continue;
    const bg=bgOf(el),f=fg.c.map((v,i)=>v*fg.a+bg[i]*(1-fg.a)),L1=lum(f),L2=lum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05),px=parseFloat(cs.fontSize),bold=+cs.fontWeight>=700,large=px>=24||(px>=18.66&&bold);
    if(ratio<(large?3:4.5))out.contrast.push(`${n.nodeValue.trim().slice(0,18)} ${ratio.toFixed(2)}:1 (${px}px)`);if(px<12)out.contrast.push(`TINY ${n.nodeValue.trim().slice(0,18)} ${px}px`)}
  const min=touch?44:24,bar=document.getElementById('menu')?.getBoundingClientRect();
  for(const el of document.querySelectorAll('button,a[href],input,select,textarea,[role=button]')){if(!vis(el)||el.classList.contains('tag'))continue;const r=el.getBoundingClientRect(),nm=name(el);
    const lr=[...(el.labels||[])].map(l=>l.getBoundingClientRect()).find(q=>q.width>=min-1&&q.height>=min-1);if(!lr&&(r.width<min-1||r.height<min-1))out.targets.push(`${nm||el.id} ${Math.round(r.width)}×${Math.round(r.height)}`);
    if(!nm&&!el.labels?.length&&!['INPUT','SELECT','TEXTAREA'].includes(el.tagName))out.unnamed.push(el.id||el.className);
    if(['INPUT','SELECT','TEXTAREA'].includes(el.tagName)&&el.type!=='hidden'&&!el.labels?.length&&!el.getAttribute('aria-label'))out.unlabeled.push(el.id||el.name||el.type);
    if(clipped(el))continue;if(r.right>innerWidth+1||r.left<-1)out.offscreen.push(nm||el.id);
    /* a page scrolls under the bar: only what cannot be scrolled clear of it counts (what gets the focus: edgetest.mjs c) */const rest=el.closest('main')&&!document.body.classList.contains('inroom')?document.documentElement.scrollHeight-innerHeight-scrollY:0;
    if(bar&&!el.closest('#menu')&&r.bottom-rest>bar.top+4&&r.bottom>bar.top+4&&r.top<bar.bottom&&r.right>bar.left&&r.left<bar.right&&getComputedStyle(document.getElementById('menu')).display!=='none'){const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(top&&top.closest('#menu'))out.covered.push(nm||el.id)}}
  /* floating pieces (anything positioned absolute/fixed that holds a button or text) must not sit on top of each other */
  out.overlap=[];{const units=new Set(),unitOf=el=>{for(let e=el;e&&e!==document.body;e=e.parentElement){const cs=getComputedStyle(e);if(cs.position==='fixed'||cs.position==='absolute')return e}return null};
    for(const el of document.querySelectorAll('button,a[href],input,p,b,span,h2,h3,canvas.mini')){if(!vis(el)||el.closest('.tag,.tagtip,dialog,.toast')||getComputedStyle(el.closest('[style*=visibility]')||el).visibility==='hidden')continue;const u=unitOf(el);if(!u||u.classList.contains('tag')||getComputedStyle(u).visibility==='hidden')continue;const r=u.getBoundingClientRect();if(r.width<4||r.height<4||(r.width>=innerWidth*.9&&r.height>=innerHeight*.9))continue;units.add(u)}
    /* the part you can actually see: clipped by scrolling or hidden-overflow ancestors */
    const seen2=u=>{let r=u.getBoundingClientRect(),l=r.left,t=r.top,rt=r.right,b=r.bottom;for(let e=u.parentElement;e&&e!==document.body;e=e.parentElement){const o=getComputedStyle(e).overflow;if(o!=='visible'){const q=e.getBoundingClientRect();l=Math.max(l,q.left);t=Math.max(t,q.top);rt=Math.min(rt,q.right);b=Math.min(b,q.bottom)}}return{left:l,top:t,right:rt,bottom:b}};
    /* a box that paints nothing itself (a row of buttons; the night shade of the focus view) is only as large as the things in it */
    const bare=u=>{const c=getComputedStyle(u);return u.id==='fview'||u.children.length&&c.backgroundColor==='rgba(0, 0, 0, 0)'&&c.backgroundImage==='none'&&c.borderTopWidth==='0px'},boxes=u=>bare(u)?[...u.children].filter(e=>vis(e)&&!units.has(e)).map(seen2):[seen2(u)];
    const L=[...units],nm2=u=>u.id||(u.className&&String(u.className).split(' ')[0])||u.tagName;
    for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],c=L[j];if(a.contains(c)||c.contains(a))continue;for(const A of boxes(a))for(const B of boxes(c)){const ox=Math.min(A.right,B.right)-Math.max(A.left,B.left),oy=Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top);
      if(ox>4&&oy>4)out.overlap.push(`${nm2(a)} × ${nm2(c)} (${Math.round(ox)}×${Math.round(oy)})`)}}}
  for(const k of['contrast','targets','unnamed','unlabeled','offscreen','covered','overlap'])out[k]=[...new Set(out[k])];return out};
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const W=ms=>new Promise(r=>setTimeout(r,ms));const report=[];
for(const w of WIDTHS){const touch=w<=768;const ctx=await b.newContext({viewport:{width:w,height:H[w]||900},hasTouch:touch,isMobile:w<=390,locale:'ja-JP'});
  await ctx.addInitScript(([TH,TONE])=>{if(localStorage.getItem('focusfamily.v1.prefs'))return;const now=Date.now(),d=864e5;localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:1,hc:0,skin:0},city:true,map:'grand',seat:-1,hintN:9,closetOpen:true,theme:TH,tone:TONE,exams:[{name:'共通テスト',date:new Date(now+60*d).toISOString().slice(0,10)}]}));
    localStorage.setItem('focusfamily.v1.mycity',JSON.stringify({items:[],inv:{flower:2},akari:420,coins:60,seeded:true,starter:true,kkGift:true,nk:1}));localStorage.setItem('focusfamily.v1.sessions',JSON.stringify([0,1,3].map((k,i)=>({id:'s'+k,start:now-k*d-36e5,end:now-k*d-18e5,min:[35,50,25][i],subj:'',subjName:'英語',cat:'lang',memo:'',mode:25,pauses:0,pausedMin:0,leaves:0,seat:3,map:'grand'}))))},[process.env.THEME||'cream',process.env.TONE||'day']);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto(URL0+'#room');await W(6500);const js=f=>p.evaluate(f);const close=()=>js(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());for(const id of['drawer','reward','bcard','places','friends'])document.getElementById(id)&&(document.getElementById(id).hidden=true)});await close();
  const steps=[['町',()=>{}],['場所',()=>js(()=>document.getElementById('placeChip').click())],['建物カード',()=>js(()=>document.querySelector('#places button[data-k="m:grand"]').click())],
    ['友だち',async()=>{await close();await js(()=>document.getElementById('b-friends').click())}],['その他',async()=>{await close();await js(()=>document.getElementById('b-info').click())}],
    ['クエスト',async()=>{await close();await js(()=>document.querySelector('#drawer [data-go=quest]').click())}],['ストア',async()=>{await close();await js(()=>document.querySelector('#drawer [data-go=store]').click())}],
    ['カレンダー',async()=>{await close();await js(()=>document.querySelector('#drawer [data-go=cal]').click())}],
    ['部屋',async()=>{await close();await js(()=>{document.getElementById('placeChip').click();document.querySelector('#places button[data-k="m:grand"]').click();document.querySelector('#bcard .go').click()});await W(8500);await close()}],
    ['部屋・人のプロフィール',async()=>{await js(()=>{const sel=window.__ff.select,{occ}=window.__ff.Map3D.seatInfo();const k=occ.findIndex(Boolean);if(k>=0)sel(k)});await W(400)}],
    ['部屋・チャット',async()=>{await js(()=>{document.getElementById('prof').hidden=true;document.getElementById('b-chat')?.click()});await W(400)}],
    ['着席・タイマー',async()=>{await js(()=>document.getElementById('m-go').click());await W(2500);await close();await js(()=>document.getElementById('b-start').getClientRects().length||document.getElementById('b-sess').click())}],
    ['集中中・人のプロフィール',async()=>{await js(()=>{const sel=window.__ff.select,{occ}=window.__ff.Map3D.seatInfo();const k=occ.findIndex((o,i)=>o&&i!==JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).seat);if(k>=0)sel(k)});await W(400)}],
    ['集中中',async()=>{await js(()=>document.getElementById('b-start').click());await W(300)}],
    ['集中中・ボタンなし',async()=>{await js(()=>{document.getElementById('prof').hidden=true});await W(5500)}],
    ['暗い画面',async()=>{await js(()=>window.__ff.dim());await W(1200)}],
    ['ごほうび',async()=>{await js(()=>document.getElementById('sleep').click());await js(async()=>{const e=document.getElementById('b-end'),press=()=>{if(!e.hidden)e.click()};document.getElementById('b-start').click();const r=Date.now.bind(Date);Date.now=()=>r()+27*60e3;press();await new Promise(x=>setTimeout(x,500));press();Date.now=r});await W(800)}],
    ['きろく',async()=>{await close();await js(()=>location.hash='#log')}],['受験',()=>js(()=>location.hash='#exam')],['せってい',()=>js(()=>location.hash='#prefs')]];
  for(const [nm,fn] of steps){try{await fn();await W(700);const file=`${w}-${nm}.png`;await p.screenshot({path:path.join(OUT,file)});report.push({w,screen:nm,file,...await p.evaluate(MEASURE,touch)})}catch(e){report.push({w,screen:nm,error:e.message})}}
  if(errs.length)report.push({w,screen:'console',error:[...new Set(errs)].join(' / ')});await ctx.close()}
await b.close();srv.close();fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,1));
const cnt=k=>report.reduce((a,r)=>a+(r[k]?.length||0),0);console.log(`screens ${report.length} | overflow ${report.filter(r=>r.overflow).length} | contrast ${cnt('contrast')} | targets ${cnt('targets')} | unnamed ${cnt('unnamed')} | unlabeled ${cnt('unlabeled')} | offscreen ${cnt('offscreen')} | covered ${cnt('covered')} | overlap ${cnt('overlap')} | errors ${report.filter(r=>r.error).length}`);
