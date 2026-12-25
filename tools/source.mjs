/* Reads the program of a page (index.html, admin.html) for the checks that need no browser: dictcheck.mjs, refcheck.mjs and statecheck.mjs.
   readPage(file)        the text, the page without its scripts and styles, and the program as a syntax tree
   unknown(page)         names the program uses that nobody has made
   strings(page, expr)   which texts an expression can be: "a", x ? "a" : "b", LIST.map(([k]) => …k…), say("a") → k, ROOMS[id].name + "Sub" …
                         It follows constants, lists, objects, parameters and return values. What it cannot follow comes back as {any: "a*b"}
                         (a text put together at run time; * stands for the unknown part). */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import * as babel from "prettier/plugins/babel";
import {joined} from "./parts.mjs";
export const ROOT = path.resolve(process.env.ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));

const isNode = n => n && typeof n === "object" && typeof n.type === "string",
	SKIP = new Set(["loc", "range", "extra", "comments", "leadingComments", "trailingComments", "innerComments", "tokens", "errors"]);
export function kids(n) {
	const out = [];
	for (const k in n) {
		if (SKIP.has(k)) continue;
		for (const x of Array.isArray(n[k]) ? n[k] : [n[k]]) if (isNode(x)) out.push(x);
	}
	return out;
}
export const FN = /^(ArrowFunctionExpression|FunctionExpression|FunctionDeclaration|ObjectMethod|ClassMethod|ClassPrivateMethod)$/;

export async function parse(code) {
	return (await babel.parsers.babel.parse(code, {filepath: "x.mjs"})).program;
}
/* every script of a page as {attrs, code, line}, where code starts at that line of the file */
export const scriptsOf = html =>
	[...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)].map(m => ({
		attrs: m[1],
		code: m[2],
		kind: /\bsrc=/.test(m[1]) ? "file" : /type="(importmap|application\/(ld\+)?json)"/.test(m[1]) ? "json" : "js",
		line: html.slice(0, m.index + m[0].indexOf(">") + 1).split("\n").length
	}));

export async function readPage(file) {
	const src = fs.readFileSync(path.join(ROOT, file), "utf8"),
		one = file === "index.html" ? joined(ROOT, src) : null;
	/* the program of the app is cut into js/app/*.js: it is read as one again, in the place where the page asks for it */
	if (!one) return programOf(file, src);
	const page = await programOf(file, src, s => !/type="module"/.test(s.attrs || ""));
	page.where = one.where;
	const s = {attrs: ' type="module"', code: one.code, kind: "js", line: 1, text: one.code, joined: true};
	s.ast = await parse(s.text);
	page.code.push(s);
	index(page, s);
	return page;
}
/* the program of a text: a page (its scripts, or only those that pass) or a file of js/ */
export async function programOf(file, html, only = () => true) {
	const blank = s => s.replace(/[^\n]/g, " "),
		/* the page alone; line numbers stay */
		body = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, blank),
		page = {file, html, body, nodes: [], up: new Map(), scope: new Map(), assigned: new Map(), memberSet: new Map(), calls: []};
	/* a file such as js/chibi.js is one script */
	page.code = (/\.m?js$/.test(file) ? [{code: html, line: 1}] : scriptsOf(html).filter(s => s.kind === "js" && only(s))).map(s => ({...s, text: "\n".repeat(s.line - 1) + s.code}));
	for (const s of page.code) {
		s.ast = await parse(s.text);
		index(page, s);
	}
	return page;
}

