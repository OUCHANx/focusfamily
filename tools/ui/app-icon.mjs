/* The icon of the app (home screen, tab, shared pages): one lit window in the dark, ともる (js/tomoru.js) leans out over its sill, the scarf hangs over it. Drawn in code, flat, no picture generator, no browser.
     node tools/ui/app-icon.mjs            writes assets/icon-{512,192,180,48}.png
   The pane is a warm orange and not pale, so that the yellow star is seen at 16 px; frame and bars say "window" (without them it was a glass dome).
   Tried beside it (31 December 2026): a house by day (like every app for homes), the first letter made of lit windows (an office), a window with a face of its own (a ghost).
   512 and 192 (Android) are cut to any shape by the phone: all that matters stands in the middle circle of 80 %. 180 (iPhone) and 48 (the tab, round corners of its own) are closer. */
import path from "path";
import {fileURLToPath} from "url";
import sharp from "sharp";
import {tomoru} from "../../js/tomoru.js";
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../assets");
const SILL = 388,
	at = 'transform="translate(256 432) scale(2.4)"',
	/* the scarf once more, in front of the sill */
	scarf = tomoru("happy").match(/<path d="M-36-40[^>]*>/)[0],
	/* m: how much of the ground shows around the window (the side of the picture) */
	icon = (m, r = 0) => {
		const box = [256 - m / 2, 240 - m / 2, m, m];
		return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(" ")}"><defs><clipPath id="c"><path d="M0 0h512v${SILL}H0z"/></clipPath></defs>
		<rect ${["x", "y", "width", "height"].map((k, i) => `${k}="${box[i]}"`).join(" ")} rx="${r}" fill="#1f2a63"/>
		<path fill="#f0713f" stroke="#fff3dc" stroke-width="36" stroke-linejoin="round" d="M112 ${SILL}V228a144 144 0 0 1 288 0v${SILL - 228}z"/><path stroke="#fff3dc" stroke-width="16" d="M256 84v304M112 232h288"/>
		<g clip-path="url(#c)"><g ${at}>${tomoru("happy")}</g></g>
		<rect x="74" y="${SILL}" width="364" height="44" rx="12" fill="#fff3dc"/><g ${at}>${scarf}</g></svg>`;
	},
	save = (svg, w) => sharp(Buffer.from(svg), {density: 144}).resize(w, w, {kernel: "lanczos3"}).png({palette: true, quality: 95, effort: 10}).toFile(path.join(OUT, `icon-${w}.png`));
for (const w of [512, 192]) await save(icon(560), w);
await save(icon(470), 180);
await save(icon(420, 90), 48);
