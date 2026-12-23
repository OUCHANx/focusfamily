/* Reads the QR codes of js/qr.js back with jsQR (npm i in tools/ installs it; it never goes into the app): every size, every length around the limits, the real addresses.
   node qrtest.mjs */
import {createRequire} from "module";
import {qrMatrix, qrSVG} from "../js/qr.js";
let jsQR;
try {
	jsQR = createRequire(process.env.MODULES ? process.env.MODULES + "/" : import.meta.url)("jsqr");
	jsQR = jsQR.default || jsQR;
} catch (e) {
	console.log("jsqr is missing: run npm install in tools/");
	process.exit(1);
}
const PX = 4;
/* the picture as a camera sees it, with the quiet zone */
const read = m => {
	const n = (m.length + 8) * PX,
		d = new Uint8ClampedArray(n * n * 4).fill(255);
	m.forEach((r, y) =>
		r.forEach((on, x) => {
			if (!on) return;
			for (let a = 0; a < PX; a++)
				for (let b = 0; b < PX; b++) d.fill(0, (((y + 4) * PX + a) * n + (x + 4) * PX + b) * 4, (((y + 4) * PX + a) * n + (x + 4) * PX + b) * 4 + 3);
		})
	);
	return jsQR(d, n, n)?.data;
};
let bad = 0;
const sizes = new Set(),
	base = "https://ouchanx.github.io/focusfamily/",
	texts = [base + "?f=abc", base + "?f=abcdefghij_1234", base + "?g=AB3CD5", "http://127.0.0.1:8080/?f=a_b", "いっしょに勉強しよう"];
for (let l = 1; l <= 213; l++) texts.push((base + "?f=" + "x7_q".repeat(60)).slice(0, l));
for (const s of texts) {
	const m = qrMatrix(s);
	sizes.add(m.length);
	const got = read(m);
	if (got !== s) {
		bad++;
		console.log("FAIL", s.length, s, "→", got);
	}
}
let long = false;
try {
	qrMatrix("x".repeat(214));
} catch (e) {
	long = true;
}
if (!long || !/aria-label="&#60;a"/.test(qrSVG("x", "<a"))) bad++;
console.log(bad ? `${bad} FAILED` : `ok: ${texts.length} codes read back, ${sizes.size} sizes`);
process.exit(bad ? 1 : 0);
