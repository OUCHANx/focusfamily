/* Is everything kept that the student changes? No browser, a few seconds. Exit 1 when
     - a field of P (settings and choices, js/app/prefs.js) is written directly instead of with setP({field: value}): a forgotten saveP() loses the change at the next start,
     - one of the six fields that say where the student is (PLACE) is written by anything but setPlace(),
     - something inside a field is changed (P.exams.push(…), P.lock.free = …) and there is a way out of that function on which nobody calls saveP(), setP() or setPlace(),
     - a row of the three tables below fits nothing any more.
   What is written and not kept on purpose stands in the tables, each with its reason.
     node statecheck.mjs            (ROOT=/other/checkout for another copy)
   Not seen: a part of P that a program holds under another name, except what is taken right there (const e = P.exams.find(…), for (const e of P.exams)) or comes from one of the functions in HANDS. */
import {readPage, kids, text, at as placeOf} from "./source.mjs";

const OWNER = "js/app/prefs.js",
	PLACE = ["map", "seat", "city", "mine", "homeSit", "solo"],
	/* functions that hand out a part of P */
	HANDS = ["subjOf", "todoList", "picked"];
/* [file, fields, how many writes, why they are plain and nothing keeps them there] */
const PLAIN = [
	["js/app/records.js", "q", 1, "at the start: worked out from the old switch again and again, until something is saved"],
	["js/app/records.js", "fin1", 1, "at the start: worked out from the records again and again, until something is saved"],
	["js/app/coach.js", "hints", 1, "at the start: worked out from the older field hintN; kept with the first hint that is shown"],
	["js/app/todo.js", "todo", 1, "todoList() only reads the list of today; whoever ticks, writes or starts keeps it"],
	["js/app/quests.js", "qc qb qAt qn", 5, "empty boxes, made when somebody looks; what is put into them is kept there"],
	["js/app/today.js", "goalMin goalPlan goalWas", 3, "the slider still moves; letting go keeps the goal in the same function"]
];
/* [file, how many calls of setPlace(…, {keep: false}), why] */
const LATER = [
	["js/app/prefs.js", 1, "at the start: nobody sits at the desk at home without being at home; the same repair at every start"],
	["js/app/seats.js", 2, "at the start: a room or a chair that this version does not have; the same repair at every start"],
	["js/app/seating.js", 1, "freeSeat(): sit() follows at once and keeps it"],
	["js/app/presence.js", 1, "stepBack(): the other screen can be a tab of this browser, which shares what is saved and sits on that chair"],
	["js/app/visit.js", 1, "a visit belongs to this page alone: until it ends the device keeps the place from before (saveP)"],
	["js/app/scene3d.js", 4, "only for the checks of the cameras: tries every chair and goes back to the own one"]
];
/* [file, field, how many changes, why it is right although this check sees a way without a save] */
const TRUST = [
	["js/app/todo.js", "todo", 4, "todoList() carries the list over to a new day; it does so again at the next start, until somebody ticks, writes or starts"],
	["js/app/quests.js", "qc qb", 2, "settle(): whatever is marked as paid is also put into the list out, and with something in it everything is kept"]
];

const page = await readPage("index.html"),
	faults = [],
	wrong = (n, s) => faults.push(`${n ? placeOf(page, n) : "tools/statecheck.mjs"}  ${s}`),
	fileOf = n => placeOf(page, n).replace(/:\d+$/, ""),
	FN = /^(ArrowFunctionExpression|FunctionExpression|FunctionDeclaration|ObjectMethod|ClassMethod|ClassPrivateMethod)$/,
	MEMBER = /^(Optional)?MemberExpression$/,
	CALL = /^(Optional)?CallExpression$/,
	/* these change the list they are called on */
	CHANGES = new Set(["push", "pop", "shift", "unshift", "splice", "sort", "reverse", "fill", "copyWithin"]),
	/* their function runs at once, as a part of the function around it */
	NOW = new Set(["forEach", "map", "filter", "some", "every", "find", "findIndex", "flatMap", "reduce"]);

