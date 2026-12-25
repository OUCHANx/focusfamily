/* Making the own character. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./coach.js";
import {I18N} from "./words.js";
import {$, asset, esc} from "./base.js";
import {store} from "./store.js";
import {AV, AVX, AV_HC, AV_SKIN, COLORS, HCC, P, SKC, SKIN_ORDER, saveP, t} from "./prefs.js";
import {track} from "./records.js";
import {memoHint} from "./timerview.js";
import {careTalk, plain} from "./calm.js";
import {Presence} from "./presence.js";
import {REDUCED} from "./shop.js";
import {Friends} from "./friends.js";
import {drawPreview, freeAvatar, freePreview, previewDue, previewRatio, topCol, turnable, wdDots, wdItem, wdPic,
	wearPic} from "./closet.js";
import {changed, renderSubjSelect} from "./profile.js";
import {peopleParts, three} from "./files3d.js";
import {draw3D} from "./map3d.js";
import {guardText} from "./settings.js";
import {openCare} from "./look.js";
import {Start} from "./hello.js";
import {started3D} from "./boot.js";
import * as AVM from "../avatar.js";
import {SKIN_NAMES} from "../colours.js";
import {faceCard, figureSVG, lightUp} from "../faces.js";
import {icon as ic} from "../icons.js";
export {drawChibi, ccPainted, autoName, openCC};
/* ---- end of links ---- */
/* ---------- character creator: shown once before you first walk into town, later opened from the closet and the settings ---------- */
Object.assign(I18N.ja, {
	ccUndo: "もどす",
	ccLuck: "おまかせ",
	ccEdit: "キャラクターを変える",
	ccDone: "これにする",
	ccOpen: "顔や髪型を変える"
});
function drawChibi(cv, av, cloth) {
	av = {...av, hair: [0, 1, 2, 3, 0, 1, 2, 2, 0, 0, 1, 2, 0][av.hair | 0] ?? 0};
	const g = cv.getContext("2d"),
		W2 = cv.width,
		H2 = cv.height,
		s = W2 / 200;
	g.clearRect(0, 0, W2, H2);
	g.save();
	g.scale(s, s);
	g.translate(0, 12);
	/* same look as in 3D: an oversized round head, simple oval eyes, small nose, stubby limbs with round hands and shoes */
	const hc = HCC(av.hc),
		sk = SKC(av.skin),
		E = (x, y, rx, ry, c) => {
			g.fillStyle = c;
			g.beginPath();
			g.ellipse(x, y, rx, ry, 0, 0, 7);
			g.fill();
		},
		RR = (x, y, w, h, r, c) => {
			g.fillStyle = c;
			g.beginPath();
			g.roundRect(x, y, w, h, r);
			g.fill();
		};
	E(100, 224, 44, 8, "rgba(0,0,0,.22)");
	RR(86, 186, 11, 30, 5, sk);
	RR(103, 186, 11, 30, 5, sk);
	E(91, 218, 11, 7, "#6a4a3a");
	E(109, 218, 11, 7, "#6a4a3a");
	RR(78, 172, 44, 22, 10, "#4f5d86");
	RR(74, 132, 52, 50, 20, cloth);
	RR(60, 138, 15, 34, 7, cloth);
	RR(125, 138, 15, 34, 7, cloth);
	E(67, 176, 9, 9, sk);
	E(133, 176, 9, 9, sk);
	if (av.hair === 2) RR(30, 62, 140, 96, 34, hc);
	if (av.hair === 1) RR(32, 56, 136, 74, 30, hc);
	E(100, 84, 66, 58, sk);
	g.fillStyle = hc;
	g.beginPath();
	g.ellipse(100, 80, 70, 61, 0, Math.PI * 1.03, Math.PI * 1.97);
	g.fill();
	E(100, 46, 56, 20, hc);
	if (av.hair === 3) E(100, 16, 18, 17, hc);
	for (const x of [76, 124]) {
		E(x, 88, 8.5, 13, "#2a1d17");
		E(x + 3, 82, 3.4, 3.4, "#fff");
		E(x - 2, 94, 1.6, 1.6, "#fff");
	}
	E(100, 101, 5, 3.8, "#e9a48c");
	E(58, 104, 10, 6, "rgba(244,164,160,.8)");
	E(142, 104, 10, 6, "rgba(244,164,160,.8)");
	g.strokeStyle = "#6a2a24";
	g.lineWidth = 2.6;
	g.lineCap = "round";
	g.beginPath();
	g.arc(100, 110, 5, 0.25, Math.PI - 0.25);
	g.stroke();
	/* closet items */
	if (av.glasses === "round") {
		g.strokeStyle = "#2a2a33";
		g.lineWidth = 3;
		for (const x of [76, 124]) {
			g.beginPath();
			g.arc(x, 88, 15, 0, 7);
			g.stroke();
		}
		g.beginPath();
		g.moveTo(91, 86);
		g.lineTo(109, 86);
		g.stroke();
	}
	if (av.glasses === "star") {
		g.fillStyle = "rgba(255,138,208,.55)";
		g.strokeStyle = "#ff8ad0";
		g.lineWidth = 3;
		for (const x of [76, 124]) {
			g.beginPath();
			for (let k = 0; k < 10; k++) {
				const r = k % 2 ? 8 : 17,
					a = -Math.PI / 2 + (k * Math.PI) / 5;
				g.lineTo(x + Math.cos(a) * r, 88 + Math.sin(a) * r);
			}
			g.closePath();
			g.fill();
			g.stroke();
		}
	}
	if (av.hat === "beret") {
		E(104, 30, 64, 20, "#c8553d");
		E(108, 12, 4, 7, "#c8553d");
	}
	if (av.hat === "knit") {
		g.fillStyle = "#4a7ac8";
		g.beginPath();
		g.ellipse(100, 48, 70, 52, 0, Math.PI, 0);
		g.fill();
		RR(30, 40, 140, 16, 8, "#3a62a8");
		E(100, -2, 11, 11, "#e8eef8");
	}
	if (av.hat === "straw") {
		E(100, 44, 96, 16, "#e8cf8a");
		RR(62, 12, 76, 34, 14, "#e8cf8a");
		RR(62, 34, 76, 9, 3, "#c8553d");
	}
	if (av.hat === "crown") {
		g.fillStyle = "#f2c14e";
		g.beginPath();
		g.moveTo(66, 34);
		for (const [x, y] of [
			[66, 6],
			[83, 22],
			[100, 0],
			[117, 22],
			[134, 6],
			[134, 34]
		])
			g.lineTo(x, y);
		g.closePath();
		g.fill();
	}
	g.restore();
}
let ccAv = null,
	ccCol = null,
	ccAfter = null,
	/* the look the changes are made on: mine, or the one chosen from the first row */
	ccBase = null,
	ccStart = -1;
