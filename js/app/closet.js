/* ストア and クローゼット: trying on, wearing, the list of clothes. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./bar.js";
import {$, asset, esc} from "./base.js";
import {AV, AVX, AV_HC, P, myLook, saveP, t} from "./prefs.js";
import {Day} from "./records.js";
import {MC, PAY, REDUCED, openShop} from "./shop.js";
import {Faces, lookJob} from "./friends.js";
import {Buy} from "./buy.js";
import {peopleParts, three} from "./files3d.js";
import {rebuild3D} from "./go.js";
import {Quality} from "./map3d.js";
import {drawChibi} from "./creator.js";
import * as AVM from "../avatar.js";
import {colourName} from "../colours.js";
import {lightUp} from "../faces.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
export {storeTab, setStoreTab, openStore, setClCat, itemState, wdItem, keepFocus, wdDots, wdPic, wearPic, turnable,
	previewRatio, freeAvatar, freePreview, drawPreview, previewDue, rebuildSoon, topCol, wearAx, wearSet, tryBack, tryOn,
	keepUnder, oldWear, renderStore};
/* ---- end of links ---- */
let storeTab = "shop";
const setStoreTab = v => (storeTab = v);
function openStore(tab) {
	storeTab = (PAY || tab === "closet") && tab ? tab : "shop";
	openShop();
}
/* the closet: hats and glasses, bought with lights or coins, opened by the first finished session */
let clCat = "skin";
const setClCat = v => (clCat = v in WD ? v : "skin");
/* owned / price / which skin opens an item: free items are always yours (basic self-expression is never locked) */
function itemState(it, stt) {
	const u = it.unlock || {type: "free"},
		owned = new Set(MC.owned || []);
	if (u.type === "free") return {own: true};
	if (u.type === "akari" || u.type === "coins")
		return {own: owned.has(it.part) || owned.has(it.id), price: u.price, cur: u.type};
	const skin = Object.keys(AVM.PRESETS).find(k => AVM.SLOTS.some(sl => AVM.PRESETS[k][sl]?.id === it.id));
	return {own: !!skin && AVM.skinStatus(skin, stt).open, skin};
}
/* where each kind of clothes is best seen in a small picture (js/faces.js), and its icon */
const WD = {
	skin: ["full", "hanger"],
	hair: ["head", "hair"],
	top: ["body", "shirt"],
	bottom: ["legs", "pants"],
	fullBody: ["full", "dress"],
	shoes: ["feet", "shoe"],
	headwear: ["head", "hat"],
	eyewear: ["face", "glasses"],
	neck: ["bust", "scarf"],
	back: ["back", "bag"],
	faceAccessory: ["face", "patch"],
	handheld: ["hand", "balloon"]
};
/* one thing in a grid of pictures: the picture, its name, below it a price or how far it is */
/* コットン・パンツ, 制服・スラックス: a long name may break only between its words, never before the last letter */
const joint = name =>
	esc(name)
		.replace(
			/(?<=.)(パンツ|スラックス|スカート|オール$|Tシャツ|パーカー|セーター|ジャケット|コート|ニット$|ベスト|ブーツ|スリッパ|帽子|ハット|ヘッドホン|キャップ|バッグ|フード|ヘルメット|パック|スモック|カール|パート|ブレザー$|（)/g,
			"<wbr>$1"
		)
		.replace(/(?<=.)([のと])(?=[^ぐ具<].{2})/g, "$1<wbr>");
const wdItem = (pic, name, on, at, foot = "", cls = "") =>
	`<button type="button" class="wd-i${cls}" aria-pressed="${on}" ${at}><span class="wd-p">${pic || `<span class="wd-no"></span>`}</span><b>${joint(name)}</b>${foot}</button>`;
