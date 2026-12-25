/* Do all colours, shadows and widths of the app come from one place? No browser, a few seconds. Exit 1 when
     - js/app/app.css has, outside its token blocks (:root…{}), a raw colour, a shadow written by hand, a number as z-index (-1, 0, 1, 2 inside a component may stay),
       a size of letters in px, or an !important without its reason in a comment above it ("!important: …"),
     - a condition of the window (there, in a style text or in a matchMedia of the program) is not in the list BORDERS at the top of js/app/app.css, or that list names one nobody uses,
     - a raw colour stands in an inline style or in a style text of js/ or of the markup of index.html, or is given to a style there (style.color = …, setProperty, cssText,
       setAttribute("style", …), Object.assign(x.style, …), animate). What comes from data is fine: style="--c:${…}". The same for a size of letters in px and a number as z-index,
     - a picture in an address (data:image/svg+xml) with a colour stands in a rule: it cannot ask for a token, so it has to be one,
     - a colour in :root has no value for the evening and is not in the list SAME below, or the colour of a colour set (:root[data-theme=…]) wins over the evening,
     - a token is asked for, var(--x) without a second value, that nobody has made: in the app, in admin.html and in each printed page,
     - the colours of the first picture (<style> in the head of index.html) are not the ones of js/app/app.css, for the four colour sets by day and in the evening.
     node csscheck.mjs            (ROOT=/other/checkout for another copy)
   Right as they are: raw colours in @media print, in the first value of @property, and in the text of another window without tokens (w.document.head.innerHTML = …).
   Not seen: a colour that reaches a style through a function, a list or a name of another file; the colours of drawings (fill="…" in the markup, <style> in an <svg>, canvas, 3D), of
   admin.html and of the printed pages; a token block inside @media when the evening is compared; a width that is asked with innerWidth; a token that is made for one element only and asked for at another one; whether two
   colours can be told apart (tools/uicheck.mjs measures that).
   A new colour or shadow: a token in :root of js/app/app.css with its evening value, and its line in docs/design/design-system.md. */
import fs from "fs";
import path from "path";
import {ROOT, holder, kids, programOf, scriptsOf, text} from "./source.mjs";
import {sheet} from "./parts.mjs";

/* what may stay as it is: selector, property, why. A line that nothing needs any more is WRONG, too */
const MAY = [
	["html", "font-size", "the size chosen in the browser, up to a quarter larger: everything else is counted from it"],
	["dialog::backdrop", "background", "an older browser does not know the tokens there: the second value is for it"],
	["dialog.sheet::backdrop", "background", "the same"],
	[".stamp text", "font", "letters inside a drawing: the px are points of its own viewBox and grow with it"],
	[".fv-bar i::before", "box-shadow", "the light at the head of the ring follows --sun, which changes in the break: a token of :root would not see that"],
	[".sw::after", "box-shadow", "the older switch (two of them are left); .u-sw takes its place"]
];

