/* The circle of friends in the browser (schema14.sql, schema15.sql): cheers, invitations that count, promises for two, the board of the week, what strangers see, and the week of a group.
   node friendtest.mjs [15 | 13] [pics]. 13: an older database, where the page has to stay as it was. The stand-in server of roomlab.mjs is used, never the real one */
import {ok,user,online,until,over,mock_,API,OUT,MODE,W,world} from './roomlab.mjs';import path from 'path';
const sql=async q=>(await fetch(API+'/mock/sql',{method:'POST',body:q})).json(),uid=p=>p.evaluate(()=>__t.Presence.uid),shot=(p,n)=>p.screenshot({path:path.join(OUT,`friend-${n}.png`)}),said=(p,x)=>until(()=>p.evaluate(x=>__t.msgs.some(m=>m.includes(x)),x),15e3);
const pals=async(a,b)=>{const[x,y]=[await uid(a),await uid(b)].sort();await sql(`insert into friendships(a,b,status,requested_by) values('${x}','${y}','accepted','${x}') on conflict do nothing`)};
const page=async(p,on=true)=>{await p.evaluate(async on=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('reward').hidden=true;const f=document.getElementById('friends');if(f.hidden===on)document.getElementById('b-friends').click();if(on){await __t.Friends.refresh();await __t.Circle.read()}},on);await W(500)};
const txt=(p,s='#friends')=>p.evaluate(s=>document.querySelector(s)?.innerText||'',s),tap=(p,s)=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)throw new Error('no '+s);e.click()},s);
const fit=(p,s='#friends')=>p.evaluate(s=>{const f=document.querySelector(s),r=f.getBoundingClientRect(),bad=[];for(const e of f.querySelectorAll('button,p,b,small,span,em,summary')){const q=e.getBoundingClientRect();if(q.width&&(q.right>r.right+1||q.left<r.left-1))bad.push('over the edge: '+e.textContent.trim().slice(0,20));if(e.tagName==='BUTTON'&&q.width&&(q.height<43.5||q.width<43.5))bad.push(`small ${Math.round(q.width)}x${Math.round(q.height)}: `+e.textContent.trim().slice(0,20))}if([...f.querySelectorAll('.main')].filter(e=>e.getClientRects().length).length>1)bad.push('two orange buttons');return bad},s);
const session=(p,min)=>p.evaluate(m=>{const S=__t.S;S.phase='focus';S.start=Date.now()-m*60e3;S.seg=S.start;S.acc=0;S.pausedMs=0;__t.finish(false)},min);
const view={viewport:{width:390,height:844},isMobile:true,hasTouch:true};

