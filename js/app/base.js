/* Small helpers everybody uses: $, which sheet is open, the heights of sheets and panels (Float), esc() for texts in HTML, addresses of the own files (asset), the study day that begins at 4:00. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./words.js";
import {now} from "./prefs.js";
import {Toast} from "./toast.js";
import {Snug} from "./timerview.js";
import {Bar} from "./bar.js";
import {Coach, Hint} from "./coach.js";
export {$, oneMain, keepFocus, keyOn, pressTime, samePress, isUp, must, firstPaint, PHONE, WIDE, TIGHT, headOf, Float,
	esc, asset, DAY_FROM, ymd, studyDate, dayKey, monthKey, dayDiff, copyOf, isObj};
/* ---- end of links ---- */
const $ = id => document.getElementById(id);
/* Safari before 16 has no rounded box on a canvas: the same box out of four arcs (the flat character, the pictures to share). r: one number, or one for each corner from the top left on */
CanvasRenderingContext2D.prototype.roundRect ||= function (x, y, w, h, r) {
	const [a, b = a, c = a, d = b] = [r].flat().map(v => Math.min(v, w / 2, h / 2));
	this.moveTo(x + a, y);
	this.arcTo(x + w, y, x + w, y + h, b);
	this.arcTo(x + w, y + h, x, y + h, c);
	this.arcTo(x, y + h, x, y, d);
	this.arcTo(x, y, x + w, y, a);
	this.closePath();
};
/* a panel or sheet lies over the page (the docked list of friends of a PC does not) */
/* one orange button per panel: the first of these that is there keeps its colour, the others are plain */
const ONE = [
	"ok",
	"age",
	"cyes",
	"go",
	"gcreate",
	"gjoin",
	"gsearch",
	"pljoin",
	"gpjoin",
	"copy",
	"gcopy"
].map(a => `[data-a=${a}].main`);
const oneMain = el => {
	const k = ONE.map(q => el.querySelector(q)).find(Boolean) || el.querySelector(".net-go");
	for (const b of el.querySelectorAll(".main")) if (b !== k) b.classList.remove("main");
};
/* A list is drawn anew: whoever uses the keyboard stays on the same button. When that one is gone they go to the open tab, or to the nearest button that is left */
function keepFocus(el, draw) {
	const a = el.contains(document.activeElement) && document.activeElement.closest("button"),
		all = () => [...el.querySelectorAll("button")],
		at = a ? all().indexOf(a) : 0,
		same =
			a &&
			(a.id
				? "#" + a.id
				: a
						.getAttributeNames()
						.filter(n => n.startsWith("data-"))
						.map(n => `[${n}="${CSS.escape(a.getAttribute(n))}"]`)
						.join(""));
	draw();
	if (!a || el.contains(document.activeElement)) return;
	const near = all()
		.map((b, i) => [Math.abs(i - at), b])
		.filter(([, b]) => !b.disabled)
		.sort(([x], [y]) => x - y)[0]?.[1];
	((same && el.querySelector(same)) || el.querySelector("[role=tab][aria-selected=true]") || near)?.focus({
		preventScroll: true
	});
}
/* What a key would press now. A click with the mouse leaves the focus on its button, too, but nobody has gone there with the keyboard: then the space bar belongs to the timer, as it is said under はじめる */
let byMouse = false;
addEventListener("pointerdown", () => (byMouse = true), true);
addEventListener("keydown", e => e.key === "Tab" && (byMouse = false), true);
const keyOn = e =>
	byMouse && e.code === "Space" ? null : document.activeElement?.closest("button,a,summary");
/* A button that asks twice: a double tap is one press. Its two halves lie close together, but on a slow device a picture that takes half a second can be drawn between them, and the second one is worked off late: so the times of
   the clicks themselves have to lie apart, too */
