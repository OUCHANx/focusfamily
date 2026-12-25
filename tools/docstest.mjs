/* Do README.md, docs/architecture.md and tools/README.md still fit? Exit 1 when a file they name is gone, a schema file or a folder is not named, a part of the program (js/app/) has no row in the
   table or stands in the wrong place, a row speaks of something that is not in its part any more, a tool stands in none of the tables of tools/README.md or in two, or the checks that GitHub runs
   (tools/ci.mjs) are not marked there.
   node docstest.mjs */
import fs from "fs";
import path from "path";
import {execFileSync} from "child_process";
import {fileURLToPath} from "url";
import {DIR, order, sheet} from "./parts.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
	read = f => fs.readFileSync(path.join(ROOT, f), "utf8"),
	bad = [];
const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], {cwd: ROOT, encoding: "utf8"}).split("\n").filter(f => f && fs.existsSync(path.join(ROOT, f))),
	readme = read("README.md"),
	arch = read("docs/architecture.md"),
	list = read("tools/README.md"),
	app = read("index.html");
/* every path in back ticks */
for (const [name, text] of [["README.md", readme], ["docs/architecture.md", arch], ["tools/README.md", list], ["docs/archive/README.md", read("docs/archive/README.md")]])
	for (const [, p] of text.matchAll(/`((?:[\w.-]+\/)*[\w.-]+(?:\/|\.(?:html|js|mjs|json|md|sql|txt|xml|webmanifest)))`/g)) if (![ROOT, path.join(ROOT, path.dirname(name))].some(d => fs.existsSync(path.join(d, p)))) bad.push(`${name} names ${p}, which does not exist`);
for (const f of files.filter(f => /^supabase\/.*\.sql$/.test(f))) if (!readme.includes("`" + f + "`")) bad.push(`README.md does not name ${f}`);
for (const d of new Set(files.filter(f => f.includes("/")).map(f => f.split("/")[0]))) if (!d.startsWith(".") && d !== "research_notes" && !readme.includes("`" + d + "/`")) bad.push(`README.md does not name the folder ${d}/`);
/* the parts of the program, in the order in which they run; what a row calls by its name stands in that part */
const rows = [...arch.matchAll(/^\| `js\/app\/([\w-]+)\.js` \| (.*) \|$/gm)],
	named = rows.map(m => m[1]),
	chain = order(app),
	all = fs.readdirSync(path.join(ROOT, DIR)).filter(f => f.endsWith(".js")).map(f => f.slice(0, -3));
for (const n of all) if (!named.includes(n)) bad.push(`docs/architecture.md: ${DIR}/${n}.js has no row in the table`);
if (named.filter(n => chain.includes(n)).join() !== chain.join()) bad.push(`docs/architecture.md: the parts do not stand in the order of the list in index.html (${named.filter((n, i) => n !== chain[i] && chain.includes(n))[0]})`);
for (const [, n, say] of rows)
	if (all.includes(n)) {
		const src = read(`${DIR}/${n}.js`);
		for (const [, w] of say.replace(/`(?:js|docs|tools|supabase)\/[^`]*`/g, "").matchAll(/`([A-Za-z_]\w*)(?:\([^`]*)?`/g)) if (!new RegExp(`\\b${w}\\b`).test(src)) bad.push(`docs/architecture.md: ${DIR}/${n}.js has no "${w}"`);
	}
/* every tool in exactly one table of tools/README.md */
const lines = [...list.matchAll(/^\| `([\w./-]+)` \| (.*) \|$/gm)].map(m => [m[1], m[2]]),
	tools = files.filter(f => /^tools\/((ui|lib)\/)?[^/]+$/.test(f) && !/\/(README\.md|package(-lock)?\.json|\.[^/]*)$/.test(f)).map(f => f.slice(6)),
	github = [...read("tools/ci.mjs").matchAll(/\["([\w-]+\.mjs)"/g)].map(m => m[1]);
for (const f of tools) {
	const n = lines.filter(([x]) => x === f).length;
	if (n !== 1) bad.push(`tools/README.md: ${f} stands in ${n || "none"} of the tables${n ? "" : ": is it a check, does it take pictures, does it write files of the app, or is it a helper?"}`);
}
for (const [f, say] of lines) {
	if (!tools.includes(f)) bad.push(`tools/README.md has a line for ${f}, which is not in tools/`);
	else if (f !== "ci.mjs" && /\bGitHub\b/.test(say) !== github.includes(f)) bad.push(`tools/README.md: ${f} ${github.includes(f) ? "is run by GitHub (tools/ci.mjs), its line does not say so" : "is not run by tools/ci.mjs, but its line speaks of GitHub"}`);
}
const [, mark] = arch.match(/`(\/\* ===== picture-book UI[^`]*)`/) || [];
if (!mark || !sheet(ROOT).css.includes(mark)) bad.push("docs/architecture.md: the line that begins the look of 2026-12-24 is not in the style sheet");
for (const b of bad) console.log("WRONG:", b);
console.log(bad.length ? `${bad.length} wrong` : `README.md, docs/architecture.md and tools/README.md fit (${rows.length} parts, ${tools.length} tools)`);
process.exit(bad.length ? 1 : 0);
