/* Can the browser read every program? Checks the scripts inside index.html and admin.html, js/ with all its folders, config.js, worker.js, sw.js, the tools and the JSON files. Exit 1 with the place of the mistake.
     node syntax.mjs            (ROOT=/other/checkout for another copy) */
import fs from "fs";
import os from "os";
import path from "path";
import {spawnSync} from "child_process";
import {ROOT, scriptsOf} from "./source.mjs";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8"),
	tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-syntax-"));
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
	for (const f of fs.readdirSync(path.join(ROOT, "js"), {recursive: true})) if (f.endsWith(".js")) js("js/" + f, read("js/" + f), true);
	for (const f of ["config.js", "worker.js", "sw.js"]) js(f, read(f), false);
	for (const d of ["tools", "tools/lib", "tools/pages", "tools/ui"]) for (const f of fs.readdirSync(path.join(ROOT, d))) if (f.endsWith(".mjs")) js(`${d}/${f}`, read(`${d}/${f}`), true);
	for (const f of ["manifest.webmanifest", "version.json", "site.config.json", "tools/package.json"]) json(f, read(f));
} finally {
	fs.rmSync(tmp, {recursive: true, force: true});
}
console.log(bad ? `${bad} wrong` : `syntax ok: ${n} programs and lists`);
process.exit(bad ? 1 : 0);
