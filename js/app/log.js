/* The page 記録: week, month, charts, and the sheet of one record. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./map3d.js";
import {I18N} from "./words.js";
import {$, DAY_FROM, dayKey, esc, monthKey} from "./base.js";
import {CATS, P, now, subjOf, t} from "./prefs.js";
import {Day, Plan, Rec, days, sessions, timed} from "./records.js";
import {msg} from "./toast.js";
import {curSubj} from "./timer.js";
import {careStop} from "./calm.js";
import {Presence} from "./presence.js";
import {hmFmt, phrases} from "./places.js";
import {bestText, drawDayRow, weekN} from "./today.js";
import {feelChips, feelTap} from "./reward.js";
import {changed} from "./profile.js";
import {planBars, planWords, renderScores} from "./plans.js";
import {Pic} from "./pictures.js";
import {sumMin} from "./backup.js";
import * as DAY from "../day.js";
import {icon as ic} from "../icons.js";
import * as LOG from "../log.js";
import {hanamaru} from "../marks.js";
import * as UI from "../parts.js";
import {tomoruSVG} from "../tomoru.js";
import {dayWindow, house} from "../windows.js";
export {catCol, logGo, setLogM, setLogD, setLogT, setLogGo, wdOf, dayName, subjCol, weekStamps, drawLogTop, renderLog,
	subjRow};
/* ---- end of links ---- */
/* a date as 年 月 日 on every device: a field of the browser shows mm/dd/yyyy where its language is English. The field itself stays (id, value, min, max, events) and is
   only out of sight; three lists write into it. A year that has not been chosen follows from the month and the day: the next such day, or the last one where only the past counts (max) */
Object.assign(I18N.ja, {dbY: "年", dbM: "月", dbD: "日", dbA: "{x}の{u}"});
function dateBox(el) {
	const V = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value"),
		name = document.querySelector(`label[for="${el.id}"]`)?.textContent || t("recDay"),
		box = document.createElement("span"),
		pad = n => String(n).padStart(2, "0");
	box.className = "datebox";
	box.setAttribute("role", "group");
	box.setAttribute("aria-label", name);
	box.innerHTML = ["Y", "M", "D"]
		.map(k => `<select data-db="${k}" aria-label="${esc(t("dbA", {x: name, u: t("db" + k)}))}"></select>`)
		.join("");
	el.after(box);
	el.classList.add("vh");
	el.tabIndex = -1;
	el.setAttribute("aria-hidden", "true");
	const [Y, M, D] = box.children,
		put = (s, from, to, v, unit) => {
			const nums = from > to ? [] : [...Array(to - from + 1)].map((_, i) => from + i);
			if (v && !nums.includes(v)) nums.push(v);
			s.innerHTML =
				`<option value="">${esc(unit)}</option>` +
				nums
					.sort((a, b) => a - b)
					.map(n => `<option value="${esc(n)}"${n === v ? " selected" : ""}>${esc(n)}${esc(unit)}</option>`)
					.join("");
		},
		draw = (y, m, d) => {
			const y0 = +dayKey(now()).slice(0, 4);
			put(Y, el.max ? y0 - 5 : y0, el.max ? y0 : y0 + 5, y, t("dbY"));
			put(M, 1, 12, m, t("dbM"));
			put(D, 1, m ? new Date(Date.UTC(y || 2024, m, 0)).getUTCDate() : 31, d, t("dbD"));
		},
		read = () => {
			const v = V.get.call(el);
			draw(...(v ? v.split("-").map(Number) : [0, 0, 0]));
		};
	Object.defineProperty(el, "value", {
		get: () => V.get.call(el),
		set: v => {
			V.set.call(el, v);
			read();
		}
	});
	/* what a check or the browser writes straight into the field */
	el.addEventListener("input", e => e.detail !== box && read());
	el.addEventListener("focus", () => el.focus());
	el.focus = () => ([Y, M, D].find(s => !s.value) || Y).focus();
	box.onchange = () => {
		let y = +Y.value,
			m = +M.value,
			d = +D.value;
		if (m && d) {
			const today = dayKey(now()),
				key = n => n + "-" + pad(m) + "-" + pad(d);
			if (!y) {
				y = +today.slice(0, 4);
				if (el.max ? key(y) > today : key(y) < today) y += el.max ? -1 : 1;
			}
			d = Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate());
		}
		V.set.call(el, y && m && d ? y + "-" + pad(m) + "-" + pad(d) : "");
		draw(y, m, d);
		for (const k of ["input", "change"]) el.dispatchEvent(new CustomEvent(k, {bubbles: true, detail: box}));
	};
	read();
}
for (const id of ["recDay", "exDate", "plDate", "scDate"]) dateBox($(id));
/* ================= records view ================= */
const catCol = c => (CATS[c] || CATS.other)[1];
/* the month that is shown ("" = this one), the chosen day in it ("" = all), and whether the whole list is open */
let logM = "",
	logD = "",
	logAll = false,
	/* the open tab: the week or everything; logGo: the one a button somewhere else has asked for */
	logT = "week",
	logGo = "";
