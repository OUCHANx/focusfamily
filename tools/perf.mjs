/* Draw calls and frame time in a full room (library, ~24 people) on a PC viewport: node perf.mjs [room] */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),ROOM=process.argv[2]||'grand';
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(r=>{localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,hintN:9,avatar:{hair:1,hc:3,skin:0},city:false,map:r,seat:-1}));
  window.__calls=0;window.__tris=0;for(const C of[WebGL2RenderingContext.prototype]){for(const fn of['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const o=C[fn];C[fn]=function(...a){window.__calls++;return o.apply(this,a)}}}},ROOM);
const p=await ctx.newPage();const W=ms=>new Promise(r=>setTimeout(r,ms));await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await W(6500);
await p.evaluate(async(r)=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),$=x=>document.getElementById(x);document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('b-places').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},ROOM);await W(10000);
const res=await p.evaluate(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));let frames=0,c0=window.__calls,t0=performance.now();const times=[];let last=t0;
  // force continuous rendering by nudging the camera control each frame
  const cv=document.querySelector('#stage canvas');await new Promise(res=>{const f=n=>{times.push(n-last);last=n;frames++;cv.dispatchEvent(new WheelEvent('wheel',{deltaY:frames%2?1:-1,bubbles:true}));if(n-t0<4000)requestAnimationFrame(f);else res()};requestAnimationFrame(f)});
  const calls=(window.__calls-c0)/frames;times.sort((a,b)=>a-b);return{frames,callsPerFrame:+calls.toFixed(1),medianFrameMs:+times[times.length>>1].toFixed(2),p95FrameMs:+times[Math.floor(times.length*.95)].toFixed(2)}});
console.log(JSON.stringify(res));await b.close();srv.close();
