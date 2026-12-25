/* The panel beside the picture: chosen seat, days until the exam, lists of people. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./music.js";
import {$, PHONE, dayKey, esc, keepFocus} from "./base.js";
import {P, indoors, now, placeId, t} from "./prefs.js";
import {MAP, ROOMS, SEATS, seatName} from "./seats.js";
import {Day, sessions} from "./records.js";
import {S, setupOpen} from "./clock.js";
import {curSubj} from "./timer.js";
import {Shared} from "./together.js";
import {myPhase} from "./todo.js";
import {testOn} from "./timerview.js";
import {Calm} from "./calm.js";
import {blocked, occ} from "./seating.js";
import {sel, setSel} from "./room.js";
import {phrases, sheetSolo, sheetYield, smpMark, who, whoDay, whoShort, whoTown} from "./places.js";
import {Visit} from "./visit.js";
import {Bar, updateMenu} from "./bar.js";
import {dayRing, dayText, drawDayRow} from "./today.js";
import {renderPeople, renderProf, waits} from "./profile.js";
import {No3D} from "./go.js";
import {Map3D} from "./map3d.js";
import {catCol} from "./log.js";
import {icon as ic} from "../icons.js";
import * as PLAN from "../plan.js";
export {profFor, setProfFor, select, daysTo, nextExam, exLeft, renderCountdown, hereName, timerVis, renderPanel};
/* ---- end of links ---- */
let profFor = -1;
const setProfFor = v => (profFor = v);
function select(i) {
	if (i >= 0 && occ[i]) sheetYield(true);
	setSel(i);
	profFor = i;
	renderPanel();
	Map3D.update?.();
}
const daysTo = d => Math.round((new Date(d + "T00:00:00") - new Date(dayKey(now()) + "T00:00:00")) / 864e5);
/* the next exam, or the one that goes on today; exLeft: days until its first day, 0 while it goes on */
const nextExam = () => PLAN.coming(P.exams, dayKey(now()))[0];
const exLeft = e => Math.max(0, daysTo(e.date));
let cdWas = "";
/* the days until the next exam: a line in the sheet of places and a mark on the chip of the town. Without a date there is nothing to say */
function renderCountdown() {
	drawDayRow();
	const up = nextExam(),
		el = $("cdcard");
	el.hidden = !up;
	const html = up
		? `<a class="cd" href="#exam">${ic("calendar")}<span class="u-txt"><small>${esc(up.name)}</small> <b>${esc(exLeft(up) ? t("nvDays", {n: exLeft(up)}) : t("cdToday"))}</b></span></a>`
		: "";
	/* only when it says something else: whoever has gone there with the keyboard keeps the place */
	if (html !== cdWas) el.innerHTML = cdWas = html;
}
/* the name of the place on the screen, as it stands on the chip */
const hereName = () =>
	Visit.of ? t("vsHome", {n: Visit.name(Visit.of)}) : t(P.city ? "mapCity" : P.mine ? "mapMy" : MAP.name);