const ccV2 = (av = ccAv, col = ccCol) => {
	let a = AVM.fromLegacy(av, col, ccBase || P.avatar);
	/* only what was changed: trousers put on again would take off a suit from head to foot */
	for (const sl of ["bottom", "shoes"]) if (av[sl] && av[sl] !== a[sl]?.id) a = AVM.equip(a, sl, av[sl]);
	return a;
};
/* the colour of the top that is seen. ccCol null: nobody has chosen another one, everything keeps its own */
const ccTop = () => ccCol || topCol(ccBase || AVX());
/* one of the ready figures as [the look, what the creator changes, the colour of the top] */
const ccReady = i => {
	const a = AVM.normalize(AVM.STARTS[i]);
	return [a, {...AVM.legacy(a), bottom: a.bottom.id, shoes: a.shoes.id}, AVM.colorOfSlot(a, "top")];
};
const ccTake = i => {
	ccStart = i;
	[ccBase, ccAv, ccCol] = ccReady(i);
};
/* it is marked only while nothing of it was changed */
const ccSame = i => ccStart === i && JSON.stringify(ccReady(i).slice(1)) === JSON.stringify([ccAv, ccCol]);
const CC_FREE = sl => AVM.CATALOG.filter(x => x.slot === sl && (x.unlock?.type || "free") === "free");
const CC_TABS = ["name", "face", "skin", "hair", "body", "wear"],
	EYE_COLS = ["#a8622f", "#2f2b45", "#7a4a2a", "#3f74d8", "#3f9a68", "#8a5fd0", "#7f8a9c", "#d0557f"];
