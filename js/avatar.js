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
  I("hair_curly", "hair", "くせ毛", "hair4"), I("hair_loose", "hair", "ゆるふわカール", "hair5"),
  I("hair_braids", "hair", "三つ編み", "hair6"), I("hair_wave", "hair", "ウェーブ", "hair7"),
  I("hair_curls", "hair", "もこもこ", "hair8"), I("hair_messy", "hair", "ねぐせ", "hair9"),
  I("hair_twintails", "hair", "ふたつ結び", "hair10"), I("hair_ponytail", "hair", "ポニーテール", "hair11"), I("hair_spiky", "hair", "ツンツン", "hair12"),
  I("top_sweater", "top", "ざっくりセーター", "body", {palette: ["#82945E", "#6D7D50", "#c8553d", "#e8d8b8", "#7a5aa8", "#3f6fb0"]}),
  I("bottom_pants", "bottom", "コットンパンツ", "leg", {palette: ["#D9BF98", "#4f5d86", "#5a4a3a"]}),
  I("shoes_basic", "shoes", "まるいくつ", "shoe", {palette: ["#79523D", "#3a3654", "#c8553d"]}),
  I("headwear_beret", "headwear", "ベレー帽", "beret", {unlock: {type: "akari", price: 80}}),
  I("headwear_knit", "headwear", "ニット帽", "knit", {unlock: {type: "akari", price: 120}}),
  I("headwear_straw", "headwear", "むぎわら帽子", "straw", {unlock: {type: "akari", price: 150}}),
  I("headwear_crown", "headwear", "王冠", "crown", {unlock: {type: "akari", price: 300}}),
  I("eyewear_round", "eyewear", "まるめがね", "round", {unlock: {type: "akari", price: 60}}),
  I("eyewear_star", "eyewear", "星めがね", "star", {unlock: {type: "akari", price: 180}}),
  // First Skin Collection parts (GLB parts in assets/chibi.glb; space: body = seat space, head = head centre)
  I("top_cardigan", "top", "カーディガン", "top_cardigan", {palette: ["#6D7D50", "#82945E", "#a8743e"], extras: [{part: "top_collar", space: "body", color: "#F4EFE6"}], unlock: {type: "quest"}}),
  I("top_hoodie", "top", "ねこみみパーカー", "top_hoodie", {palette: ["#F08C78", "#e8d8b8", "#7a5aa8"], extras: [{part: "top_hoodie_cat", space: "body", color: "#F4EFE6"}], unlock: {type: "quest"}}),
  I("full_space", "fullBody", "うちゅうふく", "full_space", {palette: ["#E9E2D0"], hands: "#B8C2CF", conflicts: ["slot:top", "slot:bottom"], unlock: {type: "quest"}}),
  I("bottom_shorts", "bottom", "ショートパンツ", "bottom_shorts", {palette: ["#2E2A2E", "#4f5d86"], legColor: "#F4EFE6"}),
  I("shoes_boots", "shoes", "ブーツ", "shoes_boots", {palette: ["#79523D", "#E9E2D0", "#3a3654"]}),
  I("shoes_sneakers", "shoes", "スニーカー", "shoes_sneakers", {palette: ["#F4EFE6", "#8A5A3A", "#3a3654"]}),
  I("headwear_hood_cat", "headwear", "ねこみみフード", "hood_cat", {space: "head", followTop: true, conflicts: ["slot:eyewear"]}),
  I("headwear_helmet", "headwear", "うちゅうヘルメット", "helm_space", {space: "head", palette: ["#E9E2D0"], extras: [{part: "helm_visor", space: "head", color: "#eaf6ff", alpha: .1}]}),
  I("back_bag", "back", "ななめがけバッグ", "back_bag", {palette: ["#8A5A3A"]}),
  I("back_pack", "back", "さんそパック", "back_pack", {palette: ["#B8C2CF"]}),
  I("handheld_book", "handheld", "かわの本", "hand_book", {palette: ["#7A2F3A"]}),
  I("bottom_skirt", "bottom", "プリーツスカート", "bottom_skirt", {palette: ["#F1E4CC", "#d98aa0"], legColor: "#3a3654"}),
  I("bottom_skirt_stripe", "bottom", "スカートとしましま靴下", "bottom_skirt", {palette: ["#d98aa0", "#F1E4CC"], legColor: "#2E3A6B", legPattern: {pattern: "stripe", color2: "#F4EFE6"}}),
  I("top_moonknit", "top", "月がらニット", "body", {extras: [{part: "patch_moon", space: "body", color: "#F7EBC8"}], unlock: {type: "quest"}, palette: ["#B9A6D9", "#2E3A6B"], pattern: {pattern: "stars", color2: "#F7EBC8"}}),
  I("top_pajama", "top", "星のパジャマ（上）", "body", {unlock: {type: "quest"}, palette: ["#2E3A6B"], pattern: {pattern: "stars", color2: "#F1E4CC"}}),
  I("bottom_pajama", "bottom", "星のパジャマ（下）", "leg", {unlock: {type: "quest"}, palette: ["#2E3A6B"], pattern: {pattern: "stars", color2: "#F1E4CC"}}),
  I("bottom_cargo", "bottom", "カーゴパンツ", "leg", {palette: ["#5a4a3a", "#C9B48A"], legPart: "leg_cargo"}),
  I("bottom_overall", "bottom", "オーバーオール", "bottom_overall", {palette: ["#D9A440"]}),
  I("top_varsity", "top", "スタジャン", "top_varsity", {palette: ["#2F8A86"], sleeve: "#F1E4CC", extras: [{part: "patch_star", space: "body", color: "#F1E4CC"}, {part: "top_varsity_rib", space: "body", color: "#F1E4CC"}]}),
  I("top_smock", "top", "えのぐスモック", "top_smock", {palette: ["#F1E4CC"], extras: [{part: "pin_button", space: "body", color: "#E07A5F"}, {part: "patch_a", space: "body", color: "#4f86c6"}, {part: "patch_b", space: "body", color: "#e0b050"}, {part: "patch_c", space: "body", color: "#d9688a"}]}),
  I("full_raincoat", "fullBody", "レインコート", "full_raincoat", {palette: ["#F2C230"], conflicts: ["slot:top"]}),
  I("shoes_slippers", "shoes", "くまスリッパ", "shoes_slippers", {palette: ["#E8D3B4"], extras: [{part: "slipper_face", color: "#5a3a2a"}]}),
  I("headwear_cap", "headwear", "キャップ", "headwear_cap", {space: "head", palette: ["#F2C230"]}),
  I("headwear_nightcap", "headwear", "ナイトキャップ", "headwear_nightcap", {space: "head", palette: ["#2E3A6B"], extras: [{part: "headwear_nightcap_trim", space: "head", color: "#F4EFE6"}]}),
  I("headwear_bucket", "headwear", "バケットハット", "headwear_bucket", {space: "head", palette: ["#6D7D50"], extras: [{part: "badge_leaf", space: "head", color: "#7FB069"}]}),
  I("headwear_witch", "headwear", "まほうの帽子", "headwear_witch", {space: "head", palette: ["#5A2A4A"], extras: [{part: "headwear_witch_band", space: "head", color: "#E7B84A"}]}),
  I("headwear_rainhood", "headwear", "レインフード", "headwear_rainhood", {space: "head", followTop: true}),
  I("neck_headphones", "neck", "ヘッドホン", "neck_headphones", {palette: ["#F1E4CC"]}),
  I("back_rucksack", "back", "リュック", "back_rucksack", {palette: ["#6D7D50"]}),
  I("back_cape", "back", "ケープ", "back_cape", {palette: ["#7A2F3A"], extras: [{part: "neck_ribbon", space: "body", color: "#7A2F3A"}]}),
  I("back_frogbag", "back", "カエルのバッグ", "back_frogbag", {palette: ["#7FB069"]}),
  I("handheld_brush", "handheld", "えふで", "handheld_brush", {palette: ["#a8743e"]}),
  I("faceAccessory_starpin", "faceAccessory", "星のヘアピン", "faceAccessory_starpin", {space: "head", palette: ["#E7B84A"]}),
  I("faceAccessory_earrings", "faceAccessory", "金のイヤリング", "faceAccessory_earrings", {space: "head", palette: ["#E7B84A"]}),
];
/* skins = presets: a set of item IDs + colours (Notion §4 First Skin Collection; the other 7 follow the same pattern) */
export const PRESETS = {
  bookworm: {name: "図書館の読書家", hair: {id: "hair_short", color: 1}, top: {id: "top_cardigan", color: "#6D7D50"}, bottom: {id: "bottom_pants", color: "#D9BF98"},
    shoes: {id: "shoes_basic", color: "#79523D"}, eyewear: {id: "eyewear_round", color: null}, back: {id: "back_bag", color: "#8A5A3A"}, handheld: {id: "handheld_book", color: "#7A2F3A"}},
  kitty: {name: "猫耳のくつろぎ屋", hair: {id: "hair_bob", color: 0}, top: {id: "top_hoodie", color: "#F08C78"}, bottom: {id: "bottom_shorts", color: "#2E2A2E"},
    shoes: {id: "shoes_boots", color: "#79523D"}, headwear: {id: "headwear_hood_cat", color: null}},
  moonlight: {name: "月明かりの夢想家", hair: {id: "hair_loose", color: "#3a2a22"}, top: {id: "top_moonknit", color: "#B9A6D9"}, bottom: {id: "bottom_skirt", color: "#F1E4CC"},
    shoes: {id: "shoes_boots", color: "#F4EFE6"}, faceAccessory: {id: "faceAccessory_starpin", color: "#E7B84A"}},
  campus: {name: "音楽好きのキャンパス派", hair: {id: "hair_curly", color: "#2e2420"}, top: {id: "top_varsity", color: "#2F8A86"}, bottom: {id: "bottom_cargo", color: "#C9B48A"},
    shoes: {id: "shoes_sneakers", color: "#F4EFE6"}, headwear: {id: "headwear_cap", color: "#F2C230"}, neck: {id: "neck_headphones", color: "#F1E4CC"}},
  sleepy: {name: "星を数える人", hair: {id: "hair_messy", color: "#e8e0d4"}, top: {id: "top_pajama", color: "#2E3A6B"}, bottom: {id: "bottom_pajama", color: "#2E3A6B"},
    shoes: {id: "shoes_slippers", color: "#E8D3B4"}, headwear: {id: "headwear_nightcap", color: "#2E3A6B"}},
  forest: {name: "森の探検家", hair: {id: "hair_braids", color: "#9a4a32"}, top: {id: "top_sweater", color: "#F1E4CC"}, bottom: {id: "bottom_overall", color: "#D9A440"},
    shoes: {id: "shoes_boots", color: "#79523D"}, headwear: {id: "headwear_bucket", color: "#6D7D50"}, back: {id: "back_rucksack", color: "#6D7D50"}},
  spell: {name: "魔法学の見習い", hair: {id: "hair_wave", color: "#6a3a6a"}, top: {id: "top_sweater", color: "#7A2F3A"}, bottom: {id: "bottom_skirt_stripe", color: "#d98aa0"},
    shoes: {id: "shoes_basic", color: "#3a2a22"}, headwear: {id: "headwear_witch", color: "#5A2A4A"}, back: {id: "back_cape", color: "#7A2F3A"}, handheld: {id: "handheld_book", color: "#5A2A4A"}},
  studio: {name: "絵の具のアーティスト", hair: {id: "hair_wave", color: "#e07a5f"}, top: {id: "top_smock", color: "#F1E4CC"}, bottom: {id: "bottom_shorts", color: "#8C9AAE"},
    shoes: {id: "shoes_sneakers", color: "#8A5A3A"}, headwear: {id: "headwear_beret", color: null}, handheld: {id: "handheld_brush", color: "#a8743e"},
    faceAccessory: {id: "faceAccessory_earrings", color: "#E7B84A"}},
  rainy: {name: "雨の日の散歩人", hair: {id: "hair_short", color: "#3a2a22"}, fullBody: {id: "full_raincoat", color: "#F2C230"}, bottom: {id: "bottom_shorts", color: "#3a3654"},
    shoes: {id: "shoes_boots", color: "#2F8A86"}, headwear: {id: "headwear_rainhood", color: null}, back: {id: "back_frogbag", color: "#7FB069"}},
  orbit: {name: "小さな宇宙飛行士", hair: {id: "hair_curls", color: 2}, fullBody: {id: "full_space", color: "#E9E2D0"}, shoes: {id: "shoes_boots", color: "#E9E2D0"},
    headwear: {id: "headwear_helmet", color: "#E9E2D0"}, back: {id: "back_pack", color: "#B8C2CF"}},
  /* a pair for two friends: each wears the cap in the colour of the other. The hair stays the student's own */
  pairdusk: {name: "おそろいの夕やけ", top: {id: "top_varsity", color: "#C8553D"}, bottom: {id: "bottom_pants", color: "#D9BF98"},
    shoes: {id: "shoes_sneakers", color: "#F4EFE6"}, headwear: {id: "headwear_cap", color: "#35507F"}, back: {id: "back_bag", color: "#8A5A3A"}},
  pairnight: {name: "おそろいの夜空", top: {id: "top_varsity", color: "#35507F"}, bottom: {id: "bottom_pants", color: "#D9BF98"},
    shoes: {id: "shoes_sneakers", color: "#F4EFE6"}, headwear: {id: "headwear_cap", color: "#C8553D"}, back: {id: "back_bag", color: "#8A5A3A"}},
};
/* rewards (Notion §6): skins open with study milestones; nothing is paid and basic self-expression is never locked */
export const SKIN_UNLOCK = {bookworm: {min: 0}, kitty: {min: 60}, moonlight: {min: 180}, campus: {sess: 10}, sleepy: {days: 3},
  forest: {min: 600}, studio: {sess: 25}, rainy: {days: 5}, spell: {min: 1500}, orbit: {min: 3000},
  pairdusk: {inv: 3}, pairnight: {inv: 3}};
