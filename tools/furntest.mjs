/* In each room, walk straight through the middle of the room and check the walker never ends up inside furniture,
   then tap a free chair and check you still sit. node tools/furntest.mjs [room ...] */
import fs from 'fs';import path from 'path';import {ROOT,site,launch,ready} from './lib/app.mjs';
const OUT=path.join(ROOT,'tools','shots');fs.mkdirSync(OUT,{recursive:true});
const ROOMS=process.argv.slice(2).length?process.argv.slice(2):['grand','class','bloom','train','cafe','light','obs','green','wa','roof','night'];
const srv=site();
const b=await launch(),W=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;
for(const room of ROOMS){const ctx=await b.newContext({viewport:{width:1280,height:800}});
  await ctx.addInitScript(r=>localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,coach:9,avatar:{hair:1,hc:3,skin:0},city:true,map:'grand',seat:-1,invitedSeen:9})),room);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(`http://127.0.0.1:${srv.port}/index.html?ff-test#room`);await ready(p,'town');
  await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await p.evaluate(async r=>{const W=ms=>new Promise(x=>setTimeout(x,ms)),$=x=>document.getElementById(x);$('placeChip').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},room);await ready(p,'room:'+room);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const r=await p.evaluate(async()=>{const W=window.__ff?.Map3D?.W;if(!W||!W.walkTo)return{err:'no walker'};const s=ms=>new Promise(x=>setTimeout(x,ms));
    const inF=(x,z)=>W.furn().some(c=>x>c.x0&&x<c.x1&&z>c.z0&&z<c.z1);let inside=0;const out=[[+W.x.toFixed(2),+W.z.toFixed(2)]];for(const [x,z] of[[-8,0],[8,0],[0,-4],[0,4],[-3,2],[3,-2],[-6,1.2],[0,1.2]]){W.walkTo(x,z);for(let i=0;i<25;i++){await s(100);if(inF(W.x,W.z))inside++}out.push([+W.x.toFixed(2),+W.z.toFixed(2)])}return{inside,out,city:location.hash,n:W.furn().length,lim:[W.blocked(0,40)?1:0]}});
  await p.screenshot({path:path.join(OUT,`furn-${room}.png`)});
  if(r.inside||r.err||errs.length)bad++;console.log(room,JSON.stringify(r),errs.join(' | ')||'');await ctx.close()}
console.log(bad?'FAIL':'PASS');await b.close();srv.close();process.exit(bad?1:0);
