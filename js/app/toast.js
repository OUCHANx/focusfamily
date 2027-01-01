/* One message at a time: msg("key"), where it stands (Slot) and what waits until the session is over (Toast). */
/* ---- links: written by tools/fmt.mjs ---- */
import {S} from "./clock.js";
import {$, Float, esc} from "./base.js";
import {P, placeId, t} from "./prefs.js";
import {inRoom} from "./room.js";
import {phrases} from "./places.js";
import {Hint} from "./coach.js";
import {curView} from "./boot.js";
export {Slot, Toast, msg};
/* ---- end of links ---- */
/* the free place for a small bubble (toast, hint): above the bottom bar, above an open sheet, never over a button. Everything that is on the screen now is looked at, from the bottom up */
const Slot = {
	EDGE: 12,
	GAP: 8,
	/* what can be seen of each: a button that is scrolled away inside its panel is not there */
	boxes(els) {
		const out = [];
		for (const e of els) {
			if (!e || e.hidden || !e.getClientRects().length || getComputedStyle(e).visibility === "hidden")
				continue;
			let {left, right, top, bottom} = e.getBoundingClientRect();
			for (let p = e.parentElement; p && p !== document.body; p = p.parentElement)
				if (p.scrollHeight > p.clientHeight + 1 && getComputedStyle(p).overflowY !== "visible") {
					const c = p.getBoundingClientRect();
					top = Math.max(top, c.top);
					bottom = Math.min(bottom, c.bottom);
				}
			if (right - left > 1 && bottom - top > 1 && bottom > 0 && top < innerHeight)
				out.push({left, right, top, bottom});
		}
		return out;
	},
	/* all: whole panels and bars; otherwise only the things that can be pressed */
	things(all) {
		const d = [...document.querySelectorAll("dialog[open]")].pop(),
			press = "button,input,select,textarea,a[href],summary,.wall,.stg-t";
		/* in the closet the own figure is what one looks at: a message lies over the pictures below it, they move */
		if (d)
			return this.boxes([
				...(all
					? [d]
					: [...d.querySelectorAll(press)].filter(e => !e.closest("#tabOther .wd-grid,[hidden]"))),
				$("menu")
			]);
		if (curView !== "room")
			return this.boxes(document.querySelectorAll(`header,#menu,#m-go,.sheetp,main :is(${press})`));
		return this.boxes(
			all
				? [
						..."fview menu m-go sessBar dock mini myBar myAct joy coach hudL prof chatP spkP drawer bcard places friends reward ask"
							.split(" ")
							.map($),
						...$("stage").querySelectorAll(".hud.tl .chip,.hud.tright")
					]
				: document.querySelectorAll(
						`#menu,.sheetp :is(${press}),#stage :is(#sessBar,#mini,:is(${press}):not(.tag))`
					)
		);
	},
	find(w, h, el) {
		const G = this.GAP,
			x = Math.max(this.EDGE, (innerWidth - w) / 2),
			low = innerHeight - this.EDGE - h;
		const all = [
			...this.things(true),
			...(el === $("hint") ? this.boxes($("tags").querySelectorAll(".tag:not(.sign)")) : [])
		];
		/* in the middle; on a wide screen also beside a panel */
		for (const x2 of innerWidth < 600 ? [x] : [x, this.EDGE, innerWidth - this.EDGE - w]) {
			const T = all.filter(r => r.left < x2 + w + G && r.right > x2 - G);
			for (let y = low; y >= this.EDGE;) {
				const hit = T.find(r => r.top < y + h + G && r.bottom > y - G);
				if (!hit) return {x: x2, y};
				y = Math.min(y - 1, hit.top - G - h);
			}
		}
		/* a long list fills the screen: it ends a little higher while the message is there (Float), nothing in it moves */
		if (el === $("toast") && !document.querySelector("dialog[open]"))
			if (["drawer", "places", "friends"].some(id => $(id).getClientRects().length)) {
				const y =
					Math.min(low + G, ...this.boxes(["menu", "m-go", "sessBar", "mini"].map($)).map(r => r.top)) -
					G -
					h;
				el.dataset.low = 1;
				Float.later();
				return {x, y};
			}
		/* everything is taken: over a panel then, where it covers the least that can be pressed or looked at: in the middle or, beside the ✕ of a head, at an edge */
		const B = this.things(false);
		if (el === $("toast")) delete el.dataset.low;
		let best = {x, y: low, over: true},
			least = Infinity;
		for (const x2 of [x, this.EDGE, innerWidth - this.EDGE - w]) {
			const T = B.filter(r => r.left < x2 + w - 8 && r.right > x2 + 8);
			for (let y = low; y >= this.EDGE && least > 0; y -= 4) {
				const c = T.reduce(
					(a, r) => a + Math.max(0, Math.min(y + h + 2, r.bottom) - Math.max(y - 2, r.top)),
					0
				);
				if (c < least) {
					least = c;
					best = {x: x2, y, over: true};
				}
			}
		}
		return best;
	},
	put(el) {
		const s = el.style,
			y0 = s.top;
		s.width = "";
		s.left = s.top = "0px";
		/* the box closes around its balanced lines */
		const c = getComputedStyle(el),
			r = document.createRange();
		r.selectNodeContents(el);
		const w = Math.min(
			/* offsetWidth is rounded down: half a point less, and the last word falls into a new line */
			el.offsetWidth + 1,
			Math.ceil(r.getBoundingClientRect().width) +
				["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"].reduce(
					(a, k) => a + parseFloat(c[k]),
					1
				)
		);
		s.width = w + "px";
		const p = this.find(w, el.offsetHeight, el);
		s.left = Math.round(p.x) + "px";
		s.top = Math.round(p.y) + "px";
		/* the list that ends above the message gets its height back when the message has moved away */
		if (el.dataset.low && s.top !== y0) Float.later();
		return !!p.over;
	}
};
/* one message at a time: a new one replaces the old. While a session runs, only messages about it and answers to the student's own tap appear; the others wait until it is over */
const Toast = {
	ABOUT: new Set(
		"m_start m_again m_pause m_pauseOver m_pauseOver0 m_break m_done m_short m_breakEnd m_back m_recover m_awayGo m_exam m_examEnd m_examStop m_moveExam m_homeBusy vsBusy m_strictEnd m_strictEnd0 examNext coachDone hm_stoodRec hm_stood0 m_seatMoved m_seatMovedOn m_seatGoneOn m_soloNo m_roomMoved m_elsewhere2 m_clock shGo shGoN shLate shLateN ntfPlan pmSoonMsg".split(
			" "
		)
	),
	/* while somebody is focusing these are only read aloud: the clock on the screen says the same */
	MUTE: new Set(
		"m_start m_again m_exam m_back m_awayGo coachDone m_seatMoved m_seatMovedOn m_seatGone m_seatGoneOn".split(
			" "
		)
	),
	/* these come from other people, whatever the student is doing */
	NEWS: new Set(["gift_got", "netOn", "crInvAny", "crPairGot", "pmBothMsg"]),
	/* on the first visit the coach already says what comes next */
	TOLD: new Set(["m_sat", "m_moved"]),
	wait: [],
	tm: 0,
	nextT: 0,
	hold: false,
	touched: -1e9,
	/* a message with a button (元に戻す): {run, ms: how long it stands, at: since when, k: the thing, n: how many of it}. While it stands, answers about the same thing are only read aloud, and what comes from elsewhere waits */
	act: null,
	SAME: new Set(["m_placed", "m_noRoom", "clChanged"]),
	/* these speak of the place on the screen: they go away with it and never lie on a page or a dialog */
	HERE: new Set(["m_sat", "m_moved", "m_placed", "m_noRoom", "m_cityLocked", "hm_sat"]),
	key: "",
	at0: "",
	where: () => [curView, placeId(), !!document.querySelector("dialog[open]")].join(),
	busy: () => ["focus", "exam"].includes(S.phase),
	/* the layer of the topmost dialog, so that it neither lies under it nor stays behind it */
	home() {
		const el = $("toast"),
			host = [...document.querySelectorAll("dialog[open]")].pop() || document.body;
		if (el.parentElement === host && (!el.showPopover || el.matches(":popover-open"))) return host;
		if (el.popover && el.matches(":popover-open")) el.hidePopover();
		host.append(el);
		if (el.showPopover) {
			el.popover = "manual";
			el.showPopover();
		}
		return host;
	},
	show(k, v, act) {
		if (!P.onboarded && this.TOLD.has(k)) return;
		if (this.act && !act && !this.ABOUT.has(k)) {
			if (this.SAME.has(k)) return k === "clChanged" || this.say(t(k, v), this.home());
			if (performance.now() - this.touched > 1500) {
				this.wait = [...this.wait, {k, v}].slice(-4);
				return;
			}
		}
		/* a pause: the line under the time says it as long as it lasts */
		if ((this.busy() && this.MUTE.has(k)) || k === "m_pause") {
			$("msg").textContent = t(k, v);
			this.say(t(k, v), [...document.querySelectorAll("dialog[open]")].pop() || document.body);
			/* a seat that is lost is said again when the session is over */
			if (k.startsWith("m_seat"))
				this.wait = [...this.wait.filter(x => !x.k.startsWith("m_seat")), {k: k.replace("On", ""), v}];
			this.later();
			return;
		}
		if (this.busy() && !this.ABOUT.has(k) && (this.NEWS.has(k) || performance.now() - this.touched > 4000)) {
			this.wait = [...this.wait.filter(x => x.k !== k || x.v !== v), {k, v}].slice(-4);
			this.later();
			return;
		}
		Hint.hide();
		const x = t(k, v),
			el = $("toast");
		$("msg").textContent = x;
		this.act = act || null;
		this.key = k;
		this.at0 = this.where();
		el.innerHTML = act
			? `<div>${phrases(x, "、。")}</div><button type="button" class="btn">${esc(t(act.n > 1 ? "buyUndoAll" : "buyUndo"))}</button>`
			: phrases(x, "、。");
		el.classList.toggle("act", !!act);
		if (act) el.removeAttribute("aria-hidden");
		else el.setAttribute("aria-hidden", "true");
		el.hidden = false;
		this.say(act ? x + "。" + t("buyUndoSay", {n: act.ms / 1e3}) : x, this.home());
		el.classList.remove("in");
		void el.offsetWidth;
		el.classList.add("in");
		this.place();
		clearInterval(this.at);
		this.at = setInterval(() => this.place(), 400);
		clearTimeout(this.tm);
		this.tm = setTimeout(() => this.hide(), act ? act.ms : Math.min(6000, 2200 + x.length * 70));
	},
	/* read aloud once: the line is emptied first, so that the same words twice in a row are two messages */
	say(x, host) {
		const l = $("live");
		if (l.parentElement !== host) host.append(l);
		l.textContent = "";
		clearTimeout(this.sayT);
		this.sayT = setTimeout(() => (l.textContent = x), 120);
	},
	hide() {
		clearTimeout(this.tm);
		if (this.hold || $("toast").querySelector("button:focus-visible")) {
			this.tm = setTimeout(() => this.hide(), 600);
			return;
		}
		const el = $("toast");
		this.act = null;
		if (el.popover && el.matches(":popover-open")) el.hidePopover();
		el.hidden = true;
		if (el.dataset.low) Float.later();
		delete el.dataset.low;
		clearInterval(this.at);
		this.later();
	},
	place() {
		const el = $("toast");
		if (el.hidden) return;
		if (this.HERE.has(this.key) && this.where() !== this.at0) {
			el.hidden = true;
			return clearInterval(this.at);
		}
		this.home();
		/* no free place: the panel of the break says that it is a break, so this message is not laid over it */
		if (Slot.put(el) && this.key === "m_break") this.hide();
	},
	later() {
		clearTimeout(this.nextT);
		if (this.wait.length) this.nextT = setTimeout(() => this.next(), 1200);
	},
	/* what was held back and is no longer true */
	drop(p) {
		this.wait = this.wait.filter(x => !x.k.startsWith(p));
	},
	next() {
		if (this.busy() || document.hidden || !$("toast").hidden || !$("reward").hidden) {
			this.later();
			return;
		}
		const m = this.wait.shift();
		if (!m) return;
		if (m.k.startsWith("m_seat") && !inRoom()) return this.later();
		this.show(m.k, m.v);
	}
};
const msg = (k, v) => Toast.show(k, v);
for (const ev of ["pointerdown", "keydown"])
	addEventListener(ev, () => (Toast.touched = performance.now()), {capture: true, passive: true});
/* a message in a dialog stays when that dialog closes */
document.addEventListener(
	"close",
	e => {
		const el = $("toast");
		if (!e.target.contains?.(el)) return;
		document.body.append(el, $("live"));
		Toast.place();
	},
	true
);
