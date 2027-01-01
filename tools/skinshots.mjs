/* Pictures of one person for the closet and the first choice of the creator: node skinshots.mjs [name …]  →  assets/skins/<name>.webp
   and of everything that can be worn, one strip for each slot (names that begin with wear_): assets/wear/<slot>.webp; wear_face = eyes, brows, mouths, cheeks, heights, builds for the creator
   me_1 …: head and shoulders of the same first looks, for the arched window of a student where 3D cannot be drawn (myPortrait in js/app/friends.js)
   none, every set of clothes (PRESETS of js/avatar.js) and start_1 … (STARTS). Drawn by charlab.html?view=one from assets/folk.glb: run it again whenever the people change. */
import {ROOT, launch, site} from "./lib/app.mjs";
import fs from "fs";
import path from "path";
import sharp from "sharp";
const OUT = process.env.OUT || path.join(ROOT, "assets", "skins");
const srv = site();
fs.mkdirSync(OUT, {recursive: true});
const AVM = await import("../js/avatar.js"), all = ["none", ...Object.keys(AVM.PRESETS), ...AVM.STARTS.map((_, i) => "start_" + (i + 1)), ...AVM.STARTS.map((_, i) => "me_" + (i + 1)), ...new Set(AVM.CATALOG.map(x => "wear_" + x.slot)), "wear_face"], want = process.argv.slice(2);
const b = await launch({args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
let sum = 0;
for (const k of want.length ? want : all) {
	if (k.startsWith("wear_")) {
		const slot = k.slice(5), p = await b.newPage(), f = path.join(OUT, "../wear", slot + ".webp"), n = slot === "face" ? Object.values(AVM.FACE_PICS).reduce((a, b) => a + b) : AVM.CATALOG.filter(x => x.slot === slot).length;
		await p.goto(`http://127.0.0.1:${srv.port}/tools/charlab.html?view=wear&slot=${slot}`);
		await p.waitForFunction(() => window.strip && window.ready, null, {timeout: 120000});
		const w = await sharp(Buffer.from((await p.evaluate(() => window.strip)).split(",")[1], "base64")).resize(112 * n, 144).webp({quality: 82, alphaQuality: 90}).toBuffer();
		fs.mkdirSync(path.dirname(f), {recursive: true}); fs.writeFileSync(f, w); sum += w.length; console.log(k, n, w.length); await p.close();
		continue;
	}
	const me = k.startsWith("me_"), p = await b.newPage({viewport: {width: 240, height: me ? 288 : 300}, deviceScaleFactor: 2});
	await p.goto(`http://127.0.0.1:${srv.port}/tools/charlab.html?view=one&look=${k.replace("me_", "start_")}${me ? "&me=1" : ""}`);
	await p.waitForFunction(() => window.ready, null, {timeout: 90000});
	const f = path.join(OUT, k + ".webp"), w = await sharp(await p.screenshot({omitBackground: true})).resize(...(me ? [240, 288] : [200, 250])).webp({quality: 84, alphaQuality: 90}).toBuffer();
	fs.writeFileSync(f, w);
	sum += w.length;
	console.log(k, w.length);
	await p.close();
}
await b.close();
srv.close();
console.log("together", sum);