let ccTab = "name";
const CC_IC = {name: "pencil", face: "face", skin: "palette", hair: "hair", body: "height", wear: "shirt"},
	/* id of the list: [name in ccAv, words, picture, icon] */
	CC_PICS = {
		ccEyes: ["eyes", "eyesN", "face", "face"],
		ccBrow: ["brow", "browN", "face", "face"],
		ccMouth: ["mouth", "mouthN", "face", "face"],
		ccCheek: ["cheek", "cheekN", "face", "face"],
		ccHair: ["hair", "", "head", "hair"],
		ccHt: ["ht", "htN", "full", "height"],
		ccBd: ["bd", "bdN", "full", "height"],
		ccBottom: ["bottom", "", "legs", "pants"],
		ccShoes: ["shoes", "", "feet", "shoe"]
	};
/* what was chosen before, for もどす: as text, newest last */
let ccPast = [];
const ccDo = f => {
	ccPast.push(JSON.stringify([ccAv, ccCol, ccStart]));
	if (ccPast.length > 60) ccPast.shift();
	f();
	renderCC();
};
/* dots of colour plus a free colour; the name of the chosen one stands beside the heading */
const ccSw = (id, arr, cur, order, names) => {
	const free = typeof cur === "string" && !arr.includes(cur),
		on = typeof cur === "string" ? arr.indexOf(cur) : cur,
		x = wdDots(
			(order || arr.map((_, k) => k)).map(k => [k, arr[k], names?.[k]]),
			on,
			k => `data-k="${k}"`
		);
	/* the free picker stays the same element: it may be open right now */
	const pick = $(id).querySelector(".ccpick");
	if (pick) {
		for (const b of [...$(id).children]) if (b !== pick) b.remove();
		pick.insertAdjacentHTML("beforebegin", x.html);
		pick.dataset.on = free;
		if (free && pick.firstElementChild.value !== cur) pick.firstElementChild.value = cur;
	} else
		$(id).innerHTML =
			x.html +
			(id === "ccCloth"
				? ""
				: `<label class="ccpick" data-on="${free}" title="${esc(t("ccPick"))}"><input type="color" data-pick="1" value="${free ? esc(cur) : "#c08060"}" aria-label="${esc(t("ccPick"))}"></label>`);
	$(id + "T").lastElementChild.textContent = !free ? x.name : id === "ccCloth" ? "" : t("ccPick");
};
/* only what a picture shows belongs to its look: new trousers do not draw the hair again */
const ccLook = (id, k) => {
	const [key, , view] = CC_PICS[id],
		a = ccV2({...ccAv, [key]: k});
	if (view === "full") return a;
	const b = AVM.normalize(null);
	b.skin = a.skin;
	if (view === "legs" || view === "feet") b[key] = a[key];
	else {
		b.hair = a.hair;
		b.eyes = a.eyes;
		for (const f of AVM.FACE_BODY) if (a[f] != null && f !== "ht" && f !== "bd") b[f] = a[f];
	}
	return b;
};
/* a strip or a grid of pictures of the own character, one for each choice */
const ccPics = id => {
	const [key, words, view, icon] = CC_PICS[id],
		old = {},
		cur = key in ccAv && ccAv[key] != null ? ccAv[key] : {ht: 1, bd: 1}[key] || 0,
		list =
			key === "hair"
				? AVM.HAIRS.map((x, k) => [k, AVM.byId(x).name])
				: words
					? t(words)
							.split("|")
							.map((n, k, all) => (key === "eyes" ? [AVM.EYES[k], all[AVM.EYES[k]]] : [k, n]))
					: CC_FREE(key).map(x => [x.id, x.name]);
	for (const b of $(id).children) old[b.dataset.k] = b.querySelector("img.fp")?.outerHTML;
	/* until the real picture is there, and without 3D: the choice as a drawing, so that nobody chooses between equal cards */
	const a = ccV2(),
		col = {
			skin: SKC(a.skin),
			hair: HCC(a.hair.color ?? ccAv.hc),
			eye: ccAv.eyeC || AVM.eyeFor(HCC(a.hair.color ?? ccAv.hc)),
			cloth: ccTop()
		},
		draft = k =>
			view === "full"
				? figureSVG({...col, ht: ccAv.ht ?? 1, bd: ccAv.bd ?? 1, [key]: k})
				: faceCard({
						...col,
						shape: ccAv.eyes || 0,
						brow: ccAv.brow || 0,
						mouth: ccAv.mouth || 0,
						cheek: ccAv.cheek || 0,
						[key === "eyes" ? "shape" : key]: k
					});
	$(id).innerHTML = list
		.map(([k, n], i) =>
			wdItem(
				wdPic(
					ccLook(id, k),
					view,
					icon,
					old[k] || (words ? draft(k) : wearPic(key, key === "hair" ? AVM.HAIRS[k] : k))
				),
				n,
				cur === k || (!words && key !== "hair" && !cur && !i),
				`data-k="${k}"`
			)
		)
		.join("");
};
function renderCC() {
	const av = ccAv,
		had = $("cc").contains(document.activeElement) && document.activeElement.closest("[data-k]"),
		back = had && had.parentElement.id && [had.parentElement.id, had.dataset.k];
	$("ccTabs").innerHTML = CC_TABS.map(
		k =>
			`<button type="button" role="tab" data-tab="${k}" aria-selected="${ccTab === k}">${ic(CC_IC[k])}<span>${esc(t("ccTab_" + k))}</span></button>`
	).join("");
	$("ccStage").dataset.near = ["face", "skin", "hair"].includes(ccTab);
	$("ccUndo").disabled = !ccPast.length;
	for (const p of $("cc").querySelectorAll(".ccpane")) {
		p.hidden = p.dataset.pane !== ccTab;
		if (!p.hidden) for (const e of p.querySelectorAll("[id]")) if (CC_PICS[e.id]) ccPics(e.id);
	}
	/* the first choice of somebody new: eight complete looks */
	$("ccStart").innerHTML = P.avatar
		? ""
		: AVM.STARTS.map(
				(a, i) =>
					`<button type="button" data-k="${i}" aria-pressed="${ccSame(i)}" aria-label="${esc(AVM.byId(a.hair.id).name + "・" + AVM.byId(a.top.id).name)}"><img src="${asset(`assets/skins/start_${i + 1}.webp`)}" width="200" height="250" alt=""></button>`
			).join("");
	ccStartShow();
	ccSw("ccHc", AV_HC, av.hc);
	ccSw("ccSkin", AV_SKIN, av.skin, SKIN_ORDER, SKIN_NAMES);
	/* the first circle is the colour that goes with the hair, as it is really seen. Where that is not the brown one, brown stands at the end */
	const hairC = typeof av.hc === "string" ? av.hc : AV_HC[av.hc] || AV_HC[0],
		eyes = [AVM.eyeFor(hairC), ...EYE_COLS.slice(1)];
	if (eyes[0] !== EYE_COLS[0]) eyes.push(EYE_COLS[0]);
	ccSw("ccEyeC", eyes, av.eyeC || eyes[0]);
	ccSw("ccCloth", COLORS, ccTop());
	if (back) $("cc").querySelector(`#${back[0]} [data-k="${back[1]}"]`)?.focus({preventScroll: true});
	drawChibi($("ccPrev"), av, ccTop());
	ccPreview3D(av, ccTop());
}
/* the creator shows the real 3D character (js/chibi.js) turning slowly; the 2D drawing stays as the fallback */
let cc3 = null,
	ccPaintedNow;
