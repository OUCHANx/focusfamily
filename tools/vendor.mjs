/* Rebuilds /vendor: the code from other people that the app loads from its own address (three.js, the Supabase client).
     node vendor.mjs          installs the exact versions of tools/vendor/npm/package-lock.json into a temporary folder and writes /vendor again
     node vendor.mjs check    no network: every file must have the hash that vendor/HASHES.txt holds, every "three/addons/…" the app asks for must be there, and the lock files name packages of the npm registry only
   A new version: change tools/vendor/npm/package.json, run `npm install --package-lock-only --ignore-scripts` there, run this script,
   change the folder names in the import map (index.html, tools/charlab.html), worker.js and CLAUDE.md. */
import fs from "fs";
import os from "os";
import path from "path";
import crypto from "crypto";
import zlib from "zlib";
import {execFileSync} from "child_process";
import {fileURLToPath} from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url)),
	ROOT = path.join(HERE, ".."),
	OUT = path.join(ROOT, "vendor"),
	NPM = path.join(HERE, "vendor/npm"),
	{dependencies: V} = JSON.parse(fs.readFileSync(path.join(NPM, "package.json"), "utf8")),
	THREE = `three-${V.three}`,
	SUPA = `supabase-js-${V["@supabase/supabase-js"]}`;
/* the add-ons index.html, js/ and tools/charlab.html import; what they import themselves is found below */
const ADDONS = [
	"controls/OrbitControls",
	"environments/RoomEnvironment",
	"geometries/RoundedBoxGeometry",
	"libs/meshopt_decoder.module",
	"loaders/GLTFLoader",
	"modifiers/TessellateModifier",
	"postprocessing/EffectComposer",
	"postprocessing/OutputPass",
	"postprocessing/RenderPass",
	"postprocessing/ShaderPass",
	"postprocessing/UnrealBloomPass",
	"utils/BufferGeometryUtils"
];
const walk = d => fs.readdirSync(d, {withFileTypes: true}).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])),
	sha = b => crypto.createHash("sha256").update(b).digest("hex"),
	files = () => walk(OUT).map(f => path.relative(OUT, f).split(path.sep).join("/")).filter(f => f !== "HASHES.txt" && !f.endsWith(".DS_Store")).sort(),
	table = () => files().map(f => sha(fs.readFileSync(path.join(OUT, f))) + "  " + f).join("\n") + "\n";

