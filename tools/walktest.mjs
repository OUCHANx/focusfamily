/* Enter a room from the town, check you are standing, then tap a chair and check you walk there and sit. */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),ROOM=process.argv[2]||'grand',OUT=path.join(ROOT,'tools','shots');
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(()=>{localStorage.setItem('focusfamily.v1.sessions',JSON.stringify([{id:'o',start:Date.now()-9e8,end:Date.now()-9e8+6e4,min:2000,subj:'',subjName:'',cat:'other',memo:'',mode:0,pauses:0}]));if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:1,hc:3,skin:0},city:true,map:'grand',seat:7,hintN:9}))});
const p=await ctx.newPage();const W=ms=>new Promise(r=>setTimeout(r,ms));await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?ff-test#room`);await W(6500);
const seat=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).seat);
await p.evaluate(async r=>{const W=ms=>new Promise(x=>setTimeout(x,ms)),$=x=>document.getElementById(x);document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('placeChip').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},ROOM);
await W(9000);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
console.log('after entering: seat',await seat(),'start bar visible',await p.evaluate(()=>!document.getElementById('sessBar').hidden));
await p.screenshot({path:path.join(OUT,'walk-1.png')});
/* the free chair nearest to the middle of the screen that is not under a name tag or a button */
const pt=process.argv[3]?{x:+process.argv[3],y:+process.argv[4]}:await p.evaluate(()=>{const M=window.__ff.Map3D,{occ}=M.seatInfo(),q=(x,y)=>document.elementFromPoint(x,y)?.tagName==='CANVAS';
  return M.shown().seats.filter((s,i)=>!occ[i]&&s.x>0&&s.y>0&&s.x<innerWidth&&s.y<innerHeight&&[[0,0],[0,-24],[0,24],[-24,0],[24,0]].every(([a,b])=>q(s.x+a,s.y+b))).sort((a,b)=>Math.hypot(a.x-640,a.y-430)-Math.hypot(b.x-640,b.y-430))[0]});
console.log('free chair at',pt&&Math.round(pt.x)+','+Math.round(pt.y));
if(pt){await p.mouse.click(pt.x,pt.y);await W(600);await p.screenshot({path:path.join(OUT,'walk-2.png')});await W(7000);
  console.log('after tapping a chair: seat',await seat(),'start bar visible',await p.evaluate(()=>!document.getElementById('sessBar').hidden));await p.screenshot({path:path.join(OUT,'walk-3.png')})}
if(await seat()<0)process.exitCode=1;
await b.close();srv.close();
