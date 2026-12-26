/* To-do, own exam timetable and story pages: node studytest.mjs <outdir> */
import fs from 'fs';import path from 'path';import {ROOT,site,launch,ready} from './lib/app.mjs';
const OUT=process.argv[2]||path.join(ROOT,'tools','shots','study');fs.mkdirSync(OUT,{recursive:true});setTimeout(()=>{console.log('TIMEOUT');process.exit(1)},150e3);
const srv=site();
const b=await launch(),W=ms=>new Promise(r=>setTimeout(r,ms)),errs=[];let fail=0;const ok=(n,c,x='')=>{if(!c)fail++;console.log(c?'ok  ':'FAIL',n,x)};
const ctx=await b.newContext({viewport:{width:1280,height:860}});await ctx.addInitScript(()=>{const of=+sessionStorage.getItem('off')||0;if(of){const d=Date.now;Date.now=()=>d()+of}if(!localStorage.getItem('focusfamily.v1.prefs')){localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,avatar:{hair:0,hc:1,skin:0},city:false,map:'grand',seat:30,todo:{day:'2020-01-01',items:[{t:'昨日の残り',done:false},{t:'昨日終わった',done:true}]}}));
 localStorage.setItem('focusfamily.v1.sessions',JSON.stringify([{id:'a',start:Date.now()-9e8,end:Date.now()-8e8,min:9700,subjName:'数学',cat:'sci'}]))}});
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));const url=`http://127.0.0.1:${srv.port}/index.html`;await p.goto(url+'#log');await ready(p);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
const txt=()=>p.evaluate(()=>[...document.querySelectorAll('#v-log .todoBox .td li span')].map(x=>x.textContent));
ok('carry over unfinished only',JSON.stringify(await txt())==='["昨日の残り"]',JSON.stringify(await txt()));
await p.fill('#v-log .td-in input','英単語 50個');await p.press('#v-log .td-in input','Enter');await W(300);await p.check('#v-log [data-td="0"]');await W(300);
ok('add and check',await p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).todo.items.map(x=>x.t+x.done).join()) ==='昨日の残りtrue,英単語 50個false');await p.screenshot({path:path.join(OUT,'todo.png')});
await p.evaluate(()=>location.hash='#exam');await W(600);await p.click('[data-t=teiki]');await W(300);await p.selectOption('[data-os="0"]','英語');await p.click('#ownAdd');await W(300);await p.screenshot({path:path.join(OUT,'own.png'),fullPage:true});
ok('common-test rows hidden',await p.evaluate(()=>getComputedStyle(document.getElementById('hbDay')).display==='none'));ok('4 subjects, 3 breaks',await p.evaluate(()=>document.querySelectorAll('#hbTable tr').length)===7);await p.click('#b-honban');await W(5000);
const ph=await p.evaluate(()=>[document.getElementById('phase').textContent,document.getElementById('sub').textContent]);ok('own exam runs',/定期テスト本番モード 1\/7/.test(ph[0])&&/英語/.test(ph[1]),JSON.stringify(ph));await p.screenshot({path:path.join(OUT,'own-run.png')});
await p.evaluate(()=>{const d=Date.now;Date.now=()=>d()+51*60e3});await W(3500);
const r=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('focusfamily.v1.sessions'));const x=s[s.length-1];return[x.subjName,x.min,x.memo,x.mode]});ok('block recorded',JSON.stringify(r)==='["英語",50,"定期テスト","exam"]',JSON.stringify(r));
await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#story'});await W(800);
ok('story page: the character and the road',await p.evaluate(()=>!!document.querySelector('#sprite svg')&&document.querySelectorAll('#road li').length>5));
await p.evaluate(()=>document.getElementById('roadMore').click());await W(1500);const ch=await p.evaluate(()=>[...document.querySelectorAll('#road button[data-ch]')].map(x=>x.dataset.ch));ok('10 chapters and the episodes up to 160 hours are open',ch.filter(x=>+x).length===10&&ch.length===33,ch.join());
const art=[];for(const c of ch){await p.evaluate(c=>document.querySelector(`#road button[data-ch="${c}"]`).click(),c);await W(80);for(let n=0;n<9;n++){art.push(await p.evaluate(()=>({a:document.getElementById('bookArt').innerHTML,t:document.getElementById('bookTxt').textContent,n:document.getElementById('bookNo').textContent})));if(c==='7'&&n===0)await p.screenshot({path:path.join(OUT,'book.png')});await p.evaluate(()=>document.getElementById('bookNext').click());await W(40);if(!await p.evaluate(()=>document.getElementById('book').open))break}}
ok('every page has its own picture and text',art.length===83&&new Set(art.map(x=>x.t)).size===83&&art.every(x=>x.a.length>400&&!/undefined|NaN/.test(x.a)&&x.t.length>15),art.length+' '+art.filter(x=>/undefined|NaN/.test(x.a)).map(x=>x.n).join());
fs.writeFileSync(path.join(OUT,'art.html'),'<body style="margin:0;display:grid;grid-template-columns:repeat(5,260px);gap:4px">'+art.map(x=>`<div style="width:260px">${x.a}</div>`).join(''));
const q=await ctx.newPage();await q.setViewportSize({width:1320,height:1440});await q.goto('file://'+path.join(OUT,'art.html'));await q.screenshot({path:path.join(OUT,'art.png'),fullPage:true});
ok('no errors',!errs.length,errs.join('|'));process.exit(fail?1:0);