/* colours that are the same by day and in the evening, name by name, and why. A new one is added by hand: is what lies behind it the same at night? A name that needs no line is WRONG */
const SAME = [
	["--sky", "the first moment, before a picture is there"],
	["--stick --stick-rim --stick-knob", "the stick for walking lies on the 3D picture"],
	["--swatch-rim", "the rim of a dot that shows a colour"],
	["--any-colour", "the ring of all colours"],
	["--code-paper", "a camera reads the code: dark on white"],
	["--sleep-ink --dark --dark-full", "the black page for the night"],
	["--fv-ink --fv-soft --fv-line --fv-shade --fv-plate --fv-rest --fv-halt --fv-glow", "the plate over the picture of a running session is dark by day, too"],
	["--fv-sakura --fv-mint --fv-lavender --fv-lemon --fv-sora", "the figures on that plate"],
	["--clock-wall", "behind the clock figures, which are light"],
	["--sun --sun-ledge", "joy is the same gold; words on it in --on-sun"],
	["--on-sun", "words on --sun"],
	["--knob", "the knob of a switch"],
	["--st-focus --st-on", "the dots of a person"],
	["--red --red-ledge", "the last question before deleting"],
	["--tick --tick-s", "on --st-on and on --accent, which stay as they are"]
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
	NAMED =
		"aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|dark(?:blue|cyan|goldenrod|gr[ae]y|green|khaki|magenta|olivegreen|orange|orchid|red|salmon|seagreen|slateblue|slategr[ae]y|turquoise|violet)|deeppink|deepskyblue|dimgr[ae]y|dodgerblue|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gr[ae]y|green|greenyellow|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|light(?:blue|coral|cyan|goldenrodyellow|gr[ae]y|green|pink|salmon|seagreen|skyblue|slategr[ae]y|steelblue|yellow)|lime|limegreen|linen|magenta|maroon|medium(?:aquamarine|blue|orchid|purple|seagreen|slateblue|springgreen|turquoise|violetred)|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|sienna|silver|skyblue|slateblue|slategr[ae]y|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|wheat|white|whitesmoke|yellow|yellowgreen",
	/* the colours of the device: right only where the device asks for them, in @media (forced-colors:active) */
	SYSTEM = "accentcolor(?:text)?|activetext|button(?:border|face|text)|canvas(?:text)?|field(?:text)?|graytext|highlight(?:text)?|linktext|mark(?:text)?|selecteditem(?:text)?|visitedtext",
	CODE = "#[0-9a-f]{3,8}\\b|\\b(?:rgb|hsl)a?\\(|\\b(?:oklch|oklab|lch|lab|hwb|color)\\(",
	RAW = new RegExp(`${CODE}|(?<![\\w-])(?:${NAMED}|${SYSTEM})(?![\\w(-])`, "i"),
	/* only what can be nothing but a colour */
	SURE = new RegExp(CODE, "i"),
	/* addresses and names of own properties are not colours; in a mask #000 only says "seen" */
	colour = (name, value) => {
		const v = value.replace(/url\([^)]*\)|"[^"]*"|'[^']*'|--[\w-]+/g, " ");
		return !/^(-webkit-)?mask/.test(name) && !/^(animation|transition|font|grid|will-change|content|view-transition|container|counter)/.test(name) && RAW.exec(v)?.[0];
	},
	/* the first colour of a drawing that stands in the value as an address; one without a colour is black or only a mask */
	drawn = (name, value) => {
		if (/^(-webkit-)?mask/.test(name)) return;
		for (const [, code, t] of value.matchAll(/data:image\/svg\+xml[^,;]*(?:;(?!base64)[^,;]*)*(;base64)?,([^"')]*(?:'[^']*'[^"')]*)*)/g)) {
			const svg = code ? Buffer.from(t, "base64").toString() : t.replace(/(?:%[0-9a-f]{2})+/gi, m => Buffer.from(m.replace(/%/g, ""), "hex").toString());
			for (const [, v] of svg.matchAll(/(?:fill|stroke|stop-color|flood-color|color)\s*[=:]\s*["']?([^"';>]+)/g)) if (RAW.test(v)) return v;
		}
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
	/* :root, :root[data-night], several with commas; :root .btn is an element */
	isToken = r => /^:root(\[[^\]]*\])*(,:root(\[[^\]]*\])*)*$/.test(r.head) && r.has.every(d => d.name.startsWith("--") || d.name === "color-scheme"),
	NIGHT = "[data-night]",
	/* what each part of :root[data-night][data-theme=mint],:root[…] asks for */
	asks = r => r.head.split(",").flatMap(h => (/^:root(\[|$)/.test(h) ? [(h.match(/\[[^\]]*\]/g) || []).map(a => a.replace(/["']/g, ""))] : [])),
	/* the line that gives a token its value while <html> has these attributes: the stronger selector wins, then the later one */
	winner = (all, name, has) => {
		let best = null;
		for (const r of all) {
			if (r.up.length) continue;
			const mine = r.has.findLast(d => d.name === name);
			if (mine) for (const a of asks(r)) if (a.every(x => has.includes(x)) && a.length >= (best?.asks.length || 0)) best = {asks: a, value: mine.value};
		}
		return best;
	};

/* --- sizes of letters and layers, in the sheet and in the program --- */
const px = v => {
		/* min(var(--fs-3),18px) only holds a token back */
		let t = v,
			was;
		do {
			was = t;
			t = t.replace(/\b(?:min|max|clamp|calc)\(([^()]*(?:\(--[\w-]+\)[^()]*)*)\)/g, (m, x) => (/var\(--fs-/.test(x) ? "var(--fs-)" : /\d(vw|vh|em|%)/.test(x) && was !== v ? "var(--fs-)" : x));
		} while (t !== was);
		return /[\d.]px/.test(t);
	},
	layer = v => !/^(auto|inherit|-1|0|1|2|var\(--z-[\w-]+\))$/.test(v),
	LAYER = "a number as layer: take a token --z-…",
	LETTER = "a size of letters in px: take a token --fs-…, it follows the setting of the browser";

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
/* one block counts in em, for letters made larger in the browser: the last of the sheet that does */
const LETTERS = rules.findLast(r => /^@media.*\dem\)/.test(r.head))?.head;
/* a condition: only (min|max)-(width|height):…px from the list; two ways to write one border are two borders */
function borders(cond, file, line) {
	/* no border: always true, but only for browsers that can read it. index.html asks with it whether the 3D people are worth loading ahead (Safari 16.4) */
	if (cond === "(width>0px)") return;
	for (const [, how, side, n, unit] of cond.matchAll(/\(\s*(min|max)-(?:device-)?(width|height)\s*:\s*([\d.]+)([a-z]+)\s*\)/g)) {
		if (unit === "em" && cond === LETTERS) continue;
		const b = unit === "px" && BORDER[side].get(n);
		if (!b) wrong(file, line, `(${how}-${side}:${n}${unit}) is not in the list BORDERS at the top of ${SHEET}; there are ${[...BORDER[side].keys()].join(", ")}`);
		else if ((b.min || b.max) && !b[how]) wrong(file, line, `(${how}-${side}:${n}px) is the other side of this border: the list has it for ${b.min ? "min" : "max"}-`);
		else if (b.seen && b.seen !== how && !b.both) wrong(file, line, `${side} ${n} is used for min- and for max-: both would hold at once; write the pair into the list, like 499.98 | 500`);
		else b.seen = how;
	}
	if (/\(\s*(?:width|height)\s*[<>=:]|[<>=]\s*(?:width|height)\b/.test(cond)) wrong(file, line, "a condition with <, > or =: write min- or max- with a number of the list");
}

/* --- the sheet --- */
for (const r of rules) {
	const line = lineOf(css, r.at);
	if (/^@(media|container)/.test(r.head)) borders(r.head, SHEET, line);
	if (/^@font-face/.test(r.head) || isToken(r)) continue;
	/* paper is white at any hour */
	const paper = [r, ...r.up].some(u => /^@media (only )?print\b[^,]*$/.test(u.head));
	for (const {name, value, at} of r.has) {
		const l = lineOf(css, at),
			say = what => may(r.head, name) || wrong(SHEET, l, `${r.head.slice(0, 80)} { ${name}:${value.slice(0, 90)} }  ${what}`),
			v = value.replace(/\s*!important$/, ""),
			asked = [r, ...r.up].some(u => /forced-colors:\s*active/.test(u.head)),
			/* @property allows no token as its first value */
			raw = paper || (name === "initial-value" && /^@property/.test(r.head)),
			c = !raw && colour(name, asked ? v.replace(new RegExp(`(?<![\\w-])(?:${SYSTEM})(?![\\w-])`, "gi"), " ") : v),
			pic = !paper && drawn(name, v);
		if (/-?shadow$/.test(name)) {
			if (!/^(none|inherit|unset)$/.test(v) && !cut(v).every(x => /^var\(--(sh|ring)[\w-]*\)$/.test(x))) say("a shadow written by hand: take a token --sh-… or --ring-…, several with commas");
		} else if (c) say(`the raw colour ${c}: take a token of :root, or add one with its evening value`);
		if (pic) say(`a picture in an address with the colour ${pic}: it cannot follow the evening. Make it a token of :root (like --tick), with its evening value`);
		if (name === "z-index" && layer(v)) say(LAYER);
		if (/^font(-size)?$/.test(name) && px(v)) say(LETTER);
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

/* --- a colour of :root has its evening value, or is one that stays the same; no colour set wins over the evening --- */
{
	const token = rules.filter(isToken),
		night = new Set(token.filter(r => r.head.includes(NIGHT)).flatMap(r => r.has.map(d => d.name))),
		same = new Set(SAME.flatMap(([names]) => names.split(" "))),
		needed = new Set(),
		/* a shadow is a soft dark at any hour; one of --shade changes with it */
		raw = d => !/^--(sh|ring|veil)\b/.test(d.name) && (colour(d.name, d.value) || drawn(d.name, d.value)),
		/* the later one of two counts */
		day = new Map(token.filter(r => r.head === ":root").flatMap(r => r.has.map(d => [d.name, d])));
	for (const d of day.values()) {
		if (night.has(d.name) || !raw(d)) continue;
		if (same.has(d.name)) needed.add(d.name);
		else wrong(SHEET, lineOf(css, d.at), `${d.name}:${d.value.slice(0, 60)} has no value for the evening: give it one in :root[data-night]. If what lies behind it is the same at night: its name into the list SAME, with the reason`);
	}
	for (const n of same) if (!needed.has(n)) wrong("tools/csscheck.mjs", 1, `SAME: ${n} needs no line there any more, take it out`);
	for (const r of token)
		for (const a of r.up.length ? [] : asks(r))
			for (const d of a.length && !a.includes(NIGHT) ? r.has : []) {
				if (same.has(d.name) || !raw(d) || winner(token, d.name, [...a, NIGHT]).asks.includes(NIGHT)) continue;
				wrong(SHEET, lineOf(css, d.at), `${d.name}:${d.value.slice(0, 60)} of :root${a.join("")} also holds in the evening: both are equally strong and the later one wins. Give it a value in :root${NIGHT}${a.join("")}`);
			}
}

/* --- style texts in the program and in the page --- */
const files = dir => fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true}).flatMap(f => (f.isDirectory() ? files(dir + "/" + f.name) : f.name.endsWith(".js") ? [dir + "/" + f.name] : [])),
	PROP = "[a-z-]*color|background(?:-image)?|border(?:-(?:top|right|bottom|left|block|inline|image|start|end))*|outline|(?:box|text)-shadow|fill|stroke|(?:backdrop-)?filter|text-decoration|column-rule|--[\\w-]+",
	STYLE = new RegExp(`(?:^|[;{\\s"'])(${PROP})\\s*:\\s*([^;}"]*)`, "g"),
	CAMEL = /^(\w*[cC]olor|background(Image)?|border(Top|Right|Bottom|Left|Block|Inline|Image|Start|End)*|outline|(box|text)Shadow|fill|stroke|filter|backdropFilter|textDecoration|columnRule|--[\w-]+)$/,
	/* style.fontSize, style.zIndex */
	SIZE = /^(font|fontSize|zIndex)$/,
	camel = k => (k.startsWith("--") ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase())),
	/* where something of the data is put into a text */
	HOLE = "\u0001",
	blank = m => m.replace(/[^\n]/g, " ");
/* the tokens that are made and the ones that are asked for: in the app, whose files belong together, and in every other page by itself */
const made = new Set(),
	asked = [];
function tokens(t, file, line, made, asked) {
	for (const m of t.matchAll(/(?<![\w-])(--[\w-]+)\s*:|@property\s+(--[\w-]+)/g)) made.add(m[1] || m[2]);
	for (const m of t.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) asked.push([m[1], file, line + t.slice(0, m.index).split("\n").length - 1]);
}
const missing = (made, asked, where) => {
	for (const [n, file, line] of asked) if (!made.has(n)) wrong(file, line, `var(${n}): nobody has made this token in ${where}. The browser drops the whole line: look for its new name, or write a second value, var(${n},…)`);
};
/* a text of the program: only what stands in style="…" or in a rule of a style sheet. holes: what is put into it, one for each HOLE */
function styleText(t, file, line, bare, holes = []) {
	const at = i => line + t.slice(0, i).split("\n").length - 1,
		/* a window of its own (the small timer) has tokens of its own */
		alone = /:root\s*\{/.test(t),
		/* a rule for paper, and one that belongs to a drawing */
		ours = t.replace(/@media (?:only )?print\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, blank).replace(/(<svg\b(?:(?!<\/svg>)[\s\S])*?<style[^>]*>)([\s\S]*?)(?=<\/style>)/g, (_, a, b) => a + blank(b)),
		say = (i, what, c) => wrong(file, at(i), `${what.replaceAll(HOLE, "…").trim().slice(0, 100)}  the raw colour ${c} in a style: take a token, or hand the value over from the data (--c:\${…})`),
		look = (s, from) => {
			for (const m of s.matchAll(STYLE)) {
				const c = !(alone && m[1].startsWith("--")) && colour(m[1], m[2]);
				if (c) say(from + m.index, m[0], c);
			}
			if (!alone)
				for (const m of s.matchAll(/(?:^|[;{\s"'])(font-size|font|z-index)\s*:\s*([^;}"]*)/g)) {
					const v = m[2].replace(/!important/, "").trim(),
						what = m[1] !== "z-index" ? px(v) && LETTER : !v.includes(HOLE) && layer(v) && LAYER;
					if (what) wrong(file, at(from + m.index), `${m[0].replaceAll(HOLE, "…").trim().slice(0, 100)}  ${what}`);
				}
			/* "color:" + (x ? "#fff" : "#000"); a brace with something else in it is a shader */
			for (const m of s.matchAll(/(?:^|[;{])\s*[\w-]+\s*:[^;{}]*?\u0001[^;{}]*|^\s*\u0001/g))
				for (const h of m[0].matchAll(/\u0001/g)) {
					const i = from + m.index + h.index;
					for (const [v, sure] of words(holes[t.slice(0, i).split(HOLE).length - 1])) if (sure ? SURE.test(v) : colour("color", v)) say(i, s, v.replaceAll(HOLE, "…"));
				}
		};
	if (bare) return look(t, 0);
	for (const m of t.matchAll(/\sstyle=(["'])([\s\S]*?)(\1|$)/g)) look(m[2], m.index + m[0].indexOf(m[1]) + 1);
	for (const m of ours.matchAll(/[^{}]*\{([^{}]*)\}/g)) if (/^[\s\S]*[.#:\w\])*]\s*\{/.test(m[0]) && /[\w-]+\s*:/.test(m[1])) look(m[1], m.index + m[0].indexOf("{") + 1);
}
/* the program that is read now, and what a name of it is made of at this place: const x = …, x = …, (x = …) => */
let page = null;
const madeOf = n => {
	const home = page && holder(page, n.name, n);
	return !home ? [] : [...home.names.get(n.name).flatMap(s => [s.way ? null : s.expr, s.or]), ...(page.assigned.get(n.name) || []).filter(a => a.operator === "=" && holder(page, n.name, a) === home).map(a => a.right)].filter(Boolean);
};
/* a text that is put together: `a${x}b`, "a" + x + "b" → {t: "a\u0001b", holes: [x]}; null for anything else */
function joinedText(n) {
	if (/^(String|Numeric)Literal$/.test(n?.type)) return {t: String(n.value), holes: []};
	if (n?.type === "ParenthesizedExpression") return joinedText(n.expression);
	const parts = n?.type === "TemplateLiteral" ? n.quasis.flatMap((q, i) => [{t: q.value.cooked ?? q.value.raw, holes: []}, ...(n.expressions[i] ? [joinedText(n.expressions[i]) || {t: HOLE, holes: [n.expressions[i]]}] : [])]) : n?.type === "BinaryExpression" && n.operator === "+" ? [n.left, n.right].map(x => joinedText(x) || {t: HOLE, holes: [x]}) : null;
	return parts && {t: parts.map(p => p.t).join(""), holes: parts.flatMap(p => p.holes)};
}
/* every text an expression can give, as far as this file says it: [text, only what is surely a colour counts] */
function words(n, sure = false, deep = 0) {
	if (!n || deep > 8) return [];
	const go = (x, s = sure) => words(x, s, deep + 1),
		j = joinedText(n);
	if (j) return [[j.t, sure], ...j.holes.flatMap(h => go(h))];
	switch (n.type) {
		case "ConditionalExpression":
			return [...go(n.consequent), ...go(n.alternate)];
		case "LogicalExpression":
			return n.operator === "&&" ? go(n.right) : [...go(n.left), ...go(n.right)];
		case "ParenthesizedExpression":
			return go(n.expression);
		case "AssignmentExpression":
			return go(n.right);
		case "ArrayExpression":
			return n.elements.flatMap(e => go(e));
		case "ObjectExpression":
			return n.properties.flatMap(p => go(p.value));
		/* ["#fff", "#000"][i], {a: "#fff"}[k]; the name of a list may be a list of data */
		case "MemberExpression":
		case "OptionalMemberExpression":
			return /^(Array|Object|Parenthesized)Expression$/.test(n.object.type) ? go(n.object) : [];
		/* mix("#fff", x): a word handed over may mean anything, #fff does not */
		case "CallExpression":
		case "OptionalCallExpression":
			return [...n.arguments.flatMap(a => go(a, true)), ...(n.callee.object ? go(n.callee.object) : [])];
		case "Identifier":
			return madeOf(n)
				.filter(x => /^(StringLiteral|NumericLiteral|TemplateLiteral|ConditionalExpression|BinaryExpression)$/.test(x.type))
				.flatMap(x => go(x));
	}
	return [];
}
async function program(code, file, from) {
	page = await programOf("x.js", code);
	const lineAt = n => from + (n.loc?.start.line || 1) - 1,
		MEMBER = /^(Optional)?MemberExpression$/,
		keyOf = m => (m.computed ? (m.property.type === "StringLiteral" ? m.property.value : null) : m.property.name),
		/* el.style, and a name for it */
		isStyle = n => (MEMBER.test(n?.type) ? keyOf(n) === "style" : n?.type === "Identifier" && madeOf(n).some(x => MEMBER.test(x.type) && keyOf(x) === "style")),
		LOOKS = k => CAMEL.test(k) || SIZE.test(k),
		value = (n, as, v, k) => {
			if (SIZE.test(k)) {
				/* what is handed to a function on the way, order(5), is no size yet */
				const t = words(v).find(([t, sure]) => !sure && (k === "zIndex" ? !t.includes(HOLE) && layer(t) : px(t)))?.[0];
				if (t) wrong(file, lineAt(n), `${as} = ${t.replaceAll(HOLE, "…").slice(0, 60)}  ${k === "zIndex" ? LAYER : LETTER}`);
				return;
			}
			for (const [t, sure] of words(v)) {
				const c = sure ? SURE.exec(t)?.[0] : colour("color", t);
				if (c) wrong(file, lineAt(n), `${as} = ${t.replaceAll(HOLE, "…").slice(0, 60)}  the raw colour ${c}: take a token`);
			}
		},
		/* "top:0;color:…" for cssText and setAttribute("style", …) */
		sheetText = (n, v) => {
			const j = joinedText(v);
			if (j) styleText(j.t, file, lineAt(n), true, j.holes);
			else for (const [t] of words(v)) styleText(t, file, lineAt(n), true);
		},
		/* {color: …, style: …} */
		fields = (n, o) => {
			for (const p of o?.type === "ObjectExpression" ? o.properties : []) {
				const k = p.key && !p.computed ? camel(String(p.key.name ?? p.key.value)) : "";
				if (LOOKS(k)) value(p, "style." + k, p.value, k);
				if (k === "cssText") sheetText(p, p.value);
			}
		};
	const all = page.nodes,
		calls = n => /^(Optional)?CallExpression$/.test(n.type),
		/* setProperty(name, value): the names stand in a list or as keys */
		byName = all.some(n => calls(n) && MEMBER.test(n.callee.type) && keyOf(n.callee) === "setProperty" && n.arguments[0]?.type !== "StringLiteral"),
		/* the text of another window, which has no tokens and no evening unless it brings them along */
		elsewhere = n => {
			for (let x = page.up.get(n); x && !/Statement$|Declaration$/.test(x.type); x = page.up.get(x)) {
				const to = x.type === "AssignmentExpression" ? x.left : calls(x) ? x.callee : null;
				if (to && /^(?!(window|self|globalThis)\.)[\w$.]+\.document\.(head|body|write)/.test(text(to))) return true;
			}
			return false;
		};
	const inside = new Set();
	for (const n of all) {
		if (n.type === "ObjectProperty" && /^--[\w-]+$/.test(n.key.value)) made.add(n.key.value);
		if (n.type === "ArrayExpression" && byName) for (const e of n.elements) if (/^--[\w-]+$/.test(e?.value)) made.add(e.value);
		if (/^(StringLiteral|TemplateLiteral|BinaryExpression)$/.test(n.type) && !inside.has(n)) {
			const j = joinedText(n);
			if (j) {
				/* the pieces of this text are read with it */
				(function mark(x) {
					for (const k of kids(x)) if (joinedText(k)) (inside.add(k), mark(k));
				})(n);
				if (/:root\s*\{/.test(j.t) || !elsewhere(n)) styleText(j.t, file, lineAt(n), false, j.holes);
				const own = /:root\s*\{/.test(j.t) ? new Set() : made,
					wants = [];
				tokens(j.t, file, lineAt(n), own, wants);
				asked.push(...wants.filter(w => !own.has(w[0])));
				for (const m of j.t.matchAll(/@(?:media|container)[^{]*/g)) borders(m[0], file, lineAt(n) + j.t.slice(0, m.index).split("\n").length - 1);
				/* a whole condition, for matchMedia here or under a name; one with a length behind it says how large a picture is */
				if (/^(?:(?:not|only|screen|and)\s+)*\([^{;<>"]*(?:width|height)[^{;"]*\)$/.test(j.t.trim())) borders(j.t.trim(), file, lineAt(n));
			}
		}
		if (n.type === "AssignmentExpression" && MEMBER.test(n.left.type)) {
			const k = keyOf(n.left);
			if (k === "cssText") sheetText(n, n.right);
			else if (isStyle(n.left)) sheetText(n, n.right);
			else if (isStyle(n.left.object) && (k === null || LOOKS(camel(k)))) value(n, `style.${k ?? "…"}`, n.right, camel(k ?? ""));
		} else if (calls(n)) {
			const m = MEMBER.test(n.callee.type) ? keyOf(n.callee) : n.callee.name,
				[a, b] = n.arguments;
			/* setProperty("--x", …), and a function of one's own that ends there */
			if (a?.type === "StringLiteral" && /^--[\w-]+$/.test(a.value)) /^(getPropertyValue|removeProperty)$/.test(m) ? m === "getPropertyValue" && asked.push([a.value, file, lineAt(n)]) : made.add(a.value);
			if (m === "setProperty") (a?.type !== "StringLiteral" || LOOKS(camel(a.value))) && value(n, `style.setProperty(${a?.value ?? "…"})`, b, camel(a?.value ?? ""));
			else if (m === "setAttribute" && a?.value === "style") sheetText(n, b);
			else if (m === "assign" && isStyle(a)) n.arguments.slice(1).forEach(o => fields(n, o));
			else if (m === "assign") n.arguments.slice(1).forEach(o => o.type === "ObjectExpression" && o.properties.filter(p => p.key?.name === "style").forEach(p => (sheetText(p, p.value), fields(p, p.value))));
			else if (m === "animate") (a?.type === "ArrayExpression" ? a.elements : [a]).forEach(o => fields(n, o));
		}
	}
}
/* reading a program as a tree takes time: only the ones that speak of a look at all */
for (const f of files("js")) {
	const code = fs.readFileSync(path.join(ROOT, f), "utf8");
	if (/style|matchMedia|@media|(min|max)-(width|height)|animate\(|["'(]--[a-z]/.test(code)) await program(code, f, 1);
}
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
for (const s of scriptsOf(html)) if (s.kind === "js") await program(s.code, "index.html", s.line || 1);
{
	const markup = html.replace(/<(script|style)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, blank);
	styleText(markup, "index.html", 1);
	tokens(markup, "index.html", 1, made, asked);
	for (const m of markup.matchAll(/\smedia="([^"]*)"/g)) borders(m[1], "index.html", lineOf(html, m.index));
	/* the styles of the app: its sheet, and the letters that are loaded beside it */
	const letters = path.join(ROOT, "assets/fonts/letters.css");
	for (const [f, t] of [[SHEET, css], ["assets/fonts/letters.css", fs.existsSync(letters) ? fs.readFileSync(letters, "utf8") : ""]]) tokens(t.replace(/\/\*[\s\S]*?\*\//g, blank), f, 1, made, asked);
	missing(made, asked, "the app");
	/* a token that only the evening knows */
	const token = rules.filter(isToken),
		day = new Set([...rules.filter(r => !isToken(r) || !/\[data-night\]/.test(r.head)).flatMap(r => r.has.map(d => d.name)), ...[...made].filter(n => !token.some(r => r.has.some(d => d.name === n)))]);
	for (const r of token) for (const d of r.has) if (!day.has(d.name)) wrong(SHEET, lineOf(css, d.at), `${d.name} has a value only for the evening`);
	/* the other pages: each stands alone with the styles in its head */
	for (const f of ["admin.html", ...pagesIn(".")]) {
		if (!fs.existsSync(path.join(ROOT, f))) continue;
		const own = new Set(),
			wants = [];
		tokens(fs.readFileSync(path.join(ROOT, f), "utf8").replace(/<!--[\s\S]*?-->|(?<=^|[\s;{}])\/\*[\s\S]*?\*\//g, blank), f, 1, own, wants);
		missing(own, wants, f);
	}
}
function pagesIn(dir, deep = 0) {
	return fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true}).flatMap(f => {
		const p = path.posix.join(dir, f.name);
		if (f.isDirectory()) return deep > 1 || /^(\.|node_modules$|vendor$|tools$|docs$|assets$|places$|js$|supabase$)/.test(f.name) ? [] : pagesIn(p, deep + 1);
		return deep && f.name === "index.html" ? [p] : [];
	});
}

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
		/* the value a token has in one of the eight sets */
		value = (all, name, set) => winner(all, name, [`[data-theme=${set[0]}]`, ...(set[1] ? [NIGHT] : [])])?.value.replace(/^var\((--[\w-]+)\)$/, (_, n) => value(all, n, set)),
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
