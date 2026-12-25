/* Town: rest the mouse on a building name and screenshot the banner. node tools/hovertest.mjs out.png */
import fs from 'fs';import path from 'path';import {ROOT,site,launch} from './lib/app.mjs';
const OUT=path.join(ROOT,'tools','shots','creator');fs.mkdirSync(OUT,{recursive:true});
const srv=site();
const b=await launch();const p=await b.newPage({viewport:{width:1280,height:800},locale:'ja-JP'});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(`http://127.0.0.1:${srv.port}/#room`);await new Promise(r=>setTimeout(r,8000));
await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close())});
const pt=await p.evaluate(()=>{for(const t of document.querySelectorAll('#tags .tag')){const k=t.dataset.act||'',r=t.getBoundingClientRect();if(k.startsWith('m:')&&!t.hidden&&r.left>300&&r.right<1000&&r.top>150&&r.bottom<650)return[r.left+r.width/2,r.top+r.height/2]}});console.log(pt);if(pt){await p.mouse.move(pt[0]-40,pt[1]-40);await p.mouse.move(pt[0],pt[1],{steps:4})}
await new Promise(r=>setTimeout(r,500));await p.screenshot({path:process.argv[2]});console.log(errs.join('|')||'ok');await b.close();srv.close();