let chipWas = "";
/* the timer only appears once you sit at a study seat (or while a session is running) */
function timerVis() {
	updateMenu();
	const seated = Bar.seated(),
		show = S.phase !== "idle" || (seated && setupOpen);
	/* at the desk nobody decorates */
	if (P.homeSit || show) Map3D.things?.(false);
	$("timer").hidden = !show;
	{
		const h = $("hudL"),
			was = h.hidden;
		h.hidden = !show;
		if (was && show)
			setTimeout(() => {
				if (!h.classList.contains("min")) sheetSolo();
				if (PHONE.matches) {
					h.scrollTop = 0;
					return;
				}
				const a = $("b-start").parentElement.getBoundingClientRect(),
					r = h.getBoundingClientRect();
				if (!$("b-start").hidden && a.bottom > r.bottom - 8) h.scrollTop += a.bottom - r.bottom + 8;
			}, 80);
	}
	/* above the bar: before a session what will start and the way up; in a pause or a break, where the timer is folded away, the way to its buttons */
	const rest = (S.phase === "paused" || S.phase === "break") && $("hudL").classList.contains("min");
	const room = indoors(),
		last = P.city && S.phase === "idle" ? Bar.last() : "";
	$("b-sess").hidden = !((seated && S.phase === "idle" && !setupOpen) || rest || Calm.on);
	$("b-cont").hidden = !last;
	$("sessBar").hidden = !Shared.draw() && $("b-sess").hidden && !last;
	Visit.bar();
	$("myBar").classList.toggle("lift", !!P.mine && !P.homeSit && !$("sessBar").hidden);
	$("myBar").classList.toggle("desk", !!P.homeSit);
	if (last && $("b-cont").dataset.x !== last) {
		$("b-cont").dataset.x = last;
		$("b-cont").innerHTML = Bar.lastHTML();
		$("b-cont").setAttribute("aria-label", t("nvCont") + "：" + last);
	}
	/* in a study room only the place, the chat and the view stay at the top: the points stand in the town, the music is under その他 and in the timer sheet */
	$("b-spk").hidden = room;
	$("b-view").hidden = !room || !!No3D.why;
	const w = P.mine ? null : P.city ? whoTown() : who(P.map),
		up = P.city ? nextExam() : null;
	/* today's ring stands here before a session only; while one runs nothing counts but the time that is left */
	const about = w ? whoShort(w) : "",
		day = S.phase === "idle" && !P.mine && sessions.length ? Day.now() : null;
	const chip =
		(day
			? `<span class="pc-r">${dayRing(day)}${day.done ? "" : ic("places")}</span><span class="vh">${esc(dayText(day))}</span>`
			: `<span class="pc-r">${ic(P.mine ? "home" : "places")}</span>`) +
		`<span class="pc-t"><b data-place="${esc(placeId())}">${esc(hereName())}</b>${about ? `<small>${phrases(about, "・")}</small>` : ""}</span>` +
		(up ? `<span class="pc-cd">${esc(exLeft(up) ? t("nvDays", {n: exLeft(up)}) : t("cdToday"))}</span>` : "");
	/* every second of a session comes by here, and a mouse click is lost when what it was pressed on is written anew before it is let go */
	if (chip !== chipWas) $("placeChip").innerHTML = chipWas = chip;
	/* the number of people and the days until the exam do not both fit on a phone */
	$("placeChip").classList.toggle("one", !about);
	$("placeChip").classList.toggle("my", placeId() === "my");
	const idle = S.phase === "idle",
		what = idle ? Bar.plan() : t(Calm.on ? "fvMore" : S.phase === "break" ? "phBreak" : "nvPaused"),
		say = t(idle ? "nvPlan" : Calm.on ? "fvMoreA" : "nvOf", {x: what});
	$("b-sess").dataset.k = !idle && Calm.on ? "list" : "";
	if ($("b-sess").getAttribute("aria-label") !== say) {
		$("b-sess").setAttribute("aria-label", say);
		$("b-sess").innerHTML =
			(idle && !testOn() ? `<i style="--c:${catCol(curSubj().cat)}" aria-hidden="true"></i>` : "") +
			`<b>${esc(what)}</b>` +
			(Calm.on ? "" : `<span>${idle ? ic("pencil") : ""}${esc(t(idle ? "nvChange" : "nvPanel"))}</span>`);
	}
	$("mini").hidden = !P.city;
	/* the list of places closes when the place changes; it used to close at every tick of a running timer, so 場所 did nothing in a session */
	const at = placeId();
	if (at !== placesAt) $("places").hidden = true;
	placesAt = at;
}
/* the lists in the sheet of places are only filled while it is open; opening it fills them before it is shown */
let listsOld = false;
new MutationObserver(() => {
	if (listsOld && !$("places").hidden) renderPanel();
}).observe($("places"), {attributes: true, attributeFilter: ["hidden"]});
let placesAt = "";
function renderPanel() {
	/* without the 3D picture the list of seats stands on the screen itself */
	const lists = !$("places").hidden || !!No3D.why;
	if (No3D.why) No3D.town();
	listsOld = !lists;
	$("seatname").closest(".seatrow").hidden = !!P.city || (!!P.mine && !P.homeSit);
	document.querySelector(".legend").hidden = $("list").hidden = !indoors();
	if (P.city && !lists) {
		timerVis();
		renderProf();
		return;
	}
	$("plActs").hidden = !!P.city;
	$("zones").hidden = $("peopleCard").hidden = !indoors();
	if (P.city) {
		const all = ROOMS.map(who),
			tot = whoTown();
		$("occTitle").textContent = t("townNow");
		$("occsub").textContent =
			(tot.r
				? t("townSub", {r: tot.r, n: all.filter(x => x.r).length})
				: tot.off
					? t("whoOffFull")
					: whoDay(tot)
						? ""
						: t("whoNone")) +
			(tot.r && whoDay(tot) ? "　" : "") +
			whoDay(tot, true);
		timerVis();
		renderCountdown();
		renderProf();
		return;
	}
	if (lists) renderLists();
	/* somebody else's seat was tapped: their card says who it is, this line stays with the own seat (and its button to stand up) */
	const at = P.seat >= 0 && occ[sel] && occ[sel].kind !== "me" ? P.seat : sel,
		o = at >= 0 ? occ[at] : null;
	if (P.mine) {
		$("seatname").textContent = t("hmDesk");
		$("seatst").textContent = "";
	} else if (at < 0) {
		$("seatname").textContent = t("pickSeat");
		$("seatst").textContent = t("pickSeatSub");
	} else {
		$("seatname").textContent = seatName(at);
		$("seatst").innerHTML = !o
			? blocked.has(at)
				? `<span class="solo">${esc(t("blocked"))}</span>`
				: `<span class="free">${esc(t("free"))}</span>`
			: o.hidden
				? esc(t("seatTaken"))
				: o.kind === "me"
					? esc(t("mine")) + (P.solo ? ` <span class="solo">${esc(t("soloTag"))}</span>` : "")
					: o.kind === "sample"
						? `${esc(o.name)} ${smpMark()}`
						: `${esc(o.name)}（${esc(o.kind === "tab" ? t("member") : t("sample"))}）・${esc(o.task || "")}・${esc(o.phase === "focus" ? (o.since ? t("focusFor", {m: Math.max(1, Math.floor((now() - o.since) / 60e3))}) : t("phFocus")) : o.phase === "break" ? t("onBreak") : t(waits(o) ? "shTag" : "idle"))}${o.solo ? ` <span class="solo">${esc(t("soloTag"))}</span>` : ""}`;
	}
	$("b-sit").hidden = !!P.mine || myPhase() === "focus" || !(sel >= 0 && !o && !blocked.has(sel));
	$("b-auto").hidden = !!P.mine || P.seat >= 0;
	$("b-leave").hidden = P.mine ? !P.homeSit : P.seat < 0;
	$("b-solo").hidden = P.seat < 0 || !SEATS[P.seat].nb.length;
	$("b-solo").setAttribute("aria-pressed", String(!!P.solo));
	timerVis();
	renderProf();
}
function renderLists() {
	const used = occ.filter(p => p && p.kind !== "sample"),
		f = used.filter(p => p.phase === "focus").length,
		here = who(P.map),
		day = whoDay(here, true);
	if (P.mine) {
		$("occTitle").textContent = hereName();
		$("occsub").textContent = "";
		renderCountdown();
		return;
	}
	$("occsub").textContent = here.off
		? t("whoOffFull")
		: t("occNum", {n: used.length}) +
			(MAP.sub ? t(MAP.sub, {f}) : t("occSubN", {c: MAP.cap, f})) +
			(day ? "　" + day : "");
	$("occTitle").textContent = MAP.occ ? t(MAP.occ) : t("occNow", {m: t(MAP.name)});
	$("zones").innerHTML = MAP.zones
		.map(([z, k]) => {
			const all = SEATS.filter(s => s.zone === z).length,
				u = SEATS.reduce((a, s, i) => a + (s.zone === z && occ[i] && occ[i].kind !== "sample" ? 1 : 0), 0);
			return `<div class="zone"><span>${esc(t(k))}</span><span class="tr"><span class="fl" style="width:${((u / all) * 100).toFixed(0)}%"></span></span><span class="n">${u} / ${all}</span></div>`;
		})
		.join("");
	const grids = MAP.zones
		.map(
			([z, k]) =>
				`<p class="f">${esc(t(k))}</p><div class="grid">` +
				SEATS.map((s, i) =>
					s.zone !== z
						? ""
						: `<button type="button" data-s="${i}" class="${occ[i] ? (occ[i].kind === "me" ? "me" : "taken") : blocked.has(i) ? "blk" : ""}" aria-pressed="${sel === i}" aria-label="${esc(seatName(i))}">${s.zone === "hall" ? s.lbl.t + "-" + s.lbl.n : s.lbl.n}</button>`
				).join("") +
				`</div>`
		)
		.join("");
	keepFocus($("grids"), () => ($("grids").innerHTML = grids));
	renderCountdown();
	renderPeople();
}
