/* The quest book. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./buy.js";
import {I18N} from "./words.js";
import {$, dayKey, esc, keepFocus} from "./base.js";
import {P, now, saveP, t} from "./prefs.js";
import {MAPS} from "./seats.js";
import {Day, timed} from "./records.js";
import {msg} from "./toast.js";
import {doneMin, hmFmt} from "./places.js";
import {MC, REDUCED_UI, renderAkari, saveMC} from "./shop.js";
import {Friends} from "./friends.js";
import {updateMenu} from "./bar.js";
import * as DAY from "../day.js";
import {burst} from "../fx.js";
import {icon as ic} from "../icons.js";
import * as WAY from "../journey.js";
import * as UI from "../parts.js";
import * as QUEST from "../quests.js";
export {Quests, openQuests};
/* ---- end of links ---- */
/* ---------- Tomoru's quest book: ten chapters of five tasks, any four finish a chapter. The tasks and what counts stand in js/quests.js; here they meet what is saved.
   Quests.did(kind, n) counts what leaves no record; Quests.settle() pays with the reward card; Quests.now() is the open chapter ---------- */
Object.assign(I18N.ja, {
	qk_first: "はじめて15分以上集中する",
	qk_home: "マイホームの机に座る",
	qk_aim: "いちばんの目標か受験日を決める",
	qk_min: "合計{x}集中する",
	qk_place: "{p}で合計{x}集中する",
	qk_long: "{m}分以上の集中を{n}回する",
	qk_days: "{n}日、勉強する",
	qk_week: "1週間に{n}日、勉強する",
	qk_rooms: "{n}つの部屋で勉強する",
	qk_subj: "{n}つの科目を勉強する",
	qk_goal: "今日の目標を{n}日達成する",
	qk_side: "だれかのとなりで合計{x}集中する",
	qk_friend: "だれかのとなりで合計{x}集中する",
	qk_put: "マイホームにものを{n}つ置く",
	qk_wear: "クローゼットで着がえる",
	qk_todo: "今日やることを{n}こ終わらせる",
	qk_read: "物語の「{c}」を読む",
	qn_side: "見本の人のとなりでも大丈夫です",
	qn_friend: "見本の人のとなりでも、友だちを1人作っても大丈夫です",
	qDone: "できた",
	qCount: "はんこ {n} / {a}",
	qClaimA: "「{x}」のごほうび {n}あかりを受け取る",
	qPrev: "前の章へ",
	qNext: "次の章へ",
	qHow: "{a}つのうち{n}つできたら、章のごほうび。この章が開いたあとに、したことを数えます。",
	qHow1: "{a}つのうち{n}つできたら、章のごほうび。",
	qLockPrev: "第{n}章は、第{p}章のごほうびを受け取ると開きます。",
	qLockHour: "第{n}章は、あと{x}勉強すると、物語の第{n}章といっしょに開きます。"
});
/* the picture of each kind of task */
const Q_LOOK = {
	first: ["timer", "coral"],
	home: ["home", "coral"],
	aim: ["exam", "sky"],
	min: ["timer", "coral"],
	long: ["flame", "coral"],
	days: ["calendar", "sky"],
	week: ["calendar", "sky"],
	rooms: ["door", "sun"],
	subj: ["book", "mint"],
	goal: ["medal", "sun"],
	side: ["friends", "rose"],
	friend: ["friends", "rose"],
	put: ["gift", "rose"],
	wear: ["shirt", "lilac"],
	todo: ["pencil", "sun"],
	read: ["quest", "lilac"]
};
const Quests = {
	CH: QUEST.CH,
	view: null,
	/* what is saved, with the chapters that are open by now. The empty boxes are kept as soon as something lies in them */
	st() {
		P.qc ||= {};
		P.qb ||= {};
		const open = QUEST.opens({qAt: P.qAt, qb: P.qb, min: doneMin(), marks: WAY.CHAPTERS});
		if (open.length) {
			P.qAt ||= {};
			for (const n of open) {
				P.qAt[n] = n === 1 || P.qb[n] ? 0 : now();
				/* a goal that was reached earlier on this day belongs to the time before */
				if (P.qAt[n] && Day.real()[dayKey(now())]) (P.qn ||= {})[n] = {g0: 1};
			}
			saveP();
		}
		return P;
	},
	of(c) {
		return {
			n: c.id,
			at: P.qAt?.[c.id] || 0,
			all: timed,
			did: P.qn?.[c.id],
			items: MC.items,
			day: dayKey,
			monday: DAY.monday,
			days: Day.real(),
			read: P.read,
			first: Day.looks().sess,
			home: P.qHomeSat ? 1 : 0,
			aim: P.exams.length || P.goal ? 1 : 0,
			friends: Friends.ids.size,
			best: Day.own().bestDays
		};
	},
	val(c, q) {
		return QUEST.valueOf(q, this.of(c));
	},
	done(c, q) {
		return this.val(c, q) >= q.goal;
	},
	got: (c, q) => !!P.qc[c.id + "-" + q.id],
	/* taken or finished: what the student sees as done */
	count(c) {
		return Math.max(QUEST.taken(c.id, P.qc), c.qs.filter(q => this.got(c, q) || this.done(c, q)).length);
	},
	full: c => QUEST.taken(c.id, P.qc) >= QUEST.NEED,
	chOpen: c => P.qAt?.[c.id] != null,
	/* counts what leaves no record, for every open chapter that asks for it */
	did(k, n = 1) {
		this.st();
		for (const c of this.CH)
			if (
				this.chOpen(c) &&
				c.qs.some(q => (q.k === k || (k === "side" && q.k === "friend")) && !this.got(c, q))
			) {
				const d = ((P.qn ||= {})[c.id] ||= {});
				d[k] = Math.max(0, (+d[k] || 0) + n);
			}
		saveP();
		if (k !== "side") updateMenu();
	},
	claimable() {
		this.st();
		return this.CH.some(
			c =>
				this.chOpen(c) &&
				((!P.qb[c.id] && this.full(c)) || c.qs.some(q => !this.got(c, q) && this.done(c, q)))
		);
	},
	/* the open chapter that is not finished: {id, d: how many of the four}, or null while the next one waits for its hours */
	now() {
		this.st();
		const c = this.CH.find(c => this.chOpen(c) && !P.qb[c.id]);
		return c ? {id: c.id, d: Math.min(QUEST.NEED, this.count(c))} : null;
	},
	open() {
		this.view = this.now()?.id || [...this.CH].reverse().find(c => this.chOpen(c)).id;
		this.render();
		$("quests").showModal();
	},
	text(c, q) {
		return t(q.map ? "qk_place" : "qk_" + q.k, {
			n: q.goal,
			m: q.min,
			x: hmFmt(q.goal),
			p: q.map ? t(MAPS[q.map].name) : "",
			c: WAY.TITLE[c.id]
		});
	},
	/* how far a task is: minutes as a time, the rest as a number; nothing where there is only done or not done */
	far(q, v) {
		return q.goal === 1
			? ""
			: ["min", "side", "friend"].includes(q.k)
				? hmFmt(v) + " / " + hmFmt(q.goal)
				: v + " / " + q.goal;
	},
	/* the line about the chapter that is not open yet */
	lock() {
		const c = this.CH.find(c => !this.chOpen(c));
		if (!c) return "";
		return P.qb[c.id - 1]
			? t("qLockHour", {n: c.id, x: hmFmt(Math.max(1, WAY.CHAPTERS[c.id - 1] - doneMin()))})
			: t("qLockPrev", {n: c.id, p: c.id - 1});
	},
	render() {
		this.st();
		const c = this.CH.find(x => x.id === this.view),
			got = !!P.qb[c.id],
			full = this.full(c),
			d = Math.min(QUEST.NEED, this.count(c)),
			left = QUEST.NEED - d,
			next = this.CH.find(x => x.id === c.id + 1),
			step = (to, k, cls) =>
				`<button type="button" class="u-round ${cls}" data-ch="${to}" aria-label="${esc(t(k))}"${this.CH.some(x => x.id === to && this.chOpen(x)) ? "" : " disabled"}><i class="u-go"></i></button>`,
			say = got
				? t(!next ? "qSayEnd" : this.chOpen(next) ? "qSayDone" : "qSayWait")
				: full || !left
					? t("qSayBonus")
					: d === 0 && c.id === 1
						? t("qSayHi")
						: t("qSayLeft", {n: left}),
			slot = i => (i < d ? UI.stamp(t("qDone")) : `<span class="q-hole"></span>`);
		const html =
			UI.say(say, {mood: got || full || !left ? "wow" : "happy"}) +
			`<section class="q-card"><div class="q-nav">${step(c.id - 1, "qPrev", "back")}<h3><small>${esc(t("qChNo", {n: c.id}))}</small><span data-voice="note">${esc(WAY.TITLE[c.id])}</span></h3>${step(c.id + 1, "qNext", "")}</div>
			<div class="q-line"><span class="vh">${esc(t("qCount", {n: d, a: QUEST.NEED}))}</span><div aria-hidden="true">${[0, 1, 2, 3].map(slot).join("")}</div>${
				got
					? UI.stamp(t("qDone"))
					: full
						? `<button type="button" class="btn main" data-bonus="1">${ic("gift")}${esc(t("qClaim"))}</button>`
						: `<span class="q-gift" title="${esc(t("qBonus"))}">${ic("gift")}${UI.price(c.bonus)}</span>`
			}</div></section>
			<div class="u-rows">${c.qs
				.map(q => {
					const v = this.val(c, q),
						ok = v >= q.goal,
						has = this.got(c, q),
						far = has ? "" : this.far(q, v),
						note = [far, !ok && !has && q.note ? t(q.note) : ""].filter(Boolean),
						name = this.text(c, q),
						[i, tone] = q.map ? ["places", "mint"] : Q_LOOK[q.k];
					return `<div class="q u-row${has ? " has" : ok ? " ok" : ""}">${UI.tile(i, tone)}<span class="u-txt"><b data-voice="note">${esc(name)}</b>${far ? UI.bar(v / q.goal, name, {tone: ok ? "mint" : ""}) : ""}${note.map(x => `<small>${esc(x)}</small>`).join("")}</span>${
						has
							? UI.stamp(t("qDone"))
							: ok
								? `<button type="button" class="btn q-get" data-claim="${q.id}" aria-label="${esc(t("qClaimA", {x: name, n: q.pay}))}">${esc(t("qClaim"))}</button>`
								: UI.price(q.pay)
					}</div>`;
				})
				.join(
					""
				)}</div><p class="note">${esc(t(P.qAt[c.id] ? "qHow" : "qHow1", {a: c.qs.length, n: QUEST.NEED}))}</p>${this.lock() ? `<p class="note qlock">${esc(this.lock())}</p>` : ""}`;
		keepFocus($("qBody"), () => ($("qBody").innerHTML = html));
	},
	/* pays every finished quest and chapter at once, for the reward card. What was finished elsewhere can still be taken in the book */
	settle() {
		const out = [];
		for (const c of this.CH) {
			this.st();
			if (!this.chOpen(c)) break;
			for (const q of c.qs)
				if (!this.got(c, q) && this.done(c, q)) {
					P.qc[c.id + "-" + q.id] = true;
					out.push({text: this.text(c, q), akari: q.pay});
				}
			if (!P.qb[c.id] && this.full(c)) {
				P.qb[c.id] = true;
				out.push({text: t("qBonusOf", {n: c.id}), akari: c.bonus});
			}
		}
		if (out.length) {
			MC.akari += out.reduce((a, x) => a + x.akari, 0);
			saveMC();
			saveP();
			updateMenu();
		}
		return out;
	},
	/* the student's own tap in the book */
	pay(n, key) {
		MC.akari += n;
		saveMC();
		this.st();
		saveP();
		renderAkari();
		msg(key, {n});
		this.render();
		updateMenu();
	},
	claim(id) {
		const c = this.CH.find(x => x.id === this.view),
			q = c.qs.find(x => x.id === id);
		if (!q || this.got(c, q) || !this.done(c, q)) return;
		P.qc[c.id + "-" + id] = true;
		this.pay(q.pay, "qGotMsg");
	},
	bonus() {
		const c = this.CH.find(x => x.id === this.view);
		if (P.qb[c.id] || !this.full(c)) return;
		P.qb[c.id] = true;
		this.pay(c.bonus, "qBonusMsg");
	}
};
/* a short pop where the reward was claimed (skipped when motion is reduced) */
const fxBurst = (x, y, kind) => REDUCED_UI || burst(x, y, kind === "bonus");
$("qBody").addEventListener("click", e => {
	const b = e.target.closest("button");
	if (!b) return;
	const r = b.getBoundingClientRect(),
		cx = r.left + r.width / 2,
		cy = r.top + r.height / 2;
	if (b.dataset.ch) {
		Quests.view = +b.dataset.ch;
		Quests.render();
	} else if (b.dataset.claim) {
		Quests.claim(b.dataset.claim);
		fxBurst(cx, cy, "q");
	} else if (b.dataset.bonus) {
		Quests.bonus();
		fxBurst(cx, cy, "bonus");
	}
});
$("quests").addEventListener("click", e => {
	if (e.target.closest(".close") || e.target === $("quests")) $("quests").close();
});
function openQuests() {
	Quests.open();
}
