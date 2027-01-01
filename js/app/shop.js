/* あかり, the garden and its things, the shop for furniture. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./panel.js";
import {I18N} from "./words.js";
import {$, PHONE, asset, esc} from "./base.js";
import {merge3, store} from "./store.js";
import {P, indoors, t, visiting} from "./prefs.js";
import {timed, track} from "./records.js";
import {Toast, msg} from "./toast.js";
import {sheetYield} from "./places.js";
import {updateMenu} from "./bar.js";
import {openStore, renderStore, setStoreTab} from "./closet.js";
import {Buy} from "./buy.js";
import {Map3D} from "./map3d.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
export {onHouse, CATALOG, MC, saveMC, itemName, REDUCED_UI, renderAkari, TWICE, twice, PAY, thumb, openShop, openInv,
	bought, drawShop, lastBoost, setLastBoost, REDUCED};
/* ---- end of links ---- */
/* ---------- My City: study earns light (あかり); spend it on things for your own district ---------- */
/* the north-west corner of a garden holds the house and the study desk: nothing can be placed there */
const onHouse = (x, z) => x < 5 && z < 6;
const CATALOG = {
	path: [5, 1, 1],
	flower: [20, 1, 1],
	bush: [15, 1, 1],
	fence: [10, 1, 1],
	tree: [30, 1, 1],
	sakura: [80, 1, 1],
	lamp: [40, 1, 1],
	vending: [60, 1, 1],
	bench: [35, 2, 1],
	desk: [120, 2, 1],
	sofa: [120, 2, 1],
	armchair: [70, 1, 1],
	bed: [150, 1, 2],
	shelf: [90, 1, 1],
	floorlamp: [50, 1, 1],
	lowtable: [60, 2, 1],
	cactus: [25, 1, 1],
	rug: [40, 2, 1],
	frame: [20, 1, 1],
	crate: [30, 1, 1],
	ctable: [80, 1, 1],
	hydrant: [15, 1, 1],
	watertower: [250, 2, 2],
	pond: [150, 3, 2],
	fountain: [200, 3, 3],
	statue: [600, 2, 2],
	house: [300, 3, 3],
	cafe: [450, 4, 3],
	books: [500, 4, 3],
	clock: [800, 2, 2],
	/* the large goals: weeks of study, not one session */
	gazebo: [1500, 3, 3],
	treehouse: [2200, 3, 3],
	beacon: [3000, 3, 3]
};
/* not sold any more; who has one keeps it */
const SHOP_OUT = new Set(["floorlamp"]);
const MC = Object.assign({items: [], inv: {}, akari: 0, seeded: false, nk: 1}, store.get("mycity", {}));
const saveMC = () => store.set("mycity", MC);
store.here.mycity = () => MC;
store.live.mycity = (x, base) => {
	const n = merge3(base || {}, MC, x, !!base);
	for (const k of Object.keys(MC)) if (!(k in n)) delete MC[k];
	Object.assign(MC, n);
};
const itemName = k => t("it_" + k);
const REDUCED_UI = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rollTo = (el, to) => {
	const from = +(el.dataset.v ?? to);
	el.dataset.v = to;
	if (from === to || REDUCED_UI) {
		el.textContent = to.toLocaleString();
		return;
	}
	const t0 = performance.now(),
		d = Math.min(900, 240 + Math.abs(to - from) * 8);
	const step = t => {
		const k = Math.min(1, (t - t0) / d),
			e = 1 - Math.pow(1 - k, 3);
		el.textContent = Math.round(from + (to - from) * e).toLocaleString();
		if (k < 1) requestAnimationFrame(step);
	};
	requestAnimationFrame(step);
};
function renderAkari() {
	const el = $("akari");
	if (el) el.innerHTML = `${ic("spark", "cur")}<b>${esc(MC.akari.toLocaleString())}</b> ${esc(t("akari"))}`;
	const w = $("wallet");
	if (!w.dataset.ok) {
		const all = [["akari", "spark", "", "wAk"], ...(PAY ? [["coins", "coin", "", "wCo"]] : [])];
		w.title = t("wkTip", {n: all.map(([k]) => t(k)).join("・")});
		w.innerHTML = all
			.map(
				([k, i, c, id]) =>
					`<span>${ic(i, c)}<span class="vh">${esc(t(k))}</span><b class="n" id="${id}"></b></span>`
			)
			.join("");
		w.dataset.ok = 1;
	}
	/* a counter appears when it means something: あかり with the first reward. The days of study are not a counter up here: they stand in 記録 and in the sheet of today's goal */
	const show = {wAk: timed.length > 0, ...(PAY ? {wCo: timed.length > 0} : {})};
	for (const k in show) $(k).parentElement.hidden = !show[k];
	w.hidden = indoors() || visiting() || !Object.values(show).some(Boolean);
	rollTo($("wAk"), MC.akari);
	if (PAY) rollTo($("wCo"), MC.coins || 0);
}
$("wallet").onclick = () => openStore("shop");
/* phones: drag a sheet or side panel down by its top to close it; Esc closes the open panel */
{
	const close = el => {
		if (el.tagName === "DIALOG") {
			if (el.id !== "cc" || P.avatar) el.close();
		} else if (el.id === "hudL") sheetYield();
		else el.hidden = true;
	};
	const dragClose = el => {
		let y0 = null,
			id = null;
		el.addEventListener("pointerdown", e => {
			if (e.pointerType === "mouse" || (el.id === "hudL" && (!PHONE.matches || el.classList.contains("min"))))
				return;
			const r = el.getBoundingClientRect();
			if (e.clientY - r.top > 64 || e.target.closest("button,input,select,textarea,a")) return;
			y0 = e.clientY;
			id = e.pointerId;
			el.style.transition = "none";
		});
		el.addEventListener("pointermove", e => {
			if (e.pointerId !== id || y0 == null) return;
			const dy = Math.max(0, e.clientY - y0);
			el.style.translate = `0 ${dy}px`;
		});
		const up = e => {
			if (e.pointerId !== id || y0 == null) return;
			const dy = e.clientY - y0;
			y0 = null;
			el.style.transition = "translate .18s ease-out";
			el.style.translate = "";
			if (dy > 80) close(el);
		};
		el.addEventListener("pointerup", up);
		el.addEventListener("pointercancel", up);
	};
	for (const id of ["shop", "quests", "cal", "fb", "places", "friends", "drawer", "hudL", "day"])
		$(id) && dragClose($(id));
}
/* two taps on the same price or thing within this time (ms) are one */
const TWICE = 600,
	tapped = {k: "", at: -1e9},
	twice = k => {
		const again = k === tapped.k && performance.now() - tapped.at < TWICE;
		if (!again) Object.assign(tapped, {k, at: performance.now()});
		return again;
	};
{
	const tt = $("toast");
	tt.addEventListener("pointerenter", () => (Toast.hold = true));
	for (const ev of ["pointerleave", "touchend", "touchcancel"])
		tt.addEventListener(ev, () => (Toast.hold = false));
	tt.addEventListener("click", e => {
		const a = e.target.closest("button") && Toast.act;
		/* the second half of a double tap on a price that lies under the message is no answer */
		if (!a || performance.now() - a.at < TWICE) return;
		Toast.act = null;
		Toast.hold = false;
		a.run();
	});
}
/* money: nothing can be bought with it yet (the person decides when). While this is false there is no coin counter, no tab for coins or プレミアム and no price in coins; the screens behind it (`Buy`) wait for the day it is true.
   Even then what study opened stays open, places are never sold, and quests pay あかり */
