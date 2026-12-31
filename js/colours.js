/* The Japanese names of colours, for the dots in the creator and in the closet: everyday words, the nearest of this list. A colour that a palette shows often stands here itself, so that it gets exactly this name. */
const NAMES = `1d1d22 黒,2a2a33 黒,2e2a2e 黒,1a1a2a 青黒,2a1d17 黒茶,3b2a20 こげ茶,503628 こげ茶,5a4a3a こげ茶,5a3a28 茶色,79523d 茶色,7a5230 茶色,8a5a3a 茶色,6b4a2e くり色,8a4a2a 赤茶,b0602e オレンジ茶,a8743e キャメル,c9a25a 金色,c9b48a カーキ,d9b46a からし色,d9a440 やまぶき色,f2c230 黄色,ffe066 レモン色,d98a4e オレンジ,f08c78 さんご色,e07a5f さんご色,c0504d 赤,c8553d 赤,e04040 赤,7a2f3a えんじ色,d98aa0 ピンク,e39ab4 ピンク,ff8fb0 ピンク,f6c9d6 さくら色,5a2a4a 赤むらさき,8a6bb8 むらさき,7a5aa8 むらさき,b9a6d9 うすむらさき,3a3654 紺,2e3a6b 紺,4f5d86 紺,3f7cac 青,3f6fb0 青,5b86c9 青,74bdf3 水色,c5e6ff うす水色,3a9e98 青緑,2f8a86 青緑,5f9e6e 緑,4f8a5a 緑,6f9a5e 緑,2f5a4a 深緑,82945e オリーブ,6d7d50 こいオリーブ,b5d98a 黄緑,aed9c0 ミント,b8c2cf グレー,8a8f99 グレー,5a5a62 こいグレー,ffffff 白,f4efe6 白,e8e0d4 白,e8e1d4 白,e9e2d0 白,f1e4cc クリーム,e8d8b8 クリーム,e8d3b4 ベージュ,d9bf98 ベージュ,7f8bb0 青グレー,8f98b3 青グレー,7d8398 青グレー,7a86a8 青グレー,8d94ab 青グレー,8a97bd 青グレー,9db4dc うす青,a9c3e4 うす青,a9cdea 水色,7fa08c くすんだ緑,7fb38a うす緑,8cb98c うす緑,8a5a66 あずき色,7a7468 グレー,d9a878 うす茶色,c98a4e キャメル,f2d48c 麦わら色,f0b45c からし色,f0b84e からし色,a0446e 赤むらさき,8d7bf0 むらさき`
	.split(",")
	.map(x => x.split(" "));
/* the tones of skin, from the order of the palette in js/app/prefs.js (AV_SKIN) */
export const SKIN_NAMES = ["ベージュ", "小麦色", "明るい茶色", "ふかい茶色", "明るいベージュ", "とても明るいベージュ", "茶色", "こい茶色", "こげ茶", "とてもこい茶色"];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const colourName = hex => {
	if (!/^#[\da-f]{6}$/i.test(hex)) return "色";
	const [r, g, b] = rgb(hex);
	let best = "色",
		far = 1e9;
	for (const [h, n] of NAMES) {
		const [x, y, z] = rgb("#" + h),
			d = 2 * (r - x) ** 2 + 4 * (g - y) ** 2 + 3 * (b - z) ** 2;
		if (d < far) [best, far] = [n, d];
	}
	return best;
};
