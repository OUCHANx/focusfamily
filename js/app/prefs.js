/* P, everything about the student that is saved, and the steps that bring older data up to date; t() for the words, now() for the time. */
/* ---- links: written by tools/fmt.mjs ---- */
import {merge3, store} from "./store.js";
import {I18N} from "./words.js";
import {$, copyOf, dayDiff, dayKey, isObj} from "./base.js";
import {Lock} from "./lock.js";
import {ccCame} from "./creator.js";
import * as AVM from "../avatar.js";
import {iconSheet} from "../icons.js";
import * as LOG from "../log.js";
export {MIGRATIONS, AV_SKIN, AV_HC, SKC, HCC, SKIN_ORDER, AV, AVX, myLook, COLORS, COLOR_NAMES, CATS, uid, TPL, P,
	saveP, setP, setPlace, placeNow, indoors, atDesk, visiting, placeId, DICT, DEV, t, applyI18n, NOW, setNOW, now, hash,
	subjOf};
/* ---- end of links ---- */
/* ---------- data version: P.v counts the steps that already ran on this device ----------
   A change of what a saved field means is a new step at the END of this list; steps are never changed or taken out. Each gets {prefs, sessions, mycity, timer} as saved and changes them in place; it must also work on an empty profile. Tested with tools/fixtures/ by tools/savetest.mjs. */
