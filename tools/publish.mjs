/* Which files does the public site need, and which are only there because GitHub Pages publishes the whole repository?
     node publish.mjs              the two lists, with sizes; exit 1 when a new file or folder is in neither
     node publish.mjs --out DIR    copies what the site needs into DIR (an empty or new folder), for a site made of these files only
   Nothing in the repository is moved or deleted. */
import fs from "fs";
import path from "path";
import {execFileSync} from "child_process";
import {fileURLToPath} from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const NEED = {
	"the app": ["index.html", "config.js", "js", "assets", "places", "vendor", "manifest.webmanifest", "sw.js", "worker.js", "version.json"],
	"the operator page": ["admin.html"],
	"pages outside the app": ["about", "parents", "teachers", "privacy", "rules", "help", "kyotsu-test", "teiki-test", "moshi"],
	"search engines, GitHub Pages": ["robots.txt", "sitemap.xml", "CNAME", "404.html", ".nojekyll"]
};
const NOT = {
	"database files (the word filter and the names of the operator functions)": ["supabase"],
	"building and testing": ["tools", "site.config.json", ".gitignore", ".github"],
	"rules and instructions for the work": ["CLAUDE.md", "DESIGN.md", "README.md", ".claude"],
	"design rules, reports, papers for the owner": ["docs"],
	"notes from the character work": ["research_notes"]
};
const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {cwd: ROOT, encoding: "utf8"})
		.split("\0")
		.filter(f => f && fs.existsSync(path.join(ROOT, f)) && !fs.lstatSync(path.join(ROOT, f)).isSymbolicLink()),
	of = names => files.filter(f => names.includes(f.split("/")[0])),
	size = fs_ => (fs_.reduce((a, f) => a + fs.statSync(path.join(ROOT, f)).size, 0) / 1024).toFixed(0) + " KB",
	need = of(Object.values(NEED).flat());
for (const [title, lists] of [["The site needs", NEED], ["The site does not need", NOT]]) {
	console.log(title + ":");
	for (const [what, names] of Object.entries(lists)) {
		const f = of(names);
		if (f.length) console.log(`  ${what}: ${names.filter(n => of([n]).length).join(", ")} — ${f.length} files, ${size(f)}`);
	}
}
const known = [...Object.values(NEED), ...Object.values(NOT)].flat(),
	odd = files.filter(f => !known.includes(f.split("/")[0]));
if (odd.length) console.log("In neither list, decide in tools/publish.mjs:", [...new Set(odd.map(f => f.split("/")[0]))].join(", "));
const i = process.argv.indexOf("--out");
if (i > 0) {
	const out = process.argv[i + 1] && path.resolve(process.argv[i + 1]);
	if (!out || out === ROOT || (fs.existsSync(out) && fs.readdirSync(out).length)) {
		console.log("--out needs a new or empty folder");
		process.exit(1);
	}
	for (const f of need) {
		fs.mkdirSync(path.dirname(path.join(out, f)), {recursive: true});
		fs.copyFileSync(path.join(ROOT, f), path.join(out, f));
	}
	console.log(`${need.length} files, ${size(need)} → ${out}`);
}
process.exit(odd.length ? 1 : 0);