const ccPainted = new Promise(r => (ccPaintedNow = r));
async function ccPreview3D(av, cloth) {
	try {
		const C = await peopleParts(false, CH => AVM.lookOf(CH, ccV2()));
		if (!C?.v2) return ccPaintedNow();
		const THREE = await three();
		if (!$("cc").open) return;
		if (!cc3) {
			const cv = document.createElement("canvas");
			cv.width = 400;
			cv.height = 480;
			cv.className = "ccp3";
			cv.setAttribute("aria-hidden", "true");
			$("ccPrev").after(cv);
			const r = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true});
			r.setPixelRatio(previewRatio());
			r.setSize(400, 480, false);
			r.toneMapping = THREE.ACESFilmicToneMapping;
			const sc = new THREE.Scene();
			lightUp(THREE, sc);
			const cam = new THREE.PerspectiveCamera(26, 400 / 480, 0.1, 20);
			cam.position.set(0, 1.05, -4.7);
			cam.lookAt(0, 0.82, 0);
			cc3 = {r, sc, cam, cv, a: null, old: null, raf: 0, at: 0, skipped: 0};
			$("ccPrev").hidden = true;
		}
		freeAvatar(cc3.old);
		cc3.old = cc3.a;
		cc3.old?.root.removeFromParent();
		cc3.a = C.CH.makeAvatar(C.v2, {}, {hq: true, look: AVM.lookOf(C.CH, ccV2()), id: P.id});
		cc3.sc.add(cc3.a.root);
		if (!cc3.raf) {
			let lt = performance.now();
			const loop = n => {
				if (!$("cc").open) {
					freePreview(cc3);
					cc3 = null;
					$("ccPrev").hidden = false;
					return;
				}
				if (!previewDue(cc3, n)) {
					cc3.raf = requestAnimationFrame(loop);
					return;
				}
				const dt = Math.min(0.1, (n - lt) / 1000);
				lt = n;
				cc3.a.root.rotation.y = cc3.yaw ?? (REDUCED ? 0 : Math.sin(n / 2400) * 0.5);
				{
					const near = ["face", "skin", "hair"].includes(ccTab),
						k = Math.min(1, dt * 6),
						tz = near ? -2.9 : -4.7,
						ty = near ? 1.3 : 1.05,
						ly = near ? 1.2 : 0.82;
					cc3.cam.position.z += (tz - cc3.cam.position.z) * (REDUCED ? 1 : k);
					cc3.cam.position.y += (ty - cc3.cam.position.y) * (REDUCED ? 1 : k);
					cc3.ly = (cc3.ly ?? 0.82) + (ly - (cc3.ly ?? 0.82)) * (REDUCED ? 1 : k);
					cc3.cam.lookAt(0, cc3.ly, 0);
				}
				cc3.a.tick(dt, {reduced: REDUCED});
				drawPreview(cc3);
				ccPaintedNow();
				cc3.raf = requestAnimationFrame(loop);
			};
			cc3.raf = requestAnimationFrame(loop);
		}
	} catch (e) {
		console.warn("cc3", e);
	}
}
/* the question in the creator: your goal. It picks the subject or the timer to start with, is shown on your own profile, and 受験 is asked for the exam date after the first session */
const GOALS = ["juken", "teiki", "shikaku", "read", "other"];
function renderCCQ() {
	$("ccGoal").innerHTML = GOALS.map(
		g =>
			`<button type="button" class="u-chip" data-goal="${g}" aria-pressed="${P.goal === g}">${esc(t("goal_" + g))}</button>`
	).join("");
}
$("ccGoal").addEventListener("click", e => {
	const b = e.target.closest("[data-goal]");
	if (!b) return;
	P.goal = b.dataset.goal;
	saveP();
	renderCCQ();
});
Object.assign(I18N.ja, {
	ccLater: "あとで決める",
	ccWhat: "みんなが勉強している町です。席に座って、いっしょに集中しましょう。",
	ccWaitF: "@{h} さんが待っています",
	ccWaitG: "グループの友だちが待っています",
	ccNamePh: "例：しろくま"
});
/* a friendly name for whoever leaves it for later (P.nickAuto marks it, so that the student can be invited to change it) */
const autoName = () => {
	const one = a => a[Math.floor(Math.random() * a.length)];
	return (
		one(["こつこつ", "のんびり", "ふわふわ", "きらきら", "ほかほか", "てくてく"]) +
		one(["みかん", "しろくま", "ぽてと", "すずめ", "そらまめ", "もち", "ゆず", "ねこ"])
	);
};
/* nobody is without a name: whoever left it empty earlier gets a friendly one, too */
if (P.avatar && !P.nick) {
	P.nick = autoName();
	P.nickAuto = true;
	saveP();
}
let ccGoal0 = "";
function openCC(after) {
	const first = !P.avatar,
		f = store.get("invite", ""),
		g = store.get("ginvite", "");
	ccGoal0 = P.goal || "";
	$("ccIntro").hidden = $("ccLater").hidden = $("ccData").hidden = !first;
	$("ccClose").hidden = first;
	ccPast = [];
	$("cc").classList.toggle("first", first);
	$("ccT").textContent = t(first ? "ccTitle" : "ccEdit");
	$("ccOk").textContent = t(first ? "ccOk" : "ccDone");
	$("ccIntro").innerHTML =
		(f || g ? `<p class="who1">${esc(f ? t("ccWaitF", {h: f}) : t("ccWaitG"))}</p>` : "") +
		`<p>${esc(t("ccWhat")).replace(/。(?=.)/, "。<span>")}</span></p>`;
	renderCCQ();
	ccTab = "name";
	ccBase = null;
	ccStart = -1;
	if (first) ccTake(Math.floor(Math.random() * AVM.STARTS.length));
	else {
		ccAv = {...AV(), bottom: AVX().bottom?.id, shoes: AVX().shoes?.id};
		ccCol = null;
	}
	ccAfter = after || null;
	$("ccName").value = P.nick || "";
	$("ccName").placeholder = t("ccNamePh");
	renderCC();
	if (!$("cc").open) $("cc").showModal();
	ccStartShow();
	/* with a keyboard the name can be typed at once; on a phone the card is shown first, not the on-screen keyboard */
	(matchMedia("(pointer:fine)").matches ? $("ccName") : $("ccT")).focus({preventScroll: true});
}
$("ccName").addEventListener("keydown", e => {
	/* Enter that only confirms a Japanese word is not an answer yet */
	if (e.key !== "Enter" || e.isComposing || e.keyCode === 229) return;
	e.preventDefault();
	$("ccOk").click();
});
/* あとで決める: a friendly name and a look, both can be changed any time */
$("ccLater").onclick = () => {
	ccTake(Math.floor(Math.random() * AVM.STARTS.length));
	$("ccOk").click();
};
/* the chosen one in the middle of the row */
function ccStartShow() {
	const s = $("ccStart"),
		b = s.querySelector('[aria-pressed="true"]');
	if (b) s.scrollLeft = b.offsetLeft - s.offsetLeft - (s.clientWidth - b.offsetWidth) / 2;
}
$("ccStart").onclick = e => {
	const b = e.target.closest("button[data-k]");
	if (!b) return;
	ccDo(() => ccTake(+b.dataset.k));
	$("ccStart").querySelector(`[data-k="${ccStart}"]`)?.focus();
};
$("ccTabs").onclick = e => {
	const b = e.target.closest("[data-tab]");
	if (!b) return;
	ccTab = b.dataset.tab;
	renderCC();
	$("cc").querySelector(".wd-body").scrollTop = 0;
	$("ccTabs").querySelector(`[data-tab="${ccTab}"]`)?.focus();
};
for (const id of Object.keys(CC_PICS))
	$(id).onclick = e => {
		const b = e.target.closest("button[data-k]"),
			[key, words] = CC_PICS[id];
		if (b) ccDo(() => (ccAv[key] = words || key === "hair" ? +b.dataset.k : b.dataset.k));
	};
