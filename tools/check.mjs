/* Focusfamily screen check.
   Serves the app locally with the live database switched off, walks through every screen on a PC
   and a phone size, saves screenshots, and scans each screen for English text, buttons without a
   name and tap targets that are too small. Open tools/shots/index.html afterwards. Exit 1 when something must be fixed.
   LIGHT=1 starts the 3D in the light quality (for machines without a graphics chip, see tap.mjs).
   Usage: cd tools && npm i && node check.mjs            (uses the installed Google Chrome)
          CHROME=/path/to/chrome node check.mjs          (any other Chromium)
       ENGINE=webkit DEV=phone node check.mjs         (what an iPhone draws with, see lib/webkit.mjs; DEV=pc or phone: only one of the two)
       NO3D=1 node check.mjs                          (a device that draws no 3D: every screen has to open all the same) */
import {ROOT,launch,ready,site,still,up} from './lib/app.mjs';import {RULE,english,writtenEnglish} from './japanese.mjs'; /* what may stand on the screen in Latin letters: one list, also for dictcheck.mjs */
import {whole} from './parts.mjs';import {FLAT,SEE,seen} from './see.mjs';import {light} from './tap.mjs';import fs from 'fs';import path from 'path';
const OUT=path.join(ROOT,'tools','shots');
fs.rmSync(OUT,{recursive:true,force:true});fs.mkdirSync(OUT,{recursive:true});
const srv=site();
const PORT=srv.port,URL0=`http://127.0.0.1:${PORT}/index.html?ff-test`;

/* --- static checks on the source --- */
const staticIssues=writtenEnglish(whole(ROOT));

/* --- per-screen scan, run inside the page --- */
const SCAN=()=>{const vis=el=>{if(!el)return false;const d=el.closest('dialog');if(d&&!d.open)return false;const r=el.getBoundingClientRect();if(!r.width||!r.height)return false;const cs=getComputedStyle(el);return cs.visibility!=='hidden'&&cs.display!=='none'&&+cs.opacity!==0};
  const latin=new Set(),w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){const p=n.parentElement;if(!p||['SCRIPT','STYLE'].includes(p.tagName))continue;if(/[A-Za-z]/.test(n.nodeValue)&&vis(p))latin.add(n.nodeValue.trim())}
  /* what a screen reader says, and hints */
  for(const a of['placeholder','aria-label','title','alt'])for(const el of document.querySelectorAll(`[${a}]`)){const x=el.getAttribute(a);if(/[A-Za-z]/.test(x)&&vis(el))latin.add(a+': '+x)}
  const noName=[],small=[];for(const b of document.querySelectorAll('button,a[href],input,select')){if(!vis(b))continue;
    const name=(b.getAttribute('aria-label')||b.textContent||b.value||b.title||'').trim();if(!name&&!b.labels?.length)noName.push(b.id||b.className||b.tagName);
    const r=b.getBoundingClientRect();if(b.tagName==='BUTTON'&&!b.classList.contains('tag')&&(r.width<32||r.height<32))small.push(`${(name||b.id).slice(0,16)} ${Math.round(r.width)}×${Math.round(r.height)}`)}
  /* the line the app itself shows when something broke */
  const line=document.getElementById('errline');
  /* what carries the attribute hidden takes no room: a rule that lays it out again leaves an empty box somewhere */
  const laid=[...document.querySelectorAll('[hidden]')].filter(e=>e.getClientRects().length).map(e=>'#'+(e.id||e.className||e.tagName));
  const error=[line&&'the app says: '+line.innerText.replace(/\s+/g,' '),laid.length&&'hidden, but laid out: '+laid.slice(0,5).join(' ')].filter(Boolean).join(' / ');
  return{...(error?{error}:{}),latin:[...latin],noName,small:[...new Set(small)]}};

