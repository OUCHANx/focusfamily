/* The app for a check: served from this folder, without the live database, with a way to look inside. Every tool that opens the app in a browser uses this file.

     const srv = site(), b = await launch();      the app as it is; config.js is empty, so the live database is never touched
     await page.goto(srv.url + "index.html#room")

   What can be asked for, site({…}):
     api      address of a stand-in server (mock-supabase.mjs) that the app takes for its database
     config   the whole text of config.js instead of that; false: the real file
     inside   true: window.__in("code") runs code inside the program. All names of all parts (js/app/) can be read, and what is a let there can be changed.
              A function is handed over as text: page.evaluate(c => __in(c), `(${f})()`). The policy line, which forbids such a thing, is taken out of the page
     last     code that runs inside the program as soon as it has started, for example "window.__t = {P, Chat, get S() { return S; }}"
     change   [[old text, new text], …] for the page or the program; a function gets the old text. Each old text has to stand there exactly once,
              otherwise the check stops: a change of the app that takes the hook away is seen
     glb      false: the 3D files answer 404, the app shows itself without 3D
     block    path => true for files that shall be missing
     on       (request, answer, path, say) => true when it has answered by itself; say(text, type) answers with a text
     sent     (path, file) is told what was handed out
     headers  more lines for every answer, for example {"cache-control": "no-cache"}
     root     another folder with the app; port: the same port again

   The answer is the server itself (node:http) with .url, .port and .text(file), the text that it hands out for a file of the app. launch() starts the browser.
   A check that only reads the program needs neither: program() in tools/parts.mjs. */
import fs from "fs";
import http from "http";
import path from "path";
import {chromium} from "playwright-core";
import {ROOT, programOf} from "../source.mjs";
import {DIR, order, split} from "../parts.mjs";

export {ROOT};
export const TYPES = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript",
	".mjs": "text/javascript",
	".css": "text/css",
	".json": "application/json",
	".webmanifest": "application/manifest+json",
	".webp": "image/webp",
	".png": "image/png",
	".jpg": "image/jpeg",
	".svg": "image/svg+xml",
	".glb": "model/gltf-binary",
	".woff2": "font/woff2"
};

/* the browser: CHROME=/path/to/chrome, else the one that stands ready on this machine, else the installed Google Chrome */
const READY = "/opt/pw-browsers/chromium";
export const launch = (o = {}) =>
	chromium.launch({
		...(process.env.CHROME ? {executablePath: process.env.CHROME} : fs.existsSync(READY) ? {executablePath: READY} : {channel: "chrome"}),
		...o
	});

const read = (root, f) => fs.readFileSync(path.join(root, f), "utf8"),
	POLICY = /<meta http-equiv="Content-Security-Policy"[^>]*>/;
/* window.__in for a program in parts: one object holds every name of every part, and code runs "with" it, as if it stood there. It is there before the first part */
const LOOK = `<script>window.__names = Object.create(null);
window.__in = c => new Function("__s", "__c", "with (__s) { return eval(__c) }")(window.__names, c);</script>`;
async function names(file, src) {
	const p = split(src),
		own = [...(await programOf(file, p.body)).code[0].names.keys()],
		/* what a part takes from the files of js/, import * as X and import {a, b as c} */
		others = [...(p.links + p.body).matchAll(/^import ([^;"]+?) from "\.\.\/[^"]+";/gm)].flatMap(m => m[1].replace(/\* as|[{}\s]+/g, " ").split(",").map(x => x.trim().split(" as ").pop().trim())).filter(Boolean),
		get = n => `${n}: {configurable: true, get: () => ${n}`;
	return `\n;Object.defineProperties(window.__names ?? {}, {${[...own.map(n => get(n) + `, set: v => (${n} = v)}`), ...others.map(n => get(n) + "}")].join(", ")}});\n`;
}
/* the files of the app after the changes that a check asks for: file → text, or the promise of one */
function changed({root, inside, last, change = []}) {
	const out = {"index.html": read(root, "index.html")},
		chain = order(out["index.html"]);
	if (chain) for (const f of fs.readdirSync(path.join(root, DIR))) if (f.endsWith(".js")) out[`${DIR}/${f}`] = read(root, `${DIR}/${f}`);
	for (const [a, b] of change) {
		const at = Object.keys(out).filter(f => out[f].includes(a)),
			n = at.reduce((s, f) => s + out[f].split(a).length - 1, 0);
		if (n !== 1) throw new Error(`the app has changed: this text stands there ${n} times instead of once: ${a.slice(0, 120)}`);
		out[at[0]] = out[at[0]].replace(a, typeof b === "function" ? b : () => b);
	}
	if (!inside && !last) return out;
	const html = out["index.html"].replace(POLICY, "");
	if (!chain) {
		const end = html.lastIndexOf("</script>"),
			from = html.indexOf(">", html.lastIndexOf("<script", end)) + 1;
		out["index.html"] = `${html.slice(0, from)}window.__in = c => eval(c);${html.slice(from, end)}${last || ""}\n${html.slice(end)}`;
	} else {
		out["index.html"] = html.replace("<script", LOOK + "<script");
		const boot = `${DIR}/${chain.at(-1)}.js`;
		for (const [f, src] of Object.entries(out)) if (f.startsWith(DIR)) out[f] = names(f, src).then(x => src + x + (f === boot && last ? `window.__in(${JSON.stringify(last)});\n` : ""));
	}
	return out;
}
export function site(o = {}) {
	const root = path.resolve(o.root || ROOT),
		config = o.config ?? (o.api ? `window.FOCUSFAMILY_CONFIG = {supabaseUrl: "${o.api}", supabaseKey: "test"};` : "window.FOCUSFAMILY_CONFIG = {};"),
		mine = o.inside || o.last || o.change?.length ? changed({...o, root}) : {},
		srv = http.createServer(async (q, s) => {
			const u = decodeURIComponent(new URL(q.url, "http://x").pathname),
				say = (text, type = TYPES[".html"], code = 200) => (s.writeHead(code, {"content-type": type, ...o.headers}), s.end(text), true);
			if (await o.on?.(q, s, u, say)) return;
			if (u === "/config.js" && config !== false) return say(config, TYPES[".js"]);
			const f = (u.endsWith("/") ? u + "index.html" : u).slice(1),
				at = path.join(root, f),
				type = TYPES[path.extname(f)] || "application/octet-stream";
			if ((o.glb === false && f.endsWith(".glb")) || o.block?.(u) || !at.startsWith(root) || !fs.existsSync(at) || fs.statSync(at).isDirectory()) return say("", "text/plain", 404);
			o.sent?.(u, at);
			if (f in mine) return say(await mine[f], type);
			s.writeHead(200, {"content-type": type, ...o.headers});
			fs.createReadStream(at).pipe(s);
		});
	srv.listen(o.port || 0);
	srv.port = o.port || srv.address().port;
	srv.url = `http://localhost:${srv.port}/`;
	srv.text = async f => mine[f] ?? read(root, f);
	return srv;
}