/* a list is drawn anew: whoever uses the keyboard stays on the same button, or goes to the open tab when that button is gone */
function keepFocus(el, draw) {
	const a = el.contains(document.activeElement) && document.activeElement.closest("button"),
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
	if (a && !el.contains(document.activeElement))
		((same && el.querySelector(same)) || el.querySelector("[role=tab][aria-selected=true]"))?.focus({
			preventScroll: true
		});
}
/* round dots of colour with their Japanese names; list: [key, colour, name?]. The name of the chosen one stands beside the heading */
const wdDots = (list, cur, at) => {
	const seen = {},
		all = list.map(([k, c, n]) => {
			n ||= colourName(c);
			seen[n] = (seen[n] || 0) + 1;
			return [k, c, seen[n] > 1 ? n + seen[n] : n];
		});
	return {
		name: all.find(([k]) => String(k) === String(cur))?.[2] || "",
		html: all
			.map(
				([k, c, n]) =>
					`<button type="button" ${at(k)} style="background:${c}" title="${esc(n)}" aria-label="${esc(n)}" aria-pressed="${String(k) === String(cur)}"></button>`
			)
			.join("")
	};
};
/* a look as a small picture; until it is ready, and where there is no 3D, what is given as old: the picture that stood there, the thing on somebody else, or the icon */
const wdPic = (a, view, icon, old) => Faces.pic(...lookJob(a, view).slice(0, 2), old || ic(icon));
/* a thing on somebody else (assets/wear: one strip for each kind, in the order of the catalogue; tools/skinshots.mjs) */
const wearPic = (slot, id) => {
	const all = AVM.CATALOG.filter(x => x.slot === slot),
		i = all.findIndex(x => x.id === id);
	return `<i class="wd-s" style="background-image:url(${asset(`assets/wear/${slot}.webp`)});background-position:${all.length > 1 ? (100 * i) / (all.length - 1) : 0}% 0"></i>`;
};
/* a whole set of clothes on somebody else */
const setPic = k =>
	`<img class="wd-s" src="${asset(`assets/skins/${k || "none"}.webp`)}" alt="" loading="lazy">`;
/* the figure on a stage is turned by the finger, or with ← and → */
const turnable = (el, get) => {
	let x0 = null,
		y0 = 0;
	el.addEventListener("pointerdown", e => {
		if (!get()?.a) return;
		x0 = e.clientX;
		y0 = get().a.root.rotation.y;
		el.setPointerCapture(e.pointerId);
	});
	el.addEventListener("pointermove", e => {
		if (x0 != null && get()) get().yaw = y0 + (e.clientX - x0) / 70;
	});
	for (const k of ["pointerup", "pointercancel"]) el.addEventListener(k, () => (x0 = null));
	el.addEventListener("keydown", e => {
		const by = {ArrowLeft: -0.4, ArrowRight: 0.4}[e.key];
		if (!by || !get()?.a) return;
		e.preventDefault();
		get().yaw = get().a.root.rotation.y + by;
	});
};
let clP3 = null;
async function clPreview() {
	const host = $("clPrevHost");
	if (!host) return;
	try {
		const C = await peopleParts(true);
		if (!C?.v2 || !$("shop").open) throw 0;
		const THREE = await three();
		if (!clP3) {
			const cv = document.createElement("canvas");
			cv.width = 320;
			cv.height = 400;
			cv.className = "ccp3";
			cv.setAttribute("aria-hidden", "true");
			const r = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true});
			r.setPixelRatio(previewRatio());
			r.setSize(320, 400, false);
			r.toneMapping = THREE.ACESFilmicToneMapping;
			const sc = new THREE.Scene();
			lightUp(THREE, sc);
			const cam = new THREE.PerspectiveCamera(26, 320 / 400, 0.1, 20);
			cam.position.set(0, 1.05, -4.4);
			cam.lookAt(0, 0.8, 0);
			clP3 = {r, sc, cam, cv, a: null, old: null, raf: 0, at: 0, skipped: 0};
		}
		host.replaceChildren(clP3.cv);
		freeAvatar(clP3.old);
		clP3.old = clP3.a;
		clP3.old?.root.removeFromParent();
		clP3.a = C.CH.makeAvatar(C.v2, {}, {hq: true, look: myLook(C.CH), id: P.id});
		clP3.sc.add(clP3.a.root);
		if (!clP3.raf) {
			let lt = performance.now();
			const loop = n => {
				if (!$("shop").open || !document.contains(clP3.cv)) {
					freePreview(clP3);
					clP3 = null;
					return;
				}
				if (!previewDue(clP3, n)) {
					clP3.raf = requestAnimationFrame(loop);
					return;
				}
				const dt = Math.min(0.1, (n - lt) / 1000);
				lt = n;
				clP3.a.root.rotation.y = clP3.yaw ?? (REDUCED ? 0 : Math.sin(n / 2600) * 0.6);
				clP3.a.tick(dt, {reduced: REDUCED});
				drawPreview(clP3);
				clP3.raf = requestAnimationFrame(loop);
			};
			clP3.raf = requestAnimationFrame(loop);
		}
	} catch (e) {
		const cv = document.createElement("canvas");
		cv.width = 240;
		cv.height = 288;
		host.replaceChildren(cv);
		drawChibi(cv, AV(), P.color);
	}
}
/* the small 3D stages of the creator and the closet: at most 30 pictures a second and 1.5 pixels per point; given back completely when their dialog closes */
const previewRatio = () => Math.min(Quality.low() ? 1 : 1.5, devicePixelRatio || 1);
const freeAvatar = a => {
	a?.dispose();
};
const freePreview = p => {
	cancelAnimationFrame(p.raf);
	freeAvatar(p.a);
	freeAvatar(p.old);
	p.r.dispose();
	p.r.forceContextLoss();
	p.cv.remove();
};
/* one drawn picture; the look worn before is freed only now, so that the shaders both share need not be compiled again */
const drawPreview = p => {
	p.r.render(p.sc, p.cam);
	freeAvatar(p.old);
	p.old = null;
};
/* 30 a second also on faster screens */
const previewDue = (p, n) => {
	if (n - p.at < 28 && p.skipped < 3) {
		p.skipped++;
		return false;
	}
	p.at = n;
	p.skipped = 0;
	return true;
};
/* rebuild the 3D once after a burst of closet clicks (a rebuild already in progress must not be updated mid-way) */
let wearT = 0,
	wearBusy = null;
