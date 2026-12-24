/* Store thumbnails: renders every furniture item (BUILD in My Home) to assets/items/<key>.png, 3/4 view, transparent.
   node itemshots.mjs */
import {chromium} from 'playwright-core';import http from 'http';import sharp from 'sharp';import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=path.join(ROOT,'assets','items');fs.mkdirSync(OUT,{recursive:true});
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);if(u==='/config.js'){s.end('window.FOCUSFAMILY_CONFIG={};');return}const f=path.join(ROOT,u==='/'?'index.html':u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.js')?'text/javascript':'application/octet-stream'});fs.createReadStream(f).pipe(s)}).listen(0);
const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'});const p=await b.newPage({viewport:{width:900,height:700}});
await p.addInitScript(()=>{localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,avatar:{hair:0,hc:1,skin:0},city:false,mine:true,map:'grand',seat:-1}))});
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);await new Promise(r=>setTimeout(r,6000));await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.getElementById('b-home').click()});await new Promise(r=>setTimeout(r,9000));
const shots=await p.evaluate(async()=>{const T=window.__ffBuild?.THREE,B=window.__ffBuild?.BUILD;if(!T||!B)return {err:'no BUILD'};const S=256;
  const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(S,S);r.setPixelRatio(1);r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.05;
  const out={};for(const k of Object.keys(B)){const sc=new T.Scene();sc.add(new T.HemisphereLight('#fff6e8','#b89a80',2.2));const d=new T.DirectionalLight('#fff0dc',2);d.position.set(3,5,4);sc.add(d);
    const g=new T.Group();try{B[k](g)}catch(e){continue}sc.add(g);/* the pool of light on the ground is not part of the thing */g.children.filter(o=>o.material?.blending===T.AdditiveBlending&&o.geometry?.type==='PlaneGeometry').forEach(o=>g.remove(o));const bb=new T.Box3().setFromObject(g),c=bb.getCenter(new T.Vector3()),sz=bb.getSize(new T.Vector3()),R=Math.max(sz.x,sz.y,sz.z);
    const cam=new T.PerspectiveCamera(30,1,.01,100);const dir=new T.Vector3(1,.85,1.25).normalize();cam.position.copy(c).add(dir.multiplyScalar(R*2.25));cam.lookAt(c);
    r.render(sc,cam);out[k]=r.domElement.toDataURL('image/png')}return out});
if(shots.err)throw new Error(shots.err);let n=0;for(const [k,u] of Object.entries(shots)){await sharp(Buffer.from(u.split(',')[1],'base64')).png({palette:true,colours:160,effort:10,dither:.6}).toFile(path.join(OUT,k+'.png'));n++}
console.log('wrote',n);await b.close();srv.close();
