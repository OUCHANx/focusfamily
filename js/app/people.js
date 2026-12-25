/* Reporting and blocking, the list of blocked people, and the app opened inside another app. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./move.js";
import {I18N} from "./words.js";
import {$, esc} from "./base.js";
import {store} from "./store.js";
import {P, setP, t} from "./prefs.js";
import {sessions, track} from "./records.js";
import {S} from "./clock.js";
import {msg} from "./toast.js";
import {Presence} from "./presence.js";
import {Chat, STAMPS} from "./chat.js";
import {Friends} from "./friends.js";
import {Groups} from "./groups.js";
import {Circle} from "./circle.js";
import {Visit} from "./visit.js";
import {Ask, Safe} from "./safe.js";
import {changed} from "./profile.js";
import {hbType} from "./exam.js";
import {curView} from "./boot.js";
import * as UI from "../parts.js";
export {People, Blocks, InApp, goExam};
/* ---- end of links ---- */
/* report and block, the same sheet from the profile card, a friend, a request, a member of a group, a line of the chat and a group.
   w: {name, handle, tok (number of the person in this room), msg (line of the chat), place, friend, add, kick (group), group: {id, name, mine}} */
const WHY = ["contact", "meet", "words", "sexual", "other"],
	WHY_LOOK = {contact: "phone", meet: "places", words: "hurt", sexual: "halt", other: "more"};
