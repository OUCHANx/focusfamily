/* No cloth in the colour of skin: from a few steps away such a jacket looks like a bare shoulder, such trousers like bare legs.
     node clothcheck.mjs
   Every colour of tops, bottoms and whole clothes in the closet, of the ready-made looks and of the made-up people, on every skin; then a free colour (every 9th step of red, green and blue) on every skin.
   Measured as the eye measures (Lab), on the colour that is drawn (tones.cover in js/people/look.js): at least 25 away from the skin and from its shade, or at least 14 and clearly another hue (a cool pink). White and grey may be near: they read as cloth.
   What the closet shows must also be what is worn: a colour of ours is only moved a little, and never on light skin. */
import fs from "fs";
import * as A from "../js/avatar.js";
/* the colours of a person stand in a file that also needs three.js: only that piece is read */
const look = fs.readFileSync(new URL("../js/people/look.js", import.meta.url), "utf8"),
	piece = [/rgb = c => \{[\s\S]*?\n\t\}/, /const mix = [\s\S]*?\n\t\};\n/, /const shadeOf = [\s\S]*?\n\};\n/, /const COVERS = .*\n/, /export const tones = [\s\S]*?\n\};/].map(r => look.match(r)?.[0] ?? (console.log("FAIL  a piece of js/people/look.js is gone:", r), process.exit(1))).join("\n").replace("rgb =", "const rgb =").replaceAll("export ", ""),
	{tones, shadeOf} = await import("data:text/javascript," + encodeURIComponent(piece + "\nexport {tones, shadeOf};"));
let bad = 0, n = 0;
const fail = (...x) => { if (++bad < 25) console.log("FAIL ", ...x); };
/* measured here once more, with the numbers of the standard and not with the short ones of the app */
const lab = c => {
	const [r, g, b] = c.map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)), f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116),
		x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
	return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}, far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), hue = l => (Math.atan2(l[2], l[1]) * 180) / Math.PI, hex = c => "#" + c.map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
const skins = A.SKINS.map(c => tones.skin(c)), pale = skins.map(s => s[0] > 0.93);
const see = (name, c, own) => {
	if (typeof c !== "string" || c[0] !== "#") return;
	skins.forEach((s, i) => {
		n++;
		const x = tones.cover(c, s), l = lab(x);
		if (Math.hypot(l[1], l[2]) > (l[0] > 84 ? 15 : 11)) for (const [w, q] of [["skin", s], ["the shade of skin", shadeOf(s)]]) { const p = lab(q), d = far(l, p), h = Math.abs(hue(l) - hue(p)); if (d < 25 && !(d > 14 && Math.min(h, 360 - h) > 24)) fail(`${name} ${c}: drawn as ${hex(x)}, only ${d.toFixed(1)} from ${w} ${i}`); }
		const moved = far(l, lab(tones.cloth(c)));
		if (own && moved > (pale[i] ? 13 : 26)) fail(`${name} ${c}: on skin ${i} it is drawn as ${hex(x)}, ${moved.toFixed(0)} away from what the closet shows`);
	});
};
for (const it of A.CATALOG) if (["top", "bottom", "fullBody"].includes(it.slot)) { it.palette.forEach((c, i) => see(`${it.id} colour ${i + 1}`, c, true)); for (const k of ["arms", "sock"]) see(`${it.id} ${k}`, it.wear[k], true); }
for (const [k, p] of [...Object.entries(A.PRESETS), ...A.CROWD.map((p, i) => ["made-up look " + i, p])]) for (const s of ["top", "bottom", "fullBody"]) see(`${k}, ${s}`, p[s]?.color, true);
for (let r = 0; r < 256; r += 9) for (let g = 0; g < 256; g += 9) for (let b = 0; b < 256; b += 9) see("free colour", hex([r, g, b].map(v => v / 255)));
console.log(bad ? `${bad} wrong of ${n}` : `all right: ${n} pairs of cloth and skin, none alike`);
process.exit(bad ? 1 : 0);
