/* The real pictures of the pages outside the app: assets/pages/town.webp (by day), town-night.webp (for a device with dark colours), room.webp, week.webp.
   Run it again when the town, the room or the timer looks different, then node pages.mjs. The clock of the page stands at half past ten in the morning (Japan), or at half past seven in the evening.
   Run: CHROME=/opt/pw-browsers/chromium node pageshots.mjs [town town-night room week] */
import fs from "fs";
import path from "path";
import {ROOT, serve, launch, visitor, wait} from "./tap.mjs";
const OUT = path.join(ROOT, "assets", "pages"),
	want = process.argv.slice(2),
	srv = serve(),
	b = await launch(),
	/* how far the clock of the page is moved, so that it is this time of the day in Japan */
	till = h => {
		const day = 864e5,
			now = Date.now();
		return Math.floor((now + 324e5) / day) * day - 324e5 + h * 36e5 - now;
	};
fs.mkdirSync(OUT, {recursive: true});
const save = ({shift, ...o}) => {
		if (shift) {
			const D = Date;
			window.Date = class extends D {
				constructor(...a) {
					super(...(a.length ? a : [D.now() + shift]));
				}
				static now() {
					return D.now() + shift;
				}
			};
		}
		if (!/^http/.test(location.protocol) || localStorage.getItem("focusfamily.v1.prefs")) return;
		for (const [k, v] of Object.entries(o)) localStorage.setItem("focusfamily.v1." + k, JSON.stringify(v));
	},
	me = {nick: "しろくま", onboarded: true, helloD: "2999-12-31", avatar: {hair: 1, hc: 3, skin: 0}, hintN: 9, hints: {town: 3, room: 3, my: 3}, coach: 9, calmN: 99, map: "grand"},
	/* a picture as WebP, made by the browser */
	webp = async (p, png, name, w) => {
		const d = await p.evaluate(
			async ([src, w]) => {
				const i = new Image();
				i.src = src;
				await i.decode();
				const c = document.createElement("canvas");
				c.width = w;
				c.height = Math.round((i.height * w) / i.width);
				const g = c.getContext("2d");
				g.imageSmoothingQuality = "high";
				g.drawImage(i, 0, 0, c.width, c.height);
				return c.toDataURL("image/webp", 0.8);
			},
			["data:image/png;base64," + png.toString("base64"), w]
		);
		const f = path.join(OUT, name + ".webp");
		fs.writeFileSync(f, Buffer.from(d.split(",")[1], "base64"));
		console.log(f, fs.statSync(f).size);
	},
	open = async (arg, hash, h = 650) => {
		const v = await visitor(b, 1040, h, {init: save, arg});
		await v.p.goto(srv.url + hash);
		await v.until(() => !document.querySelector("#loading") && !document.querySelector("dialog[open]"), null, 90000, "the app");
		await wait(7000);
		return v;
	};
const go = n => !want.length || want.includes(n);
for (const [name, hour] of [["town", 10.5], ["town-night", 19.5]]) if (go(name)) {
	const v = await open({shift: till(hour), prefs: {...me, city: true, seat: -1}}, "#room");
	await v.p.evaluate(() => {
		const c = [...document.querySelectorAll("canvas")].sort((x, y) => y.clientWidth * y.clientHeight - x.clientWidth * x.clientHeight)[0],
			keep = new Set();
		for (let e = c; e; e = e.parentElement) keep.add(e);
		for (const e of document.querySelectorAll("body *")) if (!keep.has(e)) e.style.setProperty("visibility", "hidden", "important");
	});
	await wait(1000);
	await webp(v.p, await v.p.screenshot(), name, 1040);
	await v.ctx.close();
}
if (go("room")) {
	const shift = till(10.5),
		NOW = Date.now() + shift,
		v = await open({shift, prefs: {...me, city: false, map: "class", seat: 4}, timer: {phase: "focus", mode: 25, custom: 40, subj: "", subjName: "英語", cat: "lang", memo: "", start: NOW - 4e5, acc: 0, seg: NOW - 4e5, pauses: 0, pausedMs: 0, leaves: 0, hb: NOW}}, "#room", 820);
	/* there is no server here, so the sign that says so is left out */
	await v.p.evaluate(() => [...document.querySelectorAll("#stage *")].filter(e => !e.children.length && /^オフライン$/.test(e.textContent.trim())).forEach(e => (e.closest("button,.chip") || e).style.setProperty("visibility", "hidden", "important")));
	await wait(500);
	await webp(v.p, await v.p.screenshot(), "room", 1040);
	await v.ctx.close();
}
if (go("week")) {
	const v = await visitor(b, 1040, 650, {init: save, arg: {shift: till(10.5), prefs: {...me, city: false, seat: 5}}});
	await v.p.goto(srv.url + "#log");
	await v.until(() => document.fonts.status === "loaded" && document.querySelector("#b-week"), null, 60000, "records");
	const url = await v.p.evaluate(async () => {
		const {weekOf, drawWeek} = await import("./js/week.js"),
			css = getComputedStyle(document.documentElement),
			rec = (d, min, subjName, cat) => ({start: +new Date(2026, 11, 14 + d, 19), min, subjName, cat}),
			w = weekOf(
				[rec(0, 50, "英語", "lang"), rec(0, 25, "数学", "sci"), rec(1, 75, "数学", "sci"), rec(3, 50, "英語", "lang"), rec(3, 25, "国語", "hum"), rec(5, 100, "数学", "sci"), rec(5, 25, "英語", "lang"), rec(6, 50, "国語", "hum")],
				[{name: "英語", cat: "lang", goal: 120}, {name: "数学", cat: "sci", goal: 240}, {name: "国語", cat: "hum", goal: 0}],
				0,
				new Date(2026, 11, 20)
			),
			{blob} = await drawWeek(w, {css: x => css.getPropertyValue(x).trim(), catColor: c => ({sci: "#5aa0ff", hum: "#ff9a4a", lang: "#6fcf8f"})[c]});
		return new Promise(r => {
			const f = new FileReader();
			f.onload = () => r(f.result);
			f.readAsDataURL(blob);
		});
	});
	await webp(v.p, Buffer.from(url.split(",")[1], "base64"), "week", 720);
	await v.ctx.close();
}
await b.close();
srv.close();
