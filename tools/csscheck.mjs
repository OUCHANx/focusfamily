/* Do all colours, shadows and widths of the app come from one place? No browser, a few seconds. Exit 1 when
     - js/app/app.css has, outside its token blocks (:root…{}), a raw colour, a shadow written by hand, a number as z-index (-1, 0, 1, 2 inside a component may stay),
       a size of letters in px, or an !important without its reason in a comment above it ("!important: …"),
     - a condition of the window (there, in a style text or in a matchMedia of the program) is not in the list BORDERS at the top of js/app/app.css, or that list names one nobody uses,
     - a raw colour stands in an inline style or in a style text of a template in js/ or in the markup of index.html. What comes from data is fine: style="--c:${…}",
     - the colours of the first picture (<style> in the head of index.html) are not the ones of js/app/app.css, for the four colour sets by day and in the evening.
     node csscheck.mjs            (ROOT=/other/checkout for another copy)
   A new colour or shadow: a token in :root of js/app/app.css with its evening value, and its line in docs/design/design-system.md. */
import fs from "fs";
import path from "path";
import {ROOT, kids, parse, scriptsOf} from "./source.mjs";
import {sheet} from "./parts.mjs";

/* what may stay as it is: selector, property, why. A line that nothing needs any more is WRONG, too */
const MAY = [
	["html", "font-size", "the size chosen in the browser, up to a quarter larger: everything else is counted from it"],
	[".stamp text", "font", "letters inside a drawing: the px are points of its own viewBox and grow with it"],
	[".fv-bar i::before", "box-shadow", "the light at the head of the ring follows --sun, which changes in the break: a token of :root would not see that"],
	[".sw::after", "box-shadow", "the older switch (two of them are left); .u-sw takes its place"],
	/* four that stay only because nobody has decided yet: made for the dark cards of the first look, on white ones not or wrongly seen */
	[".tr", "background", "the empty part of the bars in the list of zones"],
	["dialog.sheet::before,:is(.stage,.over) .places::before,.drawer::before", "background", "the handle of a sheet without a head"],
	[".stage .round .dot", "border", "the rim of the red dot on the round buttons"]
];

const bad = [],
	used = new Set(),
	wrong = (file, line, what) => bad.push(`WRONG ${file}:${line}  ${what}`),
	may = (sel, prop) => {
		const m = MAY.find(x => x[0] === sel && x[1] === prop);
		if (m) used.add(m);
		return !!m;
	};

