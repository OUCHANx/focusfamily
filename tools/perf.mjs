/* Does the app draw only when there is something to see, and does it give everything back? Exit 1 when a rule is broken.
     node perf.mjs              all of it (about 8 minutes)
     node perf.mjs frames       how often the town and a room are drawn: touched, left alone, dim screen, dialog, hidden, reduced motion; lost graphics context
     node perf.mjs lost         the graphics context goes away while a scene is being built and comes back: the scene must stand afterwards
     node perf.mjs bright [scene,...] the light quality is as bright as the normal one
     node perf.mjs cost [scene] triangles and draw calls of a frame, shadow pass included, averaged over the frames of a scene left alone: rooms under 500,000 / 150, town under 300,000 / 150
     node perf.mjs full         the library with 100 students
     node perf.mjs people       messages of other people: nothing for a sign of life, one picture for a change
     node perf.mjs quality      自動 / きれい / かるい, the old switch, the watchdog
     node perf.mjs pip          the small floating timer window runs by itself
     node perf.mjs rooms        20 room changes: shapes, pictures, shaders, listeners and memory stay level
     node perf.mjs load         longest blocking tasks while the town is built (first visit and return); JS=1: with the drawing itself switched off, because without a graphics
                                chip the processor paints every pixel, which no phone does
     node perf.mjs speed [town | room] pictures a second while the picture is pushed about (PHONE=1 a phone, CPU=4 a processor four times slower)
   ROOT=<other copy> measures that one (rooms and load only). Rules: docs/design/3d-budget.md */
