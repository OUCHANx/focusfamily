/* Chairs and hats: a chair keeps the colour of its room, a free one has a ring on the floor only while the student is choosing, everybody is made of the same matte
   materials, and every hat has a height for every hair style.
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

const srv = await serve(ROOT, {plain: true}), b = await launch();
const ctx = await b.newContext({viewport: {width: 1280, height: 800}, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", bypassCSP: true, reducedMotion: "reduce"});
await cacheNet(ctx);
await ctx.addInitScript(() => { window.__ffTest = 1; localStorage.setItem("focusfamily.v1.prefs", JSON.stringify({nick: "テスト", onboarded: true, hintN: 9, closetOpen: true, firstDay: "2026-12-01", avatar: {hair: 5, hc: 2, skin: 0, hat: "straw", glasses: "round"}, map: "cafe", city: false, seat: -1, q: "high"})); });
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
const seat = a.free[Math.floor(a.free.length / 2)];
await p.evaluate(i => window.__ff.select(i), seat);
const c = await look();
say(c.mine === seat && !c.free.includes(seat) && c.free.length === a.free.length - 1, "a chosen chair has the orange ring instead", `seat ${seat}`);
await p.screenshot({path: path.join(OUT, "chosen.png")});
/* sit down the way a student does */
const sat = await p.evaluate(() => { const x = [...document.querySelectorAll("button")].find(x => /座る|すわる/.test(x.textContent) && x.offsetParent && !x.disabled); x?.click(); return x?.textContent.trim(); });
await p.waitForTimeout(2500);
const d = await look();
say(!!sat && !d.free.length, "seated: no rings", `"${sat}", ${d.free.length} rings`);
await p.screenshot({path: path.join(OUT, "seated.png")});
say(!errs.length, "no errors on the page", errs.slice(0, 3).join(" | "));
await b.close(); srv.close();
console.log(bad ? `${bad} problem(s)` : "all good");
process.exit(bad ? 1 : 0);
