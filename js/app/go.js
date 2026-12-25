/* The way to another place (goPlace, switchMap), keys, and what is shown without 3D (No3D). */
/* ---- links: written by tools/fmt.mjs ---- */
import "./files3d.js";
import {I18N} from "./words.js";
import {$, TIGHT} from "./base.js";
import {P, indoors, setPlace, t, visiting} from "./prefs.js";
import {MAPS, setSeats} from "./seats.js";
import {track1} from "./records.js";
import {S, setSetupOpen} from "./clock.js";
import {msg} from "./toast.js";
import {Presence} from "./presence.js";
import {Ambient, autoSeat} from "./seating.js";
import {dropCard, setSel} from "./room.js";
import {isOpen, openCard, placeCards, quickAfter, setQuickAfter} from "./places.js";
import {Speaker} from "./speaker.js";
import {Friends} from "./friends.js";
import {homeSit} from "./bar.js";
import {Travel, changed, renderMaps} from "./profile.js";
import {Map3D, draw3D} from "./map3d.js";
import {keepFiles} from "./install.js";
import {curView} from "./boot.js";
import {sceneSVG} from "../scene.js";
import {tomoruSVG} from "../tomoru.js";
export {buildReady, setBuildReady, pictureStands, rebuild3D, giveSeat, walk, goPlace, switching, switchMap,
	importMaps, No3D};
/* ---- end of links ---- */
let buildReady = false;
const setBuildReady = v => {
	buildReady = v;
	if (!v) delete document.documentElement.dataset.ready;
};
/* <html data-ready="town"> ("home", "visit", "room:grand"): the picture stands, its cover is taken away, and what is said on arrival is on the screen. The checks wait for it (ready() in tools/lib/app.mjs).
   It is gone as soon as another picture is built, and never comes where there is no 3D */
const pictureStands = () =>
	(document.documentElement.dataset.ready = P.city
		? "town"
		: visiting()
			? "visit"
			: P.mine
				? "home"
				: "room:" + P.map);
