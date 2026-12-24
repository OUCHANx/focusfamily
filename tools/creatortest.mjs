/* Character creator: every tab on PC and phone, with face/body/colour options picked. Screenshots into tools/shots/creator/. node tools/creatortest.mjs */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=path.join(ROOT,'tools','shots','creator');fs.mkdirSync(OUT,{recursive:true});
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const W=ms=>new Promise(r=>setTimeout(r,ms));const errs=[];
for(const [tag,vp] of [['pc',{width:1280,height:800}],['phone',{width:390,height:844}]]){
  const p=await b.newPage({viewport:vp,locale:'ja-JP'});p.on('pageerror',e=>errs.push(tag+': '+e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);await W(6000);
  const steps=[['name',async()=>{await p.fill('#ccName','テスト')}],
    ['face',async()=>{await p.click('#ccEyeC [data-k="3"]');await p.click('#ccBrow [data-k="1"]');await p.click('#ccMouth [data-k="1"]');await p.click('#ccCheek [data-k="3"]')}],
    ['skin',async()=>{await p.click('#ccSkin [data-k="7"]')}],
    ['hair',async()=>{await p.click('#ccHair [data-k="10"]');await p.click('#ccHc [data-k="9"]')}],
    ['body',async()=>{await p.click('#ccHt [data-k="2"]');await p.click('#ccBd [data-k="2"]')}],
    ['wear',async()=>{}]];
  for(const [tab,act] of steps){await p.click(`#ccTabs [data-tab="${tab}"]`);await act();await W(900);await p.screenshot({path:path.join(OUT,`${tag}-${tab}.png`)})}
  await p.click('#ccOk');await W(1500);
  if(!await p.evaluate(()=>document.getElementById('startD').open))errs.push(tag+': no choice after the character');
  console.log(tag,'saved',await p.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).avatar)));
  await p.close()}
console.log(errs.join(' | ')||'no errors');await b.close();srv.close();