const PAY = false;
/* furniture shop: categories and big item cards with a price button (layout idea from mobile game shops; our own art) */
const SHOP_CAT = {
	nature: ["flower", "bush", "tree", "sakura", "cactus", "pond", "fountain"],
	furn: ["bench", "desk", "sofa", "armchair", "bed", "shelf", "lowtable", "rug", "frame", "crate", "ctable"],
	light: ["lamp", "floorlamp", "vending", "hydrant", "clock", "statue"],
	build: ["path", "fence", "watertower", "house", "cafe", "books", "gazebo", "treehouse", "beacon"]
};
/* real 3D pictures of each item (tools/itemshots.mjs → assets/items/*.png) */
const thumb = k => `<img class="thumb" src="${esc(asset(`assets/items/${k}.png`))}" alt="" loading="lazy">`;
const catOf = k => Object.keys(SHOP_CAT).find(c => SHOP_CAT[c].includes(k)) || "furn";
let shopCat = "all";
const SHOP_NEW = new Set(["gazebo", "treehouse", "beacon"]),
	/* a price from here on is a goal of weeks: the thing gets a shelf of its own and shows how far it is */
	FAR = 1500,
	shelfItem = k => {
		const pr = CATALOG[k][0],
			can = MC.akari >= pr,
			own = MC.inv[k] || 0,
			far = pr >= FAR;
		return `<div class="sc${can ? "" : " poor"}${far ? " far" : ""}"><div class="wd-p">${thumb(k)}</div>${SHOP_NEW.has(k) ? `<i class="badge">${esc(t("shopNew"))}</i>` : ""}<b>${esc(itemName(k))}${own ? ` <i class="own">${esc(t("shopOwn", {n: own}))}</i>` : ""}</b>${far && !can ? UI.bar(MC.akari / pr, itemName(k)) : ""}<button type="button" class="buy" data-buy="${k}" ${can ? "" : "disabled"} aria-label="${esc(t("shopBuyA", {n: itemName(k), p: pr.toLocaleString()}))}">${UI.price(pr)}</button>${can ? "" : `<small class="short">${esc(t("shortBy", {n: (pr - MC.akari).toLocaleString()}))}</small>`}</div>`;
	};
