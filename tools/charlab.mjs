/* Screenshots of the character lab: node charlab.mjs [outdir] → turn/face/lineup/hair in night and day light */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=process.argv[2]||path.join(ROOT,'tools','shots','charlab');fs.mkdirSync(OUT,{recursive:true});
const T={'.json':'application/json','.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.glb':'model/gltf-binary'};
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);const f=path.join(ROOT,u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});
const shots=(process.argv[3]||'turn:night,face:night,face:day,lineup:night,lineup:day,hair:night').split(',');
for(const sh of shots){const [view,light,extra]=sh.split(':');const p=await b.newPage({viewport:{width:1400,height:view==='face'?900:800}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto(`http://127.0.0.1:${srv.address().port}/tools/charlab.html?view=${view}&light=${light}${extra?'&'+extra:''}`);try{await p.waitForFunction(()=>window.ready,null,{timeout:30000})}catch(e){errs.push('timeout')}
  const f=path.join(OUT,`${view}-${light}${extra?'-'+extra.replace(/[=&]/g,''):''}.png`);await p.screenshot({path:f,fullPage:true});const res=await p.evaluate(()=>window.result);if(res)console.log(JSON.stringify(res));const mt=await p.evaluate(()=>window.mattes);if(mt)for(const k in mt)fs.writeFileSync(path.join(OUT,`matte-${k}.png`),Buffer.from(mt[k].split(',')[1],'base64'));console.log(f,errs.join(' | '));await p.close()}
await b.close();srv.close();
