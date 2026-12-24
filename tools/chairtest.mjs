/* Chairs and hats: a chair keeps the colour of its room, a free one has a ring on the floor only while the student is choosing, everybody is made of the same matte
   materials, and every hat has a height for every hair style. My 灯り精 stands beside the books as a small matte figure, and every room has its palette card.
     node chairtest.mjs     CHROME=<path> when Chrome is not installed. Pictures in tools/shots/chairs/ */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import {serve, launch, cacheNet} from "./scenes.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(process.env.ROOT || path.join(HERE, "..")), OUT = path.join(HERE, "shots/chairs");
fs.mkdirSync(OUT, {recursive: true});
let bad = 0;
const say = (ok, what, more = "") => { if (!ok) bad++; console.log(ok ? "ok   " : "FAIL ", what, more); };
/* the tables, read from the code */
const src = fs.readFileSync(path.join(ROOT, "js/chibi.js"), "utf8"), page = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const SIT = Function("return {" + /HAT_SIT = \{([^]*?)\n\};/.exec(src)[1] + "}")(), HATS = ["beret", "knit", "straw", "crown"];
say(HATS.every(h => SIT[h]?.length === 13 && SIT[h].every(([up, back]) => up >= 0 && up < 0.2 && Math.abs(back) < 0.08)), "every hat has a place on each of the 13 hair styles");
const CHAIR = Function("return {" + /const CHAIR = \{([^]*?)\n\};/.exec(page)[1] + "}")(), rooms = ["grand", "class", "bloom", "train", "cafe", "light", "obs", "green", "wa", "roof", "night"];
say(rooms.every(r => CHAIR[r]?.length >= 3), "every room has its own chairs");
/* nobody has to tell a free chair by its colour: no seat is green or orange */
const hue = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return {green: g > r * 1.15 && g > b * 1.15}; };
say(rooms.every(r => !CHAIR[r].slice(0, 3).some(c => hue(c).green)), "no chair is green any more");

