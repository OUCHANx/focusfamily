/* Nothing a student did is ever lost: saving, data versions, backup, two tabs, the study day. One line per check; exits 1 when one fails.
   node tools/savetest.mjs [outdir]      (CHROME=/path/to/chrome; ONLY=a,b to run some parts; ROOT=/other/checkout)
   a  data version: the profiles in tools/fixtures/ (empty, today's, the oldest one, a damaged one) open without loss; the steps run once
   b  study day: 01:00 belongs to the evening before in today, days of the week, month, to-do and calendar; the same in the first hours of a month
   c  backup version 2: copy, no code on the page, look before it replaces, sessions of both kept, id and birth month left out, one undo; file; version 1; cut or foreign text
   d  storage full or blocked: the line stays, nothing shown is lost, saving goes on by itself when there is room
   e  two tabs: one owns the session, the other brings it over, or goes on by itself when the first is closed; no double record or reward; purchases and records of both tabs stay
   f  size: three years with 4 sessions a day; the upload queue holds ids, each once, and keeps what was added during an upload
   g  the reminder on the reward card
   h  the device slept with two pages in sight, in an old browser: they wake one after the other
   i  the browser puts the page with the running session away as a whole (a link, and back again): what another tab did with the session meanwhile counts
   j  the page is opened with a running session and has to wait for the lock (a browser that opens a page before it is shown), and is shown meanwhile
   k  the first character sheet has to be answered, and only once: made in one tab, it goes away in the other, which would write a chance figure over it */
import {ROOT,launch,site} from './lib/app.mjs';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),OUT=process.argv[2]||path.join(HERE,'shots','save');fs.mkdirSync(OUT,{recursive:true});
const ONLY=(process.env.ONLY||'').split(',').filter(Boolean),on=k=>!ONLY.length||ONLY.includes(k);
setTimeout(()=>{console.log('FAIL timeout');process.exit(1)},300e3);
/* no 3D here: these checks are about data, and the page is ready at once. The policy of the page itself: nettest.mjs */
const srv=site({glb:false,inside:true});
const URL0=`http://127.0.0.1:${srv.port}/index.html`;
process.env.LC_ALL='C.UTF-8';   /* Japanese names of downloaded files */
const b=await launch();
const W=ms=>new Promise(r=>setTimeout(r,ms));let fail=0;const ok=(n,c,x='')=>{if(!c)fail++;console.log(c?'ok  ':'FAIL',n,c?'':typeof x==='string'?x:JSON.stringify(x))};
const PRE='focusfamily.v1.',D=864e5,JST=9*3600e3;
/* now in the tests: 2026-12-23 20:00 in Japan, unless a check sets another time */
const NOW0=Date.parse('2026-12-23T20:00:00+09:00');
const day=ms=>new Date(ms+JST-4*3600e3).toISOString().slice(0,10);
const fixture=(n,now=NOW0)=>{const f=JSON.parse(fs.readFileSync(path.join(HERE,'fixtures',`profile-${n}.json`),'utf8')),mid=Math.floor((now+JST)/D)*D-JST,
  put=v=>typeof v==='string'?(/^@-\d+d\d+h$/.test(v)?(([,d,h])=>mid-d*D+h*3600e3)(v.match(/@-(\d+)d(\d+)h/)):v==='@day'?day(now):v==='@utcday-3'?new Date(mid-3*D+21*3600e3).toISOString().slice(0,10):v):Array.isArray(v)?v.map(put):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,put(x)])):v;
  return Object.fromEntries([...Object.entries(f.keys||{}).map(([k,v])=>[(f.prefix||PRE)+k,JSON.stringify(put(v))]),...Object.entries(f.raw||{}).map(([k,v])=>[PRE+k,v])])};
async function ctxOf(ls={},{now=NOW0,init,from=b,...o}={}){
  const ctx=await from.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ja-JP',timezoneId:'Asia/Tokyo',acceptDownloads:true,bypassCSP:true,permissions:['clipboard-read','clipboard-write'],...o});
  await ctx.route('**/vendor/three-*/**',r=>r.abort());
  /* the clock runs, shifted; a test can move it on with __off */
  await ctx.addInitScript(([n,at])=>{const d=Date.now.bind(Date),R=Date;let off=n-at+(+localStorage.getItem('test.off')||0);
    window.__fwd=(ms,note=true)=>{off+=ms;if(note)try{localStorage.setItem('test.off',(+localStorage.getItem('test.off')||0)+ms)}catch(e){}};
    window.Date=class extends R{constructor(...a){a.length?super(...a):super(d()+off)}static now(){return d()+off}}},[now,Date.now()]);
  await ctx.addInitScript(l=>{if(localStorage.getItem('test.set'))return;localStorage.setItem('test.set','1');for(const k in l)localStorage.setItem(k,l[k])},ls);
  if(init)await ctx.addInitScript(init);
  return ctx}
/* run something with the app's own names */
const js=(p,f)=>p.evaluate(c=>window.__in(c),`(${f})()`);
const errs=[];
async function page(ctx,hash='#room',at=URL0){const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message+' '+String(e.stack).split('\n')[1]));p.on('dialog',d=>{errs.push('browser dialog '+d.message());d.accept()});
  await p.goto(at+hash);await p.waitForFunction(()=>window.__fwd&&document.getElementById('wallet')?.dataset.ok,null,{timeout:30e3});await W(900);return p}
const get=(p,k)=>p.evaluate(k=>JSON.parse(localStorage.getItem('focusfamily.v1.'+k)||'null'),k);
const text=(p,s)=>p.evaluate(s=>{const e=document.querySelector(s);return e&&!e.hidden?e.innerText:null},s);
const openDlg=p=>p.evaluate(()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.id).join());
/* a real tap: the middle of the element must belong to it */
const tap=async(p,sel)=>{const l=p.locator(sel).first();await l.scrollIntoViewIfNeeded().catch(()=>{});const r=await l.boundingBox();if(!r)return false;const x=r.x+r.width/2,y=r.y+r.height/2;
  const hit=await p.evaluate(([s,x,y])=>{const e=document.elementFromPoint(x,y);return !!e&&!!e.closest(s)},[sel,x,y]);if(!hit)return false;await p.touchscreen.tap(x,y);await W(250);return r.height>=43.5};