/* the things that stand in a new home: [thing, x, z] */
const STARTER = [
	["flower", 5, 2],
	["flower", 5, 4],
	["tree", 7, 0],
	["lamp", 7, 6],
	["path", 2, 6],
	["path", 2, 7],
	["path", 2, 8],
	["bush", 0, 7]
];
const MIGRATIONS = [
	/* 1: the first things for My Home, each given once. Since 24 December 2026 whoever has nothing saved yet begins with 100 あかり instead of 500, so that the second or third session buys something chosen, and without the floor lamp */
	({prefs: Q, sessions, mycity: M}) => {
		M.items = Array.isArray(M.items) ? M.items : [];
		M.inv = isObj(M.inv) ? M.inv : {};
		M.nk = M.nk || 1;
		if (!M.seeded) {
			M.akari =
				(sessions.length || Object.keys(Q).some(k => k !== "v") ? 500 : 100) +
				Math.floor(sessions.reduce((a, s) => a + (+s.min || 0), 0));
			M.inv = {tree: 2, lamp: 2, bench: 1, flower: 3, path: 8};
			M.seeded = true;
		}
		if (!M.kkGift) {
			for (const [k, n] of [
				["sofa", 1],
				["rug", 1],
				["cactus", 2],
				["frame", 1]
			])
				M.inv[k] = (M.inv[k] || 0) + n;
			M.kkGift = true;
		}
		if (!M.starter) {
			if (!M.items.length) for (const [t2, x, z] of STARTER) M.items.push({k: M.nk++, t: t2, x, z, r: 0});
			M.starter = true;
		}
	},
	/* 2: a length chosen by the student is a number, no longer the letter "c" */
	({timer: T}) => {
		if (T.mode === "c") T.mode = Math.max(5, Math.min(180, +T.custom || 25));
	},
	/* 3: the day starts at 4:00 in local time; the first day used to be the date in London, the to-do list the date from midnight */
	({prefs: Q, sessions}) => {
		const today = dayKey(Date.now()),
			first = sessions.length ? dayKey(Math.min(...sessions.map(s => +s.start || Date.now()))) : "";
		if (Q.firstDay && first && Math.abs(dayDiff(Q.firstDay, first)) === 1) Q.firstDay = first;
		if (Q.firstDay > today) Q.firstDay = today;
		if (Q.todo?.day > today) Q.todo.day = today;
	},
	/* 4: the rhythm of the week takes the place of the endless streak, and sessions count for looks and quests from 15 minutes on. Nothing that was reached is lost: the longest streak of the saved records and the number of short sessions are kept in rh */
	({prefs: Q, sessions}) => {
		const days = [...new Set(sessions.filter(s => +s.min > 0).map(s => dayKey(+s.start)))].sort();
		let n = 0,
			d = 0;
		days.forEach((k, i) => {
			n = i && dayDiff(days[i - 1], k) === 1 ? n + 1 : 1;
			d = Math.max(d, n);
		});
		const H = isObj(Q.rh) ? Q.rh : {};
		Q.rh = {
			d: Math.max(H.d || 0, d),
			w: H.w || 0,
			s: Math.max(H.s || 0, sessions.filter(s => +s.min < 15).length)
		};
	},
	/* 5: quests have ten chapters, any four of five tasks finish one, and there are no coins without a shop for them. The chapter that was open stays open and counts everything since the first day; what was finished for a task that is gone is paid;
	   a coin becomes 6 あかり, the rate at which the two things for coins (王冠, 星めがね) now cost あかり */
	({prefs: Q, sessions, mycity: M}) => {
		const c = isObj(Q.qc) ? Q.qc : {},
			b = isObj(Q.qb) ? Q.qb : {},
			min = sessions.reduce((a, s) => a + (+s.min || 0), 0),
			/* the first garden was not placed by the student; until 24 December 2026 its lamp stood at 5, 6 */
			start = [...STARTER.map(x => x.join("")), "lamp56"];
		if (!isObj(Q.qAt)) {
			Q.qAt = {1: 0};
			for (const n of [1, 2]) if (b[n]) Q.qAt[n + 1] = 0;
			if (b[1] && !c["2-gift"] && Q.giftsSent > 0) {
				M.akari = (+M.akari || 0) + 30;
				Q.qc = {...c, "2-gift": true};
			}
			if (b[2] && !c["3-open5"] && min >= 60) {
				M.akari = (+M.akari || 0) + 60;
				Q.qc = {...Q.qc, "3-open5": true};
			}
			/* p: when the student put it down; 1 = before this was written down */
			for (const x of Array.isArray(M.items) ? M.items : [])
				if (isObj(x) && !x.p && !start.includes(`${x.t}${x.x}${x.z}`)) x.p = 1;
		}
		if (M.coins > 0) {
			M.coinIn = M.coins * 6;
			M.akari = (+M.akari || 0) + M.coinIn;
			M.coins = 0;
		}
	}
];
/* entries that nobody can use (half of a damaged text, a backup written by hand) are taken out at every start, before anything reads them; good data stays as it is */
function tidy({prefs: Q, sessions: R, mycity: M, timer: T}) {
	const text = x => typeof x === "string" && x.trim() !== "",
		num = (x, d) => (Number.isFinite(+x) && x !== null && x !== "" ? +x : d),
		rows = (a, good) => (Array.isArray(a) ? a.filter(x => isObj(x) && good(x)) : []),
		cat = c => (["sci", "hum", "lang", "art", "other"].includes(c) ? c : "other"),
		key = (x, i) => (text(x.id) || Number.isFinite(x.id) ? x.id : "r" + Date.now().toString(36) + i);
	for (const k of ["nick", "dream", "color", "map", "curSubj", "helloD", "nightD", "planD", "spName"])
		if (k in Q && typeof Q[k] !== "string") delete Q[k];
	if ("read" in Q && !isObj(Q.read)) delete Q.read;
	for (const k of ["lookOn", "placeOn"]) if (k in Q && !Array.isArray(Q[k])) delete Q[k];
	for (const k of ["qc", "qb", "qAt", "qn"]) if (k in Q && !isObj(Q[k])) delete Q[k];
	if ("subjects" in Q)
		Q.subjects = rows(Q.subjects, x => text(x.name)).map((x, i) => ({
			...x,
			id: key(x, i),
			cat: cat(x.cat),
			goal: Math.max(0, num(x.goal, 0))
		}));
	if ("exams" in Q)
		Q.exams = rows(
			Q.exams,
			x => text(x.name) && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && !isNaN(Date.parse(x.date))
		).map((x, i) => ({...x, id: key(x, i)}));
	if ("todo" in Q) {
		if (isObj(Q.todo) && text(Q.todo.day)) Q.todo.items = rows(Q.todo.items, x => text(x.t));
		else delete Q.todo;
	}
	for (const k of ["goalMin", "goalWas"]) if (k in Q && !(num(Q[k], 0) > 0)) delete Q[k];
	if ("planX" in Q && !(isObj(Q.planX) && Array.isArray(Q.planX.ids))) delete Q.planX;
	if ("rh" in Q) {
		const H = isObj(Q.rh) ? Q.rh : {};
		Q.rh = {d: Math.max(0, num(H.d, 0)), w: Math.max(0, num(H.w, 0)), s: Math.max(0, num(H.s, 0))};
	}
	if ("own" in Q) {
		const O = isObj(Q.own) ? Q.own : {};
		for (const k of Object.keys(O)) {
			const r = rows(O[k]?.rows, x => text(x.s) && num(x.min, 0) > 0).map(x => ({...x, min: num(x.min, 50)}));
			if (r.length) O[k] = {...O[k], rows: r, brk: Math.max(0, num(O[k].brk, 10))};
			else delete O[k];
		}
		Q.own = O;
	}
	for (let i = R.length; i--;)
		if (!isObj(R[i]) || !Number.isFinite(R[i].start) || !Number.isFinite(R[i].min)) R.splice(i, 1);
		else {
			const s = R[i];
			if ("feel" in s && !LOG.FEEL.includes(s.feel)) delete s.feel;
			for (const k of ["ed", "was"]) if (k in s && !(s[k] > 0)) delete s[k];
		}
	if ("items" in M) M.items = rows(M.items, x => text(x.t));
	if ("inv" in M) M.inv = isObj(M.inv) ? M.inv : {};
	for (const k of Object.keys(M.inv || {})) M.inv[k] = num(M.inv[k], 0);
	for (const k of ["akari", "coins"]) if (k in M) M[k] = Math.max(0, num(M[k], 0));
	if ("nk" in M) M.nk = num(M.nk, 1);
	if ("custom" in T) T.custom = num(T.custom, 40);
	if ("mode" in T && T.mode !== "c") T.mode = num(T.mode, 25);
}
function migrate(D) {
	let v = D.prefs.v | 0;
	for (; v < MIGRATIONS.length; v++) {
		const next = copyOf(D);
		try {
			MIGRATIONS[v](next);
		} catch (e) {
			console.warn("migration", v + 1, e);
			break;
		}
		Object.assign(D, next);
	}
	D.prefs.v = Math.max(D.prefs.v | 0, v);
	return D;
}
{
	const D = {
			prefs: store.get("prefs", {}),
			sessions: store.get("sessions", []),
			mycity: store.get("mycity", {}),
			timer: store.get("timer", {})
		},
		was = Object.fromEntries(Object.entries(D).map(([k, x]) => [k, JSON.stringify(x)]));
	tidy(D);
	if ((D.prefs.v | 0) < MIGRATIONS.length) migrate(D);
	for (const k in was) if (JSON.stringify(D[k]) !== was[k]) store.set(k, D[k]);
}
const AV_SKIN = AVM.SKINS,
	AV_HC = AVM.HAIR_COLS;
