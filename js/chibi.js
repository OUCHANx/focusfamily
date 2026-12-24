/* Focusfamily chibi characters v2 — shared by index.html and tools/charlab.html.
   Shapes come from assets/chibi.glb (tools/blender/chibi.py). The face is a texture atlas drawn here and projected
   onto the head in the shader, so eyes, brows, mouth and blush sit IN the skin (no floating spheres) and expressions
   are a number: index = eyeStyle * EXPR_N + expression. Rules: .claude/skills/stylized-character-design. */
import * as THREE from "three";

export const EXPR = {open: 0, blink: 1, focus: 2, happy: 3, calm: 4, surprised: 5, sleepy: 6}, EXPR_N = 7, EYE_STYLES = 4;   // Notion v1.0: Neutral, Smile(calm), Excited(happy), Focused, Surprised, Sleepy
export const SKIN = ["#F2BD90", "#f4c9a4", "#eebb94", "#dca27a", "#b4785a", "#f6cfae", "#8f5a43"];
export const HAIR = ["#3a2a22", "#5a3a28", "#24222c", "#7a4e30", "#a8743e", "#d8b26a", "#9a4a32", "#3a3654", "#e8e0d4", "#c86a8a"];
let HS = 1.045, LEG = .4, HWR = 1;   // read from the GLB (extras on "head": ff_hs, ff_leg, ff_hw) in readParts()
/* the hats in chibi.glb are made for a head with plain hair. How much higher and further back each one sits on every hair style (hair0 … hair12), in metres:
   measured in Blender (sh tools/blender/run.sh tools/blender/hatfit.py tools/build/chibi.glb js/chibi.js sheet.png), for my own character and for everybody else */
export const HAT_SIT = {
  beret: [[0.0, 0], [0.0, 0], [0.0, 0], [0.0, 0], [0.0, 0], [0.07, 0], [0.0, 0], [0.0, 0], [0.0, 0], [0.0, 0], [0.0, 0], [0.0, 0], [0.0, 0]],
  knit: [[0.105, 0.06], [0.0, 0.015], [0.025, 0.015], [0.0, 0], [0.0, 0.015], [0.145, 0], [0.06, 0.06], [0.065, 0], [0.01, 0.015], [0.0, 0], [0.005, 0.015], [0.0, -0.02], [0.06, 0.03]],
  straw: [[0.065, 0.06], [0.0, 0], [0.015, 0], [0.0, 0], [0.0, 0], [0.125, -0.04], [0.015, 0.045], [0.025, 0.015], [0.0, 0], [0.0, 0], [0.0, 0], [0.0, 0], [0.01, 0]],
  crown: [[0.055, 0.015], [0.0, 0], [0.0, 0], [0.0, 0], [0.0, 0], [0.14, -0.02], [0.0, 0], [0.03, 0.015], [0.0, 0], [0.0, 0], [0.0, 0], [0.005, 0], [0.0, 0]]
};
export const hatSit = (k, hair) => HAT_SIT[k]?.[hair ?? 0] || [0, 0];
export const wearScale = () => [1.08*HS*HWR, 1.18*HS, 1.1*HS];            // hats/glasses were sized for the v1 head; v2 is rounder and wider
let FW = .36*1.045, FH = .38*1.045, FC = -.035*1.045;                    // face projection window (head space, metres)
const CELL = 512, COLS = EXPR_N, ROWS = EYE_STYLES;

/* ---------- face atlas ---------- */
const atlasCache = new Map();
/* face atlas. No options: the shared 4-row atlas (all eye shapes; crowds use it with aFace).
   With options {style, eyeC, brow, mouth, cheek}: one row for that face only (your own character), cached by its settings. */
