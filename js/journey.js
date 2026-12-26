/* The one road of the student: how the character grows, and every station on the way in minutes of study (places, clothes, chapters and short episodes of the story, steps of the character).
   Only rules and the drawing of the character: no page, no storage, no clock. js/app/road.js (`Road`) gives in the minutes; tools/daytest.mjs (parts j to l) checks them. The reasons stand in docs/design/rewards.md, the texts and pictures of the story in js/story.js. */

/* ---------- stations ---------- */
/* the character is born with the first recorded minute and grows in nine steps: [from this minute, key of its name] */
export const STEPS = [1, 60, 180, 600, 1500, 3000, 6000, 12000, 24000];
/* 0 = asleep until the first session */
export const stepOf = min => STEPS.filter(m => min >= m).length;
/* from this step it takes the colour of what is studied most */
export const COLOUR_FROM = 4;
/* the ten chapters. The number is saved as read (prefs.read): never change the order */
export const CHAPTERS = [1, 180, 480, 900, 1500, 2400, 3600, 5100, 7200, 9600];
/* one-page episodes every five hours once all places are open (15 hours), wherever no chapter opens: saved as read under "e" + hours */
export const EPISODES = Array.from({length: 37}, (_, i) => 20 + i * 5).filter(h => !CHAPTERS.includes(h * 60));
/* the titles of the story: they are named on the reward card and on the road before its pages are loaded (js/story.js) */
export const TITLE = {
	1: "消えた灯台",
	2: "放課後の鐘",
	3: "星へ向かう列車",
	4: "こもれびの珈琲",
	5: "屋上の約束",
	6: "雪の夜の書斎",
	7: "星を測る",
	8: "海辺の駅",
	9: "春を待つ縁側",
	10: "灯台のてっぺん",
	e20: "パン屋さんの早起き",
	e30: "かたむいたいす",
	e35: "雨やどり",
	e45: "ねこの時間割",
	e50: "かたほうの手ぶくろ",
	e55: "小さくなった鉛筆",
	e65: "遠まわりの日",
	e70: "風と消しゴム",
	e75: "かえるの歌",
	e80: "半分のドーナツ",
	e90: "栞のおさんぽ",
	e95: "時計屋さんのひみつ",
	e100: "百時間めの夜",
	e105: "虫めがね",
	e110: "郵便屋さんの坂",
	e115: "水たまりの星",
	e125: "いちばんうしろの本",
	e130: "くつひも",
	e135: "おべんとうの手紙",
	e140: "雲の地図",
	e145: "つくりかけの橋",
	e150: "なくした一ページ",
	e155: "灯台のふもと",
	e165: "灯台の朝ごはん",
	e170: "となりのいす",
	e175: "たね屋さん",
	e180: "しまいわすれた風鈴",
	e185: "切りかぶの年輪",
	e190: "かさを貸した日",
	e195: "遠くの町から",
	e200: "道のつづき"
};
/* after the last episode a stone with the hours on it, every ten hours, as long as somebody walks */
const STONE_FROM = 210;
/* what is named first when several things wait at one station */
const ORDER = ["place", "chap", "step", "look", "ep", "stone"];

/* all stations up to `to` minutes and a little further, in order: [{at, items: [{k, id}]}]. places and looks: {name: minutes} */
export function road({places = {}, looks = {}, to = 0}) {
	const by = new Map(),
		put = (at, k, id) => at > 0 && by.set(at, [...(by.get(at) || []), {k, id}]);
	for (const [id, at] of Object.entries(places)) put(at, "place", id);
	CHAPTERS.forEach((at, i) => put(at, "chap", i + 1));
	STEPS.forEach((at, i) => put(at, "step", i + 1));
	for (const [id, at] of Object.entries(looks)) put(at, "look", id);
	for (const h of EPISODES) put(h * 60, "ep", "e" + h);
	for (let h = STONE_FROM; h * 60 <= Math.max(to, STONE_FROM * 60) + 3000; h += 10) put(h * 60, "stone", h);
	return [...by].sort((a, b) => a[0] - b[0]).map(([at, items]) => ({at, items: items.sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k))}));
}
/* the station after `min` minutes: {at, items, left, pct}, with the bar from the station before it */
export function nextOf(R, min) {
	const i = R.findIndex(s => s.at > min),
		from = R[i - 1]?.at || 0;
	return i < 0 ? null : {...R[i], left: R[i].at - min, pct: Math.max(0, Math.min(100, (100 * (min - from)) / (R[i].at - from)))};
}
/* everything that opened on the way from `was` to `min` */
export const openedOf = (R, was, min) => R.filter(s => s.at > was && s.at <= min).flatMap(s => s.items);
/* the way to the next step of the character: {n: the step it has, left, pct}; the last step has no next one */
export function growOf(min) {
	const n = stepOf(min),
		a = STEPS[n - 1] || 0,
		b = STEPS[n];
	return {n, left: b ? b - min : 0, pct: b ? (100 * (min - a)) / (b - a) : 100};
}

