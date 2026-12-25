/* Backup: everything on this device as one text or file, and back again. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./pictures.js";
import {I18N} from "./words.js";
import {$, copyOf, dayDiff, dayKey, esc, isObj, ymd} from "./base.js";
import {STORE_PRE, STORE_TEMP, Saver, store} from "./store.js";
import {CATS, MIGRATIONS, P, now, setP, t, uid} from "./prefs.js";
import {Rec, gone, joinSessions, outId, scores, sessions, track} from "./records.js";
import {RUN, S} from "./clock.js";
import {msg} from "./toast.js";
import {hmFmt} from "./places.js";
import {MC} from "./shop.js";
import {Lock} from "./lock.js";
import * as LOG from "../log.js";
import * as PLAN from "../plan.js";
export {sumMin, Pack, onIos, giveFile, Backup};
/* ---- end of links ---- */
/* ================= backup: everything on this device as one text or one file =================
   Version 2 holds every saved key except STORE_TEMP: {app, v: 2, ver, at, keys: {prefs, sessions, mycity, …}}. Copied text is the same, packed (gzip, base64) behind one Japanese line; the file is plain JSON. Version 1 (sessions, subjects, exams) is still read.
   Not inside: the account (the transfer code moves friends), the month of birth and this device's own number. It does not depend on the address of the site. */