const flat=!!(process.env.NO3D||process.env.OLD),browser=await launch(flat&&!process.env.ENGINE?{args:['--disable-3d-apis']}:{});
/* the picture stands, or the card that stands there without 3D */
const stands=async(page,what)=>{if(!flat)return ready(page,what);await up(page);await page.waitForSelector('#no3d:not([hidden])',{timeout:90e3});await W(400)};
const W=ms=>new Promise(r=>setTimeout(r,ms)),report=[],ROOM=process.env.ROOM||'grand'; /* ROOM=bloom node check.mjs to walk a different room */
for(const [dev,vp] of[['pc',{width:1280,height:800}],['phone',{width:390,height:844}]].filter(([d])=>!process.env.DEV||d===process.env.DEV)){
  const ctx=await browser.newContext({viewport:vp,deviceScaleFactor:1,locale:'en-US'});
  /* a returning user with some history, so every screen has something to show */
  await ctx.addInitScript(room=>{if(localStorage.getItem('focusfamily.v1.prefs'))return;const now=Date.now(),d=864e5;
    localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({lang:'en',nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:1,hc:0,skin:0,hat:'beret',glasses:''},color:'#3b4a7a',city:true,map:'grand',seat:-1,closetOpen:true,read:{1:true},exams:[{name:'共通テスト',date:new Date(now+60*d).toISOString().slice(0,10)}]}));
    localStorage.setItem('focusfamily.v1.mycity',JSON.stringify({items:[],inv:{flower:2},akari:420,coins:60,owned:['beret'],seeded:true,nk:1}));
    localStorage.setItem('focusfamily.v1.sessions',JSON.stringify([0,1,3].map((k,i)=>({id:'s'+k,start:now-k*d-3600e3,end:now-k*d-1800e3,min:[35,50,25][i],subj:'',subjName:'英語',cat:'lang',memo:'',mode:25,pauses:0,pausedMin:0,leaves:0,seat:3,map:'grand'})).concat(room!=='grand'?[{id:'old',start:now-60*d,end:now-60*d+60e3,min:2000,subj:'',subjName:'',cat:'other',memo:'',mode:0,pauses:0,pausedMin:0,leaves:0,seat:-1,map:'grand'}]:[])))},ROOM);
  await light(ctx);const page=await ctx.newPage();page.setDefaultTimeout(90e3);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const $=sel=>page.locator(sel).first(),clickJS=async sel=>{if(!await page.evaluate(s=>{const e=document.querySelector(s);e?.click();return!!e},sel))gone.push(sel)},gone=[];
  const closeAll=()=>page.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());for(const id of['drawer','reward','bcard','places','friends','spkP'])document.getElementById(id)&&(document.getElementById(id).hidden=true)});
  const shot=async name=>{await W(500);const see=(flat&&FLAT[name])??SEE[name];
    /* a slow machine may need a moment longer, a panel that does not open never comes */
    const shut=see&&!await page.waitForFunction(seen,see,{timeout:20e3}).then(()=>1,()=>0),miss=gone.splice(0);
    const file=`${dev}-${String(report.filter(r=>r.dev===dev).length+1).padStart(2,'0')}-${name}.png`;await page.screenshot({path:path.join(OUT,file)});
    const s=await page.evaluate(SCAN);const e=[s.error,miss.length?`nothing to press: ${miss.join(', ')}`:'',shut?`this screen did not open (${see})`:''].filter(Boolean).join(' / ');if(e)s.error=e;
    s.latin=s.latin.filter(x=>english(x.replace(/^(placeholder|aria-label|title|alt): /,''),RULE)).map(x=>x.slice(0,50));report.push({dev,name,file,...s})};
  await page.goto(URL0+'#room');await stands(page,'town');await closeAll();
  const steps=[
    ['町',()=>flat||still(page)],
    ['すべての場所',async()=>{await clickJS('#placeChip')}],
    ['建物カード',async()=>{await clickJS('#places button[data-k="m:grand"]')}],
    ['友だち',async()=>{await closeAll();await clickJS('#b-friends')}],
    ['その他',async()=>{await closeAll();await clickJS('#b-info')}],
    ['使い方',async()=>{await closeAll();await clickJS('#drawer [data-go=help]')}],
    ['クエスト',async()=>{await closeAll();await clickJS('#drawer [data-go=quest]')}],
    ['ストア',async()=>{await closeAll();await clickJS('#drawer [data-go=store]')}],
    ['クローゼット',async()=>{await clickJS('#storeTabs [data-st="closet"]')}],
    ['カレンダー',async()=>{await closeAll();await clickJS('#drawer [data-go=cal]')}],
    ['部屋に入る',async()=>{await closeAll();await page.evaluate(()=>location.hash='#room');await W(400);await clickJS('#placeChip');await clickJS(`#places button[data-k="m:${ROOM}"]`);await W(300);await clickJS('#bcard .go');await W(700)}],
    ['部屋',async()=>{await stands(page,'room:'+ROOM);await closeAll();await clickJS('#m-go');await W(1800);await clickJS('#b-setBack');await W(600)}],
    ['スピーカー',async()=>{await clickJS('#drawer [data-go=music]')}],
    ['タイマー準備',async()=>{await clickJS('#b-sess')}],
    ['集中中',async()=>{await clickJS('#b-start');await W(1200)}],
    ['集中中・ボタンなし',async()=>{await W(5000)}],
    ['暗い画面',async()=>{await page.evaluate(()=>window.__ff.dim());await W(1200)}],
    ['ごほうび',async()=>{await clickJS('#sleep');await page.evaluate(async()=>{const r=Date.now.bind(Date),e=document.getElementById('b-end'),press=()=>{if(!e.hidden)e.click()};Date.now=()=>r()+27*60e3;press();await new Promise(x=>setTimeout(x,500));press();Date.now=r});await W(800)}],
    ['見取り図',async()=>{await closeAll();await clickJS('#b-view');await W(800)}],
    ['プロフィール',async()=>{await clickJS('#b-view');await W(600);await clickJS('#placeChip');await W(600);/* the list of who is here is drawn when the sheet is open */await page.evaluate(()=>{[...document.querySelectorAll('#people button')].find(b=>!b.textContent.includes('あなた'))?.click();document.getElementById('places').hidden=true})}],
    ['マイホーム',async()=>{await closeAll();await clickJS('#drawer [data-go=home]');await stands(page,'home');await closeAll()}],
    ['机に座る',async()=>{await page.evaluate(()=>[...document.querySelectorAll('#tags .tag')].find(b=>b.textContent.includes('机に座る'))?.click());await W(800)}],
    ['キャラ作成',async()=>{await page.evaluate(()=>document.getElementById('b-cc').click())}],
    ['記録',async()=>{await closeAll();await page.evaluate(()=>location.hash='#log')}],
    ['受験',async()=>{await page.evaluate(()=>location.hash='#exam')}],
    ['物語',async()=>{await page.evaluate(()=>location.hash='#story')}],
    ['設定',async()=>{await page.evaluate(()=>location.hash='#prefs')}],...['me','study','sound','screen','data'].map(k=>['設定 '+k,async()=>{await page.evaluate(k=>location.hash='#prefs/'+k,k)}]),['これまで',async()=>{await page.evaluate(()=>location.hash='#log');await page.waitForTimeout(400);await page.evaluate(()=>document.querySelector('#lgTabs [data-k=all]')?.click())}]];
  for(const [name,fn] of steps){try{await fn();await shot(name)}catch(e){report.push({dev,name,file:'',latin:[],noName:[],small:[],error:e.message})}}
  if(errors.length)report.push({dev,name:'JavaScript errors',file:'',latin:[],noName:[],small:[],error:errors.join(' / ')});
  await ctx.close()}