function renderShopGrid() {
	$("coinNote").hidden = !MC.coinIn;
	$("coinNote").textContent = t("coinIn", {n: (MC.coinIn || 0).toLocaleString()});
	$("shopCats").innerHTML = ["all", ...Object.keys(SHOP_CAT)]
		.map(
			c =>
				`<button type="button" class="u-chip" data-cat2="${c}" aria-pressed="${shopCat === c}">${esc(t("shopCat_" + c))}</button>`
		)
		.join("");
	/* すべて: every kind with its name, on its own shelves */
	$("shopGrid").innerHTML = Object.keys(SHOP_CAT)
		.filter(c => shopCat === "all" || c === shopCat)
		.map(
			c =>
				`<section class="shs" data-c="${c}">${shopCat === "all" ? `<h3>${esc(t("shopCat_" + c))}</h3>` : ""}<div class="wd-grid">${Object.keys(
					CATALOG
				)
					.filter(k => !SHOP_OUT.has(k) && catOf(k) === c)
					.map(shelfItem)
					.join("")}</div></section>`
		)
		.join("");
}
function openShop() {
	const d = $("shop");
	renderStore();
	renderShopGrid();
	d.showModal();
}
$("shopCats").addEventListener("click", e => {
	const b = e.target.closest("[data-cat2]");
	if (b) {
		shopCat = b.dataset.cat2;
		renderShopGrid();
	}
});
$("shopAk").addEventListener("click", e => {
	const b = e.target.closest("[data-st]");
	if (b) {
		setStoreTab("coins");
		Buy.view = null;
		renderStore();
	}
});
/* もちもの: a bar of pictures under the garden, so that the garden stays in sight (my.things) */
const openInv = () => Map3D.things?.();
Object.assign(I18N.ja, {
	shopBuyA: "{n}を{p}あかりで買う",
	buyDone: "{n}を買いました",
	buyDoneHome: "{n}を買いました。マイホームで置けます",
	buyDoneN: "{n}を{c}こ買いました",
	buyUndo: "元に戻す",
	buyUndoAll: "ぜんぶ元に戻す",
	buyUndoSay: "{n}秒のあいだ、元に戻せます。",
	buyBack: "買う前に戻しました",
	coinIn: "コインは、{n}あかりにかわりました。買ったものは、そのままです。"
});
/* one tap buys. For five seconds the message carries the way back: the あかり return and the thing is gone, also when it already stands in the garden.
   x: {key: the message, k: the thing, name, back, slow: bought with the keyboard or a screen reader, which need longer to reach the button}. Buying the same thing again while the message stands counts up, and the way back takes all of them */