/* palette index or a freely picked "#rrggbb"; the creator lists skin light to dark (indices stay stable for saved avatars) */
const SKC = v => (typeof v === "string" ? v : AV_SKIN[v | 0] || AV_SKIN[0]),
	HCC = v => (typeof v === "string" ? v : AV_HC[v | 0] || AV_HC[0]),
	SKIN_ORDER = [5, 4, 0, 1, 2, 6, 3, 7, 8, 9];
/* avatar: saved as slot items + colours (js/avatar.js, v2); AV() gives the older shape the 3D code reads */
const AV = () =>
	Object.assign(
		{hair: 0, hc: 0, skin: 0, eyes: 0},
		P.avatar ? AVM.legacy(AVM.normalize(P.avatar, P.color)) : {}
	);
const AVX = () => AVM.normalize(P.avatar, P.color);
/* the whole person as js/chibi.js (CH) wants it: face, hair, clothes, things */
const myLook = CH => AVM.lookOf(CH, AVX());
const CLOTH_DEF = "#3b4678";
const COLORS = ["#e4584f", "#4f96e0", "#5fae7c", "#f0b45c", "#a08be0", "#ff9f6a", "#f3e3c4", "#3fb0a4"];
/* what the colours are called for somebody who does not see them */
const COLOR_NAMES = ["赤", "青", "緑", "からし色", "紫", "だいだい", "生成り", "青緑"];
const CATS = {
	sci: ["catSci", "#5aa0ff"],
	hum: ["catHum", "#ff9a4a"],
	lang: ["catLang", "#6fcf8f"],
	art: ["catArt", "#ff8fb0"],
	other: ["catOther", "#e8e4f0"]
};
const uid = () => Math.random().toString(36).slice(2, 9);
const TPL = {
	tplUni: [
		["英語", "English", "lang"],
		["数学", "Math", "sci"],
		["国語", "Japanese", "hum"],
		["物理", "Physics", "sci"],
		["化学", "Chemistry", "sci"],
		["生物", "Biology", "sci"],
		["日本史", "Japanese history", "hum"],
		["世界史", "World history", "hum"],
		["地理", "Geography", "hum"],
		["公共・倫理・政経", "Civics", "hum"],
		["情報", "Informatics", "sci"]
	],
	tplHigh: [
		["英語", "English", "lang"],
		["数学", "Math", "sci"],
		["国語", "Japanese", "hum"],
		["理科", "Science", "sci"],
		["社会", "Social studies", "hum"]
	],
	tplQual: [
		["簿記", "Bookkeeping", "other"],
		["TOEIC", "TOEIC", "lang"],
		["英検", "Eiken", "lang"],
		["宅建", "Real estate", "other"],
		["基本情報", "IT Passport", "sci"]
	]
};
const lang0 = "ja";
/* no flags: which country somebody is from is not shown and not sent. The empty text also clears the two letters that an earlier version guessed from the browser language and stored */
/* the icons are drawn in js/icons.js and stand once in a hidden sheet */
iconSheet();
const P = Object.assign(
	{
		lang: lang0,
		nick: "",
		color: COLORS[1],
		lp: false,
		react: true,
		dim: true,
		seat: -1,
		solo: false,
		map: "grand",
		city: false,
		mine: false,
		dream: "",
		id: uid() + uid(),
		subjects: [
			["英語", "English", "lang"],
			["数学", "Math", "sci"],
			["国語", "Japanese", "hum"],
			["その他", "Other", "other"]
		].map(([j, e, c]) => ({id: uid(), name: lang0 === "ja" ? j : e, cat: c, goal: 0})),
		exams: [],
		curSubj: "",
		ana: true,
		tester: "",
		onboarded: false,
		asked3: false,
		asked7: false,
		firstDay: "",
		day1: ""
	},
	store.get("prefs", {})
);
{
	const q = new URLSearchParams(location.search).get("t");
	if (q && /^[A-Za-z0-9_-]{1,16}$/.test(q)) P.tester = q;
}
if (!P.firstDay) P.firstDay = dayKey(Date.now());
if (!Array.isArray(P.subjects) || !P.subjects.length)
	P.subjects = [{id: uid(), name: "その他", cat: "other", goal: 0}];