const People = {
	w: null,
	name: w => w.name || (w.handle ? "@" + w.handle : t("chSomeone")),
	open(w) {
		this.w = w;
		const n = w.name || w.handle ? t("chSan", {n: this.name(w)}) : t("chSomeone"),
			row = (k, x, i, tone) => UI.row({ic: i, tone, title: t(x), go: false, at: `data-p="${k}"`}),
			own = [
				w.friend && row("rm", "frRemove", "person", "sky"),
				w.kick && row("kick", "grKick", "door", "sky")
			].filter(Boolean),
			/* a person can be reported since schema13.sql; a line of the chat and a public group always could */
			rep = Safe.on || w.msg || w.group,
			d = Ask.show(
				w.group
					? t("grReportQ", {n: w.group.name})
					: w.msg
						? `${n}「${(STAMPS[w.msg.body] || w.msg.body).replace("|", "")}」`
						: n,
				(w.add ? `<div class="u-rows">${row("add", "frAddQ", "friends", "mint")}</div>` : "") +
					(w.friend && Visit.can(w.handle)
						? `<div class="u-rows">${row("visit", "vsGo", "home", "mint")}</div><p class="note">${esc(t("vsTold"))}</p>`
						: "") +
					(rep
						? UI.group(
								t("ppH"),
								WHY.map(k =>
									UI.row({
										ic: WHY_LOOK[k],
										tone: "coral",
										title: t("rs_" + k),
										go: false,
										at: `data-why="${k}"`
									})
								)
							) + `<p class="note">${esc(t("ppP"))}</p>`
						: "") +
					(own.length ? `<div class="u-rows">${own.join("")}</div>` : "") +
					(w.group ? "" : this.blockRow(w)),
				w.group ? "friends" : w.msg ? "chat" : "person"
			);
		this.wire(d);
	},
	blockRow: w =>
		`<div class="askacts"><button type="button" class="btn danger" data-p="block">${esc(t("ppBlock"))}</button></div><p class="note">${esc((Safe.on ? t("ppBlockN") : t("ppBlockOld")) + (w.friend ? t("ppBlockF") : ""))}</p>`,
	wire() {
		$("askB").onclick = async e => {
			const b = e.target.closest("button"),
				w = this.w;
			if (!b) return;
			if (b.dataset.why) {
				for (const x of $("askB").querySelectorAll("button")) x.disabled = true;
				return this.done(await this.report(w, b.dataset.why), b.dataset.why);
			}
			const k = b.dataset.p;
			if (k === "close") Ask.close();
			else if (k === "block") Ask.twice(b, t("ppBlockSure"), () => this.block(w));
			else if (k === "leave") {
				Ask.close();
				await Groups.leave(w.group.id);
			} else if (k === "add") {
				Ask.close();
				await Friends.request(w.handle);
			} else if (k === "visit") {
				Ask.close();
				await Visit.go(w.handle);
			} else if (k === "rm") {
				if (!(await Ask.yes(t("frRemoveQ", {h: this.name(w)}), "", t("frRemove")))) return;
				await Friends.rpc("remove_friend", {p_handle: w.handle});
				await Friends.refresh();
			} else if (k === "kick") {
				if (!(await Ask.yes(t("grKickQ", {h: this.name(w)}), Safe.on ? t("grKickNote") : "", t("grKick"))))
					return;
				await Friends.rpc("remove_group_member", {p_group: w.kick, p_handle: w.handle});
				await Groups.refresh();
			}
		};
	},
	/* the answer of the server: ok, already, limit, no, or null without an answer */
	async report(w, why) {
		const ask = async (n, a) => (await Friends.rpc(n, a).catch(() => null))?.data ?? null;
		if (w.group)
			return Safe.on
				? ask("group_report", {p_id: w.group.id, p_reason: why})
				: ask("report_group", {p_id: w.group.id});
		const r = [];
		/* the line: three reports hide it for everybody */
		if (w.msg) r.push(await ask("report_message", {p_id: w.msg.id, p_reason: why}));
		/* the person */
		if (Safe.on)
			r.push(
				await ask("report_user", {
					p_who: w.msg ? null : w.tok || "@" + w.handle,
					p_reason: why,
					p_place: w.place || "other",
					p_msg: w.msg?.id ?? null
				})
			);
		return ["ok", "already", "moved", "limit"].find(x => r.includes(x)) || r[0];
	},
	done(r, why) {
		const w = this.w,
			ok = r === "ok" || r === "already";
		if (r === "moved") {
			Ask.close();
			return Presence.moveOn();
		}
		if (w.msg && ok) Chat.hide(w.msg.id);
		Ask.show(
			t(r === "already" ? "ppAlready" : ok ? "ppDone" : "ppNo"),
			`<p>${esc(t(ok ? "ppDoneP" : r === "limit" ? "ppLimit" : "ppNoP"))}</p>` +
				(ok && why !== "words" && why !== "other"
					? `<p><b>${esc(t("ppTell"))}</b></p><div class="askacts"><a class="btn" href="help/" target="_blank" rel="noopener">${esc(t("ppHelp"))}</a></div>`
					: "") +
				(w.group
					? w.group.mine
						? `<div class="askacts"><button type="button" class="btn danger" data-p="leave">${esc(t("grLeave"))}</button></div>`
						: ""
					: this.blockRow(w)) +
				`<div class="askacts"><button type="button" class="btn" data-p="close">${esc(t("ppClose"))}</button></div>`,
			"shield"
		);
		this.wire();
	},
	/* counts here at once, also when the server gives no answer: then it is sent again with every round (Chat.shut) */
	async block(w) {
		const q = {
			id: w.msg?.id || 0,
			handle: w.handle || "",
			t: w.tok || "",
			u: w.uid || (Presence.old ? w.tok || "" : ""),
			n: 0
		};
		Ask.close();
		const b = await Presence.api("block", q).catch(() => null);
		if (!b) {
			Chat.shut.push(q);
			store.set("blockq", Chat.shut);
		}
		if (!b || b === "ok") {
			for (const [k, p] of Presence.peers)
				if (p.id && (p.id === q.t || p.id === q.u))
					Presence.peers.set(k, {...Presence.veil(p.seat), ts: Date.now()});
			Presence.rev = 0;
			Chat.forget(q.handle, q.t);
			if (q.handle) Circle.drop(h => h !== q.handle);
			if (q.handle) Visit.drop(h => h !== q.handle);
			changed();
			if (b && Safe.st) {
				Safe.st = {...Safe.st, blocked: (Safe.st.blocked || 0) + 1};
				Safe.card();
			}
			Friends.refresh();
			Groups.refresh();
		}
		msg(!b ? "chBlockLater" : b === "ok" ? (Safe.on ? "ppBlocked" : "fr_blocked") : "fr_error");
	}
};
/* the people this student has blocked, each with a way back */
const Blocks = {
	async open() {
		Ask.show(t("blkT"), `<p class="note">${esc(t("frLoading"))}</p>`, "shield");
		await this.draw();
	},
	async draw() {
		const {data, error} = await Friends.rpc("my_blocks").catch(() => ({error: {}}));
		if (error || !$("askD").open) {
			if ($("askD").open) $("askB").innerHTML = `<p class="note">${esc(t("fr_error"))}</p>`;
			return;
		}
		Ask.show(
			t("blkT"),
			data.length
				? `<p class="note">${esc(t("blkBack"))}</p><ul class="u-rows blks">${data
						.map(x => {
							const d = new Date(x.at);
							return `<li><b>${esc(x.name || (x.handle ? "@" + x.handle : t("blkNoName")))}<small>${esc(t("blkAt", {d: `${d.getMonth() + 1}/${d.getDate()}`}))}</small></b><button type="button" class="btn" data-id="${esc(x.id)}">${esc(t("blkOff"))}</button></li>`;
						})
						.join("")}</ul>`
				: `<p>${esc(t("blkNone"))}</p>`,
			"shield"
		);
		if (Safe.st) {
			Safe.st = {...Safe.st, blocked: data.length};
			Safe.card();
		}
		$("askB").onclick = e => {
			const b = e.target.closest("[data-id]");
			if (!b) return;
			Ask.twice(b, t("blkSure"), async () => {
				b.disabled = true;
				const r = (await Friends.rpc("unblock", {p_id: b.dataset.id}).catch(() => null))?.data;
				if (r !== "ok") msg("fr_error");
				Presence.rev = 0;
				Presence.push(0);
				await this.draw();
			});
		};
	}
};
/* links are often opened inside another app (LINE, Instagram, X …). There the page cannot be put on the home screen and its records live apart from Safari or Chrome */
Object.assign(I18N.ja, {
	iaTitle: "{b}で開くのがおすすめです",
	iaText: "{b}で開くと、記録が消えにくく、ホーム画面にも置けます。",
	iaOpen: "{b}で開く",
	iaCopy: "リンクをコピー",
	iaStay: "このまま使う",
	iaCopied: "コピーしました。{b}を開いて、アドレスのところに貼りつけてください。",
	iaHand: "下のリンクを長押ししてコピーし、{b}で開いてください。"
});
const InApp = {
	kind: (ua => {
		const k = [
			["line", /\bLine\//],
			["instagram", /Instagram|Barcelona/],
			["facebook", /FBAN|FBAV|FB_IAB|FB4A/],
			["x", /Twitter/],
			["tiktok", /TikTok|musical_ly|BytedanceWebview/i],
			["yahoo", /YJApp|jp\.co\.yahoo/i],
			["other", /MicroMessenger|KAKAOTALK|Snapchat|Discord|; wv\)/]
		].find(([, re]) => re.test(ua));
		return k ? k[0] : "";
	})(navigator.userAgent),
	browser: /iPhone|iPad|iPod/.test(navigator.userAgent) ? "サファリ" : "クローム",
	/* the address for the real browser; an invitation goes along */
	url(x) {
		const q = new URLSearchParams(x),
			f = store.get("invite", ""),
			g = store.get("ginvite", "");
		if (f) q.set("f", f);
		if (f && store.get("invitek", "")) q.set("k", store.get("invitek", ""));
		if (g) q.set("g", g);
		if (P.src && P.src !== "other") q.set("s", P.src);
		if (curView === "exam") q.set("go", "exam-" + hbType);
		return location.origin + location.pathname + (q.size ? "?" + q : "");
	},
	/* before the character card, once per browser; false when there is nothing to say */
	ask(then) {
		if (!this.kind || store.get("inapp", 0)) return false;
		store.set("inapp", 1);
		const d = $("inapp"),
			b = {b: this.browser},
			line = this.kind === "line";
		$("inappT").textContent = t("iaTitle", b);
		$("inappP").textContent = t("iaText", b);
		$("inappMsg").textContent = "";
		$("inappUrl").hidden = true;
		const copy = async () => {
			const u = this.url();
			let ok = false;
			try {
				await navigator.clipboard.writeText(u);
				ok = true;
			} catch (e) {
				const i = $("inappUrl");
				i.value = u;
				i.hidden = false;
				i.focus();
				i.select();
				try {
					ok = document.execCommand("copy");
				} catch (x) {}
				i.hidden = ok;
			}
			$("inappMsg").textContent = t(ok ? "iaCopied" : "iaHand", b);
		};
		$("inappGo").textContent = t(line ? "iaOpen" : "iaCopy", b);
		$("inappGo").onclick = line ? () => (location.href = this.url({openExternalBrowser: "1"})) : copy;
		$("inappCopy").hidden = !line;
		$("inappCopy").onclick = copy;
		$("inappStay").onclick = () => d.close();
		d.addEventListener("close", then, {once: true});
		d.showModal();
		$("inappT").focus();
		return true;
	}
};
if (new URLSearchParams(location.search).has("openExternalBrowser")) {
	const u = new URL(location.href);
	u.searchParams.delete("openExternalBrowser");
	history.replaceState(null, "", u.pathname + u.search + u.hash);
}
/* a link can carry a friend and a group: both are read before the address is cleaned. ?go=exam-ct, exam-teiki or exam-moshi (the pages kyotsu-test/, teiki-test/ and moshi/)
   opens 本番モード with that timetable; a session that is still running stays on screen instead */
