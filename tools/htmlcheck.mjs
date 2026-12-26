/* Can a text of a person ever become part of the page? No browser, a few seconds. Exit 1 when a piece that goes into the page cannot be proved.
     node htmlcheck.mjs            (ROOT=/other/checkout for another copy, WHY=1 shows where each piece comes from)
   Looks at every way into the page (innerHTML, insertAdjacentHTML, srcdoc, an address in href or src, location, open() …) of the app, admin.html, js/ and the
   printed pages, and follows every piece of it backwards through the program (the tree of source.mjs). Each piece has to be
     a text that stands in the program, also out of a list, a table, a parameter whose callers are all seen, or a return value,
     a number,
     something that went through esc(…), or
     the result of a function that is looked at in the same way (icon, row, sceneSVG …).
   What was saved, typed, sent by the server or read from an address is never one of these, nor is anything that cannot be followed.
   What it cannot see:
     what a program writes into an object that nobody can name (x.name = … with an unknown x),
     el[name] = … and el.setAttribute(name, …) with a name that is worked out in a way strings() of source.mjs cannot follow (a chosen one or one out of a list is seen),
     a question that was asked about x.name (if (LIST.includes(x.name))) and a function called after it that writes x.name anew; = and await in between are seen,
     x.length, which counts as a number whatever x is,
     a colour or a size inside of style="…" that is made safe but strange (esc keeps it inside of the quotation marks),
     words that a person of the team writes into the program itself.
   It also finds what is made safe twice (the student would read &#38;), words made safe in a place without quotation marks, and handlers in the markup. */
import fs from "fs";
import path from "path";
import {ROOT, readPage, programOf, kids, holder, propOf, FN, results, strings, text, at as placeOf, TAG} from "./source.mjs";

/* what is right although it cannot be proved: "file: the piece as it is written" → why. A row that nothing needs any more is a fault. */
const EXCEPT = {
	"tools/pages.mjs: esc(l.source)": "an address that a person has read; pages.mjs refuses everything that does not begin with https://",
	"tools/pages.mjs: esc(l.page)": "the same"
};

/* ---------- the programs, read as one ---------- */
const files = ["index.html", "admin.html", ...fs.readdirSync(path.join(ROOT, "js"), {recursive: true}).filter(f => f.endsWith(".js") && !f.startsWith("app")).map(f => "js/" + f)];
const PRINT = "tools/pages.mjs",
	PRINTED = fs.readdirSync(path.join(ROOT, "tools/pages")).filter(f => f.endsWith(".mjs")).map(f => "tools/pages/" + f);
const pages = new Map();
for (const f of [...files, PRINT, ...PRINTED]) pages.set(f, await readPage(f));
const wrong = new Map(),
	fault = (n, s, stays) => wrong.set(at(n) + ": " + s, {stays}),
	pageOf = n => n.script.page,
	up = n => pageOf(n).up.get(n),
	at = n => placeOf(pageOf(n), n),
	fileOf = n => at(n).replace(/:\d+$/, ""),
	add = (map, k, v) => (map.has(k) ? map.get(k).push(v) : map.set(k, [v]));

/* every use of a name, of a property, and everything that writes into an object, over all programs */
const refs = new Map(),
	reads = new Map(),
	computed = [],
	writes = new Map(),
	anyWrites = [],
	merges = [],
	puts = [],
	spreads = [],
	sets = new Map(),
	target = new Map(),
	imports = new Map();
const isMember = n => /MemberExpression$/.test(n?.type),
	isCall = n => /^(Optional)?CallExpression$/.test(n?.type),
	keyOf = n => (!n.computed ? n.property.name : n.property.type === "StringLiteral" ? n.property.value : n.property.type === "NumericLiteral" ? n.property.value : null);
/* {a, b: [c]} = value: which way leads to every name; REST: …c takes what is left */
const REST = {rest: 1};
function ways(pat, way, out) {
	if (!pat) return;
	if (pat.type === "Identifier" || isMember(pat)) out.push([pat, way]);
	else if (pat.type === "AssignmentPattern") ways(pat.left, way, out);
	else if (pat.type === "ArrayPattern") pat.elements.forEach((e, i) => (e?.type === "RestElement" ? ways(e.argument, [...way, REST], out) : ways(e, [...way, i], out)));
	else if (pat.type === "ObjectPattern") for (const p of pat.properties) p.type === "RestElement" ? ways(p.argument, [...way, REST], out) : ways(p.value, [...way, propOf(p)], out);
}
for (const page of pages.values()) {
	for (const s of page.code) s.page = page;
	for (const n of page.nodes) {
		const p = page.up.get(n);
		if (n.type === "Identifier" && !(isMember(p) && p.property === n && !p.computed) && !(/^Object(Property|Method)$/.test(p?.type) && p.key === n && p.value !== n && !p.computed)) add(refs, n.name, n);
		if (isMember(n)) {
			const k = keyOf(n);
			k === null ? computed.push(n) : add(reads, k, n);
		}
		/* x = …, [a, b] = …, for (x of …) with an x that was made before */
		if (n.type === "AssignmentExpression" || (/^For(Of|In)Statement$/.test(n.type) && n.left.type !== "VariableDeclaration"))
			for (const [to, way] of /Pattern$/.test(n.left.type) ? (() => { const o = []; ways(n.left, [], o); return o; })() : [[n.left, null]]) {
				const w = {n, way, to};
				if (to.type === "Identifier") (add(sets, to.name, w), add(target, to, w));
				else if (keyOf(to) === null) anyWrites.push(w);
				else add(writes, String(keyOf(to)), w);
			}
		if (n.type === "ImportDeclaration") {
			const from = n.source.value.startsWith(".") ? path.posix.join(path.posix.dirname(page.file), n.source.value) : null;
			for (const x of n.specifiers) imports.set(x, {file: from, name: x.type === "ImportNamespaceSpecifier" ? "*" : x.type === "ImportDefaultSpecifier" ? "default" : x.imported.name});
		}
		if (isCall(n) && isMember(n.callee)) {
			const m = keyOf(n.callee);
			if (m === "assign" && text(n.callee.object) === "Object") merges.push(n);
			else if (/^(push|unshift|splice|set|add|fill)$/.test(m)) puts.push(n);
		}
	}
}

/* ---------- which values an expression can have ---------- */
/* TXT words of the program, HTM the same with tags, NUM, ESC made safe; {bad} the expression that cannot be followed; {n, env} a list, an object, a
   function; {how, n, env} a list that a call makes; {ns} a file. env: the calls on the way here, so that a function answers each of its callers by itself */
const TXT = {id: "txt"},
	HTM = {id: "htm"},
	NUM = {id: "num"},
	ESC = {id: "esc"},
	SAFE = new Set([TXT, HTM, NUM, ESC]);
/* tags, or attributes that are put into one */
const MARKUP = new RegExp(TAG.source + "|^\\s*[a-z-]+=\"|</?$", "i"),
	pool = new Map(),
	ids = new Map(),
	idOf = n => ids.get(n) || (ids.set(n, ids.size + 1), ids.size),
	make = (id, v) => pool.get(id) || (pool.set(id, {id, ...v}), pool.get(id)),
	BAD = {id: "bad", bad: true},
	/* the expression n cannot be followed */
	bad = n => (made_.push(n), BAD),
	made_ = [],
	envId = e => (e ? e.id : 0),
	obj = (n, env) => ((env = trim(env, n)), make(`o${idOf(n)}.${envId(env)}`, {n, env})),
	list = (how, n, env) => make(`l${how}${idOf(n)}.${envId(env)}`, {how, n, env}),
	space = page => make("n" + page.file, {ns: page}),
	pair = (n, env, how) => make(`p${how}${idOf(n)}.${envId(env)}`, {pair: how, n, env});
const holds = (f, n) => f.script === n.script && f.start <= n.start && n.end <= f.end;
/* only the calls of functions around this place matter for it */
function trim(env, n) {
	while (env && !(env.fn !== n && holds(env.fn, n))) env = env.up;
	return env || null;
}
/* so many calls one in the other are told apart */
const DEPTH = 4;
function frame(fn, call, from, parent) {
	const depth = (from?.depth || 0) + 1;
	if (depth > DEPTH || !fn.params.length) return parent || null;
	return make(`f${idOf(fn)}.${idOf(call)}.${envId(from)}.${envId(parent)}`, {fn, call, from, up: parent, depth});
}
/* A growing table. Whoever asks for a row that is just being worked out gets what is known so far, and is asked again when more is known.
   of: which places of the program the values are */
let table = new Map(),
	cells = new Map(),
	inbox = new Map(),
	active = new Set(),
	open = null;
const waiting = [],
	NONE = new Set();