if (!Array.isArray(P.exams)) P.exams = [];
/* the six fields of the place (setPlace) as they were before a visit to a friend's home, null without one. A visit belongs to this page alone: as long as it lasts, whoever saves P saves these instead of the place on the screen */
let before = null;
const saveP = () => store.set("prefs", before ? {toJSON: () => ({...P, ...before})} : P);
/* the way to change a field: setP({goal: 60}) writes it and keeps it in one go, undefined takes the field out. saveP() alone is for what was changed inside a field (P.exams.push(…)) */
const setP = patch => {
	for (const [k, v] of Object.entries(patch))
		if (v === undefined) delete P[k];
		else P[k] = v;
	return saveP();
};
/* ---------- where the student is ----------
   Six saved fields: city = in the town, mine = in My Home (neither: in the study room map), homeSit = at the desk there, seat = the chair in the room map (-1: none), solo = with a solo card.
   A chair is kept while the student walks through the town, so seat alone does not say "sitting there": Bar.seated() does. Only setPlace() writes these fields:
     {town: true}, {home: true}, {room: "grand"}    walks there
     {seat: 12}, {seat: -1}                         sits down; gets up, and the solo card goes back with the chair (unless solo is named, too)
     {solo: true}, {desk: true}                     the solo card; the desk at home
     {map: "grand"}                                 only the room that is remembered, wherever the student is
     {at: placeNow()}                               all six as they were
     {home: true, visit: true}                      in the home of a friend (js/app/visit.js). Every other walk ends the visit
   {keep: false}: written, but not kept on the device. Every such call stands with its reason in tools/statecheck.mjs */
