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
   Flat, of the same hand as ともる (js/tomoru.js): the colour of the body, two greens, one flower, and the face in the same night ink with the same eyes; no shine, no rim, no glow.
   mood: "awake", "bright" (today's goal is reached: arms up), "rest" (a free day, or night: under a leaf). It is never sad. */
export const BASE = "#ffdc8c";
const f1 = v => +v.toFixed(1),
	mix = (a, b, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join(""),
	INK = "#1f2a63",
	SUN = "#ffc93c",
	LEAF = "#6cc65f",
	LEAF2 = "#3f9d6c",
	/* a pointed leaf, a round first leaf, the wing of a maple seed: each grows up from 0 0 */
	POINT = "M0 0C-15-9-14-28 0-42 14-28 15-9 0 0Z",
	ROUND = "M0 0C-20-6-19-36 0-37 19-36 20-6 0 0Z",
	WING = "M0 0C-13-20-19-50-4-66 12-70 24-40 9 0Z",
	at = (x, y, r, s, d, c) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="${d}" fill="${c}"/>`,
	/* petals: round ones, or the five points of a star flower */
	flower = (x, y, s, c, star) =>
		`<g transform="translate(${x} ${y}) scale(${s})" fill="${c}">${[0, 72, 144, 216, 288].map(r => (star ? `<path d="M-9-2Q-12-14 0-27 12-14 9-2Z" transform="rotate(${r})"/>` : `<circle cy="-12.500" r="10.500" transform="rotate(${r})"/>`)).join("")}<circle r="7" fill="${SUN}"/></g>`,
	two = f => f(-1) + f(1);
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
/* o: {step: 0 to 9, col, mood}. The box is 200 × 200; a small character is shown closer with `near`. still: false lets it breathe (.alive) */
export function spiritSVG({step = 1, col = BASE, mood = "awake", near = false, still = true}) {
	const n = Math.max(0, Math.min(9, step)),
		[w, h, cy] = BODY[n],
		up = cy - h,
		sleep = !n || mood === "rest",
		bright = !!n && mood === "bright",
		c = n ? col : "#8b97cf",
		petal = c === "#ffa3c4" ? "#fff0cf" : "#ff9cbf",
		pale = mix(c, "#ffffff", 0.6),
		deep = mix(c, "#a5523a", 0.4),
		/* a drop with a small tip while it is a seed, then round */
		body =
			n < 2
				? `M0 ${up - 13}C7 ${up - 1} ${w} ${up + 9} ${w} ${cy + 2}C${w} ${cy + h * 0.72} ${w * 0.6} ${cy + h} 0 ${cy + h}S${-w} ${cy + h * 0.72} ${-w} ${cy + 2}C${-w} ${up + 9} -7 ${up - 1} 0 ${up - 13}Z`
				: `M0 ${up}C${w * 0.66} ${up} ${w} ${cy - h * 0.42} ${w} ${cy + h * 0.16}C${w} ${cy + h * 0.76} ${w * 0.62} ${cy + h} 0 ${cy + h}S${-w} ${cy + h * 0.76} ${-w} ${cy + h * 0.16}C${-w} ${cy - h * 0.42} ${-w * 0.66} ${up} 0 ${up}Z`,
		line = (d, col = INK) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${f1(w * 0.082)}" stroke-linecap="round" stroke-linejoin="round"/>`,
		/* the face of ともる, as large as the body asks for */
		q = w / 44,
		ex = 15 * q,
		face = two(s => (sleep ? line(`M${f1(s * ex - 6 * q)} ${cy}q${f1(6 * q)} ${f1(5 * q)} ${f1(12 * q)} 0`) : bright ? line(`M${f1(s * ex - 6 * q)} ${f1(cy + 3 * q)}q${f1(6 * q)} ${f1(-9 * q)} ${f1(12 * q)} 0`) : `<ellipse class="eye" cx="${f1(s * ex)}" cy="${cy}" rx="${f1(4.6 * q)}" ry="${f1(6.4 * q)}" fill="${INK}"/>`)) + (bright ? `<path d="M${f1(-8 * q)} ${f1(cy + 9 * q)}h${f1(16 * q)}a${f1(8 * q)} ${f1(9 * q)} 0 0 1${f1(-16 * q)} 0Z" fill="${INK}"/>` : line(`M${f1(-6 * q)} ${f1(cy + 11 * q)}q${f1(6 * q)} ${f1(6 * q)} ${f1(12 * q)} 0`)),
		arm = cy + h * (bright ? -0.12 : 0.3),
		limbs = (n > 2 ? two(s => `<ellipse cx="${s * w * 0.38}" cy="${cy + h - 1}" rx="${w * 0.25}" ry="${w * 0.17}" fill="${deep}"/>`) : "") + (n > 3 ? two(s => `<ellipse cx="${s * (w + 1)}" cy="${arm}" rx="${w * 0.15}" ry="${w * 0.29}" fill="${c}" transform="rotate(${s * (bright ? 48 : -24)} ${s * (w + 1)} ${arm})"/>`) : ""),
		pair = (d, r, s, y = 5, c = LEAF) => two(k => at(k, up - y, k * r, s, d, c)),
		head = [
			"",
			"",
			at(0, up - 13, 48, 0.85, ROUND, LEAF),
			pair(ROUND, 52, 1),
			pair(POINT, 62, 1.05) + at(0, up - 3, 0, 1.15, POINT, LEAF2),
			pair(POINT, 70, 1, 2) + `<path d="M0 ${up - 45}C17 ${up - 33} 18 ${up - 14} 0 ${up - 6}-18 ${up - 14}-17 ${up - 33} 0 ${up - 45}Z" fill="${petal}"/><path d="M-15 ${up - 21}Q-7 ${up - 19} 0 ${up - 27} 7 ${up - 19} 15 ${up - 21} 14 ${up - 5} 0 ${up - 3}-14 ${up - 5}-15 ${up - 21}Z" fill="${LEAF2}"/>`,
			pair(POINT, 76, 1.1, 1) + flower(0, up - 15, 1.15, petal),
			pair(POINT, 76, 1.1, 1) + flower(0, up - 15, 1.15, petal),
			pair(POINT, 76, 1.1, 1) + flower(0, up - 15, 1.1, "#ffffff", true),
			two(s => at(s * 30, up + 14, s * 80, 0.9, POINT, LEAF) + flower(s * 27, up + 4, 0.8, "#ffffff")) + flower(0, up - 10, 1.1, petal)
		][n],
		stem = n > 1 && n < 9 ? `<path d="M0 ${up + 4}v-${n === 2 ? 19 : 11}" stroke="${LEAF2}" stroke-width="5" stroke-linecap="round"/>` : "",
		/* a skirt of leaves from the bud on */
		skirt = n > 4 && !sleep ? [-0.8, 0.8, -0.42, 0.42, 0].map((k, i) => `<path transform="translate(${k * w} ${cy + h * (0.92 - Math.abs(k) * 0.34)}) rotate(${-k * 46}) scale(${w / 49})" d="M-15-7Q0-13 15-7 14 11 0 19-14 11-15-7Z" fill="${i < 2 || i > 3 ? LEAF : LEAF2}"/>`).join("") : "",
		wings = n > 6 ? `<g class="wings">${two(s => (n > 7 ? at(s * w * 0.6, cy + 14, s * (bright ? 86 : 100), 0.8, WING, mix(c, "#ffffff", 0.35)) : "") + at(s * w * 0.6, cy + 2, s * ((n > 7 ? 60 : 68) - (bright ? 22 : 0)), n > 7 ? 1.05 : 0.95, WING, pale))}</g>` : "",
		/* the last step sits in a large open flower, like the sun on a wall */
		sun = n > 8 ? `<g fill="${SUN}">${Array.from({length: 12}, (_, i) => `<ellipse cy="-70" rx="17" ry="24" transform="translate(0 8) rotate(${i * 30})"/>`).join("")}</g><circle cy="8" r="66" fill="#ffe08a"/>` : "",
		/* at rest: a leaf as a blanket, tucked in at both sides */
		b = f1(cy + h * 0.6),
		cover = sleep && n ? `<path d="M${-w - 5} ${b}Q0 ${cy + h * 0.3} ${w + 5} ${b}L${w + 7} ${cy + h * 0.8}Q${w + 2} ${cy + h + 5} ${w * 0.6} ${cy + h + 5}H${-w * 0.6}Q${-w - 2} ${cy + h + 5} ${-w - 7} ${cy + h * 0.8}Z" fill="${LEAF}"/>${line(`M0 ${f1(cy + h * 0.62)}V${f1(cy + h - 1)}M${f1(-w * 0.72)} ${f1(cy + h * 0.76)}l${f1(w * 0.16)} ${f1(h * 0.18)}M${f1(w * 0.72)} ${f1(cy + h * 0.76)}l${f1(-w * 0.16)} ${f1(h * 0.18)}`, LEAF2)}` : "",
		/* joy: two short strokes at each side of the head, as beside ともる when it waves; whoever has wings lifts them */
		joy = bright && n < 7 ? two(s => line(`M${f1(s * w * 0.98)} ${f1(up - 2)}l${f1(s * w * 0.15)} ${f1(-w * 0.17)}M${f1(s * w * 1.17)} ${f1(up + w * 0.26)}l${f1(s * w * 0.2)} ${f1(-w * 0.07)}`, SUN)) : "",
		z = near ? [50, 50, 58, 67, 74, 78, 82, 95, 104, 104][n] : 100,
		mid = near ? cy - (n < 2 ? 5 : n > 8 ? 8 : 16) : 0;
	return `<svg class="spr${still ? "" : " alive"}" viewBox="${-z} ${mid - z} ${z * 2} ${z * 2}" aria-hidden="true">${sun}<g class="bob">${wings}${limbs}<path d="${body}" fill="${c}"/>${skirt}${stem}${head}${face}${cover}</g><g class="twk">${joy}</g></svg>`;
}
