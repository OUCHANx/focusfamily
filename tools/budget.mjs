/* Is the app still light enough? Reads the limits from docs/design/3d-budget.md and fails (exit 1) when a number is over its limit or a file has no line.
     node budget.mjs            everything (two browser runs, about 5 minutes)
     node budget.mjs files      sizes only: the program, the 3D files, the pictures (no browser)
     node budget.mjs visit      what a first visit loads until the town is on screen, and until the first room is
     (ROOT=<another copy of the app> measures that one)
     node budget.mjs scenes [scene ...]   triangles and draw calls of one frame in the town, My Home and every room */
import fs from "fs";
import path from "path";
import zlib from "zlib";
import {fileURLToPath} from "url";
import {DIR, order} from "./parts.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(process.env.ROOT || path.join(HERE, "..")), DOC = path.join(HERE, "../docs/design/3d-budget.md");
const [what = "all", ...only] = process.argv.slice(2), all = what === "all";
/* every table row that starts with `name` and holds numbers behind it: {name: [numbers]} */
const LIMIT = Object.fromEntries(fs.readFileSync(DOC, "utf8").split("\n").map(l => l.match(/^\|\s*`([^`]+)`\s*\|(.*)\|\s*$/)).filter(Boolean).map(m => [m[1], m[2].split("|").map(c => c.trim().replace(/,/g, "")).filter(c => /^\d+$/.test(c)).map(Number)]));
let bad = 0;
const n = x => Math.round(x).toLocaleString("en-US"), line = (name, now, unit, i = 0) => {
	const max = LIMIT[name]?.[i], over = max == null || now > max;
	if (over) bad++;
	console.log((over ? "OVER  " : "ok    ") + name.padEnd(28), n(now).padStart(10), unit.padEnd(20), max == null ? "no line in docs/design/3d-budget.md" : "limit " + n(max));
};
/* the program as it travels: gzipped, like GitHub Pages sends it. At the start run the parts of the list in index.html and everything they take from js/ with an import at the top; the rest comes later */
function programSizes() {
	const read = f => fs.readFileSync(path.join(ROOT, f)), kB = f => zlib.gzipSync(read(f)).length / 1000, chain = order(String(read("index.html")));
	/* a copy from before the program stood in parts (ROOT=) */
	if (!chain) return;
	const start = new Set(), take = f => {
		if (start.has(f)) return;
		start.add(f);
		for (const [, a, b] of String(read(f)).matchAll(/^[ \t]*(?:import|export)\b[^;"'()]*?(?:\bfrom\s*)?(?:"(\.[^"]+)"|'(\.[^']+)')/gm)) take(path.posix.join(path.posix.dirname(f), a || b));
	};
	for (const p of chain) take(`${DIR}/${p}.js`);
	const js = fs.readdirSync(path.join(ROOT, "js"), {recursive: true}).map(f => "js/" + f.split(path.sep).join("/")).filter(f => f.endsWith(".js")),
		places = js.filter(f => f.startsWith(DIR + "/") && !start.has(f) && !/\/(scene3d|roomkit|words-en)\.js$/.test(f)).map(f => [f, kB(f)]).sort((a, b) => b[1] - a[1]);
	line("index.html", kB("index.html"), "kB gzipped");
	line("program at the start", [...start].reduce((s, f) => s + kB(f), 0), `kB, ${start.size} files`);
	for (const f of [DIR + "/app.css", DIR + "/words.js", DIR + "/scene3d.js", DIR + "/roomkit.js"]) line(f, kB(f), "kB gzipped");
	line("largest place", places[0][1], "kB, " + path.basename(places[0][0]));
	/* the limit is what the offline copy may grow to: the dictionary that nobody loads is not in it (REST in tools/files.mjs) */
	const kept = js.filter(f => f !== DIR + "/words-en.js");
	line("all of js/", kept.reduce((s, f) => s + kB(f), 0), `kB, ${kept.length} files`);
}
if (all || what === "files") {
	programSizes();
	const walk = d => fs.readdirSync(d, {withFileTypes: true}).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])), size = f => fs.statSync(path.join(ROOT, f)).size / 1000;
	const files = ["assets", "places"].flatMap(d => walk(path.join(ROOT, d))).map(f => path.relative(ROOT, f)).filter(f => !f.endsWith(".DS_Store")), {glbInfo} = await import("./pack-glb.mjs");
	/* a pattern line such as assets/ui/*.webp holds the sum of its files */
	const groups = Object.keys(LIMIT).filter(k => k.includes("*")).map(k => [k, new RegExp("^" + k.replace(/[.]/g, "\\.").replace(/\*/g, "[^/]*") + "$")]), sums = {};
	for (const f of files) { const g = LIMIT[f] ? null : groups.find(([, r]) => r.test(f)); if (g) sums[g[0]] = (sums[g[0]] || 0) + size(f); else line(f, size(f), "kB"); }
	for (const k in sums) line(k, sums[k], "kB together");
	for (const f of files.filter(f => f.endsWith(".glb"))) if (size(f) > 1500) { bad++; console.log("OVER  " + f + " is larger than 1.5 MB: split it or make it lighter"); }
	/* the clothes (assets/folk/) come one by one, when somebody near wears them: no student loads all of them */
	line("all 3D files", files.filter(f => f.endsWith(".glb") && !f.startsWith("assets/folk/")).reduce((s, f) => s + size(f), 0), "kB");
	for (const f of files.filter(f => f.startsWith("assets/folk/"))) if (size(f) > 70) { bad++; console.log("OVER  " + f + " is larger than 70 kB: one thing that can be worn must come at once"); }
	const names = fs.readdirSync(path.join(ROOT, "assets")).filter(f => f.endsWith(".glb"));
	console.log(names.map(f => `${f}: ${n(glbInfo(path.join(ROOT, "assets", f)).tris)} triangles`).join(", "));
}
if (all || what === "visit" || what === "scenes") {
	const T = await import("./scenes.mjs"), b = await T.launch();
	if (all || what === "visit") {
		/* what travels, counted where it is sent: GitHub Pages sends text gzipped and everything else as it is, the script server sends brotli */
		const got = [], seen = [], sent = (u, f) => {
			seen.push(u);
			const body = fs.readFileSync(f), text = /\.(js|html|json|css|webmanifest)$/.test(u) || u === "/" || u.includes("fonts.googleapis.com");
			got.push([u.replace("https://", ""), !text ? body.length : u.includes("jsdelivr") ? zlib.brotliCompressSync(body, {params: {[zlib.constants.BROTLI_PARAM_QUALITY]: 6}}).length : zlib.gzipSync(body).length]);
		};
		const srv = T.serve(ROOT, {plain: true, sent}), at = `http://127.0.0.1:${srv.port}`;
		const ctx = await b.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "ja-JP", timezoneId: "Asia/Tokyo"});
		/* no routes here: they would switch the browser's own cache off, and the offline worker (worker.js) takes what the page has loaded from there. So what is sent twice here travels twice in real life too */
		const p = await ctx.newPage();
		const quiet = async () => { for (let k = -1; k !== got.length; ) { k = got.length; await new Promise(r => setTimeout(r, 2500)); } }, sum = f => got.filter(f || (() => true)).reduce((s, x) => s + x[1], 0) / 1000;
		await p.goto(at + "/");
		await p.waitForFunction(() => !document.getElementById("loading") && document.querySelector("#stage canvas"), null, {timeout: 120000});
		await new Promise(r => setTimeout(r, 1500));
		if (process.env.LIST) console.log(got.map(x => x.join(" ")).join("\n"));
		const show = () => { const m = {}; for (const [u, s] of got) { const k = u.endsWith(".glb") ? "3D files" : /^\/(index.html)?$/.test(u) ? "page" : /three/.test(u) ? "three.js" : /fonts/.test(u) ? "letters" : /supabase/.test(u) ? "server client" : "own pictures and scripts"; m[k] = (m[k] || 0) + s; } return Object.entries(m).map(([k, v]) => `${k} ${n(v / 1000)}`).join(", ") + ` kB, ${got.length} requests`; };
		line("first visit: town", sum(), "kB"); console.log("      " + show());
		const twice = seen.map(u => u.replace(/^\/index\.html$/, "/")).filter((u, i, a) => a.indexOf(u) !== i); if (twice.length) { bad++; console.log("OVER  loaded twice: " + twice.join(", ")); }
		for (const old of ["town.glb"]) if (got.some(x => x[0].endsWith("/" + old))) { bad++; console.log("OVER  " + old + " was loaded although nobody needed it"); }
		await new Promise(r => setTimeout(r, 5000)); await quiet();
		line("first visit: first room", sum(), "kB"); console.log("      " + show());
		await ctx.close(); srv.close();
	}
	if (all || what === "scenes") {
		const srv = T.serve(ROOT), at = `http://127.0.0.1:${srv.port}`;
		for (const s of only.length ? only : ["town", "home", ...T.ROOMS.flatMap(r => [r, r + "-seat"])]) {
			const r = await T.shoot(b, at, s, path.join(HERE, "shots", "budget", s + ".png"));
			line(s, r.tris, "triangles", 0); line(s, r.calls, "draw calls", 1);
			/* the frame that also draws the shadows and everybody outside the picture anew: only when somebody moved */
			line(s, r.shadowTris, "triangles, moved", 2); line(s, r.shadowCalls, "draw calls, moved", 3);
			line(s, r.tex, "kB of pictures", 4);
			if (r.errs.length) { bad++; console.log("ERROR " + s + ": " + r.errs.slice(0, 3).join(" | ").slice(0, 300)); }
		}
		srv.close();
	}
	await b.close();
}
console.log(bad ? `${bad} over the limit: make it lighter, or change docs/design/3d-budget.md and say why in the pull request` : "all within the budget");
process.exit(bad ? 1 : 0);
