/* Link preview picture (assets/og.jpg, 1200x630): our own town, the name and one Japanese line.
   No head-count on it. Run: CHROME=/opt/pw-browsers/chromium node og.mjs */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const OUT=process.argv[2]||path.join(ROOT,'assets','og.jpg');
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json'};
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}
  const f=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}
  s.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});
const ctx=await b.newContext({viewport:{width:1200,height:630},deviceScaleFactor:1,timezoneId:'Asia/Tokyo',locale:'ja-JP'});
/* 1. the town with every piece of the interface hidden */
const p=await ctx.newPage();
await p.addInitScript(()=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:0,hc:0,skin:0},city:true,map:'grand',seat:-1,hintN:9}))});
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await new Promise(r=>setTimeout(r,11000));
await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  const c=[...document.querySelectorAll('canvas')].sort((x,y)=>y.clientWidth*y.clientHeight-x.clientWidth*x.clientHeight)[0];
  const keep=new Set();for(let e=c;e;e=e.parentElement)keep.add(e);
  document.querySelectorAll('body *').forEach(e=>{if(!keep.has(e))e.style.setProperty('visibility','hidden','important')})});
await new Promise(r=>setTimeout(r,1500));
const town='data:image/png;base64,'+(await p.screenshot()).toString('base64');await p.close();
/* 2. the card on top (colours and shapes from DESIGN.md) */
const html=`<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8">
<style>
${[700,900].flatMap(w=>['a','b'].map(k=>`@font-face{font-family:"Zen Maru Gothic";font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT,`assets/fonts/zen-maru-${w}-${k}.woff2`)).toString('base64')}) format("woff2");unicode-range:U+0-FFFF}`)).join('\n')}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;font-family:"Zen Maru Gothic",sans-serif;color:#4a3020;background:#f4e9d4}
.bg{position:absolute;inset:0;background:url(${town}) center/cover}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(29,21,48,0) 45%,rgba(29,21,48,.28) 100%)}
.card{position:absolute;left:50%;bottom:44px;transform:translateX(-50%);width:640px;padding:26px 32px 28px;background:#fffaf0;border:3px solid #8a6040;border-radius:22px;box-shadow:0 7px 0 #c9a87e;text-align:center}
h1{font-size:62px;font-weight:900;line-height:1.1;letter-spacing:.01em}
p{margin-top:10px;font-size:33px;font-weight:700;line-height:1.3}
ul{display:flex;gap:12px;justify-content:center;list-style:none;margin-top:18px;padding:0}
li{font-size:21px;font-weight:700;line-height:1;color:#6b513b;background:#f3e7cf;border-radius:999px;padding:10px 18px}
</style></head><body><div class="bg"></div><div class="shade"></div>
<div class="card"><h1>Focusfamily</h1><p>みんなで集中する、勉強の町</p><ul><li>カメラなし</li><li>マイクなし</li><li>登録なし</li></ul></div>
</body></html>`;
const c=await ctx.newPage();await c.setContent(html,{waitUntil:'networkidle'});await c.evaluate(()=>document.fonts.ready);
await c.screenshot({path:OUT,type:'jpeg',quality:88});await b.close();srv.close();console.log(OUT,fs.statSync(OUT).size);
