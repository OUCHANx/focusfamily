/* The red marks of a teacher: はなまる for a goal that was reached, a plain まる for a day with some work, the stamp できた on a finished task. Always --stamp, always by hand:
   every line has its own small faults, and four stamps in a row are four different prints. Only drawings as text; what they mean stands in words beside them. */
const f1 = n => n.toFixed(1);
/* a soft line through points (Catmull-Rom) */
const flow = P => P.slice(1, -2).reduce((d, p, i) => {
	const a = P[i], b = P[i + 2], c = P[i + 3];
	return d + `C${f1(p[0] + (b[0] - a[0]) / 6)} ${f1(p[1] + (b[1] - a[1]) / 6)} ${f1(b[0] - (c[0] - p[0]) / 6)} ${f1(b[1] - (c[1] - p[1]) / 6)} ${f1(b[0])} ${f1(b[1])}`;
}, `M${f1(P[1][0])} ${f1(P[1][1])}`);
/* how far the hand slips from the true line, petal by petal */
const SLIP = [0.4, -1.8, 1.6, -0.6, 2.2, -1.2, 0.8, 1.9, -2, 0.6];
const pen = (d, w) => `<path fill="none" stroke="var(--stamp)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
/* small: few petals and one turn less, for the days of a week */
export function hanamaru(cls = "", small = false) {
	const turn = small ? 1.35 : 2.35,
		R = small ? 25 : 27,
		N = Math.round(turn * 12),
		coil = Array.from({length: N + 3}, (_, i) => {
			const k = Math.max(0, i - 1) / N,
				a = -1.9 + k * turn * Math.PI * 2,
				r = 3 + (R - 3) * k + SLIP[i % 10] * 0.35;
			return [50 + Math.cos(a) * r * 1.04, 51 + Math.sin(a) * r];
		}),
		n = small ? 6 : 8,
		a0 = -1.9 + turn * Math.PI * 2;
	let d = "";
	for (let i = 0; i < n; i++) {
		const s = SLIP[i],
			p = (a, r) => `${f1(50 + Math.cos(a) * r * 1.04)} ${f1(51 + Math.sin(a) * r)}`,
			w = (Math.PI * 2) / n,
			a = a0 + i * w + s * 0.02,
			b = a0 + (i + 1) * w + SLIP[i + 1] * 0.02;
		d += (i ? "" : "M" + p(a, R + 3)) + `C${p(a + w * 0.02, R + 20 + s)} ${p(b - w * 0.02, R + 21 - s)} ${p(b + (i === n - 1 ? 0.12 : 0), R + 3 + s * 0.5)}`;
	}
	return `<svg class="hana ${cls}" viewBox="0 0 100 100" aria-hidden="true">${pen(flow(coil), small ? 7 : 4.6)}${pen(d, small ? 7 : 4.6)}</svg>`;
}
/* まる: begins under, passes its own beginning */
export const maru = (i = 0) => `<svg class="hana maru" viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(${[0, 38, -25, 70][i % 4]} 50 50)">${pen("M38 84C16 76 12 44 27 27 45 9 78 16 85 41 91 66 70 88 46 86 40 85 34 81 29 76", 7)}</g></svg>`;
/* できた: ring and words, four prints of one stamp: turned, pressed and inked differently (the nicks show the paper) */
const PRESS = [
	["rotate(-13 50 50)", "M8 40l9 3-9 5zM70 88l3-9 6 6zM30 30l4 5-6 1z", 5],
	["rotate(6 50 50) translate(1 3)", "M83 22l-7 6 9 3zM20 78l8-4-2 8zM62 63l7 1-5 4z", 4],
	["rotate(-4 50 50) translate(-2 -2)", "M44 4l3 9 5-9zM91 58l-9-1 7 7zM40 66l3 5-7 1z", 5.6],
	["rotate(15 50 50) translate(0 1)", "M10 62l9-3-6 9zM60 95l-2-9 8 7zM72 36l5 4-6 2z", 4.4]
];
export const seal = (word, i = 0) => {
	const [turn, nicks, w] = PRESS[i % 4];
	return `<svg class="seal" viewBox="0 0 100 100" aria-hidden="true"><g transform="${turn}"><path fill="none" stroke="var(--stamp)" stroke-width="${w}" d="M50 7C75 6 93 26 93 50 93 75 74 93 50 93 25 94 7 74 7 50 7 26 26 7 50 7z"/><path fill="none" stroke="var(--stamp)" stroke-width="1.8" d="M50 15C70 14 85 30 85 50 85 70 70 85 50 85 30 86 15 70 15 50 15 30 31 15 50 15z"/><text x="50" y="${word.length > 2 ? 58 : 61}" text-anchor="middle" fill="var(--stamp)" font-weight="800" font-size="${word.length > 2 ? 23 : 31}">${word}</text><path fill="var(--card)" d="${nicks}"/></g></svg>`;
};
