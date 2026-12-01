/* Seat camera check on a phone screen: node tools/seatcam.mjs <outdir> 5,40,86 → one screenshot per seat with the face ("正面") camera */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';
const ROOT='/Users/ouchan/focusapp',OUT=process.argv[2],SEATS=(process.argv[3]||'').split(',').filter(Boolean).map(Number);
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch({channel:'chrome'});
const W=ms=>new Promise(r=>setTimeout(r,ms));
if(!SEATS.length){const ctx=await b.newContext({viewport:{width:390,height:844}});const p=await ctx.newPage();await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`);await W(3000);
  console.log(await p.evaluate(()=>{try{return JSON.stringify(SEATS.map((s,i)=>s.zone==='booth'||s.z==='booth'?i:-1).filter(i=>i>=0))}catch(e){return 'noSEATS '+e.message}}));await b.close();srv.close();process.exit(0)}
for(const seat of SEATS){const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1});
  await ctx.addInitScript(s=>{localStorage.setItem('focusfamily.v1.cam',JSON.stringify('front'));localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,hintN:9,coach:9,avatar:{hair:0,hc:1,skin:0},city:false,map:'grand',seat:s,view:'eye'}))},seat);
  const p=await ctx.newPage();await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await W(7000);
  await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  await p.evaluate(()=>document.getElementById('b-eye')?.click());await W(2500);
  await p.screenshot({path:`${OUT}/seat-${seat}.png`});await ctx.close()}
await b.close();srv.close();
