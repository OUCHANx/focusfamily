/* Pictures to show: 今週のまとめ, 絵にする, さつえい; the switches for sounds and notifications. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./look.js";
import {I18N} from "./words.js";
import {$, DAY_FROM, dayKey, esc, isUp, studyDate, ymd} from "./base.js";
import {AVX, P, indoors, now, setP, t} from "./prefs.js";
import {MAPS} from "./seats.js";
import {Day, days, sessions, track} from "./records.js";
import {S, focusMs} from "./clock.js";
import {msg} from "./toast.js";
import {Remind} from "./timer.js";
import {Awake} from "./todo.js";
import {Calm, wake} from "./calm.js";
import {Presence} from "./presence.js";
import {hmFmt} from "./places.js";
import {Music} from "./music.js";
import {Faces, lookJob, nearPhoto} from "./friends.js";
import {rebuildSoon} from "./closet.js";
import {changed} from "./profile.js";
import {No3D} from "./go.js";
import {Map3D} from "./map3d.js";
import {dayName, subjCol} from "./log.js";
import {renderPrefs} from "./settings.js";
import {giveFile} from "./backup.js";
import {curView} from "./boot.js";
import * as DAY from "../day.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
export {Pic, Film, ntfSet};
/* ---- end of links ---- */
/* 今週のまとめ: a picture of the own week to show at home (js/week.js). Made on this device, sent nowhere */
Object.assign(I18N.ja, {
	wkBtn: "おうちの人に見せるまとめ",
	wkT: "今週のまとめ",
	wkWhich: "どの週？",
	wk0: "今週",
	wk1: "先週",
	wkSubj: "科目も入れる",
	wkStyle: "まとめの文字",
	wkStyleNo: "この文字は、つながっているときに使えます。",
	wkSave: "画像を保存する",
	wkNote: "この画面を見せるか、画像にして残せます。名前は入りません。この画像はどこにも送りません。",
	wkIos: "次に出る画面で「画像を保存」を選んでください。",
	wkHold: "保存できないときは、画像を長く押してください。",
	wkSaved: "画像を保存しました。見つからないときは、上の画像を長く押してください。",
	wkNone: "この週の記録は、まだありません。",
	wkNo: "まとめを作れませんでした。つながっているときに、もう一度開いてください。"
});
const Week = {
	back: 0,
	subj: true,
	/* the letters of the picture (STYLES in js/week.js) */
	style: "maru",
	pic: null,
	n: 0,
	open() {
		let d = $("wk");
		if (!d) {
			d = document.createElement("dialog");
			d.id = "wk";
			d.className = "sheet";
			d.setAttribute("aria-labelledby", "wkT");
			d.innerHTML = `<div class="sh"><span class="sh-ic">${ic("chart")}</span><h2 id="wkT" tabindex="-1" autofocus>${esc(t("wkT"))}</h2><button type="button" class="close" aria-label="閉じる">✕</button></div><div class="u-tabs" role="group" aria-label="${esc(t("wkWhich"))}">${[0, 1].map(i => `<button type="button" data-w="${i}">${esc(t("wk" + i))}</button>`).join("")}</div><div class="wkpic" id="wkPic" role="status"></div><div class="u-seg" id="wkF" role="group" aria-label="${esc(t("wkStyle"))}"></div><div class="row"><label for="wkS">${esc(t("wkSubj"))}</label><input type="checkbox" role="switch" class="u-sw" id="wkS" checked></div><p class="note">${esc(t("wkNote"))}</p><div class="plfoot"><div class="acts"><button type="button" class="btn main" id="wkSave">${esc(t("wkSave"))}</button></div></div>`;
			document.body.append(d);
			d.querySelector(".close").onclick = () => d.close();
			d.querySelector(".u-tabs").onclick = e => {
				const b = e.target.closest("button");
				if (!b) return;
				this.back = +b.dataset.w;
				this.draw();
			};
			/* the look of the letters: chips made once the names are here (draw) */
			$("wkF").onclick = e => {
				const b = e.target.closest("button");
				if (!b) return;
				this.style = b.dataset.f;
				this.draw();
			};
			$("wkS").onchange = e => {
				this.subj = e.target.checked;
				this.draw();
			};
			$("wkSave").onclick = () => this.save();
		}
		this.back = 0;
		d.showModal();
		this.draw();
	},
	async draw() {
		const n = ++this.n,
			box = $("wkPic");
		for (const b of $("wk").querySelectorAll("[data-w]"))
			b.setAttribute("aria-pressed", String(+b.dataset.w === this.back));
		$("wkSave").disabled = true;
		let html = `<p class="empty">${esc(t("wkNo"))}</p>`,
			pic = null;
		try {
			const {weekOf, drawWeek, STYLES} = await import("../week.js"),
				/* the study day begins at 4:00 here, too */
				w = weekOf(
					sessions.map(s => ({...s, start: s.start - DAY_FROM * 3600e3})),
					P.subjects,
					this.back,
					studyDate()
				),
				css = getComputedStyle(document.documentElement);
			if (!$("wkF").firstChild)
				$("wkF").innerHTML = STYLES.map(
					([k, name]) => `<button type="button" data-f="${k}">${esc(name)}</button>`
				).join("");
			$("wkF").hidden = !w.total;
			if (this.style !== "maru" && !(await Letters.link("look/" + this.style))) {
				this.style = "maru";
				msg("wkStyleNo");
			}
			for (const b of $("wkF").children) b.setAttribute("aria-pressed", String(b.dataset.f === this.style));
			if (!w.total) html = `<p class="empty">${esc(t("wkNone"))}</p>`;
			else {
				pic = await drawWeek(w, {
					css: x => css.getPropertyValue(x).trim(),
					/* a canvas does not know var(--…) */
					catColor: (c, n) =>
						subjCol(c, n).replace(/^var\((--[\w-]+)\)$/, (m, v) => css.getPropertyValue(v).trim()),
					subjects: this.subj,
					style: this.style
				});
				pic.name = `focusfamily-${ymd(w.from)}.png`;
			}
		} catch (e) {}
		if (n !== this.n) return;
		if (this.pic) URL.revokeObjectURL(this.pic.url);
		this.pic = pic;
		if (pic) {
			pic.url = URL.createObjectURL(pic.blob);
			html = `<img src="${pic.url}" width="${pic.w}" height="${pic.h}" alt="${esc(pic.alt)}">`;
		}
		box.innerHTML = html;
		$("wkSave").disabled = !pic;
	},
	/* iPhones keep a picture in the photos only through their own sheet; elsewhere it is an ordinary download */
	async save() {
		track("share_card", {of: "week"});
		const {blob, name, url} = this.pic,
			f = new File([blob], name, {type: "image/png"});
		if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare?.({files: [f]})) {
			msg("wkIos");
			try {
				await navigator.share({files: [f]});
			} catch (e) {
				if (e.name !== "AbortError") msg("wkHold");
			}
			return;
		}
		const a = document.createElement("a");
		a.href = url;
		a.download = name;
		a.click();
		msg("wkSaved");
	}
};
$("b-week").onclick = () => Week.open();
$("b-pic").onclick = () => Pic.open("day", dayKey(now()));
/* 絵にする: one picture of a day or a week to be proud of (js/share.js), shown first, then passed on by the student. Made on this device; other people and schools are never on it, the own name only when it is switched on */
Object.assign(I18N.ja, {
	pcMake: "絵にする",
	pcRow: "がんばりを絵にする",
	pcRowS: "今日か今週を、1枚の絵にします",
	pcT: "絵にする",
	pcDay: "今日",
	pcDay1: "この日",
	pcWeek: "今週",
	pcWeek1: "この週",
	pcForm: "絵の形",
	pcTall: "たて長",
	pcWide: "よこ長",
	pcSubj: "科目も入れる",
	pcName: "ニックネームを入れる",
	pcNote: "絵は、この端末の中で作ります。あなたが送るまで、どこにも届きません。ほかの人は入りません。",
	pcWait: "絵をかいています…",
	pcNone: "まだ記録がありません。1回集中すると、絵にできます。",
	pcSend: "送る",
	pcSave: "保存する",
	pcNo: "絵を作れませんでした。もう一度開いてください。"
});
const Pic = {
	/* day or week, and the study day it is about */
	of: "day",
	k: "",
	wide: false,
	subj: true,
	name: false,
	pic: null,
	n: 0,
	/* the records of that day, or of its week from Monday */
	rows(of, k) {
		const a = of === "day" ? k : DAY.monday(k),
			b = of === "day" ? k : DAY.shift(a, 6);
		return sessions.filter(s => s.min >= 1 && dayKey(s.start) >= a && dayKey(s.start) <= b);
	},
	open(of, k) {
		let d = $("pc");
		if (!d) {
			d = document.createElement("dialog");
			d.id = "pc";
			d.className = "sheet";
			d.setAttribute("aria-labelledby", "pcT");
			document.body.append(d);
			d.addEventListener("close", () => {
				this.n++;
				this.free();
				$("pcPic").innerHTML = "";
			});
		}
		Object.assign(this, {of, k, name: false});
		/* nothing studied today: the week has more to show */
		if (of === "day" && !this.rows("day", k).length) this.of = "week";
		const share = this.share(),
			today = dayKey(now()),
			here = k === today,
			mon = DAY.monday(k) === DAY.monday(today),
			seg = (at, name, items, cls = "u-seg") =>
				`<div class="${cls}" id="${at}" role="group" aria-label="${esc(name)}">${items.map(([v, x]) => `<button type="button" data-v="${v}">${esc(x)}</button>`).join("")}</div>`;
		d.innerHTML = `<div class="sh"><span class="sh-ic">${ic("photo")}</span><h2 id="pcT" tabindex="-1" autofocus>${esc(t("pcT"))}</h2><button type="button" class="close" aria-label="閉じる">✕</button></div>${seg(
			"pcOf",
			t("wkWhich"),
			[
				["day", t(here ? "pcDay" : "pcDay1")],
				["week", t(mon ? "pcWeek" : "pcWeek1")]
			],
			"u-tabs"
		)}<div class="wkpic" id="pcPic" role="status"></div>${seg("pcForm", t("pcForm"), [
			["", t("pcTall")],
			["1", t("pcWide")]
		])}<div class="u-rows">${UI.row({title: t("pcSubj"), sw: this.subj, at: ' id="pcSubj"'})}${UI.row({title: t("pcName"), sw: false, at: ' id="pcName"'})}</div><p class="note">${esc(t("pcNote"))}</p><div class="plfoot"><div class="acts"><button type="button" class="btn main" id="pcGo">${esc(t(share ? "pcSend" : "pcSave"))}</button></div></div>`;
		d.querySelector(".close").onclick = () => d.close();
		const pick = (id, f) =>
				($(id).onclick = e => {
					const b = e.target.closest("button");
					if (!b) return;
					f(b.dataset.v);
					this.draw();
				}),
			on = (id, key) =>
				($(id).onchange = e => {
					this[key] = e.target.checked;
					this.draw();
				});
		pick("pcOf", v => (this.of = v));
		pick("pcForm", v => (this.wide = !!v));
		on("pcSubj", "subj");
		on("pcName", "name");
		$("pcGo").onclick = () => this.give(share);
		d.showModal();
		this.draw();
	},
	share: () => !!navigator.canShare?.({files: [new File([""], "a.png", {type: "image/png"})]}),
	free() {
		if (this.pic) URL.revokeObjectURL(this.pic.url);
		this.pic = null;
	},
	async give(share) {
		const {blob, name} = this.pic;
		track("share_card", {of: this.of});
		if ((await giveFile(new File([blob], name, {type: "image/png"}), share)) === "saved") msg("wkSaved");
	},
	/* what stands on it */
	what({sumUp}) {
		const {of, k} = this,
			today = dayKey(now()),
			mon = DAY.monday(k),
			same = mon === DAY.monday(today),
			T = Day.tally(),
			x = sumUp(this.rows(of, k));
		return {
			...x,
			map: x.place,
			place: MAPS[x.place] ? t(MAPS[x.place].name) : "",
			title: t(of === "day" ? (k === today ? "pcDay" : "pcDay1") : same ? "pcWeek" : "pcWeek1"),
			wk: t(same ? "pcWeek" : "pcWeek1"),
			date:
				of === "day"
					? dayName(k, true)
					: `${+mon.slice(5, 7)}/${+mon.slice(8)}〜${+DAY.shift(mon, 6).slice(5, 7)}/${+DAY.shift(mon, 6).slice(8)}`,
			week: [...Array(7)].map((_, i) => (T.get(DAY.shift(mon, i))?.min || 0) >= 1),
			/* the street of that week: the minutes and whether the goal was reached; today is left out of what is still to come */
			days: [...Array(7)].map((_, i) => {
				const d = DAY.shift(mon, i);
				return {
					min: T.get(d)?.min || 0,
					hit: !!(days[d]?.g || (d === today && Day.now().done)),
					next: d > today
				};
			}),
			hit: of === "day" && !!(days[k]?.g || (k === today && Day.now().done)),
			name: this.name ? P.nick || t("defName") : ""
		};
	},
	async draw() {
		const n = ++this.n,
			box = $("pcPic");
		for (const b of $("pcOf").children) b.setAttribute("aria-pressed", String(b.dataset.v === this.of));
		for (const b of $("pcForm").children) b.setAttribute("aria-pressed", String(!!b.dataset.v === this.wide));
		$("pcGo").disabled = true;
		box.classList.toggle("wide", this.wide);
		if (!this.pic) box.innerHTML = `<p class="empty">${esc(t("pcWait"))}</p>`;
		let pic = null,
			say = "pcNo";
		try {
			/* the words of the sheet come first */
			await new Promise(z => requestAnimationFrame(() => setTimeout(z)));
			const M = await import("../share.js"),
				x = this.what(M),
				css = getComputedStyle(document.documentElement),
				[, job] = lookJob(AVX());
			if (n !== this.n) return;
			if (!x.total) say = "pcNone";
			else {
				pic = await M.drawShare(x, {
					wide: this.wide,
					subjects: this.subj,
					css: v => css.getPropertyValue(v).trim(),
					/* a canvas does not know var(--…) */
					catColor: (c, s) =>
						subjCol(c, s).replace(/^var\((--[\w-]+)\)$/, (m, v) => css.getPropertyValue(v).trim()),
					/* at the desk where I sit, when it is the place of this picture */
					photo: async (w, h) =>
						indoors() && !No3D.why && (!x.map || x.map === P.map) ? Map3D.photo?.(w, h) : null,
					figure: async (w, h) => (No3D.why ? null : Faces.large(job(), w, h)),
					face: nearPhoto(AVX())
				});
				pic.name = `focusfamily-${this.of === "day" ? this.k : "week-" + DAY.monday(this.k)}.png`;
			}
		} catch (e) {
			console.warn("picture", e);
		}
		if (n !== this.n) return;
		this.free();
		this.pic = pic;
		if (pic) pic.url = URL.createObjectURL(pic.blob);
		box.innerHTML = pic
			? `<img src="${pic.url}" width="${pic.w}" height="${pic.h}" alt="${esc(pic.alt)}">`
			: `<p class="empty">${esc(t(say))}</p>`;
		$("pcGo").disabled = !pic;
	}
};
/* さつえいモード: only me at my desk, the time and today's sum, no button and no name; the camera goes slowly round (Map3D.film). A tap or Esc ends it. The timer does not notice any of it */
Object.assign(I18N.ja, {
	fmTile: "さつえい",
	fmEnd: "さつえいモードを終わる",
	fmHint: "画面に触ると、もどります",
	fmHintPc: "クリックすると、もどります",
	fmToday: "今日",
	fmDay: "今日 {n}"
});
const Film = {
	on: false,
	tm: 0,
	back: null,
	can: () => curView === "room" && indoors() && P.seat >= 0 && !No3D.why && !$("loading") && !!Map3D.film,
	start() {
		if (this.on || !this.can() || !Map3D.film(true)) return;
		this.on = true;
		this.back = document.activeElement;
		window.setFold?.(true);
		Calm.show();
		const el = $("film");
		el.setAttribute("aria-label", t("fmEnd"));
		$("filmH").textContent = t(matchMedia("(hover:hover)").matches ? "fmHintPc" : "fmHint");
		document.body.classList.add("film-on");
		el.hidden = false;
		el.focus({preventScroll: true});
		this.draw();
		this.tm = setInterval(() => this.draw(), 250);
	},
	draw() {
		/* a card, a question or another page has come: it is more important */
		if (
			!this.can() ||
			isUp("reward") ||
			isUp("bcard") ||
			document.querySelector("dialog[open]") ||
			!$("travel").hidden
		)
			return this.end();
		const run = S.phase !== "idle",
			min =
				(Day.tally().get(dayKey(now()))?.min || 0) +
				(S.phase === "focus" || S.phase === "paused" ? Math.floor(focusMs() / 60e3) : 0),
			put = (id, x) => $(id).textContent !== x && ($(id).textContent = x);
		put("filmK", run ? $("fvPh").textContent : t("fmToday"));
		put("filmT", run ? $("fvClock").textContent : hmFmt(min));
		put("filmD", run ? t("fmDay", {n: hmFmt(min)}) : "");
	},
	end() {
		if (!this.on) return;
		this.on = false;
		clearInterval(this.tm);
		$("film").hidden = true;
		document.body.classList.remove("film-on");
		Map3D.film?.(false);
		wake();
		(this.back?.getClientRects().length ? this.back : $("b-info")).focus({preventScroll: true});
	}
};
$("film").onclick = () => Film.end();
addEventListener(
	"keydown",
	e => {
		if (!Film.on || e.key !== "Escape") return;
		e.preventDefault();
		e.stopImmediatePropagation();
		Film.end();
	},
	{capture: true}
);
$("tester").onchange = e => {
	const v = e.target.value.trim();
	setP({tester: /^[A-Za-z0-9_-]{0,16}$/.test(v) ? v : P.tester});
	e.target.value = P.tester;
};
$("dim").onchange = e => {
	setP({dim: e.target.checked});
	$("darkRow").hidden = !P.dim;
	wake();
};
$("dark").onchange = e => {
	setP({dark: e.target.checked});
};
$("awake").onchange = e => {
	setP({awake: e.target.checked});
	Awake.sync();
};
$("endSnd").onchange = e => {
	setP({endSnd: e.target.checked});
	if (P.endSnd) Music.chime("focus");
}; /* turning it on lets the student hear it once */
/* the browser's permission question appears only here, after the student's own tap */
async function ntfSet(el) {
	const k = el.id,
		n = $("ntfNote"),
		say = x => {
			n.textContent = x ? t(x) : "";
			n.hidden = !x;
		},
		no = why => {
			el.checked = false;
			setP({[k]: false});
			say(why);
		};
	say("");
	if (!el.checked) return no();
	if (!("Notification" in window)) return no("ntfNo");
	let p = Notification.permission;
	if (p === "default") {
		try {
			p = await Notification.requestPermission();
		} catch (x) {
			p = "denied";
		}
	}
	if (p !== "granted") return no("ntfDenied");
	setP({[k]: true});
	say("ntfOn");
	track("ntf_on", {k});
	Remind.again();
	Remind.step();
}
for (const el of document.querySelectorAll("[data-ntf]")) el.onchange = () => ntfSet(el);
$("ntfQuiet").onchange = e => {
	setP({ntfQuiet: e.target.checked});
};
$("colors").onclick = e => {
	const b = e.target.closest("button");
	if (!b) return;
	const color = b.dataset.c;
	/* the portrait beside the colours wears it: the top, or the suit from head to foot */
	if (P.avatar) {
		const a = AVX(),
			s = a.fullBody ? "fullBody" : "top";
		a[s] = {...a[s], color};
		setP({avatar: a, color});
		rebuildSoon();
	} else setP({color});
	renderPrefs();
	Presence.push();
	changed();
};
