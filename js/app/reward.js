/* The card after a session. */
/* ---- links: written by tools/fmt.mjs ---- */
import {dayRing, dayTask} from "./today.js";
import {I18N} from "./words.js";
import {$, Float, dayKey, esc, ymd} from "./base.js";
import {P, now, setP, t, uid} from "./prefs.js";
import {Day, Rec, closetNew, setClosetNew, timed, track} from "./records.js";
import {S} from "./clock.js";
import {rewardActs, rewardWire} from "./timer.js";
import {tickTodo, todoList} from "./todo.js";
import {doneMin, hmFmt} from "./places.js";
import {lastBoost} from "./shop.js";
import {Circle} from "./circle.js";
import {goPlace} from "./go.js";
import {PlanSheet, ScoreSheet} from "./plans.js";
import {Install} from "./install.js";
import {Pic} from "./pictures.js";
import {Backup, giveFile, onIos} from "./backup.js";
import {Ch1, Road, mySpirit, nameSprite, openBook} from "./road.js";
import * as AVM from "../avatar.js";
import * as DAY from "../day.js";
import {icon as ic} from "../icons.js";
import * as WAY from "../journey.js";
import * as LOG from "../log.js";
import {hanamaru} from "../marks.js";
import * as UI from "../parts.js";
import {lightsOf, passingHTML} from "../windows.js";
export {spirit, showReward, feelChips, feelTap, sideSkin};
/* ---- end of links ---- */
/* a figure that counts up to n (by the style sheet); the true one stands there from the first moment for whoever listens */
const countUp = n =>
	`<span class="vh">${esc(n)}</span><i class="up" style="--to:${esc(n)}" aria-hidden="true"></i>`;