/* a palette card for every room, and no lanterns or white desks back in the two rooms that lost them */
const cards = fs.readFileSync(path.join(ROOT, "DESIGN.md"), "utf8"), body = n => page.split(`function ${n}() {`)[1].split("\n\t}\n")[0];
say(rooms.every(r => new RegExp("^\\| \\S+ `" + r + "` \\|.*#[0-9a-f]{6}.*#[0-9a-f]{6}.*#[0-9a-f]{6}.*\\|.*#[0-9a-f]{6}.*\\|.*#[0-9a-f]{6}", "m").test(cards)), "every room has a palette card in DESIGN.md");
say(!/shadeM\(|lantern/i.test(body("waRoom").replace(/no lanterns/g, "")) && !/#e8eaee|#3a6ad8/.test(body("nightRoom")), "no lanterns in the tatami room, no office colours in the night room");

const srv = await serve(ROOT, {plain: true}), b = await launch();
const ctx = await b.newContext({viewport: {width: 1280, height: 800}, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", bypassCSP: true, reducedMotion: "reduce"});
await cacheNet(ctx);
await ctx.addInitScript(() => { window.__ffTest = 1; localStorage.setItem("focusfamily.v1.prefs", JSON.stringify({nick: "テスト", onboarded: true, helloD: "2999-12-31", hintN: 9, closetOpen: true, firstDay: "2026-12-01", avatar: {hair: 5, hc: 2, skin: 0, hat: "straw", glasses: "round"}, map: "cafe", city: false, seat: -1, q: "high"})); localStorage.setItem("focusfamily.v1.sessions", JSON.stringify([{id: "o", start: Date.now() - 9e8, end: Date.now() - 9e8 + 6e4, min: 700, subj: "", subjName: "", cat: "other", memo: "", mode: 0, pauses: 0}])); });
const p = await ctx.newPage(), errs = [];
p.on("pageerror", e => errs.push(e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?ff-test#room`);
await p.waitForFunction(() => window.__ffChairs && window.__ff?.Map3D.update && window.__ffDraw.n > 1, null, {timeout: 90000}).catch(() => say(false, "scene drawn"));
/* the visit starts in the town; the classroom is open to everybody */
await p.evaluate(() => window.__ff.switchMap("class"));
await p.waitForFunction(() => window.__ffChairs().chairs > 5, null, {timeout: 90000}).catch(() => say(false, "classroom open"));
await p.waitForTimeout(1500);
const look = () => p.evaluate(async () => { window.__ff.Map3D.update(); await new Promise(r => setTimeout(r, 400)); return window.__ffChairs(); });
const a = await look();
say(!a.painted, "chairs keep the room's own colour");
say(a.free.length > 5 && a.free.length <= a.chairs && a.mine < 0, "choosing: a ring under every free chair", `${a.free.length} of ${a.chairs}`);
say(!a.rough, "people are matte (roughness 0.7 or more)", a.rough + " parts are not");
await p.screenshot({path: path.join(OUT, "choosing.png")});
/* people who study: with less motion nobody moves; otherwise everybody writes and does something else now and then, each at a time of their own, and the hands never go through the desk */
const life = await p.evaluate(() => {
	const D = window.__ffDoing, ids = [11, 5023, 77777, 123456, 9999991], kinds = {}, still = ids.every(h => new Set([0, 3e3, 41e3, 7e5].map(T => JSON.stringify(D(h, T)))).size === 1);
	let low = 9, same = 0, n = 0;
	for (let T = 0; T < 6e5; T += 250) {
		const all = ids.map(h => D(h, T, false, true));
		for (const x of all) { if (x.ev) kinds[x.ev] = 1; low = Math.min(low, x.L[1], x.R[1]); }
		n++;
		if (all.every(x => x.ev && x.ev === all[0].ev)) same++;
	}
	return {still, kinds: Object.keys(kinds).sort(), low, same: same / n};
});
say(life.still, "less motion: people at a desk hold still");
say(["nod", "page", "sip", "stretch", "think"].every(k => life.kinds.includes(k)) && life.same < 0.01, "people turn pages, think, sip, nod and stretch, not all together", life.kinds.join());
say(life.low > 0.83, "no hand sinks into the desk", life.low.toFixed(3));
const seat = a.free.at(-1);
await p.evaluate(i => window.__ff.select(i), seat);
const c = await look();
say(c.mine === seat && !c.free.includes(seat) && c.free.length === a.free.length - 1, "a chosen chair has the orange ring instead", `seat ${seat}`);
await p.screenshot({path: path.join(OUT, "chosen.png")});
say(a.hem > 0.503 && a.hem < 0.52, "clothes of whoever sits end on the seat, nothing hangs over its edge", `lowest point ${a.hem?.toFixed(3)}, seat .505`);
/* glasses: a ray from the front through the pupil and around it must not meet a rim; hats: from behind and above nothing of the hair comes through the top */
const wear = await p.evaluate(() => Object.fromEntries(["star", "round", "beret", "straw", "hair5", "hair0", "hair2", "hair6"].map(k => [k, window.__ffShape(k)])));
const cross = (P, Q, f) => f.map(t => t.map(i => P[i])).some(([a, b, c]) => {
	/* seen from the front: is the point inside the triangle? */
	const s = (u, v) => (v[0] - u[0]) * (Q[1] - u[1]) - (v[1] - u[1]) * (Q[0] - u[0]), k = [s(a, b), s(b, c), s(c, a)];
	return k.every(x => x >= 0) || k.every(x => x <= 0);
});
const tri = x => Array.from({length: x.i.length / 3}, (_, k) => x.i.slice(k * 3, k * 3 + 3));
for (const k of ["star", "round"]) {
	const f = tri(wear[k]), eye = [-1, 1].flatMap(s => [[0, 0], [0.035, 0], [-0.035, 0], [0, 0.05], [0, -0.05]].map(([x, y]) => [s * 0.12 + x, -0.045 + y]));
	say(!eye.some(q => cross(wear[k].p, q, f)), k === "star" ? "star glasses: both eyes can be seen" : "round glasses: both eyes can be seen");
}
/* over the middle of a hat its highest point must be higher than the hair below it */
const topAt = (x, up, back, hx, hz) => {
	let y = -9;
	for (const t of tri(x)) {
		const [a, b, c] = t.map(i => x.p[i]), z = hz - back, d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
		if (Math.abs(d) < 1e-9) continue;
		const u = ((b[2] - c[2]) * (hx - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, v = ((c[2] - a[2]) * (hx - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
		if (u >= 0 && v >= 0 && u + v <= 1) y = Math.max(y, u * a[1] + v * b[1] + (1 - u - v) * c[1] + up);
	}
	return y;
};
for (const h of ["beret", "straw"]) {
	const out = [];
	for (const n of [0, 2, 5, 6]) for (let x = -0.24; x <= 0.25; x += 0.06) for (let z = -0.2; z <= 0.29; z += 0.06) {
		const [up, back] = SIT[h][n], over = topAt(wear[h], up, back, x, z), under = topAt(wear["hair" + n], 0, 0, x, z);
		if (over > -1 && under > over + 0.003) out.push(`hair${n} ${x.toFixed(2)}/${z.toFixed(2)} ${(under - over).toFixed(3)}`);
	}
	say(!out.length, h + ": no hair comes through the top", out.slice(0, 4).join(", "));
}
/* a wall that is not shown has no shade on the floor either */
const feet = await p.evaluate(() => ({...window.__ff.Map3D.feet}));
say(feet.n > 20 && feet.walls >= 3 && feet.shown.slice(1, 1 + feet.walls).includes(0), "soft shade at the foot of things; the open front has none", JSON.stringify({...feet, list: feet.list.length}));
/* sit down the way a student does */
const sat = await p.evaluate(() => { const x = document.getElementById("m-go"); x.click(); return x.textContent.trim(); });
await p.waitForFunction(() => window.__ffChairs().buddy, null, {timeout: 15000}).catch(() => 0);
await p.waitForTimeout(2500);
const d = await look();
say(!!sat && !d.free.length, "seated: no rings", `"${sat}", ${d.free.length} rings`);
/* 700 minutes of study: the fourth of the nine steps (js/journey.js) */
say(d.buddy?.stage === 4 && d.buddy.pile > 0.19, "my 灯り精 stands on its own place beside the pile", JSON.stringify(d.buddy));
say(d.buddy?.shine < 0.3 && new Set(d.buddy.all).size === 9 && Math.max(...d.buddy.all) < 7000, "it is matte, every step has its own shape, none is heavy");
await p.screenshot({path: path.join(OUT, "seated.png")});
/* My Home: things stand on their shade, and it goes away with the thing */
await p.evaluate(() => { window.__ff.Map3D.setEye?.(false); window.__ff.goPlace("my"); });
await p.waitForFunction(() => window.__ffHome && window.__ff.Map3D.feet.walls === 0, null, {timeout: 60000}).catch(() => say(false, "My Home open"));
const home = await p.evaluate(() => { const M = window.__ff.Map3D, n0 = M.feet.n; window.__ffHome(0); return [n0, M.feet.n]; });
say(home[0] > 10 && home[1] < home[0], "My Home: a soft shade under every thing, renewed when one is taken away", home.join(" to "));
await p.screenshot({path: path.join(OUT, "home.png")});
/* the library: chairs stand back to back, so the hoop around the chosen one must belong to that chair and to no other */
await p.evaluate(() => window.__ff.switchMap("grand"));
await p.waitForFunction(() => window.__ffChairs().chairs > 60, null, {timeout: 90000}).catch(() => say(false, "library open"));
await p.waitForTimeout(1500);
const lib = (await look()).free, pick = lib.filter((_, i) => i % 9 === 4), got = [];
for (const i of pick) { await p.evaluate(i => window.__ff.select(i), i); got.push((await look()).mine); }
say(pick.length > 5 && pick.every((i, k) => got[k] === i), "library: the ring is on the chosen chair, not on the one behind it", `${got.join()} for ${pick.join()}`);
await p.screenshot({path: path.join(OUT, "library.png")});
say(!errs.length, "no errors on the page", errs.slice(0, 3).join(" | "));
await b.close(); srv.close();
console.log(bad ? `${bad} problem(s)` : "all good");
process.exit(bad ? 1 : 0);
