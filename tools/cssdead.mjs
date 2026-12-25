/* Rules of the style sheet of index.html (or admin.html) that can never hold: a class or an id in their selector is written nowhere in the page or in js/.
     node cssdead.mjs [admin.html]     prints them, with the word that is missing, and the @keyframes and own properties (--x) that nobody uses
     node cssdead.mjs --write          takes them out (run node fmt.mjs afterwards, then compare screens before and after)
   Careful by design: a name counts as used when it stands as a whole word in any text of the program, as a key of any list or in any attribute of the page, and when the
   program puts names together (`gr-${k}`, "gr-" + k) every name with that beginning or end counts as used. Other dead rules may remain. */
import fs from "fs";
import path from "path";
import {ROOT, kids, parse, scriptsOf} from "./source.mjs";
const WRITE = process.argv.includes("--write"),
	PAGE = process.argv.slice(2).find(a => a.endsWith(".html")) || "index.html",
	file = path.join(ROOT, PAGE),
	html = fs.readFileSync(file, "utf8"),
	files = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(f => (f.isDirectory() ? files(path.join(dir, f.name)) : f.name.endsWith(".js") ? [path.join(dir, f.name)] : [])),
	scripts = files(path.join(ROOT, "js")).map(f => fs.readFileSync(f, "utf8")),
	sheets = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)],
	/* a <style> inside the program (a small window of its own) is part of the code, not of the sheet */
	main = sheets.reduce((a, m) => (m[1].length > a[1].length ? m : a)),
	css = main[1],
	at = main.index + main[0].indexOf(css),
	words = new Set(),
	begins = new Set(),
	ends = new Set(),
	take = t => (t.match(/[A-Za-z_][\w-]*/g) || []).forEach(w => words.add(w));
