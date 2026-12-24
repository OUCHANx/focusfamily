/* The town from the default wide view (like the user's screenshot): node townwide.mjs out.png */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=process.argv[2]||path.join(ROOT,'tools','shots','town-wide.png');
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const ctx=await b.newContext({viewport:{width:1500,height:900}});
await ctx.addInitScript(()=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:0,hc:0,skin:0},city:true,map:'grand',seat:-1,hintN:9}))});
const p=await ctx.newPage();await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await new Promise(r=>setTimeout(r,7000));
await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
/* tilt down to a low angle like the user's view */
await p.mouse.move(750,450);await p.mouse.down();await p.mouse.move(750,330,{steps:8});await p.mouse.up();await new Promise(r=>setTimeout(r,1200));
await p.screenshot({path:OUT});await b.close();srv.close();console.log(OUT);
