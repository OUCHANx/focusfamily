/* The card of a person, the people of the room, and changed(), which draws everything anew. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./reward.js";
import {$, asset, esc, keepFocus} from "./base.js";
import {P, indoors, now, placeId, subjOf, t, visiting} from "./prefs.js";
import {MAPS, ROOMS} from "./seats.js";
import {Day, timed} from "./records.js";
import {S} from "./clock.js";
import {renderTimer} from "./timerview.js";
import {Presence} from "./presence.js";
import {occ, seating} from "./seating.js";
import {sel, setSel, sit, whereTo} from "./room.js";
import {smpMark, whoTown} from "./places.js";
import {Music} from "./music.js";
import {profFor, renderPanel, select} from "./panel.js";
import {REDUCED, openInv, openShop} from "./shop.js";
import {Chat} from "./chat.js";
import {Friends, faceOf, myFace, myPortrait, portraitOf} from "./friends.js";
import {wayPic} from "./groups.js";
import {Circle} from "./circle.js";
import {Safe} from "./safe.js";
import {Lock} from "./lock.js";
import {People} from "./people.js";
import {No3D, goPlace, switchMap} from "./go.js";
import {Map3D} from "./map3d.js";
import {Ver} from "./install.js";
import {totalMin} from "./road.js";
import {openCC} from "./creator.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
export {myStats, tagTime, waits, renderProf, renderPeople, renderSubjSelect, changed, changedFar, renderMaps, Travel};
/* ---- end of links ---- */
/* ---------- profile card and the people in this room ---------- */
/* streak is the old name of the field; it holds the days of this week, for the own card only */
function myStats() {
	return {streak: Day.own().n, hours: Math.round(totalMin() / 6) / 10, sess: timed.length};
}
const tagTime = p =>
	p.phase === "focus" && p.since
		? (m =>
				m >= 60
					? Math.floor(m / 60) + t("unitHShort") + String(m % 60).padStart(2, "0") + t("unitMin")
					: m + t("unitMin"))(Math.max(1, Math.floor((now() - p.since) / 60e3)))
		: t("lbIdle");
/* waits for the shared start: others by their news, I by my own timer */
const waits = p => p.act === "wait" || (p.kind === "me" && !!S.due);
const statusOf = p =>
	p.phase === "focus"
		? p.since
			? t("lbFocus", {m: Math.max(1, Math.floor((now() - p.since) / 60e3))})
			: t("phFocus")
		: p.phase === "break"
			? t("lbBreak")
			: t(waits(p) ? "shTag" : "lbIdle");
const quote = x => (P.lang === "ja" ? "「" + x + "」" : "“" + x + "”");
/* the profile is asked for several times a minute: it is drawn again only when something in it changed, and stays where it was scrolled to */
let profHtml = "",
	profWho = -1;
