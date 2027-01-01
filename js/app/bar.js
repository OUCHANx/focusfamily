/* The bar at the bottom (町, 記録, はじめる, 友だち, その他), その他 and the room numbers. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./people.js";
import {I18N} from "./words.js";
import {$, WIDE, esc, isUp} from "./base.js";
import {P, atDesk, indoors, now, setP, setPlace, t, visiting} from "./prefs.js";
import {MAPS} from "./seats.js";
import {News, timed} from "./records.js";
import {S, focusMs, goalMs, hasEnd, setSetupOpen, target} from "./clock.js";
import {Toast, msg} from "./toast.js";
import {curSubj, finish, startAgain} from "./timer.js";
import {Shared} from "./together.js";
import {begin, lastRoom, renderTimer, takeSeat, testOn, toPeople} from "./timerview.js";
import {Presence} from "./presence.js";
import {closeCard, noteTick, stopMin, stopNote, whereTo} from "./room.js";
import {openPlaces, photo} from "./places.js";
import {exLeft, nextExam, timerVis} from "./panel.js";
import {REDUCED_UI, renderAkari} from "./shop.js";
import {Speaker} from "./speaker.js";
import {myPortrait} from "./friends.js";
import {Visit} from "./visit.js";
import {openStore} from "./closet.js";
import {Quests, openQuests} from "./quests.js";
import {openCal} from "./today.js";
import {changed} from "./profile.js";
import {goPlace, switching} from "./go.js";
import {Map3D} from "./map3d.js";
import {catCol} from "./log.js";
import {PREF_WIDE, prefP} from "./settings.js";
import {Film} from "./pictures.js";
import {Road} from "./road.js";
import {openFb} from "./coach.js";
import {openCC} from "./creator.js";
import {curView, show} from "./boot.js";
import {icon as ic} from "../icons.js";
export {homeUp, homeSit, updateMenu, Bar, roomPicker};
/* ---- end of links ---- */
/* ---------- My Home desk, the right-side menu and the calendar ---------- */
const homeUp = () => (stopNote() ? Bar.ask(true) : homeSit(false));
function homeSit(v) {
	if (v && (!P.mine || visiting())) return;
	if (v) setP({qHomeSat: true});
	const m = !v && (S.phase === "focus" || S.phase === "paused") ? stopMin() : -1;
	if (m >= 0) finish(false);
	setPlace({desk: !!v});
	setSetupOpen(false);
	Map3D.homeSit?.(P.homeSit);
	msg(v ? "hm_sat" : m >= 1 ? "hm_stoodRec" : m === 0 ? "hm_stood0" : "hm_stood", {m});
	changed();
}
function updateMenu() {
	renderAkari();
	/* until the first finished session: no store, no counters, no dot. The first reward says that they are open now */
	$("drawer").querySelector("[data-go=store]").hidden = !timed.length;
	let quest = false,
		tale = false,
		news = false;
	/* never while somebody is focusing */
	if (!Toast.busy())
		try {
			quest = timed.length > 0 && Quests.claimable();
			tale = Road.fresh();
			news = News.fresh();
		} catch (e) {}
	$("qDot2").hidden = !quest;
	$("stDot").hidden = !tale;
	$("qDot").hidden = !quest && !tale && !news;
	Bar.draw();
}
/* ---------- the one bottom bar: 町 / 記録 / はじめる / 友だち / その他, the same on the 3D town, in every room and on every page ----------
   The middle button is the next step of whoever looks at it: はじめる, the running time, 再開する after a pause, 続ける in a break. */
