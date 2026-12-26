/* Is everything kept that the student changes? No browser, a few seconds. Exit 1 when
     - a field of P (settings and choices, js/app/prefs.js) is written directly instead of with setP({field: value}): a forgotten saveP() loses the change at the next start,
     - one of the six fields that say where the student is (PLACE) is written by anything but setPlace(),
     - something inside a field is changed (P.exams.push(…), P.lock.free = …) and there is a way out of that function on which nobody calls saveP(), setP() or setPlace(),
     - a row of the three tables below fits nothing any more.
   What is written and not kept on purpose stands in the tables, each with its reason.
     node statecheck.mjs            (ROOT=/other/checkout for another copy)
   A part of P under another name is followed: const e = P.exams.find(…), id ? subjOf(id) : P.subjects[0], {exams} = P, for (const e of P.exams.filter(…)), P.exams.forEach(e => …),
   a name that gets it later (let e; if (x) e = P.exams[0]), a parameter of a function that is called by its plain name (mark(e), not Plan.mark(e)), and what a function of the program gives back.
   A save counts behind a question when the change itself answers it: ch = true beside the change and if (ch) saveP(), or the length before and after. A timer of up to a second counts, too.
   Not seen: MC (coins and garden, saveMC) and S (the running session, saveS), this check knows only P; a part of P that lies in another list or object (box.e = P.exams[0]),
   that is taken apart into older names ([e] = P.exams), that an async function gives back or that comes out of map() or reduce(); setP(x) when x is not put together in this program;
   a save that an error jumps over (try { …; saveP(); } catch {}). */
import {readPage, kids, text, strings, results, at as placeOf} from "./source.mjs";

const OWNER = "js/app/prefs.js",
	PLACE = ["map", "seat", "city", "mine", "homeSit", "solo"];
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
/* which part of P is this? P.exams → {field: "exams", deep: false}, P.lock.n and a name that holds a part of P → {…, deep: true}; null: nothing of P.
   copy: a new list with the pieces of P in it (P.exams.filter(…)): the list may be changed, what lies in it may not; 2: a list of such lists (Object.entries)
   by: the calls that handed it to this function */
const COPY = new Set(["filter", "slice", "toSorted", "toReversed", "concat"]),
	inner = o => (o.copy ? {...o, copy: o.copy - 1} : {...o, deep: true}),
	/* one of several: P itself comes before a new list. by stays only when each of them was handed over */
	pick = all => {
		const some = all.filter(Boolean),
			least = Math.min(...some.map(p => p.copy || 0)),
			best = some.filter(p => (p.copy || 0) === least);
		if (!best.length) return null;
		const {by, ...p} = best[0];
		return best.every(p => p.by) ? {...p, by: best.flatMap(p => p.by)} : p;
	},
	/* the values one of which comes out: x ? a : b, a || b, (P.qn ||= {})[id], (a, b) */
	sides = n => {
		if (n.type === "ConditionalExpression") return [n.consequent, n.alternate];
		if (n.type === "LogicalExpression") return n.operator === "&&" ? [n.right] : [n.left, n.right];
		if (n.type === "AssignmentExpression") return n.operator !== "=" || MEMBER.test(n.left.type) ? [n.left, n.right] : [n.right];
		return n.type === "SequenceExpression" ? [n.expressions.at(-1)] : null;
	},
	asking = new Set();
