/* The four times of day: the town, My Home and the windows follow the student's clock, in the running scene, and nothing keeps the drawing awake because of it.
     node hourtest.mjs     CHROME=<path> when Chrome is not installed. Pictures in tools/shots/hours/ */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import sharp from "sharp";
import {serve, launch, cacheNet} from "./scenes.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, "shots/hours");
fs.mkdirSync(OUT, {recursive: true});
const srv = await serve(path.resolve(process.env.ROOT || path.join(HERE, "..")), {plain: true}), b = await launch(), url = `http://127.0.0.1:${srv.address().port}`;
let bad = 0;
const say = (ok, what, more = "") => { if (!ok) bad++; console.log(ok ? "ok   " : "FAIL ", what, more); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function open(prefs, [width, height], hour, motion = "reduce") {
	const ctx = await b.newContext({viewport: {width, height}, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", bypassCSP: true /* serve() writes into the page */, reducedMotion: motion, hasTouch: width < 900});
	await cacheNet(ctx);
	await ctx.addInitScript(({prefs, hour}) => {
		if (!localStorage.getItem("focusfamily.v1.prefs")) localStorage.setItem("focusfamily.v1.prefs", JSON.stringify({nick: "テスト", onboarded: true, helloD: "2999-12-31", hintN: 9, closetOpen: true, firstDay: "2026-12-01", avatar: {hair: 0, hc: 0, skin: 0}, map: "cafe", city: true, seat: -1, q: "high", ...prefs}));
		/* the clock runs, but starts at the wanted time of a winter day in Japan; __at(h, m) moves it */
		const D = Date;
		let off = 0;
		window.__at = (h, m = 0) => { off = D.UTC(2026, 11, 10, h - 9, m, 0) - D.now(); };
		window.__at(hour);
		window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } };
	}, {prefs, hour});
	const p = await ctx.newPage(); p.errs = [];
	p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => m.type() === "error" && p.errs.push(m.text()));
	await p.goto(url + "/index.html?ff-test#room");
	await p.waitForFunction(() => window.__ff?.Map3D.update && window.__ffDraw.n > 1, null, {timeout: 90000}).catch(() => say(false, "scene drawn"));
	await wait(1500);
	return p;
}
/* without the panels: mean colour of a part of the picture (left, top, width, height as shares of the screen) */
const pic = async (p, name) => { const f = path.join(OUT, name + ".png"); await p.screenshot({path: f}); return f; };
const raw = f => sharp(f).removeAlpha().raw().toBuffer({resolveWithObject: true});
const lum = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
async function mean(f, [x, y, w, h]) {
	const {data: d, info: n} = await raw(f), s = [0, 0, 0];
	let k = 0;
	for (let j = Math.round(y * n.height); j < (y + h) * n.height; j++) for (let i = Math.round(x * n.width); i < (x + w) * n.width; i++, k++) for (let c = 0; c < 3; c++) s[c] += d[(j * n.width + i) * 3 + c];
	return s.map(v => Math.round(v / k));
}
const light = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const HOURS = [[7, "morning"], [12, "day"], [17, "evening"], [19, "night"]];
{
	const p = await open({}, [1280, 800], 7);
	/* the borders of the four times */
	for (const [h, m, want] of [[4, 59, "night"], [5, 0, "morning"], [8, 59, "morning"], [9, 0, "day"], [15, 59, "day"], [16, 0, "evening"], [17, 59, "evening"], [18, 0, "night"], [0, 10, "night"]]) {
		const got = await p.evaluate(([h, m]) => (window.__at(h, m), window.__ff.Map3D.hour()), [h, m]);
		if (got !== want) say(false, `${h}:${m} is ${want}`, got);
	}
	say(true, "borders at 5, 9, 16 and 18 o'clock looked at");
	await p.evaluate(() => { window.__cv = document.querySelector("#stage canvas"); });
	const ground = {};
	for (const [h, k] of HOURS) {
		await p.evaluate(h => (window.__at(h), window.__ff.Map3D.hour()), h);
		await wait(2500);
		const f = await pic(p, "town-" + k);
		ground[k] = await mean(f, [0.33, 0.815, 0.1, 0.02]); /* lawn between the observatory and the gate, clear of the bar */
	}
	say(await p.evaluate(() => window.__cv === document.querySelector("#stage canvas")), "the light changes in the running scene");
	const L = Object.fromEntries(Object.entries(ground).map(([k, c]) => [k, Math.round(light(c))]));
	say(L.night < L.day * 0.7, "the lawn is at least a third darker at night than by day", JSON.stringify(L));
	say(ground.night[2] / ground.night[1] > (ground.day[2] / ground.day[1]) * 1.3, "and more blue", JSON.stringify(ground));
	/* a minute later nothing new is asked for: the clock alone does not keep the drawing awake */
	const n0 = await p.evaluate(() => window.__ffDraw.n);
	await wait(4000);
	const n1 = await p.evaluate(() => window.__ffDraw.n);
	say(n1 - n0 <= 1, "no frames while the time of day stays the same", `${n1 - n0}`);
	/* the page comes back after the next border: the scene follows by itself */
	await p.evaluate(() => { window.__at(12); window.__ff.Map3D.wake(); });
	await wait(1200);
	say((await p.evaluate(() => window.__ffDraw.by.hour)) >= 5, "coming back after a border draws the new light once");
	/* my own face, near: as readable at night as by day */
	await p.evaluate(() => window.__ff.Map3D.W.walkTo(0, window.__ff.Map3D.W.z + 2.5));
	await wait(4000);
	await p.evaluate(() => { for (let i = 0; i < 40; i++) document.querySelector("#stage canvas").dispatchEvent(new WheelEvent("wheel", {deltaY: -200, bubbles: true, cancelable: true})); });
	await wait(1500);
	const face = {}, box = await p.evaluate(() => { const e = [...document.querySelectorAll("#tags .me")][0]?.getBoundingClientRect(); return e && [e.left + e.width / 2, e.bottom]; });
	if (!box) say(false, "my name tag near the character");
	else {
		const files = {};
		for (const [h, k] of HOURS) { await p.evaluate(h => (window.__at(h), window.__ff.Map3D.hour()), h); await wait(2500); files[k] = await pic(p, "face-" + k); }
		/* the skin: found once in the picture of the day, below the tag; the character stands still */
		const {data: d, info: n} = await raw(files.day), at = [];
		for (let y = Math.round(box[1]); y < box[1] + 260; y++) for (let x = Math.round(box[0] - 75); x < box[0] + 75; x++) { const i = (y * n.width + x) * 3; if (d[i] > 205 && d[i] - d[i + 2] > 25 && d[i] - d[i + 2] < 105 && d[i + 1] > 150 && d[i] - d[i + 1] > 14) at.push(i); }
		for (const k in files) { const {data} = await raw(files[k]); face[k] = Math.round(at.reduce((a, i) => a + lum(data, i), 0) / Math.max(1, at.length)); }
		say(at.length > 60, "skin found", at.length + " pixels");
		for (const k of ["morning", "evening", "night"]) say(face[k] >= face.day * 0.6, `the face at the time "${k}" has at least 60 % of the brightness of the day`, `${face[k]} of ${face.day}`);
	}
	say(!p.errs.length, "no errors", p.errs.slice(0, 2).join(" | "));
	await p.context().close();
}
/* the moon stands in the opening view, not behind a button or a name */
for (const size of [[1280, 800], [390, 844], [360, 640], [768, 1024], [1280, 800, "reduce"]]) {
	const p = await open({}, size, 20, size[2] || "no-preference");
	/* the camera comes down slowly first, by pictures and not by the clock: 55 pictures, on a busy computer without a graphics card more than a minute */
	await p.waitForFunction(() => { const d = window.__ff.Map3D.view().d, n = performance.now(); if (window.__d !== d) { window.__d = d; window.__t = n; } return n - window.__t > 900; }, null, {timeout: 300000, polling: 100});
	await pic(p, "moon-" + size.join("-"));
	const m = await p.evaluate(() => { const [x, y, r] = window.__ff.Map3D.orb(), at = [[0, 0], [-r, 0], [r, 0], [0, -r], [0, r]].map(([a, b]) => document.elementFromPoint(x + a, y + b)); return {x: Math.round(x), y: Math.round(y), r: Math.round(r), free: at.filter(e => e?.tagName === "CANVAS").length, hides: at.filter(e => e && e.tagName !== "CANVAS").map(e => e.id || e.className || e.tagName)}; });
	/* seen, not behind a hill: the picture is bright there */
	const c = await mean(path.join(OUT, `moon-${size.join("-")}.png`), [(m.x + m.r * 0.72 - 2) / size[0], (m.y - m.r * 0.35 - 2) / size[1], 4 / size[0], 4 / size[1]]); /* on the bright side of the sickle: on the right, above the middle */
	/* on the narrowest phone a name may touch its edge; with less motion the town is flat and the hills hide the lower half of the moon */
	say(m.y - m.r >= 0, `${size}: the whole moon is in the picture`, `${m.y - m.r} points above it`);
	/* in the morning and in the evening the sun is brighter than the sky around it (it stands partly behind the hills: its upper half counts) */
	if (size[0] !== 360) for (const [h, k] of [[7, "morning"], [17, "evening"]]) {
		await p.evaluate(h => (window.__at(h), window.__ff.Map3D.hour()), h);
		await wait(2500);
		const f = await pic(p, `sun-${k}-${size.join("-")}`), at = (await p.evaluate(() => { const [x, y, r] = window.__ff.Map3D.orb(), see = (a, b) => x + a * r > 3 && y + b * r > 3 && document.elementFromPoint(x + a * r, y + b * r)?.tagName === "CANVAS"; return {top: y - r, disc: [-0.8, -0.55, -0.3, 0].flatMap(b => [-0.5, -0.25, 0, 0.25, 0.5].map(a => [a, b])).filter(([a, b]) => Math.hypot(a, b) < 0.85).filter(q => see(...q)).map(([a, b]) => [x + a * r, y + b * r]), sky: [[-1.25, -0.5], [1.25, -0.5], [-0.95, -0.95], [0.95, -0.95], [0, -1.35], [-1.6, -0.6], [1.6, -0.6], [-1.3, -0.2], [1.3, -0.2], [-1.9, -0.8], [1.9, -0.8]].filter(q => see(...q)).map(([a, b]) => [x + a * r, y + b * r])}; }));
		const of = async l => Math.round((await Promise.all(l.map(async ([x, y]) => light(await mean(f, [(x - 1) / size[0], (y - 1) / size[1], 3 / size[0], 3 / size[1]]))))).reduce((a, b) => a + b, 0) / l.length);
		/* on a narrow phone it may stand behind a button */
		if ((at.disc.length < 2 && size[0] < 500) || (at.disc.length > 1 && !at.sky.length)) { console.log("      ", `${size}: buttons stand over the sun or all round it (${k})`); continue; }
		const disc = await of(at.disc.slice(0, 3)), sky = await of(at.sky);
		say(at.disc.length > 1 && at.sky.length > 1 && disc >= sky + 5, `${size}: the sun is brighter than the sky beside it (${k})`, `${disc} against ${sky}, its top ${Math.round(at.top)} points below the edge`);
	}
	say(m.free >= (size[0] < 390 || size[2] ? 4 : 5) && light(c) > 170, `${size}: the moon is in the opening view and free`, JSON.stringify({...m, c}));
	await p.context().close();
}
await b.close(); srv.close();
console.log(bad ? bad + " failed" : "all ok");
process.exit(bad ? 1 : 0);
