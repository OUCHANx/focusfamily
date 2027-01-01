/* The choice after the first character (Start) and the card of a new day (Hello). */
/* ---- links: written by tools/fmt.mjs ---- */
import "./creator.js";
import {I18N} from "./words.js";
import {$, dayKey, esc, isUp, must} from "./base.js";
import {store} from "./store.js";
import {P, now, setP, t} from "./prefs.js";
import {MAPS} from "./seats.js";
import {Day, Plan, sessions, timed, track} from "./records.js";
import {S, askHold, setupOpen} from "./clock.js";
import {Toast} from "./toast.js";
import {late} from "./timer.js";
import {todoList} from "./todo.js";
import {begin, lastRoom, takeSeat, testOn} from "./timerview.js";
import {closeCard} from "./room.js";
import {hmFmt, photo, phrases, who} from "./places.js";
import {Friends} from "./friends.js";
import {Circle} from "./circle.js";
import {goExam} from "./people.js";
import {Bar} from "./bar.js";
import {weekDots, weekN} from "./today.js";
import {spirit} from "./reward.js";
import {goPlace, switching} from "./go.js";
import {ExamDay} from "./plans.js";
import {curView} from "./boot.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
import {tomoruSVG} from "../tomoru.js";
import {passingHTML} from "../windows.js";
export {Start, Hello};
/* ---- end of links ---- */
/* ---------- first visit, after the character: one choice. まず25分やってみる sits down at a long table of the library and starts at once; 町を歩いてみる is the walk with the coach.
   The library is built behind the character card, so the first session needs one load only. ---------- */
Object.assign(I18N.ja, {
	stT: "中央図書館の席が、あいています",
	stP: "長いテーブルの席に座って、すぐに25分の集中をはじめます。とちゅうで終わっても、1分から記録に残ります。",
	stWho: "いま{r}人が勉強しています",
	stGo: "まず25分やってみる",
	stWalk: "町を歩いてみる",
	loadRoom: "部屋を準備しています…"
});
const Start = {
	/* on the first day only, before anything was chosen, walked or studied */
	due: () => !P.startSeen && !P.onboarded && !sessions.length && P.seat < 0 && S.phase === "idle",
	show() {
		if (!this.due() || $("startD").open) return;
		/* who came for a timetable (kyotsu-test/ …) has chosen already: the page with it stays open, the library behind it */
		if (goExam) {
			return setP({startSeen: true});
		}
		const {r} = who("grand");
		$("stWho").hidden = !r;
		$("stWho").textContent = "● " + t("stWho", {r});
		$("stWin").innerHTML = UI.num(25) + passingHTML(5);
		$("startD").showModal();
	},
	done(way) {
		setP({startSeen: true});
		$("startD").close();
		track("first_way", {way});
	}
};
must("startD", () => !P.startSeen);
$("stGo").onclick = async () => {
	Start.done("focus");
	S.mode = 25;
	if (await takeSeat("grand")) begin();
};
$("stWalk").onclick = () => {
	Start.done("walk");
	goPlace("city");
};
/* ================= the welcome card: once on each study day, before anything else was opened =================
   Never on the first day, never while a session runs, and never over something the student has opened himself. The town goes on loading behind it. */
