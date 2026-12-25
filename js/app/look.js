/* Letters, colours, links to the pages beside the app, and the kind card with the numbers to call. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./install.js";
import {I18N} from "./words.js";
import {$, esc} from "./base.js";
import {store} from "./store.js";
import {P, saveP, t} from "./prefs.js";
import {S} from "./clock.js";
import {msg} from "./toast.js";
import {icon as ic} from "../icons.js";
export {lettersName, openCare};
/* ---- end of links ---- */
/* 文字のきせかえ (js/letters.js). part "fig": the figures of the clock, otherwise the letters */
Object.assign(I18N.ja, {
	ltTile: "文字",
	ltFig: "時計の数字をえらぶ",
	ltNo: "文字のきせかえを開けませんでした。つながっているときに、もう一度開いてください。"
});
async function lettersName() {
	const row = document.querySelector("[id=letVal]");
	if (row) row.textContent = (await import("../letters.js")).name(P, Letters);
}
window.openLetters = async part => {
	try {
		(await import("../letters.js")).open(
			{P, saveP, Letters, after: () => lettersName().catch(() => {})},
			part
		);
	} catch (e) {
		msg("ltNo");
	}
};
document.addEventListener("click", e => {
	const b = e.target.closest?.("[data-letters]");
	if (b) window.openLetters(b.dataset.letters);
});
/* the colours of the screen; the first is called cream in what is stored, because it once was */
const THEMES = [
	["cream", "#5aa9ee"],
	["sakura", "#ff8fb8"],
	["lavender", "#a78bfa"],
	["mint", "#4fcfa8"]
];
const applyTheme = () => {
	Tone.set(P);
	for (const b of $("tone").children)
		b.setAttribute("aria-pressed", String((P.tone || "auto") === b.dataset.tone));
	const tp = $("themePick");
	if (tp)
		tp.innerHTML = THEMES.map(
			([k, c]) =>
				`<button type="button" data-theme="${k}" aria-pressed="${(P.theme || "cream") === k}"><i style="background:${c}"></i>${esc(t("theme_" + k))}</button>`
		).join("");
};
$("tone").onclick = e => {
	const b = e.target.closest("[data-tone]");
	if (!b) return;
	P.tone = b.dataset.tone;
	saveP();
	applyTheme();
};
/* the evening comes while the app is open */
setInterval(() => Tone.set(P), 60e3);
$("themePick").onclick = e => {
	const b = e.target.closest("[data-theme]");
	if (!b) return;
	P.theme = b.dataset.theme;
	saveP();
	applyTheme();
	msg("themeChanged");
};
applyTheme();
$("react").onchange = e => {
	P.react = e.target.checked;
	saveP();
};
Object.assign(I18N.ja, {
	ccDataOn: "使った回数や時間だけを、名前なしで送ります。",
	ccDataOff: "使った回数や時間は送りません。",
	ccMore: "詳しく",
	pagesAria: "このアプリについてのページ",
	pgLater: "ページは、集中と休憩が終わってから開けます"
});
/* the switch stands in the settings and, on the first visit, under the character card */
function drawAna() {
	$("ana").checked = $("ana1").checked = P.ana;
	$("ccDataT").textContent = t(P.ana ? "ccDataOn" : "ccDataOff");
}
$("ana").onchange = $("ana1").onchange = e => {
	P.ana = e.target.checked;
	saveP();
	if (!P.ana) store.set("evq", []);
	drawAna();
};
drawAna();
$("ccData").ontoggle = () => $("ccData").open && $("ccData").scrollIntoView({block: "nearest"});
/* without a connection the pages cannot open; an app on the home screen would have no way back from the empty page */
Object.assign(I18N.ja, {pgOff: "このページは、つながっているときに開けます"});
document.addEventListener(
	"click",
	e => {
		const a = !navigator.onLine && e.target.closest?.("a[href]"),
			dir = a && PAGES.find(([d]) => a.getAttribute("href").startsWith(d + "/"))?.[0];
		/* help/ is kept for this (worker.js) */
		if (!dir || (dir === "help" && navigator.serviceWorker?.controller?.scriptURL.endsWith("/worker.js")))
			return;
		e.preventDefault();
		e.stopPropagation();
		msg("pgOff");
	},
	true
);
/* the pages outside the app (tools/pages.mjs makes them). They open in this tab and have a way back; while a session or a break runs they stay closed */
const PAGES = [
	["about", "Focusfamilyとは"],
	["parents", "保護者の方へ"],
	["teachers", "先生の方へ"],
	["privacy", "プライバシー"],
	["rules", "利用のルール"],
	["help", "こまったときは"]
];
for (const el of document.querySelectorAll(".pagelinks")) {
	el.setAttribute("role", "group");
	el.setAttribute("aria-label", t("pagesAria"));
	/* the card of the first visit has little room on a small phone: the four that matter before starting */
	el.innerHTML = PAGES.filter(([dir]) => !el.closest("#cc") || !/about|teachers/.test(dir))
		.map(([dir, name]) => `<a href="${dir}/">${name}</a>`)
		.join("");
	el.onclick = e => {
		const a = e.target.closest("a");
		if (S.phase === "idle" || !a || a.target) return;
		e.preventDefault();
		msg("pgLater");
	};
	/* help is there at any time: it opens beside the app, so that the session goes on */
	Object.assign(el.querySelector('a[href="help/"]'), {target: "_blank", rel: "noopener"});
}
/* the kind card: the student alone sees it, nothing is counted or reported. The server knows the same words later (answer "care"), careTalk works without it */
Object.assign(I18N.ja, {
	careT: "ひとりでかかえないで",
	careNot: "いま書いた言葉は、だれにも届けていません。ほかの人には見えません。",
	careFb: "書いてくれて、ありがとうございます。感想には返事ができないので、ここに書きます。",
	careNow: "いま命があぶないときは、すぐに電話してください。",
	care119: "救急 119番",
	care110: "警察 110番",
	careTell:
		"おうちの人や保健室の先生など、話しやすい大人に「つらい」とだけ伝えても大丈夫です。うまく話せなくてもかまいません。",
	careGo: "相談できるところを見る",
	careClose: "閉じる"
});
function openCare(first = "careNot") {
	let d = $("care");
	if (!d) {
		d = document.createElement("dialog");
		d.id = "care";
		d.className = "sheet";
		d.setAttribute("aria-labelledby", "careT");
		document.body.append(d);
	}
	/* a message may still stand in the dialog from the time before */
	for (const k of ["toast", "live"]) if (d.contains($(k))) document.body.append($(k));
	d.innerHTML = `<div class="sh"><span class="sh-ic">${ic("heart")}</span><h2 id="careT" tabindex="-1" autofocus>${esc(t("careT"))}</h2><button type="button" class="close" aria-label="${esc(t("careClose"))}">✕</button></div><p>${esc(t("careTell"))}</p><div class="acts care-go"><a class="btn main" href="help/#tsurai" target="_blank" rel="noopener">${esc(t("careGo"))}</a></div><p><b>${esc(t("careNow"))}</b></p><div class="acts"><a class="btn" href="tel:119">${esc(t("care119"))}</a><a class="btn" href="tel:110">${esc(t("care110"))}</a></div><p class="note">${esc(t(first))}</p>`;
	d.querySelector("button").onclick = () => d.close();
	if (!d.open) d.showModal();
}
