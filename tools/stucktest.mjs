/* Sit even when stuck: in a room, ask to sit at a chair, then keep the walker from moving; after about 4 s it should hop to the chair and sit.
   node tools/stucktest.mjs [room] */
import path from 'path';import {ROOT,site,launch,ready} from './lib/app.mjs';
const ROOM=process.argv[2]||'obs';
const srv=site();
const b=await launch();const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(()=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:1,hc:3,skin:0},city:true,map:'grand',seat:-1,hintN:9,invitedSeen:9}))});
const p=await ctx.newPage();const W=ms=>new Promise(r=>setTimeout(r,ms));await p.goto(`http://127.0.0.1:${srv.port}/index.html?ff-test#room`);await ready(p,'town');
await p.evaluate(async r=>{const W=ms=>new Promise(x=>setTimeout(x,ms)),$=x=>document.getElementById(x);document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('placeChip').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},ROOM);
await ready(p,'room:'+ROOM);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
const seat=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).seat);
/* pick the farthest free chair, start walking, then pin the walker where it is (as if stuck behind something) */
const i=await p.evaluate(()=>{const M=window.__ff.Map3D,W=M.W,{seats,occ}=M.seatInfo();let best=-1,bd=-1;seats.forEach((s,k)=>{const d=Math.hypot(s.x-W.x,s.z-W.z);if(d>bd&&!occ[k]){bd=d;best=k}});return best});
console.log('chair',i);
const t0=Date.now();
await p.evaluate(k=>{const W=window.__ff.Map3D.W;W.sitAt(k);const x=W.x,z=W.z;window.__pin=setInterval(()=>{if(W.tx!=null){W.x=x;W.z=z}},10)},i);
let sat=-1;while(Date.now()-t0<9000){sat=await seat();if(sat>=0)break;await W(250)}
const dt=(Date.now()-t0)/1000;console.log('seat',sat,'after',dt.toFixed(1),'s');
await p.screenshot({path:path.join(ROOT,'tools','shots','stuck.png')});
const ok=sat>=0&&dt>3.5;console.log(ok?'PASS':'FAIL');await b.close();srv.close();process.exit(ok?0:1);
