/* Enter a room from the town, check you are standing, then tap a chair and check you walk there and sit. */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),ROOM=process.argv[2]||'grand',OUT=path.join(ROOT,'tools','shots');
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(()=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,avatar:{hair:1,hc:3,skin:0},city:true,map:'grand',seat:7,hintN:9}))});
const p=await ctx.newPage();const W=ms=>new Promise(r=>setTimeout(r,ms));await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await W(6500);
const seat=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).seat);
await p.evaluate(async r=>{const W=ms=>new Promise(x=>setTimeout(x,ms)),$=x=>document.getElementById(x);document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('placeChip').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},ROOM);
await W(9000);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
console.log('after entering: seat',await seat(),'start bar visible',await p.evaluate(()=>!document.getElementById('sessBar').hidden));
await p.screenshot({path:path.join(OUT,'walk-1.png')});
const shot=(await p.screenshot()).toString('base64');
const cands=await p.evaluate(async b64=>{const im=new Image();im.src='data:image/png;base64,'+b64;await im.decode();const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
  const d=g.getImageData(0,0,c.width,c.height).data,out=[];for(let y=Math.floor(c.height*.4);y<c.height*.72;y+=6)for(let x=Math.floor(c.width*.45);x<c.width*.66;x+=6){const i=(y*c.width+x)*4,r=d[i],gg=d[i+1],bb=d[i+2];if(gg>120&&gg>r*1.4&&gg>bb*1.2)out.push({x,y})}return out},shot);
/* skip spots covered by a name tag or panel (tapping a tag opens a profile instead of walking) */
const ok=await p.evaluate(cs=>cs.filter(c=>{const e=document.elementFromPoint(c.x,c.y);return e&&e.tagName==='CANVAS'&&![...document.querySelectorAll('.tag')].some(t=>{const r=t.getBoundingClientRect();return c.x>r.left-12&&c.x<r.right+12&&c.y>r.top-12&&c.y<r.bottom+40})}),cands);
/* prefer the lowest green spot of the largest cluster (chair seats nearest the camera, away from people sitting behind) */
const pool=(ok.length?ok:cands).slice().sort((a,b)=>b.y-a.y);
const pt=process.argv[3]?{x:+process.argv[3],y:+process.argv[4]}:pool[Math.min(2,pool.length-1)];
console.log('free chair at',pt);
if(pt){await p.mouse.click(pt.x,pt.y);await W(600);await p.screenshot({path:path.join(OUT,'walk-2.png')});await W(7000);
  console.log('after tapping a chair: seat',await seat(),'start bar visible',await p.evaluate(()=>!document.getElementById('sessBar').hidden));await p.screenshot({path:path.join(OUT,'walk-3.png')})}
await b.close();srv.close();
