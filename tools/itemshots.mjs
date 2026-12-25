/* Store thumbnails: renders every furniture item (BUILD in My Home) to assets/items/<key>.png, 3/4 view, transparent.
   node itemshots.mjs                      all of them
   node itemshots.mjs desk gazebo          only these */
import sharp from 'sharp';import fs from 'fs';import path from 'path';import {ROOT,site,launch,ready} from './lib/app.mjs';
const OUT=path.join(ROOT,'assets','items');fs.mkdirSync(OUT,{recursive:true});
const srv=site();
const b=await launch();const p=await b.newPage({viewport:{width:900,height:700}});
await p.addInitScript(()=>{/* always at noon: in the evening the windows would shine */Date.prototype.getHours=()=>12;localStorage.setItem('focusfamily.v1.prefs',JSON.stringify({nick:'テスト',onboarded:true,helloD:'2999-12-31',hintN:9,avatar:{hair:0,hc:1,skin:0},city:false,mine:true,map:'grand',seat:-1}))});
await p.goto(`http://127.0.0.1:${srv.port}/index.html?ff-test#room`);await ready(p);await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.querySelector('#drawer [data-go=home]')?.click()});await ready(p,'home');/* the shapes of the new garden, not the plain ones that stand in when a file is missing */await p.waitForFunction(()=>window.__ffBuild?.land,null,{timeout:120000});await new Promise(r=>setTimeout(r,1500));
const shots=await p.evaluate(async()=>{const T=window.__ffBuild?.THREE,B=window.__ffBuild?.BUILD;if(!T||!B)return {err:'no BUILD'};const S=640;
  const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(S,S);r.setPixelRatio(1);r.outputColorSpace=T.SRGBColorSpace;r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.05;
  const out={};for(const k of Object.keys(B)){const sc=new T.Scene();sc.add(new T.HemisphereLight('#e6e4ff','#f3d6d2',2.7));const d=new T.DirectionalLight('#ffeed0',1.5);d.position.set(3,5,4);sc.add(d);
    const g=new T.Group();try{B[k](g)}catch(e){continue}sc.add(g);/* the pool of light on the ground is not part of the thing */g.children.filter(o=>o.userData.noCast&&o.geometry?.type==='PlaneGeometry').forEach(o=>g.remove(o));const bb=new T.Box3().setFromObject(g),c=bb.getCenter(new T.Vector3()),sz=bb.getSize(new T.Vector3()),R=sz.length();/* far enough for every shape; the empty edge is cut off below */
    const cam=new T.PerspectiveCamera(30,1,.01,100);const dir=new T.Vector3(1,.85,1.25).normalize();cam.position.copy(c).add(dir.multiplyScalar(R*1.95));cam.lookAt(c);
    r.render(sc,cam);out[k]=r.domElement.toDataURL('image/png')}return out});
if(shots.err)throw new Error(shots.err);const only=process.argv.slice(2);let n=0;for(const [k,u] of Object.entries(shots)){if(only.length&&!only.includes(k))continue;const cut=await sharp(Buffer.from(u.split(',')[1],'base64')).trim().toBuffer(),clear={r:0,g:0,b:0,alpha:0};await sharp(cut).resize(236,236,{fit:'contain',background:clear}).extend({top:10,bottom:10,left:10,right:10,background:clear}).png({palette:true,colours:160,effort:10,dither:.6}).toFile(path.join(OUT,k+'.png'));n++}
console.log('wrote',n);await b.close();srv.close();