/* every quest is taken already, so that the sums hold sessions and tasks only; helloD: the welcome card was seen (daytest.mjs h) */
const seated={city:false,map:'grand',seat:5,helloD:'2999-12-31',qc:Object.fromEntries('1-first 1-read 1-home 1-decor 1-exam 2-hour 2-streak2 2-friend 2-gift 3-five 3-streak5 3-open5 3-rooms3'.split(' ').map(k=>[k,true])),qb:{1:true,2:true,3:true}};
const withPrefs=(ls,o)=>({...ls,[PRE+'prefs']:JSON.stringify({...JSON.parse(ls[PRE+'prefs']),...o})});
/* what the small tasks of the day paid (daytest.mjs) */
const paid=p=>p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('focusfamily.v1.days')||'{}')).reduce((n,d)=>n+(d.p?.one?5:0)+(d.p?.goal?10:0)+(d.p?.more?5:0),0));
/* i, j: the clock stands in the storage, so that all pages have the same time, also one that sleeps */
const oneClock=()=>{const was=Date;window.Date=class extends was{constructor(...a){a.length?super(...a):super(window.Date.now())}static now(){return was.now()+(+localStorage.getItem('test.on')||0)}}},
  later=(p,min)=>p.evaluate(min=>localStorage.setItem('test.on',(+localStorage.getItem('test.on')||0)+min*6e4),min),
  until=async(f,ms)=>{for(const t=Date.now();Date.now()-t<ms;await W(200))if(await f().catch(()=>false))return true;return false},
  /* 終わる asks back, the second press ends */
  end=p=>js(p,async()=>{const b=document.getElementById('b-end');b.click();await new Promise(r=>setTimeout(r,500));b.click();await new Promise(r=>setTimeout(r,900))});
