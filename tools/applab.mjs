/* The app without 3D, with a clock that can be moved and a line that lets a check look inside: for logtest.mjs and plantest.mjs.
     const app = await openLab(OUT), v = await app("2026-12-23T18:00", {sessions, prefs, …}, 390, 844, "#log");
   v.js(f) runs f inside the program, v.get(key) reads what is saved, v.to(moment) moves the clock, v.press(selector) scrolls there and taps, v.shot(name) takes a picture.
   All moments are Japanese time. */
import fs from "fs";
import http from "http";
import path from "path";
import {ROOT, launch, visitor, wait} from "./tap.mjs";
process.env.TZ = "Asia/Tokyo";
export const at = s => Date.parse(s + "+09:00"),
	key = ms => new Date(ms + 5 * 36e5).toISOString().slice(0, 10),
	CAT = {英語: ["a", "lang"], 数学: ["b", "sci"], 読書: ["r", "other"], 国語: ["c", "hum"]},
	rec = (s, min, subjName = "英語", o = {}) => ({id: s + min, start: at(s), end: at(s) + min * 6e4, min, subj: CAT[subjName]?.[0] || "", subjName, cat: CAT[subjName]?.[1] || "other", memo: "", mode: min, pauses: 0, pausedMin: 0, leaves: 0, seat: 3, map: "grand", ...o});
const MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".css": "text/css"},
	serve = glb => (q, s) => {
			const u = decodeURIComponent(new URL(q.url, "http://x").pathname);
			if (u === "/config.js") return s.end("window.FOCUSFAMILY_CONFIG={};");
			const f = path.join(ROOT, u === "/" ? "index.html" : u);
			if ((u.endsWith(".glb") && !glb) || !f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
				s.writeHead(404);
				return s.end();
			}
			s.writeHead(200, {"content-type": MIME[path.extname(f)] || "application/octet-stream"});
			if (!f.endsWith("index.html")) return fs.createReadStream(f).pipe(s);
			/* one more line in the program lets a check look inside; the policy of the page would refuse it, so it is taken out here */
			const h = fs.readFileSync(f, "utf8").replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ""),
				i = h.lastIndexOf("</script>");
			s.end(h.slice(0, i) + "window.__in=c=>eval(c);\n" + h.slice(i));
		};
export const PRE = "focusfamily.v1.",
	ALLQ = Object.fromEntries("1-first 1-home 1-decor 1-exam 2-hour 2-streak2 2-friend 2-gift 3-five 3-streak5 3-open5 3-rooms3".split(" ").map(k => [k, true])),
	BASE = {v: 4, id: "test", rh: {d: 0, w: 0, s: 0}, helloD: "2999-12-31", nick: "テスト", onboarded: true, avatar: {hair: 1, hc: 3, skin: 0}, city: false, map: "grand", seat: 5, hints: {town: 3, room: 3, my: 3}, read: {1: 1}, instOk: 1, readAdded: true, akTold: true, closetOpen: true, fin1: true, bk: {at: at("2026-12-23T12:00"), n: 1}, goal: "read", qc: ALLQ, qb: {1: true, 2: true, 3: true}, subjects: [{id: "a", name: "英語", cat: "lang", goal: 60}, {id: "b", name: "数学", cat: "sci", goal: 0}, {id: "r", name: "読書", cat: "other", goal: 0}], curSubj: "a"},
	CITY = {items: [], inv: {}, akari: 100, coins: 0, seeded: true, starter: true, kkGift: true, nk: 1};
const INIT = ([n, real, l, pre]) => {
	const R = Date,
		d = R.now.bind(R);
	let off = +(sessionStorage.getItem("test.off") || n - real);
	window.__to = t => sessionStorage.setItem("test.off", (off = t - d()));
	window.Date = class extends R {
		constructor(...a) {
			a.length ? super(...a) : super(d() + off);
		}
		static now() {
			return d() + off;
		}
	};
	if (!localStorage.getItem("test.set")) {
		localStorage.setItem("test.set", "1");
		for (const k in l) localStorage.setItem(pre + k, JSON.stringify(l[k]));
	}
};
export const ready = async v => {
	await v.until(() => window.__in && document.getElementById("wallet")?.dataset.ok, null, 60000, "the page");
	await wait(900);
};
function dress(v, out) {
	v.js = f => v.p.evaluate(c => window.__in(c), `(${f})()`);
	v.get = k => v.p.evaluate(x => JSON.parse(localStorage.getItem(x) || "null"), PRE + k);
	v.to = s => v.p.evaluate(t => window.__to(t), at(s));
	v.shot = (n, full) => v.p.screenshot({path: path.join(out, n + ".png"), fullPage: !!full});
	v.has = s => v.p.evaluate(x => [...document.querySelectorAll(x)].some(e => e.getClientRects().length), s);
	v.go = async h => {
		await v.p.evaluate(x => (location.hash = x), h);
		await wait(500);
	};
	/* the finger goes where the thing is, after it has been scrolled into sight */
	v.press = async s => {
		await v.p.evaluate(x => [...document.querySelectorAll(x)].find(e => e.getClientRects().length)?.scrollIntoView({block: "center", behavior: "instant"}), s);
		await wait(150);
		await v.tap(s);
		await wait(250);
	};
	/* on a slow machine a session begins some seconds after the moment the clock was set to, and ends as much later */
	v.card = () => v.until(() => !document.querySelector("#reward").hidden, null, 60000, "the card").then(() => wait(500));
	return v;
}
/* glb: with the 3D files, for the few checks that need the rooms (sharetest.mjs) */
export async function openLab(out, {glb = false} = {}) {
	const srv = http.createServer(serve(glb)).listen(0),
		b = await launch();
	fs.mkdirSync(out, {recursive: true});
	return async (now, data, w = 390, h = 844, hash = "#room", more = {}) => {
		const v = await visitor(b, w, h, {sw: "block", ...more, init: INIT, arg: [at(now), Date.now(), {prefs: BASE, mycity: CITY, ...data}, PRE]});
		await v.p.goto(`http://127.0.0.1:${srv.address().port}/index.html${hash}`);
		await ready(v);
		return dress(v, out);
	};
}
