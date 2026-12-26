/* Sitting down, getting up, the panel of the room. */
/* ---- links: written by tools/fmt.mjs ---- */
import {autoSeat, blocked, occ, seating} from "./seating.js";
import {I18N} from "./words.js";
import {$, esc} from "./base.js";
import {P, indoors, now, setP, setPlace, t} from "./prefs.js";
import {SEATS, seatName} from "./seats.js";
import {track, track1} from "./records.js";
import {MAX_WATCH, S, focusMs, goalMs, hasEnd, setSetupOpen} from "./clock.js";
import {msg} from "./toast.js";
import {finish, stopExam} from "./timer.js";
import {Presence} from "./presence.js";
import {Music} from "./music.js";
import {setProfFor} from "./panel.js";
import {Friends} from "./friends.js";
import {homeUp} from "./bar.js";
import {changed} from "./profile.js";
import {goPlace, switching} from "./go.js";
import {Map3D} from "./map3d.js";
import * as UI from "../parts.js";
export {sel, setSel, inRoom, sit, closeCard, dropCard, stopMin, stopNote, noteTick, whereTo};
/* ---- end of links ---- */
/* ================= room panel ================= */
let sel = P.seat;
const setSel = v => (sel = v);
/* a seat exists only in the study room that is on screen. sit(), autoSeat(), start() and goPlace() refuse anything else by themselves, whoever calls them */
const inRoom = () => indoors() && !switching;
/* any: the seat may be taken or kept free, because the server is asked for the next free one anyway. auto: the app has chosen it, not the student */
function sit(i, any, auto) {
	if (!inRoom() || !SEATS[i]) return;
	seating();
	if (!any && occ[i] && occ[i].kind !== "me") {
		msg("m_taken");
		return;
	}
	if (!any && blocked.has(i)) {
		msg("m_blocked");
		return;
	}
	const solo = P.solo && SEATS[i].nb.every(j => !occ[j] || occ[j].kind === "sample");
	/* sit down here at once; Presence claims the seat in the background and moves us to the next free one if somebody was faster */
	if (P.seat !== i || Presence.away) {
		/* the quick start goes straight to a seat, without the door */
		track1("enter_room", {map: P.map});
		track1("sit", {map: P.map});
		setPlace({seat: i, solo});
		Presence.seat(auto);
	}
	setP({lastRoom: P.map});
	sel = i;
	setProfFor(-1);
	setSetupOpen(false);
	msg("m_sat", {s: seatName(i)});
	Presence.push();
	changed();
	Map3D.focus?.(i);
	if (indoors()) {
		Map3D.wantEye = true;
		Map3D.setEye?.(true);
	}
}
function leave() {
	if (S.phase === "exam") stopExam();
	else if (S.phase === "focus" || S.phase === "paused") finish(false);
	setSetupOpen(false);
	setPlace({seat: -1});
	msg("m_left");
	Presence.leave();
	Map3D.setEye?.(false);
	changed();
}
function toggleSolo() {
	if (P.seat < 0) return;
	if (!P.solo) {
		const busy = SEATS[P.seat].nb.some(j => occ[j] && occ[j].kind !== "sample");
		if (busy) {
			msg("m_soloNo");
			return;
		}
		setPlace({solo: true});
		msg("m_soloOn");
		track("solo_on");
	} else {
		setPlace({solo: false});
		msg("m_soloOff");
	}
	Presence.push();
	changed();
}
$("b-sit").onclick = () => sit(sel);
$("b-auto").onclick = () => {
	autoSeat();
};
$("b-leave").onclick = () => (P.mine ? homeUp() : whereTo());
$("b-solo").onclick = toggleSolo;
function closeCard() {
	Friends.answered();
	const c = $("bcard");
	c.hidden = true;
	c.className = "bcard";
	Music.sync();
}
/* put away without a tap (NavBack: Escape, the Back button of a phone): the same as its own ✕, which may have more to do */
const dropCard = () => ($("bcard").querySelector(".x") || {click: closeCard}).click();
/* leaving the seat ends a running session: every way out says so in one line, with the minutes that will be recorded (no extra step) */
Object.assign(I18N.ja, {
	whStop: "立つと、いまの集中は{m}分で記録して終わります。",
	whStop0: "立つと、いまの集中は1分未満なので記録せずに終わります。",
	whStopEx: "立つと、本番モードはここまでを記録して終わります（いまの科目 {m}分）。",
	whStopEx0: "立つと、本番モードはここで終わります。",
	hm_stoodRec: "机から立ったので、{m}分を記録して集中を終わりました",
	hm_stood0: "机から立ったので、集中を終わりました（1分未満は記録しません）"
});
const stopMin = () =>
	S.phase === "exam"
		? (b => (!b || b.brk ? 0 : Math.floor(Math.min(now() - S.bStart, b.min * 60e3) / 60e3)))(S.blocks[S.i])
		: S.phase === "focus" || S.phase === "paused"
			? Math.floor(Math.min(focusMs(), hasEnd() ? goalMs() : MAX_WATCH * 60e3) / 60e3)
			: -1;
const stopNote = () => {
	const m = stopMin();
	return m < 0
		? ""
		: S.phase === "exam"
			? m >= 1
				? t("whStopEx", {m})
				: t("whStopEx0")
			: m >= 1
				? t("whStop", {m})
				: t("whStop0");
};
let whT = 0;
const noteTick = c => {
	clearInterval(whT);
	if (stopNote())
		whT = setInterval(() => {
			const n = c.querySelector(".stopnote"),
				x = stopNote();
			if (c.hidden || !n || !x) {
				clearInterval(whT);
				if (n && !x) n.remove();
				return;
			}
			n.textContent = x;
		}, 5000);
};
function whereTo() {
	const c = $("bcard");
	c.className = "bcard mid";
	c.hidden = false;
	const note = stopNote();
	noteTick(c);
	c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><h3>${esc(t("whereTo"))}</h3>${note ? `<p class="stopnote">${esc(note)}</p>` : ""}<div class="three">${[
		["seat", "sit", "coral", "chSeat"],
		["home", "home", "sun", "chHome"],
		["town", "places", "mint", "chTown"]
	]
		.map(([w, i, c, k]) => `<button type="button" data-w="${w}">${UI.tile(i, c)}<b>${esc(t(k))}</b></button>`)
		.join("")}</div>`;
	c.querySelector(".x").onclick = closeCard;
	c.querySelectorAll("[data-w]").forEach(
		b =>
			(b.onclick = () => {
				const w = b.dataset.w;
				closeCard();
				leave();
				if (w === "home") goPlace("my");
				else if (w === "town") goPlace("city");
			})
	);
}