function profDraw(html) {
	const el = $("prof"),
		y = !el.hidden && profWho === profFor ? el.scrollTop : 0;
	if (html !== profHtml || el.hidden) {
		el.innerHTML = profHtml = html;
		el.hidden = false;
		el.scrollTop = y;
	}
	if (profWho !== profFor) el.scrollTop = 0;
	profWho = profFor;
}
function renderProf() {
	const el = $("prof"),
		seen = sel >= 0 && sel === profFor && indoors() ? occ[sel] : null,
		card = seen?.kind === "tab" && Presence.online ? Presence.card(seen) : null,
		/* what the room says of a person is newer than the card */
		p = card
			? {
					...card,
					...Object.fromEntries(Object.entries(seen).filter(([, v]) => v != null)),
					friend: seen.friend || card.friend
				}
			: seen;
	if (!p || p.hidden) {
		el.hidden = true;
		return;
	}
	/* a sample person: who it is not, and why it is here. No numbers, no buttons that cannot work */
	if (p.kind === "sample") {
		profDraw(
			`<button class="x" type="button" aria-label="${esc(t("bookEnd"))}">✕</button><div class="who"><span class="u-face">${portraitOf(p.id, p.color, true)}</span><div><b>${esc(p.name)}</b>${smpMark()}</div></div><p class="pnote">${esc(t("pfSampleWhy"))}</p>`
		);
		return;
	}
	const me = p.kind === "me",
		st = me ? myStats() : {hours: p.hours, sess: p.nsess};
	/* the totals: my own, or those of a friend who shows them. Whoever is not a friend sees the name, the look and what somebody is doing now */
	const sum = me || (p.friend && st.hours > 0);
	/* the own sentence of somebody is for friends and members of the same invitation-code group: schema13.sql sends it to nobody else, an older database sends it to all */
	const dream = (me ? P.dream : Safe.on || p.friend ? p.dream : "") || "";
	const v = x => esc(String(x)),
		unit = k => `<small>${esc(t(k))}</small>`;
	const real = p.kind === "tab" && Presence.online,
		h = me ? Friends.handle : real ? p.handle || "" : "";
	const mu = me ? Music.station(Music.here()) : p.music || "";
	const fst =
		real && Friends.ready
			? p.friend
				? "friend"
				: p.asked || (h && Friends.list.some(f => f.handle === h))
					? "pending"
					: "none"
			: "";
	const stop = real ? Safe.stop() : "",
		safe = real ? `<button type="button" class="safe" data-pa="safe">${esc(t("frBlock"))}</button>` : "";
	/* 応援 is free and has no words; a database without it still sends あかり */
	const sent = Circle.on && (Circle.cheered(p.id) || (h && Circle.cheered(h))),
		main = fst === "none" && Safe.on && p.ask ? "" : " main",
		gift = Circle.on
			? /* under 13 only friends are cheered */
				fst !== "friend" && Chat.grown() === false
				? ""
				: `<button type="button" class="btn${sent ? "" : main}" data-pa="cheer" data-u="${esc(p.id)}" data-h="${esc(h)}"${sent ? " disabled" : ""}>${ic(sent ? "check" : "heart")}${esc(t(sent ? "crCheerOn" : "crCheer"))}</button>`
			: `<button type="button" class="btn${main}" data-pa="gift" data-u="${esc(p.id)}">${ic("gift")}${esc(t("pfGift"))}</button>`,
		acts = stop
			? stop + safe
			: real && Friends.ready && !Lock.on
				? `<div class="pacts">${fst === "none" && Safe.on && p.ask ? `<button type="button" class="btn main" data-pa="add" data-u="${esc(p.id)}" data-n="${esc(p.name)}">${ic("friends")}${esc(t("pfAdd"))}</button>` : ""}${gift}</div>${safe}`
				: safe,
		/* one line of the card: a picture and the words; the name of the line is for people who do not see the picture */
		row = (i, k, x, cls = "") =>
			`<p class="box${cls}">${ic(i)}<span><span class="vh">${esc(t(k))}：</span>${x}</span></p>`,
		num = [
			me && [v(st.streak) + unit("unitDay"), "pfStreak"],
			sum && [v(st.hours) + unit("unitH"), "pfHours"],
			sum && st.sess != null && [v(st.sess) + unit("unitN"), "pfSess"]
		].filter(Boolean);
	profDraw(
		`<button class="x" type="button" aria-label="${esc(t("bookEnd"))}">✕</button><div class="who"><span class="u-face" data-state="${{focus: "focus", break: "break"}[p.phase] || "on"}">${me ? myPortrait() : portraitOf(p.id, p.color)}</span><div><b>${esc(p.name)}</b><small>${[me ? t("you") : fst === "friend" ? t("pfIsFriend") : fst === "pending" ? t("frSent") : "", statusOf(p), p.solo ? t("lbSolo") : ""].filter(Boolean).map(esc).join("・")}</small>${h ? `<small>@${esc(h)}</small>` : ""}</div></div>${me && P.nickAuto ? `<p class="pnote">${esc(t("pfAuto"))}</p><div class="pacts"><button type="button" class="btn" data-pa="name">${ic("pencil")}${esc(t("pfName"))}</button></div>` : ""}<div class="boxes">${
			p.task ? row("book", "pfTask", v(p.task)) : ""
		}${mu && mu !== "off" ? row("music", "pfMusic", esc(t("st_" + mu))) : ""}${me && P.goal ? row("exam", "ccGoal", esc(t("goal_" + P.goal))) : ""}${me || dream ? row("flag", "pfDream", dream ? esc(quote(dream)) : esc(t("pfMyDream")), " dream") : ""}</div>${
			num.length
				? `<div class="stats">${num.map(([x, k]) => `<div><b class="num">${x}</b><span>${esc(t(k))}</span></div>`).join("")}</div>`
				: ""
		}${acts}${me ? `<div class="pacts"><button type="button" class="btn" data-pa="stand">${ic("stand")}${esc(t("leave"))}</button></div>` : ""}`
	);
}
$("prof").addEventListener("click", async e => {
	if (e.target.closest(".x")) {
		setSel(-1);
		renderPanel();
		Map3D.update?.();
		return;
	}
	const b = e.target.closest("[data-pa]");
	if (!b) return;
	if (b.dataset.pa === "stand") return whereTo();
	if (b.dataset.pa === "safe") {
		const p = occ[profFor];
		if (p)
			People.open({
				name: p.name,
				tok: p.id,
				handle: Presence.cards.get(p.id)?.d.handle || "",
				friend: p.friend,
				place: "card"
			});
		return;
	}
	b.disabled = true;
	if (b.dataset.pa === "add") await Friends.ask(b.dataset.u, b.dataset.n);
	else if (b.dataset.pa === "name") {
		b.disabled = false;
		openCC();
		return;
	} else if (b.dataset.pa === "cheer") {
		if (occ[profFor]?.friend || (await Circle.may())) await Circle.cheer(b.dataset.u, b.dataset.h);
	} else await Friends.gift(b.dataset.u);
	profHtml = "";
	renderProf();
});
function renderPeople() {
	const list = occ
		.map((p, i) => p && !p.hidden && {p, i})
		.filter(Boolean)
		.sort((a, b) => ({me: 0, tab: 1, sample: 2})[a.p.kind] - {me: 0, tab: 1, sample: 2}[b.p.kind]);
	$("peopleT").textContent = t("inRoom");
	const rows = list
		.map(({p, i}) => {
			const smp = p.kind === "sample";
			return UI.person({
				name: p.kind === "me" ? p.name + "（" + t("you") + "）" : p.name,
				state: ["focus", "break"].includes(p.phase) ? p.phase : "on",
				say: smp ? "" : p.task || "",
				pic: p.kind === "me" ? myFace() : faceOf(p.id, p.color, smp),
				right: `<em>${smp ? smpMark() : esc(p.solo ? t("lbSolo") : statusOf(p))}</em>`,
				at: `data-s="${i}" aria-pressed="${sel === i}"`
			});
		})
		.join("");
	keepFocus($("people"), () => ($("people").innerHTML = rows));
}
$("people").addEventListener("click", e => {
	const b = e.target.closest("button[data-s]");
	if (b) {
		const i = +b.dataset.s;
		select(i);
		if (!Map3D.eyeOn) Map3D.focus?.(i);
	}
});
$("b-shop").onclick = openShop;
$("b-inv").onclick = openInv;
$("grids").addEventListener("click", e => {
	const b = e.target.closest("button[data-s]"),
		i = b && +b.dataset.s;
	if (!b) return;
	select(i);
	/* without the 3D picture there is no "sit here" sign over the seat: a tap on a free one is enough */
	if (No3D.why && !occ[i] && (S.phase === "idle" || (S.phase === "break" && P.seat < 0))) sit(i);
});
function renderSubjSelect() {
	$("subj").innerHTML = P.subjects.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
	if (subjOf(P.curSubj)) $("subj").value = P.curSubj;
}
/* something the student did: shown at once */
function changed() {
	seating();
	renderPanel();
	renderTimer();
	Ver.draw();
	Map3D.update?.();
	farSeen = farLook();
	farAt = performance.now();
}
/* something other people did (every answer of the server included): drawn at most once a second, and not at all when nothing on the screen would be different */
let farSeen = "",
	farAt = 0,
	farT = 0;
