/* The street of the town as a flat drawing: while a place is being made, on the way to one, and where there is no 3D. The houses stand in their real order around the square, the roofs in
   the colours of the 3D town, a light behind every door. By day the walls are light, in the evening dark, like the drawn houses of 記録 (--hs-…). Their windows stay unlit: a lit window is study time (js/windows.js).
   sceneSVG("grand"): that house in the middle; "town", "offline": the library. 1440 wide and 132 high, cut at the sides, never at the ground: a phone sees the middle. sit: ともる waits on its roof.
   A house is drawn around its foot: x = 0 its middle, y = 0 the ground. The sky behind it is the one of 記録 (--sky1 …). It is also the head of some pages beside the app (tools/pages.mjs) */
import {tomoru} from "./tomoru.js";

const p = (c, d) => `<path fill="var(--${c})" d="${d}"/>`,
	w = d => p("hs-wall", d),
	ink = d => p("wall", d),
	r = (c, d) => p("sc-" + c, d),
	arch = (c, x, y, a, h) => p(c, `M${x - a / 2} ${y}v${a / 2 - h}a${a / 2} ${a / 2} 0 0 1 ${a} 0v${h - a / 2}z`),
	/* the warm frame of a light behind a light wall; in the evening it is not there */
	win = (y, ...X) => X.map(x => arch("hs-off", x, y, 8, 12)).join(""),
	door = (x, a = 13, h = 23) => arch("hs-rim", x, 0, a + 3, h + 1.5) + arch("lit", x, 0, a, h),
	dot = (c, x, y, q) => `<circle fill="var(--${c})" cx="${x}" cy="${y}" r="${q}"/>`;
/* [where its roof ends, the drawing] */
const HOUSE = {
	grand: [76, r("dome", "M-27-44a27 28 0 0 1 54 0zM-2-78h4v8h-4z") + w("M-31-46h62v12h23v5h-3V0h-102v-29h-3v-5h23z") + win(-7, -41, -26, 26, 41) + door(0, 15, 25)],
	train: [70, r("blue", "M-48-32a48 38 0 0 1 96 0z") + w("M-48 0v-34h9a39 28 0 0 1 78 0h9V0z") + dot("sky5", 0, -40, 10) + ink("M-1.200-47h2.400v6l5 3-1.200 2-6.200-3.500z") + win(-7, -35, 35) + door(-15) + door(0) + door(15)],
	light: [88, r("red", "M-12-76a12 11 0 0 1 24 0z") + w("M-12-77h24v13h5v5h-6L16 0h-32l5-59h-6v-5h5z") + r("red", "M-10-38l21-7 1 13-23 8z") + `<path fill="var(--hs-off)" d="M-7-74H7v9H-7z"/>` + door(0, 10, 18)],
	green: [54, r("green", "M-36 0v-20a36 34 0 0 1 72 0V0z") + `<path fill="none" stroke="var(--hs-wall)" stroke-width="3" d="M-36 0v-20a36 34 0 0 1 72 0V0M-36-21h72M0-54v54M-16 0v-21q0-22 16-33 16 11 16 33V0"/>` + w("M-39-5h78v5h-78z") + door(0)],
	cafe: [66, r("red", "M-41-30 0-68 41-30z") + w("M-31 0v-36L0-64l31 28V0zM17-70h9v22h-9z") + r("red", "M-41-30 0-68 41-30l-4 5L0-59l-37 34z") + win(-9, -17, 17) + win(-32, 0) + door(0)],
	bloom: [66, w("M-28 0v-36h56V0z") + r("pink", "M-40-30C-37-54-24-66 0-66s37 12 40 36a10 10 0 0 1-20 0 10 10 0 0 1-20 0 10 10 0 0 1-20 0 10 10 0 0 1-20 0z") + win(-6, -17, 17) + door(0, 12, 18)],
	my: [58, r("teal", "M-34-26 0-58l34 32z") + w("M-26 0v-28L0-52l26 24V0zM11-60h8v16h-8z") + r("teal", "M-34-26 0-58l34 32-4 4.500L0-49.500l-30 28z") + win(-8, 15) + door(-5)],
	obs: [70, r("blue", "M-31-39a31 31 0 0 1 62 0z") + p("hs-wall", "M4-72l12 5-9 28H-3zM-35-42h70v6h-4V0h-62v-36h-4z") + win(-10, -19, 19) + door(0)],
	night: [88, r("lilac", "M-38-30C-18-40-8-62-3-90 4-62 18-40 38-30z") + w("M-25-33h50V0h-50z") + win(-9, 14) + door(-7)],
	roof: [64, w("M-32-60h64V0h-64z") + r("red", "M-36-64h72v7h-72zM-32-26h64l4 8h-72z") + w("M8-80h16v17H8z") + win(-36, -20, 0, 20) + door(0, 12, 17)],
	wa: [58, r("lilac", "M-54-28c15-3 21-10 25-20h58c4 10 10 17 25 20zM-24-52h48l-5-7h-38z") + w("M-38-28h76V0h-76zM-17-53h34v6h-34z") + win(-8, -26, 26) + door(0, 17, 21)],
	class: [84, r("green", "M-56-36l8-17h96l8 17zM-14-76 0-88l14 12z") + w("M-50-37h100V0H-50zM-11-77h22v26h-22z") + dot("hs-rim", 0, -64, 8.5) + dot("sky5", 0, -64, 7) + win(-11, -38, -23, 23, 38) + door(0, 15, 24)]
};
const ALL = Object.keys(HOUSE);
export function sceneSVG(kind = "town", sit = false) {
	const k = Math.max(0, ALL.indexOf(kind)),
		at = i => HOUSE[ALL[(k + i + 24) % 12]],
		put = (x, y, s, d) => `<g transform="translate(${x} ${y}) scale(${s})">${d}</g>`,
		row = (n, f) => Array.from({length: n}, (_, i) => f(i - (n >> 1))).join("");
	return `<svg class="scene-art" viewBox="0 0 1440 132" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">${
		/* the roofs behind them are only a shade in the sky */
		`<g class="sc-far">${row(13, i => put(778 + i * 116, 134, 0.92, ink("M-34 0v-46L-6-74 22-46V0zM26 0v-60h30V0z")))}</g>` +
		row(13, i => put(720 + i * 116, 132, i ? 0.86 : 1, at(i)[1])) +
		(sit ? `<g class="sc-tm">${put(720, 133 - at(0)[0], 0.32, tomoru("happy"))}</g>` : "")
	}</svg>`;
}
