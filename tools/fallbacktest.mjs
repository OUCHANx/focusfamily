/* What happens when a 3D file cannot be loaded: the app must still start, show a town whose buildings can be entered and let the student into a room.
   node fallbacktest.mjs [part of a name]     pictures in tools/shots/fallback/ */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import {ready} from "./lib/app.mjs";
import * as T from "./scenes.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, "shots", "fallback"), wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, {recursive: true});
/* the near shapes of everything that can be worn, one file each */
const WORN = fs.readdirSync(path.join(HERE, "../assets/folk"));
/* name: [files that fail, files that must be asked for, files that must not be asked for before a room opens, what I wear, where the line goes, the browser runs no WebAssembly] */
const CASES = {
	/* I wear hair0: its shape comes, the one of a hair that nobody near has does not */
	"nothing-fails": [[], ["folk.glb", "hair0.glb", "plaza.glb", "houses.glb", "library.glb"], ["hair1.glb", "town.glb"]],
	"new-town-and-people-fail": [["plaza.glb", "folk.glb"], ["town.glb"], []],
	/* the clothes do not come: everybody is drawn as from afar, me too */
	"clothes-fail": [WORN, ["folk.glb", "hair0.glb"], ["town.glb"]],
	"library-fails": [["library.glb"], ["town.glb"], []],
	"rooms-fail": [["props.glb", "kaykit.glb", "kit.glb"], [], ["town.glb"]],
	"everything-fails": [["plaza.glb", "folk.glb", "library.glb", "houses.glb", "props.glb", "kaykit.glb", "kit.glb", "town.glb", ...WORN], [], []],
	/* I wear something whose shape is not made yet: then something else stands in */
	"clothes-not-made": [[], ["folk.glb"], ["town.glb"], {hair: 6, hc: 0, skin: 0, hat: "beret", glasses: "round"}],
	/* the line goes while the houses are on their way (the program is here by then), and nothing at all arrives after that: the plain village stands there.
	   For the way into the room it is back */
	"the-line-goes": [[], ["houses.glb"], [], null, "houses.glb"],
	/* the line goes some seconds after the town stands: the first room opens all the same */
	"the-line-goes-in-town": [[], [], [], null, "town"],
	/* Chrome 92 to 96 with the policy line of the page: nothing packed can be opened, so nothing of it is loaded (only folk.glb: a line in the head of the page asks for it) */
	"no-webassembly": [[], [], ["plaza.glb", "houses.glb", "library.glb", "town.glb", ...WORN], null, "", true]
};
const plain = () => {
	const no = function () { throw new WebAssembly.CompileError("Wasm code generation disallowed by embedder"); };
	Object.assign(WebAssembly, {Module: no, instantiate: async () => no(), compile: async () => no(), instantiateStreaming: async () => no()});
};
const b = await T.launch(), {default: sharp} = await import("sharp");
let bad = 0;
for (const [name, [fail, must, never, look, cut, old]] of Object.entries(CASES)) {
	if (process.argv[2] && !name.includes(process.argv[2])) continue;
	let gone = false, armed = cut;
	const asked = [], note = f => { if (f.endsWith(".glb")) asked.push(f); return f; }, last = u => u.split("/").pop();
	/* no line is no answer at all: a "not found" would lie in the browser's own store afterwards */
	const line = async (q, s, u) => { if (armed && last(u) === armed) { armed = ""; await wait(4000); gone = true; } if (!gone) return false; note(last(u)); q.socket.destroy(); return true; };
	const srv = T.serve(path.resolve(HERE, ".."), {block: u => fail.includes(note(last(u))), on: line});
	const ctx = await b.newContext({viewport: {width: 1000, height: 700}, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", bypassCSP: true /* serve() writes into the page */}), problems = [];
	await ctx.addInitScript(T.freezeInit, {scene: "town", look: look || {hair: 0, hc: 0, skin: 0}, sessions: true, at: 12});
	if (old) await ctx.addInitScript(plain);
	const p = await ctx.newPage(); p.on("pageerror", e => problems.push("error: " + e.message));
	await p.goto(`http://127.0.0.1:${srv.port}/index.html#room`);
	const stands = what => ready(p, what).catch(e => problems.push(e.message));
	const picture = async k => {
		await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); window.__jump(); window.__app.Map3D.update?.(); });
		await wait(1500);
		const f = path.join(OUT, name + "-" + k + ".png"); await p.locator("#stage canvas").first().screenshot({path: f});
		const st = (await sharp(f).stats()).channels; if (Math.max(...st.map(c => c.stdev)) < 12) problems.push(k + " is an empty picture");
		/* noon: the town is bright, also the plain village that stands in */
		const light = st.slice(0, 3).reduce((a, c) => a + c.mean, 0) / 3; if (k === "town" && light < 130) problems.push(`the town is dark at noon (${light.toFixed(0)} of 255)`);
	};
	await stands("town");
	for (const f of must) if (!asked.includes(f)) problems.push(f + " was not asked for");
	for (const f of never) if (asked.includes(f)) problems.push(f + " was loaded without need");
	for (const f of new Set(asked)) if (!cut && !fail.includes(f) && asked.filter(x => x === f).length > 1) problems.push(f + " was loaded twice");
	const tags = await p.evaluate(() => [...document.querySelectorAll('#tags .tag[data-k^="m:"]')].length);
	if (tags < 5) problems.push("only " + tags + " buildings in view have a tag");
	await picture("town");
	if (cut === "town") await wait(9000);
	gone = cut === "town";
	await p.evaluate(() => document.getElementById("placeChip").click()); await wait(400);
	await p.evaluate(() => document.querySelector('#places button[data-k="m:cafe"]').click()); await wait(400);
	await p.evaluate(() => document.querySelector("#bcard .go").click());
	await stands("room:cafe"); await picture("room");
	if (await p.evaluate(() => window.__app.P.city)) problems.push("the room did not open");
	console.log(problems.length ? "FAIL" : "PASS", name, problems.join("; "));
	if (problems.length) bad++;
	await ctx.close(); srv.close();
}
await b.close();
process.exit(bad ? 1 : 0);
