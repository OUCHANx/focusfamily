/* Can the browser read every program? Checks the scripts inside index.html and admin.html, js/ with all its folders, config.js, worker.js, sw.js, the tools and the JSON files. Exit 1 with the place of the mistake.
   And can an OLDER browser read them, too? The oldest we promise is Safari 15.4 (an iPhone of 2016 with its last iOS): everything works there but the 3D picture, which needs Safari 16.4.
   One pattern that looks back, "(?<=x)", was once enough: no student with such an iPhone could open the app. What the check looks for stands in the table LATER.
   Not seen: rules of the style sheet, and a new object that is neither called with "new" nor named here. The real try is the walk in an old engine.
     node syntax.mjs            (ROOT=/other/checkout for another copy) */
import fs from "fs";
import os from "os";
import path from "path";
import {spawnSync} from "child_process";
import {ROOT, kids, parse, scriptsOf} from "./source.mjs";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8"),
	tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-syntax-"));
/* what came to Safari after 15.4: functions called on something (.with()), and things made with "new" */
const LATER = {
	calls: {
		with: "16", toSorted: "16", toReversed: "16", toSpliced: "16", isWellFormed: "16.4", toWellFormed: "16.4", fromAsync: "16.4", groupBy: "17.4", withResolvers: "17.4", union: "17", intersection: "17",
		difference: "17", symmetricDifference: "17", isSubsetOf: "17", isSupersetOf: "17", isDisjointFrom: "17", getOrInsert: "26.2", getOrInsertComputed: "26.2", checkVisibility: "17.4", showPopover: "17",
		hidePopover: "17", togglePopover: "17", startViewTransition: "18", moveBefore: "nowhere yet", scrollIntoViewIfNeeded: "never everywhere", setHTMLUnsafe: "17.4", getHTML: "18", requestIdleCallback: "26"
	},
	made: {OffscreenCanvas: "16.4", CompressionStream: "16.4", DecompressionStream: "16.4", CSSStyleSheet: "16.4", URLPattern: "26", CloseWatcher: "nowhere yet", Highlight: "17.2"}
};
/* asked for before it is used, or part of the 3D picture. file name: why */
const ASKED = {
	"js/app/scene3d.js with": "runs only where three.js can be loaded: Safari 16.4",
	"js/app/files3d.js DecompressionStream": "opens the files of the 3D picture",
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
		else fail(`${name}:${line}`, `${what}: Safari knows it since ${since}. Write it in another way, or ask for it first and give it a row in ASKED (tools/syntax.mjs)`);
	};
	const walk = (x, up) => {
		const line = x.loc?.start.line,
			call = x.type === "CallExpression" && x.callee.property;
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
		if (x.type === "NewExpression" && Object.hasOwn(LATER.made, x.callee.name)) say(line, x.callee.name, LATER.made[x.callee.name]);
		for (const k of kids(x)) walk(k, x);
	};
	walk(await parse(code));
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
	for (const k in ASKED) if (!used.has(k)) fail(k, "is no longer used: take the row out of ASKED (tools/syntax.mjs)");
	for (const f of ["config.js", "worker.js", "sw.js"]) js(f, read(f), false);
	for (const d of ["tools", "tools/lib", "tools/pages", "tools/ui"]) for (const f of fs.readdirSync(path.join(ROOT, d))) if (f.endsWith(".mjs")) js(`${d}/${f}`, read(`${d}/${f}`), true);
	for (const f of ["manifest.webmanifest", "version.json", "site.config.json", "tools/package.json"]) json(f, read(f));
} finally {
	fs.rmSync(tmp, {recursive: true, force: true});
}
console.log(bad ? `${bad} wrong` : `syntax ok: ${n} programs and lists`);
process.exit(bad ? 1 : 0);
