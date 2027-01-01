/* Does everything exist that the site names? No browser, a few seconds. Exit 1 when
     - a page, a style, the program, the offline worker or the manifest names a file of our own that is not there. Large and small letters count:
       GitHub Pages finds "assets/Kit.glb" only under exactly this name, a computer at home often finds it anyway,
     - the program looks for an id (or a page links to one) that neither the page has nor the program makes,
     - an id stands twice in a page (the program only ever finds the first one),
     - the program asks for an icon that is not drawn,
     - the program uses a name that nobody has made (a call to it stops everything behind it).
     node refcheck.mjs            (ROOT=/other/checkout for another copy) */
import fs from "fs";
import path from "path";
import vm from "vm";
import {pathToFileURL} from "url";
import {ROOT, readPage, strings, unknown, listOf, text, line, at as placeOf} from "./source.mjs";
import {sheet, SHEET} from "./parts.mjs";

/* files whose name is put together at run time: what the unknown part can be */
const FILES = {
	"places/*.webp": p => listOf(p, "MAPS"),
	"places/s/*.webp": p => listOf(p, "MAPS"),
	"assets/items/*.png": p => listOf(p, "CATALOG"),
	"assets/skins/*.webp": () => null,
	"assets/wear/*.webp": () => null,
	/* the first choice of the creator, start_1 to start_8; tools/peoplecheck.mjs counts them */
	"assets/skins/start_*1.webp": () => null,
	/* the same eight as portraits */
	"assets/skins/me_*1.webp": () => null,
	/* one thing that can be worn, from near: only names that stand in the list of files (NEAR_FILES in js/app/files3d.js) or in assets/folk.glb are asked for */
	"assets/folk/*.glb": () => null
};
/* ids that the program takes from somewhere else, written as in the code, and where they are checked */
const OPEN = {
	"$(b.dataset.click)": "the data-click of the page, checked below",
	"$(k)": "the numbers at the top: wSt, wAk, wCo"
};

const bad = new Set(),
	wrong = s => bad.add(s),
	read = f => fs.readFileSync(path.join(ROOT, f), "utf8"),
	listing = new Map();
/* a file by its exact name, or a folder with a page; the names come from the folder itself, so small and large letters count on every computer */
const names = dir => {
	if (!listing.has(dir)) listing.set(dir, fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir)) : []);
	return listing.get(dir);
};
const exists = f => {
	let at = "";
	for (const part of f.split("/")) {
		if (!names(at).includes(part)) return false;
		at = at ? at + "/" + part : part;
	}
	return true;
};
const HOME = (fs.existsSync(path.join(ROOT, "site.config.json")) && JSON.parse(read("site.config.json")).base) || "";
let files = 0,
	ids = 0;