function part(n, hops = 0) {
	n = core(n);
	if (!n || hops > 6) return null;
	if (isP(n)) return {field: "", deep: false};
	if (MEMBER.test(n.type)) {
		const o = part(n.object, hops);
		return o && (o.field ? inner(o) : {...o, field: keyOf(n)});
	}
	const two = sides(n);
	if (two) return pick(two.map(x => part(x, hops)));
	/* [...P.exams] */
	if (n.type === "ArrayExpression") {
		const p = n.elements.filter(e => e?.type === "SpreadElement").map(e => part(e.argument, hops + 1)).find(p => p?.field);
		return p ? {...p, deep: true, copy: Math.max(1, p.copy || 0)} : null;
	}
	if (n.type === "Identifier") {
		const src = made(n)?.src;
		/* e = e.next || e asks for itself */
		if (!src || asking.has(src)) return null;
		asking.add(src);
		const all = reach(n, src).flatMap(s => {
			const p = s.expr ? part(s.expr, hops + 1) : s.each ? element(part(s.each, hops + 1)) : s.fn && !s.rest ? handed(s.fn, s.i, hops + 1) : null;
			/* const {exams} = P, ([id, e]) => … */
			return (s.way || []).reduce((p, k) => p && (p.field ? inner(p) : {...p, field: String(k)}), p);
		});
		asking.delete(src);
		const p = pick(all);
		return p && {...p, deep: p.field !== ""};
	}
	return CALL.test(n.type) ? given(n, hops) : null;
}
const element = p => (p?.field ? inner(p) : null);
/* what a call gives back, when it is a piece of P itself or a new list of such pieces: P.exams.find(…), subjOf(id), P.exams.filter(…) */
function given(e, hops) {
	const c = e.callee,
		f = called(e);
	if (f) {
		if (f.async || f.generator) return null;
		/* a function that gives back its parameter: only what this call hands over */
		const p = pick(
			results(f)
				.map(r => part(r, hops + 1))
				.map(p => (p?.field && (!p.by || p.by.includes(e)) ? {...p, by: undefined} : null))
		);
		return p && {...p, field: text(c) + "()", deep: true};
	}
	if (!MEMBER.test(c.type)) return null;
	const k = keyOf(c);
	if (c.object.name === "Object" && /^(values|entries)$/.test(k)) {
		const p = part(e.arguments[0], hops);
		return p?.field ? {...p, deep: true, copy: k === "values" ? 1 : 2} : null;
	}
	const p = ["find", "findLast", "at", "pop", "shift", "sort", "reverse"].includes(k) || COPY.has(k) ? part(c.object, hops) : null;
	if (!p?.field) return null;
	return COPY.has(k) ? {...p, deep: true, copy: Math.max(1, p.copy || 0)} : /^(sort|reverse)$/.test(k) ? p : inner(p);
}
/* ---- the values a name can have at this place: the one it was made with and the ones it got later ---- */
const within = (n, o) => {
		for (let x = n; x; x = up(x)) if (x === o) return true;
		return false;
	},
	around = (n, type) => {
		for (let x = up(n); x; x = up(x)) if (type.test(x.type)) return x;
		return null;
	},
	LOOP = /^(For|While|DoWhile)/,
	listIn = p => (Array.isArray(p.body) ? p.body : p.type === "SwitchCase" ? p.consequent : null),
	/* name → {to, at, expr or each, sure: this line gives the value to everything below it in its block} */
	later = new Map();
for (const w of page.nodes) {
	const each = w.type === "ForOfStatement",
		to = each || (w.type === "AssignmentExpression" && /^(=|\|\|=|\?\?=|&&=)$/.test(w.operator)) ? w.left : null;
	if (to?.type !== "Identifier") continue;
	const line = up(w);
	later.set(to.name, [...(later.get(to.name) || []), each ? {to, at: w.right, each: w.right} : {to, at: w, expr: w.right, sure: w.operator === "=" && line.type === "ExpressionStatement" && listIn(up(line)) && up(line)}]);
}
function reach(n, src) {
	const all = (later.get(n.name) || []).filter(w => made(w.to)?.src === src && w.to !== n);
	if (!all.length) return src;
	const f = around(n, FN),
		sure = all.findLast(w => w.sure && w.at.end <= n.start && around(w.at, FN) === f && within(n, w.sure)),
		/* the way back to the top of a loop around both */
		again = w => {
			for (let x = up(n); x && x !== f; x = up(x)) if (LOOP.test(x.type) && within(w.at, x) && !(sure && within(sure.at, x))) return true;
			return false;
		},
		/* down from w to n: not from one side of a question to the other, and not past a return */
		down = w => {
			for (let x = w.at, p = up(x); p; x = p, p = up(p)) {
				if (within(n, p)) return !/^(If|Conditional)/.test(p.type) || x === p.test || within(n, p.test);
				if (/^(Return|Throw)Statement$/.test(listIn(p)?.at(-1)?.type)) return false;
			}
			return true;
		};
	return [...(sure ? [] : src), ...all.filter(w => (w === sure ? true : around(w.at, FN) !== f ? !(sure && w.at.start < sure.at.start) : w.at.end <= n.start ? !(sure && w.at.start < sure.at.start) && (down(w) || again(w)) : again(w)))];
}
/* parameter i of a function: the piece of a list that forEach and the like hand over, or what the callers of a function of the program give */
const calls = new Map(),
	/* P.exams.forEach(mark) */
	lent = new Map();
