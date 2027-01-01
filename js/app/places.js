/* The places: when they open, how many people are there, the card at the door and the sheet with all of them. */
/* ---- links: written by tools/fmt.mjs ---- */
import {closeCard, noteTick, stopNote} from "./room.js";
import {I18N} from "./words.js";
import {$, Float, PHONE, TIGHT, asset, esc, keepFocus} from "./base.js";
import {store} from "./store.js";
import {P, indoors, setP, t} from "./prefs.js";
import {MAPS, ROOMS} from "./seats.js";
import {timed} from "./records.js";
import {RUN, S, setSetupOpen} from "./clock.js";
import {msg} from "./toast.js";
import {renderTimer} from "./timerview.js";
import {Calm} from "./calm.js";
import {Net, Presence} from "./presence.js";
import {occ} from "./seating.js";
import {Music} from "./music.js";
import {profFor, setProfFor, timerVis} from "./panel.js";
import {Chat} from "./chat.js";
import {Speaker} from "./speaker.js";
import {Friends} from "./friends.js";
import {Bar, roomPicker} from "./bar.js";
import {renderProf} from "./profile.js";
import {goPlace, switchMap} from "./go.js";
import {Map3D} from "./map3d.js";
import {icon as ic} from "../icons.js";
import {WIN} from "../windows.js";
export {UNLOCK, doneMin, INVITE_OPEN, invitedN, isOpen, keepOpen, hmFmt, leftFor, nextUnlock, photo, quickAfter,
	setQuickAfter, who, whoTown, phrases, smpMark, whoDay, whoShort, openCard, placeCards, openPlaces, sheetSolo,
	sheetYield};
/* ---- end of links ---- */
/* buildings open with total focus minutes: three to start, then one at a time (minutes, cumulative) */
const UNLOCK = {
	grand: 0,
	class: 0,
	bloom: 0,
	cafe: 30,
	train: 60,
	light: 120,
	obs: 180,
	green: 300,
	wa: 420,
	roof: 600,
	night: 900
};
/* what opens places, chapters and the character's steps: the minutes the timer measured */
const doneMin = () => timed.reduce((a, s) => a + s.min, 0);
/* a place opens with study time, or for everyone once you have invited 5 friends (INVITE_OPEN). What study opened is written down (P.placeOn) and never closes again, whatever happens to a record or to the hours above; places are never for sale */
const INVITE_OPEN = 5,
	invitedN = () => Math.max(Friends?.invited || 0, P.invitedSeen || 0);
const isOpen = id =>
	id === "my" ||
	!(UNLOCK[id] > 0) ||
	doneMin() >= UNLOCK[id] ||
	!!P.placeOn?.includes(id) ||
	invitedN() >= INVITE_OPEN ||
	(id === P.map && indoors());
const keepOpen = () => {
	const had = P.placeOn || [],
		more = ROOMS.filter(id => UNLOCK[id] > 0 && doneMin() >= UNLOCK[id] && !had.includes(id));
	if (!more.length) return;
	setP({placeOn: [...had, ...more]});
};
keepOpen();
/* 1時間, not 1時間0分 */
const hmFmt = m => (m < 60 ? t("hmM", {m}) : t(m % 60 ? "hmH" : "hmH0", {h: Math.floor(m / 60), m: m % 60}));
const leftFor = id => hmFmt(Math.max(1, UNLOCK[id] - doneMin()));
/* the next building to open, with progress from the previous threshold: {id,left,pct} or null when all are open */
function nextUnlock(tot = doneMin()) {
	const order = ROOMS.filter(id => UNLOCK[id] > 0).sort((a, b) => UNLOCK[a] - UNLOCK[b]),
		id = order.find(id => tot < UNLOCK[id] && !P.placeOn?.includes(id));
	if (!id) return null;
	const prev = Math.max(0, ...order.filter(x => UNLOCK[x] < UNLOCK[id]).map(x => UNLOCK[x]));
	return {
		id,
		left: UNLOCK[id] - tot,
		pct: Math.max(0, Math.min(100, ((tot - prev) / (UNLOCK[id] - prev)) * 100)),
		/* the way from the place before it as windows of five minutes: how many, and how many are lit */
		all: Math.round((UNLOCK[id] - prev) / WIN),
		lit: Math.floor(Math.max(0, tot - prev) / WIN)
	};
}
/* the wall of the next house: its windows light up with every five minutes of study; the last one opens the door */
const nextWall = nu =>
	`<span class="nx-w" aria-hidden="true">${Array.from({length: nu.all}, (_, i) => `<i${i < nu.lit ? ' class="on"' : ""}></i>`).join("")}</span>`;
