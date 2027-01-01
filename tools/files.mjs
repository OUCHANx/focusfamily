/* The addresses of the app's own files carry a short fingerprint of their content (assets/plaza.glb?v=3fa2c1): a changed file has a new
   address, so nobody sees an old picture or script beside a new page, and an unchanged one is never loaded twice (worker.js).
   tools/fmt.mjs calls withFiles() for index.html before every commit; it writes
     - the list FILES in the script (used by asset("assets/…") and by the offline worker),
     - the lines for the scripts in js/ in the import map,
     - ?v=… behind the addresses in <link rel="preload">, "modulepreload" and "stylesheet" and in <img src> of the page itself.
   Letters (assets/fonts), vendor/ and the icons of the home screen keep their plain names. */
import crypto from "crypto";
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* waits for the day when the app speaks English, too: nobody loads it, so the offline worker must not fetch it either */
const REST = ["js/app/words-en.js"];
export function files(root = ROOT) {
	const out = {},
		walk = dir => {
			for (const f of fs.readdirSync(path.join(root, dir), {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
				const p = `${dir}/${f.name}`;
				if (f.isDirectory()) p === "assets/fonts" || walk(p);
				else if (/\.(js|css|json|glb|webp|png)$/.test(f.name) && !/^assets\/icon-/.test(p) && !REST.includes(p)) out[p] = crypto.createHash("sha256").update(fs.readFileSync(path.join(root, p))).digest("hex").slice(0, 6);
			}
		};
	for (const d of ["js", "assets", "places"]) walk(d);
	return out;
}
export function withFiles(html, F = files()) {
	const at = f => `${f}?v=${F[f]}`;
	if (!/const FILES = \{[^}]*\};/.test(html)) return html;
	return html
		.replace(/const FILES = \{[^}]*\};/, () => `const FILES = {\n${Object.entries(F).map(([f, h]) => `\t"${f}": "${h}"`).join(",\n")}\n};`)
		.replace(/(<script type="importmap">)([\s\S]*?)(<\/script>)/, (_, a, json, z) => {
			const m = JSON.parse(json);
			for (const k in m.imports) if (k.startsWith("./js/")) delete m.imports[k];
			for (const f in F) if (/^js\/.*\.js$/.test(f)) m.imports["./" + f] = "./" + at(f);
			return `${a}\n${JSON.stringify(m, null, "\t")}\n${z}`;
		})
		.replace(/<link rel="(?:(?:module)?preload|stylesheet)"(?:"[^"]*"|[^">])*>/g, l => l.replace(/href="(\.\/)?([^"?]+)(?:\?v=\w+)?"/, (all, dot, f) => (F[f] ? `href="${dot || ""}${at(f)}"` : all)))
		.replace(/(<img\b[^>]*?\ssrc=")((?:assets|places)\/[^"?$]+)(?:\?v=\w+)?"/g, (all, img, f) => (F[f] ? `${img}${at(f)}"` : all));
}
