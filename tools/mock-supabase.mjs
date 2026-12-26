/* Stand-in for Supabase on http://localhost:8790 (auth + rpc + simple selects and inserts) backed by PGlite with every supabase/schema*.sql.
   Point a copy of the site at it with config.js: window.FOCUSFAMILY_CONFIG={supabaseUrl:"http://localhost:8790",supabaseKey:"test"};
   Open two origins (localhost and 127.0.0.1) to act as two users. The operator password here is "secret". For local testing only.
   node mock-supabase.mjs [last file] [port]: 11 = before schema12.sql, 12 = after it, 12b = after schema12b.sql too, 13-12b = schema13.sql without schema12b.sql, nothing = every file (or FF_SQL_MAX=11, MOCK_PORT=8791).
   Requests run as the database role the app has, under row level security, one after the other. There is no realtime.
   An account that has deleted itself is gone, as on the real server: it is not made again, 403 user_not_found, and there is no new pass for it.
   Extra addresses for tests (GET):
     /mock/advance?min=25[&user=<id>]   lets time pass on the server for all stored times of seats, rooms, chat and gifts (one user only: just that seat)
     /mock/advance?min=25&world=1       the same, and the server's clock in the answers moves on too: use it when the clocks of all test pages are moved by the same time
     /mock/calls[?reset=1]              every request since the start or the last reset: [{at, user, call}] (count the requests of an hour)
     /mock/sql (POST)                   runs the body as the owner of the database (to fill it for a test); answers the rows of the last statement
     /mock/net?mode=ok|down|slow|limit|over  down: every request answers 503; slow: every request takes 30 s; limit: signing in and asking for a new pass answer 429; over: every sign-in of before is over
     /mock/aged?user=<id>               the hour of the passes that this user has now is over: 401 "JWT expired", as a real server says it, until a new one has been fetched */