/* ---------- the character, drawn in code ----------
   A small being that begins as a seed of light and grows like a plant: every step has an outline of its own, so it can be told at 48 px.
   mood: "awake", "bright" (today's goal is reached), "rest" (a free day, or night). It is never sad. */
export const BASE = "#ffdc8c",
	SKY = "#2c2350";
const mix = (a, b, k) =>
		"#" +
		[1, 3, 5]
			.map(i =>
				Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k)
					.toString(16)
					.padStart(2, "0")
			)
			.join(""),
	INK = "#4a2b22",
	LN = `stroke="${INK}" stroke-width="3.4" stroke-linecap="round" fill="none"`,
	LEAF = "#86bf6b",
	LEAF2 = "#5f9a52",
	leaf = (x, y, r, s, c = LEAF) =>
		`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0C-13 -9 -13 -27 0 -40C13 -27 13 -9 0 0Z" fill="${c}"/><path d="M0 -3V-29" stroke="${LEAF2}" stroke-width="2.6" stroke-linecap="round"/></g>`,
	flower = (x, y, s, petal, n = 5) =>
		`<g transform="translate(${x} ${y}) scale(${s})">${Array.from({length: n}, (_, i) => `<ellipse cy="-13" rx="${n > 6 ? 6.6 : 9.4}" ry="12" fill="${petal}" stroke="${mix(petal, INK, 0.22)}" stroke-width="1.4" transform="rotate(${(360 / n) * i})"/>`).join("")}<circle r="7.6" fill="#f2b13c"/><circle r="7.6" cx="-1.6" cy="-1.6" fill="#ffd36b" opacity=".6"/></g>`,
	spark = (x, y, r, c = "#fff3c4") =>
		`<path transform="translate(${x} ${y}) scale(${r})" d="M0 -1Q.16 -.16 1 0Q.16 .16 0 1Q-.16 .16 -1 0Q-.16 -.16 0 -1Z" fill="${c}"/>`,
	wing = (side, x, y, r, s, c) =>
		`<g transform="translate(${x * side} ${y}) scale(${side * s} ${s}) rotate(${r})"><path d="M0 0C10 -30 34 -46 58 -40C62 -18 44 6 0 8Z" fill="${c}" opacity=".9"/><path d="M4 1C18 -14 32 -24 46 -29" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".75" fill="none"/></g>`;
