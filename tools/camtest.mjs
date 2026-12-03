/* Camera behaviour: far ground tap glides in and walks; "auto" holds still while focusing; eye + face view in every room. node camtest.mjs <outdir> */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=process.argv[2]||path.join(ROOT,'tools','shots','cam');fs.mkdirSync(OUT,{recursive:true});
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch({channel:'chrome'}),W=ms=>new Promise(r=>setTimeout(r,ms)),errs=[];setTimeout(()=>{console.log('TIMEOUT');process.exit(1)},(+process.env.LIMIT||170)*1000);
const ROOMS=(process.argv[3]||'class,train').split(',');
const open=async(prefs,w=390,h=844,cam='auto')=>{const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addInitScript(([p,c])=>{if(localStorage.getItem('focusfamily.v1.prefs'))return;localStorage.setItem('focusfamily.v1.prefs',JSON.stringify(p));localStorage.setItem('focusfamily.v1.cam',JSON.stringify(c))},[prefs,cam]);const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await W(6500);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));return p};
const base0={nick:'テスト',onboarded:true,hintN:9,avatar:{hair:0,hc:1,skin:0}};
if(process.env.OVER){for(const m of ROOMS){const p=await open({...base0,city:false,map:m,seat:4},1280,800);await p.screenshot({path:path.join(OUT,`o-${m}.png`)});await p.context().close()}console.log('errors',errs.join('|')||'none');process.exit(0)}
const base={nick:'テスト',onboarded:true,hintN:9,avatar:{hair:0,hc:1,skin:0}};
{const p=await open({...base,city:true},1280,800);const at=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).walk||null);
 await p.mouse.click(640,600);await W(5000);console.log('far tap: walker now at',JSON.stringify(await at()));await p.screenshot({path:path.join(OUT,'far-tap.png')});await p.context().close()}
{const p=await open({...base,city:false,map:'grand',seat:30},1280,800);await p.evaluate(()=>document.getElementById('b-eye')?.click());await W(2500);
 const label=()=>p.evaluate(()=>document.getElementById('phase')?.textContent);
 await p.evaluate(()=>document.querySelector('#sessBar button')?.click());await W(700);await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>x.offsetParent&&x.textContent.trim()==='はじめる')?.click()});await W(2500);
 console.log('phase:',await label());await p.screenshot({path:path.join(OUT,'hold-1.png')});await W(25000);await p.screenshot({path:path.join(OUT,'hold-2.png')});await p.context().close()}
for(const m of ROOMS){const p=await open({...base,city:false,map:m,seat:4},390,844,'eye');await p.evaluate(()=>document.getElementById('b-eye')?.click());await W(1500);await p.screenshot({path:path.join(OUT,`r-${m}-eye.png`)});
 for(let i=0;i<2;i++)await p.evaluate(()=>document.getElementById('b-cam')?.click());await W(1200);await p.screenshot({path:path.join(OUT,`r-${m}-front.png`)});await p.context().close()}
console.log('errors',errs.join(' | ')||'none');process.exit(0);