const up = n => page.up.get(n),
	core = n => (n?.type === "ParenthesizedExpression" ? core(n.expression) : n),
	/* what a name means here: the scope that made it, and how */
	made = n => {
		for (let s = page.scope.get(n); s; s = s.up) if (s.names.has(n.name)) return {top: !s.up, src: s.names.get(n.name)};
		return null;
	},
	keyOf = m => (m.computed ? (m.property.type === "StringLiteral" ? m.property.value : "*") : m.property.name),
	isP = n => n?.type === "Identifier" && n.name === "P" && !!made(n)?.top;
/* which part of P is this? P.exams → {field: "exams", deep: false}, P.lock.n and a name that holds a part of P → {…, deep: true}; null: nothing of P */
function part(n, hops = 0) {
	n = core(n);
	if (!n || hops > 4) return null;
	if (isP(n)) return {field: "", deep: false};
	if (MEMBER.test(n.type)) {
		const o = part(n.object, hops);
		return o && (o.field ? {field: o.field, deep: true} : {field: keyOf(n), deep: false});
	}
	/* (P.qn ||= {})[id], (P.hints || {}).town */
	if (n.type === "AssignmentExpression" || n.type === "LogicalExpression") return part(n.left, hops);
	if (n.type === "Identifier") {
		const src = made(n)?.src;
		if (src?.length !== 1 || src[0].way || (!src[0].expr && !src[0].each)) return null;
		const e = core(src[0].expr || src[0].each),
			p = held(e, hops + 1);
		return p && {field: p.field, deep: true};
	}
	return CALL.test(n.type) ? held(n, hops) : null;
}
/* a value that is a piece of P itself and no copy: P.lock, P.exams.find(…), subjOf(id) */
function held(e, hops) {
	e = core(e);
	if (CALL.test(e.type)) {
		if (e.callee.type === "Identifier") return HANDS.includes(e.callee.name) ? {field: e.callee.name + "()"} : null;
		return MEMBER.test(e.callee.type) && ["find", "at"].includes(keyOf(e.callee)) ? part(e.callee.object, hops) : null;
	}
	const p = MEMBER.test(e.type) || /^(Logical|Assignment)Expression$/.test(e.type) || e.type === "Identifier" ? part(e, hops) : null;
	return p?.field ? p : null;
}

/* ---- does the program come past a save on every way from here to the end of the function? ---- */
const keepsNot = c => c.arguments[1]?.type === "ObjectExpression" && c.arguments[1].properties.some(p => p.key?.name === "keep" && p.value.value === false),
	seen = new Map();
