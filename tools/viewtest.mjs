/* The camera: the opening view of the town, the slow first look, my character near and far, and the rooms seen from above.
     node viewtest.mjs [town] [rooms]     CHROME=<path> when Chrome is not installed. Pictures in tools/shots/view/ */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import {serve, launch, ROOMS} from "./scenes.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, "shots/view");
fs.mkdirSync(OUT, {recursive: true});
const srv = serve(path.resolve(process.env.ROOT || path.join(HERE, "..")), {plain: true}), b = await launch(), url = `http://127.0.0.1:${srv.port}`;
const only = process.argv.slice(2), on = k => !only.length || only.includes(k);
let bad = 0;
const say = (ok, what, more = "") => { if (!ok) bad++; console.log(ok ? "ok   " : "FAIL ", what, more); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function open([width, height], motion = "no-preference", prefs = {}) {
	const touch = Math.min(width, height) < 500;
	const ctx = await b.newContext({viewport: {width, height}, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", bypassCSP: true /* serve() writes into the page */, reducedMotion: motion, hasTouch: touch, isMobile: touch});
	await ctx.addInitScript(prefs => {
		localStorage.setItem("focusfamily.v1.prefs", JSON.stringify({nick: "テスト", onboarded: true, helloD: "2999-12-31", hintN: 9, closetOpen: true, firstDay: "2026-12-01", avatar: {hair: 0, hc: 0, skin: 0}, map: "cafe", city: true, seat: -1, q: "high", ...prefs}));
		/* enough minutes that every place is open */
		localStorage.setItem("focusfamily.v1.sessions", JSON.stringify([{id: "o", start: Date.now() - 9e8, end: Date.now() - 9e8 + 6e4, min: 2000, subj: "", subjName: "", cat: "other", memo: "", mode: 0, pauses: 0}]));
	}, prefs);
	const p = await ctx.newPage(); p.errs = []; p.touch = touch;
	p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => m.type() === "error" && p.errs.push(m.text()));
	await p.goto(url + "/index.html?ff-test#room");
	await p.waitForFunction(() => window.__ff?.Map3D.view && window.__ffDraw.n > 0, null, {timeout: 90000}).catch(() => say(false, "scene drawn"));
	return p;
}
const view = p => p.evaluate(() => window.__ff.Map3D.view());
const still = p => p.waitForFunction(() => { const v = window.__ff.Map3D.view?.(); if (!v) return false; const k = v.eye.concat(v.at).map(x => x.toFixed(2)).join(), n = performance.now(); if (window.__k !== k) { window.__k = k; window.__kt = n; } return n - window.__kt > 1800; }, null, {timeout: 90000, polling: 100});
/* how far it stands from my character while walking and close by (town in js/app/scene3d.js) */
const WALK = 17, HOLD = 6.8;
/* the camera has arrived at a distance, with my character in the middle */
const at = (p, d) => p.waitForFunction(d => { const v = window.__ff.Map3D.view(); return Math.abs(v.d - d) < 0.3 && Math.hypot(v.at[0] - v.me[0], v.at[2] - v.me[1]) < 0.5; }, d, {timeout: 40000}).catch(() => {});
/* a point of the bare ground: the picture itself, no button and no house */
const ground = p => p.evaluate(() => {
	const {houses} = window.__ff.Map3D.shown();
	for (const fy of [0.62, 0.58, 0.66, 0.54, 0.5, 0.7]) for (const fx of [0.5, 0.36, 0.64, 0.22, 0.78]) {
		const x = innerWidth * fx, y = innerHeight * fy;
		if (document.elementFromPoint(x, y)?.tagName === "CANVAS" && !houses.some(h => x > h.l - 8 && x < h.r + 8 && y > h.t - 8 && y < h.b + 8)) return [x, y];
	}
	throw new Error("no bare ground in the opening view");
});
const tap = (p, x, y) => (p.touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y));
const tagOf = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.hidden || e.style.visibility === "hidden") return null; const r = e.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, b: r.bottom}; }, sel);
if (on("town")) for (const size of [[1280, 800], [390, 844], [390, 664], [844, 390]]) {
	const p = await open(size), name = size.join("x"), wide = size[0] > size[1];
	const v0 = await view(p); await wait(1200); const v1 = await view(p);
	if (size[1] !== 664) say(v1.d < v0.d - 1, `${name}: the camera comes down slowly`, `${v0.d.toFixed(0)} to ${v1.d.toFixed(0)}`);
	if (size[1] === 664) {
		/* a touch stops it where it is */
		await tap(p, ...(await ground(p))); await wait(150); const a = await view(p); await wait(700); const z = await view(p);
		say(a.d < 40 || Math.abs(a.d - z.d) < 0.01 || z.d < a.d - 20, `${name}: a touch ends the slow way`, `${a.d.toFixed(1)}, ${z.d.toFixed(1)}`);
		await p.context().close(); continue;
	}
	await still(p);
	await p.screenshot({path: path.join(OUT, `town-${name}.png`)});
	const s = await p.evaluate(() => window.__ff.Map3D.shown());
	/* wide: every house whole on the screen. Upright: the near ones (observatory, café, gate) and the fountain */
	const must = wide ? s.houses : s.houses.filter(h => ["m:cafe", "m:obs", "my"].includes(h.key)), out = must.filter(h => h.l < 0 || h.r > size[0] || h.b > size[1] || h.t < -30);
	say(must.length >= (wide ? 12 : 3) && !out.length, `${name}: ${must.length} houses are whole in the opening view`, out.map(h => h.key).join());
	say(s.middle[0] > size[0] * 0.3 && s.middle[0] < size[0] * 0.7 && s.middle[1] > size[1] * 0.3 && s.middle[1] < size[1] * 0.8, `${name}: the fountain is in the middle`, s.middle.map(Math.round).join());
	/* nearer: a tap on the ground brings the camera to my character, a tap on the name still nearer */
	if (size[1] > 500) {
		const v = await view(p);
		await tap(p, size[0] / 2, s.middle[1] + size[1] * 0.07); await at(p, WALK); await still(p);
		const w = await view(p), m1 = await p.evaluate(() => window.__ff.Map3D.shown().me), t1 = await tagOf(p, "#tags .me");
		say(w.d < v.d / 3 && Math.hypot(w.at[0] - w.me[0], w.at[2] - w.me[1]) < 1, `${name}: a tap on the ground: my character in the middle`, `d ${w.d.toFixed(0)}`);
		say(m1.h > size[1] * 0.14, `${name}: my character is ${Math.round(m1.h)} points high while walking`);
		await p.screenshot({path: path.join(OUT, `walk-${name}.png`)});
		if (!t1) say(false, `${name}: my name tag`);
		else {
			await tap(p, t1.x, t1.y); await at(p, HOLD); await still(p); await wait(400);
			const m2 = await p.evaluate(() => window.__ff.Map3D.shown().me), t2 = await tagOf(p, "#tags .me");
			await p.screenshot({path: path.join(OUT, `near-${name}.png`)});
			say(m2.h > size[1] * 0.33 && m2.t > 0 && m2.b < size[1], `${name}: a tap on my name: ${Math.round(m2.h)} points high`);
			say(t2 && Math.abs(t2.h - t1.h) < 1, `${name}: the name tag keeps its size`, t2 && `${t1.h} ${t2.h}`);
			/* it follows, at the same distance */
			await p.evaluate(() => { const M = window.__ff.Map3D; M.W.x = 0; M.W.z = 15; M.W.go(); }); await at(p, HOLD);
			const n = await view(p);
			await p.keyboard.down("ArrowRight"); await p.waitForFunction(x => Math.abs(window.__ff.Map3D.view().me[0] - x) > 1.5, n.me[0], {timeout: 20000}).catch(() => {}); await p.keyboard.up("ArrowRight"); await still(p);
			const f = await view(p);
			say(Math.hypot(f.me[0] - n.me[0], f.me[1] - n.me[1]) > 0.8 && Math.hypot(f.at[0] - f.me[0], f.at[2] - f.me[1]) < 1 && Math.abs(f.d - n.d) < 0.1, `${name}: the camera follows the walk`, `${n.me.map(Math.round)} to ${f.me.map(Math.round)}`);
			/* in front of the café the house stands between the camera and me: it looks from above */
			await p.evaluate(() => { const M = window.__ff.Map3D; M.W.x = 13; M.W.z = 22.3; M.W.go(); }); await still(p);
			const c = await view(p), deg = v => (Math.asin((v.eye[1] - v.at[1]) / v.d) * 180) / Math.PI;
			say(deg(c) > deg(f) + 10, `${name}: behind a house the camera looks from higher up`, `${deg(f).toFixed(0)} to ${deg(c).toFixed(0)} degrees`);
			await p.screenshot({path: path.join(OUT, `house-${name}.png`)});
			const t3 = await tagOf(p, "#tags .me");
			if (t3) { await tap(p, t3.x, t3.y); await at(p, WALK); say(Math.abs((await view(p)).d - w.d) < 0.5, `${name}: a second tap goes back`); }
		}
	}
	say(!p.errs.length, `${name}: no errors`, p.errs.slice(0, 2).join(" | "));
	await p.context().close();
}
if (on("town")) {
	const p = await open([1280, 800], "reduce"), a = await view(p); await wait(1500); const z = await view(p);
	say(Math.abs(a.d - z.d) < 0.01, "less motion: no slow way", `${a.d.toFixed(1)}`);
	await p.context().close();
}
if (on("rooms")) for (const size of [[1280, 800], [390, 844], [360, 640], [844, 390]]) {
	const p = await open(size), name = size.join("x"), res = [];
	for (const r of ROOMS) {
		await p.evaluate(r => (window.__was = window.__ff.Map3D.view, window.__ff.switchMap(r)), r);
		await p.waitForFunction(() => { const M = window.__ff.Map3D; return M.view && M.view !== window.__was && document.getElementById("travel").hidden; }, null, {timeout: 60000}).catch(() => say(false, `${name} ${r}: opened`));
		await wait(500); await still(p);
		if (size[0] === 390) await p.screenshot({path: path.join(OUT, `room-${r}-${name}.png`)});
		const s = await p.evaluate(() => window.__ff.Map3D.shown());
		/* the library is wider than an upright screen; there its middle is shown */
		const cut = r === "grand" && size[0] < size[1] ? s.seats.filter(q => q.x < -40 || q.x > size[0] + 40).length > s.seats.length * 0.45 : s.seats.some(q => q.x < 4 || q.x > size[0] - 4 || q.y < 4 || q.y > size[1] - 4);
		/* how much of the screen the room fills, in the direction that is tight */
		const fill = Math.max((s.room.r - s.room.l) / size[0], (s.room.b - s.room.t) / size[1]);
		if (cut || fill < 0.5) res.push(`${r}${cut ? " cut" : ""} ${fill.toFixed(2)}`);
	}
	say(!res.length, `${name}: all ${ROOMS.length} rooms fit and fill the screen`, res.join(", "));
	if (size[0] === 1280) {
		/* the night train: the landscape passes, and stands still a while after the last touch */
		await p.evaluate(() => (window.__was = window.__ff.Map3D.view, window.__ff.switchMap("train"))); await p.waitForFunction(() => window.__ff.Map3D.view && window.__ff.Map3D.view !== window.__was, null, {timeout: 60000}); await wait(1500);
		await p.mouse.move(600, 300);
		const n = () => p.evaluate(() => window.__ffDraw.by.land || 0), a = await n(); await wait(2000); const c = await n();
		say(c > a + 3, "night train: the landscape passes", `${c - a} pictures in 2 s`);
		await wait(24000);
		let d = -1; for (let k = 0; k < 8 && d !== (d = await n()); k++) await wait(3000);
		await wait(1500); say((await n()) === d, "night train: left alone, it stands");
	}
	say(!p.errs.length, `${name}: no errors`, p.errs.slice(0, 2).join(" | "));
	await p.context().close();
}
await b.close(); srv.close();
console.log(bad ? bad + " failed" : "all ok");
process.exit(bad ? 1 : 0);