export function faceAtlas(o = null) {
  const key = o ? JSON.stringify(o) : "";
  if (atlasCache.has(key)) return atlasCache.get(key);
  const rowStyles = o ? [o.style % EYE_STYLES] : [...Array(ROWS).keys()], CL = o ? 384 : CELL;
  const c = document.createElement("canvas"); c.width = CL*COLS; c.height = CL*rowStyles.length; const g = c.getContext("2d");
  const B = 256, Z = CL/B, K = B/(2*FW), X = x => B/2 + x*K, Y = y => B/2 - (y - FC)*K;   // drawn in a 256 grid, scaled to the cell
  const BROW = [[5.4, 11, 0], [7.6, 12, 0], [3.6, 9, .012]][o?.brow | 0], MOUTH = o?.mouth | 0, CHEEK = o?.cheek | 0;
  const iris = o?.eyeC ? new THREE.Color(o.eyeC) : null, irisTop = iris ? "#" + iris.clone().multiplyScalar(.45).getHexString() : "#2a1810", irisBot = iris ? "#" + iris.getHexString() : "#503628";
  const ink = "#2b1a14", brow = "rgba(58,36,26,.92)", mouthC = "#7a3226";
  const BL = CHEEK === 2 ? "255,160,105" : "255,128,128";   // ほっぺ: 0 ピンク, 1 なし, 2 オレンジ, 3 そばかす
  const blush = (cx, cy, a) => { if (CHEEK === 1) return; if (CHEEK === 3) a *= .45;
    for (const s of [-1, 1]) { const x = X(s*.205) + cx, y = Y(-.105) + cy, gr = g.createRadialGradient(x, y, 1, x, y, 17);
    gr.addColorStop(0, `rgba(${BL},${a})`); gr.addColorStop(1, `rgba(${BL},0)`); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 21, 13, 0, 0, 7); g.fill();
    if (CHEEK === 3) { g.fillStyle = "rgba(150,90,60,.55)"; for (const [dx, dy] of [[-7, -3], [0, 2], [7, -2], [-3, 6], [4, 7]]) { g.beginPath(); g.arc(x + dx*s, y + dy, 1.6, 0, 7); g.fill() } } } };
  const brows = (cx, cy, lift, tilt) => { g.strokeStyle = brow; g.lineWidth = BROW[0]; g.lineCap = "round"; const L = BROW[1];   // まゆ: ふつう / 太め / 細め
    for (const s of [-1, 1]) { const x = X(s*.122) + cx, y = Y(.04 + lift + BROW[2]) + cy; g.beginPath(); g.moveTo(x - L, y + 2 + s*tilt); g.quadraticCurveTo(x, y - 3, x + L, y + 2 - s*tilt); g.stroke() } };
  const eye = (cx, cy, s, style, mode) => {
    // Notion spec: vertical oval, width ~10 % / height ~15 % of the head, centres ~32 % of head width apart
    const x = X(s*.112) + cx, y = Y(-.045) + cy;
    const rx = [14.6, 13.4, 12.3, 14.6][style], ry = [21.3, 19, 17.9, 21.3][style];
    g.lineCap = "round"; g.strokeStyle = ink;
    if (mode === "blink") { g.lineWidth = 5; g.beginPath(); g.moveTo(x - rx, y + 2); g.lineTo(x + rx, y + 2); g.stroke(); return }
    if (mode === "sleepy") { g.lineWidth = 5; g.beginPath(); g.arc(x, y - 6, rx*1.1, .2*Math.PI, .8*Math.PI); g.stroke(); return }
    if (mode === "calm") { g.lineWidth = 5.5; g.beginPath(); g.arc(x, y + 9, rx*1.15, 1.15*Math.PI, 1.85*Math.PI); g.stroke(); return }   // にっこり
    const sc = mode === "surprised" ? 1.2 : 1, fo = mode === "focus";
    // soft ivory white just around the iris, then a dark-brown iris and one small highlight
    
    const gr = g.createLinearGradient(0, y - ry, 0, y + ry); gr.addColorStop(0, irisTop); gr.addColorStop(1, irisBot);
    g.fillStyle = gr; g.beginPath(); g.ellipse(x + s*.5, y + (fo ? ry*.2 : ry*.04), rx*.95*sc, ry*(fo ? .85 : .95)*sc, 0, 0, 7); g.fill();
    g.fillStyle = "#fffaf2"; g.beginPath(); g.arc(x + rx*.28, y - ry*(fo ? .05 : .38), rx*.3, 0, 7); g.fill();
    if (style === 3) { g.lineWidth = 3.5; const ox = x + s*rx*.95, oy = y - ry*.7; g.beginPath(); g.moveTo(ox - s*2, oy + 2); g.lineTo(ox + s*6, oy - 4); g.stroke() }   // まつげ
    if (style === 1) { g.lineWidth = 3.5; g.beginPath(); g.arc(x, y + 3, ry*1.02, 1.2*Math.PI, 1.8*Math.PI); g.stroke() }   // やさしい: soft lid line
  };
  const nose = (cx, cy) => { const x = X(0) + cx, y = Y(-.11) + cy;   // small round warm nose
    g.fillStyle = "rgba(226,140,110,.75)"; g.beginPath(); g.ellipse(x, y, 4.2, 3.4, 0, 0, 7); g.fill() };
  const mouth = (cx, cy, mode) => {
    const x = X(0) + cx, y = Y(-.18) + cy; g.lineCap = "round"; g.strokeStyle = mouthC; g.lineWidth = 4.5;
    if (mode === "happy") { g.fillStyle = mouthC; g.beginPath(); g.moveTo(x - 19, y - 5); g.quadraticCurveTo(x, y - 1, x + 19, y - 5); g.quadraticCurveTo(x + 16, y + 19, x, y + 20); g.quadraticCurveTo(x - 16, y + 19, x - 19, y - 5); g.fill();
      g.fillStyle = "#f08a8a"; g.beginPath(); g.ellipse(x, y + 13, 9, 5.5, 0, 0, 7); g.fill(); return }
    if (mode === "focus") { g.beginPath(); g.moveTo(x - 8, y + 1); g.lineTo(x + 8, y + 1); g.stroke(); return }
    if (mode === "surprised") { g.fillStyle = mouthC; g.beginPath(); g.ellipse(x, y + 4, 8.5, 11, 0, 0, 7); g.fill(); return }
    if (mode === "sleepy") { g.beginPath(); g.moveTo(x - 6, y + 2); g.quadraticCurveTo(x, y - 1, x + 6, y + 2); g.stroke(); return }
    if (mode === "open" && MOUTH === 1) { g.beginPath(); g.moveTo(x - 11, y - 2); g.quadraticCurveTo(x - 5.5, y + 7, x, y); g.quadraticCurveTo(x + 5.5, y + 7, x + 11, y - 2); g.stroke(); return }   // ねこ口
    if (mode === "open" && MOUTH === 2) { g.fillStyle = mouthC; g.beginPath(); g.moveTo(x - 12, y - 2); g.quadraticCurveTo(x, y + 1, x + 12, y - 2); g.quadraticCurveTo(x + 9, y + 12, x, y + 12); g.quadraticCurveTo(x - 9, y + 12, x - 12, y - 2); g.fill(); return }   // にこっ
    const w = mode === "calm" ? 16 : 12; g.beginPath(); g.moveTo(x - w, y - 1); g.quadraticCurveTo(x, y + (mode === "calm" ? 9 : 6), x + w, y - 1); g.stroke();
  };
  const modes = ["open", "blink", "focus", "happy", "calm", "surprised", "sleepy"];
  for (let ri = 0; ri < rowStyles.length; ri++) for (let k = 0; k < COLS; k++) {
    const r = rowStyles[ri], cx = 0, cy = 0, m = modes[k]; g.save(); g.translate(k*CL, ri*CL); g.scale(Z, Z);
    blush(cx, cy, m === "happy" || m === "calm" ? .7 : .5);
    brows(cx, cy, m === "focus" ? -.012 : m === "surprised" ? .045 : m === "calm" || m === "happy" ? .02 : m === "sleepy" ? -.008 : 0, m === "sleepy" ? -3.5 : 0);   // focus keeps level brows: concentrating, not angry
    for (const s of [-1, 1]) eye(cx, cy, s, r, m);
    nose(cx, cy); mouth(cx, cy, m); g.restore();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.userData.rows = rowStyles.length;
  if (atlasCache.size > 12) for (const [k, v] of atlasCache) if (k) { v.dispose(); atlasCache.delete(k); break }   // the creator makes many; keep a few
  atlasCache.set(key, tex); return tex;
}
/* expression marks that float beside the head (outside the face area): sparkle, Zz, ! — drawn shapes, no text */
let markTex = null;
function marksTexture() {
  if (markTex) return markTex;
  const c = document.createElement("canvas"); c.width = 384; c.height = 128; const g = c.getContext("2d"); g.lineCap = g.lineJoin = "round";
  const star = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? r*.32 : r, a = k*Math.PI/4 - Math.PI/2; g.lineTo(x + Math.cos(a)*rr, y + Math.sin(a)*rr) } g.closePath(); g.fill() };
  star(52, 56, 40, "#ffcf4a"); star(98, 96, 20, "#ffe08a"); star(104, 30, 14, "#ffe08a");          // sparkle
  g.strokeStyle = "#5a6eaa"; g.lineWidth = 10;                                                     // Zz
  for (const [x, y, z] of [[150, 52, 46], [214, 22, 28]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + z, y); g.lineTo(x, y + z); g.lineTo(x + z, y + z); g.stroke() }
  g.fillStyle = "#e0583a"; g.beginPath(); g.roundRect(304, 12, 26, 72, 13); g.fill(); g.beginPath(); g.arc(317, 106, 14, 0, 7); g.fill();   // !
  markTex = new THREE.CanvasTexture(c); markTex.colorSpace = THREE.SRGBColorSpace; return markTex;
}
const MARKS = {sparkle: 0, zz: 1, bang: 2};
function makeMark() {
  const tex = marksTexture().clone(); tex.repeat.set(1/3, 1); tex.needsUpdate = true;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false})); sp.scale.set(.42, .42, 1); sp.visible = false; sp.renderOrder = 3;
  return sp;
}
export const EXPR_MARK = ["", "", "", "sparkle", "", "bang", "zz"];   // by expression index (open, blink, focus, happy, calm, surprised, sleepy)
export const faceIndex = (style, expr) => (style % ROWS)*COLS + (expr % COLS);

