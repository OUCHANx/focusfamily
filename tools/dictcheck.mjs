/* Is the dictionary of the app complete? No browser, a few seconds. Exit 1 when
     - a key is written twice (the second one silently changes a text somewhere else),
     - a key is used but has no Japanese text (the student would see the name of the key),
     - a family of keys that is put together at run time has a gap (FAMILIES below),
     - a Japanese text has English in it, or English is written directly into the page or into a program: texts, pieces of HTML,
       signs of the 3D world, placeholders, names for the screen reader (onscreen.mjs finds them; allowed words: japanese.mjs).
     - an emoji stands anywhere in the page or in js/ (icons are drawn by ourselves).
   Keys nobody uses are only listed.
     node dictcheck.mjs            (ROOT=/other/checkout for another copy)
   How a key is found: every t(…), msg(…), Toast.show(…) and data-i is followed to the texts it can be (source.mjs). */
import fs from "fs";
import path from "path";
import {ROOT, readPage, strings, listOf, pushed, ruledOut, core, text, line, at as placeOf} from "./source.mjs";
import {shown} from "./onscreen.mjs";
import {schemaFiles, sqlOf} from "./sql-env.mjs";
import {RULE, english, writtenEnglish} from "./japanese.mjs";
import * as QUEST from "../js/quests.js";

/* Keys that are put together at run time: "ch_" + the answer of the server. One line per family, with everything the unknown part can be:
     list(name)         the elements of that list in index.html
     codes(f, …)        the answers these functions of supabase/*.sql give (every version of them: the app also works with an older database)
     and simple texts.  NOT names answers that can never arrive there. */
const list = name => {
		try {
			return listOf(page, name);
		} catch (e) {
			return (wrong(e.message + " (FAMILIES in tools/dictcheck.mjs)"), []);
		}
	},
	SQLDIR = path.join(ROOT, "supabase") + "/",
	SQL = schemaFiles("", SQLDIR).map(f => sqlOf(f, SQLDIR)),
	/* the functions are closed to visitors without an account, so the server refuses before they could answer this; "moved" closes the account on this device (Presence.moveOn) */
	NOT = new Set(["ok", "not_signed_in", "sender_blocked", "moved"]),
	codes = (...names) =>
		names.flatMap(n => {
			const bodies = SQL.flatMap(s => [...s.matchAll(new RegExp(`create or replace function (?:public\\.)?${n}\\s*\\([\\s\\S]*?\\$(\\w*)\\$([\\s\\S]*?)\\$\\1\\$`, "gi"))].map(m => m[2])),
				out = bodies.flatMap(b => [...b.matchAll(/\breturn\s+'(\w+)'|'error'\s*,\s*'(\w+)'/g)].map(m => m[1] || m[2]));
			if (!out.length) wrong(`the family table asks for the answers of ${n}(), which supabase/*.sql does not have any more: adjust FAMILIES in tools/dictcheck.mjs`);
			return out;
		}).filter(c => !NOT.has(c));