for (const c of page.nodes)
	if (CALL.test(c.type)) {
		if (c.callee.type === "Identifier") calls.set(c.callee.name, [...(calls.get(c.callee.name) || []), c]);
		const a = c.arguments[0];
		if (a?.type === "Identifier" && MEMBER.test(c.callee.type) && NOW.has(keyOf(c.callee)) && keyOf(c.callee) !== "reduce") lent.set(a.name, [...(lent.get(a.name) || []), c]);
	}
function handed(f, i, hops) {
	const c = up(f),
		mine = x => made(x)?.src.length === 1 && made(x).src[0].expr === f;
	if (CALL.test(c?.type) && c.arguments[0] === f) return i === 0 && MEMBER.test(c.callee.type) && NOW.has(keyOf(c.callee)) && keyOf(c.callee) !== "reduce" ? element(part(c.callee.object, hops)) : null;
	const name = f.type === "FunctionDeclaration" ? f.id.name : c?.type === "VariableDeclarator" && c.id.type === "Identifier" ? c.id.name : null;
	const all = [
		...(calls.get(name) || []).filter(c => mine(c.callee) && c.arguments[i] && c.arguments[i].type !== "SpreadElement").map(c => [c, part(c.arguments[i], hops)]),
		...(i ? [] : lent.get(name) || []).filter(c => mine(c.arguments[0])).map(c => [c, element(part(c.callee.object, hops))])
	].filter(([, p]) => p?.field);
	/* everybody who hands over a piece has to keep it */
	return pick(all.map(([c, p]) => ({...p, by: [c]})));
}

/* ---- does the program come past a save on every way from here to the end of the function? ---- */
const keepsNot = c => c.arguments[1]?.type === "ObjectExpression" && c.arguments[1].properties.some(p => p.key?.name === "keep" && p.value.value === false),
	seen = new Map();
/* what is certain after the change that is looked at: names that hold something true (let ch = false; …; ch = true), and the list that has another length now */
let yes = new Set(),
	grown = "";