/* st (looks() in js/day.js): {min, sess: sessions from 15 minutes on, days: days of this week, best: most days in any week, inv: invited friends who finished their first 25 minutes}. A look that needs days in a week stays open once a week had them; `have` is what this week has */
export function skinStatus(key, st) {
  const u = SKIN_UNLOCK[key] || {}, kind = ["sess", "days", "inv"].find(k => u[k] != null) || "min", need = u[kind] || 0, have = st[kind] || 0;
  return {open: Math.max(have, kind === "days" ? st.best || 0 : 0) >= need, kind, need, have, ratio: Math.min(1, need ? have/need : 1)};
}
export function applyPreset(avatar, key) {
  const p = PRESETS[key]; if (!p) return avatar;
  const a = {...normalize(avatar), top: {id: "top_sweater", color: "#82945E"}, bottom: {id: "bottom_pants", color: "#D9BF98"}, headwear: null, eyewear: null, neck: null, back: null, faceAccessory: null, handheld: null, fullBody: null};
  for (const s of SLOTS) if (p[s]) a[s] = {...p[s]};
  return a;
}
/* what the 3D code needs to dress a character: top/shoe part names, colours, extra parts */
export function outfitOf(a) {
  const full = a.fullBody && byId(a.fullBody.id), top = full || byId(a.top?.id), keepBot = full && !full.conflicts.includes("slot:bottom"), bot = (!full || keepBot) && byId(a.bottom?.id), sh = byId(a.shoes?.id);
  const topColor = (full ? a.fullBody.color : a.top?.color) || top?.palette?.[0];
  const o = {top: top?.part === "body" ? null : top?.part, cloth: topColor, pants: full && !keepBot ? topColor : a.bottom?.color, legs: full && !keepBot ? topColor : bot?.legColor || null,
    hips: bot && bot.part !== "leg" ? bot.part : null, pattern: top?.pattern || null, pantsPattern: (full && !keepBot ? top?.pattern : bot?.pattern) || null,
    legPattern: bot?.legPattern || null, hands: full?.hands || null, legPart: bot?.legPart || null, sleeve: top?.sleeve || null, shoeExtras: sh?.extras || [], hairColor: typeof a.hair?.color === "string" ? a.hair.color : null, shoe: sh?.part === "shoe" ? null : sh?.part, shoes: a.shoes?.color, extras: []};
  for (const it of [top, ...(full ? [] : [])]) for (const x of it?.extras || []) o.extras.push(x);
  for (const s of ["headwear", "neck", "back", "faceAccessory", "handheld"]) {
    const it = a[s] && byId(a[s].id); if (!it || !CATALOG_PARTS.has(it.part)) continue;
    o.extras.push({part: it.part, space: it.space || "body", color: it.followTop ? topColor : (a[s].color || it.palette?.[0] || "#ffffff")});
    for (const x of it.extras || []) o.extras.push(x);
  }
  return o;
}
const CATALOG_PARTS = new Set(CATALOG.filter(x => !["hair", "top", "bottom", "fullBody", "shoes"].includes(x.slot) && x.part && !["beret", "knit", "straw", "crown", "round", "star"].includes(x.part)).map(x => x.part));
export const byId = id => CATALOG.find(x => x.id === id) || null;
export const HAIRS = ["hair_short", "hair_bob", "hair_long", "hair_bun", "hair_curly", "hair_loose", "hair_braids", "hair_wave", "hair_curls", "hair_messy", "hair_twintails", "hair_ponytail", "hair_spiky"];   // index = GLB part hairN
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
/* v2 -> the v1 shape still read by the 3D code ({hair index, hc, skin, eyes, hat, glasses}) plus the face and body options.
   hc and skin are a palette index or, when picked freely, a "#rrggbb" string. */
const colorOf = v => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : v | 0;
export const FACE_BODY = ["eyeC", "brow", "mouth", "cheek", "ht", "bd"];
export function legacy(a) {
  const o = {hair: Math.max(0, HAIRS.indexOf(a.hair?.id)), hc: colorOf(a.hair?.color), skin: colorOf(a.skin), eyes: a.eyes | 0,
    hat: a.headwear ? byId(a.headwear.id)?.part || "" : "", glasses: a.eyewear ? byId(a.eyewear.id)?.part || "" : ""};
  for (const k of FACE_BODY) if (a[k] != null) o[k] = a[k];
  return o;
}
/* apply a v1-shaped edit (character creator) onto a v2 avatar without losing the other slots */
export function fromLegacy(v1, color, prev) {
  const a = normalize(prev, color), n = normalize(v1, color);
  a.skin = colorOf(v1.skin); a.eyes = n.eyes; a.hair = {id: HAIRS[v1.hair | 0] || HAIRS[0], color: colorOf(v1.hc)}; if (color) a.top = {...a.top, color};
  for (const k of FACE_BODY) { if (v1[k] != null) a[k] = v1[k]; else delete a[k] }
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
