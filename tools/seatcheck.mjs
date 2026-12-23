/* Compares the seats of the app (MAPS in index.html, or js/maps.js) with the seat_layout and maps rows the supabase/schema*.sql files make:
   number of seats, zone and neighbours of every seat. A difference would put two students on one chair or make the solo card protect the wrong seat.
   Usage: cd tools && node seatcheck.mjs   (exit code 1 on a difference, 3 when a schema file does not run) */
import {PGlite} from '@electric-sql/pglite';import fs from 'fs';import vm from 'vm';import {schemaFiles,sqlOf,boot} from './sql-env.mjs';
const ROOT=new URL('../',import.meta.url).pathname;
/* the app: the block from "const MAPS" to the end of "function setSeats" */
const src=['js/maps.js','index.html'].filter(f=>fs.existsSync(ROOT+f)).map(f=>fs.readFileSync(ROOT+f,'utf8')).find(s=>/const MAPS ?=/.test(s)&&/function setSeats\(/.test(s));
if(!src){console.log('FAIL: MAPS and setSeats not found in js/maps.js or index.html');process.exit(1)}
const from=src.search(/(export )?const MAPS ?=/),at=src.indexOf('function setSeats(',from),end=src.slice(at).search(/\n(export )?(setSeats\(|const zoneOf)/);
if(from<0||at<0||end<0){console.log('FAIL: the seat code in the app has moved; adjust tools/seatcheck.mjs');process.exit(1)}
const code=src.slice(from,at+end).replace(/^export /gm,'');
const app=vm.runInNewContext(`const P={map:"grand"};${code}
;const out={};for(const id in MAPS){setSeats(id);out[id]={cap:MAPS[id].cap,seats:SEATS.map(s=>({zone:s.zone,nb:[...s.nb].sort((a,b)=>a-b)}))}}JSON.stringify(out)`);
const A=JSON.parse(app);
/* the database */
const db=new PGlite();await boot(db);
/* files that do not run are the matter of sql-test.mjs; exit 3 = this check could not look */
for(const f of schemaFiles())try{await db.exec(sqlOf(f))}catch(e){console.log(`could not look: ${f} does not run (${e.message}); see node sql-test.mjs`);process.exit(3)}
const B={};for(const r of(await db.query('select id,capacity from maps')).rows)B[r.id]={cap:r.capacity,seats:[]};
for(const r of(await db.query('select map_id,seat,zone,neighbors from seat_layout order by map_id,seat')).rows)B[r.map_id].seats[r.seat]={zone:r.zone,nb:[...r.neighbors].sort((a,b)=>a-b)};
const bad=[];
for(const id of new Set([...Object.keys(A),...Object.keys(B)])){const a=A[id],b=B[id];
  if(!a||!b){bad.push(`${id}: only in the ${a?'app':'database'}`);continue}
  if(a.cap!==a.seats.length)bad.push(`${id}: the app says cap ${a.cap} but makes ${a.seats.length} seats`);
  if(a.cap!==b.cap)bad.push(`${id}: ${a.cap} seats in the app, capacity ${b.cap} in the database`);
  for(let i=0;i<Math.max(a.seats.length,b.seats.length);i++){const x=JSON.stringify(a.seats[i]),y=JSON.stringify(b.seats[i]);if(x!==y)bad.push(`${id} seat ${i}: app ${x} / database ${y}`)}
}
console.log(bad.length?`FAIL: ${bad.length} difference(s)\n`+bad.slice(0,40).join('\n'):`ok: ${Object.keys(A).length} places, ${Object.values(A).reduce((n,m)=>n+m.seats.length,0)} seats, zones and neighbours agree`);
process.exit(bad.length?1:0);
