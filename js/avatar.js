/* Focusfamily — what a person wears: the catalogue, the ready-made looks, saving and reading.
   An avatar is saved as item ids + colours with a version, so new items never need a migration:
     {v: 2, skin, eyes, hair: {id, color}, top: {id, color}, bottom: {id, color}, fullBody: {id, color} | null, shoes: {id, color},
      headwear, eyewear, neck, back, faceAccessory, handheld ({id, color} | null), eyeC, brow, mouth, cheek, ht, bd, preset}
   color null = the first colour of the item. Ids and `part` never change (`part` is what the shop writes down as bought); how a thing looks stands in `wear`:
   words of PLAIN in js/chibi.js, whose names are parts of assets/folk.glb (tools/pack-folk.mjs). Version 1 ({hair: 0..3, hc, hat, glasses}) is read by normalize(). Japanese names only. */

export const AVATAR_V = 2;
export const SLOTS = ["hair", "top", "bottom", "fullBody", "shoes", "headwear", "eyewear", "neck", "back", "faceAccessory", "handheld"];
export const SLOT_NAMES = {
	hair: "髪型",
	top: "トップス",
	bottom: "ボトムス",
	fullBody: "全身",
	shoes: "靴",
	headwear: "帽子",
	eyewear: "めがね",
	neck: "首まわり",
	back: "背中",
	faceAccessory: "顔まわり",
	handheld: "手に持つもの"
};
/* the colours by number, as they are saved; a number keeps its meaning (2 = black) for ever, only the tone follows the light of the app */
export const SKINS = ["#f9d3b4", "#eebb94", "#dda074", "#b97a58", "#ffe0cb", "#ffe6d6", "#cb8a62", "#a8694a", "#7d4a37", "#603c2e"];
export const HAIR_COLS = ["#3d2a28", "#5b3324", "#2b2a3c", "#7a4630", "#9c5434", "#e6bb68", "#b5523a", "#2e3560", "#e4dfe8", "#f3a0bb", "#5f8fdc", "#79b06a"];
/* without a choice of its own the eye takes a colour that goes with the hair: warm brown under brown, blue under dark blue and silver, plum under rose. Dark skin: hazel, on it the others would shine like lamps. skin: its number, or its own colour. hex -> hex */
export function eyeFor(hair, skin = 0) {
	const [r, g, b] = [1, 3, 5].map(i => parseInt(String(typeof skin === "string" ? skin : SKINS[skin] || SKINS[0]).slice(i, i + 2), 16));
	if (r * 0.3 + g * 0.59 + b * 0.11 < 160) return "#7a4a2a";
	const [h, s] = hueOf(hair);
	return s < 0.2 || (h > 0.5 && h < 0.72) ? "#4a72c4" : h > 0.8 || h < 0.01 ? "#b2527e" : "#a8622f";
}
/* hue 0..1 and how much colour there is */
const hueOf = c => {
	const [r, g, b] = [1, 3, 5].map(i => parseInt(String(c).slice(i, i + 2), 16) / 255),
		hi = Math.max(r, g, b),
		lo = Math.min(r, g, b),
		d = hi - lo;
	return [d ? ((hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) / 6 : 0, d ? d / (1 - Math.abs(hi + lo - 1) || 1) : 0];
};
/* for おまかせ: may this eye (null = the one that goes with the hair) stand beside this hair? Brown goes with brown; pink, blue or green hair never gets an eye of its own colour */
export function eyesApart(hair, eye, skin) {
	const [h, s] = hueOf(hair),
		far = Math.abs(h - hueOf(eye || eyeFor(hair, skin))[0]);
	return s < 0.2 || (h > 0.01 && h < 0.16) || Math.min(far, 1 - far) > 0.13;
}
/* for おまかせ: hair (id) and colour (number) that chance never puts together, because everybody would see a figure of another work in them. Whoever wants that chooses it freely */
const KNOWN = {hair_spiky: [5, 8, 9], hair_messy: [5, 8, 9], hair_twintails: [5, 10], hair_curly: [11], hair_curls: [11]};
export const byChance = (hair, hc) => !KNOWN[hair]?.includes(hc);
/* first number = saved value: 0 to 3 are older than the names */
/* the order in which they are shown; the numbers are saved with the avatar. Names: eyesN in js/app/words.js */
export const EYES = [0, 1, 4, 2, 3, 5];
/* what assets/wear/face.webp shows, from left to right: how many choices each of these has, by their saved numbers (tools/skinshots.mjs wear_face) */
export const FACE_PICS = {eyes: 6, brow: 3, mouth: 3, cheek: 4, ht: 3, bd: 3};

const FREE = {type: "free"},
	QUEST = {type: "quest"},
	akari = price => ({type: "akari", price}),
	I = (id, slot, name, part, o = {}) => ({id, slot, name, part, conflicts: [], palette: [], unlock: FREE, wear: {}, ...o}),
	hair = (id, name, n, tie) => I("hair_" + id, "hair", name, "hair" + n, tie ? {wear: {extras: [tie]}} : {});
const NAVY = "#3b4678",
	MILK = "#fbf7ef",
	PINK = "#ff9fba",
	RED = "#e4475c",
	SUN = "#ffc94f",
	SKY = "#5f9be8",
	MINT = "#6cc7b0",
	LILAC = "#c3b0f0",
	INK = "#2f3140",
	/* trousers are never a warm beige: bare legs from a few steps away. This one is stone, and nearly grey */
	STONE = "#ccc0b0",
	KHAKI = "#b7a97f",
	GREY = "#9aa3bd",
	WOOD = "#8a5136";
/* wear: words for the whole person; more: [colour of the thing itself comes from the palette] second and third colour of a thing that is put on */
export const CATALOG = [
	hair("short", "ショート", 0),
	hair("bob", "ボブ", 1),
	hair("long", "ロング", 2),
	hair("bun", "おだんご", 3),
	hair("curly", "くせ毛", 4),
	hair("loose", "ゆるふわカール", 5),
	hair("braids", "三つ編み", 6, {part: "pin_beads", col: "#ffd35c", acc: "#ff9fba"}),
	hair("wave", "ウェーブ", 7),
	hair("curls", "もこもこ", 8),
	hair("messy", "ねぐせ", 9),
	hair("twintails", "ふたつ結び", 10, {part: "pin_bows", col: "#8d7bf0"}),
	hair("ponytail", "ポニーテール", 11, {part: "pin_scrunchie", col: "#5f9be8", acc: "#fffdf8"}),
	hair("spiky", "ツンツン", 12),
	hair("center", "センターパート", 13),
	hair("wolf", "ウルフ", 14),
	hair("halfup", "ハーフアップ", 15, {part: "pin_halfbow", col: "#3f5fa8", acc: "#fffdf8"}),
	/* tops: school clothes and plain ones first, free from the start */
	I("top_blazer", "top", "制服ブレザー", "top_blazer", {palette: [NAVY, "#5b4a45", "#7f8bb0", INK], wear: {top: "blazer", acc: "#d3303c", extras: [{part: "neck_ribbon", col: "#16a39a"}]}}),
	I("top_blazer_tie", "top", "ブレザーとネクタイ", "top_blazer", {palette: [NAVY, INK, "#5b4a45", "#7f8bb0"], wear: {top: "blazer", acc: "#4a78c8", extras: [{part: "neck_tie", col: "#4a78c8", acc: "#fffdf8"}]}}),
	I("top_vest", "top", "ニットベスト", "top_vest", {palette: ["#f5f0e3", NAVY, "#9db4dc", "#8a5a66"], wear: {top: "vest", arms: "#ffffff", acc: RED, acc2: NAVY}}),
	I("top_gakuran", "top", "学ラン", "top_gakuran", {palette: ["#2c2d3d", NAVY], wear: {top: "gakuran", acc: SUN, acc2: "#fffdf8"}}),
	I("top_sailor", "top", "セーラー服", "top_sailor", {palette: ["#fdfbf6", NAVY, "#9db4dc"], wear: {top: "sailor", acc: RED, acc2: NAVY}}),
	I("top_plain", "top", "シンプルパーカー", "top_plain", {palette: ["#8f98b3", INK, "#ece6da", "#5b7a6c"], wear: {top: "plain", acc: "#ffffff"}}),
	I("top_tshirt", "top", "シンプルTシャツ", "top_tshirt", {palette: [MILK, INK, "#8fb3d9", "#7fa08c"], wear: {top: "tee", acc: GREY}}),
	I("top_street", "top", "くろのジャケット", "top_street", {palette: ["#2f3140", "#7d8398", "#4c5a4c"], wear: {top: "street", acc: "#ffffff", acc2: "#aab2c8"}}),
	I("top_jersey", "top", "ジャージ", "top_jersey", {palette: ["#3d6fc4", RED, INK, "#3f9a7c"], wear: {top: "track", acc: "#ffffff", acc2: SUN}}),
	I("top_duffle", "top", "ダッフルコート", "top_duffle", {palette: ["#cca056", NAVY, "#b8404a", "#eeeae2"], wear: {top: "duffle", acc: "#fff3dc", acc2: RED}}),
	I("top_sweater", "top", "ざっくりセーター", "body", {palette: ["#f5f0e3", "#7fa3e0", "#e4584f", "#7fb38a", LILAC, NAVY], wear: {top: "sweater", acc: "#a9744a", acc2: NAVY}}),
	I("top_cable", "top", "ケーブルニット", "top_cable", {palette: ["#8fb8e8", "#f3b8ca", "#f5f0e3", "#6aa58c"], wear: {top: "knit", acc: "#fffdf8", acc2: NAVY}}),
	I("top_starhoodie", "top", "星のパーカー", "top_starhoodie", {palette: ["#ffd35c", "#7fc9c0", "#ee88a6", INK], wear: {top: "hoodie", acc: "#ffffff", acc2: "#fffdf8"}}),
	I("top_varsity", "top", "スタジャン", "top_varsity", {palette: ["#2f7fd6", "#2f9a8c", RED, INK, "#3f6f9f"], wear: {top: "jacket", arms: "#fbf8f1", acc: SUN, acc2: "#ffffff"}}),
	I("top_smock", "top", "えのぐスモック", "top_smock", {palette: ["#f9f5ec", "#a9cdea", "#f9c7d5"], wear: {top: "smock", acc: "#ff7f6a", acc2: "#4f96e0"}}),
	I("top_cardigan", "top", "カーディガン", "top_cardigan", {palette: ["#f0b84e", "#8cb98c", "#e78fb0", NAVY], wear: {top: "cardigan", acc: "#fffdf8", acc2: WOOD}, unlock: QUEST}),
	I("top_hoodie", "top", "ねこみみパーカー", "top_hoodie", {palette: [LILAC, PINK, "#ffe48e", INK], wear: {top: "cathoodie", acc: "#ff8fb0", acc2: "#fffdf8"}, unlock: QUEST}),
	I("top_moonknit", "top", "月がらニット", "body", {palette: ["#8f86d8", NAVY, "#f0b9cd"], wear: {top: "moonknit", acc: "#ffe08a", acc2: "#fffdf8"}, unlock: QUEST}),
	I("top_pajama", "top", "星のパジャマ（上）", "body", {palette: ["#6f8fe0", "#f0a8c0", "#8a7fd0"], wear: {top: "pajama", acc: "#ffe08a", acc2: "#fffdf8"}, unlock: QUEST}),
	/* bottoms */
	I("bottom_pants", "bottom", "コットンパンツ", "leg", {palette: [STONE, NAVY, "#7a86a8", INK, "#9c9c5e"], wear: {bottom: "pants"}}),
	I("bottom_slacks", "bottom", "制服スラックス", "leg", {palette: ["#5a6284", "#3a3f5c", "#8d94ab"], wear: {bottom: "slacks"}}),
	I("bottom_denim", "bottom", "デニム", "bottom_denim", {palette: ["#5f86bf", "#3f5788", "#a9c3e4"], wear: {bottom: "denim", bottomAcc: "#f0b45c"}}),
	I("bottom_cargo", "bottom", "カーゴパンツ", "leg", {palette: [KHAKI, "#6d8a6a", "#565c78"], wear: {bottom: "cargo", bottomAcc: "#fff3dc"}}),
	I("bottom_shorts", "bottom", "ショートパンツ", "bottom_shorts", {palette: ["#4a5a8e", "#5f9be8", KHAKI, INK], wear: {bottom: "shorts", sock: "#fdfbf6"}}),
	I("bottom_skirt", "bottom", "プリーツスカート", "bottom_skirt", {palette: ["#8a97bd", "#56618f", "#b09661", "#f7f1e6", "#3f4684"], wear: {bottom: "pleat", bottomAcc: "#fbf1dc", bottomAcc2: "#4fa9a4", sock: "#2f3658"}}),
	I("bottom_skirt_plain", "bottom", "制服スカート", "bottom_skirt", {palette: ["#46507e", "#7f8bb0", "#3a3d52"], wear: {bottom: "pleat", bottomAcc: "#8f9ac4", sock: "#fdfbf6"}}),
	I("bottom_skirt_stripe", "bottom", "スカートとしましま靴下", "bottom_skirt", {palette: ["#f0a0b8", "#8f86d8", "#7fc0e0"], wear: {bottom: "plain", bottomAcc: "#fffdf8", legs: "stripe", sock: "#ffffff", sockAcc: "#7d74cc"}}),
	I("bottom_pajama", "bottom", "星のパジャマ（下）", "leg", {palette: ["#6f8fe0", "#f0a8c0", "#8a7fd0"], wear: {bottom: "pajama", bottomAcc: "#ffe08a"}, unlock: QUEST}),
	I("bottom_overall", "bottom", "オーバーオール", "bottom_overall", {palette: ["#6e93cc", "#e8b84a", "#7a7468"], wear: {bottom: "overall", bottomAcc: SUN}}),
	/* from head to foot */
	I("full_space", "fullBody", "うちゅうふく", "full_space", {palette: ["#f4f3f7", "#ffb8d8", "#cfe4ff"], wear: {top: "space", bottom: "space", acc: "#ff8a5c", acc2: SKY, gloves: "#ff8a5c"}, conflicts: ["slot:top", "slot:bottom"], unlock: QUEST}),
	I("full_raincoat", "fullBody", "レインコート", "full_raincoat", {palette: ["#ffd04a", "#7fc8e8", "#f9a2bb"], wear: {top: "raincoat", acc: "#fffdf8", acc2: SKY}, conflicts: ["slot:top"]}),
	/* shoes */
	I("shoes_basic", "shoes", "ローファー", "shoe", {palette: ["#7a4632", "#33304a", "#b0603e"], wear: {shoe: "loafer", shoeAcc: "#f0d9a8"}}),
	I("shoes_sneakers", "shoes", "スニーカー", "shoes_sneakers", {palette: [MILK, "#f4584e", "#4f96e0", INK, PINK], wear: {shoe: "sneaker"}}),
	I("shoes_boots", "shoes", "ブーツ", "shoes_boots", {palette: ["#a8683f", "#f4efe6", "#4a4660"], wear: {shoe: "boots", shoeAcc: "#ffdf9a"}}),
	I("shoes_rain", "shoes", "レインブーツ", "shoes_rain", {palette: ["#5f9be8", "#ffd04a", "#e4584f"], wear: {shoe: "rainboots", shoeAcc: "#fffdf8"}}),
	I("shoes_slippers", "shoes", "くまスリッパ", "shoes_slippers", {palette: ["#d9a878", "#f7ece2", "#a98ad8"], wear: {shoe: "slippers", shoeAcc: "#fff3dc"}}),
	/* hats */
	I("headwear_beret", "headwear", "ベレー帽", "beret", {palette: ["#e4584f", "#4a5a9a", "#f3e3c4", INK], wear: {part: "hat_beret", acc: SUN}, unlock: akari(80)}),
	I("headwear_knit", "headwear", "ニット帽", "knit", {palette: ["#5f9be8", "#f3e3c4", "#e86f5c", INK], wear: {part: "hat_knit", acc: "#fffdf8", acc2: SUN}, unlock: akari(120)}),
	I("headwear_straw", "headwear", "むぎわら帽子", "straw", {palette: ["#f2d48c"], wear: {part: "hat_straw", acc: "#33477a", acc2: "#fffdf8"}, unlock: akari(150)}),
	I("headwear_crown", "headwear", "王冠", "crown", {palette: ["#ffc83d"], wear: {part: "hat_crown", acc: "#9c2c48", acc2: "#6fc3f0"}, unlock: akari(300)}),
	I("headwear_cap", "headwear", "キャップ", "headwear_cap", {palette: [SUN, "#3b6fc4", INK, "#e4584f"], wear: {part: "hat_cap", acc: "#fffdf8", acc2: SKY}}),
	I("headwear_bucket", "headwear", "バケットハット", "headwear_bucket", {palette: ["#7fae74", "#f3e3c4", "#8a7fd0"], wear: {part: "hat_bucket", acc: "#ffdf85", acc2: "#fffdf8"}}),
	I("headwear_headphones", "headwear", "耳につけるヘッドホン", "headwear_headphones", {palette: ["#33374f", MILK, PINK, SKY], wear: {part: "hat_headphones", acc: "#8fd8ff", acc2: "#6a7090"}, conflicts: ["neck_headphones"]}),
	I("headwear_nightcap", "headwear", "ナイトキャップ", "headwear_nightcap", {palette: ["#6f8fe0", "#f0a8c0", "#8a7fd0"], wear: {part: "hat_nightcap", acc: "#ffe08a", acc2: "#fffdf8"}}),
	I("headwear_witch", "headwear", "まほうの帽子", "headwear_witch", {palette: ["#5a4aa0", "#3a3a6e", "#a0446e"], wear: {part: "hat_witch", acc: SUN, acc2: "#ff8fb0"}}),
	I("headwear_hood_cat", "headwear", "ねこみみフード", "hood_cat", {followTop: true, wear: {part: "hat_cathood", acc: "#ff8fb0", acc2: "#fffdf8"}, conflicts: ["slot:eyewear"]}),
	I("headwear_rainhood", "headwear", "レインフード", "headwear_rainhood", {palette: ["#ffd04a", "#7fc8e8", "#f9a2bb"], goesWith: "full_raincoat", wear: {part: "hat_rainhood", acc: "#fffdf8", acc2: "#5fb4f0"}}),
	I("headwear_helmet", "headwear", "うちゅうヘルメット", "helm_space", {palette: ["#f4f3f7", "#ffd9e4", "#cfe4ff"], wear: {part: "hat_helmet", acc: "#ff8a5c", acc2: SUN, with: [{part: "hat_helmet_glass", col: "#e6f5ff"}]}}),
	/* glasses */
	I("eyewear_round", "eyewear", "まるめがね", "round", {palette: ["#d9a53f", "#4a4660", "#e4584f"], wear: {part: "glasses_round", acc: "#eaf6ff"}, unlock: akari(60)}),
	I("eyewear_star", "eyewear", "星めがね", "star", {palette: ["#ff8fc0", SUN, "#6fc3f0"], wear: {part: "glasses_star", acc: "#fffdf8"}, unlock: akari(180)}),
	/* neck, back, face, hand */
	I("neck_headphones", "neck", "ヘッドホン", "neck_headphones", {palette: ["#33374f", MILK, "#ff8a5c", MINT], wear: {part: "neck_headphones", acc: "#c3cadb"}}),
	I("back_bag", "back", "ななめがけバッグ", "back_bag", {palette: ["#b56f3e", "#4a5a9a", "#e9a2a8"], wear: {part: "back_bag", acc: "#ffe0a0"}}),
	I("back_rucksack", "back", "リュック", "back_rucksack", {palette: ["#ff8a5c", "#5f9be8", "#7fae74", PINK, INK], wear: {part: "back_rucksack", acc: "#ffe08a"}}),
	I("back_pack", "back", "さんそパック", "back_pack", {palette: ["#c9d2e6"], wear: {part: "back_oxygen", acc: "#ff8a5c", acc2: SKY}}),
	I("back_cape", "back", "ケープ", "back_cape", {palette: ["#8a5ac0", "#b0415c", "#3a4a8a"], wear: {part: "back_cape", acc: SUN, acc2: "#ffd9e4"}}),
	I("back_frogbag", "back", "カエルのバッグ", "back_frogbag", {palette: ["#7cc86a"], wear: {part: "back_frog", acc: "#ff9fb4", acc2: "#fffdf8"}}),
	I("back_wings", "back", "ちいさな羽", "back_wings", {palette: ["#ffffff", "#cfe4ff", "#ffd9e4"], wear: {part: "back_wings", acc: "#e6ecff"}, unlock: akari(240)}),
	I("faceAccessory_starpin", "faceAccessory", "星のヘアピン", "faceAccessory_starpin", {palette: ["#ffd35c", "#ffffff", PINK], wear: {part: "pin_stars", acc: "#ff9fb4"}}),
	I("faceAccessory_bows", "faceAccessory", "リボン", "faceAccessory_bows", {palette: ["#8d7bf0", RED, "#5f9be8", INK], wear: {part: "pin_ribbon", acc: "#fffdf8"}}),
	I("faceAccessory_earrings", "faceAccessory", "金のイヤリング", "faceAccessory_earrings", {palette: ["#ffc83d"], wear: {part: "pin_earrings", acc: "#fffdf8"}}),
	I("handheld_book", "handheld", "かわの本", "hand_book", {palette: ["#a8483f", "#4a5a9a", "#5a8a6a"], wear: {part: "hold_book", acc: SUN, hand: 1}}),
	I("handheld_notebook", "handheld", "ノート", "handheld_notebook", {palette: ["#7fc9c0", "#ff9fba", "#ffd35c"], wear: {part: "hold_notebook", acc: "#ffd35c", hand: 1}}),
	I("handheld_brush", "handheld", "えふで", "handheld_brush", {palette: ["#c98a4e"], wear: {part: "hold_brush", acc: "#4f96e0", acc2: "#e8edf5", hand: 1}}),
	I("handheld_pencil", "handheld", "シャーペン", "handheld_pencil", {palette: ["#5f9be8", PINK, SUN], wear: {part: "hold_sharp", acc: "#fffdf8", hand: 1}}),
	I("handheld_mug", "handheld", "マグカップ", "handheld_mug", {palette: ["#ff8a5c", "#6cc7b0", MILK], wear: {part: "hold_mug", acc: "#fffdf8", hand: 1}}),
	I("handheld_cards", "handheld", "たんごカード", "handheld_cards", {palette: ["#fffdf8"], wear: {part: "hold_cards", acc: "#ff9fba", acc2: "#5f9be8", hand: 1}})
];
/* the ready-made looks: item ids + colours. The keys and what opens them never change; how they are dressed was made new in December 2026 */
export const PRESETS = {
	bookworm: {
		name: "図書館の読書家",
		hair: {id: "hair_bob", color: 4},
		top: {id: "top_cardigan", color: "#f0b84e"},
		bottom: {id: "bottom_skirt", color: "#56618f"},
		shoes: {id: "shoes_basic", color: "#7a4632"},
		eyewear: {id: "eyewear_round", color: "#d9a53f"},
		handheld: {id: "handheld_book", color: "#a8483f"}
	},
	kitty: {
		name: "猫耳のくつろぎ屋",
		hair: {id: "hair_twintails", color: 9},
		top: {id: "top_hoodie", color: LILAC},
		bottom: {id: "bottom_shorts", color: "#4a5a8e"},
		shoes: {id: "shoes_sneakers", color: PINK},
		headwear: {id: "headwear_hood_cat", color: null}
	},
	moonlight: {
		name: "月明かりの夢想家",
		hair: {id: "hair_long", color: 7},
		top: {id: "top_moonknit", color: "#8f86d8"},
		bottom: {id: "bottom_skirt_plain", color: "#46507e"},
		shoes: {id: "shoes_boots", color: "#f4efe6"},
		faceAccessory: {id: "faceAccessory_starpin", color: "#ffd35c"}
	},
	campus: {
		name: "音楽好きのキャンパス派",
		eyes: 2,
		hair: {id: "hair_spiky", color: 2},
		top: {id: "top_varsity", color: "#3f6f9f"},
		bottom: {id: "bottom_slacks", color: "#3a3f5c"},
		shoes: {id: "shoes_sneakers", color: "#f4584e"},
		neck: {id: "neck_headphones", color: "#33374f"}
	},
	sleepy: {
		name: "星を数える人",
		hair: {id: "hair_messy", color: 7},
		top: {id: "top_pajama", color: "#6f8fe0"},
		bottom: {id: "bottom_pajama", color: "#6f8fe0"},
		shoes: {id: "shoes_slippers", color: "#d9a878"},
		headwear: {id: "headwear_nightcap", color: "#6f8fe0"}
	},
	forest: {
		name: "森の探検家",
		hair: {id: "hair_braids", color: 6},
		top: {id: "top_sweater", color: "#f5f0e3"},
		bottom: {id: "bottom_overall", color: "#6e93cc"},
		shoes: {id: "shoes_boots", color: "#a8683f"},
		headwear: {id: "headwear_bucket", color: "#7fae74"},
		back: {id: "back_rucksack", color: "#ff8a5c"}
	},
	spell: {
		name: "魔法学の見習い",
		hair: {id: "hair_wave", color: "#8a6fc8"},
		top: {id: "top_vest", color: "#3b4678"},
		bottom: {id: "bottom_skirt_stripe", color: "#8f86d8"},
		shoes: {id: "shoes_basic", color: "#33304a"},
		headwear: {id: "headwear_witch", color: "#5a4aa0"},
		back: {id: "back_cape", color: "#8a5ac0"},
		handheld: {id: "handheld_book", color: "#4a5a9a"}
	},
	studio: {
		name: "絵の具のアーティスト",
		hair: {id: "hair_bun", color: "#e07a5f"},
		top: {id: "top_smock", color: "#f9f5ec"},
		bottom: {id: "bottom_denim", color: "#5f86bf"},
		shoes: {id: "shoes_sneakers", color: MILK},
		headwear: {id: "headwear_beret", color: "#e4584f"},
		handheld: {id: "handheld_brush", color: "#c98a4e"},
		faceAccessory: {id: "faceAccessory_earrings", color: "#ffc83d"}
	},
	rainy: {
		name: "雨の日の散歩人",
		hair: {id: "hair_center", color: 0},
		fullBody: {id: "full_raincoat", color: "#ffd04a"},
		bottom: {id: "bottom_denim", color: "#3f5788"},
		shoes: {id: "shoes_rain", color: "#5f9be8"},
		headwear: {id: "headwear_rainhood", color: null},
		back: {id: "back_frogbag", color: "#7cc86a"}
	},
	orbit: {
		name: "小さな\u200b宇宙\u200b飛行士",
		hair: {id: "hair_curls", color: 2},
		fullBody: {id: "full_space", color: "#f4f3f7"},
		shoes: {id: "shoes_boots", color: "#f4efe6"},
		headwear: {id: "headwear_helmet", color: "#f4f3f7"},
		back: {id: "back_pack", color: "#c9d2e6"}
	},
	/* school clothes: open from the start */
	uni_blazer: {
		name: "制服（ブレザーとリボン）",
		eyes: 3,
		hair: {id: "hair_bob", color: 3},
		top: {id: "top_blazer", color: NAVY},
		bottom: {id: "bottom_skirt", color: "#3f4684"},
		shoes: {id: "shoes_basic", color: "#7a4632"}
	},
	uni_tie: {
		name: "制服（ブレザーとネクタイ）",
		hair: {id: "hair_center", color: 0},
		top: {id: "top_blazer_tie", color: NAVY},
		bottom: {id: "bottom_slacks", color: "#8d94ab"},
		shoes: {id: "shoes_basic", color: "#33304a"}
	},
	uni_gakuran: {
		name: "制服（学ラン）",
		hair: {id: "hair_short", color: 2},
		top: {id: "top_gakuran", color: "#2c2d3d"},
		bottom: {id: "bottom_slacks", color: "#3a3f5c"},
		shoes: {id: "shoes_sneakers", color: MILK}
	},
	uni_sailor: {
		name: "制服（セーラー）",
		hair: {id: "hair_ponytail", color: 2},
		top: {id: "top_sailor", color: "#fdfbf6"},
		bottom: {id: "bottom_skirt_plain", color: "#46507e"},
		shoes: {id: "shoes_basic", color: "#7a4632"}
	},
	/* a pair for two friends, the same clothes in the colours of two skies. The hair stays the student's own */
	pairdusk: {
		name: "おそろいの夕やけ",
		top: {id: "top_starhoodie", color: "#ee88a6"},
		bottom: {id: "bottom_denim", color: "#a9c3e4"},
		shoes: {id: "shoes_sneakers", color: "#f4584e"},
		headwear: {id: "headwear_cap", color: SUN},
		back: {id: "back_rucksack", color: "#ff8a5c"}
	},
	pairnight: {
		name: "おそろいの夜空",
		top: {id: "top_starhoodie", color: INK},
		bottom: {id: "bottom_denim", color: "#3f5788"},
		shoes: {id: "shoes_sneakers", color: "#4f96e0"},
		headwear: {id: "headwear_cap", color: "#3b6fc4"},
		back: {id: "back_rucksack", color: "#5f9be8"}
	}
};
/* rewards: looks open with study milestones; nothing is paid and basic self-expression is never locked */
export const SKIN_UNLOCK = {
	uni_blazer: {min: 0},
	uni_tie: {min: 0},
	uni_gakuran: {min: 0},
	uni_sailor: {min: 0},
	bookworm: {min: 0},
	kitty: {min: 60},
	moonlight: {min: 180},
	campus: {sess: 10},
	sleepy: {days: 3},
	forest: {min: 600},
	studio: {sess: 25},
	rainy: {days: 5},
	spell: {min: 1500},
	orbit: {min: 3000},
	pairdusk: {inv: 3},
	pairnight: {inv: 3}
};
/* st (looks() in js/day.js): {min, sess: sessions from 15 minutes on, days: days of this week, best: most days in any week, inv: invited friends who finished their first 25 minutes}. A look that needs days in a week stays open once a week had them; `have` is what this week has */
export function skinStatus(key, st) {
	const u = SKIN_UNLOCK[key] || {},
		kind = ["sess", "days", "inv"].find(k => u[k] != null) || "min",
		need = u[kind] || 0,
		have = st[kind] || 0;
	return {open: Math.max(have, kind === "days" ? st.best || 0 : 0) >= need, kind, need, have, ratio: Math.min(1, need ? have / need : 1)};
}
export function applyPreset(avatar, key) {
	const p = PRESETS[key];
	if (!p) return avatar;
	const a = normalize(avatar);
	for (const s of SLOTS) if (s !== "hair") a[s] = clone(DEFAULTS[s]);
	for (const s of SLOTS) if (p[s]) a[s] = {...p[s]};
	/* the shape of the eyes comes along only for a figure that has no face of its own yet (pictures of the set) */
	if (p.eyes != null && avatar?.eyes == null) a.eyes = p.eyes;
	return a;
}

const BY = new Map(CATALOG.map(x => [x.id, x]));
export const byId = id => BY.get(id) || null;
/* index = number of the hair part in assets/folk.glb */
export const HAIRS = CATALOG.filter(x => x.slot === "hair").map(x => x.id);
const DEFAULTS = {
	hair: {id: "hair_short", color: 0},
	top: {id: "top_sweater", color: null},
	bottom: {id: "bottom_pants", color: null},
	fullBody: null,
	shoes: {id: "shoes_sneakers", color: null},
	headwear: null,
	eyewear: null,
	neck: null,
	back: null,
	faceAccessory: null,
	handheld: null
};
const clone = o => JSON.parse(JSON.stringify(o));
/* The colours that things had by themselves until December 2026. They came with the thing, nobody chose them; the new light needs fresher ones. Every other saved colour was chosen and stays. */
const CAME_WITH = {
	bottom_pants: "#d9bf98",
	bottom_shorts: "#2e2a2e",
	bottom_skirt: "#f1e4cc",
	bottom_skirt_stripe: "#d98aa0",
	bottom_pajama: "#2e3a6b",
	bottom_cargo: "#5a4a3a",
	bottom_overall: "#d9a440",
	shoes_basic: "#79523d #3a2a22",
	shoes_boots: "#79523d",
	shoes_sneakers: "#f4efe6",
	shoes_slippers: "#e8d3b4",
	top_sweater: "#82945e",
	top_cardigan: "#6d7d50",
	top_hoodie: "#f08c78",
	top_moonknit: "#b9a6d9",
	top_pajama: "#2e3a6b",
	top_varsity: "#2f8a86",
	top_smock: "#f1e4cc",
	full_space: "#e9e2d0",
	full_raincoat: "#f2c230",
	headwear_helmet: "#e9e2d0",
	headwear_cap: "#f2c230",
	headwear_nightcap: "#2e3a6b",
	headwear_bucket: "#6d7d50",
	headwear_witch: "#5a2a4a",
	neck_headphones: "#f1e4cc",
	back_bag: "#8a5a3a",
	back_pack: "#b8c2cf",
	back_rucksack: "#6d7d50",
	back_cape: "#7a2f3a",
	back_frogbag: "#7fb069",
	handheld_book: "#7a2f3a #5a2a4a",
	handheld_brush: "#a8743e",
	faceAccessory_starpin: "#e7b84a",
	faceAccessory_earrings: "#e7b84a"
};
/* these could be chosen in the old closet, and three ready looks brought them: they get their new colour only while such a look is worn */
const LOOK_BROUGHT = {bottom_cargo: "#c9b48a", shoes_boots: "#e9e2d0", shoes_sneakers: "#8a5a3a"};
/* until December 2026 these four were always drawn in their own colour: a saved one belongs to the hat worn before */
const OWN_COLOUR = /^headwear_(beret|knit|straw|crown)$/;
/* any saved shape (v1, v2, missing) -> a complete v2 avatar */
export function normalize(raw, legacyColor) {
	if (raw && raw.v === AVATAR_V) {
		const a = {...clone(DEFAULTS), skin: 0, eyes: 0, ...clone(raw)};
		for (const s of SLOTS) {
			const x = a[s];
			if (!x) continue;
			const it = byId(x.id),
				c = typeof x.color === "string" ? x.color.toLowerCase() : "",
				came = it && c && CAME_WITH[x.id]?.includes(c),
				look = PRESETS[a.preset]?.[s];
			if (!it) a[s] = clone(DEFAULTS[s]); /* unknown or removed item */
			else if (look?.id === x.id) {
				/* it came with the ready look that is worn */
				if (came || (c && (LOOK_BROUGHT[x.id] === c || OWN_COLOUR.test(x.id)))) x.color = look.color;
			} else if (came || (c && OWN_COLOUR.test(x.id) && !it.palette.some(q => q.toLowerCase() === c))) x.color = null;
		}
		for (const s of ["hair", "top", "bottom", "shoes"]) a[s] ||= clone(DEFAULTS[s]);
		return a;
	}
	const r = raw || {},
		a = {v: AVATAR_V, skin: r.skin | 0, eyes: r.eyes | 0, ...clone(DEFAULTS)};
	a.hair = {id: HAIRS[(r.hair | 0) % 4], color: r.hc | 0};
	if (legacyColor) a.top.color = legacyColor;
	if (r.hat && byId("headwear_" + r.hat)) a.headwear = {id: "headwear_" + r.hat, color: null};
	if (r.glasses && byId("eyewear_" + r.glasses)) a.eyewear = {id: "eyewear_" + r.glasses, color: null};
	return a;
}
/* the colour a slot shows. goesWith: without a colour of its own a thing takes that of this suit, if it is worn (the hood of the raincoat) */
export const colorOfSlot = (a, slot) => {
	const it = a[slot] && byId(a[slot].id);
	if (!it) return null;
	if (it.followTop) return colorOfSlot(a, a.fullBody ? "fullBody" : "top");
	return a[slot].color || (it.goesWith && it.goesWith === a.fullBody?.id && colorOfSlot(a, "fullBody")) || it.palette[0] || "#ffffff";
};
/* what js/chibi.js needs to dress a person (words of PLAIN there) */
export function outfitOf(a) {
	const o = {extras: []},
		put = it => {
			const {extras, ...w} = it?.wear || {};
			Object.assign(o, w);
			if (extras) o.extras.push(...extras);
		},
		full = a.fullBody && byId(a.fullBody.id),
		whole = full?.conflicts.includes("slot:bottom");
	if (!whole) put(byId(a.bottom?.id));
	o.bottomCol = colorOfSlot(a, whole ? "fullBody" : "bottom");
	/* the pleats have cream lines and thin ones of sea green, a light skirt the other way round. Never red ones: on blue they are the uniform of a school in a well-known story, on cream the check of a well-known house */
	if (o.bottom === "pleat" && /^#[ef]/i.test(o.bottomCol)) o.bottomAcc = "#2f8f94";
	put(byId(a.hair?.id));
	put(full || byId(a.top?.id));
	o.cloth = colorOfSlot(a, full ? "fullBody" : "top");
	put(byId(a.shoes?.id));
	o.shoeCol = colorOfSlot(a, "shoes");
	/* the waves and the star of the sneakers are white, on a white pair sky blue */
	if (o.shoe === "sneaker") o.shoeAcc = /^#[d-f].[d-f].[c-f]/i.test(o.shoeCol) ? "#7fa9e0" : "#fffdf8";
	for (const s of ["headwear", "eyewear", "neck", "back", "faceAccessory", "handheld"]) {
		const it = a[s] && byId(a[s].id);
		if (!it?.wear.part) continue;
		const {with: more, ...w} = it.wear;
		o.extras.push({...w, col: colorOfSlot(a, s)});
		if (more) o.extras.push(...more);
	}
	/* the red cape has a silver edge: red with gold is worn at a well-known school of magic */
	for (const e of o.extras) if (e.part === "back_cape" && e.col === "#b0415c") e.acc = "#e8ecf6";
	/* one thing at the neck: headphones go over a tie or a ribbon */
	if (o.extras.some(e => e.part === "neck_headphones")) o.extras = o.extras.filter(e => !/^neck_(tie|ribbon)$/.test(e.part));
	return o;
}
/* v2 -> the short shape the creator and the 3D code read ({hair index, hc, skin, eyes, hat, glasses}) plus the choices of face and body.
   hc and skin are a palette index or, when picked freely, a "#rrggbb" string. */
const colorOf = v => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : v | 0);
export const FACE_BODY = ["eyeC", "brow", "mouth", "cheek", "ht", "bd"];
export function legacy(a) {
	const o = {
		hair: Math.max(0, HAIRS.indexOf(a.hair?.id)),
		hc: colorOf(a.hair?.color),
		skin: colorOf(a.skin),
		eyes: a.eyes | 0,
		hat: a.headwear ? byId(a.headwear.id)?.part || "" : "",
		glasses: a.eyewear ? byId(a.eyewear.id)?.part || "" : ""
	};
	for (const k of FACE_BODY) if (a[k] != null) o[k] = a[k];
	return o;
}
/* apply an edit of the character creator onto a saved avatar without losing the other slots */
export function fromLegacy(v1, color, prev) {
	const a = normalize(prev, color),
		n = normalize({...v1, v: 1}, color);
	a.skin = colorOf(v1.skin);
	a.eyes = n.eyes;
	a.hair = {id: HAIRS[v1.hair | 0] || HAIRS[0], color: colorOf(v1.hc)};
	if (color) a.top = {...a.top, color};
	for (const k of FACE_BODY) {
		if (v1[k] != null) a[k] = v1[k];
		else delete a[k];
	}
	for (const [s, v] of [
		["headwear", v1.hat],
		["eyewear", v1.glasses]
	])
		if (!v) a[s] = null;
		else a[s] ||= n[s];
	return a;
}
/* equip an item (or clear a slot with id null), honouring conflicts and clothes from head to foot; returns a new avatar */
export function equip(avatar, slot, id, color) {
	const a = clone(avatar);
	if (!id) {
		a[slot] = ["hair", "top", "bottom", "shoes"].includes(slot) ? a[slot] : null;
		return a;
	}
	const it = byId(id);
	if (!it || it.slot !== slot) return a;
	/* another thing starts in its own first colour; hair keeps the colour of the head */
	a[slot] = {id, color: color ?? (slot === "hair" || a[slot]?.id === id ? a[slot]?.color : null) ?? null};
	if (slot === "top" || slot === "bottom") {
		if (a.fullBody && byId(a.fullBody.id)?.conflicts.includes("slot:" + slot)) a.fullBody = null;
	}
	for (const s of SLOTS) {
		const other = a[s] && byId(a[s].id);
		if (!other || s === slot || ["hair", "top", "bottom", "shoes"].includes(s)) continue;
		if (it.conflicts.includes(other.id) || other.conflicts.includes(id) || it.conflicts.includes("slot:" + s)) a[s] = null;
	}
	return a;
}

/* ---------- everybody else ---------- */
/* a saved avatar -> the table for makeAvatar({look}) and Crowd.look() of js/chibi.js (CH) */
export function lookOf(CH, a) {
	const n = normalize(a),
		v = legacy(n);
	return CH.lookOf(v, {outfit: outfitOf(n), hairCol: colour(HAIR_COLS, v.hc), skinCol: colour(SKINS, v.skin)});
}
const colour = (list, v) => (typeof v === "string" ? v : list[v] || list[0]);
/* People in rooms and in the town whose own look is not known here: complete looks that suit each other, chosen by who they are. The number of different outfits is the number of draw calls
   for everybody far away, so there are twelve, not a thousand; skin, hair colour and the chosen colour of the top differ from person to person */
const W = (hairN, hc, skin, eyes, top, bottom, shoes, more = {}) => ({hair: {id: HAIRS[hairN], color: hc}, skin, eyes, top, bottom, shoes, ...more});
const X = (id, color = null) => ({id, color});
/* brown and dark skin goes with dark brown eyes and natural hair in the ready-made people; an eye never has the colour of coloured hair */
const HAZEL = "#7a4a2a";
export const CROWD = [
	W(1, 4, 4, 3, X("top_blazer"), X("bottom_skirt"), X("shoes_basic"), {faceAccessory: X("faceAccessory_starpin")}),
	W(0, 2, 0, 2, X("top_varsity"), X("bottom_pants", NAVY), X("shoes_sneakers", "#f4584e"), {neck: X("neck_headphones"), bd: 2, brow: 1}),
	W(3, 0, 7, 3, X("top_vest"), X("bottom_slacks"), X("shoes_sneakers", SUN), {mouth: 2, eyeC: HAZEL}),
	W(10, 9, 5, 1, X("top_hoodie"), X("bottom_skirt", "#f7f1e6"), X("shoes_sneakers", PINK), {eyeC: "#3f74d8", back: X("back_rucksack", PINK), faceAccessory: X("faceAccessory_bows"), ht: 0}),
	W(2, 2, 4, 4, X("top_cardigan", "#8cb98c"), X("bottom_skirt_plain"), X("shoes_basic", "#33304a")),
	W(13, 0, 2, 0, X("top_plain", INK), X("bottom_cargo"), X("shoes_sneakers", "#4a9d8f"), {cheek: 3, bd: 2}),
	W(12, 1, 0, 2, X("top_gakuran"), X("bottom_slacks", "#3a3f5c"), X("shoes_sneakers"), {brow: 1}),
	W(11, 3, 1, 4, X("top_sailor"), X("bottom_skirt_plain"), X("shoes_basic")),
	W(8, 2, 8, 0, X("top_jersey"), X("bottom_shorts"), X("shoes_sneakers", SKY), {eyeC: HAZEL}),
	W(14, 5, 4, 2, X("top_street"), X("bottom_denim"), X("shoes_boots", "#4a4660"), {ht: 2}),
	W(7, 8, 1, 3, X("top_sweater"), X("bottom_denim"), X("shoes_boots")),
	W(5, 1, 6, 1, X("top_duffle"), X("bottom_pants"), X("shoes_basic"), {eyewear: X("eyewear_round"), eyeC: "#a8622f"})
];
/* The first choice of a new student: complete looks, calm and cute ones side by side, nobody is asked for more. Pictures: assets/skins/start_1.webp … (tools/skinshots.mjs) */
export const STARTS = [1, 0, 6, 3, 2, 4, 5, 7].map(i => ({v: AVATAR_V, ...CROWD[i]}));
/* like(avatar): does it look so much like my own figure that nobody else may have it? Set by js/app/scene3d.js as soon as the people are there. crowdOne minds it in the rooms, in the town and on the cards */
export const made = {like: null};
/* person number h, as a saved avatar; color: what they chose for their top. Skin and hair come from the same row or from its neighbours, so that a room does not look copied */
export function crowdOne(h, color) {
	let a = one(h, color);
	if (!made.like?.(a)) return a;
	/* whoever has my hair gets another natural colour of it; somebody else only where no colour is different enough */
	for (let k = 0; k < 5; k++) {
		const b = {...a, hair: {...a.hair, color: (h + k) % 5}};
		if (!made.like(b)) return b;
	}
	for (let k = 1; k < 12 && made.like(a); k++) a = one(h + k, color);
	return a;
}
/* a school uniform exists in its own colours only: whoever chose a red top is drawn in another look, not in a red uniform */
const inColour = (x, color) => (/blazer|gakuran|sailor/.test(x.top.id) ? byId(x.top.id).palette.find(c => likeHair(c, color)) : color);
function one(h, color) {
	const n = CROWD.length;
	let i = h % n;
	if (color) for (let j = 1; j < n && !inColour(CROWD[i], color); j++) i = (i + 5 + (Math.floor(h / n) % 3) * 2) % n;
	const x = CROWD[i],
		k = Math.floor(h / n),
		y = CROWD[(h + 1 + (k % 5)) % n],
		a = {v: AVATAR_V, ...x};
	if (k % 3 === 1) a.skin = y.skin;
	if (k % 4 === 1 || k % 4 === 2) a.hair = {...a.hair, color: [0, 1, 2, 3, 4][k % 5]};
	if ([3, 6, 7, 8, 9].includes(a.skin)) {
		a.eyeC ||= HAZEL;
		if (a.hair.color > 4) a.hair = {...a.hair, color: k % 5};
	}
	if (color) a.top = {...x.top, color: inColour(x, color) || color};
	return a;
}
export const crowdLook = (CH, h, {color} = {}) => lookOf(CH, crowdOne(h, color));
/* do two colours of hair look the same from a few steps away? */
export const likeHair = (a, b) => {
	const [x, y] = [a, b].map(c => [1, 3, 5].map(i => parseInt(String(c).slice(i, i + 2), 16)));
	return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 64;
};
