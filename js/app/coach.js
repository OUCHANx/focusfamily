/* Sending an opinion, the first steps (Coach), hints. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./road.js";
import {I18N} from "./words.js";
import {$, Float, dayDiff, dayKey, esc, isUp} from "./base.js";
import {store} from "./store.js";
import {DEV, P, atDesk, now, saveP, setP, t, visiting} from "./prefs.js";
import {News, sessions, timed, track} from "./records.js";
import {S, setupOpen} from "./clock.js";
import {Slot, msg} from "./toast.js";
import {testOn} from "./timerview.js";
import {careTalk} from "./calm.js";
import {Presence} from "./presence.js";
import {isOpen, openCard, phrases} from "./places.js";
import {Bar} from "./bar.js";
import {No3D, switching} from "./go.js";
import {Map3D} from "./map3d.js";
import {openCare} from "./look.js";
import {curView} from "./boot.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
import {tomoruSVG} from "../tomoru.js";
export {sendFb, openFb, Coach, Hint, renderAsk};
/* ---- end of links ---- */
/* ================= feedback, onboarding, gentle asks ================= */
Object.assign(I18N.ja, {
	fbTrouble: "こまった",
	fbWish: "ほしい",
	fbHappy: "うれしい",
	fbLimit: "感想は1日に5回までです。続きは、あした送ってください。",
	nwT: "お知らせ",
	nwVoice: "みんなの声でできたこと",
	nwNone: "お知らせは、まだありません。",
	nwDay: "{m}月{d}日"
});
$("newsC").onclick = () => {
	Bar.shut();
	News.open();
};
/* the line only: the bar draws itself when the page is ready */
News.line();
/* the answer of the server: ok, limit (five a day), care (nothing was kept), invalid; "" when it was not reached. Before schema14.sql it is a row without kind and device */
async function sendFb({name, kind = "", device = "", ...row}) {
	try {
		const {data, error} = await Presence.sb.rpc("send_feedback", {
			p_kind: kind,
			p_device: device,
			p_body: row.body,
			p_rating: row.rating,
			p_recommend: row.recommend,
			p_trigger: row.trigger,
			p_tester: row.tester
		});
		if (!error) return data === "not_signed_in" ? "" : data;
		if (error.code !== "PGRST202") return "";
		return (await Presence.sb.from("feedback").insert(row)).error ? "" : "ok";
	} catch (e) {
		return "";
	}
}
const FB_KINDS = {trouble: "fbTrouble", wish: "fbWish", happy: "fbHappy"},
	FB_LOOK = {trouble: ["chat", "coral"], wish: ["gift", "sun"], happy: ["heart", "rose"]};
let fbR = 0,
	fbK = "",
	fbN = -1,
	fbTrig = "manual";
