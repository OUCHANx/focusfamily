/* The page 設定. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./exam.js";
import {I18N} from "./words.js";
import {$, esc} from "./base.js";
import {store} from "./store.js";
import {CATS, COLORS, COLOR_NAMES, P, TPL, applyI18n, saveP, t, uid} from "./prefs.js";
import {Plan} from "./records.js";
import {msg} from "./toast.js";
import {Ntf} from "./timer.js";
import {Awake} from "./todo.js";
import {careStop, careTalk} from "./calm.js";
import {Presence} from "./presence.js";
import {hmFmt} from "./places.js";
import {Music} from "./music.js";
import {Friends} from "./friends.js";
import {Ask, Safe} from "./safe.js";
import {changed, renderMaps, renderSubjSelect} from "./profile.js";
import {Map3D} from "./map3d.js";
import {subjCol} from "./log.js";
import {planWords} from "./plans.js";
import {lettersName, openCare} from "./look.js";
import {Backup} from "./backup.js";
import {setTmLast} from "./road.js";
import {renderAsk} from "./coach.js";
import {autoName} from "./creator.js";
import {curView, show} from "./boot.js";
import {icon as ic} from "../icons.js";
export {renderPrefs, PREF, PREF_WIDE, prefP, setPrefP, drawPref, txPrev, guardText, renderMix};
/* ---- end of links ---- */
/* ================= settings ================= */
function renderPrefs() {
	if (P.let || P.look === "retro") lettersName().catch(() => {});
	$("lang").value = P.lang;
	$("nick").value = P.nick;
	$("dream").value = P.dream || "";
	$("ana").checked = P.ana;
	$("tester").value = P.tester;
	$("quality").value = P.q;
	$("season").checked = P.season !== false;
	$("cam").value = store.get("cam", "auto");
	Safe.card();
	$("strict").checked = !!P.strict;
	for (const r of $("look").querySelectorAll("input"))
		r.checked = r.value === (P.look === "retro" ? "retro" : "clear");
	$("react").checked = P.react;
	$("dim").checked = P.dim;
	$("dark").checked = !!P.dark;
	$("darkRow").hidden = !P.dim;
	$("awake").checked = P.awake !== false;
	$("awakeBox").hidden = !Awake.can;
	$("endSnd").checked = P.endSnd !== false;
	for (const el of document.querySelectorAll("[data-ntf]")) el.checked = !!P[el.id] && Ntf.ok();
	$("ntfQuiet").checked = P.ntfQuiet !== false;
	/* a database without the shared start has nothing to say about it */
	$("shNtf").closest(".u-row").hidden = !Presence.timed && !P.shNtf;
	$("colors").innerHTML = COLORS.map(
		(c, i) =>
			`<button type="button" data-c="${c}" style="background:${c}" aria-label="${esc(COLOR_NAMES[i])}" aria-pressed="${P.color === c}"></button>`
	).join("");
	$("subjList").innerHTML =
		P.subjects
			.map(
				s =>
					`<button type="button" class="u-row" data-sj="${esc(s.id)}"><i class="sjdot" style="background:${subjCol(s.cat, s.name)}"></i><span class="u-txt"><b class="nm">${esc(s.name)}</b></span><span class="u-val">${s.goal > 0 ? esc(t("sjWeek", {n: hmFmt(s.goal)})) : ""}</span><i class="u-go"></i></button>`
			)
			.join("") +
		`<button type="button" class="u-row setadd" data-sj=""><i class="sjdot">＋</i><span class="u-txt"><b>${esc(t("sjNew"))}</b></span></button>`;
	$("tpls").innerHTML = Object.keys(TPL)
		.map(k => `<button type="button" class="u-chip" data-tpl="${k}">${esc(t(k))}</button>`)
		.join("");
	$("setMe").innerHTML =
		`<span class="u-face"${/^#[\da-f]{3,8}$/i.test(P.color) ? ` style="--c:${P.color}"` : ""}>${ic("person")}</span><span class="u-txt"><b>${esc(P.nick || t("defName"))}</b><small>${esc(P.dream || t("setMeS"))}</small></span><i class="u-go"></i>`;
	$("letBox").hidden = !window.openLetters;
	planWords();
	Backup.card();
}
Object.assign(I18N.ja, {camL: "席からの見え方"});
$("cam").onchange = e => {
	store.set("cam", e.target.value);
	Map3D.setCam?.(e.target.value);
};
const subjChanged = () => {
	Plan.follow();
	saveP();
	renderPrefs();
	renderSubjSelect();
};
Object.assign(I18N.ja, {
	sjNew: "科目を足す",
	sjWeek: "週{n}",
	sjEditT: "{x}",
	sjOkNew: "この科目を足す",
	sjOkEdit: "この内容にする",
	sjDel: "この科目を消す",
	sjDelT: "「{x}」を消しますか？",
	sjDelP: "これまでの記録は、そのまま残ります。",
	sjDelGo: "消す",
	sjNeed: "科目の名前を入れてください。",
	sjDup: "その科目は、もうあります。",
	sjGoal0: "決めない",
	setMeS: "名前・夢・キャラクター",
	setUp: "設定の一覧に戻る",
	setTMe: "プロフィール",
	setTStudy: "勉強",
	setTSound: "音とお知らせ",
	setTScreen: "画面と電池",
	setTData: "データとプライバシー"
});
/* the sheet of one subject: its colour, its hours in a week, delete */
const SubjSheet = {
	id: "",
	cat: "other",
	goal: 0,
	open(id) {
		const s = P.subjects.find(x => x.id === id);
		this.id = s ? id : "";
		this.cat = s?.cat || "other";
		this.goal = +s?.goal || 0;
		$("subjT").textContent = s ? s.name : t("sjNew");
		$("sjNameB").hidden = !!s;
		$("sjName").value = "";
		$("sjErr").textContent = "";
		$("b-addSj").textContent = t(s ? "sjOkEdit" : "sjOkNew");
		$("sjDel").hidden = !s || P.subjects.length < 2;
		this.draw();
		$("subjD").showModal();
	},
	draw() {
		const at = document.activeElement?.dataset.cat;
		$("sjCat").innerHTML = Object.keys(CATS)
			.map(
				k =>
					`<button type="button" data-cat="${k}" aria-pressed="${k === this.cat}"><i class="sjdot" style="background:${subjCol(k)}"></i>${esc(t(CATS[k][0]))}</button>`
			)
			.join("");
		if (at) $("sjCat").querySelector(`[data-cat="${at}"]`).focus();
		$("sjGoal").textContent = this.goal ? hmFmt(this.goal) : t("sjGoal0");
		$("sjLess").disabled = !this.goal;
		$("sjMoreT").disabled = this.goal >= 2400;
	},
	step(n) {
		this.goal = Math.min(2400, Math.max(0, (Math.round(this.goal / 30) + n) * 30));
		this.draw();
	},
	save() {
		const s = P.subjects.find(x => x.id === this.id),
			no = k => {
				$("sjErr").textContent = t(k);
				$("sjName").focus();
			};
		if (s) Object.assign(s, {cat: this.cat, goal: this.goal});
		else {
			if (careStop($("sjName"))) return;
			const name = $("sjName").value.trim().slice(0, 16);
			if (!name) return no("sjNeed");
			if (P.subjects.some(x => x.name === name)) return no("sjDup");
			P.subjects.push({id: uid(), name, cat: this.cat, goal: this.goal});
		}
		$("subjD").close();
		subjChanged();
	},
	async drop() {
		const s = P.subjects.find(x => x.id === this.id);
		if (!s || P.subjects.length < 2) return;
		if (!(await Ask.yes(t("sjDelT", {x: s.name}), t("sjDelP"), t("sjDelGo")))) return;
		P.subjects = P.subjects.filter(x => x.id !== s.id);
		$("subjD").close();
		subjChanged();
	}
};
$("subjList").onclick = e => {
	const b = e.target.closest("[data-sj]");
	if (b) SubjSheet.open(b.dataset.sj);
};
$("sjCat").onclick = e => {
	const k = e.target.closest("[data-cat]")?.dataset.cat;
	if (!k) return;
	SubjSheet.cat = k;
	SubjSheet.draw();
};
$("sjLess").onclick = () => SubjSheet.step(-1);
$("sjMoreT").onclick = () => SubjSheet.step(1);
$("sjDel").onclick = () => SubjSheet.drop();
$("subjF").onsubmit = e => {
	e.preventDefault();
	SubjSheet.save();
};
$("subjD").onclick = e => {
	if (e.target === $("subjD") || e.target.closest(".close")) $("subjD").close();
};
$("letRow").onclick = () => window.openLetters?.();
/* the pages of the settings: #prefs is the list, #prefs/study and so on one of its pages. On a wide screen both stand beside each other and the first page is open */
const PREF = ["me", "study", "sound", "screen", "data"],
	PREF_WIDE = matchMedia("(min-width:900px)");