function setPlace(
	{town, home, room, map = room, seat, solo = seat < 0 ? false : undefined, desk, at, visit},
	{keep = true} = {}
) {
	if (visit)
		before ??= {map: P.map, seat: P.seat, city: P.city, mine: P.mine, homeSit: P.homeSit, solo: P.solo};
	else if (at || town || home || room) before = null;
	if (at) [P.map, P.seat, P.city, P.mine, P.homeSit, P.solo] = at;
	if (town || home || room) {
		P.city = !!town;
		P.mine = !!home;
	}
	if (map !== undefined) P.map = map;
	if (seat !== undefined) P.seat = seat;
	if (solo !== undefined) P.solo = solo;
	if (desk !== undefined) P.homeSit = desk;
	if (keep) saveP();
}
const placeNow = () => [P.map, P.seat, !!P.city, !!P.mine, !!P.homeSit, !!P.solo];
/* in a study room, with or without a chair (inRoom() also asks whether the student is just on the way) */
const indoors = () => !P.city && !P.mine;
/* at the own desk at home */
const atDesk = () => !!P.mine && !!P.homeSit;
/* in My Home and in a friend's home P.mine is true, only here it is somebody else's */
const visiting = () => !!before;
/* the name of the place: "city", "my", "visit" or the room */
const placeId = () => (P.city ? "city" : P.mine ? (before ? "visit" : "my") : P.map);
/* another tab changed something: taken over here, except where this tab is in the town */
store.here.prefs = () => P;
store.live.prefs = (x, base) => {
	const here = ["id", "map", "seat", "solo", "city", "mine", "homeSit"],
		locked = !!P.lock,
		had = !!P.avatar,
		n = merge3(base || {}, P, x);
	for (const k of here) n[k] = P[k];
	for (const k of Object.keys(P)) if (!(k in n)) delete P[k];
	Object.assign(P, n);
	Letters.set(P);
	if (!!P.lock !== locked) queueMicrotask(() => Lock.came());
	if (!had && P.avatar) queueMicrotask(() => ccCame());
};
/* the page was closed while something was only tried on: the own clothes are back */
if (P.lent) {
	P.avatar = P.lent.a;
	P.color = P.lent.c;
	P.lent = null;
}
if (P.avatar && P.avatar.v !== AVM.AVATAR_V) P.avatar = AVM.normalize(P.avatar, P.color);
saveP();
P.lang = "ja";
if (!P.mine) setPlace({desk: false}, {keep: false});
let DICT = I18N[P.lang] || I18N.ja;
/* {dev} in a text is the thing in the student's hands */
const DEV = !matchMedia("(pointer:coarse)").matches
	? "パソコン"
	: Math.min(screen.width, screen.height) >= 600
		? "タブレット"
		: "スマホ";
const t = (k, v = {}) =>
	String(DICT[k] ?? I18N.ja[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? (x === "dev" ? DEV : ""));
const applyI18n = () => {
	DICT = I18N[P.lang] || I18N.ja;
	document.documentElement.lang = P.lang;
	document.title = t("appName");
	for (const el of document.querySelectorAll("[data-i]")) el.textContent = t(el.dataset.i);
	{
		const fb = document.getElementById("b-fold");
		if (fb) fb.setAttribute("aria-label", t(fb.closest(".min") ? "unfold" : "fold"));
	}
	$("nick").placeholder = t("ccNamePh");
	$("dream").placeholder = t("dreamPh");
};
let NOW = null;
const setNOW = v => (NOW = v);
const now = () => NOW ?? Date.now();
const hash = s => {
	let h = 2166136261;
	for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
	return h >>> 0;
};
const subjOf = id => P.subjects.find(s => s.id === id);
