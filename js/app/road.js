/* The character ともる, the road with its stations, and the reader of the story. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./backup.js";
import {I18N} from "./words.js";
import {$, asset, esc} from "./base.js";
import {CATS, P, now, saveP, t} from "./prefs.js";
import {MAPS} from "./seats.js";
import {Day, sessions, timed, track} from "./records.js";
import {S} from "./clock.js";
import {msg} from "./toast.js";
import {myPhase} from "./todo.js";
import {careStop} from "./calm.js";
import {closeCard} from "./room.js";
import {INVITE_OPEN, UNLOCK, doneMin, hmFmt, invitedN} from "./places.js";
import {updateMenu} from "./bar.js";
import {Quests} from "./quests.js";
import {sideSkin} from "./reward.js";
import {switching} from "./go.js";
import {curView} from "./boot.js";
import * as AVM from "../avatar.js";
import * as DAY from "../day.js";
import {icon as ic} from "../icons.js";
import * as WAY from "../journey.js";
import * as UI from "../parts.js";
import * as QUEST from "../quests.js";
import {tomoruSVG} from "../tomoru.js";
export {totalMin, spriteColor, mySpirit, Road, Ch1, openBook, renderStory, nameSprite, setTmLast, renderTomoru};
/* ---- end of links ---- */
/* ================= the one road: the character of the student, its stations and the reader of the story =================
   When something opens and how the character looks stands in js/journey.js; the texts and pictures of the story in js/story.js, loaded when they are needed. */
Object.assign(I18N.ja, {
	farOff: "勉強を続けると開きます",
	wyT: "道のり",
	wyHelp: "道は、勉強した時間だけ進みます。お金では進みません。",
	wyHere: "いま\nここ",
	wyTotal: "これまでに{x}",
	wyLeft: "あと{x}",
	wyFirst: "はじめての集中のあとに",
	wyAlso: "{x}も",
	wyMore: "通ってきた道を、もっと見る（{n}）",
	wyNew: "新しい",
	wyRead: "読む",
	wyPlace: "建物「{x}」",
	wyLook: "服「{x}」",
	wyChap: "第{n}章「{x}」",
	wyEp: "お話「{x}」",
	wyStep: "灯り精「{x}」",
	wyGrow: "灯り精の新しい姿",
	wyStone: "記念の石「{x}時間」",
	wyQuest: "「{x}」",
	wyQuestN: "クエスト第{n}章　{d}/{g}",
	wySee: "見る",
	wySkin: "服「{x}」まで{left}",
	opPlace: "新しい建物が開きました",
	opLook: "新しい服が開きました",
	opChap: "新しいお話が開きました",
	opStep: "灯り精が育ちました",
	opStone: "記念の石に届きました",
	rwRead: "「{c}」を読む",
	rwNextSt: "次",
	spS1: "ひかりのたね",
	spS2: "ひかりの芽",
	spS3: "ふたば",
	spS4: "わかば",
	spS5: "つぼみ",
	spS6: "はなさき",
	spS7: "かぜのこ",
	spS8: "ほしのこ",
	spS9: "ひだまり",
	spNone: "まだ眠っています",
	spBorn: "はじめての集中のあとに生まれます",
	spNext: "つぎの姿まで あと{x}",
	spSlow: "つぎの姿へ、ゆっくり育っています",
	spMax: "いちばん大きく育ちました",
	spBright: "今日の目標に届いて、うれしそうです",
	spToday: "今日は{x}、いっしょに勉強しました",
	spFree: "今日はお休み。ゆっくりしています",
	spNight: "夜なので、うとうとしています",
	spAwake: "いつでも、となりにいます",
	spCol: "いまの色は、よく勉強している「{c}」の色です。",
	spColLater:
		"「わかば」に育つと、よく勉強する分野の色になります（理系は青、文系は橙、語学は緑、芸術は桃）。",
	bkOff: "お話を読みこめませんでした。つながってから、もう一度開いてください。"
});
const totalMin = doneMin;
const domCat = () => {
	const by = {};
	for (const s of timed) by[s.cat || "other"] = (by[s.cat || "other"] || 0) + s.min;
	return Object.entries(by).sort((a, b) => b[1] - a[1])[0]?.[0] || "other";
};
const SPRITE_COL = {sci: "#7fb6ff", hum: "#ffb36a", lang: "#8fe0a0", art: "#ffa3c4", other: "#fff4dc"};
const spriteColor = () =>
	WAY.stepOf(totalMin()) >= WAY.COLOUR_FROM ? SPRITE_COL[domCat()] || SPRITE_COL.other : WAY.BASE;
