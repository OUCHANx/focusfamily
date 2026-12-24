/* Are the people in assets/ whole? Every part that js/avatar.js names is there, nobody in the rooms needs the wardrobe, triangles and measures fit docs/character/model-sheet.json, old saved looks can be read.
     node peoplecheck.mjs */
import fs from "fs";
import {glbInfo} from "./pack-glb.mjs";
import * as A from "../js/avatar.js";
/* measures and triangles of a whole figure are counted from its parts */
const at = f => new URL(f, import.meta.url).pathname, S = JSON.parse(fs.readFileSync(at("../docs/character/model-sheet.json"), "utf8")), rooms = glbInfo(at("../assets/chibi.glb")).shapes, more = glbInfo(at("../assets/wardrobe.glb")).shapes, all = {...rooms, ...more};
let bad = 0;
const say = (ok, what, list = "") => { if (!ok) bad++; console.log(ok ? "ok   " : "FAIL ", what, ok ? "" : list); };
/* the parts a look needs; sleeves and legs may come from another top or skirt */
const parts = o => { const e = o.extras.map(x => x.part); return {need: [o.hairPart, "top_" + o.top, "shoe_" + o.shoe, all["skirt_" + o.bottom] ? "skirt_" + o.bottom : "hips_" + o.bottom, ...(o.legs ? ["leg_" + o.legs] : []), ...e]}; };
const words = a => { const n = A.normalize(a); return {...A.outfitOf(n), hairPart: A.byId(n.hair.id).part}; }, lost = (list, have) => list.flatMap(([k, a]) => parts(words(a)).need.filter(n => !have[n]).map(n => k + ": " + n)), free = {v: 2};
const each = A.CATALOG.map(x => [x.id, {...free, [x.slot]: {id: x.id, color: null}}]);
say(!lost(each, all).length, "everything in the catalogue has its part", lost(each, all).join(", "));
const sets = Object.keys(A.PRESETS).map(k => [k, A.applyPreset({}, k)]);
say(!lost(sets, all).length, "the ready-made looks too", lost(sets, all).join(", "));
const seen = A.CROWD.map((x, i) => ["person " + i, {...free, ...x}]);
say(!lost([["new student", {}], ...seen], rooms).length, "people in the rooms and a new student need only chibi.glb", lost(seen, rooms).join(", "));
const over = Object.entries(all).filter(([n, s]) => s.tris > (n.startsWith("far_") ? S.limits.hair : n === "head" ? S.limits.head : /^hair/.test(n) ? S.limits.hair : S.limits.part)).map(([n, s]) => n + " " + s.tris);
say(!over.length, "triangles of the parts", over.join(", "));
const count = (a, far = "") => { const o = words(a), skirt = !!all["skirt_" + o.bottom], t = n => all[far + n]?.tris || 0; return t("head") + parts(o).need.reduce((s, n) => s + t(n) * (/^(shoe|leg)_/.test(n) ? 2 : 1), 0) + 2 * (t("hand") + t("arm_" + o.top) + (o.legs ? 0 : t("leg_" + (skirt ? "sock" : o.bottom)))); };
const heavy = [...seen, ...sets].map(([k, a]) => [k, count(a), count(a, "far_")]), top = k => Math.max(...heavy.map(x => x[k]));
say(top(1) <= S.limits.figure_dressed_up && heavy.slice(0, 12).reduce((s, x) => s + x[1], 0) / 12 <= S.limits.figure, `a dressed person: ${Math.round(heavy.slice(0, 12).reduce((s, x) => s + x[1], 0) / 12)} triangles in the rooms, ${top(1)} the heaviest ready-made look`, "over the limit");
say(top(2) <= S.limits.far_figure, `far away: ${top(2)} at most`, "over the limit");
const h = Object.entries(rooms).concat(Object.entries(more)).filter(([n]) => /^hair\d/.test(n)), high = h.map(([n, s]) => [n, S.standing.head_middle - S.standing.drop + s.max[1]]);
say(h.length === S.limits.kinds_of_hair && A.HAIRS.length === h.length, `${h.length} kinds of hair, one for every name in the catalogue`);
say(high.every(([, y]) => y > S.standing.hair_top[0] && y < S.standing.hair_top[1]), "nobody is taller than the doors", high.map(x => x[0] + " " + x[1].toFixed(2)).join(", "));
const pics = [...Object.keys(A.PRESETS), "none", ...A.STARTS.map((_, i) => "start_" + (i + 1))].filter(n => !fs.existsSync(at(`../assets/skins/${n}.webp`)));
say(!pics.length, "every ready-made look and every first choice has its picture (tools/skinshots.mjs)", pics.join(", "));
const strips = [...new Set(A.CATALOG.map(x => x.slot))].filter(s => { const f = at(`../assets/wear/${s}.webp`); if (!fs.existsSync(f)) return true; const b = fs.readFileSync(f), wide = b.toString("latin1", 12, 16) === "VP8X" ? 1 + b.readUIntLE(24, 3) : 0; return wide !== 112 * A.CATALOG.filter(x => x.slot === s).length; });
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