const setLogM = v => (logM = v);
const setLogD = v => (logD = v);
const setLogT = v => (logT = v);
const setLogGo = v => (logGo = v);
const LOG_ROWS = 8;
const wdOf = k => t("calWeek").split("|")[new Date(Date.parse(k)).getUTCDay()];
const dayName = (k, long) => t(long ? "lgDayM" : "lgDayN", {m: +k.slice(5, 7), d: +k.slice(8), w: wdOf(k)});
Object.assign(I18N.ja, {
	lgTabs: "見る期間",
	lgTabWeek: "今週",
	lgTabAll: "これまで",
	lgGoal: "目標を変える",
	lgRingA: "今日の目標 {g}分のうち{m}分",
	lgLeft: "あと{n}で、今日の目標です。",
	lgDone: "今日の目標、達成です。",
	lgDaysK: "勉強した日",
	lgWkA: "{d}曜 {x}",
	lgWkHit: "目標達成",
	lgWkOn: "勉強した",
	lgWkNow: "今日はこれから",
	lgWkNone: "記録なし",
	lgWkNext: "これから",
	lgSay0: "勉強した日に、スタンプが1つ増えます。はじめの1つを、いっしょに。",
	lgSayRest: "今日は{n}がんばりました。もうゆっくり休んでも大丈夫です。",
	lgSayMet: "今週は{n}日できました。あとは、お休みの日にしても大丈夫です。",
	lgSayOn: "もう{n}できました。その時間は、ずっと残ります。",
	lgSayYest: "きのうは{n}できました。今日も、できるところからどうぞ。",
	lgSayWeek: "今週は{n}日できました。今日も、できるところからどうぞ。",
	lgSayAll: "これまでの{n}は、ぜんぶここに残っています。また、できるところからどうぞ。",
	wkRowS: "名前の入らない1枚の画像です"
});
/* the colour of a subject in bars and dots; その他 is almost white and would not show on a pale line */
/* two subjects of one kind (数学 and 理科) do not look the same: the second, third and fourth take a neighbour of the colour */
const SUBJ_KIN = {
	sci: ["#28bccf", "#7f86f5", "#a3c4f7"],
	hum: ["#e8735a", "#c99b62", "#ffc18c"],
	lang: ["#33a896", "#a9cf5a", "#a9e3bf"],
	art: ["#c68be6", "#e0609c", "#ffbccf"],
	other: ["#c9a0b4", "#84adba", "#b7ad8f"]
};
const subjCol = (c, name) => {
	const k = c in CATS ? c : "other",
		i = name
			? P.subjects.filter(s => (s.cat in CATS ? s.cat : "other") === k).findIndex(s => s.name === name)
			: 0;
	return SUBJ_KIN[k][i - 1] || (k === "other" ? "var(--off)" : catCol(k));
};
/* minutes in large figures with small units: 1時間30分 */
const bigMin = m => {
	const h = Math.floor(m / 60),
		u = k => `<span>${esc(t(k))}</span>`;
	return (h ? h + u("unitH") : "") + (m % 60 || !h ? (m % 60) + u("unitMin") : "");
};
/* what ともる says about the days so far: only what was done, never what is missing */
function logSay(v, wk, total) {
	const n = hmFmt;
	if (!total) return ["wave", t("lgSay0")];
	if (v.done) return ["wow", t("lgSayRest", {n: n(v.min)})];
	if (wk.met) return ["happy", t("lgSayMet", {n: wk.n})];
	if (v.min) return ["happy", t("lgSayOn", {n: n(v.min)})];
	if (wk.yesterday) return ["wave", t("lgSayYest", {n: n(wk.yesterday)})];
	if (wk.n) return ["wave", t("lgSayWeek", {n: wk.n})];
	return ["wave", t("lgSayAll", {n: n(total)})];
}
/* the week, Monday to Sunday, a house a day: a small はなまる over a day that reached its goal. ともる stands on the roof of today before the first record and once the goal is reached */
function weekStamps(id = "") {
	const today = dayKey(now()),
		T = Day.tally(),
		mon = DAY.monday(today),
		wd = t("calWeek").split("|"),
		done = Day.now().done;
	return `<ul class="lgstamps street"${id ? ` id="${id}"` : ""}>${[...Array(7)]
		.map((_, i) => {
			const k = LOG.addDays(mon, i),
				m = T.get(k)?.min || 0,
				now0 = k === today,
				hit = !!(days[k]?.g || (now0 && done)),
				st = hit ? "hit" : m ? "on" : now0 ? "now" : k < today ? "none" : "next",
				say = {hit: "lgWkHit", on: "lgWkOn", now: "lgWkNow", none: "lgWkNone", next: "lgWkNext"}[st];
			const guest = now0 && (done || !sessions.length);
			return `<li class="${st}${now0 ? " today" : ""}">${guest ? `<span class="st-tm" aria-hidden="true">${tomoruSVG(done ? "happy" : "wave")}</span>` : ""}${house(i, m, guest && hit ? "on" : st)}<small aria-hidden="true">${wd[(i + 1) % 7]}</small><span class="vh">${esc(t("lgWkA", {d: wd[(i + 1) % 7], x: t(say) + (m ? "、" + hmFmt(m) : "")}))}</span></li>`;
		})
		.join("")}</ul>`;
}
function drawLogTop() {
	const today = dayKey(now()),
		v = Day.now(),
		wk = Day.week(),
		T = Day.tally(),
		min = T.get(today)?.min || 0,
		put = (id, html) => {
			if ($(id).dataset.h === html) return;
			$(id).innerHTML = $(id).dataset.h = html;
		};
	put("s-today", bigMin(min));
	$("s-today").classList.toggle("long", min >= 600);
	put("lgHana", v.done ? hanamaru() : "");
	put("lgLeft", phrases(v.done ? t("lgDone") : t("lgLeft", {n: hmFmt(v.left)})));
	/* a new week starts with a word, not with a counter at 0 */
	put("s-week", wk.n ? weekN(wk) + esc(t("unitDay")) : esc(t("dyFresh")));
	put("s-best", esc(bestText(wk)));
	put("lgStamps", weekStamps());
	const [mood, words] = logSay(v, wk, sumMin(sessions));
	put("lgSay", `<p>${phrases(words)}</p>`);
}
/* one of the two tabs */
function logTab(k) {
	logT = k;
	if ($("lgTabs").dataset.on !== k) {
		const had = $("lgTabs").contains(document.activeElement);
		$("lgTabs").innerHTML = UI.tabs(
			[
				["week", t("lgTabWeek")],
				["all", t("lgTabAll")]
			],
			k,
			t("lgTabs")
		);
		$("lgTabs").dataset.on = k;
		if (had) $("lgTabs").querySelector("[aria-selected=true]").focus({preventScroll: true});
	}
	$("lgWeekP").hidden = k !== "week";
	$("lgAllP").hidden = k !== "all";
}
$("lgTabs").onclick = e => {
	const k = e.target.closest("button")?.dataset.k;
	if (k) logTab(k);
};
function renderLog() {
	/* before the first record, これまで is the calendar and one sentence, not a row of empty cards */
	$("lgAllP").classList.toggle("none", !sessions.length);
	const today = dayKey(now()),
		T = Day.tally(),
		wk = Day.week(),
		total = sumMin(sessions),
		u = (v, k) => `${v}<small>${esc(t(k))}</small>`;
	logTab(logT);
	drawDayRow();
	if (!$("b-week").innerHTML)
		$("b-week").innerHTML =
			UI.tile("mail", "mint") +
			`<span class="u-txt"><b>${esc(t("wkBtn"))}</b><small>${esc(t("wkRowS"))}</small></span><i class="u-go"></i>`;
	/* a picture only of what there is */
	$("b-pic").hidden = !Pic.rows("week", today).length;
	if (!$("b-pic").innerHTML)
		$("b-pic").innerHTML =
			UI.tile("photo", "sun") +
			`<span class="u-txt"><b>${esc(t("pcRow"))}</b><small>${esc(t("pcRowS"))}</small></span><i class="u-go"></i>`;
	$("s-total").innerHTML =
		total >= 6000
			? u(Math.floor(total / 60), "unitH")
			: total >= 60
				? u((total / 60).toFixed(1).replace(".0", ""), "unitH")
				: u(total, "unitMin");
	$("s-days").innerHTML = u(wk.total, "unitDay");
	/* this week, Monday to Sunday */
	const W = LOG.week(T, today, DAY.monday(today)),
		mx = Math.max(30, ...W.days.map(d => d.min)),
		wkRows = sessions.filter(s => s.min >= 1 && dayKey(s.start) >= W.days[0].k),
		/* one day: a piece for each subject, in its colour */
		order = P.subjects.map(s => s.name),
		dayParts = (k, most) => {
			const by = new Map();
			for (const s of wkRows)
				if (dayKey(s.start) === k) {
					const x = by.get(s.subjName) || {name: s.subjName, cat: s.cat, min: 0};
					x.min += s.min;
					by.set(s.subjName, x);
				}
			const L = [...by.values()].sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
			return L.length
				? `<span class="stk" style="width:${Math.max(4, (L.reduce((a, x) => a + x.min, 0) / most) * 100).toFixed(1)}%">${L.map(x => `<i class="fl" style="flex-grow:${+x.min};background:${subjCol(x.cat, x.name)}"></i>`).join("")}</span>`
				: "";
		};
	$("weekSum").innerHTML =
		`<b>${esc(hmFmt(W.min))}</b>${W.before ? `<span>${esc(t("lgWeekWas", {d: wdOf(W.to), n: hmFmt(W.before)}))}</span>` : ""}`;
	$("week").innerHTML = W.days
		.map(
			d =>
				`<div class="bar ${d.today ? "today" : ""}"><span class="d">${esc(wdOf(d.k))}</span><span class="tr">${dayParts(d.k, mx)}</span><span class="n">${d.next || !d.min ? "" : esc(hmFmt(d.min))}</span></div>`
		)
		.join("");
	const rows = Plan.week();
	$("subjs").innerHTML = rows.length ? planBars(rows) : `<p class="empty">${esc(t("empty"))}</p>`;
	$("subjsN").hidden = Plan.on();
	planWords();
	renderScores();
	renderMonth(T, today);
	const bk = {};
	for (const x of sessions)
		if (x.subjName === "読書") {
			const k = (x.memo || "").trim() || t("readNoTitle");
			bk[k] = bk[k] || {min: 0, n: 0, last: 0};
			bk[k].min += x.min;
			bk[k].n++;
			bk[k].last = Math.max(bk[k].last, x.start);
		}
	$("shelf").innerHTML =
		Object.entries(bk)
			.sort((a, b) => b[1].last - a[1].last)
			.slice(0, 20)
			.map(
				([k, v]) =>
					`<li><span class="x"><b>${esc(k)}</b><small>${esc(t("readTimes", {n: v.n}))}</small></span><span class="m">${esc(hmFmt(v.min))}</span></li>`
			)
			.join("") || `<li class="note">${esc(t("shelfNone"))}</li>`;
}
const subjRow = (name, cat, say, part) =>
	`<div class="subj"><span class="nm"><i style="background:${subjCol(cat, name)}"></i>${esc(name || "—")}</span><span class="v">${esc(say)}</span>${part == null ? "" : `<span class="tr">${part > 0 ? `<span class="fl" style="width:${(Math.min(1, part) * 100).toFixed(1)}%;background:${subjCol(cat, name)}"></span>` : ""}</span>`}</div>`;
