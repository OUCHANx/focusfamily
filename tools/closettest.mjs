/* Closet click test: equip a top and bottom, change colour, save a look, reset, load the look. node closettest.mjs */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const p=await b.newPage({viewport:{width:1280,height:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,closetOpen:true,avatar:{hair:0,hc:1,skin:0},city:true,map:'grand',seat:-1}))});
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await new Promise(r=>setTimeout(r,6000));
const r=await p.evaluate(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),$=x=>document.getElementById(x),q=s=>document.querySelector(s),pr=()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs'));
 document.querySelectorAll('dialog[open]').forEach(d=>d.close());q('#drawer [data-go=store]').click();await W(300);q('[data-st="closet"]').click();await W(300);
 q('[data-cat="top"]').click();await W(100);q('[data-item="top:top_hoodie"]').click();await W(100);q('[data-cat="bottom"]').click();await W(100);q('[data-item="bottom:bottom_skirt"]').click();await W(100);
 document.querySelectorAll('[data-color]')[1]?.click();await W(100);q('[data-save]').click();await W(100);const a=pr();
 q('[data-reset]').click();await W(100);const b=pr();q('[data-look="0"]').click();await W(1500);const c=pr();
 return {equipped:a.avatar.top.id+'/'+a.avatar.bottom.id,looks:a.looks.length,reset:b.avatar.top.id+'/'+b.avatar.bottom.id,loaded:c.avatar.top.id+'/'+c.avatar.bottom.id}});
await new Promise(r=>setTimeout(r,2500));await p.screenshot({path:path.join(ROOT,'tools','shots','closet-test.png')});
const ok=r.equipped==='top_hoodie/bottom_skirt'&&r.reset==='top_sweater/bottom_pants'&&r.loaded==='top_hoodie/bottom_skirt'&&!errs.length;
console.log(ok?'PASS':'FAIL',JSON.stringify(r),errs.join(' | '));await b.close();srv.close();process.exit(ok?0:1);
