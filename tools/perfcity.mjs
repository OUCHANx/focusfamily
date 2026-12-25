/* Draw calls per rendered frame and frame time in the town: node perfcity.mjs (PHONE=1 CPU=4 as in perf.mjs) */
import {site,launch} from './lib/app.mjs';

const srv=site();
const b=await launch(),PH=!!process.env.PHONE,ctx=await b.newContext(PH?{viewport:{width:390,height:844},deviceScaleFactor:3}:{viewport:{width:1280,height:800}});
await ctx.addInitScript(()=>{localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,avatar:{hair:1,hc:3,skin:0},city:true}));window.__c=0;for(const fn of['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){const o=WebGL2RenderingContext.prototype[fn];WebGL2RenderingContext.prototype[fn]=function(...a){window.__c++;return o.apply(this,a)}}});
const p=await ctx.newPage();if(process.env.CPU){const c=await ctx.newCDPSession(p);await c.send('Emulation.setCPUThrottlingRate',{rate:+process.env.CPU})}
await p.goto(`http://127.0.0.1:${srv.port}/index.html#room`);await new Promise(r=>setTimeout(r,9000));await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
console.log(JSON.stringify(await p.evaluate(async()=>{const cv=document.querySelector('#stage canvas'),T=[];let n=0,last=performance.now(),t0=last,c0=window.__c;await new Promise(r=>{const f=t=>{T.push(t-last);last=t;n++;cv.dispatchEvent(new WheelEvent('wheel',{deltaY:n%2?1:-1,bubbles:true}));t-t0<4000?requestAnimationFrame(f):r()};requestAnimationFrame(f)});T.sort((a,b)=>a-b);return{calls:Math.round((window.__c-c0)/n),median:+T[T.length>>1].toFixed(1),p95:+T[Math.floor(T.length*.95)].toFixed(1)}})));process.exit(0);
