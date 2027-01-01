/* Are the people whole? Everything js/avatar.js can dress somebody in has its own part, near and far, inside the limits of docs/character/model-sheet.json; nobody is too heavy;
   the pictures of the closet and of the first choice are there; looks saved by older versions of the app can be read.
     node peoplecheck.mjs */
import fs from "fs";
import zlib from "zlib";
import * as A from "../js/avatar.js";
const at = f => new URL(f, import.meta.url).pathname,
	S = JSON.parse(fs.readFileSync(at("../docs/character/model-sheet.json"), "utf8")),
	L = S.limits;
let bad = 0;
const say = (ok, what, list = "") => {
	if (!ok) bad++;
	console.log(ok ? "ok   " : "FAIL ", what, ok ? "" : list);
};
/* names, triangles, words and height of the shapes in a packed file */
function shapes(file) {
	const z = fs.readFileSync(file),
		b = z[0] === 0x1f ? zlib.gunzipSync(z) : z,
		j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()),
		r = {};
	for (const n of j.nodes) if (n.mesh != null) r[n.name] = {tris: j.meshes[n.mesh].primitives.reduce((s, p) => s + j.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0), words: n.extras || {}};
	return r;
}
const first = shapes(at("../assets/folk.glb")),
	near = Object.fromEntries(
		fs
			.readdirSync(at("../assets/folk"))
			.filter(f => f.endsWith(".glb"))
			.map(f => [f.slice(0, -4), {...Object.values(shapes(at("../assets/folk/" + f)))[0], bytes: fs.statSync(at("../assets/folk/" + f)).size}])
	),
	N = n => near[n] || first[n],
	F = n => first["far_" + n] || first[n];
/* the parts of a look, by the same names as piecesOf in js/chibi.js, but without a stand-in. The hands are made of numbers (js/people/hands.js) */
const ALIAS = {neck_headphones: "neck_phones", top_jacket: "top_varsity"},
	HANDS = {tris: 988},
	SKIRT = /^(pleat|plain|skirt)/;
const parts = o => [
	"head",
	o.hairPart,
	ALIAS["top_" + o.top] || "top_" + o.top,
	SKIRT.test(o.bottom) ? "skirt_" + o.bottom : o.bottom === "pants" ? "pants" : "pants_" + o.bottom,
	...(SKIRT.test(o.bottom) || o.bottom === "shorts" ? [o.legs ? "legs_" + o.legs : "legs"] : []),
	"shoe_" + o.shoe,
	...o.extras.map(e => ALIAS[e.part] || e.part)
];
const words = a => {
		const n = A.normalize(a);
		return {bottom: "pants", ...A.outfitOf(n), hairPart: A.byId(n.hair.id).part};
	},
	lost = list => [...new Set(list.flatMap(([, a]) => parts(words(a)).filter(n => !(N(n) && F(n)))))],
	free = {v: 2};
const each = A.CATALOG.map(x => [x.id, {...free, [x.slot]: {id: x.id, color: null}}]),
	sets = Object.keys(A.PRESETS).map(k => [k, A.applyPreset({}, k)]),
	seen = A.CROWD.map((x, i) => ["person " + i, {...free, ...x}]);
for (const [what, list] of [["everything in the catalogue has its own part, near and far", each], ["the ready-made looks too", sets], ["and the people in the rooms", seen]]) say(!lost(list).length, what, lost(list).join(", "));
/* limits: the first line that fits the name */
const limit = n => Object.entries(L.near).find(([k]) => new RegExp("^(" + k + ")").test(n))[1];
const over = Object.entries(near).filter(([n, s]) => s.tris > limit(n)[0] || s.bytes > limit(n)[2] * 1000).map(([n, s]) => `${n} ${s.tris} triangles, ${Math.round(s.bytes / 100) / 10} kB`),
	farOver = Object.entries(first).filter(([n, s]) => n.startsWith("far_") && s.tris > limit(n.slice(4))[1]).map(([n, s]) => n + " " + s.tris);