if (process.argv[2] === "check") {
	const bad = [], want = fs.readFileSync(path.join(OUT, "HASHES.txt"), "utf8");
	if (want !== table()) bad.push("a file in /vendor is not the one this script wrote (run node vendor.mjs)");
	for (const f of ["index.html", "tools/charlab.html", ...walk(path.join(ROOT, "js")).map(f => path.relative(ROOT, f))]) {
		const text = fs.readFileSync(path.join(ROOT, f), "utf8");
		/* also the names in lists such as "postprocessing/RenderPass", which are put together with .js at run time */
		for (const m of text.matchAll(/["'](?:three\/addons\/)?((?:controls|csm|curves|effects|environments|exporters|geometries|interactive|libs|lights|lines|loaders|materials|math|misc|modifiers|objects|postprocessing|shaders|textures|utils)\/[A-Za-z_.0-9]+?)(?:\.js)?["']/g))
			if (!fs.existsSync(path.join(OUT, THREE, "addons", m[1] + ".js"))) bad.push(`${f} asks for three/addons/${m[1]}.js, which is not in /vendor (add it to ADDONS)`);
	}
	/* the tools and the bundled libraries come from the npm registry only, each package with its checksum */
	for (const f of ["tools/package-lock.json", "tools/vendor/npm/package-lock.json"])
		for (const [name, p] of Object.entries(JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")).packages))
			if (name && !(p.resolved?.startsWith("https://registry.npmjs.org/") && p.integrity)) bad.push(`${f}: ${name} does not come from registry.npmjs.org with a checksum`);
	console.log(bad.length ? bad.join("\n") : `vendor ok: ${files().length} files`);
	process.exit(bad.length ? 1 : 0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-vendor-"));
try {
	for (const f of ["package.json", "package-lock.json"]) fs.copyFileSync(path.join(NPM, f), path.join(tmp, f));
	/* npm ci takes exactly the versions of the lock file and compares each package with its checksum; no script of any package runs */
	execFileSync("npm", ["ci", "--ignore-scripts", "--no-audit", "--no-fund"], {cwd: tmp, stdio: ["ignore", "ignore", "inherit"]});
	const mod = f => path.join(tmp, "node_modules", f);
	fs.rmSync(OUT, {recursive: true, force: true});
	const put = (to, data) => {
		fs.mkdirSync(path.dirname(path.join(OUT, to)), {recursive: true});
		fs.writeFileSync(path.join(OUT, to), data);
	};
	/* three.js: its own small build, and the add-on files unchanged */
	put(`${THREE}/three.module.min.js`, fs.readFileSync(mod("three/build/three.module.min.js")));
	put(`${THREE}/LICENSE`, fs.readFileSync(mod("three/LICENSE")));
	const done = new Set(), take = f => {
		if (done.has(f)) return;
		done.add(f);
		const src = fs.readFileSync(mod("three/examples/jsm/" + f), "utf8");
		put(`${THREE}/addons/${f}`, src);
		for (const m of src.matchAll(/^(?:import|export)\b[^;]*?from\s*["'](\.[^"']+)["']/gm)) take(path.posix.join(path.posix.dirname(f), m[1]));
	};
	for (const a of ADDONS) take(a + ".js");
	/* the Supabase client and the packages it needs, as one file */
	const esbuild = mod("esbuild/bin/esbuild"), entry = path.join(tmp, "supabase.js"), meta = path.join(tmp, "meta.json"), bundle = path.join(tmp, "out.js");
	fs.writeFileSync(entry, 'export {createClient} from "@supabase/supabase-js";\n');
	execFileSync(process.execPath, [esbuild, entry, "--bundle", "--format=esm", "--platform=browser", "--target=es2020", "--minify", "--legal-comments=none", "--charset=utf8", "--log-level=warning", "--metafile=" + meta, "--outfile=" + bundle], {cwd: tmp, stdio: "inherit"});
	const used = [...new Set(Object.keys(JSON.parse(fs.readFileSync(meta, "utf8")).inputs).map(f => f.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1]).filter(Boolean))].sort(),
		pkg = n => JSON.parse(fs.readFileSync(mod(n + "/package.json"), "utf8"));
	put(`${SUPA}/supabase.js`, `/* ${used.map(n => n + " " + pkg(n).version).join(", ")}; licences in LICENSE; made by tools/vendor.mjs */\n` + fs.readFileSync(bundle, "utf8"));
	put(`${SUPA}/LICENSE`, used.map(n => {
		const f = fs.readdirSync(mod(n)).find(x => /^licen[cs]e/i.test(x)), p = pkg(n);
		return `===== ${n} ${p.version} (${p.license}) =====\n\n` + (f ? fs.readFileSync(mod(n + "/" + f), "utf8").trim() : `Licence named in its package.json: ${p.license}. Source: ${p.repository?.url || p.homepage}`) + "\n";
	}).join("\n"));
	fs.writeFileSync(path.join(OUT, "HASHES.txt"), table());
	for (const f of files()) {
		const b = fs.readFileSync(path.join(OUT, f));
		console.log(sha(b).slice(0, 16), (b.length / 1000).toFixed(1).padStart(7) + " kB", (zlib.gzipSync(b).length / 1000).toFixed(1).padStart(6) + " kB gzip ", f);
	}
} finally {
	fs.rmSync(tmp, {recursive: true, force: true});
}