let goExam = "";
/* where a new student comes from: the tag ?s= of the link, else the app or the site around it. One word, once per device, and only with 「使い方の数字を送る」 on (track) */
if (!P.src) {
	const s = new URLSearchParams(location.search).get("s") || "",
		from = (/^https:\/\/([^/]+)/.exec(document.referrer) || [])[1] || "";
	setP({
		src: /^(line|x|ig|qr|card|home)$/.test(s)
			? s
			: {line: "line", x: "x", instagram: "ig"}[InApp.kind] ||
				(from === "t.co" ? "x" : /(^|\.)instagram\.com$/.test(from) ? "ig" : "other")
	});
	if (!P.avatar && !sessions.length) track("source", {s: P.src});
}
{
	const q = new URLSearchParams(location.search),
		g = q.get("g") || "",
		f = q.get("f") || "",
		okG = /^[A-Za-z2-9]{6}$/.test(g),
		okF = /^@?[a-z0-9_]{3,15}$/i.test(f);
	if (okG) store.set("ginvite", g.toUpperCase());
	if (okF) {
		store.set("invite", f.replace(/^@/, "").toLowerCase());
		store.set("invitek", /^[0-9a-z]{6,40}$/i.test(q.get("k") || "") ? q.get("k") : "");
	}
	if (S.phase === "idle") goExam = /^exam-(ct|high|teiki|moshi|shikaku)$/.exec(q.get("go"))?.[1] || "";
	if (okG || okF || q.has("go") || q.has("s"))
		history.replaceState(null, "", location.pathname + (goExam ? "#exam" : location.hash));
}