/* ---------- head: projected face coordinates (u, v, front weight) ---------- */
export function prepHead(geo) {
  if (geo.getAttribute("faceUv")) return geo;
  if (!geo.getAttribute("normal")) geo.computeVertexNormals();
  const p = geo.getAttribute("position"), n = geo.getAttribute("normal"), f = new Float32Array(p.count*3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), nz = n.getZ(i);
    f[i*3] = .5 - x/(2*FW); f[i*3 + 1] = .5 + (y - FC)/(2*FH);
    const t = Math.min(1, Math.max(0, (-nz - .12)/.3)); f[i*3 + 2] = t*t*(3 - 2*t);   // only the front of the head
  }
  geo.setAttribute("faceUv", new THREE.BufferAttribute(f, 3)); return geo;
}

/* skin material with the face drawn in. Instanced heads read the face from the per-instance attribute aFace;
   single meshes use material.userData.face.value. */
export function faceMaterial(opts = {}) {
  const m = skinMaterial(opts), face = {value: 0}, map = faceAtlas(opts.face || null), RW = map.userData.rows || ROWS;
  m.userData.face = face; m.userData.rows = RW;
  m.faceMap = map;   // so that the scene can send the picture to the graphics chip before the first frame
  m.onBeforeCompile = sh => {
    sh.uniforms.uFaceMap = {value: map}; sh.uniforms.uFace = face;
    sh.vertexShader = "attribute vec3 faceUv;\nvarying vec3 vFU;\nvarying float vFace;\nuniform float uFace;\n#ifdef USE_INSTANCING\nattribute float aFace;\n#endif\n" +
      sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvFU=faceUv;\n#ifdef USE_INSTANCING\nvFace=aFace;\n#else\nvFace=uFace;\n#endif");
    sh.fragmentShader = "uniform sampler2D uFaceMap;\nvarying vec3 vFU;\nvarying float vFace;\n" +
      sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
{float fi=floor(vFace+.5);float col=mod(fi,${COLS}.),row=floor(fi/${COLS}.);vec2 fu=clamp(vFU.xy,.005,.995);
 vec4 fc=texture2D(uFaceMap,(vec2(col,${RW - 1}.-row)+fu)/vec2(${COLS}.,${RW}.));
 float inside=step(0.,vFU.x)*step(vFU.x,1.)*step(0.,vFU.y)*step(vFU.y,1.);
 diffuseColor.rgb=mix(diffuseColor.rgb,fc.rgb,fc.a*vFU.z*inside);}`);
  };
  m.customProgramCacheKey = () => "chibi-face" + RW;
  warmFill(m, "chibi-face" + RW);
  return m;
}

function warmFill(m, key, fill = .16, rim = .1) {
  /* warm self-fill (fake subsurface) + a soft warm rim so silhouettes read against night rooms */
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>",
    `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb*${fill.toFixed(3)};\n{float rr=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);totalEmissiveRadiance += vec3(1.,.9,.82)*pow(rr,3.)*${rim.toFixed(3)};}`) };
  m.customProgramCacheKey = () => key + "-warm";
}
/* printed patterns on cloth (object space): "stripe" (socks), "stars" (small stars and moons on knit / pyjamas) */
const PATTERN = (p, c2) => { if (!p) return ""; const c = new THREE.Color(c2); const v = `vec3(${c.r.toFixed(3)},${c.g.toFixed(3)},${c.b.toFixed(3)})`;
  if (p === "stripe") return `\n{float s=step(.5,fract(vKnit.y*16.));diffuseColor.rgb=mix(diffuseColor.rgb,${v},s*.92);}`;
  return `\n{vec2 q=vec2(atan(vKnit.x,vKnit.z)*1.6,vKnit.y*8.5);vec2 i=floor(q),f=fract(q)-.5;float h=fract(sin(dot(i,vec2(12.9898,78.233)))*43758.5);`
    + `vec2 o=(vec2(fract(h*7.1),fract(h*3.7))-.5)*.4;float d=length(f-o);float star=h>.45?1.-smoothstep(.1,.14,d):0.;`
    + `float moon=h<.18?(1.-smoothstep(.17,.2,d))*smoothstep(.14,.17,length(f-o-vec2(.08,.05))):0.;diffuseColor.rgb=mix(diffuseColor.rgb,${v},max(star,moon)*.9);}`;
};
/* ---------- materials: soft, matte, warm; no metal, low specular, a warm fill so faces never go dark ---------- */
export function skinMaterial({hq = true} = {}) {
  return hq ? new THREE.MeshStandardMaterial({color: "#ffffff", roughness: .78, metalness: 0, emissive: "#3a2620", envMapIntensity: .5})
            : new THREE.MeshLambertMaterial({color: "#ffffff", emissive: "#3a2620"});
}
export function hairMaterial({hq = true} = {}) {
  if (!hq) return new THREE.MeshLambertMaterial({color: "#ffffff", emissive: "#1c1418", vertexColors: true});
  const m = new THREE.MeshStandardMaterial({color: "#ffffff", roughness: .72, metalness: 0, emissive: "#1c1418", envMapIntensity: .55, vertexColors: true}); warmFill(m, "chibi-hair", .03, .05); return m;
}
export function clothMaterial({hq = true, color = "#ffffff", pattern = null, color2 = "#F4EFE6"} = {}) {
  if (!hq) return new THREE.MeshLambertMaterial({color, emissive: "#1a1420", vertexColors: true});
  const m = new THREE.MeshStandardMaterial({color, roughness: .92, metalness: 0, emissive: "#1a1420", envMapIntensity: .45, vertexColors: true}); warmFill(m, "chibi-cloth", .06, .08);
  const prev = m.onBeforeCompile;   // soft knit ribs so the sweater doesn't read as vinyl
  m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r);
    sh.vertexShader = "varying vec3 vKnit;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvKnit=position;");
    sh.fragmentShader = "varying vec3 vKnit;\n" + sh.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n{float a=atan(vKnit.x,vKnit.z);float rib=.5+.5*sin(a*46.);float row=.5+.5*sin(vKnit.y*260.);diffuseColor.rgb*=1.-.07*rib-.025*row;}" + PATTERN(pattern, color2)) };
  m.customProgramCacheKey = () => "chibi-cloth-knit" + (pattern ? "-" + pattern + color2 : "");
  return m;
}

/* bare skin without a face (hands), and hats and glasses: the same for my own character and for everybody else */
export function handMaterial(opts = {}) { const m = skinMaterial(opts); warmFill(m, "chibi-skin"); return m; }
export function wearMaterial(k, color, {hq = true} = {}) {
  const m = k === "beret" || k === "knit" ? clothMaterial({hq, color})
    : hq ? new THREE.MeshStandardMaterial({color, roughness: k === "straw" ? .92 : .74, metalness: 0, emissive: k === "crown" ? "#3a2c0a" : "#1a1420", envMapIntensity: .45, vertexColors: true})
         : new THREE.MeshLambertMaterial({color, emissive: "#1a1420", vertexColors: true});
  if (hq && !(k === "beret" || k === "knit")) warmFill(m, "chibi-wear", .06, .08);
  m.side = THREE.DoubleSide; return m;
}

/* ---------- parts from assets/chibi.glb (three.js space: Y up, face toward -Z) ---------- */
export function readParts(gltfScene) {
  const out = {};
  let ex = {};
  gltfScene.traverse(o => { if (!o.isMesh) return; o.updateWorldMatrix(true, false); const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); out[o.name] = g; if (o.name === "head") ex = o.userData || {} });
  if (!out.head) return null;
  if (ex.ff_hs) { HS = ex.ff_hs; LEG = ex.ff_leg; HWR = (ex.ff_hw || .345)/.345; FW = .36*HS*HWR; FH = .38*HS; FC = -.035*HS }
  else { out.leg.computeBoundingBox(); LEG = -out.leg.boundingBox.min.y }
  prepHead(out.head);
  // the v1 instancing code expects a centred sleeve; keep a centred copy next to the shoulder-pivot one
  if (out.arm) { out.armPivot = out.arm; out.arm = out.arm.clone().translate(0, .166, 0) }
  for (const k in out) if (!out[k].getAttribute("color")) { const n = out[k].getAttribute("position").count; out[k].setAttribute("color", new THREE.BufferAttribute(new Float32Array(n*3).fill(1), 3)) }
  return out;
}

/* whoever sits: clothes end on the seat (its top is at SEAT_Y). Without this the hem is wider than the seat and hangs over its front edge in drops.
   The band between the belly and the hem is pressed together, so that the hem stays visible as a thin roll. One copy per shape, the original stays as it is for walking */
const SEAT_Y = .505, BELLY = .56, sits = new WeakMap();
export function onSeat(geo) {
  if (sits.has(geo)) return sits.get(geo);
  geo.computeBoundingBox(); const lo = geo.boundingBox.min.y; let g = geo;
  if (lo < SEAT_Y) { g = geo.clone(); const p = g.getAttribute("position"), q = new THREE.BufferAttribute(new Float32Array(p.count*3), 3);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); q.setXYZ(i, p.getX(i), y < BELLY ? SEAT_Y + .003 + (y - lo)/(BELLY - lo)*(BELLY - SEAT_Y - .003) : y, p.getZ(i)) }
    g.setAttribute("position", q); g.computeBoundingBox(); g.computeBoundingSphere() }
  sits.set(geo, g); return g;
}

/* ---------- a whole character as a group (walker, home desk, lab) ---------- */
/* av: {hair, hc, skin, eyes, hat, glasses, eyeC, brow, mouth, cheek, ht, bd}; colours: cloth, pants, shoes. wear: {name: {geometry, material}}
   eyeC/brow/mouth/cheek give this character its own face atlas; ht (height) and bd (build) are 0..2 with 1 = standard. */
export const HEIGHTS = [.93, 1, 1.07], BUILDS = [.9, 1, 1.13];
export function makeAvatar(parts, av = {}, {hq = true, cloth = "#82945E", pants = "#D9BF98", shoes = "#79523D", sole = "#F1E4CC", wear = {}, hairCol, skinCol, seated = false, outfit = null} = {}) {
  const O = outfit || {};
  const root = new THREE.Group(), torso = new THREE.Group(), headG = new THREE.Group(), bodyG = new THREE.Group(), S0 = {y: 0};
  root.add(torso); torso.add(bodyG); torso.add(headG); headG.position.set(0, 1.23, seated ? 0 : -.035);
  const BD = BUILDS[av.bd ?? 1] ?? 1, HT = HEIGHTS[av.ht ?? 1] ?? 1;
  bodyG.scale.set(BD, 1, 1 + (BD - 1)*.7); root.scale.setScalar(seated ? 1 + (HT - 1)*.5 : HT);   // seated: half, so desks and chairs still fit
  const FO = av.eyeC || av.brow || av.mouth || av.cheek ? {style: (av.eyes ?? 0) % EYE_STYLES, eyeC: av.eyeC || null, brow: av.brow | 0, mouth: av.mouth | 0, cheek: av.cheek | 0} : null;
  const skin = faceMaterial({hq, face: FO}); skin.color.set(skinCol || SKIN[av.skin ?? 0] || SKIN[0]);
  const hairM = hairMaterial({hq}); hairM.color.set(O.hairColor || hairCol || HAIR[av.hc ?? 0] || HAIR[0]); hairM.side = THREE.DoubleSide;
  const clothM = clothMaterial({hq, color: O.cloth || cloth, ...(O.pattern || {})}), pantsM = clothMaterial({hq, color: O.pants || pants, ...(O.pantsPattern || {})}), legM = O.legs ? clothMaterial({hq, color: O.legs, ...(O.legPattern || {})}) : O.pantsPattern ? pantsM : null, shoeM = clothMaterial({hq, color: O.shoes || shoes}), soleM = clothMaterial({hq, color: sole});
  const armM = O.sleeve ? clothMaterial({hq, color: O.sleeve}) : clothM;   // jackets with a contrast sleeve
  const mesh = (g, m, parent) => { const x = new THREE.Mesh(g, m); x.castShadow = true; parent.add(x); return x };
  const cut = k => seated && /^(body|top_|full_|bottom_)/.test(k) ? onSeat(parts[k]) : parts[k];
  mesh(cut(O.top && parts[O.top] ? O.top : "body"), clothM, bodyG);
  for (const x of O.extras || []) { if (!parts[x.part]) continue;   // outfit parts (collar, hood, helmet, bag, book…)
    const m = x.alpha ? new THREE.MeshStandardMaterial({color: x.color, roughness: .3, metalness: 0, transparent: true, opacity: x.alpha, depthWrite: false, envMapIntensity: .15})   // clear glass (visor)
                      : clothMaterial({hq, color: x.color});
    const e = mesh(cut(x.part), m, x.space === "head" ? headG : bodyG); if (x.alpha) e.renderOrder = 2 }
  const head = mesh(parts.head, skin, headG);
  const markSp = makeMark(); markSp.position.set(-.5, .42, 0); headG.add(markSp);   // beside the head, toward the viewer's right
  const hair = mesh(parts["hair" + (av.hair ?? 0)] || parts["hair" + ((av.hair ?? 0) % 4)] || parts.hair0, hairM, headG);
  for (const k of [av.hat, av.glasses]) if (k && wear[k]) mesh(wear[k].geometry, parts["wear_" + k] ? wearMaterial(k, wear[k].material.color, {hq}) : wear[k].material, headG).position.set(0, ...hatSit(k, av.hair));   // a material of its own: the one of the scene follows the round ground of the town and would sink in a preview
  const arms = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(s*.2*BD, .86, 0); pv.rotation.z = s*.27; pv.userData.rz = s*.27; torso.add(pv);
    mesh(parts.armPivot, armM, pv); const h = mesh(parts.hand, O.hands ? clothMaterial({hq, color: O.hands}) : skin, pv); h.position.y = -.35; if (s < 0) h.scale.x = -1; pv.userData.hand = h; return pv });
  const LT = LEG + .06; S0.y = seated ? 0 : LT - .4;   // hip joint height from the leg length in the GLB
  if (parts.hips && !seated) mesh((O.hips && parts[O.hips]) || parts.hips, pantsM, bodyG);
  const legs = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(s*.085*(1 + (BD - 1)*.8), LT, 0); pv.scale.set(BD, 1, BD); root.add(pv);
    mesh((O.legPart && parts[O.legPart]) || parts.leg, legM || pantsM, pv); const sh = mesh((O.shoe && parts[O.shoe]) || parts.shoe, shoeM, pv); sh.position.set(0, -LT, -.02);
    for (const x of O.shoeExtras || []) if (parts[x.part]) { const e = mesh(parts[x.part], clothMaterial({hq, color: x.color}), pv); e.position.copy(sh.position) } if (parts.sole) { const so = mesh(parts.sole, soleM, pv); so.position.copy(sh.position) } return pv });
  if (seated) for (const l of legs) l.visible = false;
  const S = {waveUntil: 0, waveFrom: 0, t: 0, walk: 0, ph: 0, blinkAt: 1.5 + Math.random()*3, blinkEnd: 0, look: 0, lookAt: 6 + Math.random()*5, lookEnd: 0, lookDir: 0, expr: EXPR.open, style: (av.eyes ?? 0) % EYE_STYLES};
  const api = {root, head, hair, headG, torso, arms, legs, skin, hairM, clothM, state: S,
    /* moving: 0..1 speed; mood: "focus" | "happy" | "calm" | null */
    tick(dt, {moving = 0, mood = null, reduced = false, quiet = false} = {}) {
      const still = reduced || quiet;   // quiet: blink only (for on-demand renderers)
      S.t += dt; const t = S.t;
      S.walk += ((moving ? 1 : 0) - S.walk)*Math.min(1, dt*10);
      if (moving) S.ph += dt*(7 + 4*moving); else S.ph *= Math.max(0, 1 - dt*6);
      const w = S.walk, sw = Math.sin(S.ph);
      for (const [i, l] of legs.entries()) l.rotation.x = (i ? -1 : 1)*sw*.62*w;
      for (const [i, a] of arms.entries()) a.rotation.x = (i ? 1 : -1)*sw*.5*w + (still ? 0 : Math.sin(t*1.7 + i)*.02*(1 - w));
      // wave hello: the right arm goes up and swings (api.wave())
      const wv = !reduced && t < S.waveUntil ? Math.min(1, (S.waveUntil - t)/.25, (t - S.waveFrom)/.25) : 0;
      arms[1].rotation.z = arms[1].userData.rz + wv*(1.55 + Math.sin(t*11)*.3); arms[1].rotation.x += wv*.55;
      const breathe = still ? 0 : Math.sin(t*2*Math.PI/3.6);
      torso.position.y = S0.y + Math.abs(Math.sin(S.ph))*.03*w + breathe*.004;
      torso.rotation.x = .07*w;                                   // lean into the walk
      torso.scale.set(1 - breathe*.004, 1 + breathe*.008, 1 - breathe*.004);
      headG.rotation.z = Math.sin(S.ph)*.04*w;                    // head sways with the steps
      headG.rotation.x = -.05*w + (mood === "focus" ? .12 : 0);
      // look around now and then while standing
      if (!still && !moving && t > S.lookAt) { S.lookDir = (Math.random() - .5)*.7; S.lookEnd = t + 1.4 + Math.random(); S.lookAt = t + 6 + Math.random()*6 }
      const tgt = t < S.lookEnd && !moving && !still ? S.lookDir : 0; S.look += (tgt - S.look)*Math.min(1, dt*4); headG.rotation.y = S.look;
      // blink: 120 ms, every 2–6 s, sometimes twice
      if (!reduced && t > S.blinkAt) { S.blinkEnd = t + .12; S.blinkAt = t + (Math.random() < .2 ? .3 : 2 + Math.random()*4) }
      const e = t < S.blinkEnd ? EXPR.blink : mood === "happy" ? EXPR.happy : mood === "focus" ? EXPR.focus : mood === "calm" ? EXPR.calm : EXPR.open;
      skin.userData.face.value = FO ? e : faceIndex(S.style, e);
      return S.blinkAt;  // when the next visible change is due (for on-demand renderers)
    },
    wave(sec = 1.6) { S.waveFrom = S.t; S.waveUntil = S.t + sec },
    /* show a mark beside the head: "sparkle" | "zz" | "bang" | null */
    mark(kind) { const k = MARKS[kind]; if (k == null) { markSp.visible = false; return } markSp.visible = true; markSp.material.map.offset.set(k/3, 0); markSp.position.x = kind === "zz" ? -.46 : -.5 },
    setColors({cloth: c, hair: h, skin: k} = {}) { if (c) clothM.color.set(c); if (h) hairM.color.set(h); if (k) skin.color.set(k) }};
  api.tick(0);
  return api;
}
