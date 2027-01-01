import {tomoru} from "./tomoru.js";
import {hanamaru} from "./marks.js";
/* One window is five minutes. The same small window is lit everywhere a student sees time: how long a session will be, how much of it has passed, how much was studied on a day.
   Only drawings as text: no page, no storage, no clock. The colours stand in js/app/app.css (--lit, --unlit, --wall; the houses --hs-…). A window never stands for あかり (the star), an open place or a button. */
export const WIN = 5;
const count = min => Math.max(1, Math.ceil(min / WIN));

/* the wall of the timer: twelve windows are an hour, a longer session gets more storeys. A press on a window chooses its minutes (data-w) */
export function wall(min, max = 180) {
	const n = Math.round(min / WIN),
		all = Math.min(max / WIN, Math.max(12, Math.ceil(n / 12) * 12));
	return Array.from({length: all}, (_, i) => `<i data-w="${(i + 1) * WIN}"${i < n ? ' class="on"' : ""}></i>`).join("");
}

/* the windows of a running session: done (0 to 1) of them are lit, the one after them is just getting brighter */
export function lightsOf(min, done) {
	const n = Math.min(36, count(min)),
		at = done * n;
	return {n, light: Array.from({length: n}, (_, i) => Math.max(0, Math.min(1, at - i)))};
}
export const passingHTML = n => `<span class="w-pass${n > 18 ? " many" : ""}">${"<i></i>".repeat(n)}</span>`;

/* ---------- the street of the week ---------- */
const p = (c, d) => `<path class="${c}" d="${d}"/>`,
	n1 = v => +v.toFixed(1),
	/* a window; by day it has a warm frame (st-rim, stroke-width of the drawing), lit or not, so that both are of one size and a lit one is seen on a light wall */
	win = on => (on ? "st-on st-rim" : "st-off st-rim"),
	/* q: how large, 1 for the usual window */
	pane = (x, y, on, q = 1) => p(win(on), `M${n1(x)} ${n1(y + 3 * q)}a${3 * q} ${3 * q} 0 0 1 ${n1(6 * q)} 0v${n1(4.5 * q)}h${n1(-6 * q)}z`),
	/* seven different roofs, 46 wide, standing on y = 0 and reaching up; the first belongs to Monday */
	ROOF = [
		"M3 0a20 20 0 0 1 40 0z",
		"M0 0 23-19 46 0zM33-20h5v12h-5z",
		"M3 0v-8h40v8zM9-8v-5h28v5z",
		"M3 0 14-15h18L43 0zM21-23h4v9h-4z",
		"M3 0v-3l20-20 20 20v3z",
		"M3 0a10 10 0 0 1 20 0zM23 0a10 10 0 0 1 20 0z",
		"M1 0 8-10h30l7 10zM11-19h6v10h-6z"
	],
	/* and their colours by day (--hs-1 to 4): teal dome, orange, blue, rose. In the evening house and roof are one dark shape */
	HUE = [1, 2, 4, 3, 2, 1, 3],
	TOP = [20, 19, 13, 23, 23, 10, 10];
/* one house: i 0 to 6, min studied, st as in log.js (hit, on, now, none, next). A day with a reached goal has a small はなまる over its roof.
   Three windows in a row; more than two hours have four smaller ones, more than four hours five, so that a long day is a tall house and not a tower through the sky */
export function house(i, min, st) {
	const lit = Math.min(110, st === "hit" || st === "on" || st === "now" ? Math.ceil(min / WIN) : 0),
		n = lit > 48 ? 5 : lit > 24 ? 4 : 3,
		q = [1, 0.75, 0.6][n - 3],
		gap = (28 - (n - 1) * 11 * q) / 2 + 9 - 3 * q,
		rows = Math.max(st === "next" ? 1 : 2, Math.ceil(lit / n)),
		h = Math.round(rows * 10 * q) + 7,
		top = TOP[i] + 21,
		high = h + top;
	let s = "";
	for (let k = 0; k < rows * n; k++) s += pane(gap + (k % n) * 11 * q, h - 1 - 10 * q - Math.floor(k / n) * 10 * q, k < lit, q);
	return `<svg class="st-h st-${st}" viewBox="0 -${top} 46 ${high}" width="46" height="${high}" stroke-width="${q > 0.7 ? 1.5 : 0.9}" aria-hidden="true">${p("st-r" + HUE[i], ROOF[i])}<rect class="st-wall" x="3" y="-1" width="40" height="${h + 1}"/>${s}${st === "hit" ? hanamaru("", true).replace("<svg ", `<svg x="13" y="-${top}" width="20" height="20" `) : ""}</svg>`;
}

