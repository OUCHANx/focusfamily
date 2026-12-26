/* The offline worker (worker.js) with a stand-in for the browser: an update on a slow line, a new script that does not come or does not fit, two tabs, a tap on a notification.
   node tools/workertest.mjs        No browser, about a second. One line per check; exits 1 when one fails. The same things in a real browser: vertest.mjs, nettest.mjs offline. */
import fs from "fs";
import path from "path";
import vm from "vm";
import {createHash, webcrypto} from "crypto";
import {fileURLToPath} from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
	/* the worker waits 3 s for a slow line; here 30 ms, or net.patience */
	CODE = fs.readFileSync(path.join(ROOT, "worker.js"), "utf8").replace("WAIT = 3000", "WAIT = PATIENCE"),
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
   no connection (off), which file is still the one from before the update (stale; oldStore: only in the browser's own store, a request past it brings the right one), what was asked for (log) */
function browser(net, boxes = new Map()) {
	let nth;
	const on = {},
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
		fetch = async (q, {cache} = {}) => {
			const u = key(q),
				stale = net.stale?.test(u) && !(net.oldStore && cache === "reload");
			net.log?.push(u);
			if (net.off || net.lost?.test(u)) throw new TypeError("Failed to fetch");
			const page = u === HOME || u === HOME + "index.html";
			if (page && net.slow) await wait(net.slow);
			if (!page && net.late) await wait(net.late * (nth = (nth || 0) + 1));
			return new Response(page ? net.page : stale ? "from before" : GIVES.get(u) || "focusfamily " + u, {status: 200, headers: {"content-type": page ? "text/html" : "text/plain"}});
		},
		clients = {list: [], opened: [], claim() {}, matchAll: async () => clients.list, openWindow: async u => clients.opened.push(u)},
		self = {addEventListener: (n, f) => (on[n] = f), clients};
	vm.runInNewContext(CODE, {PATIENCE: net.patience || 30, self, caches, fetch, clients, location: new URL(HOME + "worker.js"), URL, Response, Set, Map, Promise, AbortController, setTimeout, Date, console, crypto: webcrypto});
	/* then: called as soon as the answer is there, while the worker may still be busy */
	const fire = async (n, e, then) => {
		const later = [];
		let answer;
		on[n]({...e, waitUntil: p => later.push(p), respondWith: p => (answer = p)});
		const r = await Promise.resolve(answer).catch(() => null);
		const text = r && (await r.clone().text());
		then?.();
		/* as in a browser: what is added while it waits is waited for as well */
		for (let i = 0; i < later.length; i++) await later[i].catch(() => {});
		return text;
	};
	return {
		fire,
		clients,
		boxes,
		box,
		kept: () => new Set([...boxes.values()].flatMap(m => [...m.keys()])),
		page: then => fire("fetch", {request: {method: "GET", url: HOME, mode: "navigate"}}, then),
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
/* somebody who used the version before, up to now */
const student = async more => {
	const net = {page: OLD, patience: more?.late || more?.slow ? 30 : 3000},
		b = browser(net);
	await b.page();
	await b.run(OLD);
	await b.tell(OLD);
	Object.assign(net, {page: PAGE, log: []}, more);
	return [net, b];
};
{
	const [net, b] = await student({page: OLD});
	ok("nothing new: only the page is asked for", which(await b.page()) === "old" && net.log.join() === HOME, net.log);
}
{
	const [, b] = await student();
	let open;
	const x = await b.page(() => (open = missing(b, PAGE).length));
	ok("a new version opens at once, and all its scripts are here before it does", which(x) === "new" && open === 0, [which(x), open]);
}
{
	/* the page is small and comes quickly, its scripts take longer than the 3 s */
	const [net, b] = await student({late: 3}),
		x = await b.page();
	ok("the page is quick, its program is not: the kept version opens", which(x) === "old" && !missing(b, OLD).length, which(x));
	net.late = 0;
	ok("and the new one the next time", which(await b.page()) === "new" && !missing(b, PAGE).length, missing(b, PAGE));
}
{
	const [net, b] = await student({stale: /js\/avatar\.js/, oldStore: true}),
		x = await b.page();
	ok("a wrong script in the browser's own store is asked for once more, and the new version opens", which(x) === "new" && !missing(b, PAGE).length && net.log.filter(u => u.includes("js/avatar.js")).length === 2, [which(x), missing(b, PAGE)]);
}
{
	/* a server that still has the old file, or a filter that changes it each time */
	const [, b] = await student({stale: /js\/avatar\.js/}),
		x = await b.page();
	ok("a script that stays wrong: the kept version opens, whole", which(x) === "old" && !missing(b, OLD).length, which(x));
	await b.box("focusfamily-files").put(HOME + "?late", new Response(String(Date.now() - 3700e3)));
	ok("after an hour the new one is shown as it comes", which(await b.page()) === "new" && !b.kept().has(scripts(PAGE).find(u => u.includes("js/avatar.js"))));
}
{
	const [net, b] = await student({page: "<title>This site is blocked</title>"}),
		x = await b.page();
	net.off = true;
	ok("what a filter puts in the place of the page is shown, but not kept", x === net.page && which(await b.page()) === "old", x);
}
{
	/* the page has heard of the new version: 「更新する」 opens it also when the line is bad by then */
	const [net, b] = await student();
	await b.fire("message", {data: {next: "2099.01.01"}});
	net.late = 40;
	ok("a new version that was announced is here already", which(await b.page()) === "new" && !missing(b, PAGE).length, missing(b, PAGE));
}
{
	const [, b] = await student(),
		gone = () => missing(b, OLD).length;
	b.clients.list = [{url: HOME}, {url: HOME}];
	await b.page();
	await b.tell(PAGE);
	const two = gone();
	b.clients.list = [{url: HOME}];
	await b.tell(PAGE);
	ok("while another tab may still run the old version its files stay, then they go", two === 0 && gone() > 20, [two, gone()]);
}
{
	/* the first worker with these numbers kept files without looking at them */
	const b = browser({page: PAGE}),
		one = scripts(PAGE).find(u => u.includes("js/avatar.js"));
	await b.box("focusfamily-files").put(one, new Response("from before"));
	await b.tell(PAGE);
	ok("a wrong copy of an older worker is thrown away and fetched again", (await b.fire("fetch", {request: {method: "GET", url: one, mode: "cors"}})) === GIVES.get(one));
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
	/* a browser without import maps asks for the parts without their number: they must be those of the page that it shows */
	const parts = scripts(PAGE).map(u => u.split("?")[0]),
		of = (page, u) => GIVES.get(scripts(page).find(s => s.startsWith(u + "?"))),
		/* how many parts come from the page's own version */
		fit = async (b, page) => {
			let n = 0;
			for (const url of parts) if ((await b.fire("fetch", {request: {method: "GET", url, mode: "cors"}})) === of(page, url)) n++;
			return n;
		},
		all = parts.length,
		net = {page: OLD},
		b = browser(net);
	await b.page();
	await b.fire("message", {data: {keep: parts, files: scripts(OLD), page: HOME}});
	ok("no import maps: every part comes in the version of its page", (await fit(b, OLD)) === all);
	ok("and nothing is kept a second time, without its number", !parts.some(u => b.kept().has(u)), [...b.kept()]);
	/* the parts of the new version need longer than the 3 s: the old page opens, and meanwhile the new one is kept */
	Object.assign(net, {page: PAGE, late: 3});
	const x = await b.page();
	ok("no import maps, a slow line: the old page still gets the old parts when the new page is kept already", which(x) === "old" && (await b.box("focusfamily-files").match(HOME + "index.html").then(r => r.text())) === PAGE && (await fit(b, OLD)) === all, which(x));
	const again = browser(net, b.boxes);
	ok("…also after the browser has stopped the worker and started it anew", (await fit(again, OLD)) === all, [await fit(again, OLD), all]);
	net.late = 0;
	const y = await b.page();
	ok("no import maps: the new page gets the new parts", which(y) === "new" && (await fit(b, PAGE)) === all, [which(y), await fit(b, PAGE), all]);
	/* the browser may stop the worker between the page and its parts */
	const c = browser(net, b.boxes);
	net.off = true;
	ok("no import maps: a worker that was started anew finds them too, also without a connection", (await fit(c, PAGE)) === all, [await fit(c, PAGE), all]);
	/* a filter changes one script each time, so no page is ever kept: then the parts come from the network like the page, not from an earlier visit */
	const odd = {page: OLD, stale: /js\/avatar\.js/},
		d = browser(odd),
		come = () => d.fire("fetch", {request: {method: "GET", url: parts[0], mode: "cors"}});
	await d.page();
	await come();
	odd.log = [];
	await d.page();
	await come();
	ok("no import maps, no page can be kept: a part is asked for each time", odd.log.includes(parts[0]) && !d.kept().has(parts[0]), odd.log.slice(0, 3));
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
