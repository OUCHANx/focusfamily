/* The first visit, walked with real taps on a clean browser at four sizes: open → character → coach steps → room → seat → timer → running.
   Every tap is hit-tested (elementFromPoint), so a covered or off-screen target fails. Screenshots go to tools/shots/first/. Prints the number of taps.
   node firstvisit.mjs [390x844 …]   (CHROME=/path for another Chromium, ROOT=/path for another copy of the site) */
import fs from "fs";
import path from "path";
import {ROOT, serve, launch, visitor, meet, wait} from "./tap.mjs";
const OUT = process.env.OUT || path.join(ROOT, "tools", "shots", "first");
fs.mkdirSync(OUT, {recursive: true});
const sizes = process.argv.slice(2).length ? process.argv.slice(2) : ["390x844", "390x664", "320x568", "1280x800"];
const srv = serve(),
	b = await launch();
let bad = 0;
for (const size of sizes) {
	const [w, h] = size.split("x").map(Number),
		v = await visitor(b, w, h),
		p = v.p;
	let n = 0;
	const shot = name => p.screenshot({path: path.join(OUT, `${size}-${++n}-${name}.png`)}),
		no = m => {
			throw new Error(m);
		},
		/* the coach explains the next step and never lies on what it explains */
		coach = async (re, ...clear) => {
			await v.until(
				r => {
					const c = document.getElementById("coach");
					return c && !c.hidden && c.offsetParent && new RegExp(r).test(c.innerText);
				},
				re.source,
				15000,
				`coach says ${re}`
			);
			await wait(400);
			const c = await v.box("#coach");
			for (const s of [...clear, "#menu", "#placeChip", "#b-friends"]) {
				const o = await v.box(s);
				if (meet(c, o)) no(`the coach covers ${s}`);
			}
			if (c.x < 0 || c.x + c.w > w || c.y < 0 || c.y + c.h > h) no("the coach leaves the screen");
		};
	try {
		await p.goto(srv.url);
		await v.until(() => document.querySelector("#cc")?.open, null, 30000, "character card");
		if (await p.evaluate(() => !!document.querySelector("#inapp")?.open)) no("the in-app browser card shows in a normal browser");
		await wait(1500);
		await shot("character");
		if (!/みんなが勉強している町です/.test(await v.text("#cc"))) no("the first card does not say what this place is");
		await v.tap("#ccOk");
		await v.until(() => !document.querySelector("dialog[open]") && !document.querySelector("#loading"), null, 60000, "town");
		await v.until(() => [...document.querySelectorAll(".tag")].some(t => !t.hidden), null, 60000, "name tags in the town");
		await wait(1500);
		await shot("town");
		/* the camera comes down to its place for 5.5 s; counted in drawn frames, so a slow machine needs much longer */
		await p.waitForFunction(() => { const g = document.querySelector('.tag[data-act="m:grand"]')?.style.transform, n = performance.now(); if (window.__g !== g) { window.__g = g; window.__gt = n; } return n - window.__gt > 1500; }, null, {timeout: 180000, polling: 100});
		const tag = '.tag[data-act="m:grand"]:not([hidden])',
			a = await v.aim(tag);
		if (a.why) no(`the library's name tag ${a.why}`);
		const cy = a.r.y + a.r.h / 2,
			cx = a.r.x + a.r.w / 2;
		if (cy < h / 3 || cy > (h * 2) / 3 || cx < w / 3 || cx > (w * 2) / 3) no(`the library's name tag is not in the middle third (${cx | 0},${cy | 0})`);
		await coach(/中央図書館/, tag);
		await v.tap(tag);
		await v.until(() => !document.querySelector("#bcard").hidden, null, 5000, "library card");
		await coach(/入る/, "#bcard");
		await shot("card");
		await v.tap("#bcard .go");
		await v.until(() => !document.querySelector("#b-quick").hidden && document.querySelector("#travel").hidden, null, 90000, "room");
		await coach(/すぐ座る/, "#b-quick");
		await shot("room");
		await v.tap("#b-quick");
		await v.until(() => !document.querySelector("#sessBar").hidden, null, 15000, "seated");
		await coach(/はじめ/, "#sessBar");
		await shot("seated");
		if (await p.evaluate(() => !!document.querySelector("#hint").offsetParent)) no("a walking hint shows while seated");
		await v.tap("#b-sess");
		await coach(/はじめる/, "#hudL");
		await shot("timer");
		await v.tap("#b-start");
		await wait(900);
		if ((await v.timer()) !== "focus") no("the timer is not running");
		if (await p.evaluate(() => !!document.querySelector("#coach").offsetParent)) no("the coach is still there");
		await shot("running");
		if (v.errs.length) no("page errors: " + v.errs.join(" | "));
		console.log(`ok   ${size}  running after ${v.taps} taps`);
	} catch (e) {
		bad++;
		await shot("FAILED").catch(() => {});
		console.log(`FAIL ${size}  after ${v.taps} taps: ${e.message}`);
	}
	await v.ctx.close();
}
await b.close();
srv.close();
process.exit(bad ? 1 : 0);
