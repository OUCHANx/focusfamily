/* Focusfamily — the people who walk through the town. Used by js/app/town.js (plazaCity) and tools/folktest.mjs.
   As many figures as people really study now (24 at the most), and a few 見本 people while the town is empty: those are pale and carry their sign.
   Nobody can be recognised: a figure stands for a number, not for a person. They come out of a door, walk round the square to another house, or read on a bench.
   Where everybody is follows from the time alone, so the scheduler of the app decides how often it is drawn; nothing here asks for a picture.
   How they look comes from js/chibi.js (Crowd), like everybody in the rooms. */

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

/* flat pictures that always face the reader and never get smaller than they are drawn: [w, h] in points of the screen. For the sign 見本 */
export function signMesh(THREE, map, [w, h], most) {
  const px = {value: new THREE.Vector2(1, 1)}, mat = new THREE.MeshBasicMaterial({map, transparent: true, toneMapped: false, fog: false, depthWrite: false});
  mat.customProgramCacheKey = () => "folk-sign";
  mat.onBeforeCompile = sh => { sh.uniforms.uPx = px; sh.vertexShader = "uniform vec2 uPx;\n" + sh.vertexShader.replace("#include <begin_vertex>", "vec3 transformed=vec3(0.);").replace("#include <project_vertex>", `#include <project_vertex>\ngl_Position.xy+=position.xy*vec2(${w.toFixed(1)},${h.toFixed(1)})*uPx*gl_Position.w;\n/* the sign is as near as three steps before its owner: no wall cuts it in half */\nvec4 fr=projectionMatrix*(mvPosition+vec4(0.,0.,3.,0.));if(fr.w>.1)gl_Position.z=fr.z/fr.w*gl_Position.w;`) };
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), mat, most); m.frustumCulled = false; m.userData.noCast = true; m.renderOrder = 4; m.count = 0;
  m.userData.size = (W, H) => px.value.set(2/W, 2/H); return m;
}
