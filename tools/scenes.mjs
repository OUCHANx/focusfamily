/* The same pictures of every 3D scene, with the clock, the random numbers and the animations frozen, so that two versions of the app can be compared
   pixel by pixel. Also counts the triangles and draw calls of each frame.
     node scenes.mjs shoot <out folder> [scene ...]     ROOT=<other copy of the app> to photograph another version
                                                        PREFS='{"look":"retro"}' other settings, DPR=2 a finer screen, W=390 H=844 another size,
                                                        AT=12 another hour of the day (7 morning, 12 day, 17 evening, 19 night)
                                                        CAM=wide another camera of the seat (eye, shoulder, front, wide; auto = what a student gets), SEAT=3 another seat
     node scenes.mjs compare <folder A> <folder B>      prints how many pixels differ; writes the differences to <folder B>/diff
   Scenes: town, town-far, <room>, <room>-seat, home, cc-<n> (creator), cl-<n> (closet preview). CHROME=<path> when Chrome is not installed. */
import {chromium} from "playwright-core";
import http from "http";
import fs from "fs";
import path from "path";
import {fileURLToPath, pathToFileURL} from "url";
import * as AVM from "../js/avatar.js";
export const ROOMS = ["grand", "class", "train", "cafe", "light", "obs", "green", "wa", "roof", "bloom", "night"];
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const LOOKS = [
	{hair: 0, hc: 0, skin: 0, hat: "beret", glasses: "round"},
	{hair: 1, hc: 3, skin: 1, hat: "", glasses: "star"},
	{hair: 2, hc: 5, skin: 2, hat: "straw", glasses: ""},
	{hair: 3, hc: 8, skin: 4, hat: "knit", glasses: ""},
	{preset: "kitty"}, {preset: "orbit"}, {preset: "campus"}, {preset: "spell"}, {preset: "rainy"}, {preset: "studio"}, {preset: "sleepy"}, {preset: "forest"}, {preset: "bookworm"}, {preset: "moonlight"}
];
export const ALL = ["town", "town-far", ...ROOMS.flatMap(r => [r, r + "-seat"]), "home", ...LOOKS.map((_, i) => "cc-" + i), "cl-4", "cl-5", "cl-12"];
/* a static server that hands the page a few inner names of the app, starts it in the wanted scene and re-seeds the random numbers before the scene is built */
export function serve(ROOT, {plain = false, block = null, sent = null, more = h => h} = {}) {
	const type = {".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".css": "text/css"};
	return new Promise(res => {
		const srv = http.createServer((q, s) => {
			const u = decodeURIComponent(new URL(q.url, "http://x").pathname);
			if (u === "/config.js") return s.end("window.FOCUSFAMILY_CONFIG={};");
			const f = path.join(ROOT, u === "/" ? "index.html" : u);
			if (block?.(u) || !f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
			/* ten minutes in the browser's own cache, like GitHub Pages */
			s.writeHead(200, {"content-type": type[path.extname(f)] || "application/octet-stream", "cache-control": "max-age=600"});
			sent?.(u, f);
			if (f.endsWith("index.html") && !plain) {
				const h = fs.readFileSync(f, "utf8"), a = 'const stage = $("stage");\n\tlet renderer;', b = "if (P.seat < 0 && !P.city && !(P.mine && P.homeSit && RUN(S.phase))) {";
				for (const x of [a, b]) if (!h.includes(x)) throw Error("scenes.mjs: the app changed, not found: " + x);
				return s.end(more(h).replace(a, "window.__seed();" + a).replace(b, "window.__app={P,S,AVM,openCC,Map3D,ready:()=>buildReady,ccTab:k=>{ccTab=k}};window.__scene();\nif(false){"));
			}
			fs.createReadStream(f).pipe(s);
		}).listen(0, () => res(srv));
	});
}
/* three.js and the fonts come from the net once and are then kept in tools/shots/.net */
const NET = path.join(HERE, "shots", ".net");
export async function cacheNet(ctx, sent = null) {
	fs.mkdirSync(NET, {recursive: true});
	await ctx.route(/^https:\/\/(cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com)\//, async r => {
		const u = r.request().url(), f = path.join(NET, Buffer.from(u).toString("base64url").slice(-180));
		if (!fs.existsSync(f)) {
			const a = await r.fetch().catch(() => null);
			if (!a?.ok()) return r.abort();
			fs.writeFileSync(f + ".t", a.headers()["content-type"] || "");
			fs.writeFileSync(f, await a.body());
		}
		sent?.(u, f);
		r.fulfill({body: fs.readFileSync(f), headers: {"content-type": fs.readFileSync(f + ".t", "utf8"), "access-control-allow-origin": "*"}});
	});
}
export const launch = () => chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {channel: "chrome"});
const wait = ms => new Promise(r => setTimeout(r, ms));
export function freezeInit({scene, look, looks, sessions, prefs = {}, at = 19, cam = "auto", sit = 9}) {
	/* clock: stands still at 19:00 on a winter day in Japan (or another hour); performance.now() stays at 0 until __jump() */
	const D = Date, hour = h => D.UTC(2026, 11, 10, h - 9, 0, 0);
	let T0 = hour(at);
	/* another hour of the same day, in the running page: the scene changes its light (Map3D.hour) */
	window.__at = h => { T0 = hour(h); window.__app?.Map3D.hour?.(); };
	let V = 0;
	window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(T0); } static now() { return T0; } };
	performance.now = () => V;
	const raf = window.requestAnimationFrame.bind(window);
	const C = {calls: 0, tris: 0};
	window.__frames = [];
	window.requestAnimationFrame = f => raf(() => { const c0 = C.calls, t0 = C.tris; f(V); if (C.calls > c0) window.__frames.push([C.calls - c0, Math.round(C.tris - t0)]); });
	window.__jump = () => { V = 1e6; window.__frames.length = 0; };
	/* one fixed row of random numbers for the scene; afterwards always the same number, because timers ask for them at uncertain moments */
	let q = 1, still = false;
	window.__seed = () => { q = 20261210; still = false; };
	window.__still = () => { still = true; };
	Math.random = () => (still ? 0.5 : (q = (q * 16807) % 2147483647) / 2147483647);
	const P = WebGL2RenderingContext.prototype;
	for (const [fn, n, k] of [["drawElements", 1, 0], ["drawArrays", 2, 0], ["drawElementsInstanced", 1, 4], ["drawArraysInstanced", 2, 3]]) {
		const o = P[fn];
		P[fn] = function (...a) { C.calls++; C.tris += (a[0] === 4 ? a[n] / 3 : a[0] === 5 ? a[n] - 2 : 0) * (k ? a[k] : 1); return o.apply(this, a); };
	}
	/* memory of the pictures on the surfaces (drawn in code or from the 3D files), with their smaller copies: 4 bytes a point (2 for a picture with two numbers a point: the clouds) and a third more */
	window.__tex = 0;
	const sub = P.texSubImage2D, had = new WeakMap();
	P.texSubImage2D = function (...a) {
		const i = a.at(-1);
		if (i && i.width && !a[1]) {
			/* a picture that is drawn again (when the letters have come) stays in the same memory */
			const n = (i.width * i.height * (a.at(-3) === this.RG ? 8 : 16)) / 3, tex = a[0] === this.TEXTURE_2D && this.getParameter(this.TEXTURE_BINDING_2D);
			window.__tex += n - ((tex && had.get(tex)) || 0);
			if (tex) had.set(tex, n);
		}
		return sub.apply(this, a);
	};
	const L = (k, v) => localStorage.setItem("focusfamily.v1." + k, JSON.stringify(v));
	const kind = scene.split("-")[0], seat = scene.endsWith("-seat"), home = ["town", "home", "cc", "cl"].includes(kind);
	/* the room must be known before the page starts: the seats are laid out once, on load */
	L("prefs", {nick: "テスト", q: "high", onboarded: true, helloD: "2999-12-31", hintN: 9, closetOpen: true, firstDay: "2026-12-01", avatar: look, city: true, map: home ? "grand" : kind, seat: -1, ...prefs});
	L("cam", cam);
	if (sessions) L("sessions", [{id: "o", start: T0 - 9e8, end: T0 - 9e8 + 6e4, min: 2000, subj: "", subjName: "", cat: "other", memo: "", mode: 0, pauses: 0}]);
	/* one garden as a student would lay it out: a living room on boards beside the house, water, flowers and one small shop further away; no house touches another */
	const it = [["shelf", 6, 1], ["sofa", 7, 1], ["floorlamp", 9, 1], ["frame", 10, 1], ["rug", 7, 2], ["lowtable", 7, 3], ["armchair", 9, 3, 1], ["bed", 11, 1], ["cactus", 11, 3], ["sakura", 13, 1], ["watertower", 15, 1], ["clock", 18, 5], ["pond", 13, 6], ["bench", 10, 6], ["lamp", 9, 6], ["flower", 12, 5], ["flower", 12, 6], ["ctable", 11, 9], ["crate", 3, 8], ["flower", 4, 8], ["bush", 5, 7], ["tree", 1, 9], ["hydrant", 16, 9], ["vending", 17, 9], ["house", 16, 11], ["cafe", 1, 13]];
	L("mycity", {items: it.map(([t, x, z, r = 0], k) => ({k: k + 1, t, x, z, r})), inv: {}, akari: 300, seeded: true, starter: true, kkGift: true, nk: 40});
	window.__scene = () => {
		const {P} = window.__app, room = !home;
		P.city = !room && kind !== "home"; P.mine = kind === "home"; P.seat = seat ? sit : -1;
		if (room) P.map = kind;
	};
}
export async function shoot(b, url, scene, out) {
	const [kind, n] = scene.split("-"), phone = kind === "cc" || kind === "cl";
	const ctx = await b.newContext({viewport: phone ? {width: 390, height: 844} : {width: +process.env.W || 1280, height: +process.env.H || 800}, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", bypassCSP: true /* serve() writes into the page, so its fingerprint is no longer right */, deviceScaleFactor: phone ? 2 : +process.env.DPR || 1});
	await cacheNet(ctx);
	const L = phone ? LOOKS[+n] : LOOKS[0];
	await ctx.addInitScript(freezeInit, {scene, look: L.preset ? AVM.applyPreset(AVM.normalize({hair: 0, hc: 0, skin: 0}), L.preset) : L, sessions: true, prefs: JSON.parse(process.env.PREFS || "{}"), at: +(process.env.AT || 19), cam: process.env.CAM || "auto", sit: +(process.env.SEAT || 9)});
	const p = await ctx.newPage(), errs = [];
	p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
	await p.goto(url + "/index.html#room");
	await p.waitForFunction(() => window.__app?.ready() && (window.__still(), true), null, {timeout: 90000, polling: 50}).catch(() => errs.push("scene not ready"));
	await wait(700);
	await p.evaluate(async ({kind, n, seat}) => {
		const W = ms => new Promise(r => setTimeout(r, ms)), $ = x => document.getElementById(x), {Map3D, openCC} = window.__app;
		document.querySelectorAll("dialog[open]").forEach(d => d.close());
		if (kind === "home" || n === "far") { for (let i = 0; i < (n ? 14 : 7); i++) $("stage").querySelector("canvas").dispatchEvent(new WheelEvent("wheel", {deltaY: 200, bubbles: true, cancelable: true})); }
		if (seat) { Map3D.wantEye = true; Map3D.setEye(true); }
		if (kind === "cc") openCC();
		if (kind === "cl") { document.querySelector("#drawer [data-go=store]").click(); await W(300); document.querySelector('[data-st="closet"]').click(); }
	}, {kind, n, seat: scene.endsWith("-seat")});
	await wait(phone ? 2500 : 900);
	await p.evaluate(() => { window.__jump(); window.__app.Map3D.shade?.(); window.__app.Map3D.update?.(); });
	await wait(1800);
	await p.addStyleTag({content: "body *{visibility:hidden!important}" + (phone ? "canvas.ccp3{visibility:visible!important}" : "#stage canvas{visibility:visible!important}")});
	/* the first frames after the jump also draw the shadows anew; the ones after the reset do not */
	const full = await p.evaluate(() => { const f = window.__frames.slice(); window.__frames.length = 0; window.__app.Map3D.update?.(); return f; });
	await wait(700);
	const fr = await p.evaluate(() => window.__frames), tex = p.evaluate(() => window.__tex);
	fs.mkdirSync(path.dirname(out), {recursive: true});
	/* previews: only the drawn person, at double size */
	await (phone ? p.locator("canvas.ccp3:visible").first().screenshot({path: out}) : p.screenshot({path: out}));
	await tex; await ctx.close();
	const most = (a, i) => Math.max(0, ...a.map(f => f[i]));
	return {scene, errs, calls: most(fr, 0), tris: most(fr, 1), shadowCalls: most(full, 0), shadowTris: most(full, 1), tex: Math.round((await tex) / 1000), frames: fr.length};
}
async function compare(A, B) {
	const {default: sharp} = await import("sharp");
	fs.mkdirSync(path.join(B, "diff"), {recursive: true});
	let bad = 0;
	for (const f of fs.readdirSync(A).filter(f => f.endsWith(".png"))) {
		if (!fs.existsSync(path.join(B, f))) { console.log(f, "missing"); bad++; continue; }
		const [a, b] = await Promise.all([A, B].map(d => sharp(path.join(d, f)).removeAlpha().raw().toBuffer({resolveWithObject: true})));
		let n8 = 0, n32 = 0, mx = 0;
		const D = Buffer.alloc(a.data.length);
		for (let i = 0; i < a.data.length; i += 3) {
			const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
			if (d > 8) n8++; if (d > 32) n32++; if (d > mx) mx = d;
			D[i] = D[i + 1] = D[i + 2] = Math.min(255, d * 4);
		}
		const N = a.data.length / 3, pct = x => ((x / N) * 100).toFixed(3) + "%";
		console.log(f.padEnd(18), "over 8:", pct(n8).padStart(8), " over 32:", pct(n32).padStart(8), " max", mx);
		await sharp(D, {raw: a.info}).png().toFile(path.join(B, "diff", f));
	}
	return bad;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [cmd, a, b, ...rest] = process.argv.slice(2);
	if (cmd === "compare") process.exit(await compare(a, b));
	else if (cmd === "shoot") {
		const srv = await serve(path.resolve(process.env.ROOT || path.join(HERE, ".."))), br = await launch(), url = `http://127.0.0.1:${srv.address().port}`;
		const list = [b, ...rest].filter(Boolean), stats = {};
		for (const s of list.length ? list : ALL) { const r = await shoot(br, url, s, path.join(a, s + ".png")); stats[s] = r; console.log(JSON.stringify(r).slice(0, 400)); }
		const sf = path.join(a, "stats.json");
		fs.writeFileSync(sf, JSON.stringify({...(fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf)) : {}), ...stats}, null, 1));
		await br.close(); srv.close();
	} else console.log("node scenes.mjs shoot <folder> [scene ...] | compare <A> <B>");
}
