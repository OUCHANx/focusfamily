/* Do README.md and docs/architecture.md still fit? Exit 1 when a file they name is gone, a schema file or a folder is not named, or a landmark of index.html has moved away.
   node docstest.mjs */
import fs from "fs";
import path from "path";
import {execFileSync} from "child_process";
import {fileURLToPath} from "url";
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
/* the landmarks, in the order of the file */
let at = 0;
const marks = [...arch.matchAll(/^\| `([^`]+)` \|/gm)].map(m => m[1]).filter(m => !/^[\w./-]+\.\w+$/.test(m) && m !== "supabase/");
for (const m of marks) {
	const i = app.indexOf("\n" + m);
	if (i < 0) bad.push(`docs/architecture.md: index.html has no line that begins with "${m}"`);
	else if (i < at) bad.push(`docs/architecture.md: "${m}" now stands before the section above it`);
	else at = i;
}
for (const b of bad) console.log("WRONG:", b);
console.log(bad.length ? `${bad.length} wrong` : `README.md and docs/architecture.md fit (${marks.length} landmarks)`);
process.exit(bad.length ? 1 : 0);