const FAMILIES = {
	/* the small tasks of js/day.js */
	"dyT_*": () => ["one", "goal", "subject", "todo", "review"],
	/* the one tap after a session: FEEL of js/log.js */
	"feel_*": () => ["good", "ok", "hard"],
	"ch_*": () => [...codes("send_room_message", "_chat_send"), "error"],
	"fr_*": () => [...codes("request_friend", "_ask").filter(c => c !== "closed" /* friend_by says not_found instead */), "error"],
	"fr_h_*": () => [...codes("set_handle", "change_handle"), "invalid"],
	"cr_*": () => [...codes("cheer"), "error"],
	"pm_*": () => [...codes("propose_plan"), "error"],
	"pl_*": () => [...codes("create_plan"), "invalid"],
	"gr_*": () => [...codes("join_group", "create_group"), "error"],
	"grp_err_*": () => [...codes("create_group_plan"), "invalid"],
	"grp_*": () => list("G_PURP"),
	"goal_*": () => list("GOALS"),
	"st_*": () => list("ST"),
	"mix_*": () => list("MIX"),
	/* one line of why for every place, and for My Home */
	"why_*": () => [...list("ROOMS"), "my"],
	"it_*": () => list("CATALOG"),
	"own_*": () => list("EXAM_KINDS"),
	/* the templates of the plan: KINDS of js/plan.js */
	"wpK_*": () => ["uni", "high", "teiki", "shikaku"],
	/* coins and premium wait behind PAY */
	"st*": () => ["shop", "closet", "coins", "premium"],
	/* what the tasks of the quest book count (js/quests.js) */
	"qk_*": () => [...new Set(QUEST.CH.flatMap(c => c.qs.map(q => (q.map ? "place" : q.k))))]
};
/* t(something) where the program alone does not show what it can be: written as in index.html, with the keys, or with the reason why there is nothing to check */
const OPEN = {
	"el.dataset.i": "the data-i of the page: checked where it is written",
	"x.dataset.i": "the words of the sign beside the place (netChip), checked where they are written",
	'$("netChip").dataset.i': "checked where it is written",
	'$("demoNote").dataset.i': "checked where it is written",
	"k": "Toast.show: messages that waited in the queue, checked where msg(…) is called",
	"b.k": "blocks of an exam day; the student's own ones carry a name instead",
	"b.sub": "the same blocks",
	"sp.name": () => pushed(page, "spots", "name"),
	"sp.sub": () => pushed(page, "spots", "sub"),
	"q.note": () => QUEST.CH.flatMap(c => c.qs.map(q => q.note)).filter(Boolean),
	"say": () => ["m_bkDone", "m_bkUndone", "m_mvDone", "m_wpAll"],
	/* why a move to another phone cannot go on (Move) */
	"stuck": () => ["mvBusy", "mvNet", "mvBig", "mvLimit", "mvFull", "mvDoneP", "mvLen", "mvNo", "mvTry", "mvSelf", "mvBad", "mvOldWeb", "bkNew", "bkNoRoom", "mvLate"]
};
/* never shown: the choice of a language is hidden while the app is Japanese only */
const HIDDEN = new Set(["English"]);

const bad = [],
	wrong = s => bad.includes(s) || bad.push(s),
	page = await readPage("index.html"),
	at = n => placeOf(page, n);

/* ---------- the dictionary ---------- */
const dict = {ja: new Map(), en: new Map()};
const take = (lang, obj) => {
	for (const p of obj.properties) {
		const k = p.key && !p.computed ? (p.key.name ?? p.key.value) : null;
		if (k === null) {
			wrong(`${at(p)}: a key of the dictionary that is not written out: "${text(p).slice(0, 40)}"`);
			continue;
		}
		put(lang, String(k), p.value, p);
	}
};
const put = (lang, k, value, n) => {
	const was = dict[lang].get(k);
	if (was) wrong(`${at(n)}: the key "${k}" (${lang}) is written twice, first in line ${line(was.n)}: only the last text counts`);
	else dict[lang].set(k, {n, value});
};
const langOf = n => (n && /^I18N\.(ja|en)$/.test(text(n)) ? text(n).slice(5) : null);
for (const n of page.nodes) {
	if (n.type === "VariableDeclarator" && n.id.name === "I18N") for (const p of n.init.properties) take(p.key.name, p.value);
	/* js/app/words-en.js, which nobody loads */
	if (n.type === "VariableDeclarator" && n.id.name === "EN") take("en", n.init);
	if (n.type === "CallExpression" && text(n.callee) === "Object.assign" && langOf(n.arguments[0])) for (const o of n.arguments.slice(1)) o.type === "ObjectExpression" ? take(langOf(n.arguments[0]), o) : wrong(`${at(o)}: something is put into the dictionary that is not written out there`);
	if (n.type === "AssignmentExpression" && langOf(n.left.object) && !n.left.computed) put(langOf(n.left.object), n.left.property.name, n.right, n);
}
if (dict.ja.size < 100) wrong("the dictionary (const I18N) was not found in index.html: adjust tools/dictcheck.mjs");

/* ---------- which keys are used ---------- */
const used = new Set(),
	filled = new Map();