/* one round over the tree: parents, the names that are valid in each place, calls and assignments */
function index(page, script) {
	const open = up => ({names: new Map(), up}),
		add = (scope, pat, src) => {
			if (!pat) return;
			if (pat.type === "Identifier") {
				if (!scope.names.has(pat.name)) scope.names.set(pat.name, []);
				scope.names.get(pat.name).push(src);
			} else if (pat.type === "AssignmentPattern") add(scope, pat.left, {...src, or: pat.right});
			else if (pat.type === "ArrayPattern") pat.elements.forEach((e, i) => e && (e.type === "RestElement" ? add(scope, e.argument, {...src, lost: 1, rest: 1}) : add(scope, e, {...src, way: [...(src.way || []), i]})));
			else if (pat.type === "ObjectPattern") for (const p of pat.properties) p.type === "RestElement" ? add(scope, p.argument, {lost: 1}) : add(scope, p.value, {...src, way: [...(src.way || []), p.key.name ?? p.key.value]});
			else if (pat.type === "RestElement") add(scope, pat.argument, {lost: 1});
		},
		go = (n, scope, parent) => {
			page.up.set(n, parent);
			n.script = script;
			page.nodes.push(n);
			if (n.type === "FunctionDeclaration" && n.id) add(scope, n.id, {expr: n});
			if (n.type === "ClassDeclaration" || /^Import\w*Specifier$/.test(n.type)) add(scope, n.id || n.local, {lost: 1});
			if (FN.test(n.type)) {
				scope = open(scope);
				if (n.type === "FunctionExpression" && n.id) add(scope, n.id, {expr: n});
				n.params.forEach((p, i) => add(scope, p, {fn: n, i}));
			} else if (/^(BlockStatement|ForStatement|ForOfStatement|ForInStatement|CatchClause|SwitchStatement|Program)$/.test(n.type)) scope = open(scope);
			page.scope.set(n, scope);
			if (n.type === "CatchClause") add(scope, n.param, {lost: 1});
			if (n.type === "VariableDeclaration") {
				const f = parent.type === "ForOfStatement" && parent.left === n ? {each: parent.right} : parent.type === "ForInStatement" && parent.left === n ? {lost: 1} : null;
				for (const d of n.declarations) add(scope, d.id, f || (d.init ? {expr: d.init} : {none: 1}));
			}
			if (n.type === "CallExpression" || n.type === "OptionalCallExpression") page.calls.push(n);
			if (n.type === "AssignmentExpression" || n.type === "UpdateExpression") {
				const to = n.left || n.argument;
				if (to.type === "Identifier") {
					if (!page.assigned.has(to.name)) page.assigned.set(to.name, []);
					page.assigned.get(to.name).push(n);
				} else if (/MemberExpression$/.test(to.type) && !to.computed) {
					if (!page.memberSet.has(to.property.name)) page.memberSet.set(to.property.name, []);
					page.memberSet.get(to.property.name).push(n);
				}
			}
			for (const c of kids(n)) go(c, scope, n);
		};
	go(script.ast, null, null);
	script.names = page.scope.get(script.ast).names;
}
export const text = n => n.script.text.slice(n.start, n.end).replace(/\s+/g, " ");
export const line = n => n.loc.start.line;
/* "index.html:123" or, for the program in js/app/, "js/app/timer.js:45" */
export function at(page, n) {
	const l = line(n);
	if (!n.script.joined) return `${page.file}:${l}`;
	const w = page.where.findLast(([first]) => first <= l) || page.where[0];
	return `${w[1]}:${l - w[0] + w[2]}`;
}

/* a "<" of a formula or of a shader is not a tag */
export const TAG =
	/<\/?(a|abbr|article|aside|audio|b|blockquote|br|button|canvas|caption|circle|clipPath|code|datalist|dd|defs|del|details|dialog|div|dl|dt|ellipse|em|fieldset|figcaption|figure|footer|form|g|h[1-6]|header|hr|i|iframe|img|input|ins|kbd|label|legend|li|line|linearGradient|main|mark|nav|ol|optgroup|option|output|p|path|picture|pre|polygon|polyline|progress|radialGradient|rect|rp|rt|ruby|s|section|select|small|source|span|stop|strong|style|sub|summary|sup|svg|table|tbody|td|text|textarea|tfoot|th|thead|time|title|tr|tspan|u|ul|video)(?=[\s>/])/i;
const ANY = {any: "*"},
	LISTY = new Set(["map", "forEach", "flatMap", "filter", "find", "some", "every", "findIndex"]),
	SET = new Set(["=", "||=", "??=", "&&="]),
	PUT = new Set(["push", "unshift"]),
	SAME = new Set(["filter", "slice", "sort", "reverse", "concat", "flat"]);
