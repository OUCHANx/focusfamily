/* Two friends chat in the same room against the local stand-in (node mock-supabase.mjs must be running on 8790, or on MOCK_PORT); before that, as strangers, only stamps arrive: node chattest.mjs (SLOW=3 waits three times as long, for a slow machine) */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=path.join(ROOT,'tools','shots');fs.mkdirSync(OUT,{recursive:true});
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={supabaseUrl:"http://localhost:'+(process.env.MOCK_PORT||8790)+'",supabaseKey:"test"};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.js')||f.endsWith('.mjs')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const port=srv.address().port,b=await chromium.launch({channel:'chrome'}),W=ms=>new Promise(r=>setTimeout(r,ms*(+process.env.SLOW||1))),errs=[];
const user=async(host,nick,seat,birth='2008-04')=>{const ctx=await b.newContext({viewport:{width:1280,height:800}});
  await ctx.addInitScript(([n,s,bd])=>{if(!localStorage.getItem('focusfamily.v1.prefs'))localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:n,onboarded:true,hintN:9,coach:9,birth:bd,avatar:{hair:0,hc:1,skin:0},city:false,map:'grand',seat:s}))},[nick,seat,birth]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(nick+': '+e.message));await p.goto(`http://${host}:${port}/index.html#room`);return p};
const A=await user('localhost','あお',3),B=await user('127.0.0.1','びー',5);await W(9000);
for(const p of[A,B])await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('b-chat').click()});await W(1500);
const say=async(p,txt)=>{await p.fill('#chText',txt);await p.press('#chText','Enter');await W(3600);return p.evaluate(()=>document.getElementById('chMsg')?.textContent||'')};
const seen=()=>B.evaluate(()=>[...document.querySelectorAll('.ch-list li span')].map(x=>x.textContent));
/* strangers first: the words do not arrive */
await say(A,'はじめまして');await W(6000);const early=await seen();console.log('B, still a stranger, sees:',JSON.stringify(early));
/* then they become friends, by the @ID */
const fr=p=>p.evaluate(()=>{if(document.getElementById('friends').hidden)document.getElementById('b-friends').click()});await fr(A);await fr(B);await W(1500);
const idB=await B.evaluate(()=>document.querySelector('#friends .me b')?.textContent);await A.fill('#frQ',idB);await A.evaluate(()=>document.querySelector('#friends [data-a=add]').click());await W(1500);
await fr(B);await B.evaluate(()=>{const f=document.getElementById('friends');f.hidden=true;document.getElementById('b-friends').click()});await W(2000);await B.evaluate(()=>document.querySelector('#friends [data-a=ok]').click());await W(1500);
for(const p of[A,B]){if(await p.isVisible('#friends'))await p.evaluate(()=>document.getElementById('b-friends').click());for(let i=0;i<4&&!await p.isVisible('#chText');i++){await p.evaluate(()=>document.getElementById('b-chat').click());await p.waitForTimeout(1500)}}
/* somebody who uses the screen gets the news every 6 seconds */
await B.evaluate(()=>setInterval(()=>dispatchEvent(new Event('pointerdown')),10e3));
console.log('A sends:',JSON.stringify(await say(A,'がんばろうね')));
console.log('A sends url:',JSON.stringify(await say(A,'https://example.com 見て')));
await A.evaluate(()=>document.querySelector('[data-stamp=s5]').click());await W(800);
await W(5500);
const got=await seen();
console.log('B sees:',JSON.stringify(got));
await A.screenshot({path:path.join(OUT,'chat-A.png')});await B.screenshot({path:path.join(OUT,'chat-B.png')});
B.on('dialog',d=>d.message().includes('ブロック')?d.dismiss():d.accept());
await B.evaluate(()=>document.querySelector('.ch-list [data-rep]').click());await W(1500);
const ad=await (await b.newContext({viewport:{width:1280,height:900}})).newPage();ad.on('pageerror',e=>errs.push('admin: '+e.message));ad.on('dialog',d=>d.accept());await ad.goto(`http://localhost:${port}/admin.html`);await ad.fill('#pass','secret');await ad.press('#pass','Enter');await W(2500);
const repN=await ad.evaluate(()=>document.querySelectorAll('#reps [data-act=ban]').length);await ad.screenshot({path:path.join(OUT,'admin-reports.png'),fullPage:true});
await ad.click('#reps [data-act=ban]');await W(2500);await W(3200);
const banned=await say(A,'まだ送れる？');console.log('admin saw',repN,'report; after ban A gets:',banned);
const under=await user('localhost','ちび',8,(new Date().getFullYear()-9)+'-01');await W(9000);await under.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('b-chat').click()});await W(800);
const kid=await under.evaluate(()=>({txt:document.getElementById('chatP').textContent,input:!!document.querySelector('.ch-list,#chText,[data-stamp]')}));console.log('9-year-old:',JSON.stringify(kid));
const extra=repN===1&&banned.includes('しばらく')&&!kid.input&&kid.txt.includes('13歳から');
console.log(extra&&!early.includes('はじめまして')&&got.includes('がんばろうね')&&got.includes('ファイト！')&&!got.some(x=>x.includes('example'))?'PASS':'FAIL',errs.join(' | ')||'no errors');
await b.close();srv.close();