const seen = new Set();
/* where: the file (and line) that names it; from: the folder the address starts from */
function file(name, where, from = "") {
	let u = name.trim().replace(/&amp;/g, "&");
	if (HOME && u.startsWith(HOME)) (u = u.slice(HOME.length)), (from = "");
	if (!u || /^(#|\?|[a-z][\w+.-]*:|\/\/)/i.test(u)) return null;
	u = decodeURIComponent(u.split(/[?#]/)[0]);
	let f = path.posix.normalize(path.posix.join(from, u));
	if (f === "." || f === "./") f = "index.html";
	if (f.endsWith("/")) f += "index.html";
	else if (!path.posix.extname(f) && exists(f + "/index.html")) f += "/index.html";
	if (!seen.has(f)) files++;
	seen.add(f);
	if (!exists(f)) {
		const near = names(path.posix.dirname(f) === "." ? "" : path.posix.dirname(f)).find(n => n.toLowerCase() === path.posix.basename(f).toLowerCase());
		wrong(`${where}: the file ${f} does not exist${near ? ` (there is "${near}": large and small letters must be the same)` : ""}`);
	}
	return f;
}
/* the program says a name with an unknown part */
function pattern(page, p, where) {
	if (!FILES[p]) {
		wrong(`${where}: file names "${p}" are put together at run time: add a line to FILES in tools/refcheck.mjs`);
		return;
	}
	const l = FILES[p](page);
	if (l) for (const x of l) file(p.replace("*", x), where);
	else if (!names(path.posix.dirname(p)).length) wrong(`${where}: the folder of ${p} is empty`);
}

/* ---------- pages ---------- */
const lineOf = (s, i) => s.slice(0, i).split("\n").length,
	idsOf = html => new Set([...html.matchAll(/\sid=["']?([\w-]+)/g)].map(m => m[1])),
	PAGES = ["index.html", "admin.html"];
(function look(dir) {
	for (const n of names(dir)) {
		const f = dir ? dir + "/" + n : n;
		if (/^(\.|tools$|docs$|supabase$|vendor$|assets$|places$|js$)/.test(f)) continue;
		if (f.endsWith("/index.html")) PAGES.push(f);
		else if (!path.extname(n) && fs.statSync(path.join(ROOT, f)).isDirectory()) look(f);
	}
})("");
const ROW = /\s(?:src|href|poster)="([^"$]*)"/g;
/* an address that may point to a part of a page: help/#tsurai */
function link(name, where, from) {
	const f = file(name, where, from),
		id = name.match(/#([\w-]+)$/)?.[1];
	if (f && id && f.endsWith(".html") && f !== "index.html" && exists(f) && !idsOf(read(f)).has(id)) wrong(`${where}: ${f} has no part with the id "${id}"`);
}
function markup(html, name, from, own) {
	for (const m of html.matchAll(ROW)) {
		if (m[1].startsWith("#") && m[1].length > 1 && own && !/^#(room|log|exam|story|prefs)$/.test(m[1])) own(m[1].slice(1), `${name}:${lineOf(html, m.index)}`);
		link(m[1], `${name}:${lineOf(html, m.index)}`, from);
	}
	for (const m of html.matchAll(/\ssrcset="([^"$]*)"/g)) for (const s of m[1].split(",")) file(s.trim().split(/\s+/)[0], `${name}:${lineOf(html, m.index)}`, from);
	for (const m of html.matchAll(/<meta (?:property|name)="(?:og|twitter):(?:image|url)" content="([^"]+)"/g)) file(m[1], `${name}:${lineOf(html, m.index)}`, from);
	for (const m of html.matchAll(/url\((["']?)([^"')$]+)\1\)/g)) file(m[2], `${name}:${lineOf(html, m.index)}`, from);
}
for (const f of PAGES) {
	const html = read(f),
		have = idsOf(html),
		app = f === "index.html" || f === "admin.html";
	/* the program inside index.html and admin.html is looked at below */
	const only = app ? html.replace(/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/g, s => s.replace(/[^\n]/g, " ")) : html;
	const once = new Set();
	for (const m of only.replace(/<style\b[^>]*>[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, s => s.replace(/[^\n]/g, " ")).matchAll(/<[a-z][^>]*?\sid=["']?([\w-]+)/gi)) once.has(m[1]) ? wrong(`${f}:${lineOf(html, m.index)}: the id "${m[1]}" stands twice in this page`) : once.add(m[1]);
	markup(only, f, path.posix.dirname(f) === "." ? "" : path.posix.dirname(f), app ? null : (id, w) => have.has(id) || wrong(`${w}: a link to #${id}, which this page does not have`));
	if (!app) for (const m of html.matchAll(/\b(?:for|aria-labelledby|aria-controls|aria-describedby)="([^"]+)"/g)) for (const id of m[1].split(/\s+/)) if (!have.has(id)) wrong(`${f}:${lineOf(html, m.index)}: names the id "${id}", which this page does not have`);
}

/* ---------- programs ---------- */
const LOOKUP = /^(\$|document\.getElementById)$/,
	SELECT = /(^|\.)(querySelector|querySelectorAll|closest|matches)$/,
	OWN = /^(?:\.\/)?(?:assets|places|js|vendor)\/[\w./-]*\.\w+$|^(?:version\.json|manifest\.webmanifest|config\.js|worker\.js|sw\.js)$/;
const pieces = n => (n.type === "StringLiteral" ? [n.value] : n.type === "TemplateLiteral" ? n.quasis.map(q => q.value.cooked) : null);
/* the program of js/app/ is read as one with index.html */
for (const name of ["index.html", "admin.html", ...fs.readdirSync(path.join(ROOT, "js"), {recursive: true}).filter(f => f.endsWith(".js") && !f.startsWith("app")).map(f => "js/" + f)]) {
	const page = await readPage(name),
		inPage = name.endsWith(".js") ? "" : page.body,
		have = idsOf(inPage),
		at = n => placeOf(page, n),
		wanted = new Map(),
		want = (id, where) => wanted.has(id) || wanted.set(id, where),
		parts = new Map(),
		made = [];
	for (const n of unknown(page)) wrong(`${at(n)}: the program uses "${n.name}", which nobody has made (if the browser brings it, add it to BROWSER in tools/source.mjs)`);
	/* what the program itself puts into the page */
	for (const n of page.nodes) {
		if (n.type === "StringLiteral") for (const m of n.value.matchAll(/\sid=["']?([\w-]+)/g)) have.add(m[1]);
		if (n.type === "TemplateLiteral")
			n.quasis.forEach((q, i) => {
				for (const m of q.value.cooked.matchAll(/\sid=["']?([\w-]+)["' >]/g)) have.add(m[1]);
				const open = q.value.cooked.match(/\sid=["']?([\w-]*)$/);
				if (open && n.expressions[i]) made.push(...strings(page, n.expressions[i]).map(x => open[1] + (x.text ?? x.any) + n.quasis[i + 1].value.cooked.match(/^[\w-]*/)[0]));
			});
		if (n.type === "AssignmentExpression" && n.left.property?.name === "id" && !n.left.computed) made.push(...strings(page, n.right).map(x => x.text ?? x.any));
		if (n.type === "CallExpression" && /\.setAttribute$/.test(text(n.callee)) && n.arguments[0]?.value === "id") made.push(...strings(page, n.arguments[1]).map(x => x.text ?? x.any));
	}
	for (const m of made) if (!m.includes("*")) have.add(m);
	/* $("x"), getElementById("x"), "#x" in a selector or in a list of selectors */
	for (const c of page.calls) {
		const f = text(c.callee),
			a = c.arguments[0];
		if (!a) continue;
		if (LOOKUP.test(f) && !/^id$/.test(text(a)))
			for (const x of strings(page, a)) {
				if (x.text !== undefined) x.text && want(x.text, at(c));
				else if (/[^*]/.test(x.any)) parts.set(x.any, at(c));
				else if (!OPEN[text(c)]) wrong(`${at(c)}: cannot see which id ${text(c).slice(0, 60)} looks for: add a line to OPEN in tools/refcheck.mjs`);
			}
		if (SELECT.test(f)) for (const s of pieces(a) || []) for (const m of s.matchAll(/#([A-Za-z][\w-]*)(?=$|[^\w-])/g)) if (!(a.type === "TemplateLiteral" && s.endsWith(m[0]) && s !== a.quasis.at(-1).value.cooked)) want(m[1], at(c));
	}
	for (const n of page.nodes) {
		if (n.type === "StringLiteral" && /^#[a-z][\w-]*([ .:>,[]|$)/i.test(n.value) && !/^#([0-9a-f]{3,8}$|(include|define|if|ifdef|ifndef|else|endif)\b)/i.test(n.value) && !have.has("v-" + n.value.slice(1))) for (const m of n.value.matchAll(/#([A-Za-z][\w-]*)/g)) want(m[1], at(n));
		for (const s of pieces(n) || []) for (const m of s.matchAll(/\b(?:data-click|for|aria-labelledby|aria-controls|aria-describedby)="([\w -]+)"/g)) for (const id of m[1].split(/\s+/)) want(id, at(n));
	}
	for (const m of inPage.matchAll(/\b(?:data-click|for|aria-labelledby|aria-controls|aria-describedby)="([^"$]+)"/g)) for (const id of m[1].split(/\s+/)) want(id, `${name}:${lineOf(inPage, m.index)}`);
	/* js/*.js draw into elements they are given; an id they look for belongs to index.html */
	const host = name.startsWith("js/") ? idsOf(read("index.html")) : have;
	for (const [id, where] of wanted) {
		ids++;
		if (!have.has(id) && !host.has(id)) wrong(`${where}: looks for the id "${id}", which is neither in the page nor made by the program`);
	}
	/* $("t-" + tab): at least one id must fit */
	for (const [p, where] of parts) {
		const fits = new RegExp("^" + p.split("*").join("[\\w-]*") + "$");
		ids++;
		if (![...have, ...host, ...made.map(m => m.replace(/\*/g, "x"))].some(id => fits.test(id))) wrong(`${where}: looks for ids like "${p}", and there is none in the page or made by the program`);
	}
	/* files: asset("…"), loadGLB("…"), import("…"), fetch("…"), and every text that is the address of a file of ours */
	const FILE = {asset: x => x, loadGLB: x => "assets/" + x};
	for (const c of page.calls) {
		const f = FILE[text(c.callee)];
		if (!f || !c.arguments[0]) continue;
		const found = strings(page, c.arguments[0]),
			open = found.filter(x => x.any).map(x => f(x.any)),
			mine = open.filter(p => FILES[p]);
		/* beside a line of the table its list decides, not the guesses about the unknown part */
		for (const p of open) if (FILES[p] || !mine.some(m => p.startsWith(m.split("*")[0]) && p.endsWith(m.split("*")[1]))) pattern(page, p, at(c));
		if (!open.length) for (const x of found) file(f(x.text), at(c));
	}
	/* import(NAME) is seen from the folder of the part that says it, not from the page: "./vendor/…" would be js/app/vendor/… there. An address that stands in the import itself
	   has been turned into one seen from the page (parts.mjs) and is looked at below */
	for (const n of page.nodes) {
		let arg = n.type === "ImportExpression" ? n.source : n.type === "CallExpression" && n.callee.type === "Import" ? n.arguments[0] : null;
		if (!arg) continue;
		/* what is hung on behind (?again=2) does not matter */
		while (arg.type === "BinaryExpression") arg = arg.left;
		if (arg.type === "StringLiteral") continue;
		for (const x of strings(page, arg)) {
			const p = x.text ?? x.any;
			if (!p.startsWith(".")) continue;
			const to = path.posix.join(path.posix.dirname(at(n).split(":")[0]), p.split(/[?*]/)[0]);
			if (!fs.existsSync(path.join(ROOT, to))) wrong(`${at(n)}: import("${p}") is ${to}, which does not exist`);
		}
	}
	for (const n of page.nodes) {
		if (n.type === "StringLiteral" && OWN.test(n.value)) file(n.value, at(n), name.startsWith("js/") && n.value.startsWith("./") ? "js" : "");
		if (n.type === "ObjectProperty" && OWN.test(n.key.value || "")) file(n.key.value, at(n));
		for (const s of pieces(n) || []) for (const m of s.matchAll(ROW)) link(m[1], at(n));
	}
	/* the list of modules at the top of the page */
	for (const s of [...page.html.matchAll(/<script type="importmap">([\s\S]*?)<\/script>/g)]) for (const u of Object.values(JSON.parse(s[1]).imports)) u.endsWith("/") ? names(u.replace(/^\.\//, "").replace(/\/$/, "")).length || wrong(`${name}: the folder ${u} of the import map does not exist`) : file(u, name + ": import map");
	/* icons: ic("home") and data-ic="home" */
	if (name === "index.html") {
		const drawn = new Set(Object.keys((await import(pathToFileURL(path.join(ROOT, "js/icons.js")))).ICONS));
		for (const c of page.calls) if (text(c.callee) === "ic" && c.arguments[0]) for (const x of strings(page, c.arguments[0])) if (x.text && !drawn.has(x.text)) wrong(`${at(c)}: the icon "${x.text}" is not drawn (js/icons.js)`);
		for (const m of page.html.matchAll(/\bdata-ic="([\w-]+)"/g)) if (!drawn.has(m[1])) wrong(`${name}:${lineOf(page.html, m.index)}: the icon "${m[1]}" is not drawn (js/icons.js)`);
	}
}

for (const f of ["worker.js", "sw.js"]) for (const n of unknown(await readPage(f))) wrong(`${f}:${line(n)}: the program uses "${n.name}", which nobody has made`);

/* ---------- the style sheet, the offline worker, the manifest, the style of the letters, the list for search engines ---------- */
{
	const s = sheet(ROOT);
	if (s.file === SHEET) for (const m of s.css.matchAll(/url\((["']?)([^"')]+)\1\)/g)) file(m[2], `${SHEET}:${lineOf(s.css, m.index)}`, path.posix.dirname(SHEET));
}
const quiet = () => {};
for (const f of vm.runInNewContext(read("worker.js") + "\n;[...CORE]", {self: {addEventListener: quiet, clients: {}, registration: {}}, location: "https://a.example/worker.js", URL, caches: {}, Request: quiet, Response: quiet, fetch: quiet, setTimeout: quiet})) file(f, "worker.js");
for (const m of read("sw.js").matchAll(/"(\.\/[^"]*)"/g)) file(m[1], "sw.js");
(function walk(o) {
	for (const [k, v] of Object.entries(o)) typeof v === "object" ? walk(v) : /^(src|start_url|url|scope)$/.test(k) && file(v, "manifest.webmanifest");
})(JSON.parse(read("manifest.webmanifest")));
for (const n of names("assets/fonts").filter(n => n.endsWith(".css"))) for (const m of read("assets/fonts/" + n).matchAll(/url\((["']?)([^"')]+)\1\)/g)) file(m[2], "assets/fonts/" + n, "assets/fonts");
for (const m of read("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)) file(m[1], "sitemap.xml");

for (const b of bad) console.log("WRONG:", b);
console.log(bad.size ? `${bad.size} wrong` : `references ok: ${files} files, ${ids} ids, ${PAGES.length} pages`);
process.exit(bad.size ? 1 : 0);