/* a function that keeps P on every way through */
function sure(f) {
	if (!seen.has(f)) {
		const was = [yes, grown];
		[yes, grown] = [new Set(), ""];
		seen.set(f, false);
		const r = f.body.type === "BlockStatement" ? flow(f.body.body) : {saved: saves(f.body), lost: false};
		seen.set(f, r.saved && !r.lost);
		[yes, grown] = was;
	}
	return seen.get(f);
}
/* the names that a line makes true: ch = true, n++. Only a name of this function that nobody ever sets back */
const makesTrue = w => (w.type === "UpdateExpression" ? w.operator === "++" : w.operator === "+=" ? w.right.value > 0 : /^(\|\|)?=$/.test(w.operator) && /^(Boolean|Numeric)Literal$/.test(w.right.type) && !!w.right.value);
function trues(s) {
	const e = core(s.type === "ExpressionStatement" ? s.expression : s);
	if (e.type === "SequenceExpression") return e.expressions.flatMap(trues);
	const to = /^(Assignment|Update)Expression$/.test(e.type) && core(e.left || e.argument),
		home = to && to.type === "Identifier" && made(to);
	if (!home || home.top || home.src.length !== 1) return [];
	const first = home.src[0],
		writes = page.assigned.get(to.name).filter(w => made(w.left || w.argument)?.src === home.src),
		counts = writes.some(w => !/=$/.test(w.operator) || w.operator === "+=");
	return writes.every(makesTrue) && !first.way && (first.none ? !counts : /^(Boolean|Numeric)Literal$/.test(first.expr?.type) && !(first.expr.value < 0)) ? [home.src] : [];
}
/* the answer to a question, when it is certain */
function truth(n) {
	n = core(n);
	if (n.type === "Identifier") return yes.has(made(n)?.src) || undefined;
	if (n.type === "UnaryExpression" && n.operator === "!") return {true: false, false: true}[truth(n.argument)];
	if (n.type === "LogicalExpression" && n.operator !== "??") {
		const [a, b] = [truth(n.left), truth(n.right)],
			end = n.operator === "||";
		return a === end || b === end ? end : a === b ? a : undefined;
	}
	if (n.type !== "BinaryExpression") return undefined;
	const differ = {"!==": true, "!=": true, "===": false, "==": false}[n.operator];
	/* n > 0, n !== 0 */
	if (n.right.type === "NumericLiteral" && n.right.value === 0) return truth(n.left) ? (n.operator === ">" || differ) : undefined;
	/* l.length === was, where was = l.length from before */
	const before = x => {
		const src = x.type === "Identifier" && made(x)?.src;
		return src?.length === 1 && src[0].expr && text(src[0].expr) === grown && !(page.assigned.get(x.name) || []).some(w => made(w.left || w.argument)?.src === src);
	};
	return grown && ((text(n.left) === grown && before(n.right)) || (text(n.right) === grown && before(n.left))) ? differ : undefined;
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
		const name = n.callee.type === "Identifier" ? n.callee.name : "",
			[f, ms] = n.arguments;
		if (name === "saveP" || name === "setP" || (name === "setPlace" && !keepsNot(n))) return true;
		/* at once or a moment later: zt = setTimeout(saveP, 300) */
		if (name === "setTimeout" && (!ms || ms.value <= 1000) && f && (f.name === "saveP" || (FN.test(f.type) && sure(f)))) return true;
		if (n.type === "CallExpression" && !kids(n).some(saves)) {
			const f = called(n);
			return !!f && sure(f);
		}
	}
	if (n.type === "LogicalExpression") return saves(n.left) || (n.operator !== "??" && truth(n.left) === (n.operator === "&&") && saves(n.right));
	if (n.type === "ConditionalExpression") {
		const t = truth(n.test);
		return saves(n.test) || ((t === false || saves(n.consequent)) && (t === true || saves(n.alternate)));
	}
	if (/^Optional/.test(n.type)) return saves(n.callee || n.object);
	return kids(n).some(saves);
}
/* {saved: it is kept when the last line is reached, lost: there is a return before anything is kept, ended: the last line is never reached,
   jump: there is a continue or break before anything is kept: what stands behind the loop decides} */
