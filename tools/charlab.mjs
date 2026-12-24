/* Pictures of the people without the app: node charlab.mjs <outdir> "view=looks&light=day" "view=desk&light=night&turn=2.6" …   (words: tools/charlab.html) SIZE=1400x600 */
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=process.argv[2]||path.join(ROOT,'tools','shots','charlab');fs.mkdirSync(OUT,{recursive:true});
const T={'.json':'application/json','.html':'text/html; charset=utf-8','.js':'text/javascript','.glb':'model/gltf-binary'},[W,H]=(process.env.SIZE||'1400x600').split('x').map(Number);
const srv=http.createServer((q,s)=>{const f=path.join(ROOT,decodeURIComponent(new URL(q.url,'http://x').pathname));if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch({executablePath:process.env.CHROME||'/opt/pw-browsers/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});let bad=0;
for(const q of process.argv.length>3?process.argv.slice(3):['view=looks&light=day','view=looks&light=night&from=10','view=desk&light=day','view=far&light=day','view=eyes','view=many']){
  const p=await b.newPage({viewport:{width:W,height:H}}),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&/THREE|shader|GL_INVALID/i.test(m.text()))errs.push(m.text().slice(0,1500))});
  await p.goto(`http://127.0.0.1:${srv.address().port}/tools/charlab.html?${q}`);try{await p.waitForFunction(()=>window.ready,null,{timeout:90000})}catch{errs.push('timeout')}
  const f=path.join(OUT,q.replace(/view=|light=/g,'').replace(/[=&:,]+/g,'-')+'.jpg');await p.locator('canvas').screenshot({path:f,type:'jpeg',quality:88});console.log(f,JSON.stringify(await p.evaluate(()=>window.result||null)),errs.join(' | '));bad+=errs.length;await p.close()}
await b.close();srv.close();process.exit(bad?1:0);