export const holder = (page, name, n) => {
	for (let s = page.scope.get(n); s; s = s.up) if (s.names.has(name)) return s;
	return null;
};
export const propOf = p => (p.computed ? null : (p.key?.name ?? p.key?.value));

/* the calls of a page by the name that is called: f(…) under "f", x.f(…) under ".f", list.push(…) also under "list.push" */
const callsOf = (page, name) => {
	if (!page.named) {
		page.named = new Map();
		const add = (k, c) => (page.named.has(k) ? page.named.get(k).push(c) : page.named.set(k, [c]));
		for (const c of page.calls) {
			const f = c.callee;
			if (f.type === "Identifier") add(f.name, c);
			else if (/MemberExpression$/.test(f.type) && !f.computed) {
				add("." + f.property.name, c);
				if (f.object.type === "Identifier" && PUT.has(f.property.name)) add(f.object.name + ".push", c);
			}
		}
	}
	return page.named.get(name) || [];
};
/* the values an expression can have: {text}, {node} (list, object, function), {list: () => values of its elements}, ANY */
const busy = new Set(),
	known = new Map();
let cut = 0,
	steps = Infinity;
/* a value that holds itself (S = {...S, …}, list = [...list, x]) adds nothing new */
function once(n, f) {
	if (!n) return [];
	if (busy.has(n)) return (cut++, []);
	if (busy.size > 60) return (cut++, [ANY]);
	busy.add(n);
	try {
		return f();
	} finally {
		busy.delete(n);
	}
}
/* a result is kept for the next question, unless it was cut short on the way */
const values = (page, n) => {
	if (known.has(n)) return known.get(n);
	if (--steps < 0) return (cut++, [ANY]);
	const was = cut,
		out = once(n, () => look(page, n));
	if (cut === was || (!busy.size && steps >= 0)) known.set(n, out);
	return out;
};
function look(page, n) {
	const V = x => values(page, x),
		/* the elements of a list */
		each = vs => vs.flatMap(v => (v.any ? [ANY] : v.list ? v.list() : v.node?.type === "ArrayExpression" ? v.node.elements.flatMap(e => (!e ? [] : e.type === "SpreadElement" ? once(e, () => each(V(e.argument))) : V(e))) : [ANY])),
		returns = f => results(f).flatMap(V),
		step = (vs, key) =>
			vs.flatMap(v => {
				if (v.any) return [ANY];
				if (v.pair && typeof key === "number") return key ? v.pair[1]() : [v.pair[0]];
				if (v.list) return typeof key === "number" || key === null ? v.list() : [];
				if (v.node?.type === "ArrayExpression") {
					const spread = v.node.elements.some(e => e?.type === "SpreadElement");
					return typeof key === "number" && !spread ? (v.node.elements[key] ? V(v.node.elements[key]) : []) : key === null || spread ? each([v]) : [];
				}
				if (v.node?.type === "ObjectExpression")
					return v.node.properties.flatMap(p => {
						if (p.type === "SpreadElement") return once(p, () => step(V(p.argument), key));
						if (key !== null && propOf(p) !== null && String(propOf(p)) !== String(key)) return [];
						return p.type === "ObjectMethod" ? [{node: p}] : V(p.value);
					});
				return [];
			}),
		source = s => {
			let out = s.lost ? [ANY] : s.none ? [] : s.expr ? V(s.expr) : s.each ? each(V(s.each)) : s.fn ? param(s.fn, s.i) : [ANY];
			for (const k of s.way || []) out = step(out, k);
			return s.or ? [...out, ...V(s.or)] : out;
		},
		/* what the callers hand over as parameter i of a function */
		param = (f, i) => {
			const p = page.up.get(f),
				from = calls =>
					calls.flatMap(c => {
						const cut = c.arguments.findIndex(a => a.type === "SpreadElement");
						return cut >= 0 && cut <= i ? [ANY] : c.arguments[i] ? V(c.arguments[i]) : [];
					});
			if (/CallExpression$/.test(p.type) && p.arguments[0] === f && /MemberExpression$/.test(p.callee.type) && LISTY.has(p.callee.property.name)) return i === 0 ? each(V(p.callee.object)) : [ANY];
			const name = f.type === "FunctionDeclaration" ? f.id.name : p.type === "VariableDeclarator" && p.id.type === "Identifier" ? p.id.name : null;
			if (name) {
				const h = holder(page, name, f.type === "FunctionDeclaration" ? p : f);
				/* also setTimeout(openCare, 2000, "careFb") */
				const later = callsOf(page, "setTimeout").filter(c => c.arguments[0]?.type === "Identifier" && c.arguments[0].name === name && holder(page, name, c) === h);
				return [...from(callsOf(page, name).filter(c => holder(page, name, c) === h)), ...later.flatMap(c => (c.arguments[i + 2] ? V(c.arguments[i + 2]) : []))];
			}
			const prop = f.type === "ObjectMethod" ? f : p.type === "ObjectProperty" ? p : null;
			if (prop && propOf(prop)) {
				const own = page.up.get(prop),
					mine = page.up.get(own),
					called = mine?.type === "VariableDeclarator" ? mine.id.name : null;
				return from(
					callsOf(page, "." + propOf(prop)).filter(c => {
						const o = c.callee.object;
						if (o.type === "ThisExpression") return inside(page, c, own);
						/* mesh.position.set() is not Letters.set(): without this the search walks through every place of the 3D rooms and does not come to an end */
						if (called && /MemberExpression$/.test(o.type) && !o.computed && o.property.name !== called) return false;
						/* Toast.show() is not Hint.show() */
						const d = o.type === "Identifier" && holder(page, o.name, o)?.names.get(o.name);
						return !d || d.length > 1 || d[0].way || (d[0].expr?.type === "NewExpression" ? !called : d[0].expr?.type !== "ObjectExpression" || d[0].expr === own);
					})
				);
			}
			return [ANY];
		};
	switch (n.type) {
		case "StringLiteral":
			return [{text: n.value}];
		case "NumericLiteral":
			return [{text: String(n.value), num: 1}];
		case "BooleanLiteral":
		case "NullLiteral":
			return [];
		case "UnaryExpression":
			return n.operator === "!" || n.operator === "void" ? [] : [ANY];
		case "ParenthesizedExpression":
		case "AwaitExpression":
		case "ChainExpression":
			return V(n.expression || n.argument);
		case "ArrayExpression":
		case "ObjectExpression":
		case "ArrowFunctionExpression":
		case "FunctionExpression":
		case "FunctionDeclaration":
			return [{node: n}];
		case "ConditionalExpression":
			return [...V(n.consequent), ...V(n.alternate)];
		case "LogicalExpression":
			return n.operator === "&&" ? V(n.right) : [...V(n.left), ...V(n.right)];
		case "SequenceExpression":
			return V(n.expressions.at(-1));
		case "AssignmentExpression":
			return SET.has(n.operator) ? V(n.right) : [ANY];
		case "TemplateLiteral":
			/* a piece of HTML is never a key, a file or an id (its words: onscreen.mjs) */
			if (n.quasis.some(q => TAG.test(q.value.cooked))) return [ANY];
			return n.quasis.reduce((a, q, i) => join(join(a, [{text: q.value.cooked}]), i < n.expressions.length ? V(n.expressions[i]) : [{text: ""}]), [{text: ""}]);
		case "BinaryExpression":
			if (TAG.test(n.left.value || n.right.value || "")) return [ANY];
			return n.operator === "+" ? join(V(n.left), V(n.right)) : [ANY];
		case "Identifier": {
			if (n.name === "undefined") return [];
			const h = holder(page, n.name, n);
			if (!h) return [ANY];
			const here = x => holder(page, n.name, x) === h;
			return [
				...h.names.get(n.name).flatMap(source),
				...(page.assigned.get(n.name) || []).filter(here).flatMap(a => V(a)),
				...callsOf(page, n.name + ".push")
					.filter(here)
					.map(c => ({list: () => c.arguments.flatMap(a => (a.type === "SpreadElement" ? each(V(a.argument)) : V(a)))}))
			];
		}
		case "MemberExpression":
		case "OptionalMemberExpression": {
			let keys = n.computed ? V(n.property).map(k => (k.any || k.text === undefined ? null : k.num ? +k.text : k.text)) : [n.property.name];
			if (keys.includes(null) || !keys.length) keys = [null];
			let base = [],
				own = null;
			if (n.object.type === "ThisExpression") {
				/* the object literal this function stands in */
				for (let x = n; x && !own; x = page.up.get(x)) if (x.type === "ObjectExpression" && x.properties.some(p => propOf(p) === keys[0])) own = x;
				if (own) base = [{node: own}];
			} else base = V(n.object);
			/* the same name in the same place: b.dataset.k of one function has nothing to do with b.dataset.k of another */
			const rootOf = x => {
					while (x?.object) x = x.object;
					return x?.type === "Identifier" ? holder(page, x.name, x) : null;
				},
				at = rootOf(n.object),
				self = n.object.type === "ThisExpression",
				set = n.computed || (!at && !self) ? [] : (page.memberSet.get(n.property.name) || []).filter(a => a.left && (self ? a.left.object.type === "ThisExpression" && own && inside(page, a, own) : rootOf(a.left) === at && text(a.left.object) === text(n.object)));
			const out = [...keys.flatMap(k => step(base, k)), ...set.flatMap(a => V(a))];
			return out.length || base.some(b => b.node) ? out : [ANY];
		}
		case "CallExpression":
		case "OptionalCallExpression": {
			const c = n.callee,
				a = n.arguments[0];
			if (/MemberExpression$/.test(c.type) && !c.computed) {
				const m = c.property.name;
				if (c.object.name === "Object" && /^(entries|keys|values)$/.test(m))
					return V(a).flatMap(v =>
						v.node?.type === "ObjectExpression" && v.node.properties.every(p => p.type === "ObjectProperty" && propOf(p) !== null)
							? [{list: () => v.node.properties.flatMap(p => (m === "keys" ? [{text: String(propOf(p))}] : m === "values" ? V(p.value) : [{pair: [{text: String(propOf(p))}, () => V(p.value)]}]))}]
							: [ANY]
					);
				if (m === "map" || m === "flatMap") return V(a).flatMap(f => (f.node && FN.test(f.node.type) ? [{list: () => (m === "map" ? returns(f.node) : each(returns(f.node)))}] : [ANY]));
				if (SAME.has(m)) return [...V(c.object), ...(m === "concat" ? V(a) : [])];
				if (m === "find" || m === "pop" || m === "at" || m === "shift") return each(V(c.object));
			}
			/* esc(x) is x as it stands on the screen; what t(…) says is the matter of the dictionary */
			if (c.type === "Identifier" && a && c.name === "esc") return V(a);
			if (c.type === "Identifier" && c.name === "t") return [ANY];
			/* what is stored under this name, or the value for "nothing stored yet"; not the values of the other places that ask the store */
			if (text(c) === "store.get") return [ANY, ...(n.arguments[1] ? V(n.arguments[1]) : [])];
			const f = V(c).filter(v => v.node && FN.test(v.node.type));
			return f.length ? f.flatMap(v => returns(v.node)) : [ANY];
		}
	}
	return [ANY];
}
const inside = (page, n, o) => {
	for (let x = n; x; x = page.up.get(x)) if (x === o) return true;
	return false;
};
function join(a, b) {
	const out = new Map();
	for (const x of a.length ? a : [ANY])
		for (const y of b.length ? b : [ANY]) {
			const s = v => (v.text !== undefined ? v.text : v.any || "*"),
				all = x.text !== undefined && y.text !== undefined,
				k = (s(x) + s(y)).replace(/\*+/g, "*");
			out.set(k, all ? {text: k} : {any: k});
			if (out.size > 3000) return [ANY];
		}
	return [...out.values()];
}
/* first: the first thing in a list, as in msg(...say); most: how many steps the search may take (what is not found until then is "*") */
export function strings(page, expr, first, most = Infinity) {
	const seen = new Map();
	steps = most;
	for (const v of first ? look(page, {type: "MemberExpression", computed: true, object: expr, property: {type: "NumericLiteral", value: 0}, script: expr.script}) : values(page, expr)) {
		const x = v.text !== undefined ? {text: v.text} : {any: v.any || "*"};
		seen.set(JSON.stringify(x), x);
	}
	return [...seen.values()];
}
/* the values a function gives back, as expressions */
export function results(f) {
	if (f.body.type !== "BlockStatement") return [f.body];
	const out = [],
		go = x => {
			if (FN.test(x.type)) return;
			if (x.type === "ReturnStatement") x.argument && out.push(x.argument);
			else kids(x).forEach(go);
		};
	go(f.body);
	return out;
}
/* the elements of a list by its name in the program: texts, the source of other elements, or the names in an object */
export function listOf(page, name) {
	const d = page.nodes.filter(n => n.type === "VariableDeclarator" && n.id.name === name && /^(Array|Object)Expression$/.test(n.init?.type));
	if (d.length !== 1) throw new Error(`the list ${name} was found ${d.length} times in ${page.file}: adjust the table that asks for it`);
	return d[0].init.elements ? d[0].init.elements.map(e => (e.type === "StringLiteral" ? e.value : text(e))) : d[0].init.properties.map(p => String(propOf(p)));
}
/* (r || "error") is about r */
export const core = n => (n.type === "ParenthesizedExpression" ? core(n.expression) : n.type === "LogicalExpression" && n.operator !== "&&" ? core(n.left) : n);
/* what an expression is not at this place, because the program asked before:
   st === "off" ? … : t("st_" + st), mu && mu !== "off" ? …, if (r === "care") { …; return } t("ch_" + r) */
