/* Close-up of characters in a room from the front camera: node portrait.mjs [room] [out.png] */
import path from 'path';import {ROOT,site,launch,ready} from './lib/app.mjs';
const ROOM=process.argv[2]||'grand',OUT=process.argv[3]||path.join(ROOT,'tools','shots','portrait.png');
const srv=site();
const b=await launch();const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(r=>{if(localStorage.getItem('focusfamily.v1.prefs'))return;const now=Date.now();localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:1,hc:3,skin:0},color:'#7a2f3a',city:false,map:r,seat:-1}));localStorage.setItem('focusfamily.v1.sessions',JSON.stringify([{id:'o',start:now-9e8,end:now-9e8+6e4,min:2000,subj:'',subjName:'',cat:'other',memo:'',mode:0,pauses:0,pausedMin:0,leaves:0,seat:-1,map:'grand'}]))},ROOM);
const p=await ctx.newPage();const W=ms=>new Promise(r=>setTimeout(r,ms));await p.goto(`http://127.0.0.1:${srv.port}/index.html#room`);await ready(p);
await p.evaluate(async(r)=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),$=x=>document.getElementById(x);document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('drawer').hidden=true;$('placeChip').click();await W(300);document.querySelector(`#places button[data-k="m:${r}"]`).click();await W(300);document.querySelector('#bcard .go').click()},ROOM);await ready(p,'room:'+ROOM);
await p.evaluate(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms)),$=x=>document.getElementById(x);$('m-go').click();await W(2200);$('b-setBack').click();document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  const c=$('cam');c.value='front';c.dispatchEvent(new Event('change'));for(const id of['hudL','sessBar','toast','hint'])$(id)&&($(id).style.visibility='hidden')});
await W(1500);await p.screenshot({path:OUT});await b.close();srv.close();console.log(OUT);