let clickAt = 0;
addEventListener("click", e => (clickAt = e.timeStamp), true);
const pressTime = () => [Date.now(), clickAt];
const samePress = ([at, click]) => Math.min(Date.now() - at, clickAt - click) < 350;
/* A mouse that slips a little while its button is down begins to drag a link away, and the browser gives no click then: nothing would open */
addEventListener("dragstart", e => e.target.closest?.("a") && e.preventDefault());
const isUp = id => !$(id).hidden && !$(id).classList.contains("docked");
/* A sheet that has to be answered: neither Esc nor the Back button of a phone puts it away (closedby="none" in index.html). Chromium before 134 does not know that and lets a page refuse it only once,
   until something is pressed on the page again: there the sheet comes back at once, as long as it still has to be answered */
const must = (id, still) => {
	const d = $(id);
	d.addEventListener("cancel", e => still() && e.preventDefault());
	d.addEventListener("close", () => still() && !d.open && d.showModal());
};
/* floating panels never sit on top of each other or on the buttons: each open panel starts below the buttons above it, ends above the
   bottom bar, and panels in the same column stack. While a sheet or the reward card is open, the side panels step back. */
/* phones: the timer panel is a bottom sheet (same condition as the CSS block "phones (up to 600px wide…") */
const firstPaint = new Promise(r => {
	requestAnimationFrame(() => setTimeout(r));
	setTimeout(r, 1500);
});
const PHONE = matchMedia("(max-width:600px),(max-height:499.98px)");
/* not tall enough for two panels in the right column (timer, speaker, chat): opening one puts the other away */
/* PC: larger controls, the friends list as a column (the same condition as the CSS block "PC and wide tablets") */
const WIDE = matchMedia("(min-width:1024px)");
const TIGHT = matchMedia("(max-width:600px),(max-height:999.98px)");
/* .stuck: the list of a sheet has been moved up, the title no longer stands over the picture (the glow around its words goes) */
const headOf = el =>
	el.matches?.(".sheet,.places,.drawer") && el.classList.toggle("stuck", el.scrollTop > 56);
