/* A small celebration made of shapes: stars, hearts, dots and paper strips fly once and are gone. Every piece is invisible while it does not move, so nothing is left standing when motion is reduced. */
import {icon} from "./icons.js";
const COL = ["#ffc93c", "#ff8b68", "#5cc9a7", "#74bdf3", "#aa9cf4", "#ff9fba"];
/* n pieces that fly up to `far` points; each has its own way, turn and moment (the golden angle spreads them evenly without a pattern) */
export const pieces = (n, far) =>
	Array.from({length: n}, (_, i) => {
		const a = i * 2.39996,
			d = far * (0.45 + ((i * 37) % 56) / 100),
			big = i % 3 === 0,
			way = `--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d * 0.8 - far * 0.25)}px;--r:${((i * 97) % 480) - 240}deg;--w:${(i % 7) * 30}ms`;
		return big ? `<i class="ic-p" style="${way}">${icon(i % 9 ? "spark" : "heart")}</i>` : `<i class="${i % 2 ? "dot" : "strip"}" style="${way};--c:${COL[i % 6]}"></i>`;
	}).join("");
/* at the place that was pressed */
export function burst(x, y, big) {
	const e = document.createElement("div");
	e.className = "fly fxb";
	e.setAttribute("aria-hidden", "true");
	e.style.left = x + "px";
	e.style.top = y + "px";
	e.innerHTML = pieces(big ? 30 : 14, big ? 150 : 74);
	(document.querySelector("dialog[open]") || document.body).appendChild(e);
	setTimeout(() => e.remove(), 1700);
}
