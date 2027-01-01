/* Link preview picture (assets/og.jpg, 1200x630): our own town at noon, seen from the square, with the name and one Japanese line.
   No head-count on it. Run: CHROME=/opt/pw-browsers/chromium node og.mjs [out.jpg]     VIEW=x,y,z,tx,ty,tz,angle another place to stand */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import {serve, launch, freezeInit, LOOKS} from "./scenes.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = process.argv[2] || path.join(ROOT, "assets", "og.jpg");
const VIEW = (process.env.VIEW || "9.5,5.8,25.5,-2,-1.6,-10,46").split(",").map(Number);
const srv = serve(ROOT, {change: [['const tagBox = $("tags"),', x => "window.__cam=camera;window.__of=scene;\n\t" + x]]}), b = await launch();
const ctx = await b.newContext({viewport: {width: 1200, height: 630}, deviceScaleFactor: 1, timezoneId: "Asia/Tokyo", locale: "ja-JP", serviceWorkers: "block", bypassCSP: true});
/* 1. the town with every piece of the interface hidden, and the camera where a visitor would stand */
const wide = await b.newContext({viewport: {width: 1200, height: 630}, deviceScaleFactor: 2, timezoneId: "Asia/Tokyo", locale: "ja-JP", serviceWorkers: "block", bypassCSP: true});
const p = await wide.newPage();
await p.addInitScript(freezeInit, {scene: "town", look: LOOKS[0], sessions: true, at: 12});
await p.goto(`http://127.0.0.1:${srv.port}/index.html?ff-test&day=${process.env.DAY || "2027-05-08"}#room`);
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
/* 2. the card on top (a sign like those over the town, DESIGN.md) */
const html = `<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8">
<style>
${[700, 800].flatMap(w => ["a", "b"].map(k => `@font-face{font-family:"FF Maru";font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, `assets/fonts/ff-maru-${w}-${k}.woff2`)).toString("base64")}) format("woff2");unicode-range:U+0-FFFF}`)).join("\n")}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;overflow:hidden;font-family:"FF Maru",sans-serif;color:#1a2148;background:#fff}
.bg{position:absolute;inset:0;background:url(${town}) center/cover}
.card{position:absolute;left:44px;bottom:40px;padding:22px 36px 24px;background:#fff;border-radius:6px;box-shadow:0 10px 30px rgba(20,27,74,.28)}
h1{font-size:68px;font-weight:800;line-height:1.1;letter-spacing:.01em}
p{margin-top:4px;font-size:32px;font-weight:700;line-height:1.35}
p+p{margin-top:12px;padding-top:12px;border-top:2px solid #d9deee;font-size:23px}
</style></head><body><div class="bg"></div>
<div class="card"><h1>Focusfamily</h1><p>みんなで集中する、勉強の町</p><p>カメラ・マイク・登録なしで、すぐ使えます</p></div>
</body></html>`;
const c = await ctx.newPage();
await c.setContent(html, {waitUntil: "networkidle"}); await c.evaluate(() => document.fonts.ready);
await c.screenshot({path: OUT, type: "jpeg", quality: 84});
await b.close(); srv.close();
console.log(OUT, fs.statSync(OUT).size);
