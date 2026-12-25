/* Town: rest the mouse on a building name and screenshot the banner. node tools/hovertest.mjs out.png */
import fs from 'fs';import path from 'path';import {ROOT,site,launch,ready,still} from './lib/app.mjs';
const OUT=path.join(ROOT,'tools','shots','creator');fs.mkdirSync(OUT,{recursive:true});
const srv=site();
const b=await launch();const p=await b.newPage({viewport:{width:1280,height:800},locale:'ja-JP'});const errs=[];p.on('pageerror',e=>errs.push(e.message));
/* somebody who has been here before: a first visit opens in the library, not in the town */
await p.addInitScript(()=>localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,avatar:{hair:1,hc:3,skin:0},city:true,map:'grand',seat:-1})));
await p.goto(`http://127.0.0.1:${srv.port}/?ff-test#room`);await ready(p,'town');
await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close())});await still(p);
const pt=await p.evaluate(()=>{for(const t of document.querySelectorAll('#tags .tag')){const k=t.dataset.act||'',r=t.getBoundingClientRect();if(k.startsWith('m:')&&!t.hidden&&r.left>300&&r.right<1000&&r.top>150&&r.bottom<650)return[r.left+r.width/2,r.top+r.height/2]}});console.log(pt);if(pt){await p.mouse.move(pt[0]-40,pt[1]-40);await p.mouse.move(pt[0],pt[1],{steps:4})}
await new Promise(r=>setTimeout(r,500));await p.screenshot({path:process.argv[2]||path.join(OUT,'hover.png')});console.log(errs.join('|')||(pt?'ok':'no building with a name in the middle of the picture'));await b.close();srv.close();process.exit(pt&&!errs.length?0:1);
