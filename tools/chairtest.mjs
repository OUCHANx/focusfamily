/* Chairs and hats: a chair keeps the colour of its room, a free one has a ring on the floor only while the student is choosing, everybody is made of the same matte
   materials, and whoever sits has their soles on a bar and their hands on the table. My 灯り精 stands beside the books as a small matte figure, and every room has its palette card.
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
const page = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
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
say(a.people?.drawn > 0 && Math.abs(a.feet - 0.327) < 0.001, "other people sit there, a bar carries their feet", JSON.stringify(a.people));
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
say(life.low > 0.79, "no hand sinks into the desk (top .777)", life.low.toFixed(3));
const seat = a.free.at(-1);
await p.evaluate(i => window.__ff.select(i), seat);
const c = await look();
say(c.mine === seat && !c.free.includes(seat) && c.free.length === a.free.length - 1, "a chosen chair has the orange ring instead", `seat ${seat}`);
await p.screenshot({path: path.join(OUT, "chosen.png")});
/* whoever sits: soles on the bar, both hands on the table; hats: the shader presses the hair, tools/blender/people/check.py measures it */
const sitter = await p.evaluate(async () => {
	const CH = await import("./js/chibi.js"), {joints, solve, SLOT} = await import("./js/people/body.js"), J = solve(joints(), CH.doing(5023, 0, {life: false}).p), y = k => J.m[SLOT[k]].elements[13];
	return {soles: [y("shoeL"), y("shoeR")], hands: [y("handL"), y("handR")], head: y("head"), foot: CH.FOOT, top: CH.TOP};
});
say(sitter.soles.every(y => Math.abs(y - sitter.foot) < 0.012), "both soles stand on the bar", sitter.soles.map(y => y.toFixed(3)).join());
say(sitter.hands.every(y => y > sitter.top && y < sitter.top + 0.09) && Math.abs(sitter.head - 1.24) < 0.05, "both hands lie on the table, the head is where the cameras expect it", JSON.stringify(sitter));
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
/* one row for each mesh that stands there; a chair has been one mesh since js/chairs.js (before: seat, back and legs), so the same things make 9 rows and not 11 */
say(home[0] > 7 && home[1] < home[0], "My Home: a soft shade under every thing, renewed when one is taken away", home.join(" to "));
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