function flow(list) {
	const out = {saved: false, lost: false, ended: false, jump: false};
	for (const s of list) {
		const r = step(s);
		out.lost ||= r.lost;
		out.jump ||= r.jump;
		if (r.saved || r.ended) return {...out, saved: r.saved && !out.jump, ended: r.ended && !out.jump};
	}
	return out;
}
function step(s) {
	const open = {saved: false, lost: false, ended: false, jump: false};
	if (!s || /^(Function|Class)Declaration$/.test(s.type)) return open;
	if (s.type === "BlockStatement") return flow(s.body);
	if (s.type === "ReturnStatement" || s.type === "ThrowStatement") return saves(s.argument) ? {...open, saved: true} : {...open, lost: true, ended: true};
	if (s.type === "IfStatement") {
		if (saves(s.test)) return {...open, saved: true};
		const t = truth(s.test);
		if (t !== undefined) return step(t ? s.consequent : s.alternate);
		const a = step(s.consequent),
			b = step(s.alternate);
		return {saved: (a.saved || a.ended) && (b.saved || b.ended) && (a.saved || b.saved), lost: a.lost || b.lost, ended: a.ended && b.ended, jump: a.jump || b.jump};
	}
	if (LOOP.test(s.type)) return {...open, lost: flow([s.body]).lost};
	if (s.type === "TryStatement") return atLast(s) ? {...open, saved: true} : flow([s.block, ...(s.finalizer ? [s.finalizer] : [])]);
	if (s.type === "SwitchStatement") return {...open, lost: s.cases.some(c => flow(c.consequent).lost)};
	if (s.type === "BreakStatement" || s.type === "ContinueStatement") return {...open, jump: true};
	return saves(s) ? {...open, saved: true} : open;
}
/* finally { saveP(); } is passed on every way */
function atLast(t) {
	const r = step(t.finalizer);
	return r.saved && !r.lost;
}
/* is the change n kept on every way from there? */
function kept(n) {
	const k = CALL.test(n.type) && MEMBER.test(n.callee.type) ? keyOf(n.callee) : "";
	yes = new Set();
	grown = /^(push|unshift|pop|shift)$/.test(k) || (k === "splice" && n.arguments.length === 2) ? text(n.callee.object) + ".length" : "";
	/* left: a return was met, now only a finally helps, or the end of a function that forEach and the like run at once */
	for (let x = n, p = up(n), left = false; p; x = p, p = up(p)) {
		if (FN.test(p.type)) {
			const c = up(p);
			if (!(CALL.test(c?.type) && c.arguments[0] === p && MEMBER.test(c.callee.type) && NOW.has(keyOf(c.callee)))) return false;
			left = false;
			continue;
		}
		if (p.type === "TryStatement" && x !== p.finalizer && atLast(p)) return true;
		/* if (!saveP()) P.exams.pop(): the device takes nothing, the change is taken back */
		if (p.type === "IfStatement" && x === (p.test.operator === "!" ? p.consequent : p.alternate) && /^(saveP|setP)$/.test((p.test.operator === "!" ? p.test.argument : p.test).callee?.name)) return true;
		if (left) continue;
		/* (P.exams.push(x), saveP()) */
		if (p.type === "SequenceExpression") {
			for (const e of p.expressions) for (const f of trues(e)) yes.add(f);
			if (p.expressions.slice(p.expressions.indexOf(x) + 1).some(saves)) return true;
		}
		const list = listIn(p);
		if (!list) continue;
		const at = list.indexOf(x);
		for (const [i, s] of list.entries()) {
			const r = i > at && step(s);
			if (r && (r.lost || r.ended || r.jump)) break;
			for (const f of trues(s)) yes.add(f);
		}
		const r = flow(list.slice(at + 1));
		if (r.saved && !r.lost) return true;
		left = r.lost || r.ended;
	}
	return false;
}

/* ---- every write ---- */
const plain = new Map(),
	open = new Map(),
	placed = new Map(),
	/* changes inside a field that were followed to the end of their function */
	inside = [],
	put = (m, k, n) => m.set(k, [...(m.get(k) || []), n]);
