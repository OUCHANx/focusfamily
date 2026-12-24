/* Closet skin pictures: node skinshots.mjs [preset ...] → assets/skins/<preset>.png (and none.png); with names only those. FAR=1.2 steps back for a big hat. The empty edge is cut off and the height set to 180 afterwards */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=path.join(ROOT,'assets','skins');fs.mkdirSync(OUT,{recursive:true});
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.glb':'model/gltf-binary','.json':'application/json'};
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const AVM=await import('../js/avatar.js');const b=await chromium.launch({channel:'chrome'});
const only=process.argv.slice(2);
for(const k of ['none',...Object.keys(AVM.PRESETS)].filter(k=>!only.length||only.includes(k))){const p=await b.newPage({viewport:{width:320,height:400}});
  await p.goto(`http://127.0.0.1:${srv.address().port}/tools/charlab.html?view=one&light=day${k==='none'?'':'&preset='+k}&far=${process.env.FAR||1}`);await p.waitForFunction(()=>window.ready,null,{timeout:30000});
  await p.screenshot({path:path.join(OUT,k+'.png'),omitBackground:true});await p.close();console.log(k)}
await b.close();srv.close();