/* colours: a swatch keeps its palette index (eye colour keeps the hex); the picker stores "#rrggbb" */
let ccPickT = 0;
for (const [id, key, arr] of [
	["ccHc", "hc", null],
	["ccSkin", "skin", null],
	["ccEyeC", "eyeC", EYE_COLS]
]) {
	$(id).onclick = e => {
		const b = e.target.closest("button[data-k]");
		if (b)
			ccDo(() => (ccAv[key] = arr ? (+b.dataset.k ? arr[+b.dataset.k % arr.length] : null) : +b.dataset.k));
	};
	$(id).oninput = e => {
		if (!e.target.matches("[data-pick]")) return;
		/* one way of the finger through the colours is one step back */
		if (!ccPickT) ccPast.push(JSON.stringify([ccAv, ccCol, ccStart]));
		ccAv[key] = e.target.value.toLowerCase();
		clearTimeout(ccPickT);
		ccPickT = setTimeout(() => {
			ccPickT = 0;
			renderCC();
		}, 120);
	};
}
$("ccCloth").onclick = e => {
	const b = e.target.closest("button[data-k]");
	if (b) ccDo(() => (ccCol = COLORS[+b.dataset.k]));
};
$("ccUndo").onclick = () => {
	const x = ccPast.pop();
	if (!x) return;
	[ccAv, ccCol, ccStart] = JSON.parse(x);
	ccBase = ccStart < 0 ? null : AVM.normalize(AVM.STARTS[ccStart]);
	renderCC();
	if ($("ccUndo").disabled) $("ccLuck").focus({preventScroll: true});
};
/* おまかせ: another hair, face and clothes. Skin and body stay: they are who somebody is */
$("ccLuck").onclick = () =>
	ccDo(() => {
		const n = k => Math.floor(Math.random() * k),
			one = a => a[n(a.length)];
		Object.assign(ccAv, {
			hair: n(AVM.HAIRS.length),
			hc: n(AV_HC.length),
			eyes: one(AVM.EYES),
			eyeC: one([null, ...EYE_COLS.slice(1)]),
			brow: n(3),
			mouth: n(3),
			cheek: n(4),
			bottom: one(CC_FREE("bottom")).id,
			shoes: one(CC_FREE("shoes")).id
		});
		ccCol = one(COLORS);
	});
