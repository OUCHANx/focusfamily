/* The people in the streets of the town (js/folk.js, townLife in index.html).
     node folktest.mjs [ways] [town]     CHROME=<path> when Chrome is not installed. Pictures in tools/shots/folk/
   ways: as many as asked for, nobody walks through a wall, a lamp or a bench, nobody jumps (no browser).
   town: the streets, the boards and the windows show the real numbers, 見本 people only while nobody real is there, names of open places come first. */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import {crowd, MOST} from "../js/folk.js";
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, "shots/folk"), only = process.argv.slice(2), on = k => !only.length || only.includes(k);
let bad = 0;
const say = (ok, what, more = "") => { if (!ok) bad++; console.log(ok ? "ok   " : "FAIL ", what, more); };

if (on("ways")) {
	const lay = JSON.parse(fs.readFileSync(path.join(HERE, "../assets/plaza.json")));
	const run = seed => {
		const c = crowd(lay, {seed, weigh: m => ({grand: 4, cafe: 2})[m] || 0}), hit = new Set(), last = new Map();
		let far = 0, door = {}, sat = 0;
		c.set(MOST + 9, 3, 0, true);
		const first = c.all.length;
		for (let t = 0; t < 600; t += 0.1) {
			c.at(t);
			for (const f of c.all) {
				if (!f.k) { last.delete(f.n); continue; }
				if (f.sit === 1) sat++;
				/* benches (r .7 on the square) are left out: whoever sits is on one */
				if (!f.sit && f.k > 0.9) for (const q of lay.cols) if (!q.act && !(q.r === 0.7 && Math.hypot(q.x, q.z) < 10) && Math.hypot(f.x - q.x, f.z - q.z) < q.r) hit.add([q.x, q.z, q.r].join());
				const l = last.get(f.n);
				if (l && f.k > 0.3 && Math.hypot(f.x - l[0], f.z - l[1]) > 0.45) far++;
				last.set(f.n, [f.x, f.z]);
				if (f.next === "in" && !f.sample) door[f.home.map] = (door[f.home.map] || 0) + 1;
			}
		}
		const seats = c.all.filter(f => f.chair >= 0).map(f => f.chair);
		c.set(5, 0, 600, false); c.at(600); for (let t = 600; t < 800; t += 0.1) c.at(t);
		return {first, hit: [...hit], far, door, sat, twice: seats.length - new Set(seats).size, later: c.all.length};
	};
	const a = [1, 2, 3].map(run);
	say(a.every(x => x.first === MOST + 3), `never more than ${MOST} and the 見本 people`, a.map(x => x.first).join());
	say(a.every(x => !x.hit.length), "nobody walks through a lamp, a flower bed or a tree", a.flatMap(x => x.hit).join(" "));
	say(a.every(x => !x.far), "nobody jumps", a.map(x => x.far).join());
	say(a.every(x => x.sat > 0 && !x.twice), "some read on a bench, one on each seat");
	say(a.every(x => Object.keys(x.door).every(k => ["grand", "cafe"].includes(k))), "they go where others really study", JSON.stringify(a[0].door));
	say(a.every(x => x.later === 5), "when fewer study, the others go in through a door", a.map(x => x.later).join());
}

if (on("town")) {
	const {serve, launch, cacheNet} = await import("./scenes.mjs");
	fs.mkdirSync(OUT, {recursive: true});
	const srv = await serve(path.resolve(process.env.ROOT || path.join(HERE, "..")), {plain: true}), b = await launch();
	for (const [width, height] of [[390, 844], [320, 568], [1280, 800]]) {
		const ctx = await b.newContext({viewport: {width, height}, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", bypassCSP: true, reducedMotion: "reduce", hasTouch: width < 700, isMobile: width < 700}), name = `${width}x${height}`;
		await cacheNet(ctx);
		await ctx.addInitScript(() => localStorage.setItem("focusfamily.v1.prefs", JSON.stringify({nick: "テスト", onboarded: true, helloD: "2999-12-31", hintN: 9, closetOpen: true, firstDay: "2026-12-01", avatar: {hair: 0, hc: 0, skin: 0}, map: "grand", seat: -1, city: true})));
		const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
		await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?ff-test#room`);
		await p.waitForFunction(() => window.__ff?.Map3D.folk && window.__ffDraw.n > 1, null, {timeout: 110000}).catch(() => say(false, name, "scene drawn"));
		const now = cnt => p.evaluate(async cnt => {
			const {Presence, Map3D} = window.__ff;
			if (cnt) { Presence.blind = () => false; Presence.counts = () => {}; Presence.cnt = cnt; Map3D.update(); }
			await new Promise(r => setTimeout(r, 900));
			const f = Map3D.folk();
			return {real: f.all.filter(x => !x.sample).length, sample: f.all.filter(x => x.sample).length, board: f.board, light: f.light};
		}, cnt);
		let v = await now();
		say(!v.real && v.sample === 3 && v.board.every(x => !x[0]), `${name}: number unknown: only 見本 people, no number on a board`, JSON.stringify([v.real, v.sample]));
		v = await now({grand: 5, cafe: 2});
		say(v.real === 7 && !v.sample, `${name}: seven study, seven are out, no 見本 people`, JSON.stringify([v.real, v.sample]));
		say(v.board.filter(x => x[0]).map(x => x[0]).sort().join() === "2,5", `${name}: the boards show 5 and 2`);
		say(v.light.grand > v.light.cafe && v.light.cafe > v.light.bloom, `${name}: more people, brighter windows`, [v.light.grand, v.light.cafe, v.light.bloom].map(x => x.toFixed(2)).join());
		await p.waitForTimeout(1500); await p.screenshot({path: path.join(OUT, name + ".png")});
		const tags = await p.evaluate(() => [...document.querySelectorAll("#tags .tag.big")].filter(e => !e.hidden && getComputedStyle(e).visibility !== "hidden").map(e => { const r = e.getBoundingClientRect(); return {l: r.left, t: r.top, r: r.right, b: r.bottom, lock: e.classList.contains("lock"), say: e.getAttribute("aria-label") || e.textContent, w: r.width}; }));
		const over = tags.flatMap((x, i) => tags.slice(i + 1).filter(y => Math.min(x.r, y.r) - Math.max(x.l, y.l) > 2 && Math.min(x.b, y.b) - Math.max(x.t, y.t) > 2).map(y => x.say + "/" + y.say));
		say(!over.length, `${name}: no name lies on another`, over.join(" "));
		say(tags.some(x => !x.lock) && tags.every(x => x.say.trim().length > 1), `${name}: every sign says its name, also a small lock`, tags.map(x => x.say).join("|").slice(0, 160));
		say(tags.filter(x => /\d人/.test(x.say)).length >= 1, `${name}: the number stands beside the name of an open place`, tags.map(x => x.say).join("|").slice(0, 160));
		say((await now({grand: 60})).real <= MOST, `${name}: never more than ${MOST}`);
		v = await now({});
		say(!v.real && v.sample === 3, `${name}: everybody has gone home: the 見本 people come back`, JSON.stringify([v.real, v.sample]));
		say(!errs.length, `${name}: no errors`, errs.join(" ").slice(0, 200));
		await ctx.close();
	}
	await b.close(); srv.close();
}
console.log(bad ? `${bad} wrong` : "all right");
process.exit(bad ? 1 : 0);