/* --- a style sheet as a list: head, the heads around it, declarations, places. Comments become spaces, so that every place stays the same --- */
function read(src) {
	const clean = src.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " ")),
		out = [],
		up = [];
	let from = 0,
		deep = 0,
		quote = "";
	const one = end => {
		const t = clean.slice(from, end),
			k = t.indexOf(":"),
			at = from + t.length - t.trimStart().length;
		if (up.length && k > 0) up[up.length - 1].has.push({name: t.slice(0, k).trim(), value: t.slice(k + 1).trim().replace(/\s+/g, " "), at});
	};
	for (let i = 0; i < clean.length; i++) {
		const c = clean[i];
		if (quote) {
			if (c === "\\") i++;
			else if (c === quote) quote = "";
		} else if (c === '"' || c === "'") quote = c;
		else if (c === "(") deep++;
		else if (c === ")") deep--;
		else if (deep) continue;
		else if (c === "{") {
			const t = clean.slice(from, i),
				r = {head: t.trim().replace(/\s+/g, " ").replace(/,\s/g, ","), at: from + t.length - t.trimStart().length, open: i, has: [], up: [...up]};
			out.push(r);
			up.push(r);
			from = i + 1;
		} else if (c === ";" || c === "}") {
			one(i);
			from = i + 1;
			if (c === "}") up.pop();
		}
	}
	return out;
}
const ends = new Map(),
	lineOf = (src, i) => {
		if (!ends.has(src)) ends.set(src, [...src.matchAll(/\n/g)].map(m => m.index));
		const l = ends.get(src);
		let a = 0,
			b = l.length;
		while (a < b) {
			const m = (a + b) >> 1;
			if (l[m] < i) a = m + 1;
			else b = m;
		}
		return a + 1;
	},
	NAMED = "white|black|red|green|blue|gray|grey|orange|yellow|purple|pink|navy|teal|gold|silver|brown|tan|beige|ivory|snow|tomato|coral|salmon|crimson",
	RAW = new RegExp(`#[0-9a-f]{3,8}\\b|\\b(?:rgb|hsl)a?\\(|\\b(?:oklch|oklab|lch|lab|hwb|color)\\(|(?<![\\w-])(?:${NAMED})(?![\\w-])`, "i"),
	/* addresses and names of own properties are not colours; in a mask #000 only says "seen" */
	colour = (name, value) => {
		const v = value.replace(/url\([^)]*\)|"[^"]*"|'[^']*'|--[\w-]+/g, " ");
		return !/^(-webkit-)?mask/.test(name) && !/^(animation|transition|font|grid|will-change|content|view-transition|container|counter)/.test(name) && RAW.exec(v)?.[0];
	},
	/* parts of a value, cut at the commas outside of brackets */
	cut = v => {
		const o = [""];
		let d = 0;
		for (const c of v) {
			if (c === "(") d++;
			if (c === ")") d--;
			if (c === "," && !d) o.push("");
			else o[o.length - 1] += c;
		}
		return o.map(x => x.trim());
	},
	isToken = r => /^:root(\[|$)/.test(r.head) && r.has.every(d => d.name.startsWith("--") || d.name === "color-scheme");

/* --- the list of the borders: "600 | 600.02   phone | larger" under the lines Width and Height; "600 + 600" is meant to hold on both sides at 600 --- */
const {file: SHEET} = sheet(ROOT),
	css = fs.readFileSync(path.join(ROOT, SHEET), "utf8"),
	rules = read(css),
	list = css.match(/\/\* BORDERS[\s\S]*?\*\//)?.[0] || "",
	BORDER = {width: new Map(), height: new Map()};
{
	let side = "";
	for (const l of list.split("\n")) {
		const h = l.match(/^\s*(Width|Height)\s*$/),
			m = l.match(/^\s+([\d.]+(?:(?:, | \| | \+ )[\d.]+)*)\s{2,}\S/);
		if (h) side = h[1].toLowerCase();
		else if (m && side) {
			const two = m[1].split(" | ");
			if (/ \+ /.test(m[1])) BORDER[side].set(m[1].split(" + ")[0], {both: 1});
			else if (two.length === 2) BORDER[side].set(two[0], {max: 1}).set(two[1], {min: 1});
			else for (const n of m[1].split(", ")) BORDER[side].set(n, {});
		}
	}
	if (!BORDER.width.size || !BORDER.height.size) wrong(SHEET, 1, "the list BORDERS at the top is gone or cannot be read");
}
/* a condition: only (min|max)-(width|height):…px from the list; two ways to write one border are two borders */
function borders(cond, file, line) {
	for (const [, how, side, n, unit] of cond.matchAll(/\((min|max)-(?:device-)?(width|height)\s*:\s*([\d.]+)([a-z]+)\)/g)) {
		if (unit === "em") continue; /* the last block: letters made larger in the browser */
		const b = unit === "px" && BORDER[side].get(n);
		if (!b) wrong(file, line, `(${how}-${side}:${n}${unit}) is not in the list BORDERS at the top of ${SHEET}; there are ${[...BORDER[side].keys()].join(", ")}`);
		else if ((b.min || b.max) && !b[how]) wrong(file, line, `(${how}-${side}:${n}px) is the other side of this border: the list has it for ${b.min ? "min" : "max"}-`);
		else if (b.seen && b.seen !== how && !b.both) wrong(file, line, `${side} ${n} is used for min- and for max-: both would hold at once; write the pair into the list, like 499.98 | 500`);
		else b.seen = how;
	}
	if (/\((?:width|height)\s*[<>]|[<>]=?\s*(?:width|height)\)/.test(cond)) wrong(file, line, "a condition with < or >: write min- or max- with a number of the list");
}

/* --- the sheet --- */
for (const r of rules) {
	const line = lineOf(css, r.at);
	if (/^@(media|container)/.test(r.head)) borders(r.head, SHEET, line);
	if (/^@font-face/.test(r.head) || isToken(r)) continue;
	for (const {name, value, at} of r.has) {
		const l = lineOf(css, at),
			say = what => may(r.head, name) || wrong(SHEET, l, `${r.head.slice(0, 80)} { ${name}:${value.slice(0, 90)} }  ${what}`),
			v = value.replace(/\s*!important$/, ""),
			c = colour(name, v);
		if (/-?shadow$/.test(name)) {
			if (!/^(none|inherit|unset)$/.test(v) && !cut(v).every(x => /^var\(--(sh|ring)[\w-]*\)$/.test(x))) say("a shadow written by hand: take a token --sh-… or --ring-…, several with commas");
		} else if (c) say(`the raw colour ${c}: take a token of :root, or add one with its evening value`);
		if (name === "z-index" && !/^(auto|inherit|-1|0|1|2|var\(--z-[\w-]+\))$/.test(v)) say("a number as layer: take a token --z-…");
		if (name === "font-size" || name === "font") {
			/* min(var(--fs-3),18px) only holds a token back */
			let t = v,
				was;
			do {
				was = t;
				t = t.replace(/\b(?:min|max|clamp|calc)\(([^()]*(?:\(--[\w-]+\)[^()]*)*)\)/g, (m, x) => (/var\(--fs-/.test(x) ? "var(--fs-)" : /\d(vw|vh|em|%)/.test(x) && was !== v ? "var(--fs-)" : x));
			} while (t !== was);
			if (/[\d.]px/.test(t)) say("a size of letters in px: take a token --fs-…, it follows the setting of the browser");
		}
		if (/!important$/.test(value)) {
			/* the reason: a comment above this line, above the rule or above the condition around it, with nothing but declarations between */
			const above = i => {
					const t = css.slice(0, i).trimEnd();
					return t.endsWith("*/") ? t.slice(t.lastIndexOf("/*")) : "";
				},
				inside = css.slice(r.open, at);
			if (![above(r.at), ...r.up.map(u => above(u.at)), inside].some(t => /!important:/.test(t))) say("!important without its reason: take it away (which rule wins?) or write /* !important: why */ above it");
		}
	}
}

/* --- style texts in the program and in the page --- */
const files = dir => fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true}).flatMap(f => (f.isDirectory() ? files(dir + "/" + f.name) : f.name.endsWith(".js") ? [dir + "/" + f.name] : [])),
	PROP = "color|background(?:-color|-image)?|border(?:-(?:top|right|bottom|left|color|block|inline))*|outline(?:-color)?|(?:box|text)-shadow|fill|stroke|filter|accent-color|caret-color",
	STYLE = new RegExp(`(?:^|[;{\\s"'])(${PROP})\\s*:\\s*([^;}"]*)`, "g"),
	CAMEL = /^(color|background(Color|Image)?|border\w*|outline\w*|(box|text)Shadow|fill|stroke|filter)$/;
/* a text of the program: only what stands in style="…" or in a rule of a style sheet */
function styleText(t, file, line, bare) {
	const at = i => line + t.slice(0, i).split("\n").length - 1,
		look = (s, from) => {
			for (const m of s.matchAll(STYLE)) {
				const c = colour(m[1], m[2]);
				if (c) wrong(file, at(from + m.index), `${m[0].trim().slice(0, 100)}  the raw colour ${c} in a style: take a token, or hand the value over from the data (--c:\${…})`);
			}
		};
	if (bare) return look(t, 0);
	for (const m of t.matchAll(/\sstyle=(["'])([\s\S]*?)(\1|$)/g)) look(m[2], m.index);
	for (const m of t.matchAll(/[^{}]*\{([^{}]*)\}/g)) if (/^[\s\S]*[.#:\w\])*]\s*\{/.test(m[0]) && /[\w-]+\s*:/.test(m[1])) look(m[1], m.index + m[0].indexOf("{"));
	for (const m of t.matchAll(/@media[^{]*/g)) borders(m[0], file, at(m.index));
}
async function program(code, file, from) {
	const walk = (n, up) => {
		const line = from + (n.loc?.start.line || 1) - 1;
		if (n.type === "TemplateLiteral") {
			/* what is put in stands as a word that is no colour */
			const t = n.quasis.map(q => q.value.cooked ?? q.value.raw).join("\u0001"),
				css = up?.type === "AssignmentExpression" && up.left.property?.name === "cssText";
			styleText(t, file, line, css);
		} else if (n.type === "StringLiteral") {
			const p = up?.type === "AssignmentExpression" && up.right === n ? up.left : null;
			if (p?.type === "MemberExpression" && p.object.property?.name === "style" && (CAMEL.test(p.property.name) || p.property.name === "cssText")) {
				if (p.property.name === "cssText") styleText(n.value, file, line, true);
				else if (colour("color", n.value)) wrong(file, line, `style.${p.property.name} = "${n.value}"  a raw colour: take a token`);
			} else if (up?.type === "CallExpression" && /matchMedia$/.test(up.callee.name || up.callee.property?.name || "")) borders(n.value, file, line);
			else styleText(n.value, file, line);
		}
		for (const k of kids(n)) walk(k, n);
	};
	walk(await parse(code), null);
}
/* reading a program as a tree takes time: only the ones that speak of a look at all */
for (const f of files("js")) {
	const code = fs.readFileSync(path.join(ROOT, f), "utf8");
	if (/style|matchMedia|@media/.test(code)) await program(code, f, 1);
}
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
for (const s of scriptsOf(html)) if (s.kind === "js") await program(s.code, "index.html", s.line || 1);
styleText(html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, m => m.replace(/[^\n]/g, " ")), "index.html", 1);

/* --- the list and the table hold nothing that is over --- */
for (const side of ["width", "height"]) for (const [n, b] of BORDER[side]) if (!b.seen) wrong(SHEET, lineOf(css, css.indexOf("/* BORDERS")), `the list BORDERS names ${side} ${n}, but no condition uses it: take it out`);
for (const m of MAY) if (!used.has(m)) wrong("tools/csscheck.mjs", 1, `the exception "${m[0]}" ${m[1]} is not needed any more: take the line out of MAY`);

/* --- the first picture --- */
const firstAt = html.indexOf("/* The first picture"),
	first = firstAt < 0 ? "" : html.slice(html.lastIndexOf("<style>", firstAt) + 7, html.indexOf("</style>", firstAt)),
	SETS = ["cream", "sakura", "lavender", "mint"].flatMap(t => [[t, false], [t, true]]);
let same = 0;
if (!first) wrong("index.html", 1, "the first picture (<style> in the head) is gone");
else {
	const picture = read(first),
		line = lineOf(html, firstAt),
		/* the value a token has in one of the eight sets: the stronger selector wins, then the later one */
		value = (all, name, [theme, night]) => {
			let best = -1,
				v;
			for (const r of all) {
				if (!/^:root(\[|$)/.test(r.head) || r.up.length) continue;
				const parts = r.head.slice(5).match(/\[[^\]]*\]/g) || [];
				if (!parts.every(p => (p === "[data-night]" ? night : p.replace(/["']/g, "") === `[data-theme=${theme}]`))) continue;
				for (const d of r.has) if (d.name === name && parts.length >= best) (best = parts.length), (v = d.value);
			}
			return v?.replace(/^var\((--[\w-]+)\)$/, (_, n) => value(all, n, [theme, night]));
		},
		names = [...new Set(picture.filter(r => /^:root/.test(r.head)).flatMap(r => r.has.map(d => d.name)))];
	for (const set of SETS)
		for (const n of names) {
			const a = value(picture, n, set),
				b = value(rules, n, set);
			if (a === b) same++;
			else wrong("index.html", line, `the first picture has ${n}:${a} for ${set[0]}${set[1] ? " in the evening" : ""}, ${SHEET} has ${b}`);
		}
	for (const m of new Set(first.match(/var\(--[\w-]+/g))) if (!names.includes(m.slice(4)) && m !== "var(--land") wrong("index.html", line, `the first picture uses ${m.slice(4)}, which it does not know before the sheet is there`);
	/* the line with 開き直す stands there without tokens: white paper, navy words, the blue button by day */
	const day = ["cream", false],
		fixed = new Set(["--card", "--ink", "--accent", "--on-accent"].map(n => value(rules, n, day)));
	for (const r of picture)
		if (!/^:root/.test(r.head)) {
			for (const d of r.has) {
				const c = colour(d.name, d.value);
				if (c && !fixed.has(c)) wrong("index.html", line, `the first picture: ${r.head} { ${d.name}:${d.value} } is not --card, --ink, --accent or --on-accent of ${SHEET}`);
			}
			if (/^@media/.test(r.head)) borders(r.head, "index.html", line);
		}
}

bad.forEach(l => console.log(l));
console.log(`${SHEET}: ${rules.length} rules, ${rules.filter(isToken).reduce((n, r) => n + r.has.length, 0)} tokens, ${BORDER.width.size} widths and ${BORDER.height.size} heights, ${MAY.length} exceptions; the first picture: ${same} colours compared; ${bad.length ? bad.length + " to repair" : "all right"}`);
process.exitCode = bad.length ? 1 : 0;