/* room card picture: lists and tags take the small one (places/s, about 14 kB); the big card lets the browser choose */
/* the student's own house, by day and in the evening: the same photographs as in その他 */
const homePic = () =>
	["day", "eve"]
		.map(
			x =>
				`<img class="hm-${x}" src="${esc(asset(`assets/ui/home-${x}.webp`))}" width="480" height="380" alt="" loading="lazy" decoding="async">`
		)
		.join("");
const photo = (id, big = false) =>
	`<span class="ph"${id === "my" ? " data-my" : ""}>${id === "my" ? homePic() : `<img src="${esc(asset(`places/s/${id}.webp`))}"${big ? ` srcset="${esc(asset(`places/s/${id}.webp`))} 480w, ${esc(asset(`places/${id}.webp`))} 960w" sizes="(max-width:640px) 88vw, 320px"` : ""} width="480" height="300" alt="" loading="lazy" decoding="async" data-gone>`}${id === "my" ? "" : `<span class="em">${ic("places")}</span>`}${isOpen(id) ? "" : `<span class="lk">${ic("lock")}</span>`}</span>`;
let quickAfter = false;
const setQuickAfter = v => (quickAfter = v);
/* the real people in a place: r now, d today (for five minutes or more, since four in the morning), me: I am the only one here. Sample people are in no number.
   off: nobody can know how many there are without the connection */
const who = id => {
	const d = Presence.today?.[id] || 0;
	if (id === P.map && indoors()) {
		if (Presence.blind(true)) return {r: 0, d: 0, off: true};
		const r = occ.filter(p => p && p.kind !== "sample").length;
		return {r, d, me: r === 1 && P.seat >= 0};
	}
	const off = Presence.blind();
	return {r: off ? 0 : Presence.cnt?.[id] || 0, d: off ? 0 : d, off};
};
/* who studied in two places today would count twice in a sum: the fullest place is the number that is surely true */
const whoTown = () =>
	ROOMS.map(who).reduce((a, x) => ({r: a.r + x.r, d: Math.max(a.d, x.d), off: a.off || x.off, town: true}), {
		r: 0,
		d: 0,
		off: false,
		town: true
	});
Object.assign(I18N.ja, {
	whoReal: "いま{r}人",
	whoNone: "いまはだれもいません",
	whoDay: "今日{d}人が勉強",
	whoDayTown: "今日は{d}人以上",
	whoDayFull: "今日ここで{d}人が勉強しました",
	whoDayTownFull: "今日は、町で{d}人以上が勉強しました",
	whoOff: "人数は不明",
	whoOffFull: "人数は、つながると出ます"
});
/* Japanese has no spaces to break at: each part stays whole and the line breaks between the parts, behind one of these signs */
const phrases = (s, ends = "、") =>
	(s.match(new RegExp(`[^${ends}]*[${ends}]|[^${ends}]+`, "g")) || [""])
		.map(x => `<span>${esc(x)}</span>`)
		.join("");