await browser.close();srv.close();

/* --- contact sheet --- */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const total=report.reduce((a,r)=>a+r.latin.length+r.noName.length+(r.error?1:0),0)+staticIssues.length;
fs.writeFileSync(path.join(OUT,'index.html'),`<!doctype html><meta charset="utf-8"><title>Focusfamily 画面チェック</title>
<style>body{font-family:system-ui,sans-serif;background:#1a1328;color:#f3ecff;margin:20px}h1{font-size:20px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
figure{margin:0;background:#2a2040;border-radius:12px;padding:8px}img{width:100%;border-radius:8px;display:block}figcaption{font-size:13px;margin-top:6px}.bad{color:#ff9a8a}.ok{color:#9fe0a8}.warn{color:#ffd58e}</style>
<h1>Focusfamily 画面チェック（${new Date().toLocaleString('ja-JP')}）</h1><p class="${total?'bad':'ok'}">要修正 ${total}件（英語・名前のないボタン・エラー）</p>
${staticIssues.length?`<p class="bad">${staticIssues.map(esc).join('<br>')}</p>`:''}
<div class="g">${report.map(r=>`<figure>${r.file?`<a href="${r.file}"><img src="${r.file}" loading="lazy"></a>`:''}<figcaption><b>${r.dev==='pc'?'PC':'スマホ'}・${esc(r.name)}</b>
${r.error?`<div class="bad">エラー: ${esc(r.error)}</div>`:''}${r.latin.length?`<div class="bad">英語: ${esc(r.latin.join(' / '))}</div>`:''}${r.noName.length?`<div class="bad">名前のないボタン: ${esc(r.noName.join(', '))}</div>`:''}${r.small.length?`<div class="warn">小さいボタン: ${esc(r.small.join(', '))}</div>`:''}${!r.error&&!r.latin.length&&!r.noName.length?'<div class="ok">OK</div>':''}</figcaption></figure>`).join('')}</div>`);
fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify({staticIssues,report},null,1));
console.log(`screens: ${report.length}, must-fix: ${total}, small buttons: ${report.reduce((a,r)=>a+r.small.length,0)}`);
for(const i of staticIssues)console.log('  static:',i);
for(const r of report){const p=[...r.latin.map(x=>'EN '+x),...r.noName.map(x=>'NONAME '+x),...(r.error?['ERR '+r.error]:[])];if(p.length)console.log(`  ${r.dev} ${r.name}: ${p.join(' | ')}`)}
console.log('open: tools/shots/index.html');
process.exit(total?1:0);
