/* Two and more browsers against the stand-in server, for seattest.mjs and togethertest.mjs. First argument: the database (13, 12b, 12 or 11); "pics" builds the 3D scene and takes pictures.
   window.__t gives the test the inside of the page, __clock(ms) moves its clock, __lock(true) is a locked phone */
import {launch,ready,site} from './lib/app.mjs';import fs from 'fs';import path from 'path';import {spawn} from 'child_process';import {fileURLToPath} from 'url';
const TOOLS=path.dirname(fileURLToPath(import.meta.url)),OUT=path.join(TOOLS,'shots');fs.mkdirSync(OUT,{recursive:true});
const MODE=process.argv[2]||'12b',PICS=process.argv.includes('pics'),NEW=MODE!=='11',SAFE=parseInt(MODE)>12;
/* port 0: the computer gives a free one, so that many tests can run at the same time */
const mock=spawn(process.execPath,[path.join(TOOLS,'mock-supabase.mjs'),MODE,'0'],{stdio:['ignore','pipe','inherit']});let mlog='';mock.stdout.on('data',d=>{mlog+=d});
const W=ms=>new Promise(r=>setTimeout(r,ms)),until=async(f,ms,what)=>{const t=Date.now();let v;while(Date.now()-t<ms){try{v=await f()}catch(e){v=null}if(v)return v;await W(250)}return null};
await until(()=>mlog.includes('mock on'),90e3);
const API=`http://localhost:${mlog.match(/mock on (\d+)/)[1]}`;
/* the test looks into the page: only in the copy served here. Without "pics" (or ?3d in the address) the 3D is not built */
const srv=site({api:API,last:`document.getElementById('b-chat').hidden=false;window.__t={SignIn,Circle,Visit,visiting,No3D,get switching(){return switching},placeNow,placeId,homeSit,Lock,AVM,Groups,Hello,FR,Net,Quests,Toast,renderTimer,Presence,Ambient,Friends,Chat,Safe,People,Clock,P,MC,get S(){return S},get occ(){return occ},sit,autoSeat,select,Shared,Remind,Ntf,Bar,Map3D,Move,Wipe,Ask,startAgain,startExam,get GL3(){return GL3},who,get SEATS(){return SEATS},leave,start(){start();loop()},pause,finish,switchMap,goPlace,msgs:[]};\nnew MutationObserver(()=>__t.msgs.push($("toast").textContent)).observe($("toast"),{childList:true,subtree:true,characterData:true});`,
  change:[['const track = (name, props = {}) => {',x=>x+'(window.__ev??=[]).push(name);'],['async function build3D() {',x=>x+(PICS?'':"if(!location.search.includes('3d'))return;")]]});
const port=srv.port,b=await launch(),errs=[];let bad=0;
const ok=async(what,v,more='')=>{if(!v)bad++;console.log((v?'ok   ':'FAIL ')+what+(more!==''?'  ['+more+']':''));if(!v)await state()};
/* the state of a page, printed after a failed check */
const all=[],state=async()=>{for(const p of all)if(!p.isClosed())console.log('       '+p.nick+' '+await p.evaluate(()=>{const X=__t.Presence;return JSON.stringify({room:X.room,seat0:X.seat0,want:X.want(),fails:X.fails,busy:X.busy,away:X.away,lost:X.lost,online:X.online,old:X.old,rev:X.rev,tick:Math.round((performance.now()-X.tickAt)/1e3),tried:Math.round((performance.now()-X.triedAt)/1e3),seat:__t.P.seat,map:__t.P.map,city:__t.P.city,ph:__t.S.phase,peers:[...X.peers.values()].map(p=>p.seat+p.name+p.phase)})}).catch(e=>e.message)+' '+p.warn.slice(-3).join(' / '))};
const user=async(host,nick,pr={seat:-1},opt={})=>{const ctx=opt.ctx||await b.newContext({bypassCSP:true /* the stand-in has another address than the one the page allows */,serviceWorkers:'block' /* a request that goes through the offline worker cannot be held up here */,viewport:opt.vp||{width:390,height:844},locale:'ja-JP',timezoneId:'Asia/Tokyo'});
  if(!opt.ctx)await ctx.addInitScript(([n,x])=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:n,onboarded:true,helloD:'2999-12-31',qc:Object.fromEntries('1-first 1-home 1-decor 1-exam 2-hour 2-streak2 2-friend 2-gift 3-five 3-streak5 3-open5 3-rooms3'.split(' ').map(k=>[k,true])),qb:{1:true,2:true,3:true},hintN:9,coach:9,birth:'2008-04',chatYes:true,dim:false,avatar:{hair:0,hc:1,skin:0},city:false,map:'grand',seat:-1,...x}));
    /* the clock and the lock of the phone can be moved by the test */
    const D=Date;let skew=0,hid=false;window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+skew)}static now(){return D.now()+skew}};
    window.__clock=ms=>{skew+=ms};Object.defineProperty(document,'hidden',{get:()=>hid});Object.defineProperty(document,'visibilityState',{get:()=>hid?'hidden':'visible'});window.__lock=v=>{hid=v;document.dispatchEvent(new Event('visibilitychange'))}},[nick,pr]);
  const p=await ctx.newPage();p.nick=nick;if(opt.route)await opt.route(p);p.warn=[];all.push(p);p.on('console',m=>['warning','error'].includes(m.type())&&p.warn.push(m.text().slice(0,140)));p.on('pageerror',e=>errs.push(nick+': '+e.message));p.on('dialog',d=>d.accept());await p.goto(`http://${host}:${port}/index.html${opt.q||''}#room`);await p.waitForFunction(()=>window.__t,null,{timeout:60e3});if(PICS&&!opt.quick)await ready(p);if(!(pr.seat>=0)&&!opt.ctx)await p.evaluate(()=>{__t.switchMap('grand').catch(()=>{})});return p};
const online=p=>until(()=>p.evaluate(()=>__t.Presence.online&&!!__t.Presence.room),90e3),mock_=u=>fetch(API+'/mock/'+u).then(r=>r.json());
const seen=(p,name)=>p.evaluate(n=>{const x=[...__t.Presence.peers.values()].find(x=>x.name===n);return x&&{seat:x.seat,phase:x.phase,task:x.task,since:x.since,id:x.id,m:x.since?Math.round((Date.now()-x.since)/60e3):0}},name);
const world=async(min,...ps)=>{await fetch(`${API}/mock/advance?min=${min}&world=1`);for(const p of ps)await p.evaluate(m=>__clock(m*60e3),min)};
const said=(p,x)=>p.evaluate(x=>__t.msgs.some(m=>m.includes(x)),x),pic=async(p,n)=>{if(PICS)await p.screenshot({path:path.join(OUT,`seat-${n}.png`),timeout:90e3}).catch(e=>console.log('     no picture '+n))};
/* other students without a browser */
const ghost=async()=>{const r=await(await fetch(API+'/auth/v1/signup',{method:'POST',body:'{}'})).json();return{id:r.user.id,call:async(fn,a={})=>(await fetch(API+'/rest/v1/rpc/'+fn,{method:'POST',headers:{authorization:'Bearer '+r.access_token},body:JSON.stringify(a)})).json()}};
/* the last line of a test */
export const over=async()=>{await ok('no page errors',!errs.length,errs.slice(0,4).join(' | '));console.log(bad?`FAIL (${bad})`:'PASS');await b.close();srv.close();mock.kill();process.exit(bad?1:0)};
export {TOOLS,OUT,MODE,PICS,NEW,SAFE,API,mock,W,until,port,b,errs,ok,user,online,mock_,seen,world,said,pic,ghost,srv};
