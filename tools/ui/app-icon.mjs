/* The icon of the app (home screen, tab, shared pages): ともる, the little star of js/tomoru.js, looking out over a cloud. Drawn in code, no picture generator.
     node tools/ui/app-icon.mjs            writes assets/icon-{512,192,180,48}.png      CHROME=<path> when Chrome is not installed
   512 and 192 fill the whole square: phones cut their own shape out of it, and what matters stands in the middle 72 %. 48 (the tab) is the star alone. */
import {chromium} from "playwright-core";
import sharp from "sharp";
import path from "path";
import {fileURLToPath} from "url";
import {tomoru} from "../../js/tomoru.js";
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../assets");
const cloud = (x, y, s, o) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${o}"><circle r="60"/><circle cx="74" cy="-26" r="76"/><circle cx="160" cy="4" r="58"/><rect x="-60" y="0" width="278" height="90"/></g>`,
	twinkle = (x, y, r) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0-10Q1.600-1.600 10 0Q1.600 1.600 0 10Q-1.600 1.600-10 0Q-1.600-1.600 0-10Z" fill="#fff"/>`.replace(/00(?=\D)/g, ""),
	big = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#3f8cf2"/><stop offset=".62" stop-color="#7cc0ff"/><stop offset="1" stop-color="#cfeaff"/></linearGradient></defs><rect width="512" height="512" fill="url(#g)"/>${cloud(-30, 372, 0.9, 0.55)}${cloud(338, 340, 0.9, 0.55)}${twinkle(92, 104, 2.6)}${twinkle(424, 92, 1.9)}${twinkle(436, 214, 1.2)}<g transform="translate(256 448) scale(3.05)">${tomoru("happy")}</g>${cloud(-40, 474, 1.1, 1)}${cloud(196, 492, 1.05, 1)}${cloud(400, 470, 1.1, 1)}</svg>`,
	small = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-58 -122 116 116" width="192" height="192">${tomoru("happy")}</svg>`;
const b = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {channel: "chrome"}),
	p = await b.newPage({viewport: {width: 512, height: 512}}),
	shot = async (svg, w) => (await p.setViewportSize({width: w, height: w}), await p.setContent(`<style>body{margin:0}svg{display:block}</style>${svg}`), p.screenshot({omitBackground: true}));
const a = await shot(big, 512),
	s = await shot(small, 192),
	save = (img, w) => sharp(img).resize(w, w, {kernel: "lanczos3"}).png({palette: true, quality: 95, effort: 10}).toFile(path.join(OUT, `icon-${w}.png`));
for (const w of [512, 192, 180]) await save(a, w);
await save(s, 48);
await b.close();