function bought({key, k, name, back, slow}) {
	const was = Toast.act?.k === k ? Toast.act : null,
		act = {
			k,
			n: (was?.n || 0) + 1,
			ms: slow || was?.ms > 5e3 ? 2e4 : 5e3,
			at: performance.now(),
			back() {
				back();
				was?.back();
			},
			run() {
				const key = $("toast").contains(document.activeElement);
				act.back();
				saveMC();
				renderAkari();
				updateMenu();
				if ($("shop").open) drawShop();
				msg("buyBack");
				/* the button is gone: the place in the store comes back, or the first button of the garden or the bar */
				if (key)
					($("shop").open
						? $("shop").querySelector(`[data-buy="${k}"]:not(:disabled),[data-item$=":${k}"]`) ||
							$("shop").querySelector("h2")
						: [...document.querySelectorAll("#b-inv,#menu button")].find(x => x.getClientRects().length)
					)?.focus({preventScroll: true});
			}
		};
	Toast.show(act.n > 1 ? "buyDoneN" : key, {n: name, c: act.n}, act);
}
/* the open store again with the numbers of now; the keyboard stays where it was */
function drawShop() {
	const a = document.activeElement,
		[k, v] = ($("shop").contains(a) && Object.entries(a.dataset)[0]) || [];
	renderStore();
	renderShopGrid();
	if (k && !a.isConnected)
		[...$("shop").querySelectorAll("button")].find(x => x.dataset[k] === v)?.focus({preventScroll: true});
}
function buyItem(k, slow) {
	const pr = CATALOG[k][0],
		nk = MC.nk,
		here = P.mine && !visiting() && Map3D.place;
	if (MC.akari < pr) {
		msg("clPoor");
		return;
	}
	MC.akari -= pr;
	MC.inv[k] = (MC.inv[k] || 0) + 1;
	saveMC();
	renderAkari();
	track("open", {buy: k});
	/* in My Home the thing is placed at once; from anywhere else the store stays open */
	if (here) {
		$("shop").close();
		Map3D.place(k);
	} else drawShop();
	bought({
		key: here ? "buyDone" : "buyDoneHome",
		k,
		name: itemName(k),
		slow,
		back() {
			const i = MC.items.findIndex(x => x.t === k && x.k >= nk);
			if (i >= 0) MC.items.splice(i, 1);
			else MC.inv[k] = Math.max(0, (MC.inv[k] || 0) - 1);
			MC.akari += pr;
			if (P.mine) Map3D.unplace?.(k);
		}
	});
}
$("shop").addEventListener("close", () => {
	if (!MC.coinIn) return;
	delete MC.coinIn;
	saveMC();
});
$("shopGrid").addEventListener("click", e => {
	const b = e.target.closest("[data-buy]");
	if (b && !twice(b.dataset.buy)) buyItem(b.dataset.buy, !e.detail);
});
/* a key that is held down buys once */
$("shop").addEventListener("keydown", e => {
	if (e.repeat && e.target.closest("[data-buy],[data-item]")) e.preventDefault();
});
$("shop").addEventListener("click", e => {
	if (e.target.closest(".close") || e.target === $("shop")) $("shop").close();
});
let lastBoost = 0;
const setLastBoost = v => (lastBoost = v);
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
