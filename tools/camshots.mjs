/* Camera review: screenshots of every camera on PC and phone → <outdir>/cam-<w>-<n>-<name>.png. node camshots.mjs <outdir> */
import fs from 'fs';import path from 'path';import {ROOT,site,launch} from './lib/app.mjs';
const OUT=process.argv[2]||path.join(ROOT,'tools','shots','cam');fs.mkdirSync(OUT,{recursive:true});
const srv=site();
const b=await launch(),W=ms=>new Promise(r=>setTimeout(r,ms)),url=`http://127.0.0.1:${srv.port}/index.html#room`;
for(const [w,h] of [[1280,800],[390,844]]){let n=0;const shot=async(p,name)=>{await p.screenshot({path:path.join(OUT,`cam-${w}-${String(++n).padStart(2,'0')}-${name}.png`)})};
  const page=async prefs=>{const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:w<500,isMobile:w<500});await ctx.addInitScript(p=>{localStorage.setItem('focusfamily.v1.prefs',JSON.stringify(p));localStorage.setItem('focusfamily.v1.cam',JSON.stringify('auto'))},prefs);const p=await ctx.newPage();await p.goto(url);await W(7500);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));return p};
  const base={nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,coach:9,avatar:{hair:0,hc:1,skin:0}};
  let p=await page({...base,city:true});await shot(p,'town');
  const box=await p.evaluate(()=>{const r=document.querySelector('#stage canvas').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});
  await p.mouse.move(box.x,box.y);for(let i=0;i<10;i++){await p.mouse.wheel(0,-300);await W(120)}await W(1500);await shot(p,'town-zoom');
  await p.mouse.click(box.x,box.y-60);await W(2500);await shot(p,'town-walk');await p.context().close();
  p=await page({...base,city:false,map:'grand',seat:-1});await shot(p,'room-arrive');
  await p.evaluate(()=>document.getElementById('b-view').click());await W(1800);await shot(p,'room-all');await p.context().close();
  p=await page({...base,city:false,map:'grand',seat:30});for(let i=0;i<2;i++)await p.evaluate(()=>document.getElementById('b-view').click());await W(1800);await shot(p,'seat-mine');
  await p.evaluate(()=>document.getElementById('b-view').click());await W(3200);await shot(p,'view-auto');
  for(const c of['eye','shoulder','front','wide']){await p.evaluate((k=>{const c=document.getElementById('cam');c.value=k;c.dispatchEvent(new Event('change'))}),c);await W(1500);await shot(p,'view-'+c)}
  await p.context().close();
  for(const seat of[3,45,70,99]){p=await page({...base,city:false,map:'grand',seat});await p.evaluate((k=>{const c=document.getElementById('cam');c.value=k;c.dispatchEvent(new Event('change'))}),'eye');await W(1500);await shot(p,'eye-seat'+seat);await p.context().close()}}
await b.close();srv.close();console.log('done',OUT);