/* one day of the calendar: a window with four panes, more of them lit the longer the day was (0 to 4) */
export const dayWindow = n =>
	`<svg class="dw" viewBox="0 0 28 30" aria-hidden="true">${["M0 16.500h13V30H0z", "M15 16.500h13V30H15z", "M0 14.500V14A13 13 0 0 1 13 1v13.500z", "M15 14.500V1a13 13 0 0 1 13 13v.500z"].map((d, i) => p(i < n ? "st-on" : "st-off", d)).join("")}</svg>`;

/* ---------- the lighthouse of the quest book: a window for each finished task (0 to 4), the lamp room when the chapter is done. guest: ともる stands on the gallery (a mood) ---------- */
export function lighthouse(done, all, lamp, guest = "") {
	const w = i => {
		const y = 178 - i * 31;
		return `<path class="${win(i < done)}" d="M${68 - i * 0.6} ${y + 8}a8 8 0 0 1 16 0v8h-16z"/>`;
	};
	return `<svg class="lh${lamp ? " lit" : ""}" viewBox="0 0 150 226" stroke-width="3" aria-hidden="true">
		${lamp ? `<path class="lh-ray" d="M78 34-60-14v84zM78 34 230-30v110z"/>` : ""}
		<path class="st-wall" d="M34 226 46 62h60l12 164z"/><path class="st-r2" d="M${guest ? "30 54h112" : "36 54h80"}v8H${guest ? 30 : 36}zM46 24a30 24 0 0 1 60 0zM74-6h4v10h-4zM42.800 106h66.400l.400 5H42.400zM38.200 168h75.600l.400 5H37.800z"/><path class="st-wall" d="M50 22h52v32H50z"/>
		<path class="${win(lamp)}" d="M57 28h38v22H57z"/><path class="st-wall" d="M74.500 26h3v26h-3z"/>
		${Array.from({length: all}, (_, i) => w(i)).join("")}
		<path class="st-land" d="M0 226c10-14 26-18 40-16l70-2c16 0 30 6 40 18z"/>${guest ? `<g transform="translate(122 54.500) scale(.36)">${tomoru(guest)}</g>` : ""}</svg>`;
}

/* today's goal as a small house of our own: its four windows light up one after the other with the share of the goal, all of them only when it is reached */
export const goalHouse = (ratio, done) => {
	const n = done ? 4 : ratio > 0 ? Math.max(1, Math.min(3, Math.floor(ratio * 4))) : 0,
		c = i => win(i < n);
	return `<svg class="ring gwin${done ? " full" : ""}" viewBox="0 0 36 36" stroke-width="2.4" aria-hidden="true"><path class="st-wall" d="M18 6 31 15.500V33a1.500 1.500 0 0 1-1.500 1.500h-23A1.500 1.500 0 0 1 5 33V15.500z"/><path class="st-r2" d="M18 1.500 34.500 14 32 17 18 6.500 4 17 1.500 14z"/><path class="${c(2)}" d="M9.500 19.500v-1A7 7 0 0 1 16.500 11.500v8z"/><path class="${c(3)}" d="M19.500 19.500v-8a7 7 0 0 1 7 7v1z"/><path class="${c(0)}" d="M9.500 22.500h7v8h-7z"/><path class="${c(1)}" d="M19.500 22.500h7v8h-7z"/></svg>`;
};
