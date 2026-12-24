/* Shared by sql-test.mjs, mock-supabase.mjs and seatcheck.mjs: the list of schema files in the order the owner runs them
   (schema.sql, schema2.sql … schema12.sql, schema12b.sql …) and the stand-ins for what a Supabase project already has. */
import fs from 'fs';
export const SQL_DIR=process.env.FF_SQL_DIR||new URL('../supabase/',import.meta.url).pathname;   /* FF_SQL_DIR=/other/dir/ uses another copy of the schema files */
const key=f=>{const m=f.match(/^schema(\d*)(b?)\.sql$/);return m&&(+m[1]||1)+(m[2]?.5:0)};
/* upTo: the last file to run, for example '11', '12' or '12b' (default: all); '13-12b' = up to schema13.sql, but without schema12b.sql */
export const schemaFiles=(upTo='',dir=SQL_DIR)=>{const[to,...skip]=upTo.split('-'),last=to?key(`schema${to}.sql`):Infinity;return fs.readdirSync(dir).filter(f=>key(f)&&key(f)<=last&&!skip.includes(f.slice(6,-4))).sort((a,b)=>key(a)-key(b))};
export const sqlOf=(f,dir=SQL_DIR)=>fs.readFileSync(dir+f,'utf8');
/* roles, auth.uid(), the realtime publication, Supabase's default privileges, stand-ins for crypt/gen_salt; the operator password is "secret" */
export const boot=db=>db.exec(`create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true),'')::uuid $$; create publication supabase_realtime;
grant usage on schema public, auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
create schema extensions; grant usage on schema extensions to anon, authenticated; create function extensions.crypt(a text,b text) returns text language sql immutable as $$ select 'h:'||a $$;
create function extensions.gen_salt(a text) returns text language sql immutable as $$ select 'salt' $$;
create table public.admin_config(id int primary key,pass_hash text not null); alter table public.admin_config enable row level security; insert into public.admin_config values (1,'h:secret');`);