export function ruledOut(page, n) {
	const out = [],
		/* the answer counts only while nobody gives the name a new value on the way */
		same = (x, from) => {
			let r = x;
			while (r.object) r = r.object;
			if (r.type !== "Identifier") return true;
			const h = holder(page, r.name, r);
			return !(page.assigned.get(r.name) || []).some(a => a.script === n.script && a.start > from && a.start < n.start && holder(page, r.name, a) === h);
		},
		test = (x, yes) => {
			if (x.type === "ParenthesizedExpression") return test(x.expression, yes);
			if (x.type === "LogicalExpression" && x.operator === (yes ? "&&" : "||")) return test(x.left, yes), test(x.right, yes);
			if (x.type === "BinaryExpression" && x.operator === (yes ? "!==" : "===") && x.right.type === "StringLiteral" && same(x.left, x.start)) out.push([text(x.left), x.right.value]);
		},
		/* does the program never come out at the end of this? */
		leaves = s => !!s && (/^(Return|Throw|Continue|Break)Statement$/.test(s.type) || (s.type === "BlockStatement" && leaves(s.body.at(-1))) || (s.type === "IfStatement" && leaves(s.consequent) && leaves(s.alternate)));
	for (let c = n, p = page.up.get(n); p; c = p, p = page.up.get(p)) {
		if ((p.type === "ConditionalExpression" || p.type === "IfStatement") && c !== p.test) test(p.test, c === p.consequent);
		if (p.type === "LogicalExpression" && c === p.right && p.operator !== "??") test(p.left, p.operator === "&&");
		if (Array.isArray(p.body))
			for (const s of p.body.slice(0, p.body.indexOf(c))) if (s.type === "IfStatement" && !s.alternate && leaves(s.consequent)) test(s.test, false);
		/* a function may run later, when the name holds something else */
		if (FN.test(p.type)) break;
	}
	return out;
}
/* Names that are used but that nobody has made: neither this program, nor another script of the page, nor the browser. A call to such a name stops the program at that place. */
/* (words such as name, event, top, close also exist in every browser; they are left out, because there they are nearly always a forgotten variable) */
const BROWSER = new Set(
	`AbortController AbortSignal AudioContext Audio BroadcastChannel CSS CanvasRenderingContext2D ClipboardItem CompressionStream CustomEvent DOMException DOMMatrix DOMParser DOMRect DecompressionStream Document DocumentFragment Element
	ErrorEvent Event EventTarget File FileReader FocusEvent FontFace FormData HTMLElement Headers IdleDeadline Image ImageBitmap
	ImageData InputEvent IntersectionObserver KeyboardEvent MediaMetadata MessageChannel MouseEvent MutationObserver Navigator Node NodeFilter Notification OffscreenCanvas Option Path2D PerformanceObserver PointerEvent Range Request ResizeObserver
	Response ScreenOrientation Selection ServiceWorker SpeechSynthesisUtterance Storage StorageEvent Touch TouchEvent TransformStream UIEvent ViewTransition WebGL2RenderingContext WebGLRenderingContext WebSocket WheelEvent Window Worker XMLHttpRequest XMLSerializer
	addEventListener alert cancelAnimationFrame cancelIdleCallback caches confirm createImageBitmap customElements devicePixelRatio dispatchEvent document documentPictureInPicture getComputedStyle getSelection history indexedDB innerHeight innerWidth isSecureContext
	launchQueue localStorage location matchMedia navigator open outerHeight outerWidth postMessage queueMicrotask removeEventListener requestAnimationFrame requestIdleCallback scheduler screen scrollBy scrollTo scrollX scrollY self
	sessionStorage speechSynthesis visualViewport webkitAudioContext window clients registration skipWaiting importScripts`.split(/\s+/)
);
const NODE = new Set(["global", "process", "Buffer", "require", "module", "exports", "__filename", "__dirname", "setImmediate", "clearImmediate"]),
	LANGUAGE = new Set(Object.getOwnPropertyNames(globalThis).filter(k => !NODE.has(k)));