const A=await user('localhost','あお',{seat:-1,akTold:true,birth:'2008-04'},view),B=await user('127.0.0.1','びー',{seat:-1,akTold:true,birth:'2008-04'},view);
await ok('both are online',await online(A)&&await online(B));await until(()=>A.evaluate(()=>__t.Friends.ready),30e3);await until(()=>B.evaluate(()=>__t.Friends.ready),30e3);
if(+MODE<14){
  await pals(A,B);await page(A);const x=await txt(A);
  await ok('an older database: the page as it was, nothing new is offered',!(await A.evaluate(()=>__t.Circle.on))&&/今月/.test(x)&&!/今日の約束|応援する|ランキングに出ない/.test(x),x.slice(0,80));
  await A.evaluate(()=>{location.hash='#prefs'});await W(600);await ok('…no switches for a board that does not exist',await A.evaluate(()=>document.getElementById('pvSoc').hidden));await over();
}
/* ---- nobody here yet: inviting first, this week beside the last one ---- */
await page(A);let x=await txt(A);
await ok('without friends: inviting stands first, then the own two weeks',x.indexOf('友だちを招待する')>0&&x.indexOf('友だちを招待する')<x.indexOf('今週のあなた')&&/先週の自分/.test(x)&&!/今日の約束/.test(x));await shot(A,'alone');await ok('…everything fits',!(await fit(A)).length,(await fit(A)).join(' | '));
/* ---- a promise with one tap ---- */
await pals(A,B);await A.evaluate(()=>{__t.Friends.at=-1e9});await page(A);x=await txt(A);
await ok('with a friend: 今日の約束 is on top, the friend below, then the board',x.indexOf('今日の約束')>=0&&x.indexOf('今日の約束')<x.indexOf('びー さんを')||x.indexOf('今日の約束')<x.indexOf('今週のボード'));await shot(A,'page');await ok('…everything fits',!(await fit(A)).length,(await fit(A)).join(' | '));
await tap(A,'[data-a=cask]');await ok('one tap on the friend proposes the time that is chosen',await said(A,'さそいました'));x=await txt(A);await ok('…it waits for the answer and can be taken back',/返事を待っています/.test(x)&&/取り消す/.test(x));
await page(B);x=await txt(B);await ok('the friend sees it first of all, with やる and こんどにする',/今日の約束\s*あおさんから/.test(x)&&/やる/.test(x)&&/こんどにする/.test(x),x.slice(0,60));await ok('…a dot on 友だち, and one orange button',await B.evaluate(()=>!document.getElementById('frDot').hidden)&&!(await fit(B)).length,(await fit(B)).join(' | '));await shot(B,'asked');
await tap(B,'[data-a=cyes]');await ok('yes: both know it',await said(B,'約束しました')&&(await page(A),/びーさんと/.test(await txt(A)))&&!/返事を待っています/.test(await txt(A)));
await ok('…the dot is gone',await until(()=>B.evaluate(()=>document.getElementById('frDot').hidden),5e3));
/* ---- the reminder, without any switch ---- */
const wait=await A.evaluate(()=>Math.round((__t.Circle.plans[0].at-Date.now())/60e3)-5);await page(A,false);await page(B,false);await world(wait+1,A,B);await A.evaluate(()=>__t.Remind.step());await W(400);
await ok('five minutes before: a card with the way there',/もうすぐ約束の時間です/.test(await txt(A,'#bcard')),await txt(A,'#bcard'));await shot(A,'soon');await ok('…once',(await A.evaluate(()=>{document.getElementById('bcard').hidden=true;__t.Remind.step();return document.getElementById('bcard').hidden})));
/* ---- cheers ---- */
await page(A);await tap(A,'[data-a=ccheer]');await ok('応援 is free and goes once a day',await said(A,'応援を送りました')&&await until(()=>A.evaluate(()=>document.querySelector('[data-a=ccheer]').disabled&&/応援ずみ/.test(document.querySelector('[data-a=ccheer]').textContent)),5e3));await shot(A,'cheered');
/* ---- both sit down: the cheer and the little reward on the card ---- */
await world(35,A,B);const T=await A.evaluate(()=>__t.Circle.plans[0]);const light=await B.evaluate(()=>__t.MC.akari);
for(const p of[A,B])await session(p,29);await until(()=>B.evaluate(()=>!document.getElementById('reward').hidden),10e3);
await ok("the friend's next reward card says who cheered",await until(async()=>/あおさんが応援してくれました/.test(await txt(B,'#rwCirc')),12e3),await txt(B,'#reward'));
await A.evaluate(()=>__t.Circle.after());await ok('both studied at the time they agreed on: 10 あかり, once',await until(async()=>{await B.evaluate(()=>__t.Circle.readPlans());return B.evaluate(id=>(__t.P.promPaid||[]).includes(id),T.id)},15e3)&&(await B.evaluate(async()=>{const a=__t.MC.akari;await __t.Circle.readPlans();return __t.MC.akari-a}))===0);await B.evaluate(()=>__t.Circle.card());await W(300);await shot(B,'reward');await ok('…the card fits',!(await fit(B,'#reward')).filter(x=>!/small/.test(x)).length,(await fit(B,'#reward')).join(' | '));
/* ---- the board ---- */
await A.evaluate(()=>{__t.Circle.boardAt=-1e9});await page(A);await W(600);x=await txt(A,'#bdBox');await ok('the board: days first, then the time; two people',/日/.test(x)&&/びー/.test(x)&&/あなた/.test(x),x);await A.evaluate(()=>document.querySelector('#bdBox').scrollIntoView({block:'center'}));await shot(A,'board');
await tap(A,'#bdOff');await ok('ランキングに出ない: the friend does not see me any more',await until(async()=>!/あなた/.test(await txt(A,'#bdBox .rk')),6e3)&&(await B.evaluate(async()=>{await __t.Circle.readBoard();return!__t.Circle.board.rows.some(r=>r.name==='あお')})));await tap(A,'#bdOff');await W(800);
/* ---- totals: nobody, then friends ---- */
const card=async()=>sql(`select hours,sessions from people where user_id='${await uid(B)}'`).catch(()=>null);
await B.evaluate(()=>{location.hash='#prefs'});await W(500);await ok('プライバシー has both switches; the totals are off',await B.evaluate(()=>!document.getElementById('pvSoc').hidden&&!document.getElementById('totalOn').checked&&!document.getElementById('boardOff').checked));await B.evaluate(()=>{document.getElementById('priv').scrollIntoView()});await shot(B,'privacy');
/* ---- invitations ---- */
const a=await uid(A);for(let i=0;i<3;i++){const g=await(await fetch(API+'/auth/v1/signup',{method:'POST',body:'{}'})).json(),id=g.user.id;await sql(`insert into profiles(user_id,name,handle,color,invited_by) values('${id}','${['けん','ゆき','そら'][i]}','inv_${i}','#888','${a}') on conflict(user_id) do update set invited_by=excluded.invited_by`);if(i===0){const[p,q]=[a,id].sort();await sql(`insert into friendships(a,b,status,requested_by) values('${p}','${q}','accepted','${p}')`)}
  if(i<1){await page(A);await ok('somebody who only opened the link does not count yet',/まだ25分に届いていない人：1人/.test(await txt(A))&&!(await A.evaluate(()=>__t.P.invPlace)))}
  await sql(`insert into sessions(user_id,id,started_at,ended_at,minutes) values('${id}','s1',now()+interval '1 second',now()+interval '25 minutes',25);update invites set done_at=now() where friend='${id}'`);await page(A,false);await A.evaluate(()=>__t.Circle.read());
  if(i===0)await ok('one friend with 25 minutes: told by name, and the next place is open',await said(A,'けん さんが、はじめての25分を終えました')||await said(A,'けんさんが、はじめての25分を終えました'),await A.evaluate(()=>JSON.stringify([__t.msgs.slice(-3),__t.P.invPlace])))}
await ok('three friends: the pair outfit is here',await A.evaluate(()=>__t.P.pair===1));await page(A);await A.evaluate(()=>document.querySelector('.ivs').scrollIntoView({block:'center'}));await shot(A,'invite');x=await txt(A,'.ivs');await ok('…the steps show it',(x.match(/とどきました/g)||[]).length===2,x);
await over();
