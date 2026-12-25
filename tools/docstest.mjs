/* Do README.md and docs/architecture.md still fit? Exit 1 when a file they name is gone, a schema file or a folder is not named, a part of the program (js/app/) has no row in the
   table or stands in the wrong place, or a row speaks of something that is not in its part any more.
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
	app = read("index.html");
/* every path in back ticks */
for (const [name, text] of [["README.md", readme], ["docs/architecture.md", arch], ["docs/archive/README.md", read("docs/archive/README.md")]])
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
const [, mark] = arch.match(/`(\/\* ===== picture-book UI[^`]*)`/) || [];
if (!mark || !sheet(ROOT).css.includes(mark)) bad.push("docs/architecture.md: the line that begins the look of 2026-12-24 is not in the style sheet");
for (const b of bad) console.log("WRONG:", b);
console.log(bad.length ? `${bad.length} wrong` : `README.md and docs/architecture.md fit (${rows.length} parts)`);
process.exit(bad.length ? 1 : 0);
