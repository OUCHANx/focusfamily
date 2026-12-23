/* Close look at the town: node townshot.mjs x z dist out.png */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const [X,Z,D,OUT]=[+process.argv[2]||-30,+process.argv[3]||-6,+process.argv[4]||14,process.argv[5]||path.join(ROOT,'tools','shots','town-close.png')];
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(()=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:0,hc:0,skin:0},city:true,map:'grand',seat:-1,hintN:9,walk:{x:+(new URLSearchParams(location.search).get('x')||0),z:+(new URLSearchParams(location.search).get('z')||0),ry:+(new URLSearchParams(location.search).get('ry')||0)}}))});
const p=await ctx.newPage();await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?x=${X}&z=${Z}&ry=${process.env.RY||0}#room`);await new Promise(r=>setTimeout(r,6500));
await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
/* walk the camera in with the wheel toward the point */
await p.mouse.move(640,400);for(let i=0;i<D;i++){await p.mouse.wheel(0,-120);await new Promise(r=>setTimeout(r,60))}
await new Promise(r=>setTimeout(r,1200));await p.screenshot({path:OUT});await b.close();srv.close();console.log(OUT);
