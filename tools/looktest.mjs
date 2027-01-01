/* The look of the 3D picture: くっきり with smooth edges unless somebody chose レトロ, even blocks in レトロ, the setting switches on the spot.
     node looktest.mjs     CHROME=<path> when Chrome is not installed. Pictures in tools/shots/look/ */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import {serve, launch} from "./scenes.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, "shots/look");
fs.mkdirSync(OUT, {recursive: true});
const srv = serve(path.resolve(process.env.ROOT || path.join(HERE, "..")), {plain: true}), b = await launch(), url = `http://127.0.0.1:${srv.port}`;
let bad = 0;
const say = (ok, what, more = "") => { if (!ok) bad++; console.log(ok ? "ok   " : "FAIL ", what, more); };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function open(prefs, [width, height, dpr], hash = "room") {
	const ctx = await b.newContext({viewport: {width, height}, deviceScaleFactor: dpr, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", bypassCSP: true /* serve() writes into the page */, reducedMotion: "reduce", hasTouch: width < 900});
	await ctx.addInitScript(prefs => {
		if (!localStorage.getItem("focusfamily.v1.prefs")) localStorage.setItem("focusfamily.v1.prefs", JSON.stringify({nick: "テスト", onboarded: true, helloD: "2999-12-31", hintN: 9, closetOpen: true, firstDay: "2026-12-01", avatar: {hair: 0, hc: 0, skin: 0}, map: "cafe", city: false, seat: -1, q: "high", ...prefs}));
		/* how the graphics chip is asked to smooth, and how many canvases there were */
		window.__ms = []; window.__gl = 0;
		const P = WebGL2RenderingContext.prototype, f = P.renderbufferStorageMultisample, g = HTMLCanvasElement.prototype.getContext, seen = new WeakSet();
		P.renderbufferStorageMultisample = function (...a) { window.__ms.push(a[1]); return f.apply(this, a); };
		HTMLCanvasElement.prototype.getContext = function (k, ...a) { const c = g.call(this, k, ...a); if (/webgl/.test(k) && !seen.has(this)) { seen.add(this); window.__gl++; } return c; };
	}, prefs);
	const p = await ctx.newPage(); p.errs = [];
	p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => m.type() === "error" && p.errs.push(m.text()));
	await p.goto(url + "/index.html?ff-test#" + hash);
	await p.waitForFunction(() => window.__ff?.Map3D.update && (location.hash.startsWith("#prefs") || window.__ffDraw.n > 1), null, {timeout: 90000}).catch(() => say(false, "scene drawn"));
	return p;
}
const state = p => p.evaluate(() => {
	const c = document.querySelector("#stage canvas:not(#mini):not(#globe)"), r = c.getBoundingClientRect(), s = document.getElementById("stage");
	return {retro: c.classList.contains("retro"), drawing: getComputedStyle(c).imageRendering, w: c.width, h: c.height, cw: r.width, ch: r.height, sw: s.clientWidth, sh: s.clientHeight, aa: c.getContext("webgl2").getContextAttributes().antialias, ms: window.__ms.at(-1) || 0, gl: window.__gl, n: window.__ffDraw.n};
});
const even = (s, dpr) => { const x = (s.cw * dpr) / s.w, y = (s.ch * dpr) / s.h; return Math.abs(x - Math.round(x)) < 2e-3 && Math.abs(y - Math.round(y)) < 2e-3 && [2, 3].includes(Math.round(x)) && Math.round(x) === Math.round(y) && s.cw >= s.sw - 0.5 && s.cw < s.sw + 3; };
{
	const p = await open({}, [390, 844, 3]), a = await state(p);
	say(!a.retro && a.drawing === "auto" && Math.abs(a.w / a.sw - 1.5) < 0.01, "nobody chose: くっきり, 1.5 pixels a point", `${a.w}x${a.h}`);
	say(a.ms === 4 && !a.aa, "the scene is smoothed with 4 samples, the canvas itself not a second time", JSON.stringify([a.ms, a.aa]));
	await p.screenshot({path: path.join(OUT, "phone-clear.png")});
	/* the setting, with real taps */
	await p.evaluate(() => { location.hash = "#prefs/screen"; }); await wait(700);
	const tap = async v => { const q = p.locator(`#look input[value=${v}]`); await q.scrollIntoViewIfNeeded(); const r = await q.boundingBox(); say(r.width >= 44 && r.height >= 44, v + ": big enough to tap", `${Math.round(r.width)}x${Math.round(r.height)}`); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await wait(300); };
	say(await p.evaluate(() => document.querySelector("#look input[value=clear]").checked), "the setting shows くっきり");
	await p.evaluate(() => { window.__same = document.querySelector("#stage canvas:not(#mini):not(#globe)"); });
	await tap("retro"); await wait(300);
	await p.locator("#look").screenshot({path: path.join(OUT, "setting-390.png")});
	say(await p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).look === "retro"), "the choice is saved");
	await p.evaluate(() => { location.hash = "#room"; }); await wait(2500);
	const z = await state(p);
	say(z.retro && z.drawing !== "auto" && even(z, 3) && z.n > a.n, "レトロ on the spot, one block = 3x3 pixels", `${z.w}x${z.h} for ${z.sw}x${z.sh}`);
	/* one more is allowed: the small one that photographs the own face for the settings (js/faces.js) */
	say(z.gl <= a.gl + 1 && (await p.evaluate(() => window.__same === document.querySelector("#stage canvas:not(#mini):not(#globe)"))), "no reload, no new canvas");
	await p.screenshot({path: path.join(OUT, "phone-retro.png")});
	await p.evaluate(() => { location.hash = "#prefs/screen"; }); await wait(500); await tap("clear"); await p.evaluate(() => { location.hash = "#room"; }); await wait(2500);
	const e = await state(p); say(!e.retro && e.w === a.w && e.ms === 4 && Math.abs(e.cw - e.sw) < 1, "and back again", `${e.w}x${e.h}`);
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
}
for (const [size, name] of [[[1279, 801, 1], "PC, odd size"], [[1281, 733, 2], "PC, fine screen"], [[393, 851, 2.75], "phone, 2.75"]]) {
	const p = await open({look: "retro"}, size), s = await state(p);
	say(s.retro && even(s, size[2]), "chose レトロ before: kept, blocks all the same size: " + name, `${s.w}x${s.h} shown as ${s.cw}x${s.ch}`);
	if (size[2] === 1) await p.screenshot({path: path.join(OUT, "pc-retro.png")});
	await p.context().close();
}
{
	const p = await open({q: "low"}, [390, 664, 3]), s = await state(p);
	say(!s.retro && s.aa && s.w === s.sw, "かるい: the canvas smooths its own edges, 1 pixel a point", JSON.stringify([s.aa, s.w]));
	await p.screenshot({path: path.join(OUT, "phone-light.png")}); await p.context().close();
}
{
	/* another 画質 needs another canvas; the old one must be gone, and the slow steps must lower the samples */
	const p = await open({}, [390, 844, 2]), pick = async v => { await p.evaluate(v => { const q = document.getElementById("quality"); q.value = v; q.dispatchEvent(new Event("change")); }, v); await p.waitForFunction(l => { const c = document.querySelectorAll("#stage canvas:not(#mini):not(#globe)"); return c.length === 1 && c[0].getContext("webgl2").getContextAttributes().antialias === l && window.__ff.Map3D.update; }, v === "low", {timeout: 60000}).catch(() => say(false, "canvas for " + v)); await wait(3000); };
	await pick("low"); const l = await state(p); say(l.aa && l.gl === 2, "きれい to かるい: a new canvas with smooth edges", JSON.stringify([l.aa, l.gl]));
	await pick("high"); const h = await state(p); say(!h.aa && h.ms === 4 && h.gl === 3, "and back", JSON.stringify([h.aa, h.ms, h.gl]));
	await p.evaluate(() => { window.__ff.Quality.down = 3; window.__ff.Map3D.applyLevel(); }); await wait(2500); const d = await state(p); say(d.ms === 2 && d.w < h.w, "slow phone, step 3: 2 samples, fewer pixels", JSON.stringify([d.ms, d.w]));
	say(!p.errs.length, "no errors", p.errs.join(" | ").slice(0, 300)); await p.context().close();
}
for (const [w, h] of [[320, 568], [1280, 800]]) {
	const p = await open({q: "low"}, [w, h, 1], "prefs/screen").catch(() => null); await wait(500); const q = p.locator("#look"); await q.scrollIntoViewIfNeeded(); await wait(800);
	say(await p.evaluate(() => { const r = document.getElementById("look").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth && document.querySelector("#look img").naturalWidth > 0 && [...document.querySelectorAll("#look :is(b,small)")].every(b => b.scrollWidth <= b.clientWidth); }), "the setting fits " + w);
	await p.screenshot({path: path.join(OUT, `setting-${w}.png`)}); await p.context().close();
}
await b.close(); srv.close();
console.log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