/* the page without its programs: values of attributes */
const page = (html.slice(0, at) + html.slice(at + css.length)).replace(/<script\b[\s\S]*?<\/script>/g, "");
for (const m of page.matchAll(/=\s*"([^"]*)"/g)) take(m[1]);
/* the programs: words in texts and the keys of lists; before and after a value put into a text stands the beginning or the end of a name */
const read = n => {
	if (n.type === "StringLiteral" || n.type === "Directive") take(n.value.value || n.value);
	else if (n.type === "TemplateLiteral")
		n.quasis.forEach((q, i) => {
			const t = q.value.cooked ?? q.value.raw;
			take(t);
			if (i < n.quasis.length - 1) begins.add(t.match(/[A-Za-z_][\w-]*$/)?.[0]);
			if (i) ends.add(t.match(/^[\w-]+/)?.[0]);
		});
	else if (n.type === "BinaryExpression" && n.operator === "+") {
		if (n.left.type === "StringLiteral") begins.add(n.left.value.match(/[A-Za-z_][\w-]*$/)?.[0]);
		if (n.left.type === "BinaryExpression" && n.left.right.type === "StringLiteral") begins.add(n.left.right.value.match(/[A-Za-z_][\w-]*$/)?.[0]);
		if (n.right.type === "StringLiteral") ends.add(n.right.value.match(/^[\w-]+/)?.[0]);
	} else if ((n.type === "ObjectProperty" || n.type === "ObjectMethod") && n.key.type === "Identifier") words.add(n.key.name);
	kids(n).forEach(read);
};
for (const c of [...scriptsOf(html).filter(s => s.kind === "js").map(s => s.code), ...scripts]) read(await parse(c));
begins.delete(undefined);
ends.delete(undefined);
const lives = n => words.has(n) || [...begins].some(b => n.startsWith(b) && (b.length > 1 ? n.length > b.length : /^\d+$/.test(n.slice(1)))) || [...ends].some(e => e[0] === "-" && n.endsWith(e));
/* a list of selectors, cut at the commas that stand outside of brackets */
const cut = s => {
	const out = [];
	let d = 0,
		from = 0;
	for (let i = 0; i <= s.length; i++) {
		const c = s[i];
		if (c === "(" || c === "[") d++;
		else if (c === ")" || c === "]") d--;
		else if (i === s.length || (c === "," && !d)) {
			out.push(s.slice(from, i).trim());
			from = i + 1;
		}
	}
	return out;
};
/* the word that keeps a selector from ever holding, or "" */
const missing = sel => {
	let s = sel.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\[[^\]]*\]/g, ""),
		m;
	/* from the inside out: :not(…) asks for nothing, of :is(…) one of the list is enough */
	while ((m = s.match(/:([a-z-]+)\(([^()]*)\)/))) {
		let put = "";
		if (/^(is|where|has|matches)$/.test(m[1])) {
			const no = cut(m[2]).map(x => missing(x));
			if (no.every(Boolean)) return no[0];
		} else if (m[1] === "not") put = "";
		s = s.slice(0, m.index) + put + s.slice(m.index + m[0].length);
	}
	return (s.match(/[.#][A-Za-z_][\w-]*/g) || []).find(n => !lives(n.slice(1))) || "";
};
const dead = [],
	drop = [];
const line = i => html.slice(0, at + i).split("\n").length;
/* walks the sheet: from the end of one rule to the next "{" stands its head */
const walk = (i, end) => {
	while (i < end) {
		const start = i;
		let k = i;
		for (;;) {
			while (/\s/.test(css[k] || "x")) k++;
			if (css.startsWith("/*", k)) k = css.indexOf("*/", k) + 2;
			else break;
		}
		if (k >= end) return;
		const open = css.indexOf("{", k),
			semi = css.indexOf(";", k);
		if (open < 0 || open >= end) return;
		if (css[k] === "@" && semi > 0 && semi < open) {
			i = semi + 1;
			continue;
		}
		let d = 1,
			q = "",
			j = open + 1;
		for (; j < css.length && d; j++) {
			const c = css[j];
			if (q) {
				if (c === "\\") j++;
				else if (c === q) q = "";
			} else if (css.startsWith("/*", j)) j = css.indexOf("*/", j) + 1;
			else if (c === '"' || c === "'") q = c;
			else if (c === "{") d++;
			else if (c === "}") d--;
		}
		const head = css.slice(k, open).trim();
		if (/^@(media|supports|container|layer)/.test(head)) {
			walk(open + 1, j - 1);
		} else if (!head.startsWith("@") && !/^(from|to|\d)/.test(head)) {
			const l = cut(head),
				bad = l.map(missing),
				gone = bad.filter(Boolean).length;
			if (gone) {
				dead.push([line(k), l.filter((_, n) => bad[n]).join(","), bad.find(Boolean), gone === l.length]);
				drop.push(gone === l.length ? [k, j, ""] : [k, open, l.filter((_, n) => !bad[n]).join(",")]);
			}
		}
		i = Math.max(j, start + 1);
	}
};
walk(0, css.length);
for (const [n, sel, why, all] of dead) console.log(`${PAGE}:${n}  ${sel.replace(/\s+/g, " ")}   (${why} stands nowhere)${all ? "" : "  part of a list"}`);
const all = html + scripts.join("\n"),
	/* the values are also handed to other pages */
	others = fs.readFileSync(path.join(ROOT, "tools", "pages.mjs"), "utf8"),
	frames = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]).filter(n => (all.match(new RegExp(`(?<![\\w-])${n}(?![\\w-])`, "g")) || []).length < 2),
	props = [...new Set([...css.matchAll(/[\s;{](--[a-z][\w-]*)\s*:/g)].map(m => m[1]))].filter(n => !new RegExp(`(?:var\\(\\s*|["'\`(])${n}(?![\\w-])`).test(all) && !others.includes(n) && ![...begins].some(b => b.length > 2 && n.slice(2).startsWith(b)) && ![...all.matchAll(/(--[\w-]*)\$\{/g)].some(m => m[1].length > 2 && n.startsWith(m[1])));
console.log(`${dead.length} rules with a dead selector, ${dead.filter(d => d[3]).length} of them dead as a whole`);
if (frames.length) console.log("@keyframes nobody uses:", frames.join(" "));
if (props.length) console.log("own properties nobody reads:", props.join(" "));
if (WRITE && drop.length) {
	let out = css;
	for (const [a, b, put] of drop.sort((x, y) => y[0] - x[0])) out = out.slice(0, a) + put + out.slice(b);
	/* brackets that lost everything */
	for (let was = ""; was !== out; ) (was = out), (out = out.replace(/@(?:media|supports)[^{}]*\{\s*\}/g, ""));
	fs.writeFileSync(file, html.slice(0, at) + out + html.slice(at + css.length));
	console.log(`taken out: ${((css.length - out.length) / 1024).toFixed(1)} kB`);
}
