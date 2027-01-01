/* The calm view while a session runs, the dark picture, and the words of despair that are never sent (CARE). */
/* ---- links: written by tools/fmt.mjs ---- */
import "./timerview.js";
import {I18N} from "./words.js";
import {$, isUp, keyOn} from "./base.js";
import {P, indoors, now, setP, t} from "./prefs.js";
import {S, askHold, endArm, focusMs, goalMs, hasEnd} from "./clock.js";
import {myPhase, todoList} from "./todo.js";
import {Presence} from "./presence.js";
import {occ} from "./seating.js";
import {who, whoDay} from "./places.js";
import {Music} from "./music.js";
import {No3D} from "./go.js";
import {Map3D} from "./map3d.js";
import {openCare} from "./look.js";
import {Film} from "./pictures.js";
import {curView} from "./boot.js";
import {icon as ic} from "../icons.js";
import {lightsOf, passingHTML} from "../windows.js";
export {Dim, Calm, wake, careTalk, plain, careStop};
/* ---- end of links ---- */
/* ================= the calm focus view =================
   While a session runs in a room (or at the desk at home) one block says what matters: 集中中, the time, the subject, a thin line and how many real people focus in this room (#fview).
   Everything else (chips, name tags, bottom bar, 一時停止 / 終わる) goes 4 s after the last touch and comes back with a tap, a key, the mouse or keyboard focus.
   After 60 s without a touch the last picture of the room stays dark under the clock and nothing is drawn any more (Dim). */
