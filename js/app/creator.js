/* Making the own character. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./coach.js";
import {I18N} from "./words.js";
import {$, asset, esc, must} from "./base.js";
import {store} from "./store.js";
import {AV, AVX, AV_HC, AV_SKIN, COLORS, HCC, P, SKC, SKIN_ORDER, setP, t} from "./prefs.js";
import {track} from "./records.js";
import {memoHint} from "./timerview.js";
import {careTalk, plain} from "./calm.js";
import {Presence} from "./presence.js";
import {REDUCED} from "./shop.js";
import {Friends} from "./friends.js";
import {drawPreview, facePic, freeAvatar, freePreview, previewDue, previewRatio, previewReady, topCol, turnable,
	wdDots, wdItem, wdPic, wearPic} from "./closet.js";
import {changed, renderSubjSelect} from "./profile.js";
import {peopleParts, three} from "./files3d.js";
import {draw3D} from "./map3d.js";
import {guardText} from "./settings.js";
import {openCare} from "./look.js";
import {Start} from "./hello.js";
import {started3D} from "./boot.js";
import * as AVM from "../avatar.js";
import {SKIN_NAMES} from "../colours.js";
import {flatFigure, lightUp, standOn} from "../faces.js";
import {icon as ic} from "../icons.js";
export {drawFlat, ccPainted, autoName, openCC, ccCame};
/* ---- end of links ---- */
/* ---------- character creator: shown once before you first walk into town, later opened from the closet and the settings ---------- */
Object.assign(I18N.ja, {
	ccUndo: "もどす",
	ccLuck: "おまかせ",
	ccEdit: "キャラクターを変える",
	ccDone: "これにする",
	ccOpen: "顔や髪型を変える"
});
/* the colours of the eyes as they stand in the row. The first circle is the one that goes with the hair and the skin, as it is really seen. Where that is not the brown one, brown stands at the end */
const ccEyeCols = av => {
	const own = AVM.eyeFor(HCC(av.hc), av.skin);
	return [own, ...EYE_COLS.slice(1).filter(c => c !== own), ...(own === EYE_COLS[0] ? [] : [EYE_COLS[0]])];
};
/* the own character as a drawing (js/faces.js): where there is no 3D, and on a line on which its files take long */
function drawFlat(cv, a) {
	const col = sl => AVM.colorOfSlot(a, sl) || undefined,
		hairC = HCC(a.hair.color ?? 0),
		one = a.fullBody && col("fullBody");
	flatFigure(cv, {
		hair: a.hair.id,
		hairC,
		skin: SKC(a.skin),
		eye: a.eyeC || AVM.eyeFor(hairC, a.skin),
		shape: a.eyes,
		brow: a.brow,
		mouth: a.mouth,
		cheek: a.cheek,
		ht: a.ht,
		bd: a.bd,
		top: one || col("top"),
		bottom: one || col("bottom"),
		skirt: !one && /skirt/.test(a.bottom?.id),
		shoes: col("shoes"),
		hat: a.headwear?.id,
		hatC: col("headwear"),
		glasses: a.eyewear?.id,
		glassesC: col("eyewear")
	});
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
/* the colours one can choose for it: the one it has by itself first */
const ccCloths = () => {
	const own = topCol(ccBase || AVX());
	return COLORS.includes(own) ? COLORS : [own, ...COLORS];
};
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
	$(id).innerHTML = list
		.map(([k, n], i) =>
			wdItem(
				wdPic(
					ccLook(id, k),
					view,
					icon,
					old[k] || (words ? facePic(key, k) : wearPic(key, key === "hair" ? AVM.HAIRS[k] : k))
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
	const eyes = ccEyeCols(av);
	ccSw("ccEyeC", eyes, av.eyeC || eyes[0]);
	ccSw("ccCloth", ccCloths(), ccTop());
	if (back) $("cc").querySelector(`#${back[0]} [data-k="${back[1]}"]`)?.focus({preventScroll: true});
	ccFlat();
	ccPreview3D(av, ccTop());
}
/* What stands on the stage until the real figure is drawn: the photograph of a ready figure, as large as the real one and in its place. A look put together by oneself is drawn, but not in the
   first moment: mostly the real one is there by then, and nobody should see two figures flash by. */
let ccPlain = false,
	ccFlatIn = 0;
function ccFlat() {
	clearTimeout(ccFlatIn);
	const cv = $("ccPrev"),
		g = cv.getContext("2d"),
		img = $("ccStart").querySelector("[aria-pressed=true] img");
	if (cc3?.ready) return;
	if (!img) {
		const draw = () => cc3?.ready || !$("cc").open || drawFlat(cv, ccV2());
		/* the stage stands and only its programs are still being made: a moment more */
		return void (ccFlatIn = setTimeout(
			() => (cc3 ? (ccFlatIn = setTimeout(draw, 1300)) : draw()),
			ccPlain ? 0 : 700
		));
	}
	const put = () => {
		if (cc3?.ready || !img.isConnected || !img.naturalWidth) return;
		g.setTransform(1, 0, 0, 1, 0, 0);
		g.clearRect(0, 0, 400, 480);
		g.drawImage(img, 56, 75, 288, 360);
	};
	img.decode().then(put, put);
}
/* the creator shows the real 3D character (js/chibi.js) turning slowly. Where that is not possible the drawing stays */
let cc3 = null,
	ccPaintedNow;
const ccPainted = new Promise(r => (ccPaintedNow = r));
async function ccPreview3D(av, cloth) {
	try {
		const C = await peopleParts(CH => AVM.lookOf(CH, ccV2()));
		if (!C?.v2) throw new Error("no figures");
		const THREE = await three();
		if (!$("cc").open) return;
		if (!cc3) {
			const cv = document.createElement("canvas");
			cv.width = 400;
			cv.height = 480;
			cv.className = "ccp3";
			cv.setAttribute("aria-hidden", "true");
			const r = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true});
			r.setPixelRatio(previewRatio());
			r.setSize(400, 480, false);
			r.toneMapping = THREE.ACESFilmicToneMapping;
			const sc = new THREE.Scene();
			lightUp(THREE, sc);
			standOn(THREE, sc);
			const cam = new THREE.PerspectiveCamera(26, 400 / 480, 0.1, 20);
			cam.position.set(0, 0.92, -4.05);
			cam.lookAt(0, 0.707, 0);
			cc3 = {r, sc, cam, cv, a: null, old: null, raf: 0, at: 0, skipped: 0};
		}
		freeAvatar(cc3.old);
		cc3.old = cc3.a;
		cc3.old?.root.removeFromParent();
		{
			/* on this stage somebody stands as people stand: a book in the arms, or the hands in the pockets. Who chooses clothes sees them without the book */
			const look = AVM.lookOf(C.CH, ccV2()),
				free = !(look.extras || []).some(e => e.hand),
				book = free && ccTab !== "wear" && /^(pleat|plain|skirt)/.test(look.bottom || "");
			cc3.a = C.CH.makeAvatar(
				C.v2,
				{},
				{
					hq: true,
					shades: false,
					look: book
						? {
								...look,
								extras: [...(look.extras || []), {part: "hold_note", col: "#2c9a94", acc: "#ffe08a", hand: 1}]
							}
						: look,
					id: P.id,
					rest: book
						? "book"
						: free
							? /^(pleat|plain|skirt)/.test(look.bottom || "")
								? "easy"
								: "pockets"
							: null
				}
			);
		}
		/* how much a hat stands above the hair: the near picture begins at the same place below and grows by that */
		cc3.hat = Math.max(0, C.CH.tallOf(C.v2, AVM.lookOf(C.CH, ccV2())) - 0.01);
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
				if (!previewDue(cc3, n) || !previewReady(cc3, n)) {
					cc3.raf = requestAnimationFrame(loop);
					return;
				}
				const dt = Math.min(0.1, (n - lt) / 1000);
				lt = n;
				/* it begins turned as on the photograph */
				cc3.t0 ??= n;
				cc3.a.root.rotation.y = cc3.yaw ?? (REDUCED ? 0 : Math.sin((n - cc3.t0) / 2400 + 0.69) * 0.5);
				{
					const near = ["face", "skin", "hair"].includes(ccTab),
						k = Math.min(1, dt * 6),
						more = near ? cc3.hat / 2 : 0,
						tz = near ? -1.74 - more / Math.tan((13 * Math.PI) / 180) : -4.05,
						ty = near ? 1.29 + more : 0.92,
						ly = near ? 1.2 + more : 0.707;
					cc3.cam.position.z += (tz - cc3.cam.position.z) * (REDUCED ? 1 : k);
					cc3.cam.position.y += (ty - cc3.cam.position.y) * (REDUCED ? 1 : k);
					cc3.ly = (cc3.ly ?? 0.707) + (ly - (cc3.ly ?? 0.707)) * (REDUCED ? 1 : k);
					cc3.cam.lookAt(0, cc3.ly, 0);
				}
				/* the body turns, the eyes stay with whoever looks at it */
				cc3.a.tick(dt, {reduced: REDUCED, to: cc3.a.root.rotation.y * -0.8});
				drawPreview(cc3);
				if (!cc3.cv.isConnected) $("ccPrev").after(cc3.cv);
				$("ccPrev").hidden = true;
				ccPaintedNow();
				cc3.raf = requestAnimationFrame(loop);
			};
			cc3.raf = requestAnimationFrame(loop);
		}
	} catch (e) {
		console.warn("cc3", e);
		ccPlain = true;
		ccFlat();
		ccPaintedNow();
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
	setP({goal: b.dataset.goal});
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
	setP({nick: autoName(), nickAuto: true});
}
let ccGoal0 = "";
function openCC(after) {
	const first = !P.avatar,
		f = store.get("invite", ""),
		g = store.get("ginvite", "");
	ccGoal0 = P.goal || "";
	$("ccIntro").hidden = $("ccLater").hidden = $("ccData").hidden = !first;
	$("ccClose").hidden = first;
	/* the way from an old phone (Move.first) comes when the server has answered. Its line stands empty until then, so that the button above does not slip away under the finger */
	const line = $("cc").querySelector(".mvfirst");
	if (!first) line?.remove();
	else if (Presence.cfg && !line && !$("cc").querySelector(".insold"))
		$("ccData").insertAdjacentHTML("beforebegin", `<div class="mvfirst"></div>`);
	/* the first time it has to be answered: neither Esc nor Back puts it away */
	$("cc").setAttribute("closedby", first ? "none" : "closerequest");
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
	["ccEyeC", "eyeC", ccEyeCols]
]) {
	$(id).onclick = e => {
		const b = e.target.closest("button[data-k]");
		if (b) ccDo(() => (ccAv[key] = arr ? (+b.dataset.k ? arr(ccAv)[+b.dataset.k] : null) : +b.dataset.k));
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
	if (b) ccDo(() => (ccCol = ccCloths()[+b.dataset.k]));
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
			one = a => a[n(a.length)],
			hair = n(AVM.HAIRS.length),
			hc = one(AV_HC.map((_, i) => i).filter(i => AVM.byChance(AVM.HAIRS[hair], i)));
		Object.assign(ccAv, {
			hair,
			hc,
			eyes: one(AVM.EYES),
			eyeC: one([null, ...EYE_COLS.slice(1)].filter(c => AVM.eyesApart(AV_HC[hc], c, ccAv.skin))),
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
must("cc", () => !P.avatar);
/* the character has been made in another page meanwhile, and this one still asks for it: its answer would write another one over that */
const ccCame = () => {
	if (!$("cc").open || !$("cc").classList.contains("first")) return;
	$("cc").close();
	Start.show();
	if (started3D) draw3D();
};
$("ccOk").onclick = async () => {
	if (!P.avatar) track("creator_done");
	const av = ccV2();
	setP({avatar: av, color: topCol(av)});
	/* looked at before the name is used anywhere: hello() below stores it on the server */
	const sad = careTalk($("ccName").value),
		name = sad ? plain(P.nick) : $("ccName").value.trim().slice(0, 12);
	setP({nickAuto: !name || (sad && P.nickAuto), nick: name || autoName()});
	if ((P.goal || "") !== ccGoal0) {
		const read = P.goal === "read" && P.subjects.find(s => s.name === "読書");
		if (read) {
			setP({curSubj: read.id});
			renderSubjSelect();
			memoHint();
		}
		setP({testOn: undefined});
	}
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
