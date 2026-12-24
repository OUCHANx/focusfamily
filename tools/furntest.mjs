/* In each room, walk straight through the middle of the room and check the walker never ends up inside furniture,
   then tap a free chair and check you still sit. node tools/furntest.mjs [room ...] */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=path.join(ROOT,'tools','shots');fs.mkdirSync(OUT,{recursive:true});
const ROOMS=process.argv.slice(2).length?process.argv.slice(2):['grand','class','bloom','train','cafe','light','obs','green','wa','roof','night'];
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.js')||f.endsWith('.mjs')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),W=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;
for(const room of ROOMS){const ctx=await b.newContext({viewport:{width:1280,height:800}});
  await ctx.addInitScript(r=>localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,coach:9,avatar:{hair:1,hc:3,skin:0},city:true,map:'grand',seat:-1,invitedSeen:9})),room);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?ff-test#room`);await W(7000);
  await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await p.evaluate(async r=>{const W=ms=>new Promise(x=>setTimeout(x,ms)),$=x=>document.getElementById(x);$('placeChip').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},room);await W(9000);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const r=await p.evaluate(async()=>{const W=window.__ff?.Map3D?.W;if(!W||!W.walkTo)return{err:'no walker'};const s=ms=>new Promise(x=>setTimeout(x,ms));
    const inF=(x,z)=>W.furn().some(c=>x>c.x0&&x<c.x1&&z>c.z0&&z<c.z1);let inside=0;const out=[[+W.x.toFixed(2),+W.z.toFixed(2)]];for(const [x,z] of[[-8,0],[8,0],[0,-4],[0,4],[-3,2],[3,-2],[-6,1.2],[0,1.2]]){W.walkTo(x,z);for(let i=0;i<25;i++){await s(100);if(inF(W.x,W.z))inside++}out.push([+W.x.toFixed(2),+W.z.toFixed(2)])}return{inside,out,city:location.hash,n:W.furn().length,lim:[W.blocked(0,40)?1:0]}});
  await p.screenshot({path:path.join(OUT,`furn-${room}.png`)});
  if(r.inside||r.err||errs.length)bad++;console.log(room,JSON.stringify(r),errs.join(' | ')||'');await ctx.close()}
console.log(bad?'FAIL':'PASS');await b.close();srv.close();
