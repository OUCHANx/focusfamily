/* Sit even when stuck: in a room, ask to sit at a chair, then keep the walker from moving; after about 4 s it should hop to the chair and sit.
   node tools/stucktest.mjs [room] */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),ROOM=process.argv[2]||'obs';
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':f.endsWith('.json')?'application/json':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(()=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:1,hc:3,skin:0},city:true,map:'grand',seat:-1,hintN:9,invitedSeen:9}))});
const p=await ctx.newPage();const W=ms=>new Promise(r=>setTimeout(r,ms));await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?ff-test#room`);await W(6500);
await p.evaluate(async r=>{const W=ms=>new Promise(x=>setTimeout(x,ms)),$=x=>document.getElementById(x);document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('placeChip').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},ROOM);
await W(9000);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
const seat=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).seat);
/* pick the farthest free chair, start walking, then pin the walker where it is (as if stuck behind something) */
const i=await p.evaluate(()=>{const M=window.__ff.Map3D,W=M.W,{seats,occ}=M.seatInfo();let best=-1,bd=-1;seats.forEach((s,k)=>{const d=Math.hypot(s.x-W.x,s.z-W.z);if(d>bd&&!occ[k]){bd=d;best=k}});return best});
console.log('chair',i);
const t0=Date.now();
await p.evaluate(k=>{const W=window.__ff.Map3D.W;W.sitAt(k);const x=W.x,z=W.z;window.__pin=setInterval(()=>{if(W.tx!=null){W.x=x;W.z=z}},10)},i);
let sat=-1;while(Date.now()-t0<9000){sat=await seat();if(sat>=0)break;await W(250)}
const dt=(Date.now()-t0)/1000;console.log('seat',sat,'after',dt.toFixed(1),'s');
await p.screenshot({path:path.join(ROOT,'tools','shots','stuck.png')});
console.log(sat>=0&&dt>3.5?'PASS':'FAIL');await b.close();srv.close();
