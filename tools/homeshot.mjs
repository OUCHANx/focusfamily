/* My Home with a set of furniture placed: node homeshot.mjs out.png */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=process.argv[2]||path.join(ROOT,'tools','shots','home-items.png');
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!fs.existsSync(f)){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(()=>{if(localStorage.getItem('focusfamily.v1.prefs'))return;localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,avatar:{hair:0,hc:0,skin:0},city:false,mine:true,map:'grand',seat:-1,hintN:9}));
  const it=[["sofa",7,3],["rug",7,5],["lowtable",7,7],["armchair",10,4],["floorlamp",10,2],["cactus",11,7],["shelf",13,3],["frame",12,7],["bed",14,6],["ctable",4,10],["crate",6,10],["bench",8,10],["lamp",11,10],["bush",13,10],["hydrant",15,10],["watertower",16,3]];
  localStorage.setItem('focusfamily.v1.mycity',JSON.stringify({items:it.map(([t,x,z],k)=>({k:k+1,t,x,z,r:0})),inv:{},akari:300,seeded:true,starter:true,kkGift:true,nk:40}))});
const p=await ctx.newPage();await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await new Promise(r=>setTimeout(r,7000));
await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('drawer').hidden=true;document.getElementById('m-out').click()});await new Promise(r=>setTimeout(r,6000));await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('drawer').hidden=true});
await p.mouse.move(640,400);for(let i=0;i<1;i++){await p.mouse.wheel(0,120);await new Promise(r=>setTimeout(r,80))}await new Promise(r=>setTimeout(r,1000));
await p.screenshot({path:OUT});await b.close();srv.close();console.log(OUT);
