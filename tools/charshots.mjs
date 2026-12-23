/* In-app character shots: node charshots.mjs [room] [outdir] → enter (standing), seated, focusing (front cam), wide room */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),ROOM=process.argv[2]||'grand',OUT=process.argv[3]||path.join(ROOT,'tools','shots','chars');fs.mkdirSync(OUT,{recursive:true});
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const AVM=await import('../js/avatar.js');const PRESET=process.env.PRESET?AVM.applyPreset(null,process.env.PRESET):null;if(PRESET)PRESET.preset=process.env.PRESET;
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});
for(const [vw,vh,tag] of [[1280,800,'pc'],[390,844,'phone']]){
const ctx=await b.newContext({viewport:{width:vw,height:vh},hasTouch:tag==='phone',isMobile:tag==='phone'});
await ctx.addInitScript(a=>{if(localStorage.getItem('focusfamily.v1.prefs'))return;localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,hintN:9,avatar:a.av||{hair:1,hc:3,skin:0,eyes:0},color:a.av?.top?.color||a.av?.fullBody?.color||'#c8553d',city:false,map:a.r,seat:-1}))},{r:ROOM,av:PRESET});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));const W=ms=>new Promise(r=>setTimeout(r,ms));
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await W(6500);
const hideUI=()=>p.evaluate(()=>{for(const id of['hudL','sessBar','toast','hint'])document.getElementById(id)&&(document.getElementById(id).style.visibility='hidden')});
await p.evaluate(async(r)=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),$=x=>document.getElementById(x);document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('drawer').hidden=true;$('placeChip').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},ROOM);
await W(9500);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await p.screenshot({path:path.join(OUT,`${tag}-1-enter.png`)});
await p.evaluate(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),$=x=>document.getElementById(x);$('b-quick').click();await W(1500);document.querySelectorAll('dialog[open]').forEach(d=>d.close());const c=$('b-cam');let n=0;while(!c.textContent.includes('正面')&&n++<6){c.click();await W(250)}});
await hideUI();await W(1500);await p.screenshot({path:path.join(OUT,`${tag}-2-seated.png`)});
await p.evaluate(async()=>{const $=x=>document.getElementById(x);$('hudL').style.visibility='';$('b-start').click()});await W(2500);await hideUI();await W(800);await p.screenshot({path:path.join(OUT,`${tag}-3-focus.png`)});
await p.evaluate(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),$=x=>document.getElementById(x);const c=$('b-cam');let n=0;while(!c.textContent.includes('全体')&&!c.textContent.includes('ひろく')&&n++<6){c.click();await W(250)}});await W(1200);await p.screenshot({path:path.join(OUT,`${tag}-4-wide.png`)});
console.log(tag,errs.join(' | ')||'no errors');await ctx.close()}
await b.close();srv.close();
