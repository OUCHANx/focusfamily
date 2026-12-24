/* Pictures of one person for the closet and the first choice of the creator: node skinshots.mjs [name …]  →  assets/skins/<name>.webp
   and of everything that can be worn, one strip for each slot (names that begin with wear_): assets/wear/<slot>.webp
   none, every set of clothes (PRESETS of js/avatar.js) and start_1 … (STARTS). Drawn by charlab.html?view=one from assets/chibi.glb: run it again whenever the people change. */
import {chromium} from "playwright-core";
import http from "http";
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import sharp from "sharp";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), OUT = process.env.OUT || path.join(ROOT, "assets", "skins");
const T = {".html": "text/html; charset=utf-8", ".js": "text/javascript", ".glb": "model/gltf-binary", ".json": "application/json"};
const srv = http.createServer((q, s) => {
	const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname));
	if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return s.writeHead(404), s.end();
	s.writeHead(200, {"content-type": T[path.extname(f)] || "application/octet-stream"});
	fs.createReadStream(f).pipe(s);
}).listen(0);
fs.mkdirSync(OUT, {recursive: true});
const AVM = await import("../js/avatar.js"), all = ["none", ...Object.keys(AVM.PRESETS), ...AVM.STARTS.map((_, i) => "start_" + (i + 1)), ...new Set(AVM.CATALOG.map(x => "wear_" + x.slot))], want = process.argv.slice(2);
const b = await chromium.launch({executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
let sum = 0;
for (const k of want.length ? want : all) {
	if (k.startsWith("wear_")) {
		const slot = k.slice(5), p = await b.newPage(), f = path.join(OUT, "../wear", slot + ".webp"), n = AVM.CATALOG.filter(x => x.slot === slot).length;
		await p.goto(`http://127.0.0.1:${srv.address().port}/tools/charlab.html?view=wear&slot=${slot}`);
		await p.waitForFunction(() => window.strip && window.ready, null, {timeout: 120000});
		const w = await sharp(Buffer.from((await p.evaluate(() => window.strip)).split(",")[1], "base64")).resize(112 * n, 144).webp({quality: 82, alphaQuality: 90}).toBuffer();
		fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, w); sum += w.length; console.log(k, n, w.length); await p.close();
		continue;
	}
	const p = await b.newPage({viewport: {width: 240, height: 300}, deviceScaleFactor: 2});
	await p.goto(`http://127.0.0.1:${srv.address().port}/tools/charlab.html?view=one&look=${k}`);
	await p.waitForFunction(() => window.ready, null, {timeout: 90000});
	const f = path.join(OUT, k + ".webp"), w = await sharp(await p.screenshot({omitBackground: true})).resize(200, 250).webp({quality: 84, alphaQuality: 90}).toBuffer();
	fs.writeFileSync(f, w);
	sum += w.length;
	console.log(k, w.length);
	await p.close();
}
await b.close();
srv.close();
console.log("together", sum);