const row = f => ({out: new Set(), of: new Set(), f, by: new Set(), queued: false});
/* a row that is there already */
let trail = null;
const read = e => (trail ? trail.push(e) : open && e.by.add(open), e);
const data = v => v.how || v.pair || /^(Object|Array|New)Expression$/.test(v.n?.type);
function put_(e, vs) {
	let more = false;
	/* what may be anything stays so; only functions are still followed, because they are called */
	if (!e.out.has(BAD) && vs.includes(BAD)) for (const v of e.out) if (data(v)) e.out.delete(v);
	const any = e.out.has(BAD) || vs.includes(BAD);
	for (const v of vs)
		if (!e.out.has(v) && !(any && data(v))) {
			e.out.add(v);
			if (v.n && !v.how && !v.pair) e.of.add(v.n);
			more = true;
		}
	if (more) for (const d of e.by) if (!d.queued) ((d.queued = true), waiting.push(d));
}
/* a new row is worked out at once, or a little later when too many stand one in the other */
let deep = 0;
const begin = e => (deep < 120 ? work(e) : ((e.queued = true), waiting.push(e)));
function work(e) {
	const was = open;
	deep++;
	open = e;
	made_.length = 0;
	const vs = [...e.f()];
	open = was;
	deep--;
	put_(e, vs);
	return e;
}
function cell(n, env) {
	const m = env ? (env.cells ||= new Map()) : cells;
	let e = m.get(n);
	if (!e) (m.set(n, (e = row(() => look(n, env)))), (e.n = n), begin(e));
	return read(e);
}
const V = (n, env) => (n ? cell(n, trim(env, n)).out : NONE);
function ask(k, f) {
	let e = table.get(k);
	if (!e) (table.set(k, (e = row(f))), begin(e));
	return read(e).out;
}
/* what happens to an object or a list: every place where(…) names finds the objects it can be about and leaves a note for them */
function notes(kind, o, places) {
	if (!active.has(kind)) {
		active.add(kind);
		for (const [x, on] of places()) {
			const e = row(() => {
				for (const n of cell(on, null).of) put_(box(kind, n), [x]);
				return NONE;
			});
			work(e);
		}
	}
	return read(box(kind, o)).out;
}
const box = (kind, o) => {
	const k = kind + " " + idOf(o);
	return inbox.get(k) || (inbox.set(k, row(() => NONE)), inbox.get(k));
};
const all = (...l) => new Set(l.flatMap(x => [...x])),
	flat = (vs, f) => {
		const out = new Set();
		for (const v of vs) for (const x of f(v)) out.add(x);
		return out;
	};
/* a value as text */
const str = vs => {
	const out = new Set(),
		seen = new Set(),
		go = vs => {
			for (const v of vs)
				if (v.bad || SAFE.has(v)) out.add(v);
				/* [name, value] of Object.entries */
				else if (v.pair) !seen.has(v) && (seen.add(v), go(all(step(v, 0), step(v, 1))));
				else if (!v.how && v.n?.type !== "ArrayExpression") out.add(TXT);
				else if (!seen.has(v)) (seen.add(v), go(elems(v)));
		};
	go(vs);
	return out;
};
/* the elements of a list */
function elems(v) {
	if (v.bad || SAFE.has(v)) return [v];
	if (v.pair) return all(step(v, 0), step(v, 1));
	return ask("e" + v.id, () => {
		if (v.how) return all([NUM], made(v));
		const {n, env} = v;
		if (n?.type === "ArrayExpression") return all([NUM], ...n.elements.map(e => (!e ? [] : e.type === "SpreadElement" ? flat(V(e.argument, env), elems) : V(e, env))), put(v), indexed(v));
		if (n?.type === "NewExpression") return n.callee.name === "Map" ? [pair(n, env, "map")] : all([NUM], ...n.arguments.map(a => flat(V(a, env), elems)), put(v));
		return [bad(n)];
	});
}
/* list.push(x), set.add(x) */
const adds = v => (v.n.type === "NewExpression" ? notes("add", v.n, () => puts.filter(c => keyOf(c.callee) === "add" && c.arguments.length === 1).map(c => [c, c.callee.object])) : notes("push", v.n, () => puts.filter(c => /^(push|unshift|splice|fill)$/.test(keyOf(c.callee))).map(c => [c, c.callee.object])));
const mapSets = v => notes("set", v.n, () => puts.filter(c => keyOf(c.callee) === "set" && c.arguments.length === 2).map(c => [c, c.callee.object]));
const put = v => flat(adds(v), c => flat(c.arguments.slice(keyOf(c.callee) === "splice" ? 2 : 0), a => (a.type === "SpreadElement" ? flat(V(a.argument, null), elems) : V(a, null))));
const anyOf = v => notes("any", v.n, () => anyWrites.map(w => [w, w.to.object])),
	indexed = v => flat(anyOf(v), w => written(w)),
	writesOf = (v, key) => notes("." + key, v.n, () => (key === null ? [...writes.values()].flat() : writes.get(String(key)) || []).map(w => [w, w.to.object])),
	mergesOf = v => notes("merge", v.n, () => merges.map(c => [c, c.arguments[0]]));
