/* Link preview picture (assets/og.jpg, 1200x630): our own town at noon, seen from the square, with the name and one Japanese line.
   No head-count on it. Run: CHROME=/opt/pw-browsers/chromium node og.mjs [out.jpg]     VIEW=x,y,z,tx,ty,tz,angle another place to stand */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import {serve, launch, freezeInit, LOOKS} from "./scenes.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = process.argv[2] || path.join(ROOT, "assets", "og.jpg");
const VIEW = (process.env.VIEW || "9.5,5.8,25.5,-2,-1.6,-10,46").split(",").map(Number);
const srv = await serve(ROOT), b = await launch();
const ctx = await b.newContext({viewport: {width: 1200, height: 630}, deviceScaleFactor: 1, timezoneId: "Asia/Tokyo", locale: "ja-JP", serviceWorkers: "block", bypassCSP: true});
/* 1. the town with every piece of the interface hidden, and the camera where a visitor would stand */
const wide = await b.newContext({viewport: {width: 1200, height: 630}, deviceScaleFactor: 2, timezoneId: "Asia/Tokyo", locale: "ja-JP", serviceWorkers: "block", bypassCSP: true});
const p = await wide.newPage(), hook = 'const tagBox = $("tags"),';
await p.route(/index\.html/, async r => {
	const q = await r.fetch(), t = await q.text();
	if (!t.includes(hook)) throw Error("og.mjs: the app changed, not found: " + hook);
	r.fulfill({response: q, body: t.replace(hook, "window.__cam=camera;window.__of=scene;\n\t" + hook)});
});
await p.addInitScript(freezeInit, {scene: "town", look: LOOKS[0], sessions: true, at: 12});
await p.goto(`http://127.0.0.1:${srv.address().port}/index.html?ff-test&day=${process.env.DAY || "2027-05-08"}#room`);
await p.waitForFunction(() => window.__app?.ready(), null, {timeout: 90000, polling: 100});
await p.waitForTimeout(700);
await p.evaluate(([x, y, z, tx, ty, tz, fov]) => {
	document.querySelectorAll("dialog[open]").forEach(d => d.close());
	const c = window.__cam, up = Object.getPrototypeOf(c).updateMatrixWorld;
	/* no signs over the people in a picture outside the app */
	window.__of.traverse(m => { if (m.renderOrder === 4 && m.isInstancedMesh) m.material.opacity = 0; });
	c.updateMatrixWorld = function (...a) {
		c.position.set(x, y, z); c.lookAt(tx, ty, tz);
		if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
		return up.apply(this, a);
	};
	window.__jump(); window.__app.Map3D.shade?.(); window.__app.Map3D.update?.();
}, VIEW);
await p.addStyleTag({content: "body *{visibility:hidden!important}#stage canvas:not(.mini){visibility:visible!important}"});
for (let k = 0; k < 3; k++) { await p.waitForTimeout(900); await p.evaluate(() => window.__app.Map3D.update()); }
const town = "data:image/png;base64," + (await p.screenshot()).toString("base64"); await p.close();
/* 2. the card on top (colours and shapes from DESIGN.md) */
const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8">
<style>
${[700, 800].flatMap(w => ["a", "b"].map(k => `@font-face{font-family:"FF Maru";font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, `assets/fonts/ff-maru-${w}-${k}.woff2`)).toString("base64")}) format("woff2");unicode-range:U+0-FFFF}`)).join("\n")}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;font-family:"FF Maru",sans-serif;color:#26305f;background:#e6f0ff}
.bg{position:absolute;inset:0;background:url(${town}) center/cover}
.card{position:absolute;left:50%;bottom:26px;transform:translateX(-50%);width:640px;padding:14px 28px 18px;background:#fff;border:3px solid #cfdcf5;border-radius:34px;box-shadow:0 7px 0 #b9cbee,0 18px 36px rgba(38,48,95,.18);text-align:center}
h1{font-size:56px;font-weight:800;line-height:1.1;letter-spacing:.01em}
p{margin-top:2px;font-size:29px;font-weight:700;line-height:1.3}
ul{display:flex;gap:12px;justify-content:center;list-style:none;margin-top:10px;padding:0}
li{font-size:20px;font-weight:700;line-height:1;color:#26305f;background:#e6f0ff;border-radius:999px;padding:8px 16px}
</style></head><body><div class="bg"></div>
<div class="card"><h1>Focusfamily</h1><p>みんなで集中する、勉強の町</p><ul><li>カメラなし</li><li>マイクなし</li><li>登録なし</li></ul></div>
</body></html>`;
const c = await ctx.newPage();
await c.setContent(html, {waitUntil: "networkidle"}); await c.evaluate(() => document.fonts.ready);
await c.screenshot({path: OUT, type: "jpeg", quality: 84});
await b.close(); srv.close();
console.log(OUT, fs.statSync(OUT).size);
