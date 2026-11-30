/* Enter a room from the town, check you are standing, then tap a chair and check you walk there and sit. */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),ROOM=process.argv[2]||'grand',OUT=path.join(ROOT,'tools','shots');
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(()=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,avatar:{hair:1,hc:3,skin:0},city:true,map:'grand',seat:7,hintN:9}))});
const p=await ctx.newPage();const W=ms=>new Promise(r=>setTimeout(r,ms));await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await W(6500);
const seat=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).seat);
await p.evaluate(async r=>{const W=ms=>new Promise(x=>setTimeout(x,ms)),$=x=>document.getElementById(x);document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('b-places').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},ROOM);
await W(9000);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
console.log('after entering: seat',await seat(),'start bar visible',await p.evaluate(()=>!document.getElementById('sessBar').hidden));
await p.screenshot({path:path.join(OUT,'walk-1.png')});
const pt={x:+(process.argv[3]||749),y:+(process.argv[4]||494)};
console.log('free chair at',pt);
if(pt){await p.mouse.click(pt.x,pt.y);await W(600);await p.screenshot({path:path.join(OUT,'walk-2.png')});await W(7000);
  console.log('after tapping a chair: seat',await seat(),'start bar visible',await p.evaluate(()=>!document.getElementById('sessBar').hidden));await p.screenshot({path:path.join(OUT,'walk-3.png')})}
await b.close();srv.close();