/* a function that keeps P on every way through */
function sure(f) {
	if (!seen.has(f)) {
		seen.set(f, false);
		const r = f.body.type === "BlockStatement" ? flow(f.body.body) : {saved: saves(f.body), lost: false};
		seen.set(f, r.saved && !r.lost);
	}
	return seen.get(f);
}
/* the function that is called: f(…), this.f(…), Plan.f(…) */
function called(c) {
	const f = c.callee,
		fn = e => (e && FN.test(e.type) ? e : null),
		method = o => {
			const p = o?.type === "ObjectExpression" && o.properties.find(p => p.key?.name === f.property.name);
			return p ? fn(p.type === "ObjectMethod" ? p : p.value) : null;
		};
	if (f.type === "Identifier") {
		const s = made(f)?.src;
		return s?.length === 1 && !s[0].way ? fn(s[0].expr) : null;
	}
	if (!MEMBER.test(f.type) || f.computed) return null;
	if (f.object.type === "ThisExpression") {
		for (let x = up(c); x; x = up(x)) if (x.type === "ObjectExpression" && method(x)) return method(x);
		return null;
	}
	const s = f.object.type === "Identifier" && made(f.object)?.src;
	return s?.length === 1 && !s[0].way ? method(s[0].expr) : null;
}
/* is something kept whenever this expression is worked out? */
function saves(n) {
	if (!n || FN.test(n.type)) return false;
	if (CALL.test(n.type)) {
		const name = n.callee.type === "Identifier" ? n.callee.name : "";
		if (name === "saveP" || name === "setP" || (name === "setPlace" && !keepsNot(n))) return true;
		if (n.type === "CallExpression" && !kids(n).some(saves)) {
			const f = called(n);
			return !!f && sure(f);
		}
	}
	if (n.type === "LogicalExpression") return saves(n.left);
	if (n.type === "ConditionalExpression") return saves(n.test) || (saves(n.consequent) && saves(n.alternate));
	if (/^Optional/.test(n.type)) return saves(n.callee || n.object);
	return kids(n).some(saves);
}
/* {saved: it is kept when the last line is reached, lost: there is a return before anything is kept, ended: the last line is never reached} */
function flow(list) {
	const out = {saved: false, lost: false, ended: false};
	for (const s of list) {
		const r = step(s);
		out.lost ||= r.lost;
		if (r.saved || r.ended) return {...out, saved: r.saved, ended: r.ended};
	}
	return out;
}
function step(s) {
	const open = {saved: false, lost: false, ended: false};
	if (!s || /^(Function|Class)Declaration$/.test(s.type)) return open;
	if (s.type === "BlockStatement") return flow(s.body);
	if (s.type === "ReturnStatement" || s.type === "ThrowStatement") return saves(s.argument) ? {...open, saved: true} : {...open, lost: true, ended: true};
	if (s.type === "IfStatement") {
		if (saves(s.test)) return {...open, saved: true};
		const a = step(s.consequent),
			b = step(s.alternate);
		return {saved: (a.saved || a.ended) && (b.saved || b.ended) && (a.saved || b.saved), lost: a.lost || b.lost, ended: a.ended && b.ended};
	}
	if (/^(For|While|DoWhile)/.test(s.type)) return {...open, lost: flow([s.body]).lost};
	if (s.type === "TryStatement") return flow([s.block, ...(s.finalizer ? [s.finalizer] : [])]);
	if (s.type === "SwitchStatement") return {...open, lost: s.cases.some(c => flow(c.consequent).lost)};
	if (s.type === "BreakStatement" || s.type === "ContinueStatement") return open;
	return saves(s) ? {...open, saved: true} : open;
}
function kept(n) {
	for (let x = n, p = up(n); p; x = p, p = up(p)) {
		if (FN.test(p.type)) {
			const c = up(p),
				inner = CALL.test(c?.type) && c.arguments[0] === p && MEMBER.test(c.callee.type) && NOW.has(keyOf(c.callee));
			if (!inner) return false;
			continue;
		}
		const list = Array.isArray(p.body) ? p.body : p.type === "SwitchCase" ? p.consequent : null;
		if (!list) continue;
		const r = flow(list.slice(list.indexOf(x) + 1));
		if (r.lost) return false;
		if (r.saved) return true;
		if (r.ended) return false;
	}
	return false;
}

/* ---- every write ---- */
const plain = new Map(),
	open = new Map(),
	later = new Map(),
	/* changes inside a field that were followed to the end of their function */
	inside = [],
	put = (m, k, n) => m.set(k, [...(m.get(k) || []), n]);