/* what x = … gives; inside the same function it keeps the caller */
const written = (w, env = null) => {
	let out = !w.n.operator ? flat(V(w.n.right, env), w.n.type === "ForInStatement" ? keys : elems) : /^(\|\||&&|\?\?)?=$/.test(w.n.operator) ? V(w.n.right, env) : w.n.operator === "+=" ? str(V(w.n.right, env)) : [NUM];
	for (const k of w.way || []) out = flat(out, v => (k !== REST ? step(v, k) : v.bad ? [v] : v.how || v.n?.type === "ArrayExpression" ? [make("r" + v.id, {how: "rest", of: v})] : [bad(w.n)]));
	return out;
};
/* the names in an object */
const keys = v => {
	if (v.bad) return [v];
	if (isCall(v.n)) return flat(V(v.n.arguments[0], v.env), l => flat(elems(l), x => step(x, 0)));
	if (v.n?.type !== "ObjectExpression") return [NUM];
	return ask("k" + v.id, () =>
		all(
			[TXT],
			...v.n.properties.map(p => (p.type === "SpreadElement" ? flat(V(p.argument, v.env), keys) : p.computed ? str(V(p.key, v.env)) : [])),
			flat(anyOf(v), w => str(V(w.to.property, null))),
			flat(mergesOf(v), c => flat(c.arguments.slice(1), a => flat(V(a, null), keys)))
		)
	);
};
/* value[key]; key null: any of them */
function step(v, key) {
	if (v.bad) return [v];
	if (SAFE.has(v)) return key === "length" ? [NUM] : [v];
	if (v.ns) return key === null ? [bad(v.ns.code[0].ast)] : exported(v.ns, key);
	if (v.pair) {
		if (key === null) return all(step(v, 0), step(v, 1));
		if (v.pair === "map") {
			const own = flat(v.n.arguments, a => flat(V(a, v.env), elems)),
				set = mapSets(v);
			return all(flat(own, x => step(x, key)), flat(set, c => V(c.arguments[key], null)));
		}
		return flat(V(v.n.arguments[0], v.env), o => (key === 0 ? keys(o) : step(o, null)));
	}
	if (v.how || v.n.type === "ArrayExpression") {
		if (key === "length") return [NUM];
		if (typeof key === "number" && !v.how && v.n.type === "ArrayExpression" && !v.n.elements.slice(0, key + 1).some(e => e?.type === "SpreadElement")) return all([NUM], V(v.n.elements[key], v.env), put(v), indexed(v));
		if (v.how === "same" && typeof key === "number" && keyOf(v.n.callee) === "slice" && (!v.n.arguments[0] || v.n.arguments[0].value === 0)) return flat(V(v.n.callee.object, v.env), x => step(x, key));
		return key === null || typeof key === "number" ? elems(v) : key in [] ? [NUM] : [bad(v.n || v.of.n)];
	}
	const {n, env} = v;
	if (key === "length" || (key === "size" && n.type === "NewExpression")) return [NUM];
	if (n.type === "ObjectExpression")
		return ask(`s${v.id}.${key}`, () => {
			const out = [[NUM]];
			for (const p of n.properties.toReversed()) {
				if (p.type === "SpreadElement") out.push(flat(V(p.argument, env), x => step(x, key)));
				else {
					const k = propOf(p);
					if (key !== null && k !== null && String(k) !== String(key)) continue;
					out.push(p.type === "ObjectMethod" ? (p.kind === "get" ? returns(obj(p, env), p, env) : [obj(p, env)]) : V(p.value, env));
					if (key !== null && k !== null) break;
				}
			}
			out.push(flat(writesOf(v, key), w => written(w)));
			out.push(indexed(v));
			for (const c of mergesOf(v)) out.push(flat(c.arguments.slice(1), a => flat(a.type === "SpreadElement" ? flat(V(a.argument, null), elems) : V(a, null), x => step(x, key))));
			return all(...out);
		});
	/* Object.fromEntries(pairs) */
	if (isCall(n)) return all(flat(V(n.arguments[0], env), l => flat(elems(l), x => step(x, 1))), flat(writesOf(v, key), w => written(w)), indexed(v));
	if (/^Class/.test(n.type)) {
		const m = n.body.body.find(m => (m.key?.name ?? m.key?.value) === key);
		return all([NUM], m ? (/Method$/.test(m.type) ? (m.kind === "get" ? returns(obj(m, env), m, env) : [obj(m, env)]) : V(m.value, env)) : [], flat(writesOf(v, key), w => written(w)));
	}
	if (FN.test(n.type)) return all([NUM], flat(writesOf(v, key), w => written(w)));
	return [bad(n)];
}
/* what a file gives under a name */
function exported(page, name) {
	/* the parts of the app give what stands at the top of them */
	if (page.file === "index.html") {
		const names = page.code.at(-1).names;
		return names.has(name) ? named(names.get(name), name, page.scope.get(page.code.at(-1).ast), null, page.code.at(-1).ast) : [];
	}
	for (const n of page.nodes) {
		if (!/^Export/.test(n.type)) continue;
		if (n.type === "ExportDefaultDeclaration" && name === "default") return V(n.declaration, null);
		if (n.source) {
			if (n.type === "ExportAllDeclaration" || n.specifiers.some(s => s.exported.name === name)) return [bad(n)];
			continue;
		}
		const d = n.declaration;
		if (d?.id?.name === name) return [obj(d, null)];
		for (const x of d?.declarations || []) if (x.id.name === name) return named(page.code[0].names.get(name), name, page.scope.get(n), null, x);
		for (const s of n.specifiers || []) if (s.exported.name === name) return V(s.local, null);
	}
	return [];
}
/* everything a name was given: where it was made and every later x = … */
function named(sources, name, scope, env, by) {
	const own = !sets.has(name) ? [] : usesOf(scope, name).flatMap(r => target.get(r) || []);
	return all(...sources.map(s => source(s, env, by)), ...own.map(w => written(w, env)));
}
function source(s, env, by) {
	let out;
	/* [a, ...b]: any element of the list */
	if (s.rest) return flat(source({...s, lost: 0, rest: 0}, env, by), v => (v.bad ? [v] : [make("r" + v.id, {how: "rest", of: v})]));
	if (s.lost) out = s.spec ? taken(s.spec) : [bad(s.at || by)];
	else if (s.none) out = [NUM];
	else if (s.expr) out = /^(Function|Class)Declaration$/.test(s.expr.type) ? [obj(s.expr, env)] : V(s.expr, env);
	else if (s.each) out = flat(V(s.each, env), elems);
	else out = param(s.fn, s.i, env);
	for (const k of s.way || []) out = flat(out, v => step(v, k));
	return s.or ? all(out, V(s.or, env)) : out;
}
const taken = spec => {
	const i = imports.get(spec),
		page = i?.file && pages.get(i.file);
	return !page ? [bad(spec)] : i.name === "*" ? [space(page)] : exported(page, i.name);
};
/* ---------- functions: what comes in, what goes out ---------- */
const returns = (f, call, from) => {
	const env = frame(f.n, call, from, f.env);
	/* a function may end without an answer */
	return all([NUM], flat(results(f.n), r => V(r, env)));
};
function param(f, i, env) {
	for (let e = env; e; e = e.up) if (e.fn === f) return handed(e.call, f, i, e.from);
	const {calls, lost} = callers(f);
	return all(flat(calls, c => handed(c, f, i, null)), lost ? [bad(f.params[i])] : []);
}
/* parameter i of f at this call: f(a, b), or list.map(f) */
function handed(call, f, i, env) {
	if (!isCall(call)) return [];
	const args = call.arguments,
		as = args.findIndex(a => [...V(a, env)].some(v => v.n === f && !v.how)),
		direct = [...V(call.callee, env)].some(v => v.n === f && !v.how);
	const own = () => {
		const cut = args.findIndex(a => a.type === "SpreadElement");
		if (cut >= 0 && cut <= i) return flat(V(args[cut].argument, env), v => (i === cut ? step(v, 0) : elems(v)));
		return args[i] ? V(args[i], env) : [NUM];
	};
	if (direct) return own();
	if (as < 0) return [];
	const c = call.callee,
		m = isMember(c) ? keyOf(c) : c.name,
		on = () => V(c.object, env);
	if (/^(map|flatMap|filter|find|findLast|some|every|forEach|findIndex|sort|toSorted)$/.test(m)) return i === 1 && !/sort/i.test(m) ? flat(on(), v => (v.n?.type === "NewExpression" ? flat(elems(v), x => step(x, 0)) : [NUM])) : i > 1 ? on() : flat(on(), v => (v.n?.type === "NewExpression" && v.n.callee.name === "Map" ? flat(elems(v), x => step(x, 1)) : elems(v)));
	if (/^reduce(Right)?$/.test(m)) return i === 0 ? all(V(args[1], env), args[1] ? [] : flat(on(), elems), flat(V(args[0], env), g => (g.n && FN.test(g.n.type) ? returns(g, call, env) : []))) : i === 1 ? flat(on(), elems) : [NUM];
	if (m === "from") return i === 0 ? flat(V(args[0], env), v => (v.n?.type === "ObjectExpression" ? [] : elems(v))) : [NUM];
	if (/^replace(All)?$/.test(m)) return str(on());
	if (m === "then") return on();
	return [bad(f.params[i] || f)];
}
/* every call of a function, wherever it was handed to; lost: it went where nobody can follow */
/* the uses of a name that mean the same thing */
const uses = new Map(),
	usesOf = (scope, name) => {
		if (!uses.has(name)) {
			const m = new Map();
			for (const r of refs.get(name) || []) add(m, holder(pageOf(r), name, r), r);
			uses.set(name, m);
		}
		return uses.get(name).get(scope) || [];
	};
