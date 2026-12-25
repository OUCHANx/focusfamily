/* In-app character shots: node charshots.mjs [room] [outdir] → enter (standing), seated, focusing (front cam), wide room */
import fs from 'fs';import path from 'path';import {ROOT,site,launch} from './lib/app.mjs';
const ROOM=process.argv[2]||'grand',OUT=process.argv[3]||path.join(ROOT,'tools','shots','chars');fs.mkdirSync(OUT,{recursive:true});
const srv=site();
const AVM=await import('../js/avatar.js');const PRESET=process.env.PRESET?AVM.applyPreset(null,process.env.PRESET):null;if(PRESET)PRESET.preset=process.env.PRESET;
const b=await launch();
for(const [vw,vh,tag] of [[1280,800,'pc'],[390,844,'phone']]){
const ctx=await b.newContext({viewport:{width:vw,height:vh},hasTouch:tag==='phone',isMobile:tag==='phone'});
await ctx.addInitScript(a=>{if(localStorage.getItem('focusfamily.v1.prefs'))return;localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,avatar:a.av||{hair:1,hc:3,skin:0,eyes:0},color:a.av?.top?.color||a.av?.fullBody?.color||'#c8553d',city:false,map:a.r,seat:-1}))},{r:ROOM,av:PRESET});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));const W=ms=>new Promise(r=>setTimeout(r,ms));
await p.goto(`http://127.0.0.1:${srv.port}/index.html#room`);await W(6500);
const hideUI=()=>p.evaluate(()=>{for(const id of['hudL','sessBar','toast','hint'])document.getElementById(id)&&(document.getElementById(id).style.visibility='hidden')});
await p.evaluate(async(r)=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),$=x=>document.getElementById(x);document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('drawer').hidden=true;$('placeChip').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},ROOM);
await W(9500);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await p.screenshot({path:path.join(OUT,`${tag}-1-enter.png`)});
await p.evaluate(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),$=x=>document.getElementById(x);$('m-go').click();await W(2200);$('b-setBack').click();document.querySelectorAll('dialog[open]').forEach(d=>d.close());const c=$('cam');c.value='front';c.dispatchEvent(new Event('change'));});
await hideUI();await W(1500);await p.screenshot({path:path.join(OUT,`${tag}-2-seated.png`)});
await p.evaluate(async()=>{const $=x=>document.getElementById(x);$('hudL').style.visibility='';$('b-start').click()});await W(2500);await hideUI();await W(800);await p.screenshot({path:path.join(OUT,`${tag}-3-focus.png`)});
await p.evaluate(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),$=x=>document.getElementById(x);const c=$('cam');c.value='wide';c.dispatchEvent(new Event('change'));});await W(1200);await p.screenshot({path:path.join(OUT,`${tag}-4-wide.png`)});
console.log(tag,errs.join(' | ')||'no errors');await ctx.close()}
await b.close();srv.close();