Object.assign(I18N.ja, {
	heT: "おかえりなさい、{n}さん",
	heYest: "きのうは{x}、勉強しました。",
	heTodo: "今日やること：{x}",
	heAway: "また会えてうれしいです。10分だけ、やってみませんか？",
	heNew: "はじめての集中、10分だけやってみませんか？",
	heShort: "10分だけはじめる",
	heYSame: "きのうと同じ",
	heSame: "前と同じ",
	heGo: "はじめる",
	heGoN: "{x}ではじめる",
	heWait: "席に案内しています…"
});
const Hello = {
	SHORT: 10,
	tm: 0,
	/* the student looks at the town or the room and has opened nothing */
	free: () =>
		!!P.avatar &&
		curView === "room" &&
		S.phase === "idle" &&
		!askHold &&
		!switching &&
		!setupOpen &&
		!document.hidden &&
		!Friends.offerH &&
		!store.get("inviter", null) &&
		!Start.due() &&
		!document.querySelector("dialog[open]") &&
		!["bcard", "places", "friends", "drawer", "reward", "spkP", "chatP", "prof"].some(isUp),
	due() {
		const k = dayKey(now());
		return (
			P.day1 < k &&
			!(P.helloD >= k) &&
			!late() /* at night nobody is asked to study: the card waits for the morning */ &&
			!Day.now().n &&
			this.free()
		);
	},
	/* a page that stayed open over night, or that was on another page of the app: when the student looks at the town or the room again */
	later() {
		clearTimeout(this.tm);
		this.tm = setTimeout(() => this.show(), 600);
	},
	/* the same subject and length as the last time, when the timer still stands there; otherwise just what it is set to */
	plan() {
		const s = timed.at(-1),
			same = !testOn() && s && !s.exam && s.mode === S.mode && s.subj === ($("subj").value || "");
		return {
			/* a long name of a subject is shortened: the button keeps to two lines */
			x: Bar.plan().replace(/^([^・]{7})[^・]{2,}・/, "$1…・"),
			as: same ? t(Day.week().yesterday ? "heYSame" : "heSame") : ""
		};
	},
	show() {
		if (ExamDay.show() || !this.due()) return;
		const r = Day.week(),
			away = !sessions.length || r.away >= 3,
			todo = away ? "" : todoList().find(x => !x.done)?.t || Plan.say(Plan.today()),
			{x, as} = this.plan(),
			/* the last word stays in one piece on a narrow phone */
			c = $("bcard");
		setP({helloD: dayKey(now())});
		c.className = "bcard mid hello";
		c.dataset.k = "";
		const id = lastRoom();
		c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><div class="hetop">${timed.length ? spirit("awake") : `<span class="spirit" aria-hidden="true">${tomoruSVG("wave")}</span>`}<div><h3 id="bcT">${phrases(t("heT", {n: P.nick}))}</h3>${
			away
				? `<p class="hesay">${esc(t(sessions.length ? "heAway" : "heNew"))}</p>`
				: r.yesterday
					? `<p class="hesay">${esc(t("heYest", {x: hmFmt(r.yesterday)}))}</p>`
					: ""
		}</div></div>${
			away
				? ""
				: `<div class="heweek"><b>${esc(r.n ? t("dyWeekN", {n: weekN(r)}) : t("dyWeek") + "：" + t("dyFresh"))}</b>${weekDots(r)}</div>${todo ? `<p class="hesay hetodo">${ic("quest")}<span>${esc(t("heTodo", {x: todo}))}</span></p>` : ""}`
		}<div id="hePm">${sessions.length ? Circle.welcome() : ""}</div><div class="heplace">${photo(id)}<span class="u-txt"><b>${esc(t(MAPS[id].name))}</b><small>${esc(as ? as + "・" + x : x)}</small></span></div><div class="hefoot"><button type="button" class="btn main" data-w="go">${esc(t(away ? "heShort" : "heGo"))}</button>${away && sessions.length ? `<button type="button" class="btn quiet" data-w="same">${esc(t("heGoN", {x}))}</button>` : ""}</div>`;
		c.hidden = false;
		Toast.say(
			c.querySelector("h3").textContent + "。" + (c.querySelector(".hesay")?.textContent || ""),
			document.body
		);
		track("hello", {away: Math.min(99, r.away)});
		c.querySelector(".x").onclick = closeCard;
		c.querySelector("[data-w=go]").onclick = e => this.go(e.currentTarget, away);
		Circle.helloTap($("hePm"));
		const s = c.querySelector("[data-w=same]");
		if (s) s.onclick = e => this.go(e.currentTarget, false);
	},
	async go(b, short) {
		if (switching) return;
		b.textContent = t("heWait");
		track("hello_go", {short: short ? 1 : 0});
		if (!short) return Bar.cont();
		closeCard();
		if (await takeSeat(lastRoom())) begin(true, this.SHORT);
	}
};