Object.assign(I18N.ja, {
	dayNote: "1日は朝4時に切りかわります。夜おそくの勉強は、前の日に入ります。",
	bkCopy: "コピーする",
	bkSave: "ファイルに保存",
	bkBack: "バックアップから戻す",
	bkUndo: "元に戻す",
	bkNever: "まだバックアップしていません。",
	bkLast: "さいごのバックアップ：{d}（記録{n}回）",
	bkCopied: "コピーしました。メモのアプリなどにはりつけて保存してください。",
	bkSaved: "ファイルに保存しました。",
	bkNoCopy: "コピーできませんでした。「ファイルに保存」を使ってください。",
	bkHead: "Focusfamilyのバックアップ（{d}・記録{n}回）。戻すときは、この文を全部コピーしてください。",
	bkFileName: "Focusfamilyバックアップ_{d}.json",
	bkInP: "保存したファイルを選ぶか、コピーした文字を全部はりつけてください。",
	bkPick: "ファイルを選ぶ",
	bkPasteL: "コピーした文字をはりつける",
	bkLook: "中身を確かめる",
	bkBad: "バックアップが読めませんでした。文字がとちゅうで切れていないか、確かめてください。",
	bkEmpty: "ファイルを選ぶか、文字をはりつけてください。",
	bkNew:
		"新しいバージョンのアプリで作られたバックアップです。このページを開き直してから、もう一度試してください。",
	bkOldWeb: "ここでは、コピーした文字からは戻せません。保存したファイルから戻してください。",
	bkBusy: "集中が終わってから戻してください。",
	bkNoRoom: "この端末の空きがたりないため、戻せませんでした。いまのデータはそのままです。",
	bkWhen: "作った日",
	bkName: "名前",
	bkRec: "集中の記録",
	bkRecV: "{n}回（{t}）",
	bkNow: "いまの記録",
	bkNoName: "なし",
	bkSwap: "記録と点数のほかは、このバックアップの内容に入れかわります。いまの記録と点数は消えません。",
	bkAdd: "前の形のバックアップです。記録、科目、試験日だけを、いまのデータにたします。",
	bkOnce: "間違えても、あとから1回だけ元に戻せます。",
	bkDo: "この内容に戻す",
	bkNo: "やめる",
	m_bkDone: "バックアップから戻しました。",
	m_bkUndone: "戻す前のデータにしました。",
	bkrNone: "記録が消えないように、とっておけます。",
	bkrAgo: "バックアップから{n}日たちました。",
	bkrGo: "コピーして保存",
	svT: "この{x}に保存できませんでした",
	svP: "このページを閉じると、いまの記録が消えます。コピーして、メモなどに保存してください。",
	svP0: "プライベートブラウズでは、記録が残りません。ふつうの画面で開いてください。",
	svPhone: "スマホ",
	svPad: "タブレット",
	svPc: "パソコン",
	svOk: "保存できました。",
	lsT: "保存していたデータの一部が読めませんでした",
	lsSome: "読めたところは、元に戻しました。前のデータも、消さずにとってあります。",
	lsNone: "前のデータは、消さずにとってあります。バックアップがあれば戻せます。"
});
/* for text that comes from outside the app: no markup, no odd keys */
const cleanIn = v =>
	typeof v === "string"
		? v.slice(0, 2000).replace(/[<>"]/g, c => ({"<": "＜", ">": "＞", '"': "”"})[c])
		: Array.isArray(v)
			? v.slice(0, 50000).map(cleanIn)
			: v && typeof v === "object"
				? Object.fromEntries(
						Object.entries(v)
							.filter(([k]) => k !== "__proto__")
							.map(([k, x]) => [cleanIn(k), cleanIn(x)])
					)
				: v;
const cleanRows = a =>
	a
		.filter(s => s && Number.isFinite(s.start) && s.start > 0 && typeof s.min === "number")
		.map(s => ({
			id: String(s.id || s.start.toString(36)).slice(0, 24),
			start: s.start,
			end: +s.end || s.start,
			min: Math.max(0, Math.min(600, Math.floor(s.min) || 0)),
			subj: String(s.subj || ""),
			subjName: String(s.subjName || s.task || "").slice(0, 16),
			cat: CATS[s.cat] ? s.cat : "other",
			memo: String(s.memo || "").slice(0, 40),
			mode: s.mode,
			pauses: +s.pauses || 0,
			pausedMin: +s.pausedMin || 0,
			leaves: +s.leaves || 0,
			seat: Number.isInteger(s.seat) ? s.seat : -1,
			...(s.map ? {map: String(s.map)} : {}),
			...(s.exam ? {exam: 1} : {}),
			...(s.hand ? {hand: 1} : {}),
			...(LOG.FEEL.includes(s.feel) ? {feel: s.feel} : {}),
			...(s.todo ? {todo: String(s.todo).slice(0, 24)} : {}),
			...(+s.ed > 0 ? {ed: +s.ed} : {}),
			...(+s.was > 0 ? {was: Math.min(600, Math.round(+s.was))} : {}),
			...(+s.away > 0 ? {away: Math.min(600, Math.round(+s.away))} : {})
		}));
const sumMin = a => a.reduce((n, s) => n + (+s.min || 0), 0);
/* whole texts are packed: three years of records are about 1 MB, packed about a tenth */
const Pack = {
	can: "CompressionStream" in window && "DecompressionStream" in window,
	async run(bytes, S2) {
		return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S2)).arrayBuffer());
	},
	async pack(o) {
		const j = JSON.stringify(o);
		if (!this.can) return j;
		const b = await this.run(new TextEncoder().encode(j), new CompressionStream("gzip"));
		let x = "";
		for (let i = 0; i < b.length; i += 8192) x += String.fromCharCode(...b.subarray(i, i + 8192));
		return "FF2." + btoa(x) + ".";
	},
	async unpack(s) {
		/* apps for notes may break the line or add spaces */
		const m = s.match(/FF2\.([\w+/=\s]+)\./);
		if (!m) {
			if (/FF2\./.test(s)) throw new Error("cut");
			return JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1));
		}
		if (!this.can) throw new Error("old");
		const b = Uint8Array.from(atob(m[1].replace(/\s/g, "")), c => c.charCodeAt(0));
		return JSON.parse(new TextDecoder().decode(await this.run(b, new DecompressionStream("gzip"))));
	}
};
const onIos = () =>
	/iP(hone|ad|od)/.test(navigator.userAgent) ||
	(/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
/* hands a file made here to the student: through the share sheet ("shared") where share is asked for and possible, otherwise as a download ("saved"); false when the sheet was closed */
async function giveFile(f, share) {
	if (share && navigator.canShare?.({files: [f]})) {
		try {
			await navigator.share({files: [f]});
			return "shared";
		} catch (e) {
			/* closed again, or still open after a second tap. Every other refusal comes although it said that it can: the file is saved instead */
			if (e.name === "AbortError" || e.name === "InvalidStateError") return false;
		}
	}
	const a = document.createElement("a");
	a.href = URL.createObjectURL(f);
	a.download = f.name;
	document.body.append(a);
	a.click();
	a.remove();
	setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
	return "saved";
}
const Backup = {
	/* what is saved now, key by key, together with what is only in memory because saving failed; all: also what stays on this device (for the undo) */
	keys(all) {
		const out = {},
			names = new Set(Object.keys(store.mem));
		try {
			for (const k of Object.keys(localStorage))
				if (k.startsWith(STORE_PRE)) names.add(k.slice(STORE_PRE.length));
		} catch (e) {}
		for (const k of names) {
			if (STORE_TEMP.has(k) || k.endsWith(".broken")) continue;
			try {
				out[k] = JSON.parse(store.mem[k] ?? store.raw(k));
			} catch (e) {}
		}
		out.prefs = copyOf(P);
		out.sessions = sessions;
		out.mycity = copyOf(MC);
		out.timer = {mode: S.mode, custom: S.custom, subj: S.subj};
		if (!all) {
			delete out.prefs.id;
			delete out.prefs.birth;
		}
		return out;
	},
	make(all) {
		return {app: "focusfamily", v: 2, ver: APP_VER, at: new Date().toISOString(), keys: this.keys(all)};
	},
	day: at => t("bkDate", {y: at.getFullYear(), m: at.getMonth() + 1, d: at.getDate()}),
	async text() {
		const o = this.make();
		return t("bkHead", {d: this.day(new Date()), n: sessions.length}) + "\n" + (await Pack.pack(o));
	},
	done(how) {
		setP({bk: {at: Date.now(), n: sessions.length}});
		track("backup", {how});
		this.card();
	},
	async copy() {
		const p = this.text();
		let ok = false;
		/* Safari only lets the clipboard be used in the tap itself: it is given the text as a promise */
		if (window.ClipboardItem && navigator.clipboard?.write)
			try {
				await navigator.clipboard.write([
					new ClipboardItem({"text/plain": p.then(x => new Blob([x], {type: "text/plain"}))})
				]);
				ok = true;
			} catch (e) {}
		const x = await p;
		if (!ok)
			try {
				await navigator.clipboard.writeText(x);
				ok = true;
			} catch (e) {}
		if (!ok) {
			const a = document.createElement("textarea");
			a.value = x;
			a.className = "vh";
			(document.querySelector("dialog[open]") || document.body).append(a);
			a.select();
			try {
				ok = document.execCommand("copy");
			} catch (e) {}
			a.remove();
		}
		if (ok) this.done("copy");
		return ok;
	},
	async file() {
		const f = new File([JSON.stringify(this.make())], t("bkFileName", {d: ymd(new Date())}), {
			type: "application/json"
		});
		/* iPhone and iPad: the share sheet has 「"ファイル"に保存」; a download would only open the text */
		if (!(await giveFile(f, onIos()))) return false;
		this.done("file");
		return true;
	},
	/* the card in 設定 */
	card() {
		$("bkDay").textContent = P.bk ? t("bkLast", {d: this.day(new Date(P.bk.at)), n: P.bk.n}) : t("bkNever");
		$("b-undo").hidden = store.raw("undo") == null;
	},
	/* on the reward card (never while focusing): after 7 days of use without a backup and when the last one is 7 days old; at most once a day */
	age: () => dayDiff(dayKey(P.bk?.at || Math.min(...sessions.map(s => s.start))), dayKey(now())),
	due() {
		return !Saver.bad && !!sessions.length && P.bkAsk !== dayKey(now()) && this.age() >= 7;
	},
	offer(el) {
		const n = this.age();
		setP({bkAsk: dayKey(now())});
		const d = document.createElement("div");
		d.className = "bkr";
		d.innerHTML = `<p role="status">${esc(t(P.bk ? "bkrAgo" : "bkrNone", {n}))}</p><button type="button" class="btn">${esc(t("bkrGo"))}</button>`;
		d.querySelector("button").onclick = async () => {
			const ok = await this.copy();
			d.querySelector("p").textContent = t(ok ? "bkCopied" : "bkNoCopy");
			if (ok) d.querySelector("button").remove();
		};
		el.querySelector(".racts").prepend(d);
	},
	/* ----- putting one back ----- */
	got: null,
	open() {
		this.got = null;
		$("bk").value = "";
		$("bkErr").textContent = "";
		$("bkIn").hidden = false;
		$("bkOut").hidden = true;
		if (!$("bkd").open) $("bkd").showModal();
	},
	/* {d, rows, v2} from a text, or the key of what is wrong with it */
	async read(text) {
		let d;
		try {
			d = await Pack.unpack(text);
			if (d?.app !== "focusfamily") throw 0;
			if (d.v === 2) {
				if (!isObj(d.keys) || !isObj(d.keys.prefs) || !Array.isArray(d.keys.sessions)) throw 0;
			} else if (d.v > 2) return "bkNew";
			else if (!Array.isArray(d.sessions)) throw 0;
		} catch (e) {
			return e.message === "old" ? "bkOldWeb" : "bkBad";
		}
		if (d.v === 2 && (d.keys.prefs.v | 0) > MIGRATIONS.length) return "bkNew";
		d = cleanIn(d);
		const v2 = d.v === 2;
		return {d, v2, rows: cleanRows(v2 ? d.keys.sessions : d.sessions)};
	},
	/* what is in it, beside what this device has now */
	sum({d, rows, v2}) {
		const at = new Date(d.at),
			line = (k, v) => `<dt>${esc(t(k))}</dt><dd>${esc(v)}</dd>`,
			rec = a => t("bkRecV", {n: a.length, t: hmFmt(sumMin(a))});
		return `<dl class="bksum">${v2 && !isNaN(at) ? line("bkWhen", this.day(at)) : ""}${v2 ? line("bkName", String(d.keys.prefs.nick || "") || t("bkNoName")) : ""}${line("bkRec", rec(rows))}${v2 ? line("akari", (+d.keys.mycity?.akari || 0).toLocaleString()) : ""}${line("bkNow", rec(sessions))}</dl>`;
	},
	async look(text) {
		const err = k => {
			$("bkErr").textContent = k ? t(k) : "";
		};
		err("");
		if (!text.trim()) return err("bkEmpty");
		const g = await this.read(text);
		if (typeof g === "string") return err(g);
		$("bk").value = "";
		this.got = g;
		$("bkOut").innerHTML =
			this.sum(g) +
			`<p>${esc(t(g.v2 ? "bkSwap" : "bkAdd"))}${esc(t("bkOnce"))}</p><div class="acts"><button type="button" class="btn main" id="bkDo">${esc(t("bkDo"))}</button><button type="button" class="btn" id="bkNo">${esc(t("bkNo"))}</button></div>`;
		$("bkDo").onclick = () => this.put();
		$("bkNo").onclick = () => $("bkd").close();
		$("bkIn").hidden = true;
		$("bkOut").hidden = false;
		$("bkDo").focus({preventScroll: true});
		$("bkd").scrollTop = 0;
	},
	/* a session is running here or in another tab */
	busy: () => RUN(S.phase) || RUN(store.get("timer", {}).phase),
	/* all keys at once or none: the way back, or null when there is no room */
	write(next) {
		const old = {},
			done = [],
			set = (k, v) =>
				v == null ? localStorage.removeItem(STORE_PRE + k) : localStorage.setItem(STORE_PRE + k, v),
			back = () => {
				/* take back first what grew, so that the old state fits again */
				for (const k of done) set(k, null);
				for (const k of done) set(k, old[k]);
			};
		try {
			for (const k in next) {
				old[k] = store.raw(k);
				set(k, next[k] == null ? null : JSON.stringify(next[k]));
				done.push(k);
			}
		} catch (e) {
			back();
			return null;
		}
		return back;
	},
	/* …then every open tab starts again from the new state */
	swap(next, say) {
		if (!this.write(next)) return false;
		return this.restart(say);
	},
	restart(say) {
		store.mem = {};
		store.reloading = true;
		localStorage.setItem(STORE_PRE + "gen", uid());
		sessionStorage.setItem("focusfamily.say", say);
		if (say === "m_bkDone") sessionStorage.setItem("focusfamily.back", "1");
		location.reload();
		return true;
	},
	async put() {
		const g = this.got,
			err = k => {
				$("bkErr").textContent = t(k);
			};
		if (!g) return;
		if (this.busy()) return err("bkBusy");
		store.pull("sessions");
		const was = this.make(true);
		/* what comes with the backup and was not here before goes again with it */
		for (const k of this.names(g)) was.keys[k] ??= null;
		const undo = {at: Date.now(), code: await Pack.pack(was)};
		if (!store.put("undo", JSON.stringify(undo))) return err("bkNoRoom");
		const next = this.next(g);
		track("restore", {v: g.v2 ? 2 : 1, n: g.rows.length});
		if (!this.swap(next, "m_bkDone")) {
			localStorage.removeItem(STORE_PRE + "undo");
			err("bkNoRoom");
		}
	},
	/* what of g belongs on this device */
	names: g => Object.keys(g.d.keys || {}).filter(k => !STORE_TEMP.has(k) && /^\w{1,24}$/.test(k)),
	/* every key as it is after putting g back: the records of both, the rest from g */
	next(g) {
		/* a record that was deleted here after this backup comes back, and is sent again if the server had it */
		const back = g.rows.filter(x => gone[x.id] > (x.ed || 0)),
			ids = back.filter(x => !x.hand).map(x => x.id),
			next = {
				sessions: LOG.join(
					sessions,
					back.length ? g.rows.map(x => (back.includes(x) ? {...x, ed: Rec.at(x.id)} : x)) : g.rows,
					gone
				)
			};
		if (ids.length) {
			next.outbox = [...store.get("outbox", []).filter(x => !ids.includes(outId(x))), ...ids];
		}
		if (g.v2) {
			for (const k of this.names(g)) if (k !== "sessions") next[k] = g.d.keys[k];
			/* scores are records too: both stay, and of one that is in both the one on this device */
			store.pull("scores");
			next.scores = {...PLAN.clean(isObj(next.scores) ? next.scores : {}), ...scores};
			next.prefs = Object.assign(next.prefs, {
				id: P.id,
				birth: P.birth,
				instOk: P.instOk,
				/* a lock for families is never lost by putting something back */
				lock: P.lock || (Lock.ok(next.prefs.lock) ? next.prefs.lock : null),
				lang: "ja",
				seat: -1,
				solo: false,
				city: true,
				mine: false,
				homeSit: false,
				bk: {at: Date.parse(g.d.at) || Date.now(), n: g.rows.length}
			});
			if (!isObj(next.mycity)) delete next.mycity;
			next.timer = {phase: "idle", mode: 25, ...(isObj(next.timer) ? next.timer : {})};
		} else {
			const Q = (next.prefs = copyOf(P));
			for (const s of Array.isArray(g.d.subjects) ? g.d.subjects : [])
				if (s && s.name && !Q.subjects.some(x => x.name === s.name))
					Q.subjects.push({
						id: uid(),
						name: String(s.name).slice(0, 16),
						cat: CATS[s.cat] ? s.cat : "other",
						goal: Math.max(0, Math.min(6000, +s.goal || 0))
					});
			for (const e of Array.isArray(g.d.exams) ? g.d.exams : [])
				if (
					e &&
					/^\d{4}-\d{2}-\d{2}$/.test(e.date) &&
					Q.exams.length < 5 &&
					!Q.exams.some(x => x.name === e.name && x.date === e.date)
				)
					Q.exams.push({id: uid(), name: String(e.name).slice(0, 24), date: e.date});
		}
		return next;
	},
	/* the state from before the last バックアップから戻す; sessions finished since then stay */
	async undo() {
		const say = k => {
			$("bkmsg").textContent = t(k);
		};
		if (this.busy()) return say("bkBusy");
		try {
			const u = store.get("undo", null),
				k = (await Pack.unpack(u.code)).keys;
			store.pull("sessions");
			k.sessions = joinSessions(
				k.sessions,
				sessions.filter(s => (s.ed || s.start) > u.at)
			);
			/* the id of a score begins with its moment */
			store.pull("scores");
			for (const [id, x] of Object.entries(scores))
				if (parseInt(id.slice(0, -3), 36) > u.at) (k.scores ||= {})[id] = x;
			k.undo = null;
			k.prefs.lock = P.lock || null;
			if (!this.swap(k, "m_bkUndone")) say("bkNoRoom");
		} catch (e) {
			say("bkBad");
		}
	}
};
I18N.ja.bkDate = "{y}年{m}月{d}日";
$("b-copy").onclick = async () => {
	$("bkmsg").textContent = t((await Backup.copy()) ? "bkCopied" : "bkNoCopy");
};
$("b-file").onclick = async () => {
	if (await Backup.file()) $("bkmsg").textContent = t("bkSaved");
};
$("b-restore").onclick = () => Backup.open();
$("b-undo").onclick = () => Backup.undo();
$("bkPick").onclick = () => $("bkFile").click();
$("bkFile").onchange = async e => {
	const f = e.target.files[0];
	e.target.value = "";
	if (f) Backup.look(await f.text());
};
$("bkLook").onclick = () => Backup.look($("bk").value);
/* the pasted code itself is not shown: the content is */
$("bk").addEventListener("paste", e => {
	const x = e.clipboardData?.getData("text/plain");
	if (!x) return;
	e.preventDefault();
	Backup.look(x);
});
$("bkd").addEventListener("click", e => {
	if (e.target.closest(".close") || e.target === $("bkd")) $("bkd").close();
});
/* the line that stays */
Saver.shut = {};
Saver.draw = back => {
	const el = $("keepline"),
		bad = Saver.bad && !Saver.shut.bad,
		lost = !bad && store.lost.length && !Saver.shut.lost;
	if (back) {
		Saver.shut.bad = false;
		msg("svOk");
	}
	el.hidden = !bad && !lost;
	if (el.hidden) return;
	const touch = matchMedia("(pointer:coarse)").matches,
		x = t(!touch ? "svPc" : Math.min(screen.width, screen.height) >= 600 ? "svPad" : "svPhone"),
		some = store.lost.every(l => l[1]),
		empty = bad && !sessions.length;
	el.innerHTML = `<div><b>${esc(t(bad ? "svT" : "lsT", {x}))}</b><span>${esc(t(bad ? (empty ? "svP0" : "svP") : some ? "lsSome" : "lsNone"))}</span></div><button type="button" class="x" aria-label="閉じる">✕</button>${empty ? "" : `<button type="button" class="btn">${esc(t(bad ? "bkrGo" : "bkBack"))}</button>`}`;
	el.querySelector(".x").onclick = () => {
		Saver.shut[bad ? "bad" : "lost"] = true;
		Saver.draw();
	};
	if (!empty)
		el.querySelector(".btn").onclick = async () => {
			if (!bad) return Backup.open();
			el.querySelector("span").textContent = t((await Backup.copy()) ? "bkCopied" : "bkNoCopy");
		};
};
if (Saver.bad || store.lost.length) Saver.draw();
/* tried again on its own, also when nothing else is saved */
setInterval(() => {
	if (Saver.bad) store.retry();
}, 20e3);
{
	let say = "";
	try {
		say = sessionStorage.getItem("focusfamily.say");
	} catch (e) {}
	if (say) {
		sessionStorage.removeItem("focusfamily.say");
		if (/^m_(bk|mv|wp)\w+$/.test(say)) setTimeout(() => msg(say), 1500);
	}
}