Object.assign(I18N.ja, {
	nvCont: "続きから",
	nvPlanB: "計画",
	hmDesk: "マイホームの机",
	sndBtn: "音楽と環境音",
	vwSeat: "席",
	vwAll: "全体",
	vwWalk: "歩く",
	vwSay: "部屋の見え方：{a}。押すと「{b}」にかわります",
	nvTown: "町",
	nvOut: "町へ出る",
	nvYours: "あなたの町",
	nvStudy: "勉強",
	nvApp: "アプリ",
	nvCloset: "クローゼット",
	nvMusic: "音楽",
	nvHelp: "使い方",
	nvTrouble: "こまったときは",
	nvGo: "はじめる",
	nvNext: "続ける",
	nvResume: "再開する",
	nvTime: "残り時間",
	nvClock: "タイマー",
	nvTimeUp: "たった時間",
	nvBreak: "休憩 {x}",
	nvPaused: "一時停止中",
	nvPanel: "操作を出す",
	nvOpen: "やること・席・音楽は、ここを押すと出ます",
	nvPlan: "科目と時間を変える（いまは{x}）",
	nvChange: "変える",
	nvOf: "{x}。操作を出す",
	nvDays: "あと{n}日",
	nvBackRoom: "部屋に戻る",
	nvBackTown: "町に戻る",
	nvOutQ: "町へ出ますか？",
	nvUpQ: "机から立ちますか？",
	nvStay: "このまま続ける",
	occNum: "{n}人 "
});
/* picture, title, text, and when it is there at all */
const HELP = [
	[
		"timer",
		"はじめる",
		"下のまん中の「はじめる」を押すと、人がいる部屋の席に座ります。だれもいないときは、いちばん最近の部屋です。もう一度押すと、タイマーがはじまります。町で「続きから」を押すと、前と同じ部屋・科目・時間ですぐにはじまります。"
	],
	["sit", "席を立つ", "「変える」を押すと出る画面のいちばん下か、自分の名札から立てます。"],
	["overview", "部屋の見え方", "部屋の右上のボタンをおすたびに、席・全体・歩く、とかわります。"],
	["view", "一時停止・終わる", "集中しているあいだ、ボタンは消えています。画面に触ると、下に出ます。"],
	[
		"places",
		"場所を選ぶ",
		"町の建物か、左上の場所の名前をおします。勉強した時間が増えると、新しい場所が開きます。"
	],
	[
		"quest",
		"今日の目標",
		"左上の場所の名前にある小さな家が、今日の目標です。勉強すると窓に明かりがつき、4つともつくと達成です。達成すると、カレンダーにスタンプがつきます。目標の時間は、いつでも変えられます。1週間に2日はお休みの日です。"
	],
	[
		"photo",
		"絵にする・さつえい",
		"「おつかれさま」のカードと「記録」にある絵のボタンで、がんばりを1枚の絵にできます。席に座って「その他」の「さつえい」を押すと、自分と時間だけの画面になります。"
	],
	[
		"spark",
		"あかり",
		"1分集中すると、1あかりもらえます。15分以上をさいごまで集中すると、長さにあわせてさらに5〜30あかり。家具や服と交換できます。"
	],
	[
		"timer",
		"一斉スタート",
		"朝4時半から夜11時までの毎時0分と30分に、待っている人が同時に25分の集中をはじめます。部屋か町の下に出る「つぎの一斉スタートまで」を押すと、席で待てます。待つのは、いつでもやめられます。1回目の集中が終わると、使えるようになります。",
		() => Shared.can()
	],
	[
		"friends",
		"友だち",
		"下の「友だち」から招待できます。いっしょに集中すると、その分のあかりが2倍になります。"
	],
	[
		"person",
		"見本の人",
		"「見本」と書いてあるうすい色の人は、ほんとうの人ではありません。1つの部屋に3人までで、人数には入れていません。ほんとうの人が3人いる部屋には出ません。"
	]
];
const Bar = {
	seated: () => (P.seat >= 0 && indoors()) || atDesk(),
	/* what はじめる will start: 英語・25分 */
	plan: () =>
		testOn()
			? t("goal_teiki")
			: [$("subj").selectedOptions[0]?.text, S.mode ? t("min", {n: target()}) : t("mWatch")]
					.filter(Boolean)
					.join("・"),
	/* what 続きから in the town will do: 中央図書館・英語・25分. Nothing before the first seat */
	last() {
		const id = timed.length || P.lastRoom ? lastRoom() : "";
		return id ? t(MAPS[id].name) + "・" + this.plan() : "";
	},
	/* the ticket above the bar: picture, place, subject, and on its yellow end the start sign with the minutes. While it stands there it leads and the middle button steps back (quiet) */
	lastHTML() {
		const id = lastRoom();
		const n = !testOn() && S.mode ? target() : 0,
			subj = $("subj").selectedOptions[0]?.text;
		return `${photo(id)}<span class="u-txt"><small>${esc(t("nvCont"))}</small><b>${esc(t(MAPS[id].name))}</b><span class="ct-s">${testOn() || !subj ? "" : `<i style="--c:${catCol(curSubj().cat)}"></i>`}${esc(testOn() ? this.plan() : subj || "")}</span></span><span class="ct-go">${ic("play")}${n ? `<span class="num">${+n}<small>分</small></span>` : `<small>${esc(testOn() ? "" : t("mWatch"))}</small>`}</span>`;
	},
	/* 続きから: the last room, subject and length, running with this one tap */
	async cont() {
		if (switching) return;
		this.shut();
		$("places").hidden = true;
		if (!$("bcard").hidden) closeCard();
		if (await takeSeat(lastRoom())) begin();
	},
	/* closes what lies over the page; the docked list of friends of a PC stays */
	shut(but) {
		for (const id of ["drawer", "friends"])
			if (id !== but && !(id === "friends" && WIDE.matches)) $(id).hidden = true;
	},
	/* the 3D view, from any page */
	world() {
		if (curView === "room") return false;
		location.hash = "#room";
		show();
		return true;
	},
	/* 0 to 1 */
	done: () =>
		Math.min(
			1,
			S.phase === "exam" && S.blocks[S.i]
				? (now() - S.bStart) / (S.blocks[S.i].min * 60e3)
				: focusMs() / Math.max(1, goalMs())
		),
	/* the clock is the text renderTimer() has just worked out */
	clock: "",
	draw() {
		const run = S.phase === "focus" || S.phase === "exam",
			k = run ? "run" : S.phase === "paused" ? "paused" : S.phase === "break" ? "break" : "idle",
			b = $("m-go"),
			put = (el, x) => el.textContent !== x && (el.textContent = x);
		if (b.dataset.k !== k) b.dataset.k = k;
		/* while the big clock stands above, the ball carries a small clock sign; the time is still in the name of the button. On a tablet a panel or a card takes the place of the clock: then the time stands here */
		const above =
				document.body.classList.contains("fv") && getComputedStyle($("fview")).visibility !== "hidden",
			big = run && above ? "timer" : "play";
		/* a break or a pause under the big clock: its time is not said a second time either */
		b.classList.toggle("still", k !== "idle" && above);
		if (b.dataset.ic !== big) {
			b.dataset.ic = big;
			b.firstElementChild.innerHTML = ic(big);
		}
		put(
			$("goS"),
			run
				? t(S.phase === "exam" || hasEnd() ? "nvTime" : "nvTimeUp") + (above ? " " + this.clock : "")
				: k === "break"
					? isUp("reward")
						? ""
						: t("nvBreak", {x: this.clock})
					: S.due
						? t("shNowS")
						: ""
		);
		put(
			$("goT"),
			run && above
				? t("nvClock")
				: run
					? this.clock
					: t({paused: "nvResume", break: "nvNext", idle: "nvGo"}[k])
		);
		$("goT").classList.toggle("hr", run && !above && this.clock.length > 5);
		/* the ring around the time: how much of the session is done; without an end it is full */
		if (run)
			b.style.setProperty("--p", (hasEnd() || S.phase === "exam" ? Math.round(Bar.done() * 100) : 100) + "%");
		/* the name is what stands on it (残り時間 24:54); what a press does is said after it */
		if (b.hasAttribute("aria-describedby") !== run)
			run ? b.setAttribute("aria-describedby", "goD") : b.removeAttribute("aria-describedby");
		const at = !$("friends").hidden
			? "b-friends"
			: !$("drawer").hidden
				? "b-info"
				: {room: "m-town", log: "m-log"}[curView] || "b-info";
		for (const id of ["m-town", "m-log", "b-friends", "b-info"]) {
			const e = $(id),
				on = id === at;
			if (e.classList.contains("on") !== on) e.classList.toggle("on", on);
			if (id[0] === "m") on ? e.setAttribute("aria-current", "page") : e.removeAttribute("aria-current");
			else e.setAttribute("aria-expanded", String(!$(id === "b-info" ? "drawer" : "friends").hidden));
		}
	},
	/* one yellow button at a time: while a panel offers its own next step, the middle button steps back; while the timer sheet with its own はじめる is open, it is not there at all (its place stays) */
	quiet() {
		const v = [
			...document.querySelectorAll(
				"#stage :is(.btn,.sb).main,#b-cont,#friends:not(.docked) .main,.view:not(#v-room) .btn.main,dialog[open] .main"
			)
		].some(e => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden");
		$("menu").classList.toggle("quiet", v);
		$("menu").classList.toggle(
			"gone",
			S.phase === "idle" &&
				!$("b-start").closest("[hidden]") &&
				isUp("hudL") &&
				!$("hudL").classList.contains("min")
		);
	},
	/* the timer sheet for the seat I have */
	sheet() {
		$("reward").hidden = true;
		setSetupOpen(true);
		/* 「座りました」 is old news now and would lie on the sheet */
		Toast.hide();
		window.setFold?.(false);
		timerVis();
		renderTimer();
		$("hudL").scrollTop = 0;
	},
	async go() {
		if (switching) return;
		/* out of a friend's home first to one's own place, then as always */
		const out = visiting();
		if (out) await Visit.end(S.phase === "idle");
		/* one was on the way from one friend to the next: turned round, one stands in the first garden again */
		if (visiting()) await Visit.end(S.phase === "idle");
		const page = this.world(),
			over = ["drawer", "places", "bcard"].some(isUp) || (isUp("friends") && !WIDE.matches),
			shown = !over && !$("hudL").hidden && !$("hudL").classList.contains("min");
		this.shut();
		$("places").hidden = true;
		if (!$("bcard").hidden) closeCard();
		if (S.phase === "focus" || S.phase === "exam") return window.setFold?.(page || shown);
		if (S.phase === "paused") return $("b-resume").click();
		if (S.phase === "break") return startAgain();
		/* somebody who comes back to the own chair chooses first, like everybody who sits down */
		if (this.seated()) return out ? this.sheet() : $("b-start").click();
		if (P.mine) homeSit(true);
		else if (!(await takeSeat(P.city ? toPeople() || lastRoom() : P.map))) return Visit.mend();
		this.sheet();
	},
	town() {
		if (switching || this.world()) return this.shut();
		if (["drawer", "friends"].some(id => !$(id).hidden && !(id === "friends" && WIDE.matches)))
			return this.shut();
		if (P.city) return openPlaces();
		$("places").hidden = true;
		if (P.mine) return P.homeSit && stopNote() ? this.ask() : goPlace("city");
		if (P.seat >= 0) whereTo();
		else goPlace("city");
	},
	/* leaving the desk at home ends a running session, whether to stand up or to go out: that is said first, with the minutes that will be recorded */
	ask(up) {
		const c = $("bcard");
		c.className = "bcard mid";
		c.hidden = false;
		c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><h3>${esc(t(up ? "nvUpQ" : "nvOutQ"))}</h3><p class="stopnote">${esc(stopNote())}</p><div class="acts"><button type="button" class="btn" data-w="out">${esc(t(up ? "leave" : "nvOut"))}</button><button type="button" class="btn" data-w="stay">${esc(t("nvStay"))}</button></div>`;
		noteTick(c);
		c.querySelector(".x").onclick = c.querySelector("[data-w=stay]").onclick = closeCard;
		c.querySelector("[data-w=out]").onclick = () => {
			closeCard();
			up ? homeSit(false) : goPlace("city");
		};
	},
	open(k) {
		this.shut();
		if (k[0] === "#") location.hash = k;
		else if (k === "home") {
			this.world();
			goPlace("my");
		} else if (k === "music") {
			this.world();
			Speaker.show();
		} else if (k === "store" || k === "closet") openStore(k === "store" ? "shop" : k);
		else if (k === "quest") openQuests();
		else if (k === "cal") openCal();
		else if (k === "fb") openFb("manual");
		else if (k === "film") Film.start();
		else if (k === "help") {
			$("howtoL").innerHTML = HELP.filter(x => !x[3] || x[3]())
				.map(([i, h, x]) => `<div>${ic(i)}<dt>${esc(h)}</dt><dd>${esc(x)}</dd></div>`)
				.join("");
			$("howto").showModal();
		}
	}
};
$("b-cc").onclick = () => openCC();
$("m-go").onclick = () => Bar.go();
$("m-town").onclick = () => Bar.town();
$("m-log").onclick = () => {
	Bar.shut();
	if (curView === "log") scrollTo({top: 0, behavior: REDUCED_UI ? "auto" : "smooth"});
	else location.hash = "#log";
};
$("b-info").onclick = () => {
	const v = $("drawer").hidden;
	Bar.shut("drawer");
	if (v) {
		$("places").hidden = true;
		if (!$("bcard").hidden) closeCard();
	}
	$("filmB").hidden = !Film.can();
	$("drawer").hidden = !v;
	if (v) {
		News.get();
		$("mgFace").innerHTML = myPortrait();
		const e = nextExam();
		$("mgExam").textContent = e ? (exLeft(e) ? t("nvDays", {n: exLeft(e)}) : t("cdToday")) : "";
	}
};
$("drawer").addEventListener("click", e => {
	const b = e.target.closest("[data-go]");
	if (b) Bar.open(b.dataset.go);
	else if (e.target.closest("[data-plan]")) Bar.shut();
});
/* from a page of the settings back to their list */
$("hdBack").onclick = () => {
	if (curView === "prefs" && prefP && !PREF_WIDE.matches) location.hash = "#prefs";
	else Bar.world();
};
/* 1024px and wider: the list of friends is a column of its own beside the 3D view, not a sheet over it */
{
	const dock = () => {
		const v = WIDE.matches && !$("friends").hidden;
		$("friends").classList.toggle("docked", WIDE.matches);
		document.body.classList.toggle("dock-fr", v);
		Bar.draw();
	};
	new MutationObserver(dock).observe($("friends"), {attributes: true, attributeFilter: ["hidden"]});
	new MutationObserver(() => Bar.draw()).observe($("drawer"), {
		attributes: true,
		attributeFilter: ["hidden"]
	});
	/* a dialog with a yellow button of its own opens or closes */
	new MutationObserver(() => Bar.quiet()).observe(document.body, {
		subtree: true,
		attributes: true,
		attributeFilter: ["open"]
	});
	WIDE.addEventListener("change", dock);
	$("friends").classList.toggle("docked", WIDE.matches);
}
/* choose a room number (several "servers" of the same building), or let the app pick */
function roomPicker(id) {
	const rc = Presence.rc || {},
		ns = Object.keys(rc)
			.filter(r => r.startsWith(id + "-"))
			.map(r => +r.split("-")[1]),
		mx = Math.max(1, ...ns) + 1,
		pick = (P.roomPick || {})[id] || 0;
	return (
		`<p class="bcr">${esc(t("rmTitle"))}</p><div class="u-chips" role="group" aria-label="${esc(t("rmTitle"))}">` +
		[0, ...Array.from({length: Math.min(mx, 6)}, (_, k) => k + 1)]
			.map(
				n =>
					`<button type="button" class="u-chip" data-rn="${n}" aria-pressed="${pick === n}">${n ? esc(t("rmN", {n})) + `<small>${esc(t("peopleN", {n: rc[id + "-" + n] || 0}))}</small>` : esc(t("rmAuto2"))}</button>`
			)
			.join("") +
		`</div>`
	);
}