Object.assign(I18N.ja, {
	fvWho: "この部屋で{n}人が集中中",
	fvTip: "画面に触ると、ボタンが出ます",
	fvTipPc: "マウスを動かすと、ボタンが出ます",
	fvMore: "やること",
	fvTea: "お茶か水をひと口",
	fvArms: "うでを上げて、のびをする",
	fvFar: "窓の外を見て、目を休める",
	fvMoreA: "今日やること・席・音楽を出す",
	nvPause: "一時停止"
});
const Dim = {
	/* the picture of the room as it is; true black (設定: もっと暗く) also where there is no picture: on a page, without 3D */
	on() {
		/* an open panel is folded: what comes back later is the calm view */
		if (curView === "room" && !Calm.on) window.setFold?.(true);
		const el = $("sleep"),
			black = !!P.dark || curView !== "room" || !!No3D.why || !Calm.on;
		el.classList.toggle("black", black);
		el.setAttribute("aria-label", t("sleepTap"));
		this.draw();
		el.hidden = false;
		document.body.classList.toggle("dim", !black);
	},
	off() {
		if ($("sleep").hidden) return;
		$("sleep").hidden = true;
		document.body.classList.remove("dim");
	},
	/* the letters move a few points every minute: nothing burns into the screen */
	draw() {
		const m = Math.floor(now() / 60e3) % 8;
		$("sleep").style.setProperty("--dx", [0, 5, 8, 5, 0, -5, -8, -5][m] + "px");
		$("sleep").style.setProperty("--dy", [0, 3, 6, 9, 12, 9, 6, 3][m] + "px");
	}
};
const Calm = {
	STAY: 4000,
	TIPS: 3,
	on: false,
	/* this tap or key only brought the buttons back: it presses nothing */
	ate: false,
	woke: -1e9,
	tm: 0,
	tip: null,
	calm: () => document.body.classList.contains("calm"),
	draw(label, clock, sub) {
		const at =
			S.phase !== "idle" &&
			!P.city &&
			!(P.mine && !P.homeSit) /* walking about at home in a break */ &&
			/* without 3D the next seat is picked from the list, also in a break */
			!(No3D.why && S.phase === "break" && !P.mine && P.seat < 0);
		const on =
			at &&
			!$("loading") &&
			$("hudL").classList.contains("min") &&
			curView === "room"; /* pages keep their bar */
		/* without 3D the drawn place takes the room of the seat list until the session is over */
		$("no3d")?.classList.toggle("run", at);
		const put = (id, x) => $(id).textContent !== x && ($(id).textContent = x);
		if (S.phase !== "focus" && S.phase !== "exam") this.tip = null;
		put("fvPh", label);
		$("fview").dataset.ph = S.phase;
		put("fvClock", clock);
		{
			/* a small picture under the clock while there is nothing to do */
			const rest = S.phase === "break",
				k = rest ? "break" + this.turn() : S.phase,
				el = $("fvPic");
			if (el.dataset.k !== k) {
				el.dataset.k = k;
				el.innerHTML = rest ? ic(this.REST[this.turn()][0]) : "";
			}
		}
		put(
			"fvSub",
			S.phase === "break" ? t(this.REST[this.turn()][1]) : S.phase === "focus" ? this.what() : sub
		);
		/* a window is study time: a break has none */
		const b = S.phase === "exam" ? S.blocks[S.i] : null,
			open = !hasEnd() && (S.phase === "focus" || S.phase === "paused"),
			/* without an end the row grows: the windows of the minutes so far and the one that fills now */
			full = b ? b.min : open ? Math.min(180, (Math.floor(focusMs() / 300e3) + 1) * 5) : goalMs() / 60e3,
			done = b
				? b.brk
					? null
					: (now() - S.bStart) / (b.min * 60e3)
				: S.phase === "focus" || S.phase === "paused"
					? focusMs() / (full * 60e3)
					: null;
		for (const id of ["fvBar", "sleepBar"]) {
			$(id).hidden = done == null;
			if (done == null) continue;
			const w = lightsOf(full, Math.max(0, Math.min(1, done)));
			if ($(id).dataset.n !== String(w.n)) $(id).innerHTML = passingHTML(($(id).dataset.n = w.n));
			[...$(id).firstElementChild.children].forEach((e, i) => {
				const o = w.light[i].toFixed(2);
				if (e.dataset.o !== o) e.style.setProperty("--o", (e.dataset.o = o));
				/* the one that fills now has a bright rim from its first second on */
				e.classList.toggle("now", i === Math.floor(Math.min(w.n - 1, done * w.n)));
			});
		}
		const n =
			myPhase() === "focus" && indoors()
				? occ.filter(p => p && p.kind === "tab" && p.phase === "focus").length
				: 0;
		const here = n
			? t("fvWho", {n: n + 1})
			: myPhase() === "focus" && !P.mine
				? whoDay(who(P.map), true)
				: "";
		for (const id of ["fvWho", "sleepWho"]) {
			$(id).hidden = !here;
			put(id, here);
		}
		put("sleepPh", label);
		put("sleepClock", clock);
		/* 1:24:59 is wider than 24:59 and takes a smaller size on a phone */
		for (const id of ["fvClock", "sleepClock"]) $(id).classList.toggle("hr", clock.length > 5);
		if (!$("sleep").hidden) Dim.draw();
		if (on !== this.on) {
			this.on = on;
			$("fview").hidden = !on;
			document.body.classList.toggle("fv", on);
			window.layActs?.();
			if (on) this.show();
			else this.stay();
			Map3D.compose?.();
		}
		$("fview").classList.toggle("own", !!P.mine);
		if (on && myPhase() !== "focus") this.stay();
		else if (on && !this.tm && !this.calm()) this.show();
	},
	/* a break is for the body: something warm, a stretch, a look far away. One line, a new one every 40 seconds */
	REST: [
		["tea", "fvTea"],
		["stretch", "fvArms"],
		["look", "fvFar"]
	],
	turn: () => Math.floor(Math.max(0, S.breakEnd - now()) / 40e3) % 3,
	/* 英語・単語; without a note of my own the first thing on today's list that is not done */
	what: () => [S.subjName, S.memo || todoList().find(x => !x.done)?.t].filter(Boolean).join("・"),
	/* the buttons are here, and stay while something is open */
	show() {
		document.body.classList.remove("calm");
		clearTimeout(this.tm);
		this.tm = 0;
		const k = (this.k = {});
		if (!this.on || myPhase() !== "focus") return;
		/* counted from the first picture that shows them: a slow phone is still busy with sitting down */
		requestAnimationFrame(() =>
			requestAnimationFrame(() => {
				if (this.k === k) this.tm = setTimeout(() => this.hide(), this.STAY);
			})
		);
	},
	stay() {
		document.body.classList.remove("calm");
		clearTimeout(this.tm);
		this.tm = 0;
		this.k = null;
	},
	held: () =>
		askHold ||
		!!endArm ||
		!!document.querySelector("dialog[open]") ||
		["prof", "chatP", "spkP", "bcard", "places", "drawer", "reward", "travel"].some(isUp) ||
		(isUp("friends") && !$("friends").classList.contains("docked")),
	hide() {
		this.tm = 0;
		if (!this.on || myPhase() !== "focus") return;
		if (this.held()) return void (this.tm = setTimeout(() => this.hide(), 1000));
		/* the first three sessions say how to get the buttons back */
		if (this.tip == null) {
			this.tip = (P.calmN || 0) < this.TIPS;
			if (this.tip) {
				setP({calmN: (P.calmN || 0) + 1});
			}
		}
		$("fvTip").hidden = !this.tip;
		$("fvTip").textContent = t(matchMedia("(hover:hover)").matches ? "fvTipPc" : "fvTip");
		document.body.classList.add("calm");
	}
};
let idleT = 0;
function wake() {
	Dim.off();
	Presence.touchAt = performance.now();
	clearTimeout(idleT);
	idleT = setTimeout(() => {
		if (P.dim && myPhase() === "focus" && !document.hidden && !askHold && !Film.on) Dim.on();
	}, 60e3);
}
for (const ev of ["pointerdown", "keydown", "wheel"]) {
	addEventListener(
		ev,
		e => {
			/* a mouse that moves and clicks at once cannot have seen the buttons it just brought back. The time of the click itself counts, not the moment it is worked off: on a slow computer the picture of the room is drawn in between */
			const gone = !Film.on && (Calm.calm() || !$("sleep").hidden || e.timeStamp - Calm.woke < 300);
			Calm.ate = gone && ev === "pointerdown";
			if (Calm.on) Calm.show();
			/* a key that would press a button nobody sees only brings it back; in the dark every key only wakes */
			if (gone && ev === "keydown" && ["Enter", " "].includes(e.key) && (!$("sleep").hidden || keyOn(e))) {
				e.preventDefault();
				e.stopPropagation();
				wake();
			}
		},
		{capture: true}
	);
	addEventListener(ev, wake, {passive: true});
}
addEventListener(
	"click",
	e => {
		if (!Calm.ate || !e.detail) return;
		Calm.ate = false;
		e.preventDefault();
		e.stopPropagation();
		Music.unlock();
	},
	{capture: true}
);
{
	/* moving the mouse shows the buttons (and wakes the dark screen); a finger that turns the view keeps them */
	let way = 0,
		at = 0;
	addEventListener(
		"pointermove",
		e => {
			if (!Calm.on) return;
			if (e.timeStamp - at > 1000) way = 0;
			at = e.timeStamp;
			way += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
			if (e.pointerType !== "mouse" ? !e.buttons : way < 8) return;
			way = 0;
			/* from here to the first frame with the buttons nothing can be meant for them; then 0.3 s more */
			if (Calm.calm() || !$("sleep").hidden) {
				Calm.woke = Infinity;
				requestAnimationFrame(() => requestAnimationFrame(() => (Calm.woke = performance.now())));
			}
			if (!$("sleep").hidden) wake();
			Calm.show();
		},
		{passive: true}
	);
	addEventListener("focusin", () => Calm.on && Calm.calm() && Calm.show());
	/* a phone that is turned was taken in the hand; and the picture needs its new size */
	addEventListener("resize", () => $("sleep").hidden || wake());
}
$("sleep").addEventListener("click", wake);