/* one month: its sum beside the month before, calendar, records, share of the subjects, hours of the day, finished to-dos */
function renderMonth(T, today) {
	const m = logM || today.slice(0, 7),
		M = LOG.month(T, m, today),
		rows = sessions.filter(s => dayKey(s.start).startsWith(m)),
		first = sessions.length ? dayKey(sessions[0].start).slice(0, 7) : m,
		last = LOG.daysIn(m),
		cells = Array(new Date(Date.parse(m + "-01")).getUTCDay()).fill(`<span></span>`);
	let got = 0;
	for (let d = 1; d <= last; d++) {
		const k = m + "-" + String(d).padStart(2, "0"),
			v = T.get(k)?.min || 0,
			hit = !!(days[k]?.g || (k === today && Day.now().done));
		if (hit) got++;
		const lv = !v ? 0 : v < 30 ? 1 : v < 60 ? 2 : v < 120 ? 3 : 4,
			tag = v ? "button" : "span",
			inner = `<span>${d}</span>${dayWindow(lv)}${hit ? hanamaru("", true) : ""}${v ? `<small>${v >= 60 ? Math.floor(v / 60) + t("unitHShort") : v + t("unitMin")}</small>` : ""}`;
		cells.push(
			`<${tag} class="d l${lv}${hit ? " hit" : ""}${k === today ? " today" : k > today ? " next" : ""}" data-k="${k}"${v ? ` type="button" aria-pressed="${k === logD}" aria-label="${esc([dayName(k, true), hmFmt(v), hit ? t("dyGot") : ""].filter(Boolean).join(" "))}"` : ""}>${inner}</${tag}>`
		);
	}
	$("calMon").textContent = t("calMon", {y: m.slice(0, 4), m: +m.slice(5)});
	$("calPrev").disabled = m <= first;
	$("calNext").disabled = m >= today.slice(0, 7);
	const was = LOG.addMonths(m, -1);
	$("calSum").innerHTML = M.on
		? `<b>${esc(hmFmt(M.min))}</b><span>${esc(t("lgDays", {n: M.on}) + (got ? t("calGot", {n: got}) : ""))}</span>${M.before ? `<span>${esc(t(M.to ? "lgMonthTo" : "lgMonthWas", {m: +was.slice(5), d: +M.to.slice(8), n: hmFmt(M.before)}))}</span>` : ""}`
		: `<span>${esc(t("calEmpty"))}</span>`;
	const at = document.activeElement?.closest?.("#calGrid [data-k]")?.dataset.k;
	$("calGrid").innerHTML =
		t("calWeek")
			.split("|")
			.map(w => `<span class="w">${esc(w)}</span>`)
			.join("") + cells.join("");
	if (at) $("calGrid").querySelector(`button[data-k="${at}"]`)?.focus({preventScroll: true});
	drawHist(rows, m);
	const none = `<p class="empty">${esc(t("calEmpty"))}</p>`,
		sh = LOG.shares(rows.filter(s => s.min >= 1));
	$("share").innerHTML =
		sh.map(x => subjRow(x.name, x.cat, t("lgPct", {n: hmFmt(x.min), p: x.pct}), x.min / M.min)).join("") ||
		none;
	/* the hours of the study day, from 4:00 to 4:00 */
	const H = LOG.hours(rows),
		top = LOG.topHour(H),
		hx = Math.max(...H),
		order = [...Array(24)].map((_, i) => (i + DAY_FROM) % 24);
	$("hours").innerHTML =
		top < 0
			? `<p class="empty">${esc(t(rows.length ? "lgNoHours" : "calEmpty"))}</p>`
			: `<p class="lgtop">${esc(t("lgTop", {h: top, n: hmFmt(Math.round(H[top]))}))}</p><div class="hrs" role="img" aria-label="${esc(
					order
						.filter(h => H[h] >= 0.5)
						.map(h => t("lgHourA", {h, n: hmFmt(Math.round(H[h]))}))
						.join("、")
				)}">${order.map(h => `<i${h === top ? ' class="top"' : ""}><b style="height:${H[h] >= 0.5 ? Math.max(4, (H[h] / hx) * 100).toFixed(1) : 0}%"></b></i>`).join("")}${[4, 10, 16, 22].map(h => `<span>${esc(t("lgHour", {h}))}</span>`).join("")}</div>${rows.some(s => s.hand) ? `<p class="note">${esc(t("lgHandNo"))}</p>` : ""}`;
	const spent = LOG.perTodo(timed),
		fin = Object.entries(days)
			.filter(([k, e]) => k.startsWith(m) && e.f)
			.sort((a, b) => (a[0] < b[0] ? 1 : -1))
			.flatMap(([k, e]) => Object.entries(e.f).map(([id, x]) => ({k, x, min: spent.get(id) || 0})));
	$("fin").innerHTML =
		fin
			.map(
				f =>
					`<li><span class="x"><b>${esc(f.x)}</b><small>${esc(dayName(f.k))}</small></span><span class="m">${f.min ? esc(hmFmt(f.min)) : ""}</span></li>`
			)
			.join("") || `<li class="note">${esc(t("lgFinNone"))}</li>`;
}
/* the records of the month or of the chosen day, the newest first, under the name of their day */
function drawHist(rows, m) {
	const u = Rec.undo?.row,
		uk = u && dayKey(u.start),
		tm = new Intl.DateTimeFormat(P.lang, {hour: "2-digit", minute: "2-digit"});
	if (u && uk.startsWith(m)) rows = [...rows, u];
	if (logD) rows = rows.filter(s => dayKey(s.start) === logD);
	rows = [...rows].sort((a, b) => b.start - a.start);
	const all = rows.length,
		per = {};
	for (const s of rows) if (s !== u) per[dayKey(s.start)] = (per[dayKey(s.start)] || 0) + 1;
	if (!logD && !logAll) rows = rows.slice(0, LOG_ROWS);
	$("histT").textContent = logD ? t("lgOne", {d: dayName(logD)}) : t("lgAll");
	$("awayNote").hidden = !rows.some(s => s.away);
	let day = "",
		html = "";
	const T = Day.tally(),
		at = $("hist").contains(document.activeElement) ? document.activeElement : null,
		back = at && (at.id ? "#" + at.id : `[data-rec="${CSS.escape(at.dataset.rec)}"]`);
	for (const s of rows) {
		const k = dayKey(s.start);
		if (k !== day) {
			if (!logD)
				html += `${day ? "</ul>" : ""}<h3 class="lgday">${esc(dayName(k))}${per[k] > 1 ? `<small>${esc(hmFmt(T.get(k)?.min || 0))}</small>` : ""}</h3><ul class="log recs">`;
			else if (!day) html += `<ul class="log recs">`;
			day = k;
		}
		if (s === u) {
			html += `<li class="undo"><span role="status">${esc(t("recGone", {x: s.subjName || t("lgHand")}))}</span><button type="button" class="btn" id="recUndo">${esc(t("recBack"))}</button></li>`;
			continue;
		}
		const bits = [
				s.feel ? t("feel_" + s.feel) : "",
				s.pauses ? t("lgPause", {p: s.pauses, pm: s.pausedMin || 0}) : "",
				s.leaves ? t("lgLeave", {l: s.leaves}) : "",
				s.away ? t("lgAway", {m: s.away}) : "",
				s.exam ? t("lgExam") : ""
			]
				.filter(Boolean)
				.join("・"),
			what = [s.subjName, s.memo].filter(Boolean).join("・") || "—",
			when = s.hand ? t("lgHand") : tm.format(s.start);
		html += `<li><button type="button" data-rec="${esc(s.id)}" aria-label="${esc(t("lgEdit", {x: [when, what, hmFmt(s.min), bits].filter(Boolean).join(" ")}))}"><span class="d">${s.hand ? `<em>${esc(when)}</em>` : esc(when)}</span><span class="x"><i style="background:${subjCol(s.cat, s.subjName)}"></i>${esc(what)}</span><span class="m">${esc(hmFmt(s.min))}</span>${bits ? `<span class="w">${esc(bits)}</span>` : ""}</button></li>`;
	}
	$("hist").innerHTML =
		(html
			? html + "</ul>"
			: `<p class="empty">${esc(t(logD ? "lgNoDay" : sessions.length ? "calEmpty" : "empty"))}</p>`) +
		(all > rows.length
			? `<button type="button" class="btn" id="lgMoreB">${esc(t("lgMore", {n: all - rows.length}))}</button>`
			: "") +
		(logD && all && rows.some(s => s !== u && s.min >= 1)
			? `<button type="button" class="btn" id="lgPic">${ic("photo")}${esc(t("pcMake"))}</button>`
			: "") +
		(logD ? `<button type="button" class="btn" id="lgBack">${esc(t("lgBack"))}</button>` : "") +
		(html ? `<p class="note">${esc(t("lgTouch"))}</p>` : "");
	/* the keyboard goes on where it was, or at the head of the list when that line is gone */
	if (back) ($("hist").querySelector(back) || $("histT")).focus({preventScroll: true});
}
const logMonth = n => {
	logM = LOG.addMonths(logM || monthKey(now()), n);
	logD = "";
	logAll = false;
	renderLog();
};
$("calPrev").onclick = () => logMonth(-1);
$("calNext").onclick = () => logMonth(1);
$("calGrid").onclick = e => {
	const k = e.target.closest("button")?.dataset.k;
	if (!k) return;
	logD = logD === k ? "" : k;
	renderLog();
};
$("hist").onclick = e => {
	const b = e.target.closest("button");
	if (!b) return;
	if (b.dataset.rec) return RecSheet.open(sessions.find(s => s.id === b.dataset.rec));
	if (b.id === "lgMoreB") logAll = true;
	if (b.id === "lgPic") return Pic.open("day", logD);
	if (b.id === "lgBack") logD = "";
	if (b.id === "recUndo") {
		Rec.back();
		msg("recBacked");
	}
	renderLog();
	$("histT").focus({preventScroll: true});
};
$("b-rec").onclick = $("b-recT").onclick = () => RecSheet.open(null);
/* the sheet of one record: typing in a new one, correcting one, deleting it */
const RecSheet = {
	row: null,
	feel: "",
	cap: () => (RecSheet.row && !RecSheet.row.hand ? RecSheet.row.was || RecSheet.row.min : LOG.MAX),
	open(row) {
		this.row = row || null;
		const today = dayKey(now()),
			hand = !row || !!row.hand,
			known = row ? P.subjects.find(s => s.id === row.subj && s.name === row.subjName) : curSubj(),
			cap = this.cap();
		$("recT").textContent = t(row ? "recEdit" : "recAdd");
		$("recWhen").hidden = hand;
		if (!hand)
			$("recWhen").textContent = t("recWhen", {
				d: dayName(dayKey(row.start), true),
				h: new Intl.DateTimeFormat(P.lang, {hour: "2-digit", minute: "2-digit"}).format(row.start)
			});
		/* a subject that is not in the list any more stays what it was */
		$("recSj").innerHTML =
			(row && !known ? `<option value="">${esc(row.subjName || "—")}</option>` : "") +
			P.subjects.map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");
		$("recSj").value = known?.id || "";
		$("recDayB").hidden = !hand;
		$("recDay").max = today;
		$("recDay").value = row ? dayKey(row.start) : logD || today;
		$("recMin").max = cap;
		$("recMin").value = row ? row.min : 30;
		$("recCap").textContent = hand ? "" : t("recCap", {n: cap});
		$("recQ").hidden = !hand;
		$("recQ").innerHTML = [30, 60, 90, 120]
			.map(n => `<button type="button" data-n="${n}">${esc(hmFmt(n))}</button>`)
			.join("");
		$("recMemo").value = row?.memo || "";
		this.feel = row?.feel || "";
		$("recFeel").innerHTML = feelChips(this.feel, "recFeelL");
		$("recErr").textContent = "";
		$("recOk").textContent = t(row ? "recOk" : "recAdd");
		$("recDel").hidden = !row;
		$("recNote").textContent = t(hand ? "recHand" : "recKept") + (!hand && this.old(row) ? t("recOld") : "");
		this.draw();
		$("recD").showModal();
		$("recD").scrollTop = 0;
	},
	draw() {
		const n = +$("recMin").value || 0;
		$("recLess").disabled = n <= 1;
		$("recMore").disabled = n >= this.cap();
		for (const b of $("recQ").children) b.setAttribute("aria-pressed", String(+b.dataset.n === n));
	},
	step(d) {
		const n = +$("recMin").value || 0;
		$("recMin").value = Math.max(1, Math.min(this.cap(), n + d));
		this.draw();
	},
	/* the ranking of friends (this month) and the board of the week take only what arrives within three days, and a corrected record is sent again */
	old(row) {
		const k = dayKey(row.start),
			today = dayKey(now()),
			mon = DAY.monday(today),
			first = today.slice(0, 7) + "-01";
		return !!Presence.cfg && now() - row.end > 3 * 864e5 && k >= (mon < first ? mon : first);
	},
	lost() {
		$("recD").close();
		msg("recLost");
		renderLog();
	},
	/* a day typed in has no hour: today it ends now, any other day it stands at noon */
	start(k, min) {
		const [y, m, d] = k.split("-").map(Number);
		return k === dayKey(now())
			? Math.max(+new Date(y, m - 1, d, DAY_FROM), now() - min * 6e4)
			: +new Date(y, m - 1, d, 12);
	},
	save() {
		const row = this.row,
			hand = !row || !!row.hand,
			err = (k, v, el) => {
				$("recErr").textContent = t(k, v);
				el.focus();
			},
			min = +$("recMin").value,
			k = hand ? $("recDay").value : dayKey(row.start),
			today = dayKey(now()),
			cap = this.cap();
		if (!Number.isInteger(min) || min < 1 || min > cap) return err("recEmin", {n: cap}, $("recMin"));
		if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || k > today || k < "2015-01-01")
			return err("recEday", {}, $("recDay"));
		const was = row && dayKey(row.start) === k ? row.min : 0;
		if (hand && (Day.tally().get(k)?.min || 0) - was + min > 1440) return err("recEfull", {}, $("recMin"));
		if (careStop($("recMemo"))) return;
		const sj = subjOf($("recSj").value),
			x = {
				...(sj ? {subj: sj.id, subjName: sj.name, cat: sj.cat} : {}),
				min,
				memo: $("recMemo").value.trim().slice(0, 40),
				feel: this.feel
			};
		if (hand && !(row && dayKey(row.start) === k)) x.start = this.start(k, min);
		if (hand) x.end = (x.start ?? row.start) + min * 6e4;
		if (row && !Rec.edit(row.id, x)) return this.lost();
		if (!row) {
			if (!x.feel) delete x.feel;
			Rec.add({subj: "", subjName: "", cat: "other", ...x});
		}
		$("recD").close();
		/* the month of the record comes into view */
		const m = k.slice(0, 7);
		logM = m === today.slice(0, 7) ? "" : m;
		if (logD) logD = k;
		if (k < DAY.monday(today)) logT = "all";
		msg(row ? "recSaved" : "recAdded");
		renderLog();
		changed();
	}
};
$("recF").onsubmit = e => {
	e.preventDefault();
	RecSheet.save();
};
$("recMin").oninput = () => RecSheet.draw();
$("recLess").onclick = () => RecSheet.step(-5);
$("recMore").onclick = () => RecSheet.step(5);
$("recQ").onclick = e => {
	const n = e.target.closest("button")?.dataset.n;
	if (!n) return;
	$("recMin").value = n;
	RecSheet.draw();
};
$("recFeel").onclick = e => {
	const v = feelTap(e);
	if (v != null) RecSheet.feel = v;
};
$("recDel").onclick = () => {
	if (!Rec.drop(RecSheet.row.id)) return RecSheet.lost();
	$("recD").close();
	renderLog();
	changed();
	$("recUndo")?.focus({preventScroll: true});
	$("recUndo")?.scrollIntoView({block: "nearest"});
};
$("recD").addEventListener("click", e => {
	if (e.target.closest(".close") || e.target === $("recD")) $("recD").close();
});