const farLook = () =>
	JSON.stringify([
		P.city,
		placeId(),
		P.map,
		P.seat,
		sel,
		Math.floor(now() / 60e3) /* "for 12 minutes" */,
		occ.map(
			p =>
				p && [
					p.id,
					p.kind,
					p.name,
					p.color,
					p.solo,
					p.phase,
					p.act,
					p.since,
					p.task,
					p.cc,
					p.music,
					p.friend,
					p.hidden
				]
		),
		P.city
			? [Presence.waits, ROOMS.map(id => [Presence.cnt?.[id], Presence.today?.[id]])]
			: Presence.today?.[P.map],
		Friends.ids?.size,
		Presence.blind(true)
	]);
function changedFar() {
	seating();
	if (farT || farLook() === farSeen) return;
	farT = setTimeout(
		() => {
			farT = 0;
			seating();
			if (farLook() !== farSeen) changed();
		},
		Math.max(0, farAt + 1000 - performance.now())
	);
}
const renderMaps = () => {
	$("maps").innerHTML = [
		["city", "mapCity", "mapCitySub"],
		["my", "mapMy", "mapMySub"],
		...ROOMS.map(id => [id, MAPS[id].name, MAPS[id].name + "Sub"])
	]
		.map(
			([id, a, b]) =>
				`<button type="button" data-map="${id}" aria-pressed="${id === "city" ? !!P.city : id === "my" ? P.mine && !visiting() : indoors() && P.map === id}"><b>${esc(t(a))}</b><span>${esc(t(b))}</span></button>`
		)
		.join("");
};
$("maps").addEventListener("click", e => {
	const b = e.target.closest("button[data-map]");
	if (b)
		b.dataset.map === "city" || b.dataset.map === "my" ? goPlace(b.dataset.map) : switchMap(b.dataset.map);
});
/* on the way to another place: its house in the drawn world, and how many people are really there today */
const Travel = {
	n: 0,
	at: 0,
	/* say: other words than the name of the place */
	start(id, say = t("travelT", {name: t(MAPS[id]?.name)})) {
		const n = whoTown().r;
		const me = ++this.n;
		this.at = now();
		wayPic($("travel"), id);
		/* the photograph of the place, through a window. While it is on its way, and where there is none, the drawn way stands there */
		const el = $("travel"),
			im = new Image();
		el.querySelector(".tv-p")?.remove();
		if (MAPS[id]) {
			im.className = "tv-p";
			im.alt = "";
			im.onload = () => this.n === me && el.prepend(im);
			im.src = asset(`places/s/${id}.webp`);
		}
		$("travelT").textContent = say;
		$("travelN").textContent = n > 1 ? t("whoReal", {r: n}) : "";
		$("travel").classList.remove("out");
		$("travel").hidden = false;
	},
	async end() {
		const n = this.n,
			el = $("travel"),
			rest = 900 - (now() - this.at);
		if (el.hidden) return;
		/* long enough to see where one goes */
		if (rest > 0) await new Promise(r => setTimeout(r, rest));
		if (n !== this.n) return;
		el.classList.add("out");
		setTimeout(() => n === this.n && (el.hidden = true), REDUCED ? 0 : 400);
	}
};