const PREF_NAME = {
	me: "setTMe",
	study: "setTStudy",
	sound: "setTSound",
	screen: "setTScreen",
	data: "setTData"
};
let prefP = "";
const setPrefP = v => (prefP = v);
function drawPref() {
	const p = prefP || (PREF_WIDE.matches ? "me" : "");
	$("setM").hidden = !!prefP && !PREF_WIDE.matches;
	$("setP").hidden = !p;
	for (const k of PREF) $("set-" + k).hidden = k !== p;
	for (const a of $("setM").querySelectorAll("a[href]"))
		if (a.getAttribute("href") === "#prefs/" + p && PREF_WIDE.matches) a.setAttribute("aria-current", "page");
		else a.removeAttribute("aria-current");
	if (curView === "prefs")
		$("hdT").textContent = t(prefP && !PREF_WIDE.matches ? PREF_NAME[prefP] : "navPrefs");
	/* a long name keeps clear of the tower in the picture behind it */
	$("hdT").classList.toggle("long", $("hdT").textContent.length > 8);
}
PREF_WIDE.addEventListener("change", () => curView === "prefs" && drawPref());
/* adds the subjects of a template that are not there yet; gives back how many */
function addTpl(k) {
	let n = 0;
	for (const [j, en, c] of TPL[k]) {
		const nm = P.lang === "ja" ? j : en;
		if (!P.subjects.some(s => s.name === nm)) {
			P.subjects.push({id: uid(), name: nm, cat: c, goal: 0});
			n++;
		}
	}
	subjChanged();
	return n;
}
$("tpls").onclick = e => {
	const b = e.target.closest("button[data-tpl]");
	if (!b) return;
	const n = addTpl(b.dataset.tpl);
	$("bkmsg").textContent = "";
	msg("sjAdded", {n});
};
$("lang").onchange = e => {
	P.lang = e.target.value;
	saveP();
	applyI18n();
	renderMaps();
	setTmLast("");
	changed();
	show();
	renderAsk();
};
$("nick").oninput = e => {
	/* the others keep seeing the old name until typing has stopped: the server takes only a few different names a day */
	Presence.nick ??= P.nick || t("defName");
	P.nick = e.target.value.trim().slice(0, 12);
	P.nickAuto = false;
	saveP();
	changed();
	clearTimeout(nickT);
	nickT = setTimeout(() => {
		if (careTalk(P.nick)) return;
		Presence.nick = null;
		Presence.push();
	}, 2500);
};
let nickT = 0;
$("dream").oninput = e => {
	P.dream = e.target.value.trim().slice(0, 30);
	saveP();
	clearTimeout(dreamT);
	dreamT = setTimeout(() => careTalk(P.dream) || Presence.profile?.(), 2500);
};
let dreamT = 0;
/* schema11.sql: the server does not store contact details or harsh words in the nickname and the dream. Ask it as soon
   as the student has finished typing, say so and put the earlier text back. Without the function (offline, or the SQL
   not run yet) the answer is "fine" and nothing changes. */