/* Esc closes what lies on top, one thing with each press (also from inside a field; not the Esc that ends a conversion into kanji). Windows with an own page (dialog) do it themselves */
addEventListener("keydown", e => {
	if (e.key !== "Escape" || e.isComposing || e.defaultPrevented || document.querySelector("dialog[open]"))
		return;
	const open = ["reward", "bcard", "places", "friends", "drawer", "prof"].find(id => !$(id).hidden);
	if (!open) return;
	if (open === "bcard") dropCard();
	else $(open).hidden = true;
	e.preventDefault();
});
/* keyboard (browser): Space starts / pauses / resumes the focus timer while seated */
addEventListener("keydown", e => {
	if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
	const tg = e.target;
	if (tg.closest?.("input,textarea,select,[contenteditable]")) return;
	const vis = id => {
		const b = $(id);
		return b && !b.hidden && !b.disabled && P.seat >= 0;
	}; /* the timer panel may be folded while focusing */
	if (
		e.code === "Space" &&
		!document.querySelector("dialog[open]") &&
		curView === "room" &&
		!tg.closest?.("button,a")
	) {
		const id = ["b-start", "b-pause", "b-resume"].find(vis);
		if (id) {
			e.preventDefault();
			$(id).click();
		}
	}
});
async function rebuild3D() {
	Speaker.close();
	setBuildReady(false);
	Map3D.destroy?.();
	renderMaps();
	changed();
	await draw3D();
}
Object.assign(I18N.ja, {m_homeBusy: "集中しているあいだは、マイホームに行けません。"});
/* a session belongs to its seat, and nobody holds a chair of a room from a garden */
function giveSeat() {
	if (P.seat < 0) return;
	setPlace({seat: -1});
	Presence.leave();
}
/* the way out of one picture into another. put: writes down where the student is then (setPlace) */
async function walk(put) {
	switching = true;
	setSetupOpen(false);
	foldOnWay();
	try {
		put();
		setSel(-1);
		if (P.city) Presence.counts();
		await rebuild3D();
	} finally {
		switching = false;
	}
}
async function goPlace(k) {
	if ((k !== "city" && k !== "my") || (k === "city" ? P.city : P.mine && !visiting()) || switching) return;
	/* a session belongs to its seat: it never goes along to My Home, and nobody holds a seat from there */
	if (k === "my" && ["focus", "paused", "exam"].includes(S.phase)) {
		msg("m_homeBusy");
		return;
	}
	if (k === "my") giveSeat();
	if (P.homeSit && k !== "my") homeSit(false);
	await walk(() => setPlace(k === "city" ? {town: true} : {home: true}));
}
/* on a phone the sheet of a break would lie over the place one goes to: the time stands in the bar, too */
const foldOnWay = () => S.phase !== "idle" && TIGHT.matches && window.setFold?.(true);
/* moving rooms keeps the timer running; only the seat is given up */
let switching = false;
async function switchMap(id) {
	if (!MAPS[id] || switching || (id === P.map && indoors())) return;
	if (P.homeSit) homeSit(false);
	if (!isOpen(id)) {
		openCard("m:" + id);
		return;
	}
	foldOnWay();
	const sitNow = () => {
		track1("enter_room", {map: id});
		if (quickAfter) {
			setQuickAfter(false);
			setTimeout(() => {
				if (P.seat < 0) autoSeat();
			}, 400);
		}
	};
	if (id === P.map) {
		switching = true;
		Travel.start(id);
		try {
			if (P.seat >= 0 && S.phase === "idle") {
				setPlace({seat: -1});
				await Presence.leave();
			}
			setPlace({room: id});
			/* coming back into the same building with a different room number picked: move to that room */
			const pk = (P.roomPick || {})[id];
			if (pk && Presence.online && Presence.room !== id + "-" + pk) {
				if (P.seat >= 0) {
					setPlace({seat: -1});
					await Presence.leave();
				}
				await Presence.move();
			}
			await rebuild3D();
			sitNow();
		} finally {
			switching = false;
			Travel.end();
		}
		return;
	}
	if (S.phase === "exam") {
		msg("m_moveExam");
		return;
	}
	/* out of the town or My Home; the new room comes when the old chair is given back */
	setPlace({room: P.map});
	switching = true;
	$("maps").setAttribute("aria-busy", "true");
	Travel.start(id);
	try {
		if (P.seat >= 0) {
			setPlace({seat: -1});
			await Presence.leave();
		}
		setPlace({room: id});
		setSeats(id);
		setSel(-1);
		await Presence.move();
		Ambient.build();
		Map3D.destroy?.();
		renderMaps();
		changed();
		await draw3D();
		msg("m_moved", {m: t(MAPS[id].name)});
		sitNow();
	} finally {
		switching = false;
		$("maps").removeAttribute("aria-busy");
		Travel.end();
	}
}

Object.assign(I18N.ja, {
	n3Net: "つながりませんでした。",
	n3NetRoom: "立体の部屋を読みこめませんでした。席とタイマーは使えます。",
	n3NetTown: "立体の町を読みこめませんでした。勉強部屋とタイマーは使えます。",
	n3NetMy: "立体の家を読みこめませんでした。勉強部屋とタイマーは使えます。",
	n3GlTown: "この端末では立体表示ができませんでした。場所を選ぶと、席の一覧が出ます。",
	n3GlMy: "この端末では立体表示ができませんでした。下の「はじめる」で、家の机に座れます。",
	n3Old: "端末を新しい版に更新すると、立体で見えることがあります。",
	n3BugTown: "町の絵を出すとちゅうで止まりました。場所を選ぶと、席の一覧が出ます。",
	n3BugMy: "家の絵を出すとちゅうで止まりました。下の「はじめる」で、家の机に座れます。",
	n3BugRoom: "部屋の絵を出すとちゅうで止まりました。下の一覧から席を選べます。",
	n3Again: "もう一度試す",
	n3Busy: "つないでいます…"
});
/* the 3D picture cannot be drawn. "net": its files did not arrive (no connection, a filter), so trying again helps; "gl": this device cannot draw it; "bug": our own code broke while it was drawn.
   In a room the list of seats moves out of the sheet of places into this card, so that a seat can be picked at once. */