function openFb(trig) {
	fbTrig = trig;
	fbK = "";
	fbR = 0;
	fbN = -1;
	$("fbBody").value = "";
	$("fbMsg").textContent = "";
	drawFb();
	track("feedback_open", {trig});
	try {
		$("fb").showModal();
	} catch (e) {
		$("fb").setAttribute("open", "");
	}
}
function drawFb() {
	$("fbKind").innerHTML = Object.entries(FB_KINDS)
		.map(
			([k, x]) =>
				`<button type="button" data-k="${k}" aria-pressed="${k === fbK}">${UI.tile(...FB_LOOK[k])}<b>${esc(t(x))}</b></button>`
		)
		.join("");
	$("fbStars").innerHTML = [1, 2, 3, 4, 5]
		.map(
			n =>
				`<button type="button" data-r="${n}" aria-pressed="${n <= fbR}" aria-label="星${n}つ">${ic("spark")}</button>`
		)
		.join("");
	$("fbNps").innerHTML = [...Array(11).keys()]
		.map(n => `<button type="button" data-n="${n}" aria-pressed="${n === fbN}">${n}</button>`)
		.join("");
}
$("fbKind").onclick = e => {
	const b = e.target.closest("button");
	if (!b) return;
	fbK = fbK === b.dataset.k ? "" : b.dataset.k;
	drawFb();
	$("fbKind").querySelector(`[data-k=${b.dataset.k}]`).focus();
};
$("fbStars").onclick = e => {
	const b = e.target.closest("button");
	if (b) {
		fbR = +b.dataset.r;
		drawFb();
		$("fbStars").querySelector(`[data-r="${b.dataset.r}"]`).focus();
	}
};
$("fbNps").onclick = e => {
	const b = e.target.closest("button");
	if (b) {
		fbN = +b.dataset.n;
		drawFb();
		$("fbNps").querySelector(`[data-n="${b.dataset.n}"]`).focus();
	}
};
$("fbClose").onclick = () => $("fb").close?.() ?? $("fb").removeAttribute("open");
$("fbSend").onclick = async () => {
	const body = $("fbBody").value.trim().slice(0, 1000);
	if (!fbR && !body) {
		$("fbMsg").textContent = t("fbNeed");
		return;
	}
	/* such words never leave the device; the kind card comes instead */
	if (careTalk(body)) {
		$("fb").close?.();
		return openCare("careFb");
	}
	const row = {
		tester: P.tester || "",
		kind: fbK,
		device: {パソコン: "pc", タブレット: "tablet"}[DEV] || "phone",
		rating: fbR || null,
		recommend: fbN >= 0 ? fbN : null,
		body,
		trigger: fbTrig
	};
	if (Presence.online && navigator.onLine) {
		$("fbSend").disabled = true;
		const r = await sendFb(row);
		$("fbSend").disabled = false;
		if (r === "care") {
			$("fb").close?.();
			return openCare("careFb");
		}
		if (r) {
			$("fbMsg").textContent = t(r === "ok" ? "fbThanks" : r === "limit" ? "fbLimit" : "fbNeed");
			if (r === "ok") setTimeout(() => $("fb").close?.(), 1400);
			return;
		}
	}
	const q = store.get("fbq", []);
	q.push(row);
	store.set("fbq", q);
	$("fbMsg").textContent = t("fbQueued");
	setTimeout(() => $("fb").close?.(), 1800);
};
/* first visit: one short step at a time (enter the library → sit → start). The text follows what is on screen, a tap on the card does the step,
   and the card stands above whatever is open. It is there on the first day only, and never again once a session has run or it was skipped. */
