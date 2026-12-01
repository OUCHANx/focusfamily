/* First-visit flow on a clean browser (PC 1280x800): screenshots of every step into tools/shots/first/. node firstvisit.mjs */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=path.join(ROOT,'tools','shots','first');fs.mkdirSync(OUT,{recursive:true});
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const p=await b.newPage({viewport:{width:+(process.env.W||1280),height:+(process.env.H||800)},locale:'ja-JP'});
const errs=[];p.on('pageerror',e=>errs.push(e.message));const W=ms=>new Promise(r=>setTimeout(r,ms));let n=0;const shot=async name=>{await p.screenshot({path:path.join(OUT,`${String(++n).padStart(2,'0')}-${name}.png`)});console.log(n,name)};
await p.goto(`http://127.0.0.1:${srv.address().port}/`);await W(7000);await shot('open');
const dlg=await p.evaluate(()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.id));console.log('dialogs',dlg);
if(dlg.includes('cc')){await p.fill('#ccName','はじめて');await p.click('#ccHair [data-k="1"]');await W(600);await shot('creator');await p.click('#ccOk');await W(2500)}
await shot('after-creator');
for(let k=0;k<4;k++){const d=await p.evaluate(()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.id+':'+(d.querySelector('h2')?.textContent||'')));if(!d.length)break;console.log('open',d);await shot('dialog-'+k);
  const btn=await p.evaluate(()=>{const d=document.querySelector('dialog[open]');const m=d.querySelector('.btn.main')||d.querySelector('button:not(.close)');m?.click();return m?.textContent});console.log('clicked',btn);await W(1500)}
await shot('town');
/* follow the coach: open the library card, go in, sit, open the timer, start */
const coach=()=>p.evaluate(()=>{const c=document.getElementById('coach');return c&&!c.hidden?c.textContent:'(none)'});console.log('coach:',await coach());
await p.evaluate(()=>{document.querySelector('.tag[data-k="m:grand"]')?.click()||(document.getElementById('b-places').click(),document.querySelector('#places button[data-k="m:grand"]').click())});await W(800);await shot('card');
await p.evaluate(()=>document.querySelector('#bcard .go').click());await W(9000);await shot('room');console.log('coach:',await coach());
await p.evaluate(()=>document.getElementById('b-quick').click());await W(3000);await shot('seated');console.log('coach:',await coach());
await p.evaluate(()=>document.getElementById('b-sess')?.click());await W(800);await shot('setup');console.log('coach:',await coach());
await p.evaluate(()=>document.getElementById('b-start').click());await W(1500);await shot('focus');console.log('coach:',await coach(),'onboarded:',await p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).onboarded));
console.log('cards',await p.evaluate(()=>[...document.querySelectorAll('#onb:not([hidden]),#ask:not([hidden]),.hint:not([hidden])')].map(e=>e.id+':'+e.textContent.trim().slice(0,80))));
console.log(errs.join(' | ')||'no errors');await b.close();srv.close();