/* how it feels: glad when today's goal is reached, resting on a free day and at night. There is no sad one */
const spiritMood = () => {
	const v = Day.now();
	if (v.done) return "bright";
	return DAY.nightAt(new Date(now()).getHours()) || (!v.min && Day.week().met) ? "rest" : "awake";
};
const mySpirit = (o = {}) =>
	WAY.spiritSVG({step: WAY.stepOf(totalMin()), col: spriteColor(), mood: "awake", ...o});
/* the character as it stands in the pictures of the story: "seed" on the night it was born, otherwise as it is today */
const storyMe = k => (k === "seed" ? WAY.spiritSVG({step: 1}) : mySpirit({mood: k ? "bright" : "awake"}));
const Story = {
	mod: null,
	async load() {
		return (this.mod ||= await import("../story.js"));
	},
	/* the first picture of a chapter, for its stone */
	art: id => Story.mod.draw(Story.mod.BOOK[id][0][0], storyMe)
};
const STEP_NAME = ["spS1", "spS2", "spS3", "spS4", "spS5", "spS6", "spS7", "spS8", "spS9"];
const Road = {
	way: null,
	all(min) {
		/* five invited friends have opened every place: then places are no stations any more */
		const free = invitedN() >= INVITE_OPEN,
			/* the place a friend's first 25 minutes have opened is a present, not a station */
			h = Math.floor(min / 600) + (free ? "f" : P.invPlace || "");
		if (this.way?.h !== h)
			this.way = {
				h,
				R: WAY.road({
					places: free ? {} : Object.fromEntries(Object.entries(UNLOCK).filter(([id]) => id !== P.invPlace)),
					looks: Object.fromEntries(
						Object.entries(AVM.SKIN_UNLOCK)
							.filter(([, u]) => u.min > 0)
							.map(([k, u]) => [k, u.min])
					),
					to: min
				})
			};
		return this.way.R;
	},
	next(min) {
		return WAY.nextOf(this.all(min), min);
	},
	/* the name of one thing; before it opens the next form of the character is a surprise */
	name(x, open = true) {
		return x.k === "place"
			? t("wyPlace", {x: t(MAPS[x.id].name)})
			: x.k === "look"
				? t("wyLook", {x: AVM.PRESETS[x.id].name})
				: x.k === "chap"
					? t("wyChap", {n: x.id, x: WAY.TITLE[x.id]})
					: x.k === "ep"
						? t("wyEp", {x: WAY.TITLE[x.id]})
						: x.k === "step"
							? open
								? t("wyStep", {x: t(STEP_NAME[x.id - 1])})
								: t("wyGrow")
							: t("wyStone", {x: x.id});
	},
	/* what a session opened, on the way and by the number of sessions or days. P.lookOn: the clothes that were open the last time */
	news(was, tot) {
		const open = openLooks(),
			had = P.lookOn || open,
			got = WAY.openedOf(this.all(tot), was, tot).filter(x => x.k !== "look" || !had.includes(x.id));
		for (const id of open)
			if (!had.includes(id) && !got.some(x => x.k === "look" && x.id === id)) got.push({k: "look", id});
		if (open.join() !== had.join() || !P.lookOn) {
			P.lookOn = open;
			saveP();
		}
		return got;
	},
	/* on the reward card: the first thing large, the others in one line. The first card has its own words for the character and the story */
	told(got, first) {
		const L = first ? got.filter(x => x.k === "place") : got,
			x = L[0],
			also = L.slice(1);
		if (!x) return "";
		const label = {
				place: "opPlace",
				look: "opLook",
				chap: "opChap",
				ep: "opChap",
				step: "opStep",
				stone: "opStone"
			}[x.k],
			what =
				x.k === "place"
					? t(MAPS[x.id].name)
					: x.k === "look"
						? AVM.PRESETS[x.id].name
						: x.k === "step"
							? t(STEP_NAME[x.id - 1])
							: x.k === "stone"
								? t("hmH0", {h: x.id})
								: WAY.TITLE[x.id];
		return `<p class="ru">${UI.tile({place: "door", look: "store", chap: "book", ep: "book", step: "heart", stone: "places"}[x.k], "mint")}<span><small>${esc(t(label))}</small><b${x.k === "place" ? ` data-place="${x.id}"` : ""}>${esc(what)}</b>${also.length ? `<span class="also">${esc(t("wyAlso", {x: also.map(a => this.name(a)).join("、")}))}</span>` : ""}</span></p>`;
	},
	/* on the reward card: the next station, with a bar */
	line(tot) {
		const n = this.next(tot);
		return `<div class="rn"><p>${esc(t("rwNextSt"))}：${esc(this.name(n.items[0], false))}<span>${esc(t("wyLeft", {x: hmFmt(n.left)}))}</span></p>${UI.bar(n.pct / 100, t("rwNextSt"), {tone: "mint"})}</div>`;
	},
	/* a dot: a chapter or an episode opened that was neither read nor seen on this page yet */
	fresh() {
		const m = sessions.length ? totalMin() : 0;
		return (
			m > 0 &&
			WAY.openedOf(this.all(m), P.stSeen || 0, m).some(
				x => (x.k === "chap" || x.k === "ep") && !P.read?.[x.id]
			)
		);
	},
	/* ---- the page ---- */
	SHOW: 7,
	full: false,
	draw() {
		const m = totalMin(),
			R = this.all(m),
			n = this.next(m),
			at = R.findIndex(s => s.at > m),
			done = R.slice(0, at).reverse(),
			shown = this.full ? done : done.slice(0, this.SHOW),
			rows = [];
		/* from the top: two stones that say nothing yet, the next station, the student, and the way back to the first evening */
		for (const s of [R[at + 2], R[at + 1]])
			rows.push({
				cls: "later ahead",
				s,
				html: `<div class="row"><span class="stn"></span></div>`,
				quiet: true
			});
		rows.push({
			cls: "next ahead",
			html: `<div class="row">${this.stone(n.items[0], true)}<span class="tx"><b${this.at(n.items[0])}>${esc(this.name(n.items[0], false))}</b>${
				n.items.length > 1
					? `<small>${esc(
							t("wyAlso", {
								x: n.items
									.slice(1)
									.map(x => this.name(x, false))
									.join("、")
							})
						)}</small>`
					: ""
			}${m > 0 ? `<span class="left">${esc(t("wyLeft", {x: hmFmt(n.left)}))}</span><span class="ubar"><i style="width:${n.pct.toFixed(0)}%"></i></span>` : `<span class="left">${esc(t("wyFirst"))}</span>`}</span></div>`
		});
		rows.push({
			cls: "here",
			html: `<div class="row"><span class="stn">${esc(t("wyHere")).replace("\n", "<br>")}</span><span class="tx"><b>${esc(t("wyTotal", {x: hmFmt(m)}))}</b></span></div>${this.side()}`
		});
		for (const s of shown) {
			const read = s.items.find(x => x.k === "chap" || x.k === "ep"),
				x = read || s.items[0],
				rest = s.items.filter(y => y !== x),
				text = `<span class="tx"><b${this.at(x)}>${esc(this.name(x))}</b><small>${read && !P.read?.[read.id] ? `<span class="newtag">${esc(t("wyNew"))}</span>` : ""}${s.at > 1 && x.k !== "stone" ? esc(hmFmt(s.at)) : ""}</small>${rest.length ? `<small class="also">${esc(t("wyAlso", {x: rest.map(y => this.name(y)).join("、")}))}</small>` : ""}</span>`;
			rows.push({
				cls: read ? "story-row" : "",
				html: read
					? `<button type="button" class="row" data-ch="${read.id}">${this.stone(x)}${text.replace(/<\/span>$/, `<span class="read">${esc(t("wyRead"))}</span></span>`)}</button>`
					: `<div class="row">${this.stone(x)}${text}</div>`
			});
		}
		const pos = i => [0, 1, 2, 1][(i + 3) % 4];
		$("road").innerHTML = rows
			.map((r, i) => {
				const a = pos(i),
					b = pos(i + 1),
					last = i === rows.length - 1;
				return `<li class="${r.cls}" style="--i:${a}"${r.quiet ? ' aria-hidden="true"' : ""}>${last ? "" : `<svg class="seg" viewBox="0 0 2 100" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M${a} 0C${a} 45 ${b} 55 ${b} 100"/><path class="in" vector-effect="non-scaling-stroke" d="M${a} 0C${a} 45 ${b} 55 ${b} 100"/></svg>`}${r.html}</li>`;
			})
			.join("");
		$("roadMore").hidden = shown.length === done.length;
		$("roadMore").textContent = t("wyMore", {n: done.length - shown.length});
	},
	/* the name of a place carries its key: the letters of its own sign may be put there */
	at: x => (x.k === "place" ? ` data-place="${esc(x.id)}"` : ""),
	/* the picture on a stone. The pictures of the story come when its pages are there */
	stone(x, next) {
		if (x.k === "place")
			return `<span class="stn"><img src="${asset(`places/s/${x.id}.webp`)}" width="480" height="300" alt="" decoding="async" data-gone></span>`;
		if (x.k === "step")
			return `<span class="stn sky">${next ? WAY.spiritSVG({step: 0, near: true}) : WAY.spiritSVG({step: x.id, near: true, col: x.id >= WAY.COLOUR_FROM ? spriteColor() : WAY.BASE})}</span>`;
		if (x.k === "look") return `<span class="stn">${ic("person")}</span>`;
		if (x.k === "stone") return `<span class="stn">${x.id}</span>`;
		return !next && Story.mod
			? `<span class="stn sky">${Story.art(x.id)}</span>`
			: `<span class="stn">${x.k === "chap" ? x.id : ic("book")}</span>`;
	},
	/* what does not count hours stands beside the road: the quest book, and clothes that open after a number of sessions or days */
	side() {
		const c = Quests.now(),
			s = sideSkin();
		if (!sessions.length || (!c && !s)) return "";
		return `<div class="side">${c ? `<button type="button" data-side="quest">${ic("quest")}<span><b>${esc(t("wyQuest", {x: WAY.TITLE[c.id]}))}</b>${esc(t("wyQuestN", {n: c.id, d: c.d, g: QUEST.NEED}))}</span><span class="go">${esc(t("wySee"))}</span></button>` : ""}${s ? `<p>${ic("person")}<span>${esc(t("wySkin", {x: s.name, left: s.left}))}</span></p>` : ""}</div>`;
	}
};
const openLooks = () => {
	const st = Day.looks();
	return Object.keys(AVM.PRESETS).filter(k => AVM.skinStatus(k, st).open);
};
/* saved data from before the road: what is open already is not news. The chapters that wait there are marked on the road, without a dot in the menu */
if (!P.lookOn || !Number.isFinite(P.stSeen)) {
	P.lookOn ||= openLooks();
	if (!Number.isFinite(P.stSeen)) P.stSeen = totalMin();
	saveP();
}
/* the first chapter is the present for the first session. It never stands on the reward card itself: it is offered once that card is closed, and until it was answered; later it waits under 物語 */
Object.assign(I18N.ja, {
	s1T: "物語の第1章が開きました",
	s1P: "はじめての集中のごほうびです。「{c}」を、いま読みますか？",
	s1Go: "読む",
	s1No: "あとで"
});
const Ch1 = {
	/* 1: earned, 2: answered */
	offer() {
		if (
			P.ch1 !== 1 ||
			switching ||
			curView !== "room" ||
			!["idle", "break"].includes(S.phase) ||
			!$("reward").hidden ||
			!$("bcard").hidden ||
			document.querySelector("dialog[open]")
		)
			return;
		if (P.read?.[1]) return this.done();
		const c = $("bcard");
		c.className = "bcard mid ch1";
		c.dataset.k = "";
		c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><div class="ch1art"></div><h3>${esc(t("s1T"))}</h3><p>${esc(t("s1P", {c: WAY.TITLE[1]}))}</p><div class="acts"><button type="button" class="btn" data-w="read">${esc(t("s1Go"))}</button><button type="button" class="btn" data-w="later">${esc(t("s1No"))}</button></div>`;
		c.hidden = false;
		const art = c.querySelector(".ch1art");
		Story.load().then(
			T => (art.innerHTML = T.draw(T.BOOK[1][2][0], storyMe)),
			() => art.remove()
		);
		const shut = () => {
			this.done();
			closeCard();
		};
		c.querySelector(".x").onclick = c.querySelector("[data-w=later]").onclick = shut;
		c.querySelector("[data-w=read]").onclick = () => {
			shut();
			openBook(1);
		};
	},
	done() {
		P.ch1 = 2;
		saveP();
	},
	/* the card of the next session comes instead */
	yield() {
		if ($("bcard").classList.contains("ch1")) $("bcard").hidden = true;
	}
};
/* ---- the reader: the whole screen, a tap goes on, a picture of its own on every page ---- */
let bookCh = 1,
	bookPg = 0;
async function openBook(ch) {
	try {
		await Story.load();
	} catch (e) {
		msg("bkOff");
		return;
	}
	if (!Story.mod.BOOK[ch] || $("book").open) return;
	bookCh = ch;
	bookPg = 0;
	drawBook();
	P.read = P.read || {};
	if (!P.read[ch]) track("story_read", {n: ch});
	P.read[ch] = 1;
	saveP();
	updateMenu();
	try {
		$("book").showModal();
	} catch (e) {
		$("book").setAttribute("open", "");
	}
}
function drawBook() {
	const pages = Story.mod.BOOK[bookCh],
		[art, txt] = pages[bookPg],
		last = bookPg === pages.length - 1;
	$("bookArt").innerHTML = Story.mod.draw(art, storyMe);
	/* one word that the browser would break in two on a narrow phone */
	$("bookTxt").innerHTML = esc(txt).replace(/いつのまにか/g, '<span class="nb">$&</span>');
	$("bookTxt").scrollTop = 0;
	$("bookNo").textContent = Road.name({k: +bookCh ? "chap" : "ep", id: bookCh});
	$("bookDots").innerHTML =
		pages.length > 1 ? pages.map((_, i) => `<i${i === bookPg ? ' class="on"' : ""}></i>`).join("") : "";
	$("bookPrev").style.visibility = bookPg ? "" : "hidden";
	$("bookNext").textContent = t(last ? "bookEnd" : "bookNext");
}
function turnPage(d) {
	const n = Story.mod.BOOK[bookCh].length,
		to = bookPg + d;
	if (to < 0 || to >= n) return false;
	bookPg = to;
	drawBook();
	return true;
}
$("bookPrev").onclick = () => turnPage(-1);
$("bookNext").onclick = () => turnPage(1) || $("book").close();
$("bookX").onclick = () => $("book").close();
/* a tap on the picture or the words goes on; the last page stays until it is closed */
$("bookArt").onclick = $("bookTxt").onclick = () => turnPage(1);
$("book").addEventListener("keydown", e => {
	if (e.key === "ArrowRight") turnPage(1);
	if (e.key === "ArrowLeft") turnPage(-1);
});
$("book").addEventListener("close", () => {
	if (curView === "story") Road.draw();
});
function renderStory() {
	const m = totalMin(),
		g = WAY.growOf(m),
		mood = spiritMood(),
		v = Day.now();
	$("sprite").innerHTML =
		`<svg class="rg" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96"/>${m > 0 && g.pct > 0 ? `<circle class="on" cx="100" cy="100" r="96" pathLength="100" stroke-dasharray="${g.pct.toFixed(1)} 100"/>` : ""}</svg><span class="sky">${mySpirit({mood, near: true, still: false})}</span>`;
	$("spriteName").innerHTML =
		m > 0
			? P.spName
				? `${esc(P.spName)}<span>（${t(STEP_NAME[g.n - 1])}）</span>`
				: t(STEP_NAME[g.n - 1])
			: t("spNone");
	$("spriteEdit").hidden = m <= 0;
	$("spriteEdit").open = false;
	$("spriteIn").value = P.spName || "";
	/* the way to the next form as a number only when it is near: far numbers do not help anybody */
	$("spriteSub").textContent =
		m === 0
			? t("spBorn")
			: !g.left
				? t("spMax")
				: g.left <= 600
					? t("spNext", {x: hmFmt(g.left)})
					: t("spSlow");
	$("spriteDay").hidden = m === 0;
	$("spriteDay").textContent = t(
		mood === "bright"
			? "spBright"
			: v.min
				? "spToday"
				: mood === "awake"
					? "spAwake"
					: Day.week().met
						? "spFree"
						: "spNight",
		{x: hmFmt(v.min)}
	);
	$("spriteCat").textContent =
		g.n >= WAY.COLOUR_FROM ? t("spCol", {c: t(CATS[domCat()]?.[0] || CATS.other[0])}) : t("spColLater");
	Road.full = false;
	Road.draw();
	if (m > (P.stSeen || 0)) {
		P.stSeen = m;
		saveP();
		updateMenu();
	}
	if (!Story.mod)
		Story.load().then(
			() => curView === "story" && Road.draw(),
			() => {}
		);
}
$("sprite").onclick = () => {
	const b = $("sprite");
	b.classList.remove("hop");
	void b.offsetWidth;
	b.classList.add("hop");
};
Object.assign(I18N.ja, {spEdit: "名前を変える", spOk: "決める"});
/* the name of the character stays on this device. Words of despair are not kept as a name: the numbers to call open instead */
const nameSprite = el => {
	if (careStop(el)) return false;
	P.spName = el.value.replace(/\s+/g, " ").trim().slice(0, 10);
	saveP();
	return true;
};
$("spriteForm").onsubmit = e => {
	e.preventDefault();
	if (nameSprite($("spriteIn"))) renderStory();
};
$("road").onclick = e => {
	const b = e.target.closest("[data-ch]");
	if (b) return openBook(+b.dataset.ch || b.dataset.ch);
	if (e.target.closest("[data-side=quest]")) Quests.open();
};
$("roadMore").onclick = () => {
	Road.full = true;
	Road.draw();
};
/* Tomoru speaks: mirror of the message line, with a quiet default */
const tomoruIdle = () =>
	S.phase === "focus" || (S.phase === "exam" && !S.blocks?.[S.i]?.brk)
		? t("tmFocus")
		: S.phase === "break"
			? t("tmBreak")
			: P.seat < 0
				? t("tmPick")
				: t("tmReady");
let tmLast = "";
const setTmLast = v => (tmLast = v);
function renderTomoru() {
	const said = $("msg").textContent.trim();
	const sleep = myPhase() === "focus" && !said;
	const txt = said || tomoruIdle(),
		key = txt + sleep;
	if (key === tmLast) return;
	tmLast = key;
	$("tmFace").innerHTML = tomoruSVG(sleep ? "sleep" : "happy");
	$("tmSay").textContent = txt;
}
new MutationObserver(renderTomoru).observe($("msg"), {childList: true, characterData: true, subtree: true});