/* ================= words of despair ================= */
/* somebody writes that they do not want to live any more: careTalk notices it before anything is sent. A chat line, a nickname, a dream, a subject, a group or a plan
   with such words is not kept and the kind card opens (openCare); plain() empties what an earlier version saved, so that no way to the server or to another tab stays open.
   tools/care-fixture.json has the sentences that must and must not match. Letters are brought into one form first, as _chat_norm in schema11.sql does:
   no spaces, no signs, no ー, katakana as hiragana. */
const CARE = (() => {
	/* 「〜にたい」 is also the beginning of 〜に対して, 大変, 体操, 対応, 体力, 体験, 大切, 大会, 態度, タイマー … */
	const no =
			"(?!して|した|する|しょう|へん|そう|やき|おう|いく|りょく|けん|ど|せつ|せき|せい|かい|ふう|ざい|いん|む|ぷ|とる|ま(?!じ|す)|がい|語|国|料理)",
		self = "(自分|じぶん|わたし|あたし|私|僕|ぼく|俺|おれ)(なんか|なんて|は|が|って)*";
	const any = new RegExp(
		[
			`(^|もう|まじ)しにて(え|ぇ|$)|氏にたい${no}|たひにたい|たひりたい`,
			`死のう(かな|と|か$|$)|死んでしまいた|死んでも(い|よ)い(?!ほど|くらい|ぐらい|から)|死んじゃいたい|死んだ(ほう|方)が(いい|まし|楽)|死(んだら|ねたら|ねば|ぬほうが|ぬ方が)楽|死ねたら(いい|な|$)|もう(死ぬ|しぬ)(?!ほど|気|き|まで|かと)|死ぬしかない|死ぬ方法`,
			"(殺|ころ)して(ほしい|欲しい|くれ(ない|$))|(誰か|だれか)(殺|ころ)して",
			"自殺(したい|しよう|しそう|を?考え|方法|の方法|未遂)|じさつ(したい|しよう|する)|首を?(吊|釣|つ)(り|る|ろう)(たい|しか|$)|(飛び(降り|おり)|とびおり)(たい|よう|る$)|(線路|電車|車道|ほむ)(に|へ)?(飛び(込み|こみ)|とびこみ)(たい|そう)",
			`(消え|きえ)(て(しまい|しま|(な|無)くなり)|ちゃい)?たい(?!ろ|ぬ|み)|いなくなりたい|生まれてこなければ|${self}(いない|居ない|消えた|きえた)(ほう|方)(が|の)(いい|まし)|目(が|を)?(覚め|さめ)なければいい`,
			"生き(て)?(いる|る|いく|く)?(の)?(が|も|に|を)?(つらい|辛い|しんどい|いや$|嫌|疲れ|つかれ|やめたい|辞めたい|やめよう)|生きて(い)?ても(意味|しかた|しょう)|生きて(い)?たくない|生きたくない|生き(て(い)?)?る(意味|価値)(が|も|は|って)?(ない|なんて|わから|分から)|人生(を|も|もう)*(やめ|辞め|終わらせ|おわらせ|終わりにし|おわりにし)たい",
			"りすとかっと(?!って|とは)|(りすか|あむか)(し(た|て|ちゃ|そう|よう|ま)|する|やめ|(の)?(あと|跡|傷))|自傷(行為)?(を|が)?(した|して|しちゃ|しそう|しよう|やめ|止ま|とま|癖)|自分を(傷つけ|きずつけ)|手首(を)?切|おばどず|薬を?(たくさん|いっぱい|大量に)(の|飲)",
			"kill(ing)?myself|wanttodie|wannadie|suicid"
		].join("|")
	);
	/* these only when something else stands before them (必死にたい…, 話しにたいして, mod した). Written as a pair, because Safari before 16.4 cannot read a pattern that looks back:
	   one such pattern, and the whole app did not start on an older iPhone */
	const unless = [
		[
			"必",
			"死にたい|死にたく(なる|なった|なってき)|死にた(すぎ|み|ひ)|死にて(え|ぇ|$)|死に方(を|が|って|は)?(教え|おしえ|知り|しり|調べ|考えて|さが|探|ない|$)"
		],
		["わた|あた|はな|話|ため|試", `しにたい${no}`],
		["[0-9]", `4にたい${no}`],
		["は|が", "自殺する(?!人|の)"],
		["[a-z]", "od(?:した|して|しちゃ|しそう|しよう)"]
	].map(([before, words]) => [new RegExp(`(${before})$`), new RegExp(words, "g")]);
	return s =>
		any.test(s) ||
		unless.some(([before, words]) => {
			words.lastIndex = 0;
			for (let m; (m = words.exec(s)); words.lastIndex = m.index + 1)
				if (!before.test(s.slice(0, m.index))) return true;
			return false;
		});
})();
const careTalk = s =>
	CARE(
		(s || "")
			.normalize("NFKC")
			.toLowerCase()
			.replace(/[^a-z0-9ぁ-ゖァ-ヺ一-鿿々〆]/g, "")
			.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96))
	);
const plain = s => (careTalk(s) ? "" : s || "");
/* a field with such words: emptied, the card opens */
const careStop = el => {
	if (!careTalk(el.value)) return false;
	el.value = "";
	openCare();
	return true;
};