/* without import maps (Safari before 16.4) three.js can never be loaded: that is the device, not the connection */
const importMaps = !!HTMLScriptElement.supports?.("importmap");
const No3D = {
	why: "",
	busy: false,
	home: null,
	show(why) {
		this.why = why;
		if (why !== "net" || navigator.onLine) track1(why === "net" ? "asset_fail" : "gl_fail", {why});
		/* gone for good: who waits for the end of the loading picture (an invitation, the big clock) goes on */
		$("loading")?.remove();
		let c = $("no3d");
		if (!c) {
			c = document.createElement("div");
			c.id = "no3d";
			c.className = "no3d";
			c.setAttribute("role", "status");
			c.innerHTML = `<div class="n3way"><div class="scene"></div></div><div class="scene">${sceneSVG("offline")}</div><div class="n3in"><div class="u-say"><span class="u-tm">${tomoruSVG("happy")}</span><div class="u-bub"><h2></h2><p></p><button type="button" class="btn" id="n3Again"></button></div></div><div class="n3t" id="n3Town"></div></div>`;
			/* first in the stage: it stands where the picture would be, every other card opens above it */
			$("stage").prepend(c);
			$("n3Again").onclick = () => this.retry(true);
			$("n3Town").onclick = e => {
				const b = e.target.closest("[data-k]");
				if (b) openCard(b.dataset.k);
			};
		}
		/* a device without the 3D picture is used all the same: its files are kept for a visit without a connection too */
		if (why !== "net") {
			Letters.more();
			keepFiles();
		}
		const net = why === "net";
		c.querySelector("h2").hidden = !net;
		c.querySelector("h2").textContent = t("n3Net");
		c.querySelector("p").textContent =
			t(
				net
					? P.city
						? "n3NetTown"
						: P.mine
							? "n3NetMy"
							: "n3NetRoom"
					: why === "bug"
						? P.city
							? "n3BugTown"
							: P.mine
								? "n3BugMy"
								: "n3BugRoom"
						: P.city
							? "n3GlTown"
							: P.mine
								? "n3GlMy"
								: "noGL"
			) +
			/* an older browser: a new version of it may show the town after all */
			(why === "gl" && !importMaps ? t("n3Old") : "");
		$("n3Again").hidden = !net;
		$("n3Again").textContent = t("n3Again");
		const l = $("list");
		if (!this.home) l.before((this.home = document.createComment("the list of seats")));
		c.querySelector(".n3in").append(l);
		l.open = true;
		/* the timer too: a session that goes on after a new start of the page has its clock at once, not the list of seats until the next second */
		changed();
		c.scrollTop = 0;
		/* the offer of a friend waits until the place is reached, and here it is */
		setTimeout(() => Friends.invited1());
	},
	/* the town as cards: every place can be entered from here. While a session runs the house of the place stands under the big clock (Calm), drawn like on the way there */
	town() {
		const w = document.querySelector(".n3way .scene"),
			k = P.mine ? "my" : P.map;
		if (w.dataset.k !== k) {
			w.dataset.k = k;
			w.innerHTML = sceneSVG(k);
		}
		const el = $("n3Town"),
			x = P.city ? placeCards() : "";
		el.hidden = !P.city;
		if (el.dataset.x === x) return;
		el.dataset.x = x;
		el.innerHTML = x;
	},
	clear() {
		if (!this.why) return;
		this.why = "";
		this.home.after($("list"));
		$("list").open = false;
		$("no3d").remove();
	},
	/* asked: the student pressed the button (else: the connection came back) */
	async retry(asked) {
		if (this.busy || switching || this.why !== "net") return;
		this.busy = true;
		$("n3Again").disabled = true;
		$("n3Again").textContent = t("n3Busy");
		try {
			const {three} = JSON.parse(document.querySelector('script[type="importmap"]').textContent).imports;
			if (!(await fetch(three, {cache: "reload"})).ok) throw 0;
			await rebuild3D();
			/* the files can be reached, but some browsers remember that they once failed: only a new start of the page helps (a running session goes on) */
			if (asked && this.why === "net") location.reload();
		} catch (e) {}
		this.busy = false;
		if (this.why) {
			$("n3Again").disabled = false;
			$("n3Again").textContent = t("n3Again");
		}
	}
};
addEventListener("online", () => No3D.retry(false));