/* the places that receive a value: a.b = …, [a.b, c] = …, ({x: a.b} = …) */
const targets = l => (l.type === "ArrayPattern" ? l.elements.filter(Boolean).flatMap(targets) : l.type === "ObjectPattern" ? l.properties.flatMap(p => targets(p.value || p.argument)) : l.type === "AssignmentPattern" ? targets(l.left) : l.type === "RestElement" ? targets(l.argument) : [l]);
/* the names in what setP() is given: {goal: 1}, {["go" + "al"]: 1}, x ? {…} : {…}, {...more}, a name for it, and what the callers hand over */
function fieldsOf(n, hops = 0) {
	n = core(n);
	if (!n || hops > 6) return [];
	const go = x => fieldsOf(x, hops + 1);
	if (n.type === "ObjectExpression") return n.properties.flatMap(p => (p.type === "SpreadElement" ? go(p.argument) : p.computed ? strings(page, p.key, false, 4000).flatMap(x => x.text ?? []) : [String(p.key.name ?? p.key.value)]));
	if (n.type === "ConditionalExpression") return [...go(n.consequent), ...go(n.alternate)];
	if (n.type === "LogicalExpression") return [...go(n.left), ...go(n.right)];
	if (n.type !== "Identifier") return [];
	/* const patch = {…}; patch.seat = 3; setP(patch) */
	const home = made(n),
		more = home ? page.nodes.filter(w => w.type === "AssignmentExpression" && MEMBER.test(w.left.type) && w.left.object.type === "Identifier" && w.left.object.name === n.name && made(w.left.object)?.src === home.src).map(w => keyOf(w.left)) : [];
	return [
		...more,
		...(home?.src || []).flatMap(s => {
			if (s.way) return [];
			if (s.expr) return go(s.expr);
			const c = s.fn && up(s.fn),
				name = s.fn?.type === "FunctionDeclaration" ? s.fn.id.name : c?.type === "VariableDeclarator" ? c.id.name : null;
			return (calls.get(name) || []).filter(c => made(c.callee)?.src[0]?.expr === s.fn && c.arguments[s.i]).flatMap(c => go(c.arguments[s.i]));
		})
	];
}
const inSetPlace = n => {
	for (let x = n; x; x = up(x)) if (x.type === "FunctionDeclaration" && x.id.name === "setPlace") return true;
	return false;
};
function changed(n, {field, by}) {
	const file = fileOf(n);
	if (file === OWNER) return;
	inside.push(n);
	/* in a function that was handed the piece: kept there, or by everybody who handed it over */
	if (!kept(n) && !(by?.length && by.every(kept))) put(open, file + " " + field, n);
}
function write(n, l) {
	if (!MEMBER.test(core(l).type)) return;
	const p = part(l);
	/* a place in a new list */
	if (!p || part(core(l).object)?.copy) return;
	const file = fileOf(n);
	if (p.deep) changed(n, p);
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
			else if (p && !p.copy) changed(n, p);
		} else if (MEMBER.test(c.type) && CHANGES.has(keyOf(c))) {
			const p = part(c.object);
			if (p?.field && !p.copy) changed(n, p);
		} else if (c.type === "Identifier" && c.name === "setP" && to) {
			for (const f of fieldsOf(to)) if (PLACE.includes(f)) wrong(n, `${f} says where the student is: setPlace() writes it, not setP()`);
		} else if (c.type === "Identifier" && c.name === "setPlace" && keepsNot(n)) put(placed, fileOf(n), n);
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
	numbers = [count(plain), count(placed), count(open)];
table("PLAIN", PLAIN, plain, "write it with setP({…}), which also keeps it. Not kept on purpose: a row in PLAIN with the reason");
table("LATER", LATER.map(([f, n, why]) => [f, "", n, why]), placed, "a place that is not kept needs a row in LATER with the reason");
table("TRUST", TRUST, open, "changed inside a field of P, and there is a way out of this function without saveP(), or only behind a question that this check cannot answer. If it is kept somewhere else: a row in TRUST with the reason");
for (const f of faults) console.log("WRONG " + f);
console.log(`${faults.length ? faults.length + " wrong" : "what is changed is kept"}: ${numbers[0]} plain writes, ${numbers[1]} places not kept, ${inside.length} changes inside a field, ${numbers[2]} of them trusted`);
process.exit(faults.length ? 1 : 0);
