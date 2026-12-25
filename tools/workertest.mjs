/* The offline worker (worker.js) with a stand-in for the browser: an update on a slow line, a new script that does not come, a tap on a notification.
   node tools/workertest.mjs        No browser, about a second. One line per check; exits 1 when one fails. The same things in a real browser: vertest.mjs, nettest.mjs offline. */
import fs from "fs";
import path from "path";
import vm from "vm";
import {createHash, webcrypto} from "crypto";
import {fileURLToPath} from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
	/* the worker waits 3 s for a slow line; here 30 ms */
	CODE = fs.readFileSync(path.join(ROOT, "worker.js"), "utf8").replace("WAIT = 3000", "WAIT = 30"),
	PAGE = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"),
	HOME = "https://ouchanx.github.io/focusfamily/",
	wait = ms => new Promise(r => setTimeout(r, ms)),
	/* what the site gives out for the addresses with a number; the number is the beginning of the file's SHA-256 (tools/files.mjs) */
	GIVES = new Map(),
	/* the page of an older version: every script was a little different then, so it had another number */
	OLD = PAGE.replace(/"\.\/(js\/[^"?]+)\?v=(\w+)"/g, (_, f, v) => {
		const now = fs.readFileSync(path.join(ROOT, f), "utf8"),
			was = "/* before */" + now,
			o = createHash("sha256").update(was).digest("hex").slice(0, 6);
		GIVES.set(HOME + f + "?v=" + v, now).set(HOME + f + "?v=" + o, was);
		return `"./${f}?v=${o}"`;
	}),
	scripts = page => [...new Set([...page.matchAll(/"\.\/(js\/[^"]+\?v=\w+)"/g)].map(m => HOME + m[1]))];
let bad = 0;
const ok = (name, good, x = "") => {
	if (!good) bad++;
	console.log(good ? "ok  " : "FAIL", name, good ? "" : JSON.stringify(x));
};
/* net: what the site gives out now (page), what is lost on the way (lost), how long the page needs (slow), how much later each script comes than the one before it (late),
   no connection (off), which file is still the one from before the update (stale) */
function browser(net) {
	let nth;
	const boxes = new Map(),
		on = {},
		key = q => (typeof q === "string" ? new URL(q, HOME).href : q.url),
		box = name => {
			if (!boxes.has(name)) boxes.set(name, new Map());
			const m = boxes.get(name);
			return {
				match: async q => m.get(key(q))?.clone(),
				put: async (q, r) => void m.set(key(q), r),
				delete: async q => m.delete(key(q)),
				keys: async () => [...m.keys()].map(url => ({url}))
			};
		},
		caches = {
			open: async n => box(n),
			match: async q => {
				for (const n of boxes.keys()) {
					const r = await box(n).match(q);
					if (r) return r;
				}
			},
			keys: async () => [...boxes.keys()],
			delete: async n => boxes.delete(n)
		},
		fetch = async q => {
			const u = key(q);
			if (net.off || net.lost?.test(u)) throw new TypeError("Failed to fetch");
			const page = u === HOME || u === HOME + "index.html";
			if (page && net.slow) await wait(net.slow);
			if (!page && net.late) await wait(net.late * (nth = (nth || 0) + 1));
			return new Response(page ? net.page : net.stale?.test(u) ? "from before" : GIVES.get(u) || "focusfamily " + u, {status: 200, headers: {"content-type": page ? "text/html" : "text/plain"}});
		},
		clients = {list: [], opened: [], claim() {}, matchAll: async () => clients.list, openWindow: async u => clients.opened.push(u)},
		self = {addEventListener: (n, f) => (on[n] = f), clients};
	vm.runInNewContext(CODE, {self, caches, fetch, clients, location: new URL(HOME + "worker.js"), URL, Response, Set, Map, Promise, AbortController, setTimeout, Date, console, crypto: webcrypto});
	const fire = async (n, e) => {
		const later = [];
		let answer;
		on[n]({...e, waitUntil: p => later.push(p), respondWith: p => (answer = p)});
		const r = await Promise.resolve(answer).catch(() => null);
		const text = r && (await r.clone().text());
		/* as in a browser: what is added while it waits is waited for as well */
		for (let i = 0; i < later.length; i++) await later[i].catch(() => {});
		return text;
	};
	return {
		fire,
		clients,
		kept: () => new Set([...boxes.values()].flatMap(m => [...m.keys()])),
		page: () => fire("fetch", {request: {method: "GET", url: HOME, mode: "navigate"}}),
		/* what a page asks for, and the list it hands over once the town stands */
		run: async page => {
			for (const u of scripts(page)) await fire("fetch", {request: {method: "GET", url: u, mode: "cors"}});
		},
		tell: (page, waits) => fire("message", {data: {keep: [], files: scripts(page), page: HOME, waits}})
	};
}
const missing = (b, page) => scripts(page).filter(u => !b.kept().has(u)),
	which = x => (x === PAGE ? "new" : x === OLD ? "old" : "nothing");
{
	ok("the page names its scripts with a number", scripts(PAGE).length > 20 && !scripts(OLD).some(u => scripts(PAGE).includes(u)), scripts(PAGE).length);
	const net = {page: OLD},
		b = browser(net);
	await b.page();
	await b.run(OLD);
	await b.tell(OLD);
	net.off = true;
	ok("without a connection the page opens, with all its scripts", which(await b.page()) === "old" && !missing(b, OLD).length, missing(b, OLD));
	/* the new version comes out; the line is slow: the kept page is shown and works on, then hands over its own list */
	Object.assign(net, {off: false, page: PAGE, slow: 90});
	ok("on a slow line the kept page opens", which(await b.page()) === "old");
	await b.run(OLD);
	await b.tell(OLD);
	net.off = true;
	const x = await b.page();
	ok("next start without a connection: the page that opens has all its scripts", which(x) !== "nothing" && !missing(b, x).length, [which(x), missing(b, x).length]);
}
{
	/* the scripts of the new version come one after the other; in the middle of it the old page, which runs already, hands over its list */
	const net = {page: OLD},
		b = browser(net);
	await b.page();
	await b.run(OLD);
	await b.tell(OLD);
	Object.assign(net, {page: PAGE, slow: 60, late: 4});
	const opening = b.page();
	await wait(110);
	await b.tell(OLD);
	await opening;
	net.off = true;
	const x = await b.page();
	ok("the list of the old page in the middle of an update throws nothing of the new version away", which(x) === "new" && !missing(b, x).length, [which(x), missing(b, x).length]);
}
{
	/* one new script does not come: a whole old version is better than half of a new one */
	const net = {page: OLD},
		b = browser(net);
	await b.page();
	await b.run(OLD);
	await b.tell(OLD);
	Object.assign(net, {page: PAGE, slow: 90, lost: new RegExp(PAGE.match(/js\/avatar\.js\?v=\w+/)[0].replace("?", "\\?"))});
	await b.page();
	await b.tell(OLD);
	net.off = true;
	const x = await b.page();
	ok("a new script that does not come: the old page stays, whole", which(x) === "old" && !missing(b, x).length, [which(x), missing(b, x).length]);
}
{
	/* one server still has the file from before the update, under the new address */
	const net = {page: PAGE, stale: /js\/avatar\.js/},
		b = browser(net),
		one = scripts(PAGE).find(u => u.includes("js/avatar.js")),
		ask = () => b.fire("fetch", {request: {method: "GET", url: one, mode: "cors"}});
	await b.page();
	ok("a file that does not fit its number is handed out but not kept, and neither is the page", (await ask()) === "from before" && missing(b, PAGE).includes(one) && !b.kept().has(HOME + "index.html"), [...b.kept()]);
	net.stale = null;
	await b.page();
	await b.run(PAGE);
	ok("the next time it is asked for again, and everything is kept", (await ask()) === GIVES.get(one) && !missing(b, PAGE).length && b.kept().has(HOME + "index.html"), missing(b, PAGE));
}
{
	/* this worker waits beside an older one, whose page hands over the list */
	const net = {page: PAGE},
		b = browser(net);
	await b.tell(OLD, true);
	net.off = true;
	const x = await b.page();
	ok("while it waits beside an older worker it keeps a whole new version", which(x) === "new" && !missing(b, x).length, [which(x), missing(b, x).length]);
}
{
	const b = browser({page: PAGE}),
		tap = () => b.fire("notificationclick", {notification: {close() {}}});
	let front = "";
	b.clients.list = ["privacy/", "?r=abc#log"].map(u => ({url: HOME + u, focus: async () => (front = u)}));
	await tap();
	ok("a tap on a notification brings the open app to the front, not a page beside it", front === "?r=abc#log" && !b.clients.opened.length, [front, b.clients.opened]);
	b.clients.list = [];
	await tap();
	ok("without an open app the tap opens it", b.clients.opened.join() === HOME + "index.html", b.clients.opened);
}
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
