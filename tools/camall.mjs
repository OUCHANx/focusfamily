/* Every seat of every room × 4 cameras: is the lens blocked? node camall.mjs [rooms] (PHONE=1 for a phone screen) */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch({channel:'chrome'}),ROOMS=(process.argv[2]||'grand,class,bloom,train,cafe,light,obs,green,wa,roof,night').split(',');let bad=0,all=0;
for(const m of ROOMS){const ctx=await b.newContext({viewport:process.env.PHONE?{width:390,height:844}:{width:1280,height:800}});await ctx.addInitScript(m=>{window.__ffTest=1;localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,avatar:{hair:0,hc:1,skin:0},city:false,map:m,seat:0}))},m);
 const p=await ctx.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await p.waitForFunction(()=>window.__ffCam,null,{timeout:30000});await new Promise(r=>setTimeout(r,2500));
 const r=await p.evaluate(()=>window.__ffCam()),w=r.filter(x=>x[2]>=.35);all+=r.length;bad+=w.length;const top=r.filter(x=>x[3]).length;
 console.log(m,r.length/4,'seats; blocked:',w.length?w.map(x=>`${x[0]}:${x[1]}=${x[2]}`).join(' '):'none','; raised fallback:',top);await ctx.close()}
console.log(`total ${all} views, ${bad} blocked`);process.exit(0);
