/* Can the browser read every program? Checks the scripts inside index.html and admin.html, js/ with all its folders, config.js, worker.js, sw.js, the tools and the JSON files. Exit 1 with the place of the mistake.
   And can an OLDER browser read them, too? The oldest we promise is Safari 15.4 (an iPhone of 2016 with its last iOS): everything works there but the 3D picture, which needs Safari 16.4.
   One pattern that looks back, "(?<=x)", was once enough: no student with such an iPhone could open the app. What the check looks for stands in the table LATER.
   The style sheet is read for the table CSS: a value that an older Safari does not know needs an older line before it, and @supports when it holds var() (such a line is never skipped).
   Not seen: a new object, event or property that is not named here, and a rule that only looks worse without its new word (text-wrap, overscroll-behavior). The real try is the walk in an old engine.
     node syntax.mjs            (ROOT=/other/checkout for another copy) */
import fs from "fs";
import os from "os";
import path from "path";
import {spawnSync} from "child_process";
import {ROOT, kids, parse, scriptsOf} from "./source.mjs";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8"),
	tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-syntax-"));
/* what came to Safari after 15.4 (a number), or to Chrome after 92, the oldest the first script of index.html lets in: functions called on something (.with()), things made with "new",
   functions with a name of their own (plain) */
const LATER = {
	calls: {
		findLast: "Chrome 97", findLastIndex: "Chrome 97", with: "16", toSorted: "16", toReversed: "16", toSpliced: "16", isWellFormed: "16.4", toWellFormed: "16.4", fromAsync: "16.4", groupBy: "17.4", withResolvers: "17.4", union: "17", intersection: "17",
		difference: "17", symmetricDifference: "17", isSubsetOf: "17", isSupersetOf: "17", isDisjointFrom: "17", getOrInsert: "26.2", getOrInsertComputed: "26.2", checkVisibility: "17.4", showPopover: "17",
		hidePopover: "17", togglePopover: "17", startViewTransition: "18", moveBefore: "nowhere yet", scrollIntoViewIfNeeded: "never everywhere", setHTMLUnsafe: "17.4", getHTML: "18", requestIdleCallback: "26", showPicker: "16", requestSubmit: "16", createConicGradient: "16.1",
		attachInternals: "16.4", toBase64: "18.2", fromBase64: "18.2"
	},
	plain: {structuredClone: "Chrome 98"},
	made: {OffscreenCanvas: "16.4", CompressionStream: "16.4", DecompressionStream: "16.4", CSSStyleSheet: "16.4", URLPattern: "26", CloseWatcher: "nowhere yet", Highlight: "17.2"},
	/* a name of a certain object, called or not */
	of: {
		"Object.hasOwn": "Chrome 93", "AbortSignal.any": "17.4", "AbortSignal.timeout": "16", "Promise.try": "18.2", "RegExp.escape": "18.2", "Iterator.from": "18.4", "Intl.DurationFormat": "16.4", "document.adoptedStyleSheets": "16.4",
		"navigator.userActivation": "16.4", "navigator.wakeLock": "16.4", "screen.orientation": "16.4", "HTMLScriptElement.supports": "16"
	}
};
/* the same for the style sheet: in a value, in a selector */
const CSS = {
	value: [[/color-mix\(/, "16.2"], [/light-dark\(/, "17.5"], [/\blinear\(/, "17.2"], [/[\d.]cq(w|h|i|b|min|max)\b/, "16"], [/[\d.]r?lh\b/, "16.4"]],
	selector: [[/:modal/, "15.6"], [/:popover-open/, "17"], [/:user-(in)?valid/, "16.5"], [/:dir\(/, "16.4"]]
};
/* asked for before it is used, or part of the 3D picture. file name: why */
const ASKED = {
	"js/app/scene3d.js with": "runs only where three.js can be loaded: Safari 16.4",
	"js/app/files3d.js DecompressionStream": "opens the files of the 3D picture",
	"js/app/todo.js navigator.wakeLock": "asks \"wakeLock\" in navigator",
	"js/app/go.js HTMLScriptElement.supports": "asks supports?.()",
	"js/app/toast.js showPopover": "asks if (el.showPopover)",
	"js/app/toast.js hidePopover": "asks if (el.popover)",
	"js/app/backup.js CompressionStream": "asks Pack.can; the text for the notes stays unpacked",
	"js/app/backup.js DecompressionStream": "asks Pack.can and says so when a packed text cannot be opened",
	"index.html DecompressionStream": "only for a packed text, and such a browser has never made one"
};
let n = 0,
	bad = 0;
const fail = (name, s) => {
	bad++;
	console.log(`WRONG: ${name}: ${s}`);
};
const js = (name, code, module) => {
	const f = path.join(tmp, "a." + (module ? "mjs" : "cjs"));
	fs.writeFileSync(f, code);
	const r = spawnSync(process.execPath, ["--check", f], {encoding: "utf8"});
	n++;
	if (r.status) fail(name, r.stderr.replaceAll(f, name).split("\n").slice(0, 5).join("\n"));
};
const used = new Set();
const older = async (name, code) => {
	const say = (line, what, since) => {
		if (ASKED[`${name} ${what}`]) used.add(`${name} ${what}`);
		else fail(`${name}:${line}`, `${what}: ${/\d/.test(since) ? "known since " + since.replace(/^\d/, "Safari $&") : since}. Write it in another way, or ask for it first and give it a row in ASKED (tools/syntax.mjs)`);
	};
	const walk = (x, up) => {
		const line = x.loc?.start.line,
			call = (x.type === "CallExpression" || (x.type === "OptionalCallExpression" && !x.optional)) && x.callee.property;
		if (x.type === "RegExpLiteral" && /\(\?<[=!]/.test(x.pattern)) say(line, "a pattern that looks back", "16.4");
		if (x.type === "RegExpLiteral" && /v/.test(x.flags)) say(line, "a pattern with the letter v", "17");
		/* a pattern put together from texts */
		if (/^(StringLiteral|TemplateElement)$/.test(x.type) && /\(\?<[=!]/.test(x.value.raw ?? x.value)) say(line, "a pattern that looks back", "16.4");
		if (x.type === "StaticBlock") say(line, "static { } in a class", "16.4");
		if (call && !x.callee.computed && Object.hasOwn(LATER.calls, call.name)) say(line, call.name, LATER.calls[call.name]);
		/* list.values().map(…): the functions of a list on something that is only walked through */
		if (call && /^(map|filter|find|some|every|reduce|flatMap|take|drop|toArray|forEach)$/.test(call.name)) {
			const o = x.callee.object;
			if (o.type === "CallExpression" && o.callee.property && (o.callee.property.name === "matchAll" || (/^(values|keys|entries)$/.test(o.callee.property.name) && !o.arguments.length))) say(line, `${o.callee.property.name}().${call.name}`, "18.4");
		}
		if (x.type === "CallExpression" && Object.hasOwn(LATER.plain, x.callee.name || "")) say(line, x.callee.name, LATER.plain[x.callee.name]);
		const made = x.type === "NewExpression" && (x.callee.name || x.callee.property?.name);
		if (made && Object.hasOwn(LATER.made, made)) say(line, made, LATER.made[made]);
		const of = /^(Optional)?MemberExpression$/.test(x.type) && !x.computed && `${x.object.name || x.object.property?.name}.${x.property.name}`;
		if (of && Object.hasOwn(LATER.of, of)) say(line, of, LATER.of[of]);
		for (const k of kids(x)) walk(k, x);
	};
	walk(await parse(code));
};
/* a style sheet, rule by rule. up: the blocks around, seen: the properties that this block has already */
/* the selectors of a list; a comma inside brackets divides nothing */
const listed = s => {
	const out = [""];
	let deep = 0;
	for (const c of s) {
		if (/[(\[]/.test(c)) deep++;
		if (/[)\]]/.test(c)) deep--;
		if (c === "," && !deep) out.push("");
		else out[out.length - 1] += c;
	}
	return out;
};
const sheet = (name, css) => {
	const text = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " ")),
		up = [];
	let line = 1;
	for (const m of text.matchAll(/([^{};]*)([{};])/g)) {
		const at0 = `${name}:${line + m[1].trimEnd().split("\n").length - 1}`,
			say = (what, since, how) => fail(at0, `${what}: Safari knows it since ${since}. ${how}`),
			s = m[1].trim(),
			asked = up.some(u => u.s.startsWith("@supports"));
		if (m[2] === "{") {
			/* one selector that a browser cannot read, and it skips the whole list */
			if (!s.startsWith("@") && !asked && s.includes(":has(") && listed(s).some(x => !x.includes(":has("))) fail(at0, `${s}: Chrome knows :has() since 105, Firefox since 121. An older one skips the whole rule: give the selectors without :has() a rule of their own`);
			if (!s.startsWith("@") && !asked) for (const [q, since] of CSS.selector) if (q.test(s)) say(s, since, "An older one skips the whole rule");
			up.push({s, seen: new Set()});
		} else {
			const at = up.at(-1),
				i = s.indexOf(":"),
				k = s.slice(0, i).trim(),
				v = s.slice(i + 1);
			if (at && i > 0) {
				if (!asked && ["rotate", "translate", "scale"].includes(k)) fail(at0, `${k}: Chrome knows it as a line of its own since 104. Write transform`);
				if (!asked) for (const [q, since] of CSS.value) if (q.test(v) && (/var\(/.test(v) || !at.seen.has(k))) say(s, since, /var\(/.test(v) ? "A line with var() is never skipped, the property ends up empty: put it into @supports" : "Put an older line before it");
				if (/::backdrop/.test(at.s) && /var\(--[\w-]+\)/.test(v)) say(`${at.s} {${s}}`, "17.4", "Before, the ground behind a dialog knows no token: give var() a second value");
				at.seen.add(k);
			}
			if (m[2] === "}") up.pop();
		}
		line += m[0].split("\n").length - 1;
	}
};
const json = (name, code) => {
	n++;
	try {
		JSON.parse(code);
	} catch (e) {
		fail(name, e.message);
	}
};
try {
	/* empty lines in front, so that the line numbers are those of the page */
	for (const f of ["index.html", "admin.html"]) for (const s of scriptsOf(read(f))) if (s.kind === "json") json(f, s.code); else if (s.kind === "js") js(f, "\n".repeat(s.line - 1) + s.code, /type="module"/.test(s.attrs));
	for (const f of ["index.html", "admin.html"]) for (const s of scriptsOf(read(f))) if (s.kind === "js") await older(f, "\n".repeat(s.line - 1) + s.code);
	for (const f of fs.readdirSync(path.join(ROOT, "js"), {recursive: true}))
		if (f.endsWith(".js")) {
			js("js/" + f, read("js/" + f), true);
			await older("js/" + f, read("js/" + f));
		}
	for (const f of ["config.js", "worker.js", "sw.js"]) await older(f, read(f));
	sheet("js/app/app.css", read("js/app/app.css"));
	for (const f of ["index.html", "admin.html"]) for (const m of read(f).matchAll(/<style>([\s\S]*?)<\/style>/g)) sheet(f, "\n".repeat(read(f).slice(0, m.index).split("\n").length - 1) + m[1]);
	for (const k in ASKED) if (!used.has(k)) fail(k, "is no longer used: take the row out of ASKED (tools/syntax.mjs)");
	for (const f of ["config.js", "worker.js", "sw.js"]) js(f, read(f), false);
	for (const d of ["tools", "tools/lib", "tools/pages", "tools/ui"]) for (const f of fs.readdirSync(path.join(ROOT, d))) if (f.endsWith(".mjs")) js(`${d}/${f}`, read(`${d}/${f}`), true);
	for (const f of ["manifest.webmanifest", "version.json", "site.config.json", "tools/package.json"]) json(f, read(f));
} finally {
	fs.rmSync(tmp, {recursive: true, force: true});
}
console.log(bad ? `${bad} wrong` : `syntax ok: ${n} programs and lists`);
process.exit(bad ? 1 : 0);
