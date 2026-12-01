/* Focusfamily modular avatar (client spec "キャラクターデザイン・着せ替え仕様 v1.0", §5).
   The avatar is saved as item IDs + colours with a version, so new items never need a migration:
     {v: 2, skin, eyes, hair: {id, color}, top: {id, color}, bottom: {id, color}, fullBody: {id, color} | null,
      shoes: {id, color}, headwear, eyewear, neck, back, faceAccessory, handheld}  (accessories: {id, color} | null)
   Version 1 avatars ({hair: 0..3, hc, skin, eyes, hat, glasses} + prefs.color) are converted on read and
   legacy() gives the old shape back to code that still reads it. Japanese names only (app runs in Japanese). */

export const AVATAR_V = 2;
export const SLOTS = ["hair", "top", "bottom", "fullBody", "shoes", "headwear", "eyewear", "neck", "back", "faceAccessory", "handheld"];
export const SLOT_NAMES = {hair: "髪型", top: "トップス", bottom: "ボトムス", fullBody: "全身", shoes: "くつ", headwear: "ぼうし", eyewear: "めがね",
  neck: "首まわり", back: "背中", faceAccessory: "顔まわり", handheld: "手に持つもの"};

/* item: {id, slot, name, part (GLB part or wear key), hide[] (body parts to hide), conflicts[] (item ids or "slot:x"),
          palette[] (colour choices; first is the default), unlock {type: "free" | "akari" | "coins" | "quest", price}} */
const I = (id, slot, name, part, o = {}) => ({id, slot, name, part, hide: [], conflicts: [], palette: [], unlock: {type: "free"}, ...o});
export const CATALOG = [
  I("hair_short", "hair", "ショート", "hair0"), I("hair_bob", "hair", "ボブ", "hair1"), I("hair_long", "hair", "ロング", "hair2"), I("hair_bun", "hair", "おだんご", "hair3"),
  I("top_sweater", "top", "ざっくりセーター", "body", {palette: ["#82945E", "#6D7D50", "#c8553d", "#e8d8b8", "#7a5aa8", "#3f6fb0"]}),
  I("bottom_pants", "bottom", "コットンパンツ", "leg", {palette: ["#D9BF98", "#4f5d86", "#5a4a3a"]}),
  I("shoes_basic", "shoes", "まるいくつ", "shoe", {palette: ["#79523D", "#3a3654", "#c8553d"]}),
  I("headwear_beret", "headwear", "ベレー帽", "beret", {unlock: {type: "akari", price: 80}}),
  I("headwear_knit", "headwear", "ニット帽", "knit", {unlock: {type: "akari", price: 120}}),
  I("headwear_straw", "headwear", "むぎわら帽子", "straw", {unlock: {type: "akari", price: 150}}),
  I("headwear_crown", "headwear", "王冠", "crown", {unlock: {type: "coins", price: 50}}),
  I("eyewear_round", "eyewear", "まるめがね", "round", {unlock: {type: "akari", price: 60}}),
  I("eyewear_star", "eyewear", "星めがね", "star", {unlock: {type: "coins", price: 30}}),
];
export const byId = id => CATALOG.find(x => x.id === id) || null;
const HAIRS = ["hair_short", "hair_bob", "hair_long", "hair_bun"];
const DEFAULTS = {hair: {id: "hair_short", color: 0}, top: {id: "top_sweater", color: "#82945E"}, bottom: {id: "bottom_pants", color: "#D9BF98"},
  fullBody: null, shoes: {id: "shoes_basic", color: "#79523D"}, headwear: null, eyewear: null, neck: null, back: null, faceAccessory: null, handheld: null};

const clone = o => JSON.parse(JSON.stringify(o));
/* any saved shape (v1, v2, missing) -> a complete v2 avatar */
export function normalize(raw, legacyColor) {
  if (raw && raw.v === AVATAR_V) {
    const a = {...clone(DEFAULTS), skin: 0, eyes: 0, ...clone(raw)};
    for (const s of SLOTS) if (a[s] && !byId(a[s].id)) a[s] = clone(DEFAULTS[s]);   // unknown/removed item -> default
    return a;
  }
  const r = raw || {}, a = {v: AVATAR_V, skin: r.skin | 0, eyes: r.eyes | 0, ...clone(DEFAULTS)};
  a.hair = {id: HAIRS[(r.hair | 0) % 4], color: r.hc | 0};
  if (legacyColor) a.top.color = legacyColor;
  if (r.hat) a.headwear = {id: "headwear_" + r.hat, color: null};
  if (r.glasses) a.eyewear = {id: "eyewear_" + r.glasses, color: null};
  return a;
}
/* v2 -> the v1 shape still read by the 3D code ({hair index, hc, skin, eyes, hat, glasses}) */
export function legacy(a) {
  return {hair: Math.max(0, HAIRS.indexOf(a.hair?.id)), hc: a.hair?.color | 0, skin: a.skin | 0, eyes: a.eyes | 0,
    hat: a.headwear ? byId(a.headwear.id)?.part || "" : "", glasses: a.eyewear ? byId(a.eyewear.id)?.part || "" : ""};
}
/* apply a v1-shaped edit (character creator) onto a v2 avatar without losing the other slots */
export function fromLegacy(v1, color, prev) {
  const a = normalize(prev, color), n = normalize(v1, color);
  a.skin = n.skin; a.eyes = n.eyes; a.hair = n.hair; if (color) a.top = {...a.top, color};
  a.headwear = n.headwear; a.eyewear = n.eyewear; return a;
}
/* equip an item (or clear a slot with id null), honouring conflicts and fullBody exclusivity; returns a new avatar */
export function equip(avatar, slot, id, color) {
  const a = clone(avatar);
  if (!id) { a[slot] = slot === "hair" || slot === "top" || slot === "bottom" || slot === "shoes" ? a[slot] : null; return a }
  const it = byId(id); if (!it || it.slot !== slot) return a;
  a[slot] = {id, color: color ?? a[slot]?.color ?? it.palette[0] ?? null};
  if (slot === "fullBody") a._hiddenTopBottom = true;
  if (slot === "top" || slot === "bottom") { a.fullBody = null; delete a._hiddenTopBottom }
  for (const s of SLOTS) {
    const other = a[s] && byId(a[s].id); if (!other || s === slot) continue;
    if (it.conflicts.includes(other.id) || other.conflicts.includes(id) || it.conflicts.includes("slot:" + s)) a[s] = null;
  }
  return a;
}
/* body parts the current outfit hides (e.g. a hood hides the outer hair) */
export const hiddenParts = a => SLOTS.flatMap(s => (a[s] && byId(a[s].id)?.hide) || []);
export const colors = a => ({cloth: a.top?.color, pants: a.bottom?.color, shoes: a.shoes?.color});