turnable($("ccTurn"), () => cc3);
$("ccClose").onclick = () => $("cc").close();
$("cc").addEventListener("cancel", e => {
	if (!P.avatar) e.preventDefault();
});
$("ccOk").onclick = async () => {
	if (!P.avatar) track("creator_done");
	P.avatar = ccV2();
	P.color = topCol(P.avatar);
	/* looked at before the name is used anywhere: hello() below stores it on the server */
	const sad = careTalk($("ccName").value),
		name = sad ? plain(P.nick) : $("ccName").value.trim().slice(0, 12);
	P.nickAuto = !name || (sad && P.nickAuto);
	P.nick = name;
	if (!P.nick) P.nick = autoName();
	if ((P.goal || "") !== ccGoal0) {
		const read = P.goal === "read" && P.subjects.find(s => s.name === "読書");
		if (read) {
			P.curSubj = read.id;
			renderSubjSelect();
			memoHint();
		}
		delete P.testOn;
	}
	saveP();
	$("cc").close();
	Presence.push();
	Friends.hello();
	changed();
	if (sad) openCare();
	const f = ccAfter;
	ccAfter = null;
	/* the kind card is read first, the choice comes when it is closed */
	if (!f && sad) $("care").addEventListener("close", () => Start.show(), {once: true});
	else if (!f) Start.show();
	if (f) f();
	else if (started3D) await draw3D(); /* also stops a town that is still being built with the old look */
};
$("ccOk").addEventListener("click", () => guardText("nick"));