import {PGlite} from '@electric-sql/pglite';import http from 'http';import crypto from 'crypto';import {schemaFiles,sqlOf,boot} from './sql-env.mjs';
const db=new PGlite(),PORT=+(process.argv[3]||process.env.MOCK_PORT||8790),upTo=process.argv[2]||process.env.FF_SQL_MAX||'';await boot(db);
const files=schemaFiles(upTo);for(const f of files)await db.exec(sqlOf(f));
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const SETOF=new Set(['list_friends','take_gifts','room_messages_since','friends_month','list_plans','my_groups','find_groups','my_blocks']);
const send=(res,code,body)=>{res.writeHead(code,{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'});res.end(body===undefined?'':JSON.stringify(body))};
/* like PostgREST: a fresh transaction with the caller's id and role */
const asUser=(uid,sql,vals)=>db.transaction(async tx=>{await tx.query(`select set_config('test.uid',$1,true)`,[uid]);await tx.exec(`set local role ${uid?'authenticated':'anon'}`);return tx.query(sql,vals)});
const CODES={'42883':[404,'PGRST202'],'42P01':[404,'PGRST205'],'42501':[403,'42501']};
let calls=[],net='ok',skew=0,passes=0;const aged={},gone=new Set();
/* the times in the answers of the new functions follow the moved clock */
const moved=x=>!skew||!x||typeof x!=='object'?x:Array.isArray(x)?x.map(moved):Object.fromEntries(Object.entries(x).map(([k,v])=>[k,['now','at','since','until','quiet'].includes(k)&&v>1e12?v+skew:k==='starts_at'&&v?new Date(Date.parse(v)+skew).toISOString():moved(v)]));
/* and the times the pages send (sessions, promises) are brought back to the clock of the database */
const back=x=>!skew||!x||typeof x!=='object'?x:Array.isArray(x)?x.map(back):Object.fromEntries(Object.entries(x).map(([k,v])=>[k,['started_at','ended_at','p_starts','p_first'].includes(k)&&v?new Date(Date.parse(v)-skew).toISOString():k==='at'&&v>1e12?v-skew:typeof v==='object'?back(v):v]));
const has=async(t,c)=>(await db.query('select 1 from information_schema.columns where table_name=$1 and column_name=$2',[t,c])).rows.length>0;
const advance=async(min,user,world)=>{const by=`make_interval(secs=>${+min*60})`,lease=await has('seat_claims','until_at');
  await db.query(`update seat_claims set updated_at=updated_at-${by},since=since-${by}${lease?`,until_at=until_at-${by}`:''} where $1='' or user_id::text=$1`,[user]);
  if(user)return;
  for(const[t,c]of[['room_messages','created_at'],['gifts','created_at'],['seat_visits','left_at'],['room_now','at'],['server_state','at']])if(await has(t,c))await db.query(`update ${t} set ${c}=${c}-${by} where ${c}>'2000-01-01'`);
  if(world)for(const[t,c]of[['sessions','started_at'],['sessions','ended_at'],['study_plans','starts_at'],['group_plans','starts_at']])if(await has(t,c))await db.query(`update ${t} set ${c}=${c}-${by}`)};
http.createServer(async(req,res)=>{if(req.method==='OPTIONS')return send(res,204);
  let body='';for await(const c of req)body+=c;const u=new URL(req.url,'http://x'),q=u.searchParams;
  const tok=(req.headers.authorization||'').split(' ')[1]||'';let uid='',nr=0;try{({sub:uid='',jti:nr=0}=JSON.parse(Buffer.from(tok.split('.')[1]||'','base64url')))}catch(e){}
  try{
    if(u.pathname==='/mock/advance'){await advance(q.get('min')||0,q.get('user')||'',q.get('world'));if(q.get('world'))skew+=q.get('min')*60e3;return send(res,200,'ok')}
    if(u.pathname==='/mock/sql')return send(res,200,(await db.exec(body)).at(-1)?.rows||[]);
    if(u.pathname==='/mock/calls'){const r=calls;if(q.get('reset'))calls=[];return send(res,200,r)}
    if(u.pathname==='/mock/aged'){aged[q.get('user')]=passes;return send(res,200,'ok')}
    if(u.pathname==='/mock/net'){net=q.get('mode')||'ok';return send(res,200,net)}
    calls.push({at:Date.now(),user:uid,call:u.pathname.replace(/^\/(rest|auth)\/v1\//,'')});
    if(net==='down')return send(res,503,{message:'down'});
    if(net==='slow')await new Promise(r=>setTimeout(r,30e3));
    if(nr<=aged[uid]&&u.pathname.startsWith('/rest/'))return send(res,401,{code:'PGRST303',details:null,hint:null,message:'JWT expired'});
    /* a page whose clock was moved by more than an hour asks for a new pass */
    const again=u.pathname==='/auth/v1/token'&&JSON.parse(body||'{}').refresh_token?.slice(1);
    if(u.pathname==='/auth/v1/signup'||again){if(net==='limit')return send(res,429,{code:'over_request_rate_limit',error_code:'over_request_rate_limit',msg:'Request rate limit reached'});
      if(again&&(net==='over'||gone.has(again)))return send(res,400,{code:'refresh_token_not_found',error_code:'refresh_token_not_found',msg:'Invalid Refresh Token: Refresh Token Not Found'});
      const id=again||crypto.randomUUID();if(!again)await db.query('insert into auth.users values ($1)',[id]);const exp=Math.floor(Date.now()/1000)+3600;
      const at=b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:id,role:'authenticated',exp,jti:++passes,aud:'authenticated',is_anonymous:true})+'.sig';
      return send(res,200,{access_token:at,token_type:'bearer',expires_in:3600,expires_at:exp,refresh_token:'r'+id,user:{id,aud:'authenticated',role:'authenticated',is_anonymous:true,app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}})}
    if(u.pathname.startsWith('/auth/v1/user')&&gone.has(uid))return send(res,403,{code:'user_not_found',error_code:'user_not_found',msg:'User from sub claim in JWT does not exist'});
    if(u.pathname.startsWith('/auth/v1/user'))return send(res,200,{id:uid,aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}});
    if(uid&&!gone.has(uid))await db.query('insert into auth.users values ($1) on conflict do nothing',[uid]);
    console.log(req.method,decodeURIComponent(req.url).slice(0,160),uid.slice(0,6));
    const m=u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)/);
    if(m){const fn=m[1],args=back(body?JSON.parse(body):{}),ks=Object.keys(args).filter(k=>/^\w+$/.test(k));const sql=`select * from public.${fn}(${ks.map((k,i)=>`${k}=>$${i+1}`).join(',')})`;
      const r=await asUser(uid,sql,ks.map(k=>args[k]===null||Array.isArray(args[k])?args[k]:typeof args[k]==='object'?JSON.stringify(args[k]):args[k]));
      if(fn==='delete_my_account'&&uid)gone.add(uid);
      if(SETOF.has(fn))return send(res,200,skew?r.rows.map(x=>x.starts_at?{...x,...moved({starts_at:x.starts_at})}:x):r.rows);const row=r.rows[0];return send(res,200,row?moved(Object.values(row)[0]):null)}
    const t=u.pathname.match(/^\/rest\/v1\/(\w+)/);
    if(t&&req.method==='POST'){const rows=back([].concat(JSON.parse(body||'[]')));if(!rows.length)return send(res,201,[]);const cols=[...new Set(rows.flatMap(Object.keys))].filter(k=>/^\w+$/.test(k)).join(',');
      await asUser(uid,`insert into public.${t[1]}(${cols}) select ${cols} from json_populate_recordset(null::public.${t[1]},$1) on conflict do nothing`,[JSON.stringify(rows)]);return send(res,201,[])}
    if(t){if(req.method!=='GET')return send(res,201,[]);const conds=[],vals=[];for(const [k,v] of q){if(k==='select'||!/^\w+$/.test(k))continue;const [op,...rest]=v.split('.');vals.push(skew&&k==='updated_at'?new Date(Date.parse(rest.join('.'))-skew).toISOString():rest.join('.'));conds.push(`${k} ${op==='gt'?'>':'='} $${vals.length}`)}
      const r=await asUser(uid,`select * from public.${t[1]}${conds.length?' where '+conds.join(' and '):''}`,vals);return send(res,200,r.rows)}
    send(res,404,{})}catch(e){console.log('ERR',req.url,e.message);const[st,code]=CODES[e.code]||[400,e.code||'P0001'];send(res,st,{message:e.message,code})}
}).listen(PORT,function(){console.log(`mock on ${this.address().port} (${files.at(-1)})`)});
