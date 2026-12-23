/* Typography / shape consistency survey across the main screens: font families, sizes, weights, radii, button heights. node typo.mjs [width] */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),Wd=+(process.argv[2]||1280);
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch({channel:'chrome'});const p=await b.newPage({viewport:{width:Wd,height:800}});const W=ms=>new Promise(r=>setTimeout(r,ms));
await p.addInitScript(()=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,closetOpen:true,avatar:{hair:0,hc:1,skin:0},city:true,map:'grand',seat:-1}))});
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await W(6500);
const SURVEY=()=>{const out={fam:{},size:{},weight:{},radius:{},btnH:{},where:{}};const vis=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;let x=e;while(x){const c=getComputedStyle(x);if(c.display==='none'||c.visibility==='hidden')return false;x=x.parentElement}return r.bottom>0&&r.top<innerHeight};
  const add=(o,k,ex)=>{o[k]=(o[k]||0)+1;if(ex&&(!out.where[k]||out.where[k].length<3))(out.where[k]=out.where[k]||[]).push(ex)};
  const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;const seen=new Set();
  while(n=w.nextNode()){const e=n.parentElement;if(!e||!n.nodeValue.trim()||seen.has(e)||['SCRIPT','STYLE','OPTION'].includes(e.tagName)||!vis(e))continue;seen.add(e);const c=getComputedStyle(e);
    add(out.fam,c.fontFamily.split(',')[0].replace(/"/g,''));add(out.size,c.fontSize,'s'+c.fontSize+':'+n.nodeValue.trim().slice(0,12));add(out.weight,c.fontWeight)}
  for(const e of document.querySelectorAll('button,.card,.chip,.tag,dialog,.bcard,.menu,input,select')){if(!vis(e))continue;const c=getComputedStyle(e);add(out.radius,c.borderTopLeftRadius);if(e.tagName==='BUTTON')add(out.btnH,Math.round(e.getBoundingClientRect().height)+'px')}
  delete out.where;return out};
const tot={fam:{},size:{},weight:{},radius:{},btnH:{}};const merge=o=>{for(const k in tot)for(const [a,v] of Object.entries(o[k]))tot[k][a]=(tot[k][a]||0)+v};
const steps=[()=>{},()=>p.evaluate(()=>document.getElementById('placeChip').click()),()=>p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('places').hidden=true;document.querySelector('#drawer [data-go=quest]').click()}),
 ()=>p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.querySelector('#drawer [data-go=store]').click()}),()=>p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#log'}),()=>p.evaluate(()=>location.hash='#prefs'),()=>p.evaluate(()=>location.hash='#exam')];
for(const s of steps){await s();await W(700);merge(await p.evaluate(SURVEY))}
const fmt=o=>Object.entries(o).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+'×'+v).join('  ');
for(const k in tot)console.log(k.padEnd(7),fmt(tot[k]));await b.close();srv.close();
