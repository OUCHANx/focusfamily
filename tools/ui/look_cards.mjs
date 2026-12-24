/* The two small pictures of the setting 画面の雰囲気 (assets/ui/look-clear.webp, look-retro.webp): the same student at the same table of the café, photographed in both looks.
     node ui/look_cards.mjs        again after the rooms or the people have changed much. CHROME=<path> when Chrome is not installed. */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import sharp from "sharp";
process.env.DPR = "2";
process.env.AT ||= "12";
process.env.W ||= "800";
process.env.H ||= "500";
const {serve, launch, shoot} = await import("../scenes.mjs");
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, "../.."), OUT = path.join(HERE, "../shots/look");
const srv = await serve(ROOT), b = await launch(), url = `http://127.0.0.1:${srv.address().port}`;
/* where the picture is cut out, in points of the 800x500 page: face, book, window */
const [x, y, w, h] = (process.env.CUT || "263,108,320,200").split(",").map(Number);
for (const look of ["clear", "retro"]) {
	process.env.PREFS = JSON.stringify({look});
	const f = path.join(OUT, look + ".png"), r = await shoot(b, url, process.env.SCENE || "cafe-seat", f);
	if (r.errs.length) throw Error(r.errs.join(" | "));
	let i = sharp(f).extract({left: x * 2, top: y * 2, width: w * 2, height: h * 2});
	/* retro: one block of the picture stays one block, only shown larger, so that the difference can be seen on a small card */
	if (look === "retro") i = sharp(await i.resize(w / 4, h / 4, {kernel: "nearest"}).png().toBuffer()).resize(320, 200, {kernel: "nearest"});
	else i = i.resize(320, 200);
	const to = path.join(ROOT, "assets/ui", `look-${look}.webp`);
	await i.webp({quality: 82}).toFile(to);
	console.log(to, fs.statSync(to).size);
}
await b.close(); srv.close();