const Float = (() => {
	let q = 0;
	const st = $("stage"),
		PANELS = ["prof", "chatP", "spkP", "hudL"],
		SHEETS = ["drawer", "places", "friends", "bcard", "reward"];
	const shown = e => e && !e.hidden && getComputedStyle(e).display !== "none",
		/* the docked list of friends of a PC is a column beside the 3D view, not a sheet over it */
		open = id => shown($(id)) && !$(id).classList.contains("docked");
	const run = () => {
		q = 0;
		for (const id of SHEETS) headOf($(id));
		if (!st) return;
		if (!shown(st) || !st.getClientRects().length) {
			/* on a page only the two sheets of the bottom bar can be open: their place is written in the style sheet */
			for (const id of ["drawer", "friends"])
				for (const k of ["top", "bottom", "max-height", "transform"]) $(id).style.removeProperty(k);
			Bar.quiet();
			return;
		}
		Coach.sync();
		/* measuring lets go of the heights for a moment, which would throw every scrolled panel back to its top */
		const at = [...PANELS, ...SHEETS]
			.map($)
			.filter(e => shown(e) && e.scrollTop)
			.map(e => [e, e.scrollTop]);
		$("hudL").style.removeProperty("height");
		panels();
		if (open("reward")) fitReward();
		Coach.place();
		Snug.fit();
		for (const [e, y] of at) if (e.scrollTop !== y) e.scrollTop = y;
		Toast.place();
		Bar.quiet();
		if ([...PANELS, ...SHEETS].some(open)) Hint.hide();
	};
	/* the reward card never cuts a line in half: while something is hidden below its edge, the least important things step back one after the other (.f1 to .f5) */
	const fitReward = () => {
		const el = $("reward"),
			b = el.querySelector(".rbody"),
			over = () => b && b.scrollHeight > b.clientHeight + 1;
		/* somebody opened the list: it is read by scrolling, and nothing steps back any more */
		if (b?.querySelector("details[open]")) return panels();
		for (let n = 1; n < 6; n++) el.classList.remove("f" + n);
		if (!b) return;
		panels();
		for (let n = 1; n < 6 && over(); n++) {
			el.classList.add("f" + n);
			panels();
		}
	};
	const panels = () => {
		const box = e => e.getBoundingClientRect(),
			across = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4;
		/* the top-left row (back, place, wallet) stops before the round buttons on the right (also while a sheet is open); done first, because it moves the chips measured below */
		{
			const tl = st.querySelector(".hud.tl"),
				tr = st.querySelector(".hud.tright");
			if (tl && tr && shown(tr)) {
				tl.style.removeProperty("max-width");
				const a = box(tl),
					b = box(tr);
				if (a.right > b.left - 6)
					tl.style.setProperty("max-width", Math.max(120, b.left - 6 - a.left) + "px", "important");
			}
		}
		const S = st.getBoundingClientRect(),
			sheet = SHEETS.some(open);
		st.classList.toggle("sheet-open", sheet);
		/* the same for a browser that does not know :has() (last block of app.css) */
		for (const [k, ...ids] of [
			["card-open", "prof", "chatP", "spkP"],
			["act-open", "myAct"],
			["sess-open", "sessBar"]
		])
			st.classList.toggle(
				k,
				ids.some(id => !$(id).hidden)
			);
		const above = [...st.querySelectorAll(".hud.tl .chip,.hud.tright")]
				.filter(e => shown(e) && e.offsetParent && getComputedStyle(e).visibility !== "hidden")
				.map(box),
			below = ["menu", "sessBar", "myBar"]
				.map($)
				.filter(e => shown(e) && e.offsetParent)
				/* the bar at the edge carries the sheets: they stand on it without a gap */
				.map(e => {
					const b = box(e);
					return e.id === "menu" ? {left: b.left, right: b.right, top: b.top + 8, bottom: b.bottom} : b;
				}),
			/* the message that a long list makes room for (Slot): the lists only, a card keeps its height */
			low = $("toast").dataset.low && shown($("toast")) ? [box($("toast"))] : [],
			LISTS = ["drawer", "places", "friends"],
			placed = [];
		/* a window that is almost closed: a sheet lies over the buttons above it, or nothing of it could be read */
		if (S.height < 340 && (sheet || open("hudL"))) above.length = 0;
		/* on a phone the coach card needs its line above the sheet */
		if (Coach.k && PHONE.matches) {
			const c = box($("coach")),
				y = Coach.top();
			above.push({left: S.left, right: S.right, top: y, bottom: y + c.height});
		}
		/* a sheet that would reach over the top buttons or the bottom bar gets shorter and scrolls */
		for (const id of SHEETS) {
			const e = $(id);
			for (const k of ["top", "bottom", "max-height", "transform"]) e.style.removeProperty(k);
			if (!open(id)) continue;
			const r = box(e);
			/* the reward card opens with a small jump: its place counts, not the smaller picture of that moment */
			if (id === "reward") {
				r.y -= (e.offsetHeight - r.height) / 2;
				r.height = e.offsetHeight;
			}
			let top = r.top,
				end = r.bottom,
				lid = S.top + 8;
			for (const a of above) if (across(a, r)) lid = Math.max(lid, a.bottom + 8);
			top = Math.max(top, lid);
			let floor = S.bottom - 8;
			for (const b of LISTS.includes(id) ? [...below, ...low] : below)
				if (id !== "reward" && across(b, r)) floor = Math.min(floor, b.top - 8);
			if (id !== "reward") {
				/* pushed down by the chips above: it moves down as a whole while there is room, and only then gets shorter */
				if (top > r.top) end = top + r.height;
				end = Math.min(end, floor);
			}
			/* pushed up by the bar below it: it moves up as a whole while there is room, and only then gets shorter */
			if (end < r.bottom) top = Math.max(lid, Math.min(top, end - r.height));
			if (id === "reward") {
				const m = $("menu");
				if (shown(m)) {
					const b = box(m);
					if (across(b, r) && b.top - 8 < end) end = b.top - 8;
					/* pushed down by the buttons above: it moves down as a whole while there is room, and only then gets shorter */
					if (top > r.top) end = Math.max(end, Math.min(b.top - 8, top + r.height));
					/* cut off by the bar below: it moves up while there is room */
					if (end < r.bottom) top = Math.max(lid, Math.min(top, end - r.height));
				}
			}
			if (top > r.top || end < r.bottom) {
				e.style.setProperty("top", top - S.top + "px", "important");
				e.style.setProperty("bottom", S.bottom - end + "px", "important");
				e.style.setProperty("max-height", end - top + "px", "important");
				e.style.overflowY = "auto";
				if (id === "reward" || e.classList.contains("mid"))
					e.style.setProperty("transform", "translateX(-50%)", "important");
			}
		}
		if (sheet) return;
		const ph = PHONE.matches;
		if (ph)
			for (const k of ["top", "bottom", "max-height", "visibility", "overflow-y"])
				$("hudL").style.removeProperty(k);
		for (const id of PANELS) {
			const e = $(id);
			if (shown(e) && (e.classList.contains("min") || (ph && id === "hudL"))) below.push(box(e));
		}
		for (const id of PANELS) {
			const e = $(id);
			if (!shown(e) || e.classList.contains("min") || (ph && id === "hudL")) continue;
			for (const k of ["top", "bottom", "max-height", "visibility"]) e.style.removeProperty(k);
			const r = box(e);
			let top = r.top;
			for (const a of [...above, ...placed]) if (across(a, r) && a.bottom + 8 > top) top = a.bottom + 8;
			let end = S.bottom - 8;
			for (const b of below) if (across(b, r) && b.top - 8 < end) end = b.top - 8;
			if (end - top < 90) {
				e.style.setProperty("visibility", "hidden", "important");
				continue;
			}
			e.style.setProperty("top", top - S.top + "px", "important");
			e.style.setProperty("bottom", "auto", "important");
			if (r.height > end - top) e.style.setProperty("max-height", end - top + "px", "important");
			e.style.overflowY = "auto";
			placed.push({left: r.left, right: r.right, top, bottom: Math.min(top + r.height, end)});
		}
	};
	const later = () => {
		if (!q) q = requestAnimationFrame(run);
	};
	if (st) {
		const mo = new MutationObserver(later);
		for (const e of [st, $("over")])
			mo.observe(e, {subtree: true, attributes: true, attributeFilter: ["hidden"]});
		mo.observe($("friends"), {childList: true});
		/* a line that comes or goes in the card (a friend asks, the answer is given) changes its height */
		mo.observe($("bcard"), {childList: true, subtree: true});
		/* the reward card grows while it opens: measured again when it stands */
		$("reward").addEventListener("animationend", later);
		/* an opened list comes to the top of what is scrolled there */
		$("reward").addEventListener(
			"toggle",
			e => e.target.open && setTimeout(() => e.target.scrollIntoView({block: "start"}), 60),
			true
		);
		for (const id of PANELS) $(id) && mo.observe($(id), {childList: true});
		addEventListener("resize", later);
	}
	return {later};
})();

const esc = s =>
	String(s).replace(
		/[&<>"']/g,
		c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]
	);
const asset = f => (FILES[f] ? f + "?v=" + FILES[f] : f);
/* the study day starts at 4 in the morning: studying until 1:30 belongs to the evening before. Every "today", week and month in the app goes through these helpers; only stored times are converted, nothing stored changes. */
const DAY_FROM = 4;
/* calendar date of a Date object as "2026-12-23" */
const ymd = d =>
	d.getFullYear() +
	"-" +
	String(d.getMonth() + 1).padStart(2, "0") +
	"-" +
	String(d.getDate()).padStart(2, "0");
/* a Date whose calendar fields are those of the study day the moment belongs to */
const studyDate = (at = now()) => new Date(+new Date(at) - DAY_FROM * 3600e3);
const dayKey = at => ymd(studyDate(at));
const monthKey = at => dayKey(at).slice(0, 7);
const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
/* older phones have no structuredClone */
const copyOf = x => JSON.parse(JSON.stringify(x));
const isObj = x => !!x && typeof x === "object" && !Array.isArray(x);