Object.assign(I18N.ja, {txNg: "連絡先やきつい言葉は使えません"});
const textOk = async s => {
	if (!s || !Presence.online) return true;
	try {
		const {data, error} = await Presence.sb.rpc("text_ok", {p_text: s});
		return !!error || data !== false;
	} catch (e) {
		return true;
	}
};
const txPrev = {nick: P.nick || "", dream: P.dream || ""};
async function guardText(key) {
	const v = P[key] || "",
		old = txPrev[key];
	if (!v || v === old) {
		txPrev[key] = v;
		return;
	}
	const care = careTalk(v);
	if (!care && (await textOk(v))) {
		if ((P[key] || "") === v) txPrev[key] = v;
		return;
	}
	if ((P[key] || "") !== v) return;
	P[key] = old && !careTalk(old) && (await textOk(old)) ? old : "";
	if (key === "nick" && !P.nick) {
		P.nick = autoName();
		P.nickAuto = true;
	}
	txPrev[key] = P[key];
	saveP();
	const el = $(key);
	if (el) el.value = P[key];
	if (key === "nick") {
		Presence.nick = null;
		Presence.push();
		/* friends and groups read the name from the profile, not from the seat */
		Friends.hello();
		changed();
	} else Presence.profile?.();
	care ? openCare() : msg("txNg");
}
$("nick").addEventListener("change", () => {
	if (!P.nick) {
		P.nick = $("nick").value = autoName();
		P.nickAuto = true;
		saveP();
		changed();
	}
	guardText("nick");
});
$("dream").addEventListener("change", () => guardText("dream"));
const MIX = ["rain", "cafe", "fire", "waves", "birds"],
	MIX_IC = {rain: "rain", cafe: "tea", fire: "flame", waves: "waves", birds: "bird"};
function renderMix() {
	const A = P.amb || {};
	$("mix").innerHTML = MIX.map(
		k =>
			`<label class="mix-r"><span>${ic(MIX_IC[k])}${esc(t("mix_" + k))}</span><input type="range" min="0" max="100" step="5" value="${Math.round((A[k] || 0) * 100)}" data-mix="${k}" class="u-range" style="--at:${Math.round((A[k] || 0) * 100)}%" aria-label="${esc(t("mix_" + k))}"></label>`
	).join("");
}
renderMix();
$("mix").addEventListener("input", e => {
	const r = e.target.closest("[data-mix]");
	if (!r) return;
	r.style.setProperty("--at", r.value + "%");
	P.amb = {...(P.amb || {}), [r.dataset.mix]: +r.value / 100};
	saveP();
	Music.amb();
});
if (Object.values(P.amb || {}).some(v => v > 0)) setTimeout(() => Music.amb(), 500);
/* a room card whose picture did not arrive shows its sign only */
/* a picture that cannot be loaded: first the small size alone, then the sign behind it */
document.addEventListener(
	"error",
	e => {
		const i = e.target;
		if (i.dataset?.gone == null) return;
		if (i.srcset) i.removeAttribute("srcset");
		else i.remove();
	},
	true
);