say(!over.length, "near parts: triangles and weight", over.join(", "));
say(!farOver.length, "parts far away: triangles", farOver.join(", "));
const count = (a, f) => ["hands", ...parts(words(a))].reduce((s, n) => s + ((n === "hands" && f === N ? HANDS : f(n))?.tris || 0), 0),
	most = (list, f) => list.map(([k, a]) => [count(a, f), k]).sort((a, b) => b[0] - a[0])[0];
{
	const [n, who] = most(seen, N), [d, dressed] = most(sets, N), [f, farthest] = most([...seen, ...sets], F);
	say(n <= L.figure, `near, in the rooms: ${n} triangles at most (${who})`, "over " + L.figure);
	say(d <= L.figure_dressed_up, `the heaviest ready-made look: ${d} (${dressed})`, "over " + L.figure_dressed_up);
	say(f <= L.far_figure, `far away: ${f} at most (${farthest})`, "over " + L.far_figure);
}
const hairs = Object.keys(near).filter(n => /^hair\d+$/.test(n));
say(hairs.length === L.kinds_of_hair && A.HAIRS.length === hairs.length, `${hairs.length} kinds of hair, one for every name in the catalogue`);
const pics = [...Object.keys(A.PRESETS), "none", ...A.STARTS.flatMap((_, i) => ["start_" + (i + 1), "me_" + (i + 1)])].filter(n => !fs.existsSync(at(`../assets/skins/${n}.webp`)));
say(!pics.length, "every ready-made look and every first choice has its picture (tools/skinshots.mjs)", pics.join(", "));
const strips = [...new Set(A.CATALOG.map(x => x.slot)), "face"].filter(s => {
	const f = at(`../assets/wear/${s}.webp`);
	if (!fs.existsSync(f)) return true;
	const b = fs.readFileSync(f),
		wide = b.toString("latin1", 12, 16) === "VP8X" ? 1 + b.readUIntLE(24, 3) : 0;
	return wide && wide !== (s === "face" ? Object.values(A.FACE_PICS).reduce((a, b) => a + b) : A.CATALOG.filter(x => x.slot === s).length) * 112;
});
say(!strips.length, "the strips of pictures in the closet hold as many things as the catalogue", strips.join(", "));
/* looks from every version of the app */
const old = [undefined, {}, {hair: 2, hc: 5, skin: 3, eyes: 3, hat: "straw", glasses: "round"}, {v: 2, hair: {id: "hair_gone", color: 1}, top: {id: "top_gone", color: "#123456"}}, {v: 2, preset: "kitty", skin: 8, eyes: 2, hair: {id: "hair_long", color: "#aa3366"}, top: {id: "top_sweater", color: "#82945e"}, bottom: {id: "bottom_pants", color: "#112233"}}].map(x => A.normalize(x));
say(old.every(a => A.byId(a.hair.id) && A.byId(a.top.id) && A.byId(a.bottom.id) && A.byId(a.shoes.id)), "looks saved by older versions can be worn");
/* colours that the closet of 2026 saved without being asked are renewed, those that a student chose stay */
const worn = (slot, id, color, preset = "") => A.normalize({v: 2, preset, [slot]: {id, color}})[slot].color, HATS = ["beret", "knit", "straw", "crown"].map(h => "headwear_" + h);
say(HATS.every(h => ["#F2C230", "#2E3A6B", "#E9E2D0"].every(c => worn("headwear", h, c) === null)) && worn("headwear", "headwear_beret", "#4a5a9a") === "#4a5a9a", "a hat does not take the colour of the hat worn before it; a chosen one stays");
say(worn("shoes", "shoes_boots", "#E9E2D0") === "#E9E2D0" && worn("shoes", "shoes_sneakers", "#8A5A3A") === "#8A5A3A" && worn("bottom", "bottom_cargo", "#C9B48A") === "#C9B48A" && worn("shoes", "shoes_boots", "#79523D") === null, "second colours chosen in the old closet stay, the colour a thing came with is renewed");
say(old[2].hair.id === "hair_long" && old[2].eyes === 3 && old[2].headwear.id === "headwear_straw" && old[4].bottom.color === "#112233" && old[4].hair.color === "#aa3366", "and keep what was chosen");
console.log(bad ? bad + " wrong" : "the people are whole");
process.exit(bad ? 1 : 0);
