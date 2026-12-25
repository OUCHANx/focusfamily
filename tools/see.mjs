/* What must stand on the screen after each step of check.mjs, by the name of the step. Without this a button that is gone or a panel that stays closed
   would go unnoticed: the picture would simply show the screen before. Several selectors: one of them is enough.
   A step without a line here is only checked for "the thing to press exists". */
export const SEE = {
	町: "#tags .tag:not([hidden])",
	すべての場所: "#places",
	建物カード: "#bcard",
	友だち: "#friends",
	その他: "#drawer",
	使い方: "#howto",
	クエスト: "#quests[open]",
	ストア: "#shop[open]",
	クローゼット: '#storeTabs [data-st="closet"][aria-selected="true"], #storeTabs [data-st="closet"][aria-pressed="true"]',
	カレンダー: "#lgMonth",
	部屋: "#sessBar, #hudL, #dock",
	スピーカー: "#spkP",
	タイマー準備: "#setup, #startD[open]",
	集中中: "#hudL:says(集中中), #sleep, #fview",
	"集中中・ボタンなし": "#fview:says(集中中), #sleep",
	暗い画面: "#sleep",
	ごほうび: "#reward",
	見取り図: "#b-view",
	プロフィール: "#prof",
	マイホーム: "#tags .tag:not([hidden])",
	キャラ作成: "#cc[open]",
	記録: "#v-log",
	受験: "#v-exam",
	物語: "#v-story",
	設定: "#v-prefs",
	"設定 me": "#set-me",
	"設定 study": "#set-study",
	"設定 sound": "#set-sound",
	"設定 screen": "#set-screen",
	"設定 data": "#set-data",
	これまで: "#lgAllP"
};
/* what is different where a device draws no 3D (NO3D=1 or OLD=…): the card with the places and the seats stands there */
export const FLAT = {
	町: "#no3d:says(入れる場所)",
	マイホーム: "#no3d:says(家の机に座れます)",
	見取り図: ""
};
/* runs inside the page: is one of them really there to be seen? "#hudL:says(集中中)" must also show these words.
   It must not lie behind something else either (once the card of a person stood behind the list of seats, only its ✕ was seen): of 25 places on it at least every fourth is its own */
export const seen = sel => {
	const top = e => {
		if (getComputedStyle(e).pointerEvents === "none") return true;
		const r = e.getBoundingClientRect(),
			x0 = Math.max(0, r.left),
			y0 = Math.max(0, r.top),
			w = Math.min(innerWidth, r.right) - x0,
			h = Math.min(innerHeight, r.bottom) - y0;
		let own = 0;
		for (let i = 0; i < 25; i++) own += e.contains(document.elementFromPoint(x0 + (w * ((i % 5) + 0.5)) / 5, y0 + (h * (Math.floor(i / 5) + 0.5)) / 5));
		return w > 0 && h > 0 && own > 6;
	};
	return sel.split(", ").some(one => {
		const [, css, words] = one.match(/^(.*?)(?::says\((.*)\))?$/);
		return [...document.querySelectorAll(css)].some(e => e.checkVisibility({opacityProperty: true, visibilityProperty: true}) && e.getBoundingClientRect().width > 0 && (!words || e.innerText.includes(words)) && top(e));
	});
};
