/* The app for a check: served from this folder, without the live database, with a way to look inside. Every tool that opens the app in a browser uses this file.

     const srv = site(), b = await launch();      the app as it is; config.js is empty, so the live database is never touched
     await page.goto(srv.url + "index.html#room")
     await ready(page, "town")                    not a guess of so many seconds: the app says itself when its picture stands (below)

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
import {createHash} from "crypto";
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

/* the browser: CHROME=/path/to/chrome, else the one that stands ready on this machine, else the installed Google Chrome. ENGINE=webkit: the engine of Safari (lib/webkit.mjs) */
const READY = "/opt/pw-browsers/chromium";
export const launch = async (o = {}) =>
	process.env.ENGINE === "webkit"
		? (await import("./webkit.mjs")).launch()
		: chromium.launch({
				...(process.env.CHROME ? {executablePath: process.env.CHROME} : fs.existsSync(READY) ? {executablePath: READY} : {channel: "chrome"}),
				...o
			});

/* The picture stands: "town", "home", "room:grand", "room" for any room, a pattern, or nothing for any picture. The app writes it into <html data-ready="…"> (js/app/go.js) when its first frame
   is asked for; here the cover has to be gone as well, the letters have to be there and two frames to be drawn. It throws after ms and says what stands there instead.
   - Where there is no 3D, or a part of its program is missing, the mark never comes: use up(page), or wait for the card #no3d. Without the 3D files (glb: false) it does come: plain shapes stand in.
   - After a tap that leads to another place name that place, otherwise the picture that is about to go counts.
   - The camera still moves for a while afterwards: it comes down over the town, it glides to a seat. Who takes a picture waits for still(page) as well. */
export async function ready(page, what, ms = 90e3) {
	const faults = [],
		hear = e => faults.push(e.message),
		word = what instanceof RegExp ? what.source : what ? `^${what}${what === "room" ? ":" : "$"}` : "";
	page.on("pageerror", hear);
	try {
		await page.waitForFunction(w => {
			const m = document.documentElement.dataset.ready;
			return !!m && new RegExp(w).test(m) && !document.querySelector(".loading:not([hidden])");
		}, word, {timeout: ms, polling: 100});
	} catch (e) {
		const now = await page
			.evaluate(() => {
				const see = q => [...document.querySelectorAll(q)].filter(x => x.checkVisibility()).map(x => x.innerText.replace(/\s+/g, " ").trim().slice(0, 120)).join(" / "),
					o = typeof Oops === "undefined" ? null : Oops;
				return [`the mark says ${document.documentElement.dataset.ready || "nothing"}`, ...[["the cover", ".loading"], ["the card without 3D", "#no3d"], ["the line for a fault", "#errline"]].map(([n, q]) => see(q) && `${n}: ${see(q)}`), o ? !o.up && "the program has not started" : "this is not the page of the app"].filter(Boolean).join("; ");
			})
			.catch(() => "the page does not answer: " + e.message.split("\n")[0]);
		throw new Error(`the picture ${what ? `"${what}" ` : ""}did not come within ${ms / 1e3} s: ${now}${faults.length ? `; faults: ${[...new Set(faults)].slice(0, 3).join(" | ").slice(0, 400)}` : ""}`);
	} finally {
		page.off("pageerror", hear);
	}
	await page.evaluate(() => {
		const frame = () => new Promise(r => requestAnimationFrame(r));
		/* five seconds at most: a page behind another one draws no frames */
		return Promise.race([document.fonts.ready.then(frame).then(frame).then(() => {}), new Promise(r => setTimeout(r, 5e3))]);
	});
}
/* The camera has come to rest (the address needs ?ff-test). By drawn frames, not by the clock: on a slow machine the way down to the town takes as long as its frames do. After ms the check goes on */
export const still = (page, ms = 40e3) =>
	page.evaluate(async ms => {
		if (!window.__ff?.Map3D.camAt) throw new Error("still(page) needs ?ff-test in the address and a picture that stands");
		const end = performance.now() + ms;
		for (let was = [], same = 0; same < 2 && performance.now() < end; ) {
			await new Promise(r => setTimeout(r, 200));
			for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r));
			const now = window.__ff.Map3D.camAt?.() || [];
			same = now.length && now.every((x, i) => Math.abs(x - was[i]) < 0.005) ? same + 1 : 0;
			was = now;
		}
	}, ms);
/* The program runs and answers, with or without a picture */
export const up = (page, ms = 60e3) => page.waitForFunction(() => typeof Oops !== "undefined" && Oops.up, null, {timeout: ms, polling: 100});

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
	if (!inside && !last) return numbered(out);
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
	return numbered(out);
}
/* the number behind ?v= belongs to the text that is really handed out: the offline worker compares the two (right() in worker.js) */
export const number = text => createHash("sha256").update(text).digest("hex").slice(0, 6);
function numbered(out) {
	const page = out["index.html"],
		parts = Object.keys(out).filter(f => f !== "index.html");
	out["index.html"] = Promise.all(parts.map(async f => [f, number(await out[f])])).then(all =>
		all.reduce((html, [f, now]) => {
			const was = html.split(`"${f}": "`)[1]?.split('"')[0];
			return was && was !== now ? html.replace(`"${f}": "${was}"`, `"${f}": "${now}"`).replaceAll(`${f}?v=${was}`, `${f}?v=${now}`) : html;
		}, page)
	);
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