export function unknown(page) {
	/* what the classic scripts of the page leave for the others, and window.x = … */
	const shared = new Set(page.code.filter(s => !/type="module"/.test(s.attrs || "")).flatMap(s => [...s.names.keys()]));
	for (const n of page.nodes) if (n.type === "AssignmentExpression" && /MemberExpression$/.test(n.left.type) && !n.left.computed && /^(window|globalThis|self)$/.test(text(n.left.object))) shared.add(n.left.property.name);
	return free(page).filter(n => !shared.has(n.name) && !everywhere(n.name) && !(page.up.get(n).type === "UnaryExpression" && page.up.get(n).operator === "typeof"));
}
export const everywhere = name => BROWSER.has(name) || LANGUAGE.has(name) || /^(HTML|SVG)\w+Element$/.test(name);
/* every use of a name that is not made in this program */
export function free(page) {
	const out = [];
	for (const n of page.nodes) {
		if (n.type !== "Identifier" || n.name === "undefined" || n.name === "arguments") continue;
		const p = page.up.get(n);
		if (/MemberExpression$/.test(p.type) && p.property === n && !p.computed) continue;
		if (/^(Object|Class)(Property|Method|PrivateProperty)$/.test(p.type) && p.key === n && p.value !== n && !p.computed) continue;
		if (/^(LabeledStatement|BreakStatement|ContinueStatement|MetaProperty|Import\w*Specifier|Export\w*Specifier)$/.test(p.type)) continue;
		if (!holder(page, n.name, n)) out.push(n);
	}
	return out;
}
/* the texts of one field of everything that is put into a list with list.push({…}) */
export const pushed = (page, name, prop) =>
	page.calls
		.filter(c => text(c.callee) === name + ".push")
		.flatMap(c => c.arguments)
		.flatMap(o => (o.type === "ObjectExpression" ? o.properties.filter(p => propOf(p) === prop).flatMap(p => strings(page, p.value)) : []))
		.map(x => x.text ?? x.any);
