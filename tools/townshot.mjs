/* Close look at the town: node townshot.mjs x z dist out.png */
import path from 'path';import {ROOT,site,launch,ready,still} from './lib/app.mjs';
const [X,Z,D,OUT]=[+process.argv[2]||-30,+process.argv[3]||-6,+process.argv[4]||14,process.argv[5]||path.join(ROOT,'tools','shots','town-close.png')];
const srv=site();
const b=await launch();const ctx=await b.newContext({viewport:{width:1280,height:800}});
await ctx.addInitScript(()=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',avatar:{hair:0,hc:0,skin:0},city:true,map:'grand',seat:-1,hintN:9,walk:{x:+(new URLSearchParams(location.search).get('x')||0),z:+(new URLSearchParams(location.search).get('z')||0),ry:+(new URLSearchParams(location.search).get('ry')||0)}}))});
const p=await ctx.newPage();await p.goto(`http://127.0.0.1:${srv.port}/index.html?ff-test&x=${X}&z=${Z}&ry=${process.env.RY||0}#room`);await ready(p,'town');
await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await still(p);
/* walk the camera in with the wheel toward the point */
await p.mouse.move(640,400);for(let i=0;i<D;i++){await p.mouse.wheel(0,-120);await new Promise(r=>setTimeout(r,60))}
await new Promise(r=>setTimeout(r,1200));await p.screenshot({path:OUT});await b.close();srv.close();console.log(OUT);