/* the mark every sample person carries, wherever a name is shown */
const smpMark = () => `<span class="smp">${esc(t("sample"))}</span>`;
/* 「今日ここで◯人が勉強しました」 is said from three people on, everywhere in the same words */
const WHO_FROM = 3,
	whoDay = (x, full) =>
		x.d >= WHO_FROM ? t("whoDay" + (x.town ? "Town" : "") + (full ? "Full" : ""), {d: x.d}) : "";
/* one short line. Where nobody else is, what is true of today says more than 「いま1人」 */
const whoText = x =>
	x.r && !x.me ? t("whoReal", x) : x.off ? t("whoOff") : whoDay(x) || t(x.r ? "whoReal" : "whoNone", x);
/* the same for the name of a building: nothing where there is nothing to tell */
const whoShort = x => (x.r || whoDay(x) ? whoText(x) : "");
/* あと1時間10分 / 集中すると開きます: a line breaks only between the two */
const left = id =>
	t("unlockLeft", {left: leftFor(id) + "\n"})
		.split("\n")
		.map(x => `<span class="nb">${esc(x)}</span>`)
		.join("");
/* tapping a building (or walking into it) asks first, and plays that building's music */
function openCard(k) {
	if (!k) return;
	if (k.startsWith("lock:")) {
		msg("m_cityLocked", {c: k.slice(5)});
		return;
	}
	const id = k === "my" ? "my" : k.startsWith("m:") ? k.slice(2) : null;
	if (!id || (id !== "my" && !MAPS[id])) return;
	Friends.answered();
	$("places").hidden = true;
	const c = $("bcard");
	c.className = "bcard";
	c.hidden = false;
	c.dataset.k = k;
	const name = t(id === "my" ? "mapMy" : MAPS[id].name),
		x = id === "my" ? null : who(id),
		/* picture with the people on it, name, one line of why */
		top = `<button type="button" class="x" aria-label="閉じる">✕</button><div class="bcp">${photo(id, true)}${x ? whoPill(x) : ""}</div><div class="bcb"><h3 id="bcT">${esc(name)}</h3><p>${esc(why(id))}</p>`;
	if (!isOpen(id)) {
		const nu = nextUnlock();
		c.classList.add("shut");
		c.innerHTML = `${top}<div class="bcl"><b>${ic("lock")}<span>${left(id)}</span></b>${nu?.id === id ? nextWall(nu) : ""}<small>${esc(t("unlockInvite", {n: INVITE_OPEN, h: invitedN()}))}</small></div><button type="button" class="btn" data-inv>${ic("friends")}${esc(t("frCopy"))}</button></div>`;
		c.querySelector(".x").onclick = closeCard;
		c.querySelector("[data-inv]").onclick = () => {
			closeCard();
			Friends.tab = "fr";
			if ($("friends").hidden) return $("b-friends").click();
			/* the column of a PC stands open already: the invitation is shown in it */
			Friends.render();
			$("friends").scrollTop = 0;
			$("friends").querySelector("[data-a=copy]")?.focus();
		};
		return;
	}
	const paint = () => {
		const st = Music.station(id),
			full = x && !x.off && x.r && !x.me ? whoDay(x, true) : "",
			at = c.querySelector(".u-chips")?.scrollLeft;
		c.innerHTML = `${top}${full ? `<p class="bcd">${esc(full)}</p>` : ""}<div class="bcm"><button type="button" class="mu" aria-label="${esc(t("musicHere") + "：" + (st === "off" ? t("musicOff") : t("st_" + st)))}">${ic("music")}${esc(st === "off" ? t("musicOff") : t("st_" + st))}<i class="u-go"></i></button></div>${id !== "my" && Presence.online ? roomPicker(id) : ""}${P.homeSit && id !== "my" && stopNote() ? `<p class="stopnote">${esc(stopNote())}</p>` : ""}<div class="gobar"><button type="button" class="btn main go">${esc(t("enterBtn"))}</button></div></div>`;
		if (at) c.querySelector(".u-chips").scrollLeft = at;
		const go = q => {
			c.hidden = true;
			quickAfter = !!q;
			if (Map3D.enter) Map3D.enter(k);
			else if (id === "my") goPlace("my");
			else switchMap(id);
		};
		c.querySelectorAll("[data-rn]").forEach(
			b =>
				(b.onclick = () => {
					setP({roomPick: {...(P.roomPick || {}), [id]: +b.dataset.rn}});
					draw();
				})
		);
		c.querySelector(".x").onclick = closeCard;
		c.querySelector(".mu").onclick = () => {
			Music.next(id);
			draw();
		};
		c.querySelector(".go").onclick = () => go(false);
	};
	const draw = () => keepFocus(c, paint);
	draw();
	noteTick(c);
	Music.play(Music.station(id));
}
/* one line of why a student would choose this place */
Object.assign(I18N.ja, {
	why_grand: "静か・長い机",
	why_class: "夕焼けの教室",
	why_bloom: "花でいっぱい",
	why_cafe: "コーヒーの香り",
	why_train: "窓の外は星空",
	why_light: "海と町が見える",
	why_obs: "星空のドーム",
	why_green: "緑のガラスの家",
	why_wa: "畳と障子・静か",
	why_roof: "夜景が見える",
	why_night: "ひとりで集中",
	why_my: "自分だけの机と庭",
	plOpen: "入れる場所",
	plNext: "次に開く場所",
	plLater: "これから開く場所"
});
const why = id => t("why_" + id);
/* the people on the picture of a place; nothing where there is nothing to tell */
const whoPill = x =>
	x.off
		? ""
		: x.r && !x.me
			? `<span class="ppl"><i></i>${esc(t("whoReal", x))}</span>`
			: whoDay(x)
				? `<span class="ppl day">${esc(whoDay(x))}</span>`
				: "";