/* reward card after a focus session */
Object.assign(I18N.ja, {
	rwAkari: "あかりは、マイホームの家具や服と交換できます。",
	rwCloset: "クローゼットが開きました。服を着がえられます。",
	rwNext: "つぎへ",
	rwSkip: "とばす",
	rwStep: "{a}/{n}",
	rwEnd: "今日はここまで",
	rwPause: "すこし休む",
	rwNight: "おそい時間になりました。きりのいいところで休みましょう。",
	rwLongRow: "{n}続けて集中しました。すこし休みましょう。",
	rwLongDay: "今日は{n}集中しました。長めに休みましょう。",
	rwPaid: "できたこと {n}つ",
	rwFeel: "どうでしたか？",
	feel_good: "よくできた",
	feel_ok: "まあまあ",
	feel_hard: "難しかった",
	rwHard: "あした、10分だけおさらいしましょう。",
	rwTodo: "「{x}」が終わった",
	rwBorn: "あなたの灯り精が生まれました",
	rwBornP: "勉強した時間で、すこしずつ育ちます。「物語」でいつでも会えます。",
	rwName: "名前",
	rwNameOther: "ほかの名前にする",
	rwNameOk: "この名前にする",
	rwNames: "ぽか・ころん・まめ・ひより・こはる・ふわ・てん・もも",
	rwOpenT: "また来てくださいね",
	rwOpen: "クローゼット、ストア、クエストが開きました。下の「その他」にあります。",
	tmDay: "あした",
	tmDayN: "つぎの日",
	tmCount: "{d}も来ると、今週{n}日目です。",
	tmReach: "{d}も来ると、目安の{n}日に届きます。",
	tmFree: "今週の目安には、もう届いています。{d}はお休みでも大丈夫です。",
	tmWeek: "{d}から、新しい1週間です。",
	tmPlan: "あしたの同じ時間に予定を入れる",
	tmTitle: "Focusfamilyで勉強（{x}）",
	tmFile: "Focusfamily-{d}.ics",
	tmDone: "予定のファイルを保存しました。開くと、カレンダーに{h}の予定が入ります。",
	rwExam: "受験日と科目を入れる",
	clStart: "タイマーを開く",
	edName: "学校・試験の名前（なくても大丈夫）",
	edDate: "試験日（1日目）",
	edNeedDate: "試験の日を入れてください。決まっていなければ、だいたいの日で大丈夫です。",
	edPast: "その日はもう過ぎています。これからの日を入れてください。"
});
if (timed.length) {
	/* saved data from before: the closet and the explanation of あかり are not news any more */
	if (!P.closetOpen || !P.akTold) {
		setP({closetOpen: true, akTold: true});
	}
}
/* the character of the student, as a small round picture. Drawn in one place: the reward card, the welcome card */
const spirit = mood => `<div class="spirit" aria-hidden="true">${mySpirit({mood, near: true})}</div>`;
/* one line about the next day, and a plan for it in the student's own calendar */
const Tomorrow = {
	word: () => t(new Date(now()).getHours() < DAY.NIGHT[1] ? "tmDayN" : "tmDay"),
	/* told when the day has come to its end: the goal is reached, or it is evening */
	due(day) {
		const h = new Date(now()).getHours();
		return !!day?.v && (day.v.done || h >= 20 || h < DAY.NIGHT[1]);
	},
	say(day) {
		const r = Day.week(),
			k = dayKey(now()),
			next = DAY.shift(k, 1),
			d = this.word();
		/* a session over 04:00: the new day has begun, there is nothing to say about the one after it */
		if (day?.v && day.v.k !== k) return "";
		if (DAY.monday(next) !== DAY.monday(k)) return t("tmWeek", {d});
		return r.met ? t("tmFree", {d}) : t(r.n + 1 === r.need ? "tmReach" : "tmCount", {d, n: r.n + 1});
	},
	/* once a day, and not for a session that began late at night: nothing here invites to that hour again */
	can(o) {
		if (!o.at || P.planD === dayKey(now()) || !(o.first || this.due(o.day))) return false;
		const d = new Date(o.at),
			m = d.getHours() * 60 + d.getMinutes();
		return m >= 5 * 60 && m <= 22 * 60 + 30 && now() - o.at < 12 * 3600e3;
	},
	async plan(o) {
		const d = new Date(o.at);
		d.setDate(d.getDate() + 1);
		d.setSeconds(0, 0);
		const text = DAY.calFile({
				at: d.getTime(),
				min: Math.max(10, o.m),
				title: t("tmTitle", {x: [o.sn, t("min", {n: o.m})].filter(Boolean).join("・")}),
				url: location.origin + location.pathname,
				id: uid() + uid() + "@focusfamily",
				made: Date.now()
			}),
			f = new File([text], t("tmFile", {d: ymd(d)}), {type: "text/calendar"});
		/* the app on the home screen of an iPhone cannot download: there the share sheet takes the file */
		if (!(await giveFile(f, onIos() && Install.on))) return "";
		setP({planD: dayKey(now())});
		track("plan", {h: d.getHours()});
		return t("tmDone", {h: d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0")});
	}
};
/* the quiet link under the two answers; f gives back a sentence that takes its place, or nothing */
function rewardLink(el, id, label, f, x) {
	const b = document.createElement("button");
	b.type = "button";
	b.className = "btn quiet rlink";
	b.id = id;
	b.innerHTML =
		ic({rwScore: "pencil", rwRead: "book", rwExam: "exam", rwPlan: "calendar", rwGo: "home"}[id]) +
		esc(t(label, x));
	b.onclick = async () => {
		const say = await f();
		if (!say) return;
		const p = document.createElement("p");
		p.className = "rwhy";
		p.setAttribute("role", "status");
		p.textContent = say;
		b.replaceWith(p);
	};
	el.querySelector(".rfoot").append(b);
}
/* one offer on a card: the first of this list that is due. o: {first: it is the last of the three first cards, m, sn, at, day} */
const OFFERS = [
	{
		/* after a mock or a test: the scores, while the answers are on the table */
		due: o => !o.first && !!o.day?.exam,
		offer: (el, o) =>
			rewardLink(el, "rwScore", "rwScore", () => {
				el.hidden = true;
				ScoreSheet.open(null, o.day.exam);
			})
	},
	{
		/* a chapter or an episode opened with this session. At a time to rest it waits on the road, with a dot */
		due: o => !!o.read && !o.day?.care,
		offer: (el, o) => rewardLink(el, "rwRead", "rwRead", () => openBook(o.read), {c: WAY.TITLE[o.read]})
	},
	{due: o => !o.first && Backup.due(), offer: el => Backup.offer(el)},
	{due: () => Install.due(), offer: el => Install.offer(el)},
	{
		/* the exam date, for whoever chose 受験 and has none yet, on three cards at most */
		due: () => P.goal === "juken" && !P.exams.length && (P.examAsk || 0) < 3,
		offer(el) {
			setP({examAsk: (P.examAsk || 0) + 1});
			rewardLink(el, "rwExam", "rwExam", () => {
				el.hidden = true;
				PlanSheet.open();
			});
		}
	},
	{due: o => Tomorrow.can(o), offer: (el, o) => rewardLink(el, "rwPlan", "tmPlan", () => Tomorrow.plan(o))},
	{
		due: o => !o.first,
		offer: el =>
			rewardLink(el, "rwGo", "rwGo", () => {
				el.hidden = true;
				goPlace("my");
			})
	}
];
const offerOne = (el, o) => OFFERS.find(x => x.due(o))?.offer(el, o);
/* rest: one line, one reason. The line for the night comes once a night, the order of the buttons stays kind until the morning */
function careLine(day) {
	const k = day?.care;
	if (k === "night") {
		const d = dayKey(now());
		if (P.nightD === d) return "";
		setP({nightD: d});
		return t("rwNight");
	}
	return k === "row"
		? t("rwLongRow", {n: hmFmt(DAY.rowOf(timed))})
		: k === "day"
			? t("rwLongDay", {n: hmFmt(day.v.min)})
			: "";
}
/* the quiet answer is the main one: when it is time to rest, and from the session that reaches today's goal on (enough is enough) */
const restFirst = day => !!(day?.care || day?.v?.done);
const restLabel = day =>
	day?.care === "night"
		? "rwEnd"
		: S.phase === "break"
			? "rwRest"
			: day?.care
				? "rwPause"
				: day?.v?.done
					? "rwEnd"
					: "done";
function showReward(m, gain, sn, note, day) {
	const el = $("reward"),
		tot = doneMin(),
		was = tot - m,
		news = Road.news(was, tot),
		first = !P.akTold;
	const why = first
		? `<p class="rwhy">${esc(t("rwAkari"))}</p>`
		: closetNew
			? `<p class="rwhy">${esc(t("rwCloset"))}</p>`
			: "";
	setClosetNew(false);
	/* one goal: the next station on the road */
	const goal = Road.line(tot);
	/* what was finished with this session is paid here, tasks and quests together: one line; a tap shows them one by one */
	const got = [...(day?.quests || []), ...(day?.paid || []).map(x => ({text: dayTask(x), akari: x.pay}))],
		sum = a => a.reduce((n, x) => n + x.akari, 0),
		line = (text, a) =>
			`<i aria-hidden="true"></i><span>${esc(text)}</span><em>+${sum(a)}${ic("spark")}</em>`,
		all = `<ul>${got.map(x => `<li>${line(x.text, [x])}</li>`).join("")}</ul>`,
		paid = !got.length
			? ""
			: got.length < 2
				? `<div class="rtasks">${all}</div>`
				: `<details class="rtasks"><summary>${line(t("rwPaid", {n: got.length}), got)}</summary>${all}</details>`;
	/* today: the stamp when the goal was reached just now, otherwise how far it is. The first card has enough to say and only shows the stamp */
	const v = day?.v,
		rest = first ? "" : careLine(day),
		today = !v
			? ""
			: day.closed
				? `<p class="rday got">${esc(t("rwDay"))}</p>${first || rest ? "" : `<p class="rwhy">${esc(t("rwStop"))}</p>`}`
				: first || day.care
					? ""
					: `<div class="rday rn2">${dayRing(v)}<p>${esc(t("dyT"))} <span>${esc(v.done ? t("dyRowDone", {m: v.min}) : t("dyRow", {m: v.min, g: v.goal}))}</span></p></div>`,
		/* what opened is the best news of a card: it stands right under the sum, and the line about tomorrow makes room for it */
		opened = Road.told(news, first),
		tm = !first && !opened && Tomorrow.due(day) ? Tomorrow.say(day) : "";
	/* one tap on how it went, and the to-do it was spent on: both can be left alone */
	const it = !first && day?.rec?.todo && todoList().find(x => x.id === day.rec.todo && !x.done),
		ask =
			first || !day?.rec
				? ""
				: `<div class="rask">${it ? `<label class="rtodo"><input type="checkbox" id="rwTodo"><span>${esc(t("rwTodo", {x: it.t}))}</span></label>` : ""}<p id="rwFeelL">${esc(t("rwFeel"))}</p>${feelChips("", "rwFeelL")}<p class="rwhy" id="rwHard" role="status"></p></div>`;
	let lit = 0;
	const title = `<p class="rt">${esc(t("rwTitle"))}</p>`,
		/* the windows that were lit with this session, one after the other; the own character stands on the sill beside them */
		n = lightsOf(m, 1).n,
		pic = `<div class="rglow" aria-hidden="true">${passingHTML(n).replace(/<i>/g, () => `<i style="--i:${lit++}">`)}${spirit(day?.closed || v?.done ? "bright" : "awake")}</div>`,
		/* はなまる, large: with this session today's goal was reached */
		glow = `<div class="rhead${day?.closed ? " st" : ""}">${pic}<div class="rtop">${title}<p class="rm"><b class="num">${countUp(m)}</b> ${esc(t("rwMin")).replace(/ (.+)/, "<span> $1</span>")}</p><p class="rsum">${sn ? `<span class="rs">${esc(sn)}</span>` : ""}<span class="rg">${ic("spark")}<b>+${countUp(gain)}</b> <span>${esc(t("akari"))}</span></span></p>${day?.closed ? hanamaru() : ""}</div></div>`,
		body = `${note ? `<p class="rwhy">${esc(note)}</p>` : ""}${opened}${rest ? `<p class="rcare">${esc(rest)}</p>` : ""}${why}${first ? "" : Circle.slot()}${ask}${today}${tm ? `<p class="rtm">${esc(tm)}</p>` : ""}${paid}${lastBoost ? `<p class="ru rfr">${UI.tile("friends", "coral")}<b>${esc(t("frBoost", {n: lastBoost}))}</b></p>` : ""}`,
		o = {m, sn, at: day?.at, day, read: first ? 0 : news.find(x => x.k === "chap" || x.k === "ep")?.id};
	$("places").hidden = true;
	Ch1.yield();
	if (first) return First.open(el, glow, body, o);
	rewardCard(
		el,
		/* when it is time to rest, or the day has just been completed, nothing points to the next goal */
		glow + rewardBody(body + (day?.care || day?.closed ? "" : goal)),
		rewardActs(restFirst(day), restLabel(day))
	);
	/* the picture of today: a small button under ✕, so that nothing else has to move */
	el.querySelector("#rwX").insertAdjacentHTML(
		"afterend",
		`<button type="button" class="x rwpic" id="rwPic" aria-label="${esc(t("pcMake"))}" title="${esc(t("pcMake"))}">${ic("photo")}</button>`
	);
	$("rwPic").onclick = () => Pic.open("day", dayKey(day?.at ?? now()));
	offerOne(el, o);
	rewardWire(el, {end: day?.care === "night"});
	Circle.lines = [];
	Circle.card();
	if (!ask) return;
	el.querySelector(".feel").onclick = e => {
		const v = feelTap(e);
		if (v == null) return;
		Rec.edit(day.rec.id, {feel: v});
		$("rwHard").textContent = v === "hard" && day.rec.subjName ? t("rwHard") : "";
	};
	if (it) $("rwTodo").onchange = e => tickTodo(it, e.target.checked);
}
/* the three answers, on the reward card and in the sheet of a record; a second tap takes the answer back. feelTap gives the answer that holds now, or null */
const feelChips = (v, by) =>
	`<div class="chips feel" role="group" aria-labelledby="${by}">${LOG.FEEL.map(k => `<button type="button" data-feel="${k}" aria-pressed="${k === v}">${ic({good: "joy", ok: "soso", hard: "hard"}[k])}${esc(t("feel_" + k))}</button>`).join("")}</div>`;
function feelTap(e) {
	const b = e.target.closest("[data-feel]");
	if (!b) return null;
	const on = b.getAttribute("aria-pressed") !== "true";
	for (const x of b.parentElement.children) x.setAttribute("aria-pressed", String(on && x === b));
	return on ? b.dataset.feel : "";
}
const rewardBody = html => `<div class="rbody" tabindex="-1">${html}</div>`;
/* the card stays until the student closes it (✕, the second button, Esc) or starts the next session */
function rewardCard(el, html, foot) {
	el.innerHTML = `<button type="button" class="x" id="rwX" aria-label="${esc(t("done"))}">✕</button>${html}<div class="rfoot">${foot}</div>`;
	el.classList.remove("next");
	el.hidden = false;
	Float.later();
}
/* the very first reward: three short cards. What was earned and what あかり are for; the character is born and gets a name; tomorrow, and what is open now. とばす and ✕ end them at any point */
const First = {
	open(el, glow, body, o) {
		setP({akTold: true});
		if (!P.read?.[1]) setP({ch1: 1});
		this.card(el, 1, glow + rewardBody(body), "rwNext", () => this.born(el, o));
	},
	card(el, n, html, label, go) {
		rewardCard(
			el,
			html,
			`<p class="rsteps"><span class="vh">${esc(t("rwStep", {a: n, n: 3}))}</span>${[1, 2, 3].map(i => `<i${i === n ? ' class="on"' : ""}></i>`).join("")}</p><div class="racts"><button type="button" class="btn main" id="rwGoOn">${esc(t(label))}</button><button type="button" class="btn" id="rwRest">${esc(t("rwSkip"))}</button></div>`
		);
		rewardWire(el, {quiet: true});
		$("rwGoOn").onclick = go;
	},
	born(el, o) {
		const names = t("rwNames").split("・");
		let i = Math.floor(Math.random() * names.length);
		this.card(
			el,
			2,
			`<div class="rhead">${spirit("awake")}</div>` +
				rewardBody(
					`<p class="rq">${esc(t("rwBorn"))}</p><p class="rwhy">${esc(t("rwBornP"))}</p><form class="rname" id="rwNameF"><label for="rwNameIn">${esc(t("rwName"))}</label><input type="text" id="rwNameIn" maxlength="10" autocomplete="off" enterkeyhint="done"><button type="button" class="btn quiet rlink" id="rwOther">${esc(t("rwNameOther"))}</button></form>`
				),
			"rwNameOk",
			() => nameSprite($("rwNameIn")) && this.tomorrow(el, o)
		);
		$("rwNameIn").value = P.spName || names[i];
		$("rwOther").onclick = () => {
			i = (i + 1) % names.length;
			$("rwNameIn").value = names[i];
		};
		$("rwNameF").onsubmit = e => {
			e.preventDefault();
			$("rwGoOn").click();
		};
	},
	tomorrow(el, o) {
		const care = careLine(o.day),
			say = Tomorrow.say(o.day);
		rewardCard(
			el,
			`<div class="rhead">${spirit("awake")}</div>` +
				rewardBody(
					`<p class="rq">${esc(t("rwOpenT"))}</p>${care ? `<p class="rcare">${esc(care)}</p>` : ""}${say ? `<p class="rtm">${esc(say)}</p>` : ""}<p class="rwhy">${esc(t("rwOpen"))}</p>`
				),
			`<p class="rsteps"><span class="vh">${esc(t("rwStep", {a: 3, n: 3}))}</span><i></i><i></i><i class="on"></i></p>` +
				rewardActs(restFirst(o.day), restLabel(o.day))
		);
		offerOne(el, {...o, first: true});
		rewardWire(el, {quiet: true, end: o.day?.care === "night"});
	}
};
/* the clothes nearest to opening among those that count sessions or days, not minutes: they stand beside the road */
function sideSkin() {
	const stt = Day.looks();
	let best = null;
	for (const k of Object.keys(AVM.PRESETS)) {
		const x = AVM.skinStatus(k, stt);
		if (!x.open && x.kind !== "min" && x.kind !== "inv" && (!best || x.ratio > best.x.ratio)) best = {k, x};
	}
	return (
		best && {
			name: AVM.PRESETS[best.k].name,
			left: t(best.x.kind === "sess" ? "rwLeftSess" : "rwLeftDays", {
				n: Math.max(1, best.x.need - best.x.have)
			})
		}
	);
}
/* (a tap on the card's empty paper used to close it; now only ✕, the second button, Esc or Back do, so it cannot vanish by accident) */