/* the places that receive a value: a.b = …, [a.b, c] = …, ({x: a.b} = …) */
const targets = l => (l.type === "ArrayPattern" ? l.elements.filter(Boolean).flatMap(targets) : l.type === "ObjectPattern" ? l.properties.flatMap(p => targets(p.value || p.argument)) : l.type === "AssignmentPattern" ? targets(l.left) : l.type === "RestElement" ? targets(l.argument) : [l]);
const inSetPlace = n => {
	for (let x = n; x; x = up(x)) if (x.type === "FunctionDeclaration" && x.id.name === "setPlace") return true;
	return false;
};
function changed(n, field) {
	const file = fileOf(n);
	if (file === OWNER) return;
	inside.push(n);
	if (!kept(n)) put(open, file + " " + field, n);
}
function write(n, l) {
	if (!MEMBER.test(core(l).type)) return;
	const p = part(l);
	if (!p) return;
	const file = fileOf(n);
	if (p.deep) changed(n, p.field);
	else if (PLACE.includes(p.field)) {
		if (!inSetPlace(n)) wrong(n, `P.${p.field} says where the student is: only setPlace() writes it (${text(n).slice(0, 60)})`);
	} else if (file !== OWNER) put(plain, file + " " + p.field, n);
}
for (const n of page.nodes) {
	if (n.type === "AssignmentExpression") for (const l of targets(n.left)) write(n, l);
	else if (n.type === "UpdateExpression" || (n.type === "UnaryExpression" && n.operator === "delete")) write(n, n.argument);
	else if (/^For(Of|In)Statement$/.test(n.type) && n.left.type !== "VariableDeclaration") for (const l of targets(n.left)) write(n, l);
	else if (CALL.test(n.type)) {
		const c = n.callee,
			to = n.arguments[0];
		if (MEMBER.test(c.type) && /^(Object|Reflect)$/.test(c.object.name) && /^(assign|definePropert(y|ies)|set|deleteProperty)$/.test(keyOf(c)) && to) {
			const p = part(to);
			if (p && !p.field) fileOf(n) === OWNER || wrong(n, `${text(n).slice(0, 60)}: a field of P is changed with setP({…})`);
			else if (p) changed(n, p.field);
		} else if (MEMBER.test(c.type) && CHANGES.has(keyOf(c))) {
			const p = part(c.object);
			if (p?.field) changed(n, p.field);
		} else if (c.type === "Identifier" && c.name === "setP" && to?.type === "ObjectExpression") {
			for (const p of to.properties) if (!p.computed && PLACE.includes(p.key?.name ?? p.key?.value)) wrong(n, `${p.key.name ?? p.key.value} says where the student is: setPlace() writes it, not setP()`);
		} else if (c.type === "Identifier" && c.name === "setPlace" && keepsNot(n)) put(later, fileOf(n), n);
	}
}

/* ---- the tables ---- */
function table(name, rows, found, say) {
	for (const [file, fields, count] of rows) {
		const keys = fields ? fields.split(" ").map(f => file + " " + f) : [file],
			all = keys.flatMap(k => found.get(k) || []);
		for (const k of keys) if (!found.has(k)) wrong(null, `${name}: the row "${k}" fits nothing any more, take it out`);
		if (all.length && all.length !== count) wrong(all.at(-1), `${name} knows ${count} of these in ${file}${fields ? ` (${fields})` : ""}, there are ${all.length}: look at the new one, then at the row`);
		for (const k of keys) found.delete(k);
	}
	for (const l of found.values()) for (const n of l) wrong(n, `${text(n).slice(0, 80)}: ${say}`);
}
const count = m => [...m.values()].flat().length,
	numbers = [count(plain), count(later), count(open)];
table("PLAIN", PLAIN, plain, "write it with setP({…}), which also keeps it. Not kept on purpose: a row in PLAIN with the reason");
table("LATER", LATER.map(([f, n, why]) => [f, "", n, why]), later, "a place that is not kept needs a row in LATER with the reason");
table("TRUST", TRUST, open, "changed inside a field of P, and there is a way out of this function without saveP(). If it is kept somewhere else: a row in TRUST with the reason");
for (const f of faults) console.log("WRONG " + f);
console.log(`${faults.length ? faults.length + " wrong" : "what is changed is kept"}: ${numbers[0]} plain writes, ${numbers[1]} places not kept, ${inside.length} changes inside a field, ${numbers[2]} of them trusted`);
process.exit(faults.length ? 1 : 0);