/* half width, half height and middle of the body at each step */
const BODY = [
	[25, 27, 14],
	[25, 27, 14],
	[31, 30, 16],
	[36, 34, 14],
	[39, 37, 12],
	[42, 40, 12],
	[44, 42, 14],
	[46, 44, 16],
	[47, 45, 16],
	[48, 46, 16]
];
let count = 0;
/* o: {step: 0 to 9, col, mood, sky: the round piece of evening sky behind it}. The box is 200 × 200; a small character is shown closer with `near` */
export function spiritSVG({step = 1, col = BASE, mood = "awake", near = false, still = true}) {
	const id = "sp" + ++count,
		n = Math.max(0, Math.min(9, step)),
		[w, h, cy] = BODY[n],
		up = cy - h,
		sleep = !n || mood === "rest",
		bright = !!n && mood === "bright",
		c = n ? col : "#8d7fa6",
		petal = c === "#ffa3c4" ? "#fff0cf" : "#ffbfcb",
		pale = mix(c, "#ffffff", 0.62),
		line = mix(c, INK, 0.42),
		/* a drop with a small tip while it is a seed, then round */
		body =
			n < 2
				? `M0 ${up - 13}C7 ${up - 1} ${w} ${up + 9} ${w} ${cy + 2}C${w} ${cy + h * 0.72} ${w * 0.6} ${cy + h} 0 ${cy + h}S${-w} ${cy + h * 0.72} ${-w} ${cy + 2}C${-w} ${up + 9} -7 ${up - 1} 0 ${up - 13}Z`
				: `M0 ${up}C${w * 0.66} ${up} ${w} ${cy - h * 0.42} ${w} ${cy + h * 0.16}C${w} ${cy + h * 0.76} ${w * 0.62} ${cy + h} 0 ${cy + h}S${-w} ${cy + h * 0.76} ${-w} ${cy + h * 0.16}C${-w} ${cy - h * 0.42} ${-w * 0.66} ${up} 0 ${up}Z`,
		ex = w * 0.4,
		ey = cy + h * 0.02,
		er = 3.6 + w * 0.048,
		eyes = sleep
			? [-1, 1].map(s => `<path d="M${s * ex - er} ${ey}q${er} ${er * 1.1} ${er * 2} 0" ${LN}/>`).join("")
			: bright
				? [-1, 1].map(s => `<path d="M${s * ex - er * 1.05} ${ey + er * 0.5}q${er * 1.05} ${-er * 1.9} ${er * 2.1} 0" ${LN}/>`).join("")
				: [-1, 1].map(s => `<ellipse class="eye" cx="${s * ex}" cy="${ey}" rx="${er * 0.92}" ry="${er * 1.18}" fill="${INK}"/><circle cx="${s * ex - er * 0.28}" cy="${ey - er * 0.45}" r="${er * 0.36}" fill="#fff"/>`).join(""),
		my = ey + er * 1.7,
		mouth = bright
			? `<path d="M${-er * 1.05} ${my - 1}h${er * 2.1}q${-er * 0.1} ${er * 1.6} ${-er * 1.05} ${er * 1.6}t${-er * 1.05} ${-er * 1.6}Z" fill="#a8432f"/>`
			: `<path d="M${-er * 0.75} ${my}q${er * 0.75} ${er * 0.75} ${er * 1.5} 0" ${LN}/>`,
		cheeks = n
			? [-1, 1].map(s => `<ellipse cx="${s * ex * 1.62}" cy="${ey + er * 1.55}" rx="${er * 1.05}" ry="${er * 0.68}" fill="#ff7f6e" opacity=".5"/>`).join("")
			: "",
		feet = n >= 3 ? [-1, 1].map(s => `<ellipse cx="${s * w * 0.36}" cy="${cy + h - 1}" rx="${w * 0.24}" ry="${w * 0.17}" fill="${mix(c, INK, 0.16)}" stroke="${line}" stroke-width="2.4"/>`).join("") : "",
		/* arms: up in joy, otherwise at the side */
		arms =
			n >= 4
				? [-1, 1]
						.map(
							s =>
								`<ellipse cx="${s * (w + 1)}" cy="${cy + h * (bright ? -0.04 : 0.3)}" rx="${w * 0.15}" ry="${w * 0.27}" fill="${mix(c, "#ffffff", 0.16)}" stroke="${line}" stroke-width="2.4" transform="rotate(${s * (bright ? 48 : -24)} ${s * (w + 1)} ${cy + h * (bright ? -0.04 : 0.3)})"/>`
						)
						.join("")
				: "",
		stem = `<path d="M0 ${up + 4}q-1.4 -9 0 -${n === 2 ? 17 : 11}" stroke="${LEAF2}" stroke-width="4.6" stroke-linecap="round" fill="none"/>`,
		head =
			n < 2
				? ""
				: n === 2
					? stem + leaf(1, up - 11, 52, 0.62)
					: n === 3
						? stem + leaf(-1, up - 5, -56, 0.78) + leaf(1, up - 5, 56, 0.78)
						: n === 4
							? stem + leaf(-1, up - 4, -66, 0.9) + leaf(1, up - 4, 66, 0.9) + leaf(0, up - 5, 0, 1)
							: n === 5
								? stem +
									leaf(-1, up - 2, -72, 0.95) +
									leaf(1, up - 2, 72, 0.95) +
									`<path d="M0 ${up - 42}C15 ${up - 31} 17 ${up - 15} 0 ${up - 7}C-17 ${up - 15} -15 ${up - 31} 0 ${up - 42}Z" fill="${petal}" stroke="${mix(petal, INK, 0.22)}" stroke-width="2"/><path d="M0 ${up - 40}C5 ${up - 28} 5 ${up - 18} 0 ${up - 9}" stroke="${mix(petal, INK, 0.22)}" stroke-width="2" fill="none"/><path d="M-13 ${up - 17}Q-6 ${up - 5} 0 ${up - 5}T13 ${up - 17}Q6 ${up - 12} 0 ${up - 17}Q-6 ${up - 12} -13 ${up - 17}Z" fill="${LEAF2}"/>`
								: n < 9
									? stem + leaf(-2, up - 1, -76, 1) + leaf(2, up - 1, 76, 1) + flower(0, up - 15, 1.12, petal)
									: leaf(-30, up + 13, -80, 0.8) + leaf(30, up + 13, 80, 0.8) + flower(-25, up + 4, 0.76, pale) + flower(25, up + 4, 0.76, pale) + flower(0, up - 10, 1.12, petal),
		/* a skirt of leaves from the bud on */
		skirt =
			n >= 5
				? [-0.8, 0.8, -0.42, 0.42, 0]
						.map(
							k =>
								`<path transform="translate(${k * w} ${cy + h * (0.92 - Math.abs(k) * 0.34)}) rotate(${-k * 46}) scale(${w / 49})" d="M-15 -7Q0 -13 15 -7Q14 11 0 19Q-14 11 -15 -7Z" fill="${LEAF}" stroke="${LEAF2}" stroke-width="2.2" stroke-linejoin="round"/>`
						)
						.join("")
				: "",
		air = mix(c, "#d8f0ff", 0.55),
		wings =
			n < 7
				? ""
				: `<g class="wings">${[-1, 1].map(s => (n > 7 ? wing(s, w * 0.62, cy + 8, 34, 0.82, mix(air, c, 0.4)) : "") + wing(s, w * 0.66, cy - 4, n > 7 ? -6 : 6, n > 7 ? 1.05 : 0.78, air)).join("")}</g>`,
		star = n >= 8 ? `<path transform="translate(0 ${cy + h * 1.02}) scale(.56)" d="M0 -14L4.2 -4.6L14 -4L6.4 2.4L9 12L0 6.6L-9 12L-6.4 2.4L-14 -4L-4.2 -4.6Z" fill="#fff3c4" stroke="#e0a63c" stroke-width="2.4" stroke-linejoin="round"/>` : "",
		/* the last step: a ring of warm rays, like the sun on a wall */
		sun = n === 9 ? `<g class="sun">${Array.from({length: 14}, (_, i) => `<path d="M-8 -72L0 -92L8 -72Z" fill="#ffc861" transform="translate(0 8) rotate(${(360 / 14) * i})"/>`).join("")}<circle cy="8" r="75" fill="#f6b955"/><circle cy="8" r="64" fill="#fbd07c"/></g>` : "",
		r = Math.max(w, h),
		/* the smaller it is, the closer it is looked at in a small picture; whatever flies around it stays inside the round frame */
		z = near ? [50, 50, 58, 67, 74, 78, 82, 95, 104, 104][n] : 100,
		mid = near ? cy - (n < 2 ? 5 : n === 9 ? 8 : 16) : 0,
		inside = (x, y, r) => {
			const k = Math.min(1, (z * 0.84 - r) / Math.hypot(x, y - mid));
			return [x * k, mid + (y - mid) * k];
		},
		bit = (x, y, r) => spark(...inside(x, y, r), r * (near ? z / 90 : 1)),
		moon = inside(w + 24, up - 6, 12),
		little =
			(n > 7 && !bright
				? bit(-78, -34, 7) + bit(80, -26, 6) + bit(-70, 50, 5) + bit(74, 54, 7)
				: "") +
			(bright
				? bit(-w - 26, up + 2, 10) + bit(w + 26, up - 8, 12) + bit(w + 34, cy + 26, 7) + bit(-w - 32, cy + 34, 8)
				: ""),
		/* at rest: a leaf as a blanket and a small moon */
		cover = sleep && n
			? `<path d="M${-w - 9} ${cy + h * 0.52}Q0 ${cy + h * 0.2} ${w + 9} ${cy + h * 0.52}Q${w + 5} ${cy + h * 1.2} 0 ${cy + h * 1.24}T${-w - 9} ${cy + h * 0.52}Z" fill="${LEAF}" stroke="${LEAF2}" stroke-width="2.4"/><path d="M${-w + 2} ${cy + h * 0.72}Q0 ${cy + h * 0.52} ${w - 2} ${cy + h * 0.72}" stroke="${LEAF2}" stroke-width="2.4" stroke-linecap="round" fill="none"/><path transform="translate(${moon})" d="M4 -13A13 13 0 1 0 13 6A11 11 0 0 1 4 -13Z" fill="#fff0c2"/>`
			: "";
	return `<svg class="spr${still ? "" : " alive"}" viewBox="${-z} ${mid - z} ${z * 2} ${z * 2}" aria-hidden="true"><defs><radialGradient id="${id}a"><stop offset="0" stop-color="${c}" stop-opacity="${bright ? 0.95 : n ? 0.6 : 0.2}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><radialGradient id="${id}b" cx=".38" cy=".3" r=".85"><stop offset="0" stop-color="${mix(c, "#ffffff", 0.72)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, "#d9743a", 0.32)}"/></radialGradient></defs><circle class="halo" cy="${cy}" r="${Math.min(r * (bright ? 2.3 : 1.9), near ? 999 : 99 - cy)}" fill="url(#${id}a)"/>${sun}<g class="bob">${wings}${feet}<path d="${body}" fill="url(#${id}b)" stroke="${line}" stroke-width="2.6"/>${skirt}${star}${arms}${head}${eyes}${mouth}${cheeks}${cover}</g><g class="twk">${little}</g></svg>`;
}
