/* The program of the app stands in js/app/, one file for each subject. This tool ties the parts together (tools/fmt.mjs calls it):
   between the two marks at the top of every part it writes what the part takes from the others and what it gives them, so nobody keeps these lists by hand.
   A new name is simply used; a new part is one more file and one more line in the list at the end of index.html.

   The order: the parts run one after the other exactly in the order of that list, as if they were one long program. Each part asks for the one before it
   first; the page asks for the last one. So a part may use everything of the parts before it at once, and everything of the later ones inside of functions
   (when they are called, the whole program stands). A part that is not in the list is loaded later with import("./name.js").

     linked(root)        {file: text} of all parts with their lists written anew; throws when a name is used that nobody has made
     joined(root, html)  the whole program as one text again, for the checks that read it (tools/source.mjs), and where each line stands
     program()           the same without the lines, for a check that looks one list up in it
     sheet()             the style sheet of the app (js/app/app.css) and where it stands
     whole()             the look, the page and the program in one text, for a check that looks for a word
   What another part has to change (let) it changes with a function of the owner: setS(…), because a taken name can only be read. */
import fs from "fs";
import path from "path";
import {ROOT, programOf, free, everywhere, line} from "./source.mjs";

export const DIR = "js/app",
	SHEET = DIR + "/app.css",
	FROM = "/* ---- links: written by tools/fmt.mjs ---- */",
	TO = "/* ---- end of links ---- */";
const LIST = /<script type="module">([\s\S]*?)<\/script>/;

/* the parts in the order in which they run; null when the page is not cut into parts */
export function order(html) {
	const l = [...(html.match(LIST)?.[1] || "").matchAll(/^\s*import "\.\/js\/app\/([\w-]+)\.js";/gm)].map(m => m[1]);
	return l.length ? [...l.slice(1), l[0]] : null;
}
/* head: the sentence at the top, body: the program. Lines written by hand between the marks that bring something from outside js/app/ are kept */
export function split(src) {
	const a = src.indexOf(FROM),
		b = src.indexOf(TO);
	if (a < 0 || b < a) {
		const m = src.match(/^\/\*[\s\S]*?\*\/\n/);
		return {head: m?.[0] || "", links: "", body: src.slice(m?.[0].length || 0).replace(/^\n+/, "")};
	}
	return {head: src.slice(0, a), links: src.slice(a + FROM.length, b), body: src.slice(b + TO.length).replace(/^\n+/, "")};
}
/* {a, b, c} over as many lines as it needs */
const names = (l, before, after) => {
	const out = [];
	let row = before + "{";
	l.forEach((n, i) => {
		const s = n + (i < l.length - 1 ? ", " : "");
		if ((row + s).trimEnd().length > 118) {
			out.push(row.trimEnd());
			row = "\t";
		}
		row += s;
	});
	return [...out, row + "}" + after].join("\n");
};