Object.assign(I18N.ja, {
	tapT: "タップ",
	tapP: "クリック",
	coachTown: "「中央図書館」を{tap}しよう",
	coachPick: "「中央図書館」を選ぼう",
	coachOther: "はじめは「中央図書館」に入ってみよう",
	coachGo: "「入る」を押そう",
	coachSit: "「はじめる」を押すと、空いている席に座ります",
	coachSet: "「はじめる」を押すと、25分の集中がはじまります",
	coachStart: "時間を決めて、「はじめる」を押そう",
	coachTest: "「はじめる」を押すと、定期テストの練習がはじまります"
});
const tapWord = () => t(matchMedia("(pointer:fine)").matches ? "tapP" : "tapT");
const Coach = {
	GOAL: "m:grand",
	k: null,
	NO: {
		coachTown: 1,
		coachPick: 1,
		coachOther: 1,
		coachGo: 1,
		coachSit: 2,
		coachSet: 3,
		coachStart: 3,
		coachTest: 3
	},
	DO: {
		coachTown: () => openCard(Coach.GOAL),
		coachPick: () => openCard(Coach.GOAL),
		coachOther: () => openCard(Coach.GOAL),
		coachGo: () => $("bcard").querySelector(".go")?.click(),
		coachSit: () => Bar.go(),
		coachSet: () => Bar.go()
	},
	/* the step that fits what is on screen right now; null when the coach has nothing to say */
	step() {
		if (
			P.onboarded ||
			switching ||
			curView !== "room" ||
			S.phase !== "idle" ||
			$("loading") ||
			No3D.why /* its hints point at things in the 3D picture */ ||
			!$("travel").hidden ||
			document.querySelector("dialog[open]") ||
			["drawer", "friends", "reward", "spkP", "chatP", "prof"].some(isUp)
		)
			return null;
		if (!$("bcard").hidden) {
			const k = $("bcard").dataset.k || "";
			return !P.city || $("bcard").classList.contains("mid") || !k
				? null
				: k.startsWith("m:") && isOpen(k.slice(2))
					? "coachGo"
					: "coachOther";
		}
		if (!$("places").hidden) return "coachPick";
		const set = testOn() ? "coachTest" : "coachStart";
		if (P.city) return setupOpen ? set : "coachTown";
		if (P.mine ? !P.homeSit : P.seat < 0) return P.mine ? null : "coachSit";
		return setupOpen ? set : "coachSet";
	},
	end() {
		setP({onboarded: true});
		this.sync();
	},
	sync() {
		const el = $("coach");
		if (!P.onboarded && (S.phase === "focus" || S.phase === "exam")) {
			setP({onboarded: true});
			msg("coachDone");
		}
		const k = this.step();
		if (k !== this.k) {
			this.k = k;
			el.hidden = !k;
			if (k) {
				const say = `<span>${phrases(t(k, {tap: tapWord()}))}</span>`;
				el.innerHTML = `<span class="ctm" aria-hidden="true">${tomoruSVG("happy")}</span>${this.DO[k] ? `<button type="button" class="say">` : `<span class="say">`}<b>${this.NO[k]}/3</b>${say}${this.DO[k] ? "</button>" : "</span>"}<button type="button" class="skip">${esc(t("coachSkip"))}</button>`;
				el.querySelector("button.say")?.addEventListener("click", () => {
					this.DO[k]();
					this.sync();
				});
				el.querySelector(".skip").onclick = () => this.end();
				Hint.hide();
			}
			Map3D.redraw?.();
			Float.later();
		}
	},
	/* called after the panels have found their places: above the open card or sheet, beside it when there is no room above, otherwise just over the bottom bar */
	place() {
		const el = $("coach");
		if (el.hidden) return;
		const st = $("stage"),
			S0 = st.getBoundingClientRect(),
			vis = e => e && !e.hidden && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden",
			box = e => e.getBoundingClientRect(),
			gap = 8,
			edge = 12,
			top = this.top(),
			open = ["bcard", "places", "hudL"].map($).find(e => vis(e) && !e.classList.contains("min")),
			put = (l, y, w) => {
				el.style.left = l - S0.left + "px";
				el.style.top = y - S0.top + "px";
				el.style.width = w ? w + "px" : "";
			},
			wide = Math.min(440, S0.width - 2 * edge);
		el.style.width = wide + "px";
		let h = el.offsetHeight;
		const floor = (l, r) => {
			let y = S0.bottom - edge;
			for (const e of [$("menu"), $("sessBar"), $("mini"), $("myBar")]) {
				if (!vis(e)) continue;
				const b = box(e);
				if (b.top > S0.top + S0.height / 2 && Math.min(b.right, r) - Math.max(b.left, l) > 0)
					y = Math.min(y, b.top);
			}
			return y - gap;
		};
		if (open) {
			const r = box(open),
				on = Math.min(wide, Math.max(300, r.width));
			el.style.width = on + "px";
			h = el.offsetHeight;
			const x = Math.max(S0.left + edge, Math.min(r.left + r.width / 2 - on / 2, S0.right - edge - on));
			if (r.top - gap - h >= top) {
				put(x, r.top - gap - h, on);
				return;
			}
			const right = S0.right - edge - (r.right + edge),
				left = r.left - edge - (S0.left + edge);
			if (Math.max(left, right) >= 260) {
				const w = Math.min(wide, 360, Math.max(left, right)),
					l = right >= left ? r.right + edge : r.left - edge - w;
				put(l, Math.max(top, r.top), w);
				return;
			}
			/* a phone sheet that fills the screen gives up the line the coach needs */
			open.style.setProperty("max-height", r.bottom - top - h - gap + "px", "important");
			put(x, top, on);
			return;
		}
		const l = S0.left + S0.width / 2 - wide / 2;
		put(l, floor(l, l + wide) - h, wide);
	},
	/* the line under the chips at the top */
	top() {
		let y = $("stage").getBoundingClientRect().top + 8;
		for (const e of $("stage").querySelectorAll(".hud.tl .chip,.hud.tright .round"))
			if (!e.hidden && e.getClientRects().length) y = Math.max(y, e.getBoundingClientRect().bottom + 8);
		return y;
	}
};
/* firstDay was a day in London in older versions; day1 is the first day where the student lives */
if (!P.day1) {
	setP({day1: P.firstDay === new Date().toISOString().slice(0, 10) ? dayKey(new Date()) : P.firstDay});
}
/* the first day only: whoever has studied before, or comes back on another day, knows the way */
if (!P.onboarded && (sessions.length || P.day1 !== dayKey(new Date()))) {
	setP({onboarded: true});
}
{
	const tm = setInterval(() => {
		Coach.sync();
		if (P.onboarded && !Coach.k) clearInterval(tm);
	}, 700);
}
/* one short line about the place, on the first three visits of each kind of place. It goes after 6 seconds, at the first tap and when anything opens; it never shows while seated */
if (!P.hints) {
	/* kept with the first hint that is shown */
	const n = Math.min(3, P.hintN || 0);
	P.hints = {town: n, room: n, my: n};
}
const Hint = {
	MAX: 3,
	seen: new Set(),
	tm: 0,
	busy: () =>
		curView !== "room" ||
		P.seat >= 0 ||
		atDesk() ||
		S.phase !== "idle" ||
		!!Coach.step() ||
		!!document.querySelector("dialog[open]") ||
		["drawer", "friends", "reward", "spkP", "chatP", "prof", "bcard", "places", "hudL"].some(isUp),
	show() {
		const k = P.city ? "town" : P.mine ? "my" : "room",
			n = P.hints[k] || 0;
		this.hide();
		if (visiting() || n >= this.MAX || this.seen.has(k) || this.busy()) return;
		this.seen.add(k);
		P.hints[k] = n + 1;
		saveP();
		$("hint").textContent = t(k + "Hint", {tap: tapWord()});
		$("hint").hidden = false;
		Slot.put($("hint"));
		/* the first call can come while the bar is still away behind the picture of the way: once more when it stands */
		setTimeout(() => $("hint").hidden || Slot.put($("hint")), 600);
		this.tm = setTimeout(() => this.hide(), 6000);
	},
	hide() {
		clearTimeout(this.tm);
		$("hint").hidden = true;
	}
};
addEventListener("pointerdown", () => Hint.hide(), {capture: true, passive: true});
function renderAsk() {
	const el = $("ask"),
		done = timed.length,
		days = dayDiff(P.firstDay, dayKey(now()));
	const k = !P.asked3 && done >= 3 ? "ask3" : !P.asked7 && days >= 7 && done >= 1 ? "ask7" : "";
	el.hidden = !k;
	if (!k) return;
	el.innerHTML = `<p style="margin:0">${esc(t(k))}</p><div class="acts"><button type="button" class="btn" id="askGo">${esc(t("askGo"))}</button><button type="button" class="btn" id="askNo">${esc(t("askLater"))}</button></div>`;
	const mark = () => {
		setP({[k === "ask3" ? "asked3" : "asked7"]: true});
		el.hidden = true;
	};
	$("askGo").onclick = () => {
		mark();
		openFb(k);
	};
	$("askNo").onclick = mark;
}
