/* Enter a room from the town, check you are standing, then tap a chair and check you walk there and sit. */
import path from 'path';import {ROOT,site,launch,ready} from './lib/app.mjs';
const ROOM=process.argv[2]||'grand',OUT=path.join(ROOT,'tools','shots');
const srv=site();
const b=await launch();const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(()=>{localStorage.setItem('focusfamily.v1.sessions',JSON.stringify([{id:'o',start:Date.now()-9e8,end:Date.now()-9e8+6e4,min:2000,subj:'',subjName:'',cat:'other',memo:'',mode:0,pauses:0}]));if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:1,hc:3,skin:0},city:true,map:'grand',seat:7,hintN:9}))});
const p=await ctx.newPage();const W=ms=>new Promise(r=>setTimeout(r,ms));await p.goto(`http://127.0.0.1:${srv.port}/index.html?ff-test#room`);await ready(p,'town');
const seat=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('focusfamily.v1.prefs')).seat);
await p.evaluate(async r=>{const W=ms=>new Promise(x=>setTimeout(x,ms)),$=x=>document.getElementById(x);document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('placeChip').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},ROOM);
await ready(p,'room:'+ROOM);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
console.log('after entering: seat',await seat(),'start bar visible',await p.evaluate(()=>!document.getElementById('sessBar').hidden));
await p.screenshot({path:path.join(OUT,'walk-1.png')});
/* the free chair nearest to the middle of the screen that is not under a name tag or a button */
const pt=process.argv[3]?{x:+process.argv[3],y:+process.argv[4]}:await p.evaluate(()=>{const M=window.__ff.Map3D,{occ}=M.seatInfo(),q=(x,y)=>document.elementFromPoint(x,y)?.tagName==='CANVAS';
  return M.shown().seats.filter((s,i)=>!occ[i]&&s.x>0&&s.y>0&&s.x<innerWidth&&s.y<innerHeight&&[[0,0],[0,-24],[0,24],[-24,0],[24,0]].every(([a,b])=>q(s.x+a,s.y+b))).sort((a,b)=>Math.hypot(a.x-640,a.y-430)-Math.hypot(b.x-640,b.y-430))[0]});
console.log('free chair at',pt&&Math.round(pt.x)+','+Math.round(pt.y));
if(pt){await p.mouse.click(pt.x,pt.y);await W(600);await p.screenshot({path:path.join(OUT,'walk-2.png')});for(let i=0;i<50&&await seat()<0;i++)await W(400);await W(800);
  console.log('after tapping a chair: seat',await seat(),'start bar visible',await p.evaluate(()=>!document.getElementById('sessBar').hidden));await p.screenshot({path:path.join(OUT,'walk-3.png')})}
if(await seat()<0)process.exitCode=1;
await b.close();srv.close();
