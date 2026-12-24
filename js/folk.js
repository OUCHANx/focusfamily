/* Focusfamily — the people who walk through the town. Used by index.html (plazaCity) and tools/folktest.mjs.
   As many figures as people really study now (24 at the most), and a few 見本 people while the town is empty: those are pale and carry their sign.
   Nobody can be recognised: a figure stands for a number, not for a person. They come out of a door, walk round the square to another house, or read on a bench.
   Where everybody is follows from the time alone, so the scheduler of the app decides how often it is drawn; nothing here asks for a picture.
   One light shape per hairstyle, drawn by instancing: legs, arms and the seat on the bench are bent in the shader. */

export const MOST = 24;
/* small random numbers that come out the same for the same seed */
const dice = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0)/4294967296;
};
/* ---------- where they walk. No three.js here: the test runs this part alone ---------- */
const PACE = 1.45, IN = .9, BENCH = 9.3, SEAT = .36, on = (a, r, side = 0) => [Math.sin(a)*r + Math.cos(a)*side, Math.cos(a)*r - Math.sin(a)*side];
/* lay: assets/plaza.json. Doors of the houses on the ring, eight benches round the fountain */
export function streets(lay) {
  const road = (lay.road[0] + lay.road[1])/2, turn = Math.PI*2;
  const doors = lay.slots.map(s => ({map: s.map, a: Math.atan2(s.x, s.z), r: Math.hypot(s.x, s.z) - s.front + .5}));
  const benches = [...Array(8)].map((_, k) => (k + .5)*turn/8);
  /* round the square on the shorter side; lane: how far from the middle of the road */
  const round = (a, b, lane) => { let d = (((b - a)%turn) + turn)%turn; if (d > Math.PI) d -= turn; const n = Math.max(1, Math.ceil(Math.abs(d)/.16)); return [...Array(n + 1)].map((_, i) => on(a + d*i/n, road + lane)) };
  const chair = (b, half) => ({a: benches[b], side: half ? SEAT : -SEAT});
  return {doors, benches, chair,
    toDoor: (from, to, lane) => [on(from.a, from.r, lane), ...round(from.a, to.a, lane), on(to.a, to.r, lane)],
    toBench: (from, c, lane) => { const g = c.a - .15; return [on(from.a, from.r, lane), ...round(from.a, g, lane), on(g, 10.6), on(c.a - .12, 8.5), on(c.a, 8.55, c.side), on(c.a, BENCH - .22, c.side)] },
    fromBench: (c, to, lane) => { const g = c.a - .15; return [on(c.a, BENCH - .22, c.side), on(c.a, 8.55, c.side), on(c.a - .12, 8.5), on(g, 10.6), ...round(g, to.a, lane), on(to.a, to.r, lane)] }};
}
class Way {
  constructor(p) { this.p = p; this.s = [0]; for (let i = 1; i < p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.len = this.s.at(-1) }
  raw(d) { d = Math.max(0, Math.min(this.len, d)); let i = 1; while (i < this.s.length - 1 && this.s[i] < d) i++; const k = (d - this.s[i - 1])/(this.s[i] - this.s[i - 1] || 1), [a, b] = [this.p[i - 1], this.p[i]]; return [a[0] + (b[0] - a[0])*k, a[1] + (b[1] - a[1])*k] }
  /* corners are walked round, not turned on the spot */
  at(d) { const e = Math.min(.8, d, this.len - d), a = this.raw(d - e), b = this.raw(d + e), m = this.raw(d); return [(a[0] + b[0] + m[0])/3, (a[1] + b[1] + m[1])/3] }
}
/* everybody who is out. weigh(map): how many study in that house now */
export function crowd(lay, {seed = 1, weigh = () => 0} = {}) {
  const S = streets(lay), all = [], taken = new Set();
  let made = 0;
  const door = (f, not) => {
    /* the few 見本 people keep apart: each has houses of its own to begin with, so that their signs do not lie on each other */
    if (f.sample && !f.home) return S.doors[(f.n*4 + seed)%S.doors.length];
    const w = S.doors.map(d => (d === not ? 0 : f.sample ? 1 : weigh(d.map) || 0)), sum = w.reduce((a, b) => a + b, 0), list = sum ? w : S.doors.map(d => (d === not ? 0 : 1));
    let r = f.rnd()*list.reduce((a, b) => a + b, 0); return S.doors[Math.max(0, list.findIndex(x => (r -= x) < 0))] };
  const seat = f => { const k0 = Math.floor(f.rnd()*16); for (let i = 0; i < 16; i++) { const k = (k0 + i*7)%16; if (!taken.has(k)) { taken.add(k); return k } } return -1 };
  const go = (f, pts, t, next) => { f.way = new Way(pts); f.t0 = t; f.t1 = t + f.way.len/f.pace; f.next = next; f.sits = false };
  const rest = (f, t, long) => { f.sits = true; f.t0 = t; f.t1 = t + long; f.next = "up" };
  const step = f => { const t = f.t1;
    if (f.next === "sit") return rest(f, t, 35 + f.rnd()*70);
    if (f.next === "up") { const k = f.chair, to = door(f); f.chair = -1; taken.delete(k); f.home = to; return go(f, S.fromBench(S.chair(k >> 1, k & 1), to, f.lane), t, "in") }
    if (f.next === "in" && f.bye) return (f.gone = true);
    if (f.next === "in") { f.way = null; f.t0 = t; f.t1 = t + 1.5 + f.rnd()*4; f.next = "out"; return }
    const from = f.home; if (f.rnd() < .35 && (f.chair = seat(f)) >= 0) return go(f, S.toBench(from, S.chair(f.chair >> 1, f.chair & 1), f.lane), t, "sit");
    f.home = door(f, from); go(f, S.toDoor(from, f.home, f.lane), t, "in") };
  const add = (sample, t, early) => { const n = made++, rnd = dice(seed*7919 + n*104729 + (sample ? 5e6 : 0)), f = {n, sample, rnd, chair: -1, pace: PACE*(.86 + rnd()*.28), lane: (rnd() - .5)*1.5, look: rnd};
    f.look = [...Array(5)].map(() => rnd()); if (sample) f.lane = [-.9, .9, 0][n%3]; f.home = door(f); f.t1 = t; f.next = "out"; all.push(f);
    /* the first ones are already on their way, some of them sit */
    if (early && (n%3 === 1) && (f.chair = seat(f)) >= 0) rest(f, t - rnd()*20, 45 + rnd()*50);
    else { step(f); if (early && f.way) { const back = (.12 + rnd()*.7)*(f.t1 - f.t0); f.t0 -= back; f.t1 -= back } } };
  return {all, streets: S,
    /* now: at once instead of through a door (first picture, reduced motion) */
    set(real, sample, t, now) { for (const [kind, want] of [[false, Math.min(MOST, real)], [true, sample]]) { const mine = all.filter(f => f.sample === kind && !f.gone);
        for (const [i, f] of mine.entries()) { f.bye = i >= want; if (f.bye && now) f.gone = true; if (f.bye && f.sits) f.t1 = Math.min(f.t1, t + 2) }
        for (let i = mine.length; i < want; i++) add(kind, t, now) }
      for (const f of all) if (f.gone && f.chair >= 0) taken.delete(f.chair);
      all.splice(0, all.length, ...all.filter(f => !f.gone)) },
    /* fills x, z, ry (looks along -Z like every character here), walk 0 or 1, ph (steps), k (size: they appear and vanish at the door), sit */
    at(t) { let gone = false;
      for (const f of all) { let n = 0; while (t >= f.t1 && !f.gone && n++ < 60) step(f); if (n > 59) f.t1 = t + 1; if (f.gone) { gone = true; continue }
        if (f.sits) { const c = S.chair(f.chair >> 1, f.chair & 1); [f.x, f.z] = on(c.a, BENCH, c.side); f.ry = c.a; f.walk = 0; f.ph = 0; f.k = 1; f.sit = Math.min(1, Math.max(0, (t - f.t0)*2), Math.max(0, (f.t1 - t)*2)); continue }
        f.sit = 0; if (!f.way) { f.k = 0; f.walk = 0; continue }
        const d = Math.max(0, (t - f.t0)*f.pace), w = f.way, [x, z] = w.at(d), a = w.raw(d - .7), b = w.raw(d + .7), end = w.len - d; f.x = x; f.z = z; f.ry = Math.atan2(a[0] - b[0], a[1] - b[1]); f.ph = d*3.9; f.walk = 1;
        /* onto the bench backwards: the last steps turn round */
        const sit = f.next === "sit" && end < .9 ? 1 - end/.9 : 0;
        if (sit) { const c = S.benches[f.chair >> 1]; let q = ((c - f.ry + Math.PI)%(2*Math.PI) + 2*Math.PI)%(2*Math.PI) - Math.PI; f.ry += q*sit }
        const small = q => Math.min(1, Math.max(0, q/IN)); f.k = Math.min(f.next === "in" ? small(end) : 1, Math.hypot(w.p[0][0], w.p[0][1]) > 18 ? small(d) : 1) }
      if (gone) all.splice(0, all.length, ...all.filter(f => !f.gone)) }};
}

/* ---------- what they look like: the proportions of our characters (docs/character/model-sheet.json) in about 1,450 triangles (24 of them: 35,000) ---------- */
const HIP = .46, CLOTH = 0, HAIR = 1, SKIN = 2, PANTS = 3, OWN = 4, STILL = 0, LEG = 1, ARM = 3, BOOK = 5;
export function figure(THREE, style) {
  const pos = [], nor = [], col = [], part = [], ix = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
  /* own: a fixed colour, for what everybody has alike; limb: what bends it; shade: darker below, like the baked shade of the others */
  const put = (g, zone, limb = STILL, m = null, own = null, shade = null) => { const p = g.attributes.position, n = g.attributes.normal, at = pos.length/3, c = own && new THREE.Color(own); if (m) nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); pos.push(v.x, v.y, v.z); const s = shade ? Math.min(1, shade[0] + (1 - shade[0])*Math.max(0, (v.y - shade[1])/(shade[2] - shade[1]))) : 1;
      col.push((c ? c.r : 1)*s, (c ? c.g : 1)*s, (c ? c.b : 1)*s); v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); part.push(zone, limb) }
    const q = g.index ? [...g.index.array] : [...Array(p.count).keys()]; for (const i of q) ix.push(at + i) };
  const M = (x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(sx, sy, sz));
  const turned = (list, n = 10) => new THREE.LatheGeometry(list.map(q => new THREE.Vector2(...q)), n), ball = (n = 10, k = 7, ...o) => new THREE.SphereGeometry(1, n, k, ...o);
  /* clothes: narrow at the neck, a soft hem */
  put(turned([[.12, .45], [.235, .47], [.245, .56], [.2, .78], [.13, .92], [.06, .95]]), CLOTH, STILL, null, null, [.72, .42, .8]);
  for (const s of [-1, 1]) {
    put(turned([[.001, .03], [.075, .035], [.088, .2], [.1, HIP + .06]], 7), PANTS, LEG + (s > 0), M(s*.092, 0, 0), null, [.8, .05, .45]);
    put(ball(7, 5), OWN, LEG + (s > 0), M(s*.095, .055, -.03, .09, .06, .13), "#79523d");
    put(turned([[.001, -.31], [.062, -.3], [.066, -.15], [.055, .02], [.001, .04]], 7), CLOTH, ARM + (s > 0), M(s*.19, .86, 0, 1, 1, 1, 0, s*.27), null, [.85, .5, .85]);
    put(ball(6, 4), SKIN, ARM + (s > 0), M(s*.283, .53, 0, .062, .062, .062));
  }
  put(ball(14, 10), SKIN, STILL, M(0, 1.23, -.02, .345, .36, .325), null, [.86, .87, 1.15]);
  /* the face, on the skin: eyes, cheeks, a small mouth */
  const dot = (x, y, rx, ry, c, lift) => { const k = Math.sqrt(Math.max(0, 1 - (x/.345)**2 - ((y - 1.23)/.36)**2)), g = new THREE.CircleGeometry(1, 9), z = -.02 - .325*k - lift; put(g, OWN, STILL, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x/.345**2, (y - 1.23)/.36**2, -k/.325).normalize()), new THREE.Vector3(rx, ry, 1)), c) };
  for (const s of [-1, 1]) { dot(s*.115, 1.19, .036, .054, "#33201a", .006); dot(s*.2, 1.11, .045, .028, "#f3a08c", .005) }
  dot(0, 1.075, .024, .011, "#8a4434", .006);
  /* hair: a cap that leaves the face free, a fringe, and what makes the style */
  const cap = ball(14, 7, 0, Math.PI*2, 0, Math.PI*.56), H = [.62, .95, 1.5], p = cap.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) < -.15 && p.getY(i) < .42) { const y = .42 + (p.getY(i) - .42)*.12; p.setXYZ(i, p.getX(i), y, p.getZ(i)*(1.0 + .03*(i%2))) }   /* lifted off the forehead */
  cap.computeVertexNormals(); put(cap, HAIR, STILL, M(0, 1.245, -.005, .385, .4, .372), null, H);
  for (const [x, w, r] of [[-.19, .1, .5], [-.06, .12, .16], [.09, .125, -.2], [.215, .09, -.55]]) put(ball(7, 5), HAIR, STILL, M(x, 1.405, -.285 + Math.abs(x)*.42, w, .115, .06, .25, r), null, H);
  for (const s of [-1, 1]) put(ball(7, 5), HAIR, STILL, M(s*.325, style === 1 ? 1.13 : 1.2, -.03, .07, style === 1 ? .25 : .17, .13), null, H);
  if (style === 0) put(ball(10, 6), HAIR, STILL, M(0, 1.13, .1, .34, .22, .27), null, H);                                        /* short */
  if (style === 1) put(turned([[.001, -.44], [.2, -.42], [.3, -.3], [.33, 0], [.25, .25]], 12), HAIR, STILL, M(0, 1.2, .06, 1.08, 1, .92), null, H);    /* long, over the shoulders (behind) */
  if (style === 2) { put(ball(10, 6), HAIR, STILL, M(0, 1.15, .1, .33, .2, .26), null, H); put(ball(9, 6), HAIR, STILL, M(0, 1.63, .1, .15, .145, .15), null, H) }   /* a bun on top */
  /* a book, open in the hands of whoever sits */
  for (const s of [-1, 1]) { put(new THREE.BoxGeometry(.2, .018, .25), OWN, BOOK, M(s*.098, .69, -.42, 1, 1, 1, .5, s*.16), "#5d8076"); put(new THREE.BoxGeometry(.18, .02, .225), OWN, BOOK, M(s*.096, .702, -.418, 1, 1, 1, .5, s*.16), "#fdf6e6") }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 2)); g.setIndex(ix); return g;
}
export const STYLES = 3;
/* one instanced shape per hairstyle. material: the plain material of the scene (it gets its colours from the instances) */
export function folkMeshes(THREE, material) {
  material.vertexColors = true; material.customProgramCacheKey = () => "folk";
  material.onBeforeCompile = sh => {
    sh.vertexShader = "attribute vec2 aPart;attribute vec3 iCloth,iHair,iSkin,iPants,iGait;\nmat2 folkTurn;float folkY;\n" + sh.vertexShader
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
{float l=aPart.y,s=mod(l,2.)<.5?1.:-1.,w=sin(iGait.x)*iGait.y*s;float a=l<.5?0.:l<2.5?mix(w*.6,1.42,iGait.z):l<4.5?mix(-w*.5,.95,iGait.z):0.;
folkY=l<2.5?${HIP.toFixed(2)}:.86;folkTurn=mat2(cos(a),sin(a),-sin(a),cos(a));objectNormal.yz=folkTurn*objectNormal.yz;}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
transformed.y-=folkY;transformed.yz=folkTurn*transformed.yz;transformed.y+=folkY;
if(aPart.y>4.5)transformed*=step(.5,iGait.z);else if(aPart.y<.5||aPart.y>2.5)transformed.y+=abs(sin(iGait.x))*.03*iGait.y;`)
      .replace("#include <color_vertex>", `#include <color_vertex>
{float z=aPart.x;vColor.rgb*=z<.5?iCloth:z<1.5?iHair:z<2.5?iSkin:z<3.5?iPants:vec3(1.);}`);
  };
  return [...Array(STYLES)].map((_, k) => { const g = figure(THREE, k), m = new THREE.InstancedMesh(g, material, MOST + 6), at = {};
    for (const n of ["iCloth", "iHair", "iSkin", "iPants", "iGait"]) g.setAttribute(n, at[n] = new THREE.InstancedBufferAttribute(new Float32Array((MOST + 6)*3), 3).setUsage(THREE.DynamicDrawUsage));
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.userData.noCast = true; m.userData.at = at; m.count = 0; return m });
}
/* flat pictures that always face the reader and never get smaller than they are drawn: [w, h] in points of the screen. For the sign 見本 */
export function signMesh(THREE, map, [w, h], most) {
  const px = {value: new THREE.Vector2(1, 1)}, mat = new THREE.MeshBasicMaterial({map, transparent: true, toneMapped: false, fog: false, depthWrite: false});
  mat.customProgramCacheKey = () => "folk-sign";
  mat.onBeforeCompile = sh => { sh.uniforms.uPx = px; sh.vertexShader = "uniform vec2 uPx;\n" + sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed=vec3(0.);").replace("#include <project_vertex>", `#include <project_vertex>\ngl_Position.xy+=position.xy*vec2(${w.toFixed(1)},${h.toFixed(1)})*uPx*gl_Position.w;\n/* the sign is as near as three steps before its owner: no wall cuts it in half */\nvec4 fr=projectionMatrix*(mvPosition+vec4(0.,0.,3.,0.));if(fr.w>.1)gl_Position.z=fr.z/fr.w*gl_Position.w;`) };
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), mat, most); m.frustumCulled = false; m.userData.noCast = true; m.renderOrder = 4; m.count = 0;
  m.userData.size = (W, H) => px.value.set(2/W, 2/H); return m;
}
