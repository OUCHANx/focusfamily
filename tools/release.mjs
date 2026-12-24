/* The version of the app. Run it once before the changes go to main; every open app then offers 「新しいバージョンがあります」.
     node tools/release.mjs            new version: today's date in Japan (2026.12.23, a second one on the same day 2026.12.23.2)
     node tools/release.mjs --check    change nothing; exit 1 when index.html and version.json do not agree or a file address is old
     node tools/release.mjs --check number    only the first of the two (tools/ci.mjs asks fmt.mjs for the rest)
   Written: APP_VER in index.html and version.json; then the layout, the file addresses and the policy line (tools/fmt.mjs). */
import fs from "fs";
import path from "path";
import {spawnSync} from "child_process";
import {ROOT} from "./files.mjs";
const PAGE = path.join(ROOT, "index.html"),
	NUM = path.join(ROOT, "version.json"),
	RE = /const APP_VER = "([\d.]+)";/,
	fmt = (...a) => spawnSync(process.execPath, [path.join(ROOT, "tools", "fmt.mjs"), ...a], {stdio: "inherit"}).status,
	html = fs.readFileSync(PAGE, "utf8"),
	was = html.match(RE)?.[1];
if (!was) throw new Error("APP_VER is missing in index.html");
if (process.argv[2] === "--check") {
	const v = JSON.parse(fs.readFileSync(NUM, "utf8")).v;
	if (v !== was) console.log(`version.json says ${v}, index.html ${was} (run: node tools/release.mjs)`);
	if (process.argv[3] === "number") {
		if (v === was) console.log(`version ok: ${v}`);
		process.exit(v === was ? 0 : 1);
	}
	process.exit(v !== was || fmt("--check") ? 1 : 0);
}
const day = new Date().toLocaleDateString("sv-SE", {timeZone: "Asia/Tokyo"}).replaceAll("-", "."),
	v = was === day ? day + ".2" : was.startsWith(day + ".") ? `${day}.${+was.split(".")[3] + 1}` : day;
fs.writeFileSync(PAGE, html.replace(RE, `const APP_VER = "${v}";`));
fs.writeFileSync(NUM, JSON.stringify({v}) + "\n");
console.log(`${was} -> ${v}`);
process.exit(fmt());