const use = (k, where) => {
	used.add(k);
	/* a Japanese text goes through t() unchanged */
	if (k === "" || dict.ja.has(k) || /[^\x20-\x7e]/.test(k)) return;
	wrong(`${where}: the key "${k}" has no Japanese text`);
};
const family = p => {
	if (!filled.has(p)) {
		filled.set(p, new Set(FAMILIES[p]().map(x => p.replace("*", x))));
		if (!filled.get(p).size) wrong(`the family "${p}" is empty: adjust FAMILIES in tools/dictcheck.mjs`);
	}
	return filled.get(p);
};
function follow(expr, first) {
	/* x === "none" ? "vibe_none" : "mix_" + x — each half on its own, so that what the question ruled out is known */
	if (expr.type === "ParenthesizedExpression" && !first) return follow(expr.expression);
	if (expr.type === "ConditionalExpression" && !first) return (follow(expr.consequent), follow(expr.alternate));
	const found = strings(page, expr, first),
		src = text(expr),
		any = found.filter(x => x.any).map(x => x.any),
		mine = any.filter(p => FAMILIES[p]),
		never = new Set(expr.type === "BinaryExpression" ? ruledOut(page, expr).filter(([x]) => x === text(core(expr.right))).map(([, v]) => (expr.left.value ?? "") + v) : []);
	for (const p of any) {
		if (FAMILIES[p]) for (const k of family(p)) never.has(k) || use(k, `${at(expr)} (family ${p})`);
		else if (p.replace(/\*/g, "") === "") {
			const o = OPEN[src];
			if (!o) wrong(`${at(expr)}: cannot see which keys "${src.slice(0, 60)}" can be: add a line to OPEN in tools/dictcheck.mjs`);
			else if (typeof o === "function") for (const k of o()) use(k, at(expr));
		} else if (!mine.some(m => p.startsWith(m.split("*")[0]))) wrong(`${at(expr)}: keys "${p}" are put together at run time: add the family to FAMILIES in tools/dictcheck.mjs`);
	}
	/* "ch_" + (r || "error"): what is written out is certain, whatever the table says */
	const last = expr.type === "BinaryExpression" && expr.left.type === "StringLiteral" && (expr.right.expression || expr.right);
	if (last && last.type === "LogicalExpression" && last.right.type === "StringLiteral") use(expr.left.value + last.right.value, at(expr));
	/* beside a family its table decides, not the guesses about its unknown part */
	for (const x of found) if (x.text !== undefined && !never.has(x.text) && (dict.ja.has(x.text) || !mine.some(m => x.text.startsWith(m.split("*")[0])))) use(x.text, at(expr));
}
for (const c of page.calls) {
	const f = text(c.callee),
		a = c.arguments[0];
	if (a && (f === "t" || f === "msg" || f === "Toast.show")) a.type === "SpreadElement" ? follow(a.argument, true) : follow(a);
}
/* data-i="key" in the page, in pieces of HTML inside the program, and element.dataset.i = key */
page.body.split("\n").forEach((l, i) => {
	for (const m of l.matchAll(/\bdata-i="([^"]*)"/g)) use(m[1], `index.html:${i + 1}`);
});
for (const n of page.nodes) {
	if (n.type === "StringLiteral") for (const m of n.value.matchAll(/\bdata-i=["']?([\w-]+)/g)) use(m[1], at(n));
	if (n.type === "TemplateLiteral")
		n.quasis.forEach((q, i) => {
			for (const m of q.value.cooked.matchAll(/\bdata-i=["']?([\w-]+)["' >]/g)) use(m[1], at(n));
			if (/\bdata-i=["']?$/.test(q.value.cooked)) follow(n.expressions[i]);
		});
	if (n.type === "AssignmentExpression" && /\.dataset\.i$/.test(text(n.left))) follow(n.right);
	if (n.type === "CallExpression" && /\.setAttribute$/.test(text(n.callee)) && n.arguments[0]?.value === "data-i") follow(n.arguments[1]);
}

/* ---------- English in a Japanese text ---------- */
const plain = s => s.replace(/<[^>]*>/g, "").replace(/&\w+;/g, "").replace(/\{\w+\}/g, "");
const literal = n => (n.type === "StringLiteral" ? n.value : n.type === "TemplateLiteral" ? n.quasis.map(q => q.value.cooked).join("{x}") : null);
/* an example of a code, the name of a file */
const EXAMPLE = /例：[A-Z0-9]{6}$|_\{d\}\.json$/;
for (const [k, {value, n}] of dict.ja) {
	const s = literal(value);
	if (s !== null && english(plain(s).replace(/_?\.json$/, m => (EXAMPLE.test(s) ? "" : m)), RULE) && !EXAMPLE.test(s)) wrong(`${at(n)}: English in the Japanese text "${k}": ${s.slice(0, 80)}`);
}
/* Japanese texts beside the dictionary (names of chairs, the story); a search pattern "(?…" is not a text */
const enPart = [...page.nodes].find(n => (n.type === "VariableDeclarator" && n.id.name === "EN") || (n.type === "ObjectProperty" && n.key.name === "en" && page.up.get(page.up.get(n))?.id?.name === "I18N"));
const done = new Set([...dict.ja.values()].map(x => x.value));
for (const n of page.nodes) {
	const s = literal(n);
	if (s === null || done.has(n) || !new RegExp(RULE.japanese).test(s) || s.includes("(?") || EXAMPLE.test(s) || (enPart && n.start > enPart.start && n.end < enPart.end)) continue;
	if (english(plain(s), RULE)) wrong(`${at(n)}: English in a Japanese text: ${plain(s).slice(0, 80)}`);
}
/* the operator page tells the owner which database file goes where: these are the names that stand there */
const OPERATOR = /\bschema[\w*]*\.sql\b|\bSupabase\b|\bSQL Editor\b|3D/g;
for (const f of ["index.html", "admin.html", ...fs.readdirSync(path.join(ROOT, "js"), {recursive: true}).filter(f => f.endsWith(".js") && !f.startsWith("app")).map(f => "js/" + f)]) {
	const p = f === "index.html" ? page : await readPage(f),
		clean = s => (f === "admin.html" ? s.replace(OPERATOR, "") : s),
		found = new Map();
	/* written into a program */
	for (const {n, text: s, what} of shown(p)) {
		if (!english(clean(s), RULE)) continue;
		const k = `${placeOf(p, n)}: English on the screen (${what}): `;
		if (!found.has(k)) found.set(k, new Set());
		found.get(k).add(s.replace(/\s+/g, " ").trim().slice(0, 80));
	}
	for (const [k, l] of found) wrong(k + [...l].slice(0, 3).join(" / ") + (l.size > 3 ? ` … (${l.size})` : ""));
	if (f.endsWith(".js")) continue;
	/* written into the page itself */
	for (const s of writtenEnglish(p.body)) wrong(`${f}: ${s}`);
	for (const m of p.body.matchAll(/>([^<>]+)(?=<)/g)) {
		const s = clean(m[1].replace(/&\w+;/g, "")).trim();
		if (english(s, RULE) && !HIDDEN.has(s) && !/^<title/.test(s)) wrong(`${f}:${p.body.slice(0, m.index).split("\n").length}: English on the page: ${s.slice(0, 80)}`);
	}
}

/* ---------- no emoji: every device draws them in its own way. Pictures come from js/icons.js; ✕ and ✦ are letters of our own font ---------- */
for (const f of ["index.html", "admin.html", ...fs.readdirSync(path.join(ROOT, "js"), {recursive: true}).filter(f => f.endsWith(".js")).map(f => path.join("js", f))]) {
	const s = fs.readFileSync(path.join(ROOT, f), "utf8");
	for (const m of s.matchAll(/[\u{1F000}-\u{1FAFF}\u2600-\u26FF\u2700-\u2714\u2716-\u2725\u2727-\u27BF]/gu)) wrong(`${f}:${s.slice(0, m.index).split("\n").length}: emoji ${m[0]}`);
}

/* ---------- the answer ---------- */
const words = new Set(page.nodes.filter(n => n.type === "StringLiteral").map(n => n.value)),
	idle = [...dict.ja.keys()].filter(k => !used.has(k)),
	unused = idle.filter(k => !words.has(k)),
	maybe = idle.filter(k => words.has(k));
for (const b of bad) console.log("WRONG:", b);
if (unused.length) console.log(`note: ${unused.length} keys nobody uses: ${unused.join(", ")}`);
if (maybe.length) console.log(`note: ${maybe.length} keys that only appear as a word in the program: ${maybe.join(", ")}`);
for (const p in FAMILIES) if (!filled.has(p)) console.log(`note: the family "${p}" is not used any more (FAMILIES in tools/dictcheck.mjs)`);
console.log(`note: ${[...dict.ja.keys()].filter(k => !dict.en.has(k)).length} keys have no English text (the app always runs in Japanese)`);
console.log(bad.length ? `${bad.length} wrong` : `dictionary ok: ${dict.ja.size} keys, ${used.size} used, ${filled.size} families`);
process.exit(bad.length ? 1 : 0);