const start=p=>p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('b-start').click()});
const part={
async a(){
  {const c=await ctxOf(),p=await page(c);const P=await get(p,'prefs'),M=await get(p,'mycity');
   ok('a: empty profile gets its start',P.v===5&&P.firstDay==='2026-12-23'&&M.akari===100&&M.inv.sofa===1&&!M.inv.floorlamp&&M.items.length===8,[P.v,P.firstDay,M]);ok('a: a new visitor sees no warning',await text(p,'#keepline')===null);
   await p.evaluate(()=>{const M=JSON.parse(localStorage.getItem('focusfamily.v1.mycity'));M.akari=77;M.items=[];localStorage.setItem('focusfamily.v1.mycity',JSON.stringify(M))});await p.reload();await W(1500);
   const N=await get(p,'mycity');ok('a: the steps run once',N.akari===77&&!N.items.length&&N.inv.sofa===1,N);await c.close()}
  {const c=await ctxOf(fixture('today')),p=await page(c);const P=await get(p,'prefs'),M=await get(p,'mycity'),S=await get(p,'sessions'),T=await get(p,'timer');
   ok("a: today's profile is unchanged, 60 coins became 360 あかり",P.nick==='ゆき'&&P.subjects.slice(0,3).map(x=>x.id).join('')==='abc'&&P.exams[0].name==='英検'&&P.own.teiki.rows[0].s==='理科'&&P.birth==='2011-05'&&P.theme==='sakura'&&P.todo.items.length===2&&M.akari===1102&&!M.coins&&M.items.length===1&&!M.inv.sofa&&S.length===3&&T.mode===50,[P,M,S.length,T]);
   ok('a: first day is the study day of the first session',P.firstDay==='2026-12-20',P.firstDay);await c.close()}
  {const c=await ctxOf(fixture('tomoshibi')),p=await page(c);const P=await get(p,'prefs'),M=await get(p,'mycity'),T=await get(p,'timer');
   ok('a: the oldest profile is taken over',P.nick==='そら'&&P.v===5&&(await get(p,'sessions')).length===2&&T.mode===70&&M.akari===575,[P.nick,P.v,T.mode,M.akari]);await c.close()}
  {const c=await ctxOf(fixture('damaged')),p=await page(c);const P=await get(p,'prefs'),S=await get(p,'sessions'),raw=await p.evaluate(()=>['prefs','sessions','mycity'].map(k=>localStorage.getItem('focusfamily.v1.'+k+'.broken')));
   ok('a: damaged: the readable part is used',P.nick==='はる'&&P.subjects.slice(0,2).map(x=>x.id).join('')==='ab'&&P.avatar.hair!==undefined&&S.map(s=>s.id).join()==='x1,x3',[P.nick,P.subjects,S]);
   const F=fixture('damaged');ok('a: damaged: the originals are kept',['prefs','sessions','mycity'].every((k,i)=>raw[i]===F[PRE+k]),raw.map(x=>x&&x.length));
   const l=await text(p,'#keepline');ok('a: damaged: the student is told, with one button',/一部が読めませんでした/.test(l)&&/バックアップから戻す/.test(l),l);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await p.screenshot({path:path.join(OUT,'damaged.png')});
   ok('a: damaged: the button opens the way back',await tap(p,'#keepline .btn')&&await openDlg(p)==='bkd',await openDlg(p));await p.screenshot({path:path.join(OUT,'back-1.png')});
   await p.reload();await W(1500);ok('a: damaged: said once',await text(p,'#keepline')===null);await c.close()}
  {const c=await ctxOf({[PRE+'prefs']:'"oops"',[PRE+'sessions']:'{"a":1}'}),p=await page(c);ok('a: a value of the wrong kind does not stop the app',(await get(p,'prefs')).v===5&&Array.isArray(await get(p,'sessions')??[]));await c.close()}
  /* cut anywhere, or with entries nobody can use: the app opens, nothing nameless is shown */
  {const F=fixture('today'),raw=F[PRE+'prefs'],from=raw.indexOf('"subjects"'),cuts=[];for(let i=from;i<raw.length&&cuts.length<14;i+=Math.ceil((raw.length-from)/14))cuts.push(i);const at2=raw.indexOf('"name"',from);cuts.push(at2,at2+3,at2+8);
   const cases=[...cuts.map(i=>['cut at '+i,{...F,[PRE+'prefs']:raw.slice(0,i)}]),['odd entries',withPrefs({...F,[PRE+'sessions']:JSON.stringify([null,5,{id:'q'},...JSON.parse(F[PRE+'sessions'])]),[PRE+'mycity']:'{"items":[null,{"t":"tree","x":1,"z":1,"k":1}],"inv":3,"akari":"x","seeded":true,"starter":true,"kkGift":true,"nk":2}'},{subjects:[null,{id:'z'},{id:'a',name:'英語',cat:'lang',goal:0}],exams:[null,{name:'x'},{id:'e',name:'英検',date:'2027-01-24'}],todo:5,own:{teiki:1,moshi:{rows:[null,{s:'数学',min:60}]}},nick:7})]];
   const bad=[],c=await ctxOf(),p=await c.newPage(),n0=errs.length;for(const[n,l]of cases){await p.goto(URL0.replace('index.html','version.json'));await p.evaluate(l=>{localStorage.clear();localStorage.setItem('test.set','1');for(const k in l)localStorage.setItem(k,l[k])},l);const e=[];const h=x=>e.push(x.message);p.on('pageerror',h);
     await p.goto(URL0+'#log',{waitUntil:'commit'});const up=await p.waitForFunction(()=>document.getElementById('wallet')?.dataset.ok&&window.__in,null,{timeout:15e3}).then(()=>true,()=>false);let odd=false;for(const v of['#log','#exam','#prefs','#room']){await p.evaluate(v=>{location.hash=v},v);await W(120);odd=odd||await p.evaluate(()=>/undefined|NaN|\[object/.test(document.body.innerText)||[...document.querySelectorAll('input,option')].some(e=>/undefined|NaN/.test(e.value+e.textContent)))}
     p.off('pageerror',h);if(!up||odd||e.length)bad.push([n,up,odd,e[0]])}
   ok(`a: ${cases.length} damaged profiles: the app opens, nothing nameless on the screen`,!bad.length,bad);const P=await get(p,'prefs'),M=await get(p,'mycity'),S=await get(p,'sessions');
   ok('a: only the odd entries are gone',P.subjects.map(x=>x.name).join()==='英語,読書'&&P.exams.map(x=>x.name).join()==='英検'&&P.own.moshi.rows.length===1&&!P.own.teiki&&M.items.length===1&&M.akari===0&&S.length===3,[P.subjects,P.exams,P.own,M,S.length]);await c.close()}
},
async b(){
  const at=(d,h)=>Date.parse(`2026-12-${d}T${h}:00+09:00`),s=(id,t,min)=>({id,start:t,end:t+min*6e4,min,subj:'a',subjName:'英語',cat:'lang',mode:25,seat:1});
  const F=fixture('today'),now=Date.parse('2026-12-25T01:00:00+09:00');
  const c=await ctxOf(withPrefs({...F,[PRE+'sessions']:JSON.stringify([s('1',at(21,'22:00'),30),s('2',at(23,'00:10'),40),s('3',at(24,'00:10'),50),s('4',at(24,'23:00'),20),s('5',at(25,'00:20'),25)])},{firstDay:'2026-12-21',todo:{day:'2026-12-25',items:[{t:'今夜の分',done:true}]}}),{now}),p=await page(c,'#log');
  const n=await p.evaluate(()=>['s-today','s-week'].map(i=>parseInt(document.getElementById(i).textContent)));ok('b: at 01:00 today is still the evening before',n[0]===45,n);ok('b: studying past midnight counts for the week',n[1]===4,n);
  ok('b: to-do list does not turn over at midnight',(await text(p,'#v-log .todoBox')||'').includes('今夜の分'));
  const wk=await p.evaluate(()=>[...document.querySelectorAll('#week .bar .n')].map(e=>parseInt(e.textContent)||''));ok('b: the week puts each night on its day',wk.join()==='30,40,50,45,,,',wk);
  await js(p,()=>openCal());
  const cal=await p.evaluate(()=>[...document.querySelectorAll('#calGrid .d')].filter(e=>e.matches('button')||e.classList.contains('today')).map(e=>parseInt(e.firstChild.textContent)+':'+parseInt(e.querySelector('small')?.textContent)+(e.classList.contains('today')?'*':'')).join(' '));ok('b: the calendar too',cal==='21:30 22:40 23:50 24:45*',cal);
  await p.screenshot({path:path.join(OUT,'calendar.png')});await c.close();
  /* the first of the month, 02:00 */
  const c2=await ctxOf(F,{now:Date.parse('2027-01-01T02:00:00+09:00')}),q=await page(c2,'#log');ok('b: 1 January 02:00 is still December',await js(q,()=>monthKey(Date.now())+' '+dayKey(Date.now()))==='2026-12 2026-12-31');
  await q.evaluate(()=>window.__fwd(2*3600e3));ok('b: 04:00 begins January',await js(q,()=>monthKey(Date.now()))==='2027-01');await c2.close();
},
async c(){
  const F={...fixture('today'),[PRE+'scores']:JSON.stringify({mfix0001abc:{k:'moshi',d:'2026-12-01',n:'模試1',r:{'英語':[50,100]}}})},c=await ctxOf(F),p=await page(c,'#prefs/data');
  const card=await text(p,'#bkCard');ok('c: no code on the settings page',!/[{}\[\]"]|sessions|focusfamily/.test(card),card);ok('c: it says that there is none yet',/まだバックアップしていません/.test(card));
  ok('c: コピーする copies',await tap(p,'#b-copy'));await W(500);const code=await p.evaluate(()=>navigator.clipboard.readText());
  ok('c: the text starts with a Japanese line',/^Focusfamilyのバックアップ（2026年12月23日・記録3回）/.test(code),code.slice(0,80));ok('c: day of the last backup is shown',/2026年12月23日（記録3回）/.test(await text(p,'#bkDay')));await p.locator('#b-copy').scrollIntoViewIfNeeded();await p.screenshot({path:path.join(OUT,'card.png')});
  const [dl]=await Promise.all([p.waitForEvent('download'),tap(p,'#b-file')]);const f=path.join(OUT,'backup.json');await dl.saveAs(f);const J=JSON.parse(fs.readFileSync(f,'utf8'));
  ok('c: a file with a Japanese name',dl.suggestedFilename()==='Focusfamilyバックアップ_2026-12-23.json',dl.suggestedFilename());
  ok('c: everything is in it',J.v===2&&J.ver&&J.keys.prefs.own&&J.keys.prefs.todo&&J.keys.prefs.exams&&J.keys.prefs.avatar&&J.keys.mycity.akari===1102&&J.keys.sessions.length===3&&J.keys.cam==='front'&&J.keys.timer.mode===50,Object.keys(J.keys));
  ok('c: id, birth month, queues are not',!J.keys.prefs.id&&!J.keys.prefs.birth&&!['evq','outbox','tab','gen'].some(k=>k in J.keys));
  /* another phone, already used a little */
  const c2=await ctxOf(withPrefs({...fixture('today'),[PRE+'sessions']:JSON.stringify([{id:'new1',start:NOW0-7200e3,end:NOW0-3600e3,min:60,subj:'',subjName:'理科',cat:'sci',mode:50}]),[PRE+'mycity']:JSON.stringify({items:[],inv:{},akari:12,seeded:true,kkGift:true,starter:true,nk:1})},{nick:'新しい',id:'other',theme:'mint',birth:'2010-01'})),q=await page(c2,'#prefs/data');
  const putIn=async x=>{await q.evaluate(()=>{if(!document.getElementById('bkd').open)document.getElementById('b-restore').click()});await q.fill('#bk',x);await q.locator('#bkLook').click();await W(400)};
  ok('c: バックアップから戻す opens the sheet',await tap(q,'#b-restore')&&await openDlg(q)==='bkd');
  await putIn('こんにちは');ok('c: foreign text is refused in words',/読めませんでした/.test(await text(q,'#bkErr')),await text(q,'#bkErr'));
  await putIn(code.slice(0,Math.floor(code.length*.7)));ok('c: a cut text is refused',/とちゅうで切れて/.test(await text(q,'#bkErr')));
  await q.evaluate(x=>{const d=new DataTransfer();d.setData('text/plain',x);document.getElementById('bk').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))},code.replace(/(.{70})/g,'$1\n'));await W(500);
  const sum=await text(q,'#bkOut')||'';ok('c: says what is inside before anything is replaced',/2026年12月23日/.test(sum)&&/ゆき/.test(sum)&&/3回/.test(sum)&&/1,?102/.test(sum)&&/1回/.test(sum)&&await q.evaluate(()=>!document.getElementById('bk').value)&&(await get(q,'prefs')).nick==='新しい',sum);await q.screenshot({path:path.join(OUT,'back-2.png')});
  const st=async()=>({P:await get(q,'prefs'),M:await get(q,'mycity'),S:(await get(q,'sessions')).map(s=>s.id).join()});
  await Promise.all([q.waitForNavigation(),tap(q,'#bkDo')]);await W(2500);let x=await st();
  ok('c: restored, sessions of both kept',x.P.nick==='ゆき'&&x.P.theme==='sakura'&&x.M.akari===1102&&x.S==='o0,o1,o2,new1',x);ok("c: this device's id and birth month stay",x.P.id==='other'&&x.P.birth==='2010-01');ok('c: it says so',/バックアップから戻しました/.test(await q.evaluate(()=>document.getElementById('toast').textContent)));
  ok('c: the test results of the backup are here',!!(await get(q,'scores')).mfix0001abc,await get(q,'scores'));
  await q.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#prefs/data'});await W(400);
  await Promise.all([q.waitForNavigation(),tap(q,'#b-undo')]);await W(1500);x=await st();ok('c: one undo brings the state before back',x.P.nick==='新しい'&&x.M.akari===12&&x.S==='new1'&&await q.evaluate(()=>document.getElementById('b-undo').hidden),x);
  ok('c: …also of the test results: there were none here',!Object.keys(await get(q,'scores')||{}).length&&!(await js(q,()=>Object.keys(scores).length)),await get(q,'scores'));
  /* a file; version 1; a file that wants to write markup into the page */
  await q.evaluate(()=>document.getElementById('b-restore').click());J.keys.prefs.nick='<img src=x onerror=alert(1)>';J.keys.prefs.color='red" onclick="x';await q.setInputFiles('#bkFile',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(J))});await W(500);
  await Promise.all([q.waitForNavigation(),q.locator('#bkDo').click()]);await W(1500);x=await st();ok('c: a file works; markup in it is harmless',x.S==='o0,o1,o2,new1'&&!/[<>"]/.test(x.P.nick+x.P.color),x.P.nick+x.P.color);
  await q.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#prefs/data'});await W(300);const v1={app:'focusfamily',v:1,sessions:[{id:'v1a',start:NOW0-9*D,end:NOW0-9*D+15e5,min:25,subjName:'物理'}],subjects:[{name:'物理',cat:'sci',goal:30}],exams:[]};
  await putIn(JSON.stringify(v1));
  /* no room for the new state: nothing changes */
  await q.evaluate(()=>{const o=Storage.prototype.setItem;window.__real=()=>{Storage.prototype.setItem=o};Storage.prototype.setItem=function(k,v){if(k==='focusfamily.v1.prefs')throw new DOMException('full','QuotaExceededError');return o.call(this,k,v)}});const b4=await st();await q.locator('#bkDo').click();await W(500);
  ok('c: no room: said, and nothing has changed',/空きがたりない/.test(await text(q,'#bkErr'))&&JSON.stringify(await st())===JSON.stringify(b4));await q.evaluate(()=>window.__real());
  const q2=await page(c2);await q2.evaluate(()=>{window.__old=1});await q.bringToFront();await Promise.all([q.waitForNavigation(),q.locator('#bkDo').click()]);await W(1500);x=await st();ok('c: version 1 is added, nothing is replaced',x.S==='v1a,o0,o1,o2,new1'&&x.P.subjects.some(s=>s.name==='物理')&&x.M.akari===1102,x);
  ok('c: another open tab opens again with the restored state',await q2.evaluate(()=>!window.__old)&&await js(q2,()=>sessions.length)===5);await q2.close();
  await putIn(JSON.stringify({...J,v:3}));ok('c: a backup of a newer app asks to open the page again',/新しいバージョン/.test(await text(q,'#bkErr')));
  await c.close();await c2.close();
  /* the browser data is cleared while the app is open, and another tab starts anew */
  const c4=await ctxOf(fixture('today')),x1=await page(c4),x2=await page(c4);await x2.evaluate(()=>{for(const k of Object.keys(localStorage))if(k.startsWith('focusfamily'))localStorage.removeItem(k)});await x2.reload();await W(1500);
  await js(x1,()=>{MC.akari+=1;saveMC();saveP();saveSessions()});await W(2500);const y=[(await get(x1,'mycity')).akari,(await get(x1,'sessions')).length,(await get(x1,'prefs')).nick,await js(x2,()=>P.nick+sessions.length)];ok('c: data cleared under an open tab with records: they stay',y.join()==='1103,3,ゆき,ゆき3',y);await c4.close();
},
async d(){
  const F=withPrefs(fixture('today'),{...seated,onboarded:true,helloD:'2999-12-31'});
  const c=await ctxOf(F,{init:()=>{const s=Storage.prototype.setItem;window.__full=localStorage.getItem('test.full')==='1';Storage.prototype.setItem=function(k,v){if(window.__full&&k.startsWith('focusfamily.v1.')&&String(v).length>(this.getItem(k)||'').length)throw new DOMException('full','QuotaExceededError');return s.call(this,k,v)}}}),p=await page(c);
  await start(p);await W(300);await p.evaluate(()=>{window.__full=true;window.__fwd(51*6e4)});await W(1500);
  const l=await text(p,'#keepline');ok('d: a failed save is said, and stays',/この(スマホ|タブレット)に保存できませんでした/.test(l)&&/コピーして保存/.test(l),l);ok('d: the session is not in the storage but on the screen',(await get(p,'sessions')).length===3&&await js(p,()=>sessions.length)===4);
  await p.screenshot({path:path.join(OUT,'full.png')});ok('d: コピーして保存 works',await tap(p,'#keepline .btn'));await W(600);
  const n=await js(p,async()=>(await Pack.unpack(await navigator.clipboard.readText())).keys.sessions.length);ok('d: the copy holds the session that could not be saved',n===4,n);await W(8000);ok('d: the line is still there',!!await text(p,'#keepline'));
  await js(p,()=>{window.__full=false;store.retry()});ok('d: with room again it is saved and the line goes',(await get(p,'sessions')).length===4&&await text(p,'#keepline')===null);await c.close();
  const c2=await ctxOf({},{init:()=>{for(const m of ['getItem','setItem','removeItem'])Storage.prototype[m]=function(k){if(String(k).startsWith('focusfamily'))throw new DOMException('no','SecurityError');return null}}}),q=await c2.newPage();const e2=[];q.on('pageerror',e=>e2.push(e.message));await q.goto(URL0);await W(2500);
  const t2=await text(q,'#keepline');ok('d: storage blocked: said at the start, the app opens',/保存できませんでした/.test(t2)&&/プライベート/.test(t2)&&!e2.length,[t2,e2]);await c2.close();
  /* really full: waiting usage events make room first */
  const c3=await ctxOf(F),r=await page(c3);await start(r);await W(300);await r.evaluate(()=>{const P='focusfamily.v1.';localStorage.setItem(P+'evq',JSON.stringify(Array.from({length:400},()=>({name:'open',props:{x:'y'.repeat(60)},at:'2026-12-20T10:00:00.000Z'}))));let n=1<<20;for(let i=0;n>8;i++)try{localStorage.setItem('fill'+i,'x'.repeat(n))}catch(e){n>>=1}window.__fwd(51*6e4)});await W(1500);
  ok('d: a full storage gives up the usage queue, not the session',(await get(r,'sessions')).length===4&&await text(r,'#keepline')===null,[(await get(r,'sessions')).length,await text(r,'#keepline')]);await c3.close();
},
async e(){
  for(const locks of [true,false]){const w=locks?'locks':'no locks';
  const c=await ctxOf(withPrefs(fixture('today'),seated),{init:locks?undefined:()=>{Object.defineProperty(Navigator.prototype,'locks',{value:undefined})}}),A=await page(c),B=await page(c);
  await A.bringToFront();await start(A);await W(700);ok(`e (${w}): the second tab says so`,(await js(A,()=>S.phase))==='focus'&&await openDlg(B)==='twin',[await openDlg(B)]);
  /* it has to be answered. A browser that does not know closedby lets a page refuse Esc only once: the second round is such a browser */
  await B.bringToFront();if(!locks)await B.evaluate(()=>document.getElementById('twin').removeAttribute('closedby'));for(let i=0;i<3;i++){await B.keyboard.press('Escape');await W(200)}ok(`e (${w}): Esc does not put the sheet away`,await openDlg(B)==='twin',[await openDlg(B)]);
  if(locks){await W(300);await B.screenshot({path:path.join(OUT,'twin.png')})}
  const T=await c.newPage();await T.goto(URL0);await W(2200);ok(`e (${w}): a tab opened during the session too`,(await openDlg(T)).includes('twin'),await openDlg(T));await T.close();
  await js(A,()=>window.__fwd(6*6e4));await B.bringToFront();await Promise.all([B.waitForNavigation(),B.locator('#twinGo').click()]);await W(2500);
  const a=await js(A,()=>[S.phase,Tabs.other]),bb=await js(B,()=>[S.phase,Tabs.other,P.map,P.seat,P.city,Math.round(focusMs()/6e4)]);
  ok(`e (${w}): こちらで続ける brings the running session over`,bb[0]==='focus'&&!bb[1]&&bb[3]===5&&!bb[4]&&bb[5]>=6&&a[1]===true&&await openDlg(A)==='twin',[a,bb]);
  const before=(await get(B,'mycity')).akari;/* both clocks at the same real moment: a tab whose clock ran ahead would think that the other one is gone */
  const at=Date.now()+1200,later=([at,note])=>new Promise(r=>{const f=()=>{const d=at-performance.timeOrigin-performance.now();if(d>2)return setTimeout(f,d-1);window.__fwd(45*6e4,note);r()};f()});
  await Promise.all([B.evaluate(later,[at,true]),A.evaluate(later,[at,false])]);for(let i=0;i<40&&(await get(B,'sessions')).length<4;i++)await W(200);await W(1200);
  const S=await get(B,'sessions'),M=await get(B,'mycity'),tasks=await paid(B);ok(`e (${w}): one record, one reward`,S.length===4&&M.akari===before+70+tasks,[S.length,M.akari-before]);ok(`e (${w}): the other tab is free again`,await openDlg(A)===''&&!(await js(A,()=>Tabs.other)));
  /* both tabs change things */
  await js(A,()=>{MC.akari-=100;MC.inv.bench=(MC.inv.bench||0)+1;saveMC();P.nick='A';saveP()});await W(300);await js(B,()=>{MC.akari+=25;MC.inv.lamp=5;saveMC();P.dream='B';saveP();sessions.push({id:'bb',start:Date.now(),end:Date.now(),min:5});saveSessions()});await W(300);
  await js(A,()=>{sessions.push({id:'aa',start:Date.now(),end:Date.now(),min:5});saveSessions();MC.akari+=1;saveMC();P.solo=false;saveP()});
  const M2=await get(A,'mycity'),P2=await get(A,'prefs'),S2=await get(A,'sessions');ok(`e (${w}): changes of both tabs stay`,M2.akari===M.akari-100+25+1&&M2.inv.bench===1&&M2.inv.lamp===5&&P2.nick==='A'&&P2.dream==='B'&&S2.length===6,[M2.akari-M.akari,M2.inv,P2.nick,P2.dream,S2.length]);
  /* and at the very same moment, before any message between them arrives */
  await js(A,()=>{const raw=JSON.parse(localStorage.getItem('focusfamily.v1.mycity'));raw.akari+=40;localStorage.setItem('focusfamily.v1.mycity',JSON.stringify(raw));MC.akari-=10;saveMC()});ok(`e (${w}): amounts add up`,(await get(A,'mycity')).akari===M2.akari+30);
  /* a page that the browser had put away as a whole (a link, and back) heard nothing: it looks again when it comes back */
  await js(A,()=>{const k='focusfamily.v1.prefs',raw=JSON.parse(localStorage.getItem(k));raw.dream='C';localStorage.setItem(k,JSON.stringify(raw))});const old=await js(A,()=>P.dream);await js(A,()=>dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  ok(`e (${w}): a page that comes back looks again`,old==='B'&&(await js(A,()=>P.dream))==='C',[old,await js(A,()=>P.dream)]);
  /* the owner closes the page in the middle: opening again just goes on */
  if(locks){await js(B,()=>{const el=document.getElementById('reward');el.hidden=true;S.phase='idle';saveS()});await start(B);await W(400);await B.reload();await W(2500);ok('e: reloading the owner goes on without a question',await js(B,()=>S.phase==='focus'&&!Tabs.other)&&await openDlg(B)==='',await openDlg(B));}
  await c.close();
  /* the tab with the timer is closed: the other one goes on by itself and records */
  {const c=await ctxOf(withPrefs(fixture('today'),seated),{init:locks?undefined:()=>{Object.defineProperty(Navigator.prototype,'locks',{value:undefined})}}),A=await page(c),B=await page(c);await start(A);await W(600);const was=await openDlg(B);await A.close();await B.bringToFront();
   const on=await B.waitForFunction(()=>window.__in&&document.getElementById('twin')?.open===false&&window.__in('typeof S!=="undefined"&&typeof Tabs!=="undefined"&&S.phase==="focus"&&!Tabs.other&&!askHold'),null,{timeout:15e3}).then(()=>true,()=>false);await W(800);await js(B,()=>window.__fwd(51*6e4));await W(1500);
   ok(`e (${w}): the owner was closed: goes on in the other tab and is recorded`,was==='twin'&&on&&(await get(B,'sessions')).length===4,[was,on,await js(B,()=>S.phase),(await get(B,'sessions')).length]);await c.close()}}
  /* results of mock exams: corrected and deleted in one page, another one typed into the other page */
  {const row=(n,r)=>({k:'moshi',d:'2026-12-01',n,r:{'英語':r}}),c=await ctxOf(withPrefs({...fixture('today'),[PRE+'scores']:JSON.stringify({mfix0001abc:row('模試1',[50,100]),mdel0001abc:row('模試2',[70,100])})},seated)),A=await page(c),B=await page(c),
    sheet=(p,id,v)=>js(p,`()=>{ScoreSheet.open(${JSON.stringify(id)});${v===undefined?'$("scDel").click()':`const i=document.querySelector('#scRows [data-sp="0"]');i.value="${v}";i.dispatchEvent(new Event("input",{bubbles:true}));$("scoreF").requestSubmit()`}}`);
   await sheet(A,'mfix0001abc',80);await W(500);await sheet(A,'mdel0001abc');await W(900);const one=await get(A,'scores');await sheet(B,'',60);for(let i=0;i<30&&Object.keys(await get(B,'scores')).length<2;i++)await W(200);const two=await get(B,'scores'),v=x=>Object.values(x).map(s=>s.r['英語']?.[0]).sort().join();
   ok('e: results of mock exams: what was corrected and deleted in one page stays so when the other one saves',v(one)==='80'&&v(two)==='60,80',[one,two]);await c.close()}
},
/* the device slept with two pages in sight and no locks: they wake one after the other, the session is over meanwhile. In every order it is recorded and paid once */
async h(){
  for(const [w,first,wait] of [['the other page wakes first',0,1500],['the other page wakes first, the owner much later',0,9000],['the owner wakes first',1,1500],['the owner wakes first, the other much later',1,9000]]){
   const c=await ctxOf(withPrefs(fixture('today'),seated),{init:()=>{Object.defineProperty(Navigator.prototype,'locks',{value:undefined})}}),A=await page(c),B=await page(c);
   await start(B);await W(700);const was=await openDlg(A),before=(await get(B,'mycity')).akari,two=[A,B];if(first)two.reverse();
   await js(two[0],()=>window.__fwd(51*6e4));await W(wait);await js(two[1],()=>window.__fwd(51*6e4,false)).catch(()=>{});
   /* a page that takes over after a long sleep asks first whether the studying went on: yes */
   let asked=false;for(let i=0;i<60&&(await get(B,'sessions').catch(()=>[])).length<4;i++){await W(250);for(const p of [A,B])if((await openDlg(p).catch(()=>''))==='away'&&await get(p,'timer')){asked=true;await p.locator('#awayYes').click({timeout:3e3}).catch(()=>{})}}await W(5000);
   const S=await get(B,'sessions'),M=await get(B,'mycity'),tasks=await paid(B),T=await get(B,'timer'),st=[];for(const p of [A,B])st.push([await js(p,()=>[S.phase,Tabs.other,askHold]),await openDlg(p)]);
   ok(`h: ${w}: one record, one reward${asked?', after the question':''}`,was==='twin'&&S.length===4&&S[3].min===50&&M.akari===before+70+tasks,[was,S.length,S[3]&&S[3].min,M.akari-before,T,st]);ok(`h: ${w}: both pages are free`,st.every(x=>x[0][0]!=='focus'&&!x[0][1]&&!x[0][2]&&x[1]===''),st);await c.close()}
},
/* The browser puts a page away as a whole and brings it back as it was. With the address of a server (nobody answers there): without one the pages talk to each other, and the browser throws a page away that hears something while it sleeps */
async i(){
  const from=await launch({args:['--enable-features=BackForwardCache'],ignoreDefaultArgs:['--disable-back-forward-cache']}),far=site({glb:false,inside:true,api:'http://127.0.0.1:9'}),at=far.url+'index.html',
    init=`(${oneClock})();addEventListener('pageshow',e=>(window.__back=e.persisted))`,
    state=p=>js(p,()=>[S.phase,Tabs.other,S.pauses||0,Math.round((S.pausedMs||0)/6e4),sessions.length]),
    away=async A=>{await start(A);await W(600);await A.goto(far.url+'privacy/');await W(300)},
    back=async A=>{await A.bringToFront();await A.evaluate(()=>history.back()).catch(()=>{});if(!await until(()=>A.evaluate(()=>window.__back===true),8e3))ok('i: the page is brought back as it was, not loaded anew',false);await W(2500)},
    twice=async(name,A,n,min)=>{
      const before=(await get(A,'mycity')).akari;await later(A,60);await W(3000);
      const S=await get(A,'sessions'),left=[S.length,S.at(-1).min,(await get(A,'mycity')).akari-before];
      ok('i: '+name,S.length===n&&S.at(-1).min===min&&(n>4||left[2]===0),left);
    };
  const open=async()=>{const c=await ctxOf(withPrefs(fixture('today'),seated),{init,from});return[c,await page(c,'#room',at)]};
  /* ended in the other tab */
  {const[c,A]=await open();await away(A);const B=await page(c,'#room',at);const on=await state(B);await later(B,10);await W(1500);await end(B);const S=await get(B,'sessions');
   ok('i: the session goes on in the other tab and is ended there',on[0]==='focus'&&!on[1]&&S.length===4&&S[3].min===10,[on,S.length]);
   await back(A);const st=await state(A);ok('i: the page that comes back is free, nothing runs there any more',st[0]==='idle'&&!st[1]&&st[4]===4&&await openDlg(A)==='',st);await twice('an hour later: still one record, and nothing was paid twice',A,4,10);
   await A.reload();await W(1500);ok('i: …after opening it again, too',(await get(A,'sessions')).length===4);await c.close()}
  /* paused there, and that tab is closed */
  {const[c,A]=await open();await away(A);const B=await page(c,'#room',at);await js(B,()=>pause());await later(B,2);await js(B,()=>resume());await W(300);await B.close();await back(A);
   const st=await state(A);ok('i: a pause made in the other tab counts, and the session goes on here',st[0]==='focus'&&!st[1]&&st[2]===1&&st[3]===2,st);await later(A,60);await until(async()=>(await get(A,'sessions')).length===4,5e3);await W(500);
   const S=await get(A,'sessions');ok('i: …to its end, one record',S.length===4&&S[3].min===50&&S[3].pausedMin===2,[S.length,S[3]]);await c.close()}
  /* the other tab is still there */
  {const[c,A]=await open();await away(A);const B=await page(c,'#room',at);await back(A);const st=await state(A);ok('i: the other tab still has it: the sheet says so',st[1]===true&&(await openDlg(A)).includes('twin')&&(await state(B))[0]==='focus',[st,await openDlg(A)]);await c.close()}
  /* nobody has touched it */
  {const[c,A]=await open();await away(A);await later(A,1);await back(A);const st=await state(A);ok('i: nobody has touched it: it goes on',st[0]==='focus'&&!st[1]&&await openDlg(A)==='',st);await later(A,60);await until(async()=>(await get(A,'sessions')).length===4,5e3);await W(500);
   const S=await get(A,'sessions');ok('i: …to its end, one record, one reward',S.length===4&&S[3].min===50,[S.length,S[3]]);await c.close()}
  /* the page went away while it asked 「勉強していましたか？」. In another tab that has been answered, and a newer session has run there until the tab was closed */
  for(const gone of [0,15]){
   const c=await ctxOf(withPrefs(fixture('today'),seated),{init,from}),Z=await page(c,'#room',at);await start(Z);await later(Z,5);await W(1500);await Z.close();
   const n=await c.newPage();await n.goto(far.url+'privacy/');await later(n,20);
   const A=await page(c,'#room',at),asked=await openDlg(A);await A.goto(far.url+'privacy/');await W(300);
   const B=await page(c,'#room',at);await B.evaluate(()=>document.getElementById('awayNo').click());await W(500);const one=(await get(B,'sessions')).length;await start(B);await later(B,40);await W(1500);await B.close();if(gone)await later(n,gone);
   await back(A);const st=await state(A),q=await openDlg(A);
   if(!gone){ok('i: a question about an older session is not asked any more, the newer one goes on',asked==='away'&&one===4&&st[0]==='focus'&&!st[1]&&q==='',[asked,one,st,q]);await later(A,60);await until(async()=>(await get(A,'sessions')).length===5,5e3);await W(500)}
   else{ok('i: …and when that is long ago, the question is about the newer one',asked==='away'&&one===4&&q==='away'&&/50分/.test(await text(A,'#awayP')),[asked,one,st,q,await text(A,'#awayP')]);await A.evaluate(()=>document.getElementById('awayYes').click());await W(900)}
   const S=await get(A,'sessions');ok(`i: …one record of each${gone?', after the answer':''}`,S.length===5&&S[3].min===5&&S[4].min===50,S.slice(3).map(x=>x.min));await c.close()}
  await from.close();far.close();
},
async k(){
  /* a browser that does not know closedby lets a page refuse Esc only once: the second round is such a browser */
  for(const old of [false,true]){const w=old?'an older browser':'closedby',c=await ctxOf(),A=await page(c);
    ok(`k (${w}): the first visit asks for the character`,await openDlg(A)==='cc',await openDlg(A));
    if(old)await A.evaluate(()=>document.getElementById('cc').removeAttribute('closedby'));
    for(let i=0;i<3;i++){await A.keyboard.press('Escape');await W(200)}ok(`k (${w}): Esc, three times, does not put it away`,await openDlg(A)==='cc',await openDlg(A));
    const B=await page(c);await B.fill('#ccName','しろくま');await B.locator('#ccOk').click();await W(900);const made=await get(B,'prefs'),gone=async()=>!(await openDlg(A)).split(',').includes('cc');
    await A.bringToFront();await until(gone,5e3);await W(500);await js(A,()=>saveP());const z=await get(A,'prefs');
    ok(`k (${w}): made in another tab, it is not asked for here any more`,made.nick==='しろくま'&&await gone(),[made.nick,await openDlg(A)]);
    ok(`k (${w}): …and name and look are the ones that were made`,await js(A,()=>P.nick)==='しろくま'&&z.nick==='しろくま'&&JSON.stringify(z.avatar)===JSON.stringify(made.avatar),[z.nick,z.avatar,made.avatar]);
    /* from now on the same sheet can be closed */
    await js(A,()=>{document.querySelectorAll('dialog[open]').forEach(d=>{P.startSeen=true;d.close()});openCC()});await W(300);await A.keyboard.press('Escape');await W(300);ok(`k (${w}): opened again to change something, Esc closes it`,await gone());await c.close()}
},
async j(){
  /* only the page with ?wait has to wait, until __go(). ?wait=killed: "tab" still names a page that was killed */
  const init=`(${oneClock})();if(location.search==='?wait=killed')localStorage.setItem('focusfamily.v1.tab','killed');if(location.search.startsWith('?wait')){const q=LockManager.prototype.request,gate=new Promise(r=>(window.__go=r));LockManager.prototype.request=function(...a){return gate.then(()=>q.apply(this,a))}}`,
    open=async()=>{const c=await ctxOf(withPrefs(fixture('today'),seated),{init}),Z=await page(c);await start(Z);await later(Z,5);await W(1500);return[c,Z]},
    shown=p=>p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange',{bubbles:true}))),
    state=p=>js(p,()=>[S.phase,Tabs.other,askHold,sessions.length]),
    go=async p=>{await p.evaluate(()=>window.__go());await W(1500)};
  {const[c,Z]=await open();await Z.close();const A=await page(c,'#room',URL0+'?wait=killed');await shown(A);await W(300);const w=[await state(A),await openDlg(A)];await go(A);const st=[await state(A),await openDlg(A)];
   ok('j: shown while it waits: no sheet about another screen, the session goes on',w[1]===''&&st[0].join()==='focus,false,false,3'&&st[1]==='',[w,st]);await later(A,60);await until(async()=>(await get(A,'sessions')).length===4,5e3);await W(500);
   const S=await get(A,'sessions');ok('j: …to its end, one record',S.length===4&&S[3].min===50,S.slice(3));await c.close()}
  {const[c,Z]=await open(),A=await page(c,'#room',URL0+'?wait');await end(Z);const one=await get(Z,'sessions');await shown(A);await go(A);const st=[await state(A),await openDlg(A)];
   ok('j: ended in another tab while it waited: nothing runs here',one.length===4&&st[0].join()==='idle,false,false,4'&&st[1]==='',[one.length,st]);await start(Z);await W(600);ok('j: …and the other tab can start again',(await state(Z)).join()==='focus,false,false,4'&&await openDlg(Z)==='',[await state(Z),await openDlg(Z)]);await c.close()}
  {const[c,Z]=await open(),A=await page(c,'#room',URL0+'?wait');await shown(A);await go(A);const st=[await state(A),await openDlg(A)];
   ok('j: another tab still has it: the sheet says so',st[0][1]===true&&st[1]==='twin'&&(await state(Z)).join()==='focus,false,false,3',[st,await state(Z)]);await c.close()}
},
async f(){
  const c=await ctxOf(fixture('today')),p=await page(c);
  const r=await js(p,async()=>{const T=Date.now(),a=[];for(let i=0;i<4380;i++){const s=T-(4380-i)*6*3600e3;a.push({id:s.toString(36),start:s,end:s+3e6,min:50,subj:'abc1234',subjName:'数学',cat:'sci',memo:'青チャート 120〜125',mode:50,pauses:0,pausedMin:0,leaves:0,seat:12,map:'grand'})}
    sessions=a;const t0=performance.now();saveSessions();const t1=performance.now();record({...a[0],id:'last',start:T,end:T});const t2=performance.now();const w=[];const o=Storage.prototype.setItem;saveP();Storage.prototype.setItem=function(k,v){w.push(k);return o.call(this,k,v)};saveSessions();saveP();saveP();Storage.prototype.setItem=o;
    let same=w.filter(k=>/sessions|prefs/.test(k)).length;const used=localStorage.getItem('focusfamily.v1.sessions').length,text=(await Backup.text()).length,g0=performance.now();renderLog();myStats();return{used,write:Math.round(t1-t0),add:Math.round(t2-t1),same,text,render:Math.round(performance.now()-g0)}});
  console.log('     three years, 4380 sessions:',JSON.stringify(r));ok('f: three years need less than a quarter of the space (5.2 M characters)',r.used<1.3e6,r);ok('f: nothing is written when nothing changed',r.same===0,r.same);ok('f: adding one record is quick',r.add<200,r.add);
  const q=await js(p,async()=>{store.set('outbox',[{id:'last',start:1,end:2,min:1}]);const x=sessions[5];Presence.upload(x);Presence.upload(x);const q1=store.get('outbox',[]);let sent=null;Presence.sb={from:()=>({upsert:async rows=>{sent=rows.map(r=>r.id);Presence.upload(sessions[6]);return{}}})};await Presence.flushSessions();return{q1,sent,left:store.get('outbox',[]),six:sessions[6].id,five:x.id}});
  ok('f: the queue holds ids, each once, and reads the old form',q.q1.length===2&&q.q1[1]===q.five&&q.sent.join()==='last,'+q.five,q);ok('f: a record finished during the upload stays in the queue',q.left.join()===q.six,q.left);await c.close();
},
async g(){
  for(const [w,h] of [[390,844],[320,568]]){const F=withPrefs(fixture('today'),{...seated,...(w===320?{bk:{at:NOW0-9*D,n:2}}:{})}),S=JSON.parse(F[PRE+'sessions']);S[0].start-=8*D;S[0].end-=8*D;const c=await ctxOf({...F,[PRE+'sessions']:JSON.stringify(S)},{viewport:{width:w,height:h}}),p=await page(c);
  await start(p);await W(300);ok(`g ${w}: nothing while focusing`,await p.locator('.bkr').count()===0);await p.evaluate(()=>window.__fwd(51*6e4));await W(1500);const x=await text(p,'.bkr');ok(`g ${w}: the reward card reminds`,w===320?/9日たちました/.test(x):/とっておけます/.test(x),x);await p.screenshot({path:path.join(OUT,`remind-${w}.png`)});
  const vis=await p.evaluate(()=>['rwAgain','rwRest','rwX'].map(i=>{const r=document.getElementById(i).getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!e&&!!e.closest('#'+i)}));ok(`g ${w}: the buttons of the card are still in view`,vis.every(Boolean),vis);
  ok(`g ${w}: one tap makes the backup`,await tap(p,'.bkr .btn'));await W(600);ok(`g ${w}: and it is noted`,!!(await get(p,'prefs')).bk&&/コピーしました/.test(await text(p,'.bkr')),await text(p,'.bkr'));await c.close()}
}};
/* two parts at a time: enough for a machine with 4 cores */
const todo=Object.keys(part).filter(on);await Promise.all([0,1].map(async()=>{for(let k;(k=todo.shift());)try{await part[k]()}catch(e){ok(k+': ran to its end',false,String(e.message).slice(0,300))}}));
ok('no page errors, no browser dialogs',!errs.length,errs.slice(0,4));console.log(fail?fail+' failed':'all passed');process.exit(fail?1:0);