/* every place as a card: the open ones with large pictures, then the one that opens next, then the others */
const placeCards = () => {
	const nu = nextUnlock(),
		name = id => esc(t(id === "my" ? "mapMy" : MAPS[id].name)).replace("列車", "列車<wbr>"),
		k = id => (id === "my" ? "my" : "m:" + id),
		open = [...ROOMS.filter(isOpen), "my"],
		rest = ROOMS.filter(id => !isOpen(id) && id !== nu?.id),
		head = (x, n) => `<h3>${esc(t(x))}${n ? `<small>${n}</small>` : ""}</h3>`;
	return (
		head("plOpen", "") +
		`<div class="pg">${open.map(id => `<button type="button" data-k="${k(id)}"><span class="pp">${photo(id)}${id === "my" ? "" : whoPill(who(id))}</span><b>${name(id)}</b><small>${esc(why(id))}</small></button>`).join("")}</div>` +
		(nu
			? head("plNext", "") +
				`<div class="pg next"><button type="button" class="lock" data-k="${k(nu.id)}"><span class="pp">${photo(nu.id)}</span><span class="pt"><b>${name(nu.id)}</b><small>${left(nu.id)}</small></span>${nextWall(nu)}</button></div>`
			: "") +
		(rest.length
			? head("plLater", "") +
				`<div class="pg small">${rest.map(id => `<button type="button" class="lock" data-k="${k(id)}"><span class="pp">${photo(id)}</span><b>${name(id)}</b><small>${esc(t("leftShort", {left: leftFor(id)}))}</small></button>`).join("")}</div>`
			: "")
	);
};
function renderPlaces() {
	const el = $("plList");
	Net.note();
	el.innerHTML = placeCards();
	el.querySelectorAll("button").forEach(b => (b.onclick = () => openCard(b.dataset.k)));
}
/* the sheet of places: where I am and who is here on top, every place below. The chip at the top left opens it, and 町 when the town is already on screen */
function openPlaces(v = $("places").hidden) {
	const el = $("places");
	if (v) {
		renderPlaces();
		closeCard();
		Bar.shut();
	}
	el.hidden = !v;
	if (v) el.scrollTop = 0;
}
$("placeChip").onclick = () => openPlaces();
$("b-town").onclick = () => {
	$("places").hidden = true;
	Bar.town();
};
/* the 3D view fills the screen: the seat card and timer float over it, the lists of people and seats stand in the sheet of places */
{
	const hl = $("hudL");
	hl.append($("seatCard"), document.querySelector(".card.tm"), $("timer"), $("todoHud"));
	$("plHere").append(document.querySelector(".legend"), $("list"));
	/* the head of the sheet: before a session 「集中する」, while one runs what is going on; the same ✕ closes both */
	const top = document.createElement("div");
	top.className = "sh";
	top.innerHTML = `<h3 id="hudT">${esc(t("hudT"))}</h3><p class="phase" id="phase"></p><button type="button" class="close" id="b-setBack" aria-label="閉じる">✕</button><button type="button" class="close" id="b-fold">✕</button>`;
	hl.prepend(top);
	$("b-setBack").onclick = () => {
		setSetupOpen(false);
		timerVis();
	};
	const fb = $("b-fold");
	/* phones start folded once a session is running; the choice is remembered */
	const setFold = v => {
		if (!v) sheetSolo();
		hl.classList.toggle("min", v);
		/* it opens at its head, not where the sheet before the session was scrolled to */
		if (!v) hl.scrollTop = 0;
		fb.setAttribute("aria-label", t(v ? "unfold" : "fold"));
		store.set("hudMin", v);
		if (S.phase !== "idle") renderTimer();
	};
	window.setFold = setFold;
	/* a session that is still running opens in the calm view */
	const min0 = RUN(S.phase) || store.get("hudMin", false);
	hl.classList.toggle("min", min0);
	fb.setAttribute("aria-label", t(min0 ? "unfold" : "fold"));
	fb.onclick = () => {
		if (S.phase === "idle") {
			setSetupOpen(false);
			timerVis();
		} else setFold(!hl.classList.contains("min"));
	};
	/* the timer first, then the list of today, then the seat; on phones the action row is the sheet's own last child so it can stay pinned. #timer and the to-do card never move (they hold text fields). */
	{
		const sc = $("seatCard"),
			tmc = hl.querySelector(".card.tm"),
			tm = $("timer"),
			acts = $("b-start").parentElement;
		const gr = document.createElement("div");
		gr.className = "grab";
		gr.setAttribute("aria-hidden", "true");
		hl.prepend(gr);
		/* 一時停止 / 終わる stand in the panel; in the calm view above the bottom bar */
		const lay = (window.layActs = () => {
			$("todoHud").after(sc);
			if (Calm.on) $("sessBar").append(acts);
			if (PHONE.matches) hl.append(tmc);
			else tm.before(tmc);
			if (Calm.on) return Float.later();
			hl.append(acts);
			Float.later();
		});
		PHONE.addEventListener("change", lay);
		lay();
	}
	$("timer").addEventListener("click", e => {
		if (hl.classList.contains("min") && !e.target.closest("button,input,select")) {
			e.stopPropagation();
			setFold(false);
		}
	});
}
/* the timer panel and the small panels never share a place: opening one puts the other away. On phones that is the whole screen (also the
   profile card), on a PC the right column (chat and speaker) */
function sheetSolo() {
	if (!TIGHT.matches) return;
	try {
		Chat.close();
		Speaker.close();
		if (PHONE.matches && profFor >= 0) {
			setProfFor(-1);
			renderProf();
		}
	} catch (e) {}
}
function sheetYield(phoneOnly) {
	const h = $("hudL");
	if (!(phoneOnly ? PHONE : TIGHT).matches || h.hidden || h.classList.contains("min")) return;
	try {
		if (S.phase === "idle") {
			setSetupOpen(false);
			timerVis();
		} else window.setFold?.(true);
	} catch (e) {}
}