const LOST = {id: "lost"};
const callers = f => {
	const all = ask("c" + idOf(f), () => find(f));
	return {calls: [...all].filter(c => c !== LOST), lost: all.has(LOST)};
};
function find(f) {
	const seen = new Set(),
		out = new Set(),
		lost = () => out.add(LOST),
		call = c => out.add(c),
		name = (scope, id) => {
			for (const r of usesOf(scope, id.name)) if (r !== id) flow(r);
		},
		bind = (pat, n) => {
			if (pat.type === "Identifier") name(holder(pageOf(pat), pat.name, pat) || pageOf(n).scope.get(n), pat);
			else if (pat.type === "AssignmentPattern") bind(pat.left, n);
			else lost();
		},
		give = (page, as) => {
			for (const [spec, i] of imports) if (i.file === page.file && i.name === as) for (const r of usesOf(holder(pageOf(spec), spec.local.name, spec), spec.local.name)) if (r !== spec.local) flow(r);
			for (const r of reads.get(as) || []) if ([...V(r.object, null)].some(v => v.ns === page)) flow(r);
		},
		inObject = (o, key) => {
			for (const r of notes("?" + key, o, () => [...(key === null ? [...reads.values()].flat() : reads.get(String(key)) || []), ...computed.filter(used)].map(r => [r, r.object]))) flow(r);
			/* x.name(…) where nobody knows what x is: it could be this one */
			for (const r of (key !== null && reads.get(String(key))) || []) if (isCall(up(r)) && up(r).callee === r && cell(r.object, null).out.has(BAD)) flow(r);
			/* {name} = object */
			for (const pat of notes("{", o, () => patterns)) for (const p of pat.properties) if (p.type !== "RestElement" && String(propOf(p)) === String(key)) bind(p.value, pat);
		};
	function flow(n) {
		if (seen.has(n)) return;
		seen.add(n);
		const p = up(n);
		if (!p) return;
		if (isCall(p)) {
			if (p.callee === n) return call(p);
			const i = p.arguments.indexOf(n),
				to = [...V(p.callee, null)].filter(v => v.n && FN.test(v.n.type));
			for (const g of to) {
				const q = g.n.params[i];
				if (q) bind(q, g.n);
				else if (g.n.params.at(-1)?.type === "RestElement") lost();
			}
			if (to.length) return;
			const m = isMember(p.callee) ? keyOf(p.callee) : p.callee.name;
			if (/^(map|flatMap|filter|find|findLast|some|every|forEach|findIndex|sort|toSorted|reduce|reduceRight|from|replace|replaceAll|then)$/.test(m)) return call(p);
			return lost();
		}
		if (p.type === "VariableDeclarator") {
			bind(p.id, p);
			const d = up(up(p));
			if (d?.type === "ExportNamedDeclaration") give(pageOf(n), p.id.name);
			return;
		}
		/* f.bind(null, x), f.call(el, x) */
		if (isMember(p) && p.object === n && /^(bind|call|apply)$/.test(keyOf(p))) return lost();
		if (p.type === "ObjectProperty" && p.value === n) return up(p).type === "ObjectPattern" ? undefined : inObject(up(p), propOf(p));
		if (p.type === "AssignmentExpression" && p.right === n) {
			if (p.left.type === "Identifier") name(holder(pageOf(p), p.left.name, p.left), p.left);
			else if (isMember(p.left)) {
				const k = keyOf(p.left);
				/* window.show = f, table[id] = f: called from where nobody sees it */
				if (k === null || /^on[a-z]+$/.test(k) || cell(p.left.object, null).out.has(BAD)) lost();
				if (k !== null) for (const r of reads.get(String(k)) || []) if (r !== p.left && [...cell(p.left.object, null).of].some(o => cell(r.object, null).of.has(o))) flow(r);
			}
			return flow(p);
		}
		if (p.type === "ConditionalExpression" ? p.test !== n : p.type === "LogicalExpression" || /^(Await|Parenthesized)Expression$/.test(p.type)) return flow(p);
		if (p.type === "ReturnStatement" || (p.type === "ArrowFunctionExpression" && p.body === n)) {
			let g = p;
			while (g && !FN.test(g.type)) g = up(g);
			const c = g ? callers(g) : {calls: [], lost: true};
			c.calls.forEach(flow);
			/* (() => {…})() */
			return c.lost && lost();
		}
		if (p.type === "ExportSpecifier") return give(pageOf(n), p.exported.name);
		if (p.type === "ArrayExpression") return lost();
		if (/^(ExpressionStatement|UnaryExpression|BinaryExpression|IfStatement)$/.test(p.type) || (p.type === "ConditionalExpression" && p.test === n) || isMember(p)) return;
		lost();
	}
	if (f.type === "FunctionDeclaration") {
		name(holder(pageOf(f), f.id.name, up(f)), f.id);
		if (up(f).type === "ExportNamedDeclaration") give(pageOf(f), f.id.name);
	} else if (f.type === "ObjectMethod") inObject(up(f), propOf(f));
	else if (/^Class/.test(f.type)) {
		const c = up(up(f));
		inObject(c, propOf(f));
	} else {
		if (f.id) name(pageOf(f).scope.get(f), f.id);
		flow(f);
	}
	return out;
}
/* could this be a function that is called or handed on? */
const used = n => {
	const p = up(n);
	return (isCall(p) || /^(VariableDeclarator|LogicalExpression|ConditionalExpression|ReturnStatement)$/.test(p.type)) && !/^(BinaryExpression|UpdateExpression)$/.test(n.property.type);
};
/* every {a, b} that takes an object apart, and what it takes apart (an identifier or the parameter itself) */
const patterns = [];
for (const page of pages.values())
	for (const n of page.nodes)
		if (n.type === "ObjectPattern") {
			const p = page.up.get(n),
				me = p.type === "AssignmentPattern" ? p : n,
				q = page.up.get(me);
			if (FN.test(q?.type) && q.params.includes(me)) patterns.push([n, {type: "Param", script: n.script, start: n.start, end: n.end, fn: q, i: q.params.indexOf(me)}]);
			else if (q?.type === "VariableDeclarator" && q.init) patterns.push([n, q.init]);
		}
/* names that come from another file, and names nobody can follow, know their place */
for (const page of pages.values())
	for (const n of page.nodes) {
		if (/^Import\w*Specifier$/.test(n.type)) for (const s of holder(page, n.local.name, n)?.names.get(n.local.name) || []) if (s.lost && !s.spec) s.spec = n;
		if (n.type === "CatchClause" && n.param) for (const s of page.scope.get(n).names.get(n.param.name) || []) s.at = n.param;
		if (n.type === "ClassDeclaration") for (const s of holder(page, n.id.name, page.up.get(n)).names.get(n.id.name)) if (s.lost) ((s.lost = 0), (s.expr = n));
	}

/* ---------- the calls of the language and of the browser ---------- */
const NUMBER = /^(indexOf|lastIndexOf|findIndex|charCodeAt|codePointAt|get(Time|(UTC)?(Hours|Minutes|Seconds|Milliseconds|Date|Day|Month|FullYear)|TimezoneOffset)|toFixed|toPrecision|localeCompare|search|now|has|includes|test|some|every|startsWith|endsWith|contains|matches|delete)$/,
	SAMETEXT = /^(slice|substring|substr|trim|trimStart|trimEnd|toUpperCase|toLowerCase|normalize|toString|toLocaleString|toLocaleDateString|toLocaleTimeString|charAt|repeat|padStart|padEnd|concat|join|at|valueOf|toISOString|format)$/,
	SAMELIST = /^(slice|filter|sort|toSorted|reverse|toReversed|concat|fill|splice)$/,
	NUMBERS = new Set(["Math", "Number", "performance", "Intl"]);
