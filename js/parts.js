/* The shared parts of all screens, as text for innerHTML. What each one looks like stands at the end of js/app/app.css (classes u-…);
   tools/parts.html shows them all, docs/design/component-guidelines.md has a snippet of each. Words are made safe here (names of people come from outside);
   what is called html, pic or go is put in as it is. at: attributes of the element, already safe, like 'data-a="open" id="x"'. */
import {icon} from "./icons.js";
import {tomoruSVG} from "./tomoru.js";
import {seal} from "./marks.js";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`),
	hex = c => /^#[\da-f]{3,8}$/i.test(c || ""),
	pct = v => Math.round(Math.min(1, Math.max(0, +v || 0)) * 100);

/* the head of a sheet whose inside is written anew: icon, title, ✕ (data-shut closes the sheet it stands in). tag: h2 or h3; more: a small number */
export const sheetHead = (title, ic, {id, tag = "h2", more = "", close = true} = {}) =>
	`<div class="sh">${ic ? `<span class="sh-ic">${icon(ic)}</span>` : ""}<${tag}${id ? ` id="${id}"` : ""} tabindex="-1">${esc(title)}</${tag}>${more}${close ? `<button type="button" class="close" data-shut aria-label="閉じる">✕</button>` : ""}</div>`;

/* the small icon at the left of a row; tone says something only where a colour has a meaning (sun, mint, coral in a bar) */
export const tile = (ic, tone = "sky") => `<span class="u-tile" data-tone="${tone}">${icon(ic)}</span>`;

/* one row: the whole row is the button (or the link, or the label of its switch). sw: true or false makes a switch, val a value at the right, go: false takes the arrow away */
export function row({ic, tone, pic, title, sub, val, sw, go = true, href, at = ""}) {
	const in_ = `${pic || (ic ? tile(ic, tone) : "")}<span class="u-txt"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>${val == null ? "" : `<span class="u-val">${esc(val)}</span>`}`;
	if (sw != null) return `<label class="u-row">${in_}<input type="checkbox" role="switch" class="u-sw" ${at}${sw ? " checked" : ""}></label>`;
	const arrow = go ? `<i class="u-go"></i>` : "";
	return href ? `<a class="u-row" href="${esc(href)}" ${at}>${in_}${arrow}</a>` : `<button type="button" class="u-row" ${at}>${in_}${arrow}</button>`;
}
/* rows in a group with a heading */
export const group = (title, rows, ic) => `<section class="u-group">${title ? `<h3>${ic ? icon(ic) : ""}${esc(title)}</h3>` : ""}<div class="u-rows">${[].concat(rows).join("")}</div></section>`;

/* somebody: state is focus, break, on or off; pic is an <img> or a drawing of the character, without it the figure on the own colour */
export const person = ({name, state = "off", say, pic, color, right = "", at, tag = at ? "button" : "div"}) =>
	`<${tag} class="u-row u-person"${tag === "button" ? ' type="button"' : ""} ${at || ""}><span class="u-face" data-state="${esc(state)}"${hex(color) ? ` style="--c:${color}"` : ""}>${pic || icon("person")}</span><span class="u-txt"><b>${esc(name)}</b>${say ? `<small>${esc(say)}</small>` : ""}</span>${right}</${tag}>`;

/* an empty list, the first visit, praise: ともる beside a title and a sentence, no bubble. At most one on a screen, at most one button. Everything else is said in plain text */
export const say = (text, {mood = "happy", title, btn, at = "", main} = {}) =>
	`<div class="u-say"><span class="u-tm">${tomoruSVG(mood)}</span><div class="u-bub">${title ? `<b>${esc(title)}</b>` : ""}<p>${esc(text)}</p>${btn ? `<button type="button" class="btn${main ? " main" : ""}" ${at}>${esc(btn)}</button>` : ""}</div></div>`;

/* a ring that fills up (0 to 1), with something in its middle */
export const ring = (v, html = "") => `<span class="u-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43"/>${pct(v) ? `<circle class="on" cx="50" cy="50" r="43" pathLength="100" stroke-dasharray="${Math.max(2, pct(v))} 100" transform="rotate(-90 50 50)"/>` : ""}</svg><span>${html}</span></span>`;
/* the big card at the top of a page: ring, big figure with its unit, one sentence */
export const hero = ({v, mid = "", k, big, unit = "", text, html = ""}) =>
	`<div class="u-hero">${v == null ? "" : ring(v, mid)}<div class="u-txt">${k ? `<small>${esc(k)}</small>` : ""}<p class="u-big">${esc(big)}<span>${esc(unit)}</span></p>${text ? `<p>${esc(text)}</p>` : ""}</div>${html}</div>`;
/* a thick bar, 0 to 1. The name is for people who do not see it; color: the colour of a subject (#rrggbb) */
export const bar = (v, name, {tone = "", color} = {}) => `<span class="u-bar" role="progressbar" aria-label="${esc(name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct(v)}"${tone ? ` data-tone="${tone}"` : ""}><i style="width:${pct(v)}%${hex(color) ? `;background:${color}` : ""}"></i></span>`;

/* − value ＋. Wire it with onStep(element, n => …) */
export const stepper = ({v, min = 0, max = 999, step = 5, unit = "分", name, id = ""}) =>
	`<span class="u-step" role="group" aria-label="${esc(name)}"${id ? ` id="${id}"` : ""} data-v="${v}" data-min="${min}" data-max="${max}" data-step="${step}"><button type="button" class="u-round" data-by="-1" aria-label="${step}${esc(unit)}減らす"${v <= min ? " disabled" : ""}>−</button><output aria-live="polite"><b>${v}</b>${esc(unit)}</output><button type="button" class="u-round" data-by="1" aria-label="${step}${esc(unit)}増やす"${v >= max ? " disabled" : ""}>＋</button></span>`;
export function onStep(el, done) {
	el.addEventListener("click", e => {
		const b = e.target.closest("[data-by]");
		if (!b) return;
		const d = el.dataset,
			v = Math.min(+d.max, Math.max(+d.min, +d.v + b.dataset.by * d.step));
		d.v = v;
		el.querySelector("output b").textContent = v;
		el.querySelector('[data-by="-1"]').disabled = v <= +d.min;
		el.querySelector('[data-by="1"]').disabled = v >= +d.max;
		/* a button that has just been switched off gives the focus to its neighbour */
		if (b.disabled) el.querySelector("[data-by]:not(:disabled)")?.focus();
		done(v);
	});
}
/* two or three tabs, chips in one row that scrolls, or a joined row of a few short choices (minutes, 日・週・月). items: [key, words, icon?]; on: the chosen key; the key comes back in data-k */
export const tabs = (items, on, name) => `<div class="u-tabs" role="tablist" aria-label="${esc(name)}">${items.map(([k, x, ic]) => `<button type="button" role="tab" data-k="${esc(k)}" aria-selected="${k === on}">${ic ? icon(ic) : ""}${esc(x)}</button>`).join("")}</div>`;
export const chips = (items, on, name) => `<div class="u-chips" role="group" aria-label="${esc(name)}">${items.map(([k, x, ic]) => `<button type="button" class="u-chip" data-k="${esc(k)}" aria-pressed="${k === on}">${ic ? icon(ic) : ""}${esc(x)}</button>`).join("")}</div>`;
export const seg = (items, on, name) => `<div class="u-seg" role="group" aria-label="${esc(name)}">${items.map(([k, x]) => `<button type="button" data-k="${esc(k)}" aria-pressed="${k === on}">${esc(x)}</button>`).join("")}</div>`;
/* a number of time with its small unit: 25分. Every number of time in the app has this one style (.num) */
export const num = (n, unit = "分") => `<span class="num">${esc(n)}<small>${esc(unit)}</small></span>`;
/* the red stamp できた on what is done (i: which of the four prints, so that rows differ), and a price in あかり (the star) */
export const stamp = (word = "できた", i = 0) => `<span class="u-stamp">${seal(esc(word), i)}<span class="vh">${esc(word)}</span></span>`;
export const price = n => `<span class="u-price">${icon("spark")}${esc((+n).toLocaleString("ja"))}<span class="vh">あかり</span></span>`;
