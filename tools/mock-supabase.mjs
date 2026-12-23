/* Stand-in for Supabase on http://localhost:8790 (auth + rpc + simple selects) backed by PGlite with every supabase/schema*.sql.
   Point a copy of the site at it with config.js: window.FOCUSFAMILY_CONFIG={supabaseUrl:"http://localhost:8790",supabaseKey:"test"};
   Open two origins (localhost and 127.0.0.1) to act as two users. schema2.sql runs with stand-ins for crypt/gen_salt; the operator
   password here is "secret" (set before schema2.sql runs, which no longer overwrites an existing password). */
/* Options: MOCK_PORT=8791 (another port), FF_SQL_MAX=10 (stop after schema10.sql: a server on which the owner has not run the newer files yet).
   A function that does not exist is answered like PostgREST does: 404 with code PGRST202. */
/* tiny stand-in for Supabase (auth + PostgREST rpc/select) backed by PGlite, for local testing only */
import {PGlite} from '@electric-sql/pglite';import http from 'http';import fs from 'fs';import crypto from 'crypto';
const D=new URL('../supabase/',import.meta.url).pathname,db=new PGlite();
await db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true),'')::uuid $$; create publication supabase_realtime;`);
await db.exec(`create schema extensions; create function extensions.crypt(a text,b text) returns text language sql immutable as $$ select 'h:'||a $$; create function extensions.gen_salt(a text) returns text language sql immutable as $$ select 'salt' $$;
create table public.admin_config(id int primary key,pass_hash text not null); insert into public.admin_config values (1,'h:secret');`);
const PORT=+process.env.MOCK_PORT||8790,MAX=+process.env.FF_SQL_MAX||999;
for(const f of fs.readdirSync(D).filter(f=>/^schema\d*\.sql$/.test(f)&&(+f.match(/\d+/)?.[0]||0)<=MAX).sort((a,b)=>(+a.match(/\d+/)?.[0]||0)-(+b.match(/\d+/)?.[0]||0)))await db.exec(fs.readFileSync(D+'/'+f,'utf8'));
const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const SETOF=new Set(['list_friends','take_gifts','room_messages_since','friends_month','list_plans','my_groups','find_groups']);
const send=(res,code,body)=>{res.writeHead(code,{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'});res.end(body===undefined?'':JSON.stringify(body))};
let queue=Promise.resolve();   /* one request at a time: auth.uid() is a setting of the one shared connection */
http.createServer(async(req,res)=>{if(req.method==='OPTIONS')return send(res,204);
  let body='';for await(const c of req)body+=c;const u=new URL(req.url,'http://x');
  const tok=(req.headers.authorization||'').split(' ')[1]||'';let uid='';try{uid=JSON.parse(Buffer.from(tok.split('.')[1]||'','base64url')).sub||''}catch(e){}
  let done;const turn=queue;queue=new Promise(r=>done=r);await turn;
  try{
    if(u.pathname==='/auth/v1/signup'){const id=crypto.randomUUID();await db.query('insert into auth.users values ($1)',[id]);const exp=Math.floor(Date.now()/1000)+3600;
      const at=b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:id,role:'authenticated',exp,aud:'authenticated',is_anonymous:true})+'.sig';
      return send(res,200,{access_token:at,token_type:'bearer',expires_in:3600,expires_at:exp,refresh_token:'r'+id,user:{id,aud:'authenticated',role:'authenticated',is_anonymous:true,app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}})}
    if(u.pathname.startsWith('/auth/v1/user'))return send(res,200,{id:uid,aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}});
    if(uid)await db.query('insert into auth.users values ($1) on conflict do nothing',[uid]);console.log(req.method,decodeURIComponent(req.url).slice(0,160),uid.slice(0,6));
    await db.query(`select set_config('test.uid',$1,false)`,[uid]);
    const m=u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)/);
    if(m&&!(await db.query('select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname=$1 and p.proname=$2',['public',m[1]])).rows.length)return send(res,404,{code:'PGRST202',message:`Could not find the function public.${m[1]} in the schema cache`,details:null,hint:null});
    if(m){const fn=m[1],args=body?JSON.parse(body):{},ks=Object.keys(args);const sql=`select * from public.${fn}(${ks.map((k,i)=>`${k}=>$${i+1}`).join(',')})`;
      const r=await db.query(sql,ks.map(k=>args[k]===null||Array.isArray(args[k])?args[k]:typeof args[k]==='object'?JSON.stringify(args[k]):args[k]));
      if(SETOF.has(fn))return send(res,200,r.rows);const row=r.rows[0];return send(res,200,row?Object.values(row)[0]:null)}
    const t=u.pathname.match(/^\/rest\/v1\/(\w+)/);
    if(t){if(req.method!=='GET')return send(res,201,[]);const conds=[],vals=[];for(const [k,v] of u.searchParams){if(k==='select')continue;const [op,...rest]=v.split('.');vals.push(rest.join('.'));conds.push(`${k} ${op==='gt'?'>':'='} $${vals.length}`)}
      const r=await db.query(`select * from public.${t[1]}${conds.length?' where '+conds.join(' and '):''}`,vals);return send(res,200,r.rows)}
    send(res,404,{})}catch(e){console.log('ERR',req.url,e.message);send(res,400,{message:e.message,code:'P0001'})}finally{done()}
}).listen(PORT,()=>console.log('mock on '+PORT));