/* what the call that made this list puts into it */
function made({how, n, env, of}) {
	if (how === "rest") return elems(of);
	const f = i => V(n.arguments[i], env),
		run = i => flat(f(i), g => (g.n && FN.test(g.n.type) ? (isEsc(g.n) ? [ESC] : returns(g, n, env)) : g.bad ? [g] : []));
	if (how === "map") return run(0);
	if (how === "flat") return flat(flat(V(n.callee.object, env), elems), v => (v.how || v.n?.type === "ArrayExpression" ? elems(v) : [v]));
	if (how === "flatMap") return flat(run(0), v => (v.how || v.bad || v.n?.type === "ArrayExpression" ? elems(v) : [v]));
	if (how === "times") return keyOf(n.callee) === "fill" ? V(n.arguments[0], env) : [NUM];
	if (how === "from") return n.arguments[1] ? run(1) : flat(f(0), elems);
	if (how === "keys") return flat(f(0), keys);
	if (how === "values") return flat(f(0), v => step(v, null));
	if (how === "entries") return [pair(n, env, "entries")];
	if (how === "all") return flat(f(0), elems);
	if (how === "split") return str(V(n.callee.object, env));
	if (how === "same") return all(flat(V(n.callee.object, env), elems), /^(concat|fill|splice)$/.test(keyOf(n.callee)) ? flat(n.arguments, a => flat(V(a, env), v => (v.how || v.n?.type === "ArrayExpression" ? elems(v) : [v]))) : []);
	if (how === "mapkeys") return flat(V(n.callee.object, env), v => flat(elems(v), x => step(x, 0)));
	if (how === "mapvalues") return flat(V(n.callee.object, env), v => (v.n?.callee?.name === "Map" ? flat(elems(v), x => step(x, 1)) : elems(v)));
	return [bad(n)];
}
/* the function that makes a text safe has to be exactly that */
const isEsc = f => FN.test(f.type) && /^(\w+)=>String\(\1(\?\?"")?\)\.replace\(\/\[&<>"'\]\/g,c=>(`&#\$\{c\.charCodeAt\(0\)\};`|\(\{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"\}\)\[c\])\)$/.test(text(f).replace(/\s/g, ""));
function called(n, env) {
	const c = n.callee,
		a = n.arguments;
	/* Array(5).fill("x"), Array(5).keys() */
	if (isMember(c) && /^(keys|fill)$/.test(keyOf(c)) && /^(New|Call)Expression$/.test(c.object.type) && c.object.callee.name === "Array") return [list("times", n, env)];
	if (c.type === "Identifier") {
		if (!holder(pageOf(n), c.name, c)) {
			if (/^(Number|parseInt|parseFloat|Boolean|isNaN|isFinite|setTimeout|setInterval|requestAnimationFrame)$/.test(c.name)) return [NUM];
			if (c.name === "String") return a[0] ? str(V(a[0], env)) : [TXT];
		}
		/* t(key, {…}): a key that the dictionary does not know comes back as it is */
		if (c.name === "t" && n.script.joined) return all([TXT], str(V(a[0], env)), flat(V(a[1], env), v => str(step(v, null))));
	}
	/* the app as one text, out of its files */
	if (c.name === "whole" && pageOf(n).file === PRINT) return [TXT];
	const g = V(c, env),
		out = [];
	for (const f of g)
		if (f.n && FN.test(f.n.type)) out.push(isEsc(f.n) ? [ESC] : returns(f, n, env));
	/* the program's own function; when it may be something else too, that counts as well */
	const other = g.has(BAD);
	if (out.length && !other) return all(...out);
	return all(...out, isMember(c) ? builtin(n, env) : other ? [bad(n)] : []);
}
function builtin(n, env) {
	const c = n.callee,
		a = n.arguments;
	const m = keyOf(c),
		root = c.object.type === "Identifier" && !holder(pageOf(n), c.object.name, c.object) ? c.object.name : null;
	if (NUMBERS.has(root) || (root === "Date" && m !== "toString")) return [NUM];
	if (root === "Object") {
		if (/^(keys|values|entries)$/.test(m)) return [list(m, n, env)];
		if (/^(assign|freeze)$/.test(m)) return V(a[0], env);
		if (m === "fromEntries") return [obj(n, env)];
	}
	if (root === "Array" && m === "from") return [list("from", n, env)];
	if (root === "Array" && m === "isArray") return [NUM];
	if (root === "Promise") return m === "all" ? [list("all", n, env)] : m === "resolve" ? V(a[0], env) : m === "race" ? flat(V(a[0], env), elems) : [bad(n)];
	/* String.fromCharCode(60) is "<" */
	if (root === "String") return a.every(x => x.type === "NumericLiteral" && !/[<>&"']/.test(String.fromCharCode(x.value))) ? [TXT] : [bad(n)];
	if (root === "URL" && m === "createObjectURL") return [TXT];
	/* a file of this repository, read when the pages are printed; what stands in a table for the operator (JSON.parse) is still made safe */
	if (/^(readFileSync|readdirSync)$/.test(m)) return [TXT];
	if (m === "toDataURL") return [TXT];
	const on = V(c.object, env);
	/* list.delete(x) says yes or no; what a server library answers to .delete() is an answer of the server */
	if (NUMBER.test(m) && !(m === "delete" && on.has(BAD))) return [NUM];
	if (m === "then") return flat(V(a[0], env), f => (f.n && FN.test(f.n.type) ? returns(f, n, env) : [bad(n)]));
	if (/^(forEach|push|unshift)$/.test(m)) return [NUM];
	if (m === "add" || m === "set") return on;
	if (/^(map|flatMap|flat)$/.test(m)) return [list(m, n, env)];
	if (m === "split") return [list("split", n, env)];
	if (m === "catch" || m === "finally" || m === "bind") return on;
	if (/^(find|findLast|pop|shift)$/.test(m)) return flat(on, elems);
	if (/^reduce(Right)?$/.test(m)) return all(V(a[1], env), flat(V(a[0], env), f => (f.n && FN.test(f.n.type) ? returns(f, n, env) : [bad(n)])));
	/* everything but digits and the like is taken out */
	if (m === "replace" && a[1]?.value === "" && a[0].flags === "g" && /^\[\^(\\[dw]|[a-z]-[a-z]|[A-Z]-[A-Z]|\d-\d|[+._-])+\]$/.test(a[0].pattern)) return [TXT];
	/* what was made safe and is turned back: esc(x).replace(/&#(\d+);/g, …) */
	if (/^replace(All)?$/.test(m) && /[&#;]|^\.|\\d|\\[WS]/.test(a[0]?.pattern ?? a[0]?.value ?? "&") && str(on).has(ESC)) return [bad(n)];
	if (/^replace(All)?$/.test(m)) return all(str(on), flat(V(a[1], env), f => (f.n && FN.test(f.n.type) ? str(returns(f, n, env)) : str([f]))));
	const lists = [...on].filter(v => v.how || v.n?.type === "ArrayExpression" || v.n?.type === "NewExpression"),
		rest = [...on].filter(v => !lists.includes(v));
	if (m === "get") return all(rest, flat(lists, v => flat(elems(v), x => step(x, 1))));
	if (m === "keys" || m === "values" || m === "entries") return all(rest.map(v => (v.bad ? v : NUM)), lists.length ? (lists[0].n.type === "NewExpression" && lists[0].n.callee.name === "Map" ? (m === "entries" ? lists : [list("map" + m, n, env)]) : m === "keys" ? [NUM] : m === "values" ? lists : [bad(n)]) : []);
	if (m === "match" || m === "matchAll" || m === "exec") return all(str(on), a[0] ? str(V(a[0], env)) : []);
	if (lists.length && SAMELIST.test(m)) return all([list("same", n, env)], rest);
	if (m === "at") return flat(on, elems);
	if (SAMETEXT.test(m)) return all(str(on), ...a.map(x => str(V(x.type === "SpreadElement" ? x.argument : x, env))));
	/* what cannot be followed: the call itself is the piece to look at */
	return on.has(BAD) || lists.length ? [bad(n)] : [...on].every(v => SAFE.has(v)) ? on : [NUM];
}
/* the object a function belongs to */
function self(n, env) {
	let f = up(n);
	while (f && (!FN.test(f.type) || f.type === "ArrowFunctionExpression")) f = up(f);
	if (!f) return [bad(n)];
	const p = f.type === "ObjectMethod" ? f : up(f);
	if (/^Class\w*Method$/.test(f.type)) return [obj(up(up(f)), env)];
	if (/^Object(Method|Property)$/.test(p.type)) return [obj(up(p), env)];
	return [bad(n)];
}
const outside = (page, name) => page.code.filter(s => !/type="module"/.test(s.attrs || "")).map(s => s.names).find(m => m?.has(name));

function look(n, env) {
	switch (n.type) {
		case "Param":
			return param(n.fn, n.i, null);
		case "StringLiteral":
			return [MARKUP.test(n.value) ? HTM : TXT];
		case "NumericLiteral":
		case "BooleanLiteral":
		case "NullLiteral":
		case "BigIntLiteral":
		case "UpdateExpression":
		case "UnaryExpression":
			return [NUM];
		case "RegExpLiteral":
			return [TXT];
		case "ParenthesizedExpression":
		case "AwaitExpression":
		case "ChainExpression":
			return V(n.expression || n.argument, env);
		case "ArrayExpression":
		case "ObjectExpression":
		case "ArrowFunctionExpression":
		case "FunctionExpression":
		case "FunctionDeclaration":
		case "ClassExpression":
		case "ClassDeclaration":
			return [obj(n, env)];
		case "ConditionalExpression":
			return all(V(n.consequent, env), V(n.alternate, env));
		case "LogicalExpression":
			return n.operator === "&&" ? V(n.right, env) : all(V(n.left, env), V(n.right, env));
		case "SequenceExpression":
			return V(n.expressions.at(-1), env);
		case "AssignmentExpression":
			return /^(\|\||&&|\?\?)?=$/.test(n.operator) ? V(n.right, env) : n.operator === "+=" ? all(str(V(n.left, env)), str(V(n.right, env))) : [NUM];
		case "TemplateLiteral":
			return all([n.quasis.some(q => MARKUP.test(q.value.cooked)) ? HTM : TXT], ...n.expressions.map(e => str(V(e, env))));
		case "BinaryExpression":
			return n.operator === "+" ? all(str(V(n.left, env)), str(V(n.right, env))) : [NUM];
		case "ThisExpression":
			return self(n, env);
		case "Identifier": {
			if (/^(undefined|NaN|Infinity)$/.test(n.name)) return [NUM];
			if (known(n)) return [TXT];
			const page = pageOf(n),
				h = holder(page, n.name, n);
			if (h) return named(h.names.get(n.name), n.name, h, env, n);
			const o = outside(page, n.name);
			return o ? flat(o.get(n.name), s => source(s, null, n)) : [bad(n)];
		}
		case "MemberExpression":
		case "OptionalMemberExpression": {
			const k = keyOf(n);
			if (/^(length|childElementCount|(offset|client|scroll)(Width|Height|Top|Left)|valueAsNumber|devicePixelRatio)$/.test(k)) return [NUM];
			/* what is read back from the page was looked at when it was put there */
			if (/^(inner|outer)HTML$/.test(k)) return [HTM];
			if (n.object.type === "Identifier" && NUMBERS.has(n.object.name) && !holder(pageOf(n), n.object.name, n.object)) return [NUM];
			if (known(n)) return [TXT];
			return flat(V(n.object, env), v => (v.bad ? [bad(n)] : step(v, k)));
		}
		case "CallExpression":
		case "OptionalCallExpression":
			return called(n, env);
		case "ImportExpression": {
			const f = n.source.value?.startsWith(".") && path.posix.join(path.posix.dirname(pageOf(n).file), n.source.value);
			/* a part of the app itself is read as one with the others */
			if (pageOf(n).file === PRINT) return PRINTED.map(f => space(pages.get(f)));
			return pages.has(f) ? [space(pages.get(f))] : f && f.startsWith("js/app/") ? [space(pages.get("index.html"))] : [bad(n)];
		}
		case "NewExpression":
			/* the address of an own file, seen from this page */
			if (n.callee.name === "URL" && n.arguments.length === 2) return str(V(n.arguments[0], env));
			if (n.callee.name === "RegExp") return str(V(n.arguments[0], env));
			if (/^(Map|Set|WeakMap|WeakSet)$/.test(n.callee.name)) return [obj(n, env)];
			if (n.callee.name === "Date" || text(n.callee).startsWith("Intl.")) return [NUM];
			if (n.callee.name === "Array") return [list("empty", n, env)];
			return flat(V(n.callee, env), v => (/^Class/.test(v.n?.type) ? [v] : [bad(n)]));
	}
	return [bad(n)];
}
/* ---------- what the program asked before ---------- */
/* a pattern for a whole text that lets no sign through that means something in a page */
const strict = n => {
	if (n?.type !== "RegExpLiteral" || !n.pattern.startsWith("^") || !n.pattern.endsWith("$") || /m/.test(n.flags)) return false;
	/* ^a|b$ is not about the whole text */
	let depth = 0,
		cls = false;
	const s = n.pattern.slice(1, -1);
	for (let i = 0; i < s.length; i++) {
		const c = s[i];
		if (c === "\\") {
			if (!/[wd.\-/+*?()[\]{}|:]/.test(s[++i])) return false;
		} else if (cls) {
			if (c === "]") cls = false;
			/* a range such as !-z would let some through */ else if (c === "^" || /[<>"'&]/.test(c)) return false;
			else if (c === "-" && !/^([a-z]-[a-z]|[A-Z]-[A-Z]|\d-\d)$/.test(s.slice(i - 1, i + 2)) && s[i - 1] !== "[" && s[i + 1] !== "]" && !/\\\w-/.test(s.slice(i - 2, i + 1))) return false;
		} else if (c === "[") cls = true;
		else if (c === "(") depth++;
		else if (c === ")") depth--;
		else if ((c === "|" && !depth) || /[.<>"'&]/.test(c)) return false;
	}
	return true;
};
/* the same words that also mean the same: rows.map(k => …) inside of if (KINDS.includes(k)) has a k of its own */
const twin = (a, b) => {
	if (text(a) !== text(b)) return false;
	const go = (x, y) => {
		if (x.type !== y.type) return false;
		if (x.type === "Identifier" && holder(pageOf(x), x.name, x) !== holder(pageOf(y), y.name, y)) return false;
		const l = kids(x),
			m = kids(y);
		return l.length === m.length && l.every((k, i) => (isMember(x) && !x.computed && k === x.property) || go(k, m[i]));
	};
	return go(a, b);
};
/* {test: x, yes: true}: when the test is (not) true, the expression e is a word of the program */
function sure(x, yes, e) {
	if (x.type === "ParenthesizedExpression") return sure(x.expression, yes, e);
	if (x.type === "UnaryExpression" && x.operator === "!") return sure(x.argument, !yes, e);
	if (x.type === "LogicalExpression" && x.operator === (yes ? "&&" : "||")) return sure(x.left, yes, e) || sure(x.right, yes, e);
	const same = n => {
		const c = n?.type === "LogicalExpression" && n.right.type === "StringLiteral" ? n.left : n;
		return !!c && twin(c, e);
	};
	if (x.type === "BinaryExpression") {
		if (x.operator !== (yes ? "===" : "!==")) return x.operator === "in" && yes && same(x.left) && own(x.right);
		return (same(x.left) && x.right.type === "StringLiteral") || (x.left.type === "UnaryExpression" && x.left.operator === "typeof" && same(x.left.argument) && /^(number|boolean)$/.test(x.right.value));
	}
	if (!yes) return false;
	if (isMember(x)) return x.computed && same(x.property) && own(x.object);
	if (!isCall(x) || x.arguments.length !== 1 || !same(x.arguments[0])) return false;
	if (isMember(x.callee)) {
		const m = keyOf(x.callee);
		if (m === "test") return strict(x.callee.object) || [...V(x.callee.object, null)].length === 1 && strict(only(x.callee.object));
		if (m === "includes" || m === "has") return own(x.callee.object);
		return text(x.callee) === "Number.isFinite" || text(x.callee) === "Number.isInteger";
	}
	/* hex(c) with hex = c => /^#…$/.test(c || "") */
	const fs_ = [...V(x.callee, null)];
	return !!fs_.length && fs_.every(f => f.n && FN.test(f.n.type) && f.n.params.length === 1 && f.n.params[0].type === "Identifier" && results(f.n).length === 1 && sure(results(f.n)[0], true, f.n.params[0]));
}
const only = n => {
	const s = n.type === "Identifier" && holder(pageOf(n), n.name, n)?.names.get(n.name);
	return s?.length === 1 && !sets.has(n.name) ? s[0].expr : null;
};
/* a list or a table of the program: its names are words that stand there */
const own = n => {
	if (!asked) return false;
	const vs = [...V(n, null)];
	return !!vs.length && vs.every(v => v.n && !v.pair && ![...(v.n.type === "ObjectExpression" ? keys(v) : str(elems(v)))].some(x => x.bad));
};
const answers = new Map();
/* nothing is taken for sure until everything has been looked at once */
let asked = false;
const known = n => asked && answers.get(n) === true;
/* is something else put into n between the question and this place? A new value there, or later in a loop that comes round again; while the program waits
   (await) another part may write into what is not held here alone */
const LOOP = /^(For|While|DoWhile)\w*Statement$/;
function changed(n, r, from) {
	const page = pageOf(n),
		free = r.type !== "Identifier" || isMember(n),
		again = [];
	for (let p = up(n); p && p.start > from; p = up(p)) if (LOOP.test(p.type)) again.push(p);
	const between = w => w.script === n.script && ((w.start > from && w.start < n.start && !holds(w, n)) || again.some(l => holds(l, w))),
		here = w => holder(page, r.name, w.to) === holder(page, r.name, r),
		root = r.type === "Identifier" ? (sets.get(r.name) || []).filter(w => w.n.script === n.script && here(w)) : [];
	if (root.some(w => w.to === r || between(w.n))) return true;
	/* x.a = … and x[k] = … for a proof about x.a or x.a.b */
	for (let m = n; isMember(m); m = m.object) {
		const k = keyOf(m);
		if ([...(k === null ? [] : writes.get(String(k)) || []), ...anyWrites].some(w => between(w.n) && (text(w.to.object) === text(m.object) || text(w.to) === text(m)))) return true;
	}
	return (free || root.length > 0) && (waits.get(page) || []).some(between);
}
const waits = new Map([...pages.values()].map(p => [p, p.nodes.filter(n => n.type === "AwaitExpression")]));
function check(n) {
	let r = n;
	while (r.object) r = r.object;
	for (let c = n, p = up(n); p; c = p, p = up(p)) {
		const ok = (test, yes, from) => sure(test, yes, n) && !changed(n, r, from);
		if ((p.type === "ConditionalExpression" || p.type === "IfStatement") && c !== p.test && ok(p.test, c === p.consequent, p.start)) return true;
		if (p.type === "LogicalExpression" && c === p.right && p.operator !== "??" && ok(p.left, p.operator === "&&", p.start)) return true;
		if (Array.isArray(p.body)) for (const s of p.body.slice(0, p.body.indexOf(c))) if (s.type === "IfStatement" && !s.alternate && leaves(s.consequent) && ok(s.test, false, s.start)) return true;
		if (FN.test(p.type) && !(r.type === "Identifier" && constant(r))) break;
	}
	return false;
}
const constant = r => !sets.has(r.name),
	leaves = s => !!s && (/^(Return|Throw|Continue|Break)Statement$/.test(s.type) || (s.type === "BlockStatement" && leaves(s.body.at(-1))));

/* ---------- the ways into the page ---------- */
const HTML = /^(innerHTML|outerHTML|srcdoc)$/,
	URLS = /^(href|src|action|formAction|srcset)$/;
const sinks = [],
	/* a name that is put together or chosen: el[html ? "innerHTML" : "title"], for (const k of ["href", "title"]) */
	names = n => strings(pageOf(n), n, false, 4000),
	can = (n, re) => names(n).some(x => x.text !== undefined && re.test(x.text)),
	unknown = n => names(n).some(x => x.text === undefined),
	/* what a name was made with */
	born = n => (n?.type === "Identifier" ? holder(pageOf(n), n.name, n)?.names.get(n.name)?.map(s => s.expr) || [] : [n]),
	/* a place of the page, not a table of the program: {…}, Object.assign({…}, …) and names for these */
	alien = n => !born(n).length || !born(n).every(x => /^(Object|Array|New)Expression$/.test(x?.type) || (isCall(x) && text(x.callee) === "Object.assign" && !alien(x.arguments[0]))),
	RAWWAY = /^(insertAdjacentHTML|createContextualFragment|setHTMLUnsafe|parseHTMLUnsafe)$/;
for (const page of pages.values())
	for (const n of page.nodes) {
		if ((n.type === "AssignmentExpression" || /^For(Of|In)Statement$/.test(n.type)) && n.left.type !== "VariableDeclaration") {
			const parts = [];
			/Pattern$/.test(n.left.type) ? ways(n.left, [], parts) : parts.push([n.left]);
			for (const [to, way] of parts) {
				if (!isMember(to)) continue;
				const k = keyOf(to);
				if (way || n.type !== "AssignmentExpression") {
					if (HTML.test(k) || URLS.test(k)) fault(n, `${k} is written in a list or a loop, where nobody can follow it: write x.${k} = …`, true);
				} else if (HTML.test(k)) sinks.push({n: n.right, how: k});
				else if (URLS.test(k)) sinks.push({n: n.right, how: k, url: 1, on: to.object});
				/* location = x, window.location = x */
				else if (k === "location") sinks.push({n: n.right, how: k, url: 1});
				else if (k === null && typeof to.property.value !== "number") {
					if (can(to.property, HTML)) sinks.push({n: n.right, how: "[…HTML]"});
					else if (can(to.property, URLS) && alien(to.object)) sinks.push({n: n.right, how: "[…address]", url: 1});
				}
			}
			if (n.left.type === "Identifier" && n.left.name === "location" && !holder(page, "location", n)) sinks.push({n: n.right, how: "location", url: 1});
		}
		if (n.type === "ObjectProperty" && HTML.test(propOf(n))) sinks.push({n: n.value, how: propOf(n)});
		/* el.insertAdjacentHTML handed on or called through .call */
		if (isMember(n) && RAWWAY.test(keyOf(n)) && !(isCall(up(n)) && up(n).callee === n)) fault(n, `${keyOf(n)} is handed on, where nobody can follow it: call it right here`, true);
		if (!isCall(n)) continue;
		const a = n.arguments,
			m = isMember(n.callee) ? keyOf(n.callee) : n.callee.name,
			on = isMember(n.callee) ? text(n.callee.object) : "";
		if (m === "writeFileSync" && page.file === PRINT) sinks.push({n: a[1], how: "a printed page"});
		if (m === "insertAdjacentHTML") sinks.push({n: a[1], how: m});
		if (/^(createContextualFragment|setHTMLUnsafe|parseHTMLUnsafe)$/.test(m)) sinks.push({n: a[0], how: m});
		if (/^write(ln)?$/.test(m) && /document$/.test(on)) a.forEach(x => sinks.push({n: x, how: "document." + m}));
		if (m === "parseFromString" && a[1]?.value !== "text/xml") sinks.push({n: a[0], how: m});
		if (/^(assign|replace)$/.test(m) && /(^|\.)location$/.test(on) && a[0]) sinks.push({n: a[0], how: "location." + m, url: 1});
		if (m === "open" && a[0] && (/^(window|self|globalThis)$/.test(on) || (!on && !holder(page, "open", n)))) sinks.push({n: a[0], how: "open()", url: 1});
		/* Object.assign(el, {href: x}), Reflect.set(el, "innerHTML", x) */
		if (m === "assign" && on === "Object" && alien(a[0])) for (const o of a.slice(1)) for (const p of o.type === "ObjectExpression" ? o.properties : []) if (p.type === "ObjectProperty" && URLS.test(propOf(p)) && !/^\w*THREE/.test(text(a[0]))) sinks.push({n: p.value, how: propOf(p), url: 1});
		if (m === "set" && on === "Reflect" && can(a[1], HTML)) sinks.push({n: a[2], how: "Reflect.set"});
		if (/^setAttribute(NS)?$/.test(m)) {
			const [k, v] = m === "setAttribute" ? a : a.slice(1);
			/* the corners of a 3D form have the same word */
			if (/Attribute\(|\.attributes\[/.test(text(v)) || (v.type === "Identifier" && born(v).length && born(v).every(x => x?.type === "NewExpression" && /Attribute$/.test(text(x.callee))))) continue;
			if (k.type !== "StringLiteral") {
				sinks.push({n: k, how: "the name of an attribute"});
				if (can(k, /^on/i)) fault(n, `setAttribute(${text(k)}) can put a handler into the page: use addEventListener`, true);
				if (can(k, HTML) || can(k, URLS) || unknown(k)) sinks.push({n: v, how: "an attribute with a chosen name", url: 1});
			} else if (/^on/i.test(k.value)) fault(n, `setAttribute("${k.value}") puts a handler into the page: use addEventListener`, true);
			else if (HTML.test(k.value) || URLS.test(k.value)) sinks.push({n: v, how: k.value, url: URLS.test(k.value)});
		}
	}

/* ---------- the rounds ---------- */
const guards = [];
for (const page of pages.values()) for (const n of page.nodes) if ((n.type === "Identifier" && holder(page, n.name, n)) || isMember(n)) guards.push(n);
function solve() {
	table = new Map();
	cells = new Map();
	inbox = new Map();
	active = new Set();
	for (const v of pool.values()) v.cells = null;
	for (const s of sinks) str(V(s.n, null));
	settle();
	fill();
}
/* what is still empty now can never be followed: nobody calls the function, or the program is not understood here */
function fill() {
	for (let more = true; more; settle()) {
		more = false;
		for (const m of [cells, ...[...pool.values()].map(v => v.cells).filter(Boolean)]) for (const e of m.values()) if (!e.out.size) ((more = true), put_(e, [BAD]));
	}
}
function settle() {
	while (waiting.length) {
		const e = waiting.pop();
		e.queued = false;
		work(e);
	}
}
solve();
asked = true;
for (const n of guards) if (check(n)) answers.set(n, true);
solve();

/* ---------- which piece is it ---------- */
const told = new Set(),
	short = n => text(n).slice(0, 90),
	hasBad = vs => [...vs].some(v => v.bad);

function blame(n, env, how) {
	if (!n) return;
	env = trim(env, n);
	const k = idOf(n) + "." + envId(env);
	if (told.has(k)) return;
	told.add(k);
	const vs = V(n, env),
		s = str(vs);
	if (!hasBad(s)) return;
	const go = x => blame(x, env, how);
	switch (n.type) {
		case "TemplateLiteral":
			return n.expressions.forEach(go);
		case "ConditionalExpression":
			return go(n.consequent), go(n.alternate);
		case "LogicalExpression":
			return n.operator !== "&&" && go(n.left), go(n.right);
		case "AssignmentExpression":
			return go(n.right);
		case "ParenthesizedExpression":
		case "AwaitExpression":
			return go(n.expression || n.argument);
		case "BinaryExpression":
			return go(n.left), go(n.right);
		case "ArrayExpression":
			return n.elements.forEach(e => go(e?.type === "SpreadElement" ? e.argument : e));
		case "CallExpression":
		case "OptionalCallExpression": {
			/* a function that gives markup is looked into, another one is the piece itself */
			const inTo = x => {
				const fs = [...V(x, env)].filter(v => v.n && FN.test(v.n.type) && !isEsc(v.n)),
					out = fs.flatMap(f => results(f.n).map(r => [r, frame(f.n, n, env, f.env)])).filter(([r, e]) => str(V(r, e)).has(HTM));
				out.forEach(([r, e]) => blame(r, e, how));
				return out.length;
			};
			if (inTo(n.callee)) return;
			if (isMember(n.callee)) {
				const m = keyOf(n.callee);
				if (/^(map|flatMap|reduce)$/.test(m) && inTo(n.arguments[0])) return;
				if (/^(join|filter|slice|concat|flat|reverse)$/.test(m)) return go(n.callee.object), n.arguments.forEach(go);
			}
			break;
		}
		case "Identifier": {
			if (!s.has(HTM)) break;
			const h = holder(pageOf(n), n.name, n);
			if (!h) break;
			for (const x of h.names.get(n.name)) {
				if (x.expr) blame(x.expr, env, how);
				if (x.fn) {
					let e = env;
					while (e && e.fn !== x.fn) e = e.up;
					for (const c of e ? [e.call] : callers(x.fn).calls) {
						const a = c.arguments[x.i];
						if (a?.type === "ObjectExpression" && x.way) a.properties.filter(p => propOf(p) === x.way[0]).forEach(p => blame(p.value, e?.from || null, how));
						else if (!x.way) blame(a, e?.from || null, how);
						else report(n, s, how, env);
					}
				}
				if (x.each) report(n, s, how, env);
			}
			for (const w of sets.get(n.name) || []) if (holder(pageOf(w.n), n.name, w.to) === h) blame(w.n.right, env, how);
			for (const v of vs) if (v.n?.type === "ArrayExpression" && !v.how) for (const c of adds(v)) c.arguments.forEach(a => blame(a, null, how));
			return;
		}
	}
	report(n, s, how, env);
}
const reports = new Map();
/* where the piece comes from: the first thing on the way that nobody can follow */
function origin(n, env) {
	const seen = new Set();
	let e = cell(n, trim(env, n)),
		way = [n];
	for (;;) {
		seen.add(e);
		const was = trail;
		trail = [];
		made_.length = 0;
		e.f();
		const here = made_[0],
			next = trail.find(x => !seen.has(x) && x.out.has(BAD));
		trail = was;
		if (next) {
			e = next;
			if (e.n) way.push(e.n);
			continue;
		}
		return [...way.slice(1), here].filter(x => x && x.loc && !/^(Identifier|ThisExpression)$/.test(x.type));
	}
}
function report(n, s, how, env) {
	const k = at(n) + " " + short(n);
	if (!reports.has(k)) reports.set(k, {n, how: new Set(), from: origin(n, env).map(x => at(x) + " " + short(x))});
	reports.get(k).how.add(how);
}
/* ---------- safe, but in the wrong place ---------- */
/* does an address begin with words of the program? What comes after them (a name of a file, a key) cannot turn it into something else */
function begins(n, env, seen = new Set()) {
	if (!n) return true;
	env = trim(env, n);
	const again = x => begins(x, env, seen),
		k = idOf(n) + "." + envId(env);
	if (seen.has(k)) return true;
	seen.add(k);
	/* asked before: /^https:/.test(x) ? … */
	for (let c = n, p = up(n); p; c = p, p = up(p)) if (p.type === "ConditionalExpression" && c === p.consequent && /^\/\^https:\S*\.test\((\w+)\)$/.exec(text(p.test))?.[1] === text(n)) return true;
	if (n.type === "TemplateLiteral") return n.quasis[0].value.cooked ? address.test(n.quasis[0].value.cooked) : n.expressions.length ? again(n.expressions[0]) : true;
	if (n.type === "StringLiteral") return address.test(n.value);
	if (n.type === "BinaryExpression") return again(n.left);
	if (n.type === "ConditionalExpression") return again(n.consequent) && again(n.alternate);
	if (n.type === "LogicalExpression") return again(n.right) && (n.operator === "&&" || again(n.left));
	if (n.type === "ParenthesizedExpression" || n.type === "AwaitExpression") return again(n.expression || n.argument);
	if (n.type === "NewExpression" && n.callee.name === "URL") return again(n.arguments[0]);
	if (isMember(n) && keyOf(n) === "href") return again(n.object);
	if (isMember(n) && /^location\.(origin|pathname)$/.test(text(n))) return true;
	if (isCall(n)) {
		const fs_ = [...V(n.callee, env)].filter(f => f.n && FN.test(f.n.type));
		if (fs_.length) return fs_.every(f => (isEsc(f.n) ? again(n.arguments[0]) : results(f.n).every(x => begins(x, frame(f.n, n, env, f.env), seen))));
	}
	if (n.type === "Identifier" && !known(n)) {
		const h = holder(pageOf(n), n.name, n),
			from = h && !(sets.has(n.name) && usesOf(h, n.name).some(r => target.has(r))) ? h.names.get(n.name) : null;
		if (from?.length === 1 && from[0].expr && !from[0].way) return again(from[0].expr);
		/* a parameter: what each caller hands over */
		if (from?.length === 1 && from[0].fn && !from[0].way) {
			const {fn, i} = from[0];
			for (let e = env; e; e = e.up) if (e.fn === fn) return begins(e.call.arguments[i], e.from, seen);
			const c = callers(fn);
			if (!c.lost && c.calls.every(x => !x.arguments.some(a => a.type === "SpreadElement" || [...V(a, null)].some(v => v.n === fn)))) return c.calls.every(x => begins(x.arguments[i], null, seen));
		}
	}
	const vs = str(V(n, env));
	return !hasBad(vs) && !vs.has(ESC);
}
/* everything but "javascript:" and other things that run */
const address = /^(?!\s*(javascript|vbscript|data:(?!image\/)))/i,
	HANDLER = /(^|[\s"'])on[a-z]{3,}\s*=\s*["'\u0001]|(href|src|action)\s*=\s*["']?\s*javascript:/i;
const needed = new Set();
function places() {
	const strange = (x, how) => {
		const row = `${fileOf(x)}: ${short(x)}`;
		if (EXCEPT[row]) needed.add(row);
		else fault(x, `the address ${short(x)} (${how}) can come from outside: begin it with words of the program, or look it up in a table`);
	};
	for (const s of sinks) if (s.url && !begins(s.n, null)) strange(s.n, s.how);
	for (const page of pages.values()) {
		for (const n of page.nodes) {
			const words = n.type === "StringLiteral" || n.type === "DirectiveLiteral" ? n.value : n.type === "TemplateLiteral" ? n.quasis.map(q => q.value.cooked).join("\u0001") : "";
			if (HANDLER.test(words) && /[<=]/.test(words)) fault(n, "a handler in the markup (on…=): the page refuses it; use addEventListener");
			if (isCall(n) && n.arguments.length && !/^(map|then)$/.test(isMember(n.callee) ? keyOf(n.callee) : "")) {
				const fs_ = [...V(n.callee, null)];
				if (fs_.length && fs_.some(f => f.n && isEsc(f.n))) {
					const vs = str(V(n.arguments[0], null));
					if (vs.has(ESC) || vs.has(HTM)) fault(n, `${short(n)} is made safe twice, or is markup already: the student would read &#38; or a tag. Make it safe once, where it is put into the markup`);
				}
			}
			if (n.type !== "TemplateLiteral" || !TAG.test(words)) continue;
			/* walk through the markup: inside of a tag? inside of quotation marks, and of which attribute? */
			let tag = false,
				mark = "",
				before = "";
			n.quasis.forEach((q, i) => {
				for (const c of q.value.cooked) {
					if (mark) c === mark && (mark = "");
					else if (tag && (c === '"' || c === "'")) mark = c;
					else if (tag && c === ">") tag = false;
					else if (!tag && c === "<") tag = true;
					before = (before + c).slice(-40);
				}
				const x = n.expressions[i];
				if (!x || !tag) return;
				const way = before.match(/\b(href|src|srcset|action|formaction|data)\s*=\s*["']$/i);
				before += "\u0001";
				if (way && !begins(x, null)) strange(x, way[1]);
				if (mark) return;
				const vs = str(V(x, null));
				if (vs.has(ESC) && !vs.has(HTM)) fault(x, `${short(x)} stands in a tag without quotation marks: a blank in it begins a new attribute. Write name="\${…}"`);
			});
		}
		/* the page itself, without its programs */
		if (page.file.endsWith(".html")) {
			const body = fs.readFileSync(path.join(ROOT, page.file), "utf8").replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->|<style[\s\S]*?<\/style>/g, x => x.replace(/[^\n]/g, ""));
			body.split("\n").forEach((l, i) => /<[^>]*\son[a-z]{3,}\s*=|javascript:/i.test(l) && wrong.set(`${page.file}:${i + 1}: a handler in the markup (on…=): the page refuses it; use addEventListener`, 1));
		}
	}
}
/* a question nobody has asked before may make new rows: then once more */
do {
	settle();
	fill();
	told.clear();
	reports.clear();
	for (const k of [...wrong.keys()]) if (!wrong.get(k).stays) wrong.delete(k);
	for (const s of sinks) if (!s.url) blame(s.n, null, s.how + " " + at(s.n));
	places();
} while (waiting.length);

/* ---------- the answer ---------- */
let faults = wrong.size;
for (const r of reports.values()) {
	const row = `${fileOf(r.n)}: ${short(r.n)}`;
	if (EXCEPT[row]) needed.add(row);
	else {
		faults++;
		console.log(
			`WRONG: ${at(r.n)}: ${short(r.n)} goes into the page (${[...r.how][0]}), and nothing proves that it is no markup. Write esc(…) around it, a number (+x), or look it up in a table of the program` +
				(process.env.WHY ? "\n      in " + [...r.how].join(", ") + "\n      <- " + r.from.slice(0, 9).join("\n      <- ") : "")
		);
	}
}
for (const row of Object.keys(EXCEPT)) if (!needed.has(row)) (faults++, wrong.set(`tools/htmlcheck.mjs: the exception "${row}" is no longer needed: take it out`, 1));
for (const w of wrong.keys()) console.log("WRONG:", w);
if (faults) console.log(`${faults} fault(s)`);
else console.log(`ok: ${sinks.length} ways into the page in ${pages.size} files, every piece of them is a text of the program, a number or made safe (${needed.size} exception(s) with a reason)`);
process.exit(faults ? 1 : 0);