const rebuildSoon = () => {
	clearTimeout(wearT);
	wearT = setTimeout(async () => {
		if (wearBusy) {
			await wearBusy;
			return rebuildSoon();
		}
		wearBusy = rebuild3D().catch(() => {});
		await wearBusy;
		wearBusy = null;
	}, 300);
};
/* the colour of the clothes as they are seen: things without a chosen colour have their own first one */
const topCol = a => AVM.colorOfSlot(a, a.fullBody ? "fullBody" : "top") || P.color;
const wearAx = a => {
	P.avatar = a;
	P.color = topCol(a);
	saveP();
	renderStore();
	rebuildSoon();
};
/* the character in one of the sets of clothes ("" = everyday clothes): face, hair and colours stay the own */
const wearSet = k => {
	const keep = AVX(),
		a = k ? AVM.applyPreset(keep, k) : {...AVM.normalize(null, P.color), hair: keep.hair};
	a.skin = keep.skin;
	a.eyes = keep.eyes;
	for (const f of AVM.FACE_BODY) if (keep[f] != null) a[f] = keep[f];
	if (a.hair && keep.hair) a.hair = {...a.hair, color: keep.hair.color};
	a.preset = k;
	return a;
};
/* try-on: the outfit to return to when the store closes. Also in the prefs (lent): when the page is closed in the middle, the own clothes are back at the next start */
let tryBack = null;
const tryOn = x => (P.lent = tryBack = x);
/* what the student may keep is put on under what is only tried on */
const keepUnder = f => tryBack && tryOn({...tryBack, a: f(AVM.normalize(tryBack.a, tryBack.c))});
/* もとの服: the clothes that were worn when the closet was opened, on the face and hair of now */
let wore = null;
const oldWear = () => {
	const now = AVX(),
		a = {...structuredClone(wore || now), skin: now.skin, eyes: now.eyes, hair: now.hair};
	for (const f of AVM.FACE_BODY) if (now[f] != null) a[f] = now[f];
	return a;
};
$("shop").addEventListener("close", () => {
	wore = null;
	if (!tryBack) return;
	P.avatar = tryBack.a;
	P.color = topCol(tryBack.a);
	tryOn(null);
	saveP();
	rebuildSoon();
});
function renderStore() {
	keepFocus($("shop"), drawStore);
}
function drawStore() {
	const RIC = {shop: "home", closet: "hanger", coins: "coin", premium: "spark"};
	$("shop").dataset.tab = storeTab;
	$("storeTabs").innerHTML = ["shop", "closet", ...(PAY ? ["coins", "premium"] : [])]
		.map(
			k =>
				`<button type="button" role="tab" data-st="${k}" aria-selected="${storeTab === k}">${ic(RIC[k])}${esc(t("st" + k))}</button>`
		)
		.join("");
	$("tabShop").hidden = storeTab !== "shop";
	const o = $("tabOther");
	o.hidden = storeTab === "shop";
	$("shopAk").innerHTML =
		`<span class="wal ak">${ic("spark", "cur")}<b>${esc(MC.akari.toLocaleString())}</b></span>` +
		(PAY
			? `<span class="wal co">${ic("coin", "cur")}<b>${esc((MC.coins || 0).toLocaleString())}</b><button type="button" class="plus" data-st="coins" aria-label="${esc(t("stcoins"))}">＋</button></span>`
			: "");
	if (storeTab === "closet") {
		if (!P.closetOpen) {
			o.innerHTML = UI.say(t("clLocked"), {
				mood: "wave",
				btn: t("clStart"),
				at: 'data-go="timer"',
				main: true
			});
			return;
		}
		/* the character stands on a small stage with what changes all of it at once; below it the kinds of clothes, then the things of that kind as pictures of the own character */
		wore ||= structuredClone(AVX());
		const ax = AVX(),
			stt = Day.looks(),
			looks = P.looks || [],
			[view, icon] = WD[clCat],
			strip = o.querySelector(".wd-cats")?.scrollLeft || 0,
			grid = o.querySelector(".wd-body")?.dataset.of === clCat ? o.querySelector(".wd-body").scrollTop : 0,
			cell = k => o.querySelector(`[${k}] img.fp`)?.outerHTML,
			small = (i, x, k, cls = "") =>
				`<button type="button" class="stg-b ${cls}" ${k}>${ic(i)}<span>${esc(t(x))}</span></button>`;
		const cats = [
			["skin", t("clSkin")],
			...Object.keys(WD)
				.slice(1)
				.map(k => [k, AVM.SLOT_NAMES[k]])
		];
		let h = "",
			dots = "";
		if (clCat === "skin") {
			const cur = P.avatar?.preset || "",
				part = x =>
					({
						min:
							Math.round((x.have / 60) * 10) / 10 + " / " + Math.round((x.need / 60) * 10) / 10 + t("unitH")
					})[x.kind] || x.have + " / " + x.need + t({sess: "unitN", inv: "unitP"}[x.kind] || "unitDay"),
				cond = x =>
					x.kind === "min"
						? t("clNeedMin", {n: Math.round((x.need / 60) * 10) / 10, h: Math.round((x.have / 60) * 10) / 10})
						: t({sess: "clNeedSess", inv: "clNeedInv"}[x.kind] || "clNeedDays", {n: x.need, h: x.have});
			h =
				wdItem(
					wdPic(wearSet(""), view, icon, cell('data-skin=""') || setPic("")),
					t("clSkinNone"),
					cur === "",
					'data-skin=""'
				) +
				Object.keys(AVM.PRESETS)
					.map(k => {
						const x = AVM.skinStatus(k, stt),
							n = AVM.PRESETS[k].name;
						return wdItem(
							wdPic(wearSet(k), view, icon, cell(`data-skin="${k}"`) || setPic(k)),
							n,
							cur === k,
							`data-skin="${k}"${x.open ? "" : ` data-try="1" aria-label="${esc(n + "。" + cond(x))}"`}`,
							x.open
								? ""
								: UI.bar(x.ratio, cond(x), {tone: "sun"}) + `<small>${ic("lock")}${esc(part(x))}</small>`,
							x.open ? "" : " locked"
						);
					})
					.join("");
		} else {
			const items = AVM.CATALOG.filter(x => x.slot === clCat),
				curId = ax[clCat]?.id || "",
				optional = !["hair", "top", "bottom", "shoes"].includes(clCat);
			h =
				(optional ? wdItem("", t("wNone"), !curId, `data-item="${clCat}:"`) : "") +
				items
					.map(it => {
						const s2 = itemState(it, stt),
							on = curId === it.id;
						return wdItem(
							wdPic(
								on ? ax : AVM.equip(ax, clCat, it.id),
								view,
								icon,
								cell(`data-item="${clCat}:${it.id}"`) || wearPic(clCat, it.id)
							),
							it.name,
							on,
							`data-item="${clCat}:${it.id}"`,
							s2.own
								? ""
								: s2.price
									? s2.cur === "coins"
										? `<span class="u-price">${ic("coin")}${s2.price}</span>`
										: UI.price(s2.price)
									: s2.skin
										? `<small title="${esc(t("clFromSkin", {n: AVM.PRESETS[s2.skin].name}))}">${ic("lock")}${esc(AVM.PRESETS[s2.skin].name)}</small>`
										: `<small>${ic("lock")}</small>`,
							s2.own ? "" : " locked"
						);
					})
					.join("");
			const pal =
				clCat === "hair" ? AV_HC.map((c, i) => [i, c]) : (AVM.byId(curId)?.palette || []).map(c => [c, c]);
			if (curId && pal.length > 1) {
				const x = wdDots(pal, ax[clCat].color, k => `data-color="${clCat}:${k}"`);
				dots = `<p class="f">${esc(t("clColor"))}<span>${esc(x.name)}</span></p><div class="dots">${x.html}</div>`;
			}
		}
		o.innerHTML = `<div class="stg"><div class="stg-t" id="clPrevHost" tabindex="0" role="img" aria-label="${esc(t("stgA"))}"></div>${small("face", "clFace", 'data-cc="1"', "bl")}${small("undo", "clReset", `data-reset="1"${JSON.stringify(oldWear()) === JSON.stringify(ax) ? " disabled" : ""}`, "tl")}<div class="stg-r">${looks
			.map(
				(l, i) =>
					`<button type="button" class="u-face" data-look="${i}" title="${esc(l.name)}" aria-label="${esc(t("clLookA", {n: l.name}))}">${Faces.pic(...lookJob(AVM.normalize(l.a)))}</button>`
			)
			.join("")}${small("heart", "clSave", 'data-save="1"')}</div></div>
			<div class="wd"><div class="wd-cats" role="tablist" aria-label="${esc(t("clKinds"))}">${cats.map(([k, n]) => `<button type="button" role="tab" data-cat="${k}" aria-selected="${clCat === k}">${ic(WD[k][1])}<span>${esc(n)}</span></button>`).join("")}</div><div class="wd-body" data-of="${clCat}">${dots}<div class="wd-grid">${h}</div></div></div>`;
		o.querySelector(".wd-cats").scrollLeft = strip;
		o.querySelector(".wd-body").scrollTop = grid;
		{
			const b = o.querySelector(".wd-cats [aria-selected=true]"),
				s = b.parentElement;
			if (b.offsetLeft < s.scrollLeft || b.offsetLeft + b.offsetWidth > s.scrollLeft + s.clientWidth)
				s.scrollLeft = b.offsetLeft - s.clientWidth / 2;
		}
		turnable($("clPrevHost"), () => clP3);
		clPreview();
		return;
	}
	if (storeTab === "coins" || storeTab === "premium") {
		o.innerHTML = Buy.html(storeTab);
		return;
	}
}
$("storeTabs").addEventListener("click", e => {
	const b = e.target.closest("[data-st]");
	if (b) {
		storeTab = b.dataset.st;
		Buy.view = null;
		renderStore();
	}
});