export async function linked(root) {
	const html = fs.readFileSync(path.join(root, "index.html"), "utf8"),
		chain = order(html);
	if (!chain) return {};
	const files = fs.readdirSync(path.join(root, DIR)).filter(f => f.endsWith(".js")).map(f => f.slice(0, -3)),
		parts = new Map();
	for (const n of chain) if (!files.includes(n)) throw new Error(`index.html names ${DIR}/${n}.js, but the file is missing`);
	/* what the short scripts of the page itself leave for everybody (Oops, Tone, FILES …) */
	const page = await programOf("index.html", html, s => !/type="module"/.test(s.attrs)),
		open = new Set(page.code.flatMap(s => [...s.names.keys()])),
		outside = new Map();
	for (const n of files) {
		const src = fs.readFileSync(path.join(root, DIR, n + ".js"), "utf8"),
			p = {name: n, ...split(src)},
			at = `${DIR}/${n}.js`;
		p.lines = src.slice(0, src.length - p.body.length).split("\n").length - 1;
		p.page = await programOf(at, p.body);
		p.own = p.page.code[0].names;
		/* import … from "../x.js", written by hand between the marks or at the top of the program */
		const by = l => {
			for (const s of l.matchAll(/^import ([^;]+?) from "(\.\.\/[^"]+)";/gm)) {
				const all = s[1].match(/^\* as (\w+)$/);
				if (all) outside.set(all[1], {from: s[2], all: true});
				else for (const x of s[1].replace(/[{}\s]+/g, " ").split(",").map(x => x.trim()).filter(Boolean)) outside.set(x.split(" as ").pop().trim(), {from: s[2], as: x});
			}
		};
		by(p.links);
		if (/^import /m.test(p.body)) {
			by(p.body);
			p.body = p.body.replace(/^import [^;]+? from "\.\.\/[^"]+";\n/gm, "").replace(/^\n+/, "");
			p.page = await programOf(at, p.body);
			p.own = p.page.code[0].names;
		}
		parts.set(n, p);
	}
	const home = new Map();
	for (const p of parts.values())
		for (const x of p.own.keys()) {
			if (home.has(x)) throw new Error(`"${x}" is made twice: in ${DIR}/${home.get(x)}.js and in ${DIR}/${p.name}.js`);
			home.set(x, p.name);
		}
	const gives = new Map(files.map(n => [n, new Set()])),
		wrong = [];
	for (const p of parts.values()) {
		p.takes = new Map();
		for (const n of free(p.page)) {
			const h = home.get(n.name),
				up = p.page.up.get(n);
			if (h) {
				if (!chain.includes(h) && h !== p.name) wrong.push(`${DIR}/${p.name}.js:${line(n) + p.lines}: "${n.name}" stands in ${h}.js, which is loaded later: use (await import("./${h}.js")).${n.name}`);
				(p.takes.get(h) || p.takes.set(h, new Set()).get(h)).add(n.name);
				gives.get(h).add(n.name);
				if ((up.type === "AssignmentExpression" && up.left === n) || up.type === "UpdateExpression" || (/^For(Of|In)Statement$/.test(up.type) && up.left === n))
					wrong.push(`${DIR}/${p.name}.js:${line(n) + p.lines}: "${n.name}" belongs to ${h}.js; only that part can change it (a function there: const set… = v => (${n.name} = v))`);
			} else if (outside.has(n.name)) {
				const {from} = outside.get(n.name);
				(p.takes.get(from) || p.takes.set(from, new Set()).get(from)).add(n.name);
			} else if (!open.has(n.name) && !everywhere(n.name) && !(up.type === "UnaryExpression" && up.operator === "typeof")) wrong.push(`${DIR}/${p.name}.js:${line(n) + p.lines}: the program uses "${n.name}", which nobody has made (if the browser brings it, add it to BROWSER in tools/source.mjs)`);
		}
		/* const {a} = await import("./x.js") and (await import("./x.js")).a */
		for (const n of p.page.nodes) {
			const f = n.type === "ImportExpression" ? n.source : n.type === "CallExpression" && n.callee.type === "Import" ? n.arguments[0] : null,
				to = f?.type === "StringLiteral" && f.value.match(/^\.\/([\w-]+)\.js$/)?.[1];
			if (!to) continue;
			if (!parts.has(to)) {
				wrong.push(`${DIR}/${p.name}.js:${line(n) + p.lines}: ${DIR}/${to}.js is missing`);
				continue;
			}
			const asked = [];
			for (let u = p.page.up.get(n); u; u = p.page.up.get(u)) {
				if (/MemberExpression$/.test(u.type) && u.property.name !== "then" && u.property.name !== "catch") asked.push(u.property.name);
				else if (u.type === "VariableDeclarator" && u.id.type === "ObjectPattern") for (const x of u.id.properties) asked.push(x.key.name);
				else if (/^(AwaitExpression|ParenthesizedExpression)$/.test(u.type)) continue;
				break;
			}
			const own = parts.get(to).own;
			if (!asked.length) wrong.push(`${DIR}/${p.name}.js:${line(n) + p.lines}: say in the same breath what you want from ${to}.js: (await import("./${to}.js")).name`);
			for (const x of asked) own.has(x) ? gives.get(to).add(x) : wrong.push(`${DIR}/${p.name}.js:${line(n) + p.lines}: ${to}.js has no "${x}"`);
		}
	}
	if (wrong.length) throw new Error(wrong.join("\n"));
	const out = {};
	for (const p of parts.values()) {
		const i = chain.indexOf(p.name),
			prev = i > 0 ? chain[i - 1] : "",
			rank = f => (f.startsWith("../") ? 1000 : f === prev ? -1 : chain.indexOf(f)),
			own = [...p.own.keys()],
			rows = [];
		if (prev && !p.takes.has(prev)) rows.push(`import "./${prev}.js";`);
		for (const f of [...p.takes.keys()].sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1))) {
			const l = [...p.takes.get(f)].sort();
			if (!f.startsWith("../")) rows.push(names(l, "import ", ` from "./${f}.js";`));
			else {
				for (const n of l.filter(n => outside.get(n).all)) rows.push(`import * as ${n} from "${f}";`);
				const some = l.filter(n => !outside.get(n).all);
				if (some.length) rows.push(names(some.map(n => outside.get(n).as), "import ", ` from "${f}";`));
			}
		}
		const g = own.filter(n => gives.get(p.name).has(n));
		if (g.length) rows.push(names(g, "export ", ";"));
		out[`${DIR}/${p.name}.js`] = {head: p.head.trimEnd() + "\n", links: [FROM, ...rows, TO].join("\n") + "\n", body: p.body};
	}
	return out;
}
/* the whole program in one piece. Addresses in import(…) are written as the page would write them. where[i]: [first line, file, first line there] */
export function joined(root, html) {
	const chain = order(html);
	if (!chain) return null;
	const all = fs.readdirSync(path.join(root, DIR)).filter(f => f.endsWith(".js")).map(f => f.slice(0, -3)),
		where = [],
		outside = new Set();
	let out = "";
	for (const n of [...chain, ...all.filter(n => !chain.includes(n))]) {
		const src = fs.readFileSync(path.join(root, DIR, n + ".js"), "utf8"),
			p = split(src);
		for (const m of p.links.matchAll(/^import ([^;]+?) from "\.\.\/([^"]+)";/gm)) outside.add(`import ${m[1]} from "./js/${m[2]}";`);
		where.push([out.split("\n").length, `${DIR}/${n}.js`, src.slice(0, src.length - p.body.length).split("\n").length]);
		out += p.body.replace(/import\("\.\.\//g, 'import("./js/').replace(/import\("\.\//g, (m, i, s) => (s.startsWith('import("./js/', i) ? m : `import("./${DIR}/`)) + "\n";
	}
	/* one line in front holds what comes from outside; the same name may be asked for by several parts */
	const seen = new Set(),
		first = [...outside].flatMap(l => {
			const [, what, from] = l.match(/^import ([\s\S]+?) from "([^"]+)";$/);
			if (what.startsWith("*")) return seen.has(what) ? [] : (seen.add(what), [l]);
			const some = what.replace(/[{}\s]+/g, " ").split(",").map(x => x.trim()).filter(x => x && !seen.has(x));
			some.forEach(x => seen.add(x));
			return some.length ? [`import {${some.join(", ")}} from "${from}";`] : [];
		});
	return {code: first.join(" ") + "\n" + out, where: where.map(([a, f, b]) => [a + 1, f, b])};
}
export function program(root = ROOT) {
	const html = fs.readFileSync(path.join(root, "index.html"), "utf8"),
		one = joined(root, html),
		end = html.lastIndexOf("</script>");
	return one ? one.code : html.slice(html.indexOf(">", html.lastIndexOf("<script", end)) + 1, end);
}
/* css: the rules, file and line: where they begin. A page without a sheet of its own has them in its longest <style> (a short one inside a program is part of the program) */
export function sheet(root = ROOT, page = "index.html") {
	if (page === "index.html" && fs.existsSync(path.join(root, SHEET))) return {css: fs.readFileSync(path.join(root, SHEET), "utf8"), file: SHEET, at: 0};
	const html = fs.readFileSync(path.join(root, page), "utf8"),
		main = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].reduce((a, m) => (m[1].length > a[1].length ? m : a));
	return {css: main[1], file: page, at: main.index + main[0].indexOf(main[1])};
}
/* addresses in the rules are written as the page would write them */
export function whole(root = ROOT) {
	return ["\n" + sheet(root).css.replaceAll("url(../../", "url("), fs.readFileSync(path.join(root, "index.html"), "utf8"), program(root)].join("\n");
}