import path from "path";
import {fileURLToPath} from "url";
import sharp from "sharp";
import {ready, still} from "./lib/app.mjs";
import * as T from "./scenes.mjs";
const ROOT = path.resolve(process.env.ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
const [what = "all", arg] = process.argv.slice(2), on = k => what === "all" || what === k;
const wait = ms => new Promise(r => setTimeout(r, ms)), srv = T.serve(ROOT, {plain: true}), at = `http://127.0.0.1:${srv.port}/index.html?ff-test#room`, b = await T.launch();
let bad = 0;
const say = (ok, name, more = "") => { if (!ok) bad++; console.log(ok ? "ok   " : "FAIL ", name, more); };
const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "shots");
const PHONE = {viewport: {width: 390, height: 664}, deviceScaleFactor: 2, isMobile: true, hasTouch: true};
async function open({prefs = {}, more = {}, ctx: c = {}, init, first = false} = {}) {
	const ctx = await b.newContext({...PHONE, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", ...c});
	await ctx.addInitScript(({prefs, more, first}) => {
		/* lets a test pretend that time went by */
		const real = performance.now.bind(performance); let add = 0;
		performance.now = () => real() + add; window.__age = ms => { add += ms; };
		window.__long = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({type: "longtask", buffered: true}); } catch (e) {}
		if (localStorage.getItem("focusfamily.v1.prefs")) return;
		const L = (k, v) => localStorage.setItem("focusfamily.v1." + k, JSON.stringify(v));
		if (!first) L("prefs", {nick: "テスト", onboarded: true, helloD: "2999-12-31", hintN: 9, firstDay: "2026-12-01", avatar: {hair: 1, hc: 3, skin: 0}, city: false, map: "cafe", seat: 3, q: "high", ...prefs});
		L("sessions", [{id: "o", start: Date.now() - 9e8, end: Date.now() - 9e8 + 6e4, min: 2000, subj: "", subjName: "", cat: "other", memo: "", mode: 0, pauses: 0}]);
		for (const k in more) L(k, more[k]);
	}, {prefs, more, first});
	if (init) await ctx.addInitScript(init);
	const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message + (process.env.STACK ? "\n" + e.stack : "")));
	await p.goto(at);
	return p;
}
const drawn = p => p.waitForFunction(() => window.__ffDraw?.by.first, null, {timeout: 120000});
const closeAll = p => p.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close()));
const touch = p => p.evaluate(() => { window.__age(1000); dispatchEvent(new PointerEvent("pointerdown")); });
/* pictures drawn in the next ms, and why */
const count = async (p, ms) => {
	const a = await p.evaluate(() => [window.__ffDraw.n, {...window.__ffDraw.by}, Date.now()]); await wait(ms);
	const z = await p.evaluate(() => [window.__ffDraw.n, {...window.__ffDraw.by}, Date.now()]), by = {};
	for (const k in z[1]) if (z[1][k] !== (a[1][k] || 0)) by[k] = z[1][k] - (a[1][k] || 0);
	return {n: z[0] - a[0], s: (z[2] - a[2]) / 1000, by, rate: +((z[0] - a[0]) / ((z[2] - a[2]) / 1000)).toFixed(1)};
};
/* On a busy computer the clothes of the people and the last pictures arrive long after the first drawing, and each is drawn. The rules below are for a room in which everything has arrived: nothing came for 3 s. It has 40 s for that, or the rule is broken as before */
const settled = async p => {
	const n = () => p.evaluate(() => ["event", "resize", "camera"].map(k => window.__ffDraw.by[k] || 0).join());
	for (let i = 0, last = "", same = 0; i < 40 && same < 3; i++) {
		const now = await n(); same = now === last ? same + 1 : 0; last = now; await wait(1000);
	}
};
const only = (c, ...r) => Object.keys(c.by).every(k => r.includes(k));
if (on("frames")) {
	/* the dim screen only exists while focusing */
	const t = Date.now(), focus = {phase: "focus", mode: 50, custom: 40, subj: "", subjName: "数学", cat: "other", memo: "", start: t, acc: 0, seg: t, pauses: 0, pausedMs: 0, leaves: 0, hb: t};
	let p = await open({more: {timer: focus}}); await drawn(p); await wait(1500); await closeAll(p); await settled(p);
	await touch(p); let c = await count(p, 4000);
	say(c.n > 3 && c.rate <= 10.5, "room, touched: at most 10 a second", JSON.stringify(c));
	await p.evaluate(() => window.__age(11000)); await wait(300); c = await count(p, 5000);
	say(c.n > 3 && c.rate <= 4.3 && only(c, "life", "event") && !(c.by.event > 1), "room, left alone 10 s: at most 4 a second", JSON.stringify(c));
	await p.evaluate(() => { window.__ff.dim(); }); await wait(1500); c = await count(p, 3000);
	say(c.n === 0, "dim screen: nothing", JSON.stringify(c));
	await p.evaluate(() => { document.getElementById("sleep").click(); }); c = await count(p, 1500);
	say(c.n > 0, "dim screen gone: drawn again", JSON.stringify(c));
	await p.evaluate(() => document.querySelector("#drawer [data-go=store]").click()); await wait(800); c = await count(p, 3000);
	say(c.n === 0, "store open: nothing", JSON.stringify(c));
	await closeAll(p); c = await count(p, 1500); say(c.n > 0, "store closed: drawn again", JSON.stringify(c));
	await p.evaluate(() => { location.hash = "#log"; }); await wait(600); c = await count(p, 2000);
	say(c.n === 0, "other page of the app: nothing", JSON.stringify(c));
	await p.evaluate(() => { location.hash = "#room"; }); c = await count(p, 1500); say(c.n > 0, "back in the room: drawn again", JSON.stringify(c));
	/* the graphics chip takes the context away: once it comes back by itself, once it does not */
	const lit = () => p.evaluate(() => new Promise(r => { const cv = document.querySelector("#stage canvas"); requestAnimationFrame(function f(k) { window.__ff.Map3D.update(); requestAnimationFrame(() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"); g.drawImage(cv, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; r(s); }); }); }));
	await p.evaluate(() => { window.__age(20000); const gl = document.querySelector("#stage canvas").getContext("webgl2"); window.__lose = gl.getExtension("WEBGL_lose_context"); window.__cv = document.querySelector("#stage canvas"); window.__lose.loseContext(); });
	await wait(1000); await p.evaluate(() => window.__lose.restoreContext()); await wait(2500);
	say(await p.evaluate(() => window.__ffDraw.by.restored === 1 && document.querySelector("#stage canvas") === window.__cv), "context lost and given back: drawn once at once, same canvas");
	await p.locator("#stage canvas").first().screenshot({path: path.join(ROOT, "tools/shots/perf-restored.png")}).catch(() => {});
	await p.evaluate(() => { window.__firsts = window.__ffDraw.by.first; window.__lose.loseContext(); });
	await p.waitForFunction(() => window.__ffDraw.by.first > window.__firsts, null, {timeout: 60000}).catch(() => {});
	say(await p.evaluate(() => document.querySelectorAll("#stage canvas:not(#mini):not(#globe)").length === 1 && document.querySelector("#stage canvas") !== window.__cv), "context lost for good: the scene is built again on a new canvas");
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
	p = await open({prefs: {city: true, seat: -1}}); await drawn(p); await wait(1500); await closeAll(p);
	await touch(p); c = await count(p, 4000); say(c.n > 3 && c.rate <= 31 && c.by.town > 0, "town, touched: at most 30 a second", JSON.stringify(c));
	await p.evaluate(() => window.__age(21000)); await wait(600); c = await count(p, 5000);
	say(c.rate <= 10.7 && only(c, "train", "event") && !(c.by.event > 1), "town, left alone 20 s: only the train, at most 10 a second", JSON.stringify(c));
	await p.evaluate(() => window.__age(40000)); await wait(800); c = await count(p, 4000);
	say(c.n === 0, "town, left alone 60 s: nothing", JSON.stringify(c));
	await touch(p); await p.evaluate(() => { const cv = document.querySelector("#stage canvas"); for (const d of [1, -1, 1]) cv.dispatchEvent(new WheelEvent("wheel", {deltaY: d * 60, bubbles: true, cancelable: true})); }); c = await count(p, 1500); say(c.n > 0, "camera moved again: drawn again", JSON.stringify(c));
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
	/* seen from the front: with 自動 the view moves on every 22 s on purpose (autoNext in js/app/scene3d.js), and that drew pictures in the middle of the count */
	for (const [name, o] of [["reduced motion", {ctx: {reducedMotion: "reduce"}, more: {cam: "front"}}], ["light quality", {prefs: {q: "low"}, more: {cam: "front"}}]]) {
		p = await open(o); await drawn(p); await wait(1500); await closeAll(p); await settled(p); c = await count(p, 11000);
		say(/* 11 s hold two or three of them, and a new minute may fall in between */ c.n >= 1 && !(c.by.rest > 3) && only(c, "rest", "event") && !(c.by.event > 1), name + ": one every 5 s", JSON.stringify(c)); await p.context().close();
	}
}
if (on("lost")) {
	/* the graphics chip takes the context away while a scene is being built (somebody opens a room and goes to another app at once) and gives it back 0.4 s later.
	   fn, n: lost inside the n-th call of that function after the start of the build, so the moment is the same on every machine */
	const arm = () => {
		window.__arm = null;
		const G = WebGL2RenderingContext.prototype;
		for (const f of ["getActiveUniform", "linkProgram", "drawElements", "texStorage2D"]) {
			const o = G[f];
			G[f] = function (...a) {
				const w = window.__arm;
				if (w && w[0] === f && this.canvas.closest("#stage") && !--w[1]) { window.__arm = null; window.__lostIn = f; const x = this.getExtension("WEBGL_lose_context"); x.loseContext(); setTimeout(() => x.restoreContext(), 400); }
				return o.apply(this, a);
			};
		}
	};
	const live = async (p, name, what) => {
		await p.waitForFunction(() => window.__lostIn, null, {timeout: 60000}).catch(() => {}); await ready(p, what).catch(e => say(false, name, e.message)); await wait(1000); await closeAll(p); await touch(p); const c = await count(p, 1500);
		const r = await p.evaluate(() => ({lostIn: window.__lostIn, canvases: document.querySelectorAll("#stage canvas:not(#mini):not(#globe)").length, loading: !!document.getElementById("loading")}));
		/* only the 3D, photographed: how different its points are (0 = one empty colour) and how bright they are */
		await p.addStyleTag({content: "body *{visibility:hidden!important}#stage canvas:not(#mini):not(#globe){visibility:visible!important}"}); await wait(300);
		const f = path.join(SHOTS, "perf-lost-" + name.replace(/\W+/g, "-") + ".png"); await p.screenshot({path: f});
		const {channels: k} = await sharp(f).removeAlpha().stats(); r.spread = Math.round(Math.max(...k.map(x => x.stdev))); r.bright = Math.round(k.reduce((a, x) => a + x.mean, 0) / 3);
		say(!!r.lostIn && c.n > 0 && r.canvases === 1 && !r.loading && r.spread > 25 && r.bright > 25, name + ": drawn again", JSON.stringify([c.n, r]));
		if (p.errs.length) say(false, "errors", p.errs.join(" | ").slice(0, 600)); await p.context().close();
	};
	const cases = [["getActiveUniform", 5], ["getActiveUniform", 90], ["linkProgram", 2], ["texStorage2D", 2], ["drawElements", 1]];
	for (const [fn, n] of cases) {
		const p = await open({prefs: {map: "grand", seat: 9}, init: `(${arm})();window.__arm=["${fn}",${n}];`});
		await live(p, `page start, lost in ${fn} ${n}`, "room:grand");
	}
	/* by the clock: town, then a room */
	for (const ms of [60, 200, 500, 1000]) {
		const p = await open({prefs: {city: true, seat: -1}, init: arm}); await drawn(p); await closeAll(p); await wait(800);
		await p.evaluate(ms => { window.__ff.switchMap("cafe"); setTimeout(() => { const x = document.querySelector("#stage canvas").getContext("webgl2").getExtension("WEBGL_lose_context"); window.__lostIn = ms; x.loseContext(); setTimeout(() => x.restoreContext(), 400); }, ms); }, ms);
		await live(p, `room opened, lost after ${ms} ms`, "room:cafe");
	}
}
if (on("bright")) for (const scene of arg && what === "bright" ? arg.split(",") : ["town", "grand", "light", "obs", "roof", "home"]) {
	/* weak phones see the light quality first: it must be as bright as the normal one, room by room (mean brightness of the picture, within 15 %) */
	const mean = {}, town = scene === "town", home = scene === "home";
	for (const q of ["high", "low"]) {
		const p = await open({prefs: {q, city: town, seat: -1, map: "grand"}, ctx: {reducedMotion: "reduce", deviceScaleFactor: 1}}); await drawn(p); await closeAll(p);
		if (!town) { await p.evaluate(k => (k === "home" ? window.__ff.goPlace("my") : window.__ff.switchMap(k)), scene); await wait(1500); await closeAll(p); }
		await p.addStyleTag({content: "body *{visibility:hidden!important}#stage canvas:not(#mini):not(#globe){visibility:visible!important}"}); await wait(500);
		const f = path.join(SHOTS, `perf-bright-${scene}-${q}.png`); await p.screenshot({path: f});
		const {channels: k} = await sharp(f).removeAlpha().stats(); mean[q] = +(0.2126 * k[0].mean + 0.7152 * k[1].mean + 0.0722 * k[2].mean).toFixed(1); await p.context().close();
	}
	say(Math.abs(mean.low / mean.high - 1) < 0.15, scene + ": light quality as bright as the normal one", JSON.stringify(mean));
}
if (on("cost")) for (const scene of arg && what === "cost" ? [arg] : ["town", "grand", "grand-seat", "class", "class-seat", "cafe-seat"]) {
	const [k, seat] = scene.split("-"), town = k === "town";
	const p = await open({prefs: town ? {city: true, seat: -1} : {map: k, seat: seat ? 9 : -1}, ctx: {viewport: {width: 1280, height: 800}, deviceScaleFactor: 1, isMobile: false, hasTouch: false}, init: () => {
		const G = WebGL2RenderingContext.prototype; window.__c = [0, 0];
		for (const [f, n, i] of [["drawElements", 1, 0], ["drawArrays", 2, 0], ["drawElementsInstanced", 1, 4], ["drawArraysInstanced", 2, 3]]) { const o = G[f]; G[f] = function (...a) { window.__c[0]++; if (a[0] === 4) window.__c[1] += (a[n] / 3) * (i ? a[i] : 1); return o.apply(this, a); }; }
	}});
	await drawn(p); await wait(1500); await closeAll(p); if (seat) await p.evaluate(() => window.__ff.Map3D.setEye(true));
	/* without a seat the app opens in the town: walk in */
	else if (!town) await p.evaluate(k => window.__ff.switchMap(k), k);
	await ready(p, town ? "town" : "room:" + k); await still(p); await p.evaluate(ms => window.__age(ms), town ? 21000 : 11000); await wait(800);
	const look = () => p.evaluate(() => [...window.__c, window.__ffDraw.n]), a = await look(); await wait(8000); const z = await look(), n = z[2] - a[2], calls = Math.round((z[0] - a[0]) / n), tris = Math.round((z[1] - a[1]) / n);
	say(n > 3 && calls < 150 && tris < (town ? 300000 : 500000), scene + ": one frame, left alone", `${tris.toLocaleString("en-US")} triangles, ${calls} draw calls (average of ${n})`);
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
}
if (on("full")) for (const seat of [false, true]) {
	/* the big library with 100 students, from above and from my chair */
	const p = await open({prefs: {map: "grand", seat: seat ? 9 : -1}, ctx: {viewport: {width: 1280, height: 800}, deviceScaleFactor: 1, isMobile: false, hasTouch: false}, init: () => {
		const G = WebGL2RenderingContext.prototype; window.__c = [0, 0]; window.__ffTest = 1;
		for (const [f, n, i] of [["drawElements", 1, 0], ["drawArrays", 2, 0], ["drawElementsInstanced", 1, 4], ["drawArraysInstanced", 2, 3]]) { const o = G[f]; G[f] = function (...a) { window.__c[0]++; if (a[0] === 4) window.__c[1] += (a[n] / 3) * (i ? a[i] : 1); return o.apply(this, a); }; }
	}});
	await drawn(p); await wait(1500); await closeAll(p); if (seat) await p.evaluate(() => window.__ff.Map3D.setEye(true)); else await p.evaluate(() => window.__ff.switchMap("grand"));
	await ready(p, "room:grand"); await still(p);
	const send = () => p.evaluate(() => { const c = (window.__ch ||= new BroadcastChannel("focusfamily-grand-1")), T = ["数学", "英語", "国語", "理科"]; for (let i = 0; i < 100; i++) if (i !== 9) c.postMessage({id: "full" + i * 7919, name: "生徒" + i, color: ["#3b4a7a", "#4e97e0", "#e4584f", "#f0b255"][i % 4], seat: i, solo: false, phase: i % 9 ? "focus" : "break", task: T[i % 4], since: Date.now() - i * 6e4, cc: "JP", ts: Date.now()}); });
	await send(); await wait(5000); await send(); await wait(2000);
	const n = await p.evaluate(() => window.__ff.Map3D.seatInfo().occ.filter(Boolean).length), one = await p.evaluate(async () => { await new Promise(r => setTimeout(r, 400)); const a = [...window.__c, window.__ffDraw.n]; await new Promise(r => setTimeout(r, 9000)); return [window.__c, a, window.__ffDraw.n].flat(); }), f = one[5] - one[4], calls = Math.round((one[0] - one[2]) / f), tris = Math.round((one[1] - one[3]) / f);
	await p.screenshot({path: path.join(SHOTS, "full" + (seat ? "-seat" : "") + ".png")});
	const w = await p.evaluate(() => window.__ffChairs().people);
	say(w && w.places > (seat ? 20 : 90) && w.places >= w.drawn - 1, "everybody sits in a place of their own", JSON.stringify(w));
	say(n > 90 && calls < 200 && tris < 900000, `the library with ${n} students${seat ? ", from my chair" : ""}: one frame`, `${tris.toLocaleString("en-US")} triangles, ${calls} draw calls (average of ${f})`);
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
}
if (on("people")) {
	const p = await open({ctx: {reducedMotion: "reduce"}}); await drawn(p); await wait(1500); await closeAll(p);
	const send = (n, o = {}) => p.evaluate(([n, o]) => { const c = (window.__ch ||= new BroadcastChannel("focusfamily-cafe-1")); for (let i = 0; i < n; i++) c.postMessage({id: "u" + (o.id || 1), name: "あおい", color: "#3b4a7a", seat: 7, solo: false, phase: "focus", task: "数学", since: 1, cc: "JP", ts: Date.now(), ...o}); }, [n, o]);
	await send(1); await wait(1600); let c;
	const work = async f => { await p.evaluate(() => { window.__muts = 0; window.__ob?.disconnect(); (window.__ob = new MutationObserver(m => (window.__muts += m.length))).observe(document.getElementById("v-room"), {subtree: true, childList: true, characterData: true}); }); const k = count(p, 2600); await f(); const r = await k; r.muts = await p.evaluate(() => window.__muts); return r; };
	c = await work(() => send(20)); say(!c.by.event && !c.muts, "20 signs of life: nothing drawn, nothing written", JSON.stringify(c));
	c = await work(async () => { for (let k = 0; k < 10; k++) { await send(1, {phase: k % 2 ? "focus" : "break"}); await wait(100); } await send(1, {phase: "break"}); }); say(c.by.event >= 1 && c.by.event <= 3, "10 changes in a second: at most once a second", JSON.stringify(c));
	say(await p.evaluate(() => window.__ff.Map3D.seatInfo().occ.some(o => o?.id === "u1" && o.phase === "break")), "the last state is shown");
	c = await work(() => p.evaluate(() => { document.getElementById("drawer").hidden = document.getElementById("places").hidden = false; })); say(await p.evaluate(() => document.querySelectorAll("#people button").length > 0 && document.querySelectorAll("#grids button").length > 0), "the lists in the drawer are filled when it opens");
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
}
if (on("quality")) {
	const dev = (mem, cores, ua) => `Object.defineProperty(Navigator.prototype,"deviceMemory",{get:()=>${mem},configurable:true});Object.defineProperty(Navigator.prototype,"hardwareConcurrency",{get:()=>${cores}});` + (ua ? `Object.defineProperty(Navigator.prototype,"userAgent",{get:()=>"${ua}"});` : "");
	const CASES = [["old switch on becomes かるい", {q: null, lp: true}, dev(8, 8), "low", true], ["old switch off becomes 自動", {q: null, lp: false}, dev(8, 8), "auto", false], ["自動, 4 GB: light", {q: "auto"}, dev(4, 8), "auto", true], ["自動, 4 cores and a small screen: light", {q: "auto"}, dev(8, 4), "auto", true], ["自動, iPhone (hides its cores): not light", {q: "auto"}, dev("undefined", 4, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), "auto", false], ["きれい on a weak phone stays", {q: "high"}, dev(2, 2), "high", false]];
	for (const [name, prefs, init, q, low] of CASES) {
		const p = await open({prefs, init}); await p.waitForFunction(() => window.__ff?.Quality);
		const r = await p.evaluate(() => { location.hash = "#prefs"; return [window.__ff.Quality.low(), document.getElementById("quality")]; }).catch(e => [String(e)]); await wait(400);
		const v = await p.evaluate(() => document.getElementById("quality").value); say(r[0] === low && v === q, name, JSON.stringify([r[0], v])); await p.context().close();
	}
	const p = await open({prefs: {q: "auto"}, init: dev(8, 8)}); await drawn(p);
	/* fed by hand: fast frames, a slow second, then slow for good; it must go down in steps and never up */
	const r = await p.evaluate(() => { const Q = window.__ff.Quality; Q.down = 0; Q.fresh(true); const out = []; let t = 1; const run = (ms, n) => { for (let i = 0; i < n; i++) Q.sample(ms, (t += 100)); out.push(Q.down); }; run(16, 20); run(80, 8); run(16, 30); for (let k = 0; k < 5; k++) run(80, 36); run(16, 100); return out; });
	say(r[0] === 0 && r[1] === 0 && r[2] === 0 && r[3] === 1 && r[4] === 2 && r.at(-1) === 4 && r.every((x, i) => !i || x >= r[i - 1]), "watchdog: down one step per 3 slow seconds, never up", r.join(" "));
	const f = await p.evaluate(() => { const Q = window.__ff.Quality; Q.down = 0; Q.fresh(true); for (let i = 0; i < 14; i++) Q.sample(60, i * 100); return [Q.down, Q.low()]; });
	say(f[0] === 4 && f[1] === true, "first ten frames slow: everything off now, light from the next scene on", f.join(" ")); await wait(1500);
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
}
if (on("quality")) {
	/* the smooth look: 2 pixels a point while a session runs (few pictures a second then), 1.5 otherwise; the creator's stage is given back when it closes */
	const n = Date.now(), timer = {phase: "focus", mode: 50, custom: 40, subj: "", subjName: "数学", cat: "other", memo: "", start: n, acc: 0, seg: n, pauses: 0, pausedMs: 0, leaves: 0, hb: n}, width = p => p.evaluate(() => document.querySelector("#stage canvas").width / document.querySelector("#stage canvas").clientWidth);
	for (const [name, more, want] of [["session running", {timer}, 2], ["no session", {}, 1.5]]) { const p = await open({prefs: {look: "clear"}, more}); await drawn(p); await wait(500); const r = await width(p); say(Math.abs(r - want) < 0.01, "smooth look, " + name + ": pixels per point", String(r)); await p.context().close(); }
	const p = await open({init: () => { const G = WebGL2RenderingContext.prototype, c = G.clear; window.__clears = new Map(); G.clear = function (...a) { if (!this.canvas.closest("#stage")) window.__clears.set(this, (window.__clears.get(this) || 0) + 1); return c.apply(this, a); }; }}); await drawn(p); await closeAll(p);
	await p.evaluate(() => document.getElementById("b-cc").click()); await p.waitForSelector("canvas.ccp3", {timeout: 30000}); await wait(2000);
	const sum = () => p.evaluate(() => [...window.__clears.values()].reduce((a, b) => a + b, 0)), a = await sum(); await wait(3000); const z = await sum(), w = await p.evaluate(() => { const c = document.querySelector("canvas.ccp3"); return c.width / 400; });
	say(z > a && (z - a) / 3 <= 31 && w <= 1.5, "creator: at most 30 pictures a second, 1.5 pixels a point", `${((z - a) / 3).toFixed(1)} a second, ${w}`);
	await closeAll(p); await wait(800); say(await p.evaluate(() => !document.querySelector("canvas.ccp3") && [...window.__clears.keys()].every(g => g.isContextLost())), "creator closed: its graphics context is given back");
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
}
if (on("pip")) {
	/* no browser without a window can open the real thing: a frame of the page stands in for it, and the page says it is hidden */
	const n = Date.now(), p = await open({more: {timer: {phase: "focus", mode: 25, custom: 40, subj: "", subjName: "数学", cat: "other", memo: "", start: n - 24.9 * 60e3, acc: 24.9 * 60e3, seg: n, pauses: 0, pausedMs: 0, leaves: 0, hb: n}}, prefs: {strict: true}, init: () => {
		Object.defineProperty(window, "documentPictureInPicture", {configurable: true, value: {requestWindow: async () => { const f = document.createElement("iframe"); document.body.append(f); const w = f.contentWindow; window.__pw = w; return w; }}});
		window.__hide = v => { Object.defineProperty(document, "hidden", {get: () => v, configurable: true}); document.dispatchEvent(new Event("visibilitychange")); };
	}});
	await p.waitForFunction(() => window.__ff?.pip); await p.evaluate(() => window.__ff.pip()); await wait(400);
	/* timers of the hidden page do not run at all: the strictest browser */
	await p.evaluate(() => { window.__hide(true); const T = () => JSON.parse(localStorage.getItem("focusfamily.v1.timer")); window.__T = T; const top = setTimeout(() => {}, 0); for (let i = 0; i <= top + 50; i++) { clearTimeout(i); clearInterval(i); } });
	const a = await p.evaluate(() => window.__pw.document.querySelector("b").textContent); await wait(2200); const z = await p.evaluate(() => window.__pw.document.querySelector("b").textContent);
	say(a !== z && /^\d+:\d\d$/.test(z), "the clock in the window runs while the page is hidden", a + " -> " + z);
	const d = await p.evaluate(() => { const D = Date.now; Date.now = () => D() + 20000; return new Promise(r => window.__pw.setTimeout(() => r({phase: window.__T().phase, sess: JSON.parse(localStorage.getItem("focusfamily.v1.sessions")).slice(-1)[0]}), 2500)); });
	say(d.phase !== "focus" && d.sess.min === 25 && !d.sess.leaves, "it ends the session at its time, nothing counted as away (strict mode on)", JSON.stringify([d.phase, d.sess.min, d.sess.leaves]));
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
}
if (on("rooms")) {
	const p = await open({prefs: {city: true, seat: -1}, ctx: {viewport: {width: 360, height: 480}, deviceScaleFactor: 1}, init: () => { const g = HTMLCanvasElement.prototype.getContext; window.__ctx = 0; const seen = new WeakSet(); HTMLCanvasElement.prototype.getContext = function (k, ...a) { const c = g.call(this, k, ...a); if (/webgl/.test(k) && !seen.has(this)) { seen.add(this); window.__ctx++; } return c; }; }});
	await p.waitForFunction(() => window.__ff?.Map3D.update, null, {timeout: 120000}); await wait(3000); await closeAll(p);
	const cdp = await p.context().newCDPSession(p); await cdp.send("Performance.enable");
	const look = async () => { await wait(1500); for (let i = 0; i < 3; i++) await cdp.send("HeapProfiler.collectGarbage"); const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(x => [x.name, x.value])); return {...(await p.evaluate(() => ({...window.__ffDraw?.gl?.(), contexts: window.__ctx}))), listeners: m.JSEventListeners, nodes: m.Nodes, heapMB: +(m.JSHeapUsedSize / 1e6).toFixed(1)}; };
	const list = (arg || "cafe,town,class,town,grand,home,town,light,obs,town").split(","), go = async k => { await p.evaluate(k => (k === "town" ? window.__ff.goPlace("city") : k === "home" ? window.__ff.goPlace("my") : window.__ff.switchMap(k)), k); await wait(400); };
	const out = []; out.push(await look());
	for (let r = 0; r < 3; r++) { for (const k of list) await go(k); out.push(await look()); console.log("     after", (r + 1) * list.length, "changes", JSON.stringify(out.at(-1))); }
	const [, a, , z] = out;
	for (const [k, slack] of [["geometries", 3], ["textures", 3], ["programs", 3], ["contexts", 0], ["listeners", 12], ["nodes", 400]]) say(z[k] <= a[k] + slack, `20 more room changes: ${k}`, `${a[k]} -> ${z[k]}`);
	say(z.heapMB <= a.heapMB * 1.08 + 1, "20 more room changes: memory (MB)", `${a.heapMB} -> ${z.heapMB}`);
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
}
if (on("load")) for (const [name, o] of [["return visit, town", {prefs: {city: true, seat: -1}}], ["return visit, library", {prefs: {map: "grand", seat: 9}}], ["first visit", {first: true}]]) {
	const p = await open({...o, init: process.env.JS && (() => { for (const f of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) WebGL2RenderingContext.prototype[f] = () => {}; })}); const t0 = Date.now();
	await p.waitForFunction(() => (window.__ffDraw ? window.__ffDraw.by.first : !document.getElementById("loading") && document.querySelector("#stage canvas")), null, {timeout: 120000}); const t = Date.now() - t0; await wait(3000);
	const l = (await p.evaluate(() => window.__long)).map(x => x[1]).sort((x, y) => y - x);
	say(true, name, `scene after ${t} ms; ${l.length} long tasks, together ${l.reduce((x, y) => x + y, 0)} ms, longest ${l.slice(0, 6).join(", ")}`); await p.context().close();
}
if (what === "speed") {
	const p = await open({prefs: arg === "town" ? {city: true, seat: -1} : {map: arg || "grand", seat: -1}, ...(process.env.PHONE ? {} : {ctx: {viewport: {width: 1280, height: 800}, deviceScaleFactor: 1, isMobile: false, hasTouch: false}})});
	if (process.env.CPU) await (await p.context().newCDPSession(p)).send("Emulation.setCPUThrottlingRate", {rate: +process.env.CPU});
	await drawn(p); await closeAll(p); await wait(1500);
	const c = await p.evaluate(async () => { const cv = document.querySelector("#stage canvas"), n0 = window.__ffDraw.n, t0 = Date.now(); for (let i = 0; Date.now() - t0 < 4000; i++) { cv.dispatchEvent(new WheelEvent("wheel", {deltaY: i % 2 ? 1 : -1, bubbles: true, cancelable: true})); await new Promise(r => requestAnimationFrame(r)); } return {frames: window.__ffDraw.n - n0, perSecond: +((window.__ffDraw.n - n0) / ((Date.now() - t0) / 1000)).toFixed(1)}; });
	console.log(JSON.stringify(c)); await p.context().close();
}
await b.close(); srv.close();
console.log(bad ? bad + " rules broken" : "all rules kept");
process.exit(bad ? 1 : 0);
