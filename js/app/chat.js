/* The chat of a room: stamps for everybody, words only for friends and members of the same group. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./shop.js";
import {$, esc} from "./base.js";
import {store} from "./store.js";
import {P, now, saveP, t} from "./prefs.js";
import {track} from "./records.js";
import {msg} from "./toast.js";
import {Net, Presence} from "./presence.js";
import {sheetYield} from "./places.js";
import {Speaker} from "./speaker.js";
import {Friends} from "./friends.js";
import {Circle} from "./circle.js";
import {Age, JA, Safe} from "./safe.js";
import {Lock} from "./lock.js";
import {openCare} from "./look.js";
import * as FR from "../friends.js";
import {icon as ic} from "../icons.js";
import {GROUPS as STAMP_GROUPS, stampPic} from "../stamps.js";
export {STAMPS, Chat};
/* ---- end of links ---- */
/* ---------- friends: @ID, search, invite link, requests, block, where they are, friend boost ---------- */
/* ---------- room chat (schema8, 9 and 11.sql): only for people seated in the same room, from age 13; can be turned off.
   Fixed-phrase stamps reach everybody in the room. Written words (60 characters) reach only accepted friends and members of the
   same invitation-code group; the server decides who that is (chat_scope), the panel shows their names, and the words go to exactly the
   people on the panel (send_room_text with the marks from chat_scope). The name of a stranger is not shown beside a stamp.
   Server-side word filter and rate limits, report (3 reports hide a message) and block ---------- */
/* in the order they are shown; the number is what the server stores. s9 to s12 need schema11.sql and stay last, so that they are added
   behind the others and no button moves. admin.html has the same list for the reports */
const STAMPS = {
	s7: "おはよう",
	s1: "がんばろう",
	s5: "ファイト！",
	s3: "いっしょに|がんばろう",
	s6: "ありがとう",
	s2: "おつかれ|さま",
	s4: "休憩|しよう",
	s8: "おやすみ",
	s12: "ただいま",
	s11: "集中|するね",
	s9: "あと少し！",
	s10: "すごい！"
};
/* "|" marks where a label may break into two lines on its button */
const stampHtml = k => esc(STAMPS[k] || "").replace("|", "<wbr>");
const Chat = {
	open: false,
	last: 0,
	list: [],
	age() {
		const b = P.birth;
		if (!b) return null;
		const [y, m] = b.split("-").map(Number),
			d = new Date();
		return d.getFullYear() - y - (d.getMonth() + 1 < m ? 1 : 0);
	},
	under: false,
	/* 13 or over: yes, no, or null while the question is open. A device that got its account from another phone has no month of birth, but the server knows the answer */
	grown() {
		if (this.under) return false;
		const a = this.age(),
			s = Safe.st?.age;
		return a != null ? a >= 13 : s === "ok" ? true : s === "under" ? false : null;
	},
	/* may written words be promised: not to somebody under 13 or who has not answered, and not while the chat is off */
	words() {
		return this.grown() === true && !P.chatOff && !Lock.on;
	},
	/* a promise of a group is running whose leader wants the chat closed meanwhile: until when, or 0 */
	rest: () => (Circle.quiet > now() ? Circle.quiet : 0),
	/* off until the student has opened the panel and said yes to its rules */
	usable() {
		return (
			Presence.online &&
			!Lock.on &&
			!Safe.ban() &&
			!P.chatOff &&
			!!P.chatYes &&
			this.grown() === true &&
			!this.rest()
		);
	},
	toggle() {
		this.open ? this.close() : this.show();
	},
	show() {
		sheetYield();
		this.open = true;
		this.liveAt = performance.now();
		$("stage").classList.add("chat-open");
		$("chatP").hidden = false;
		$("b-chat").setAttribute("aria-expanded", "true");
		if (performance.now() - Circle.at > 60e3) Circle.read();
		this.dot();
		this.say("");
		this.render();
		this.newest();
		$("chatP").focus({preventScroll: true});
		this.recheck();
	},
	/* show the newest line; once more after Float has fitted the panel to the free height */
	newest() {
		const go = () => {
			const L = $("chatP").querySelector(".ch-list");
			if (L) L.scrollTop = L.scrollHeight;
		};
		go();
		requestAnimationFrame(() => requestAnimationFrame(go));
	},
	say(x) {
		const m = $("chMsg");
		if (m) m.textContent = x;
	},
	close() {
		if (!this.open) return;
		const had = $("chatP").contains(document.activeElement);
		this.open = false;
		$("stage").classList.remove("chat-open");
		$("chatP").hidden = true;
		$("b-chat").setAttribute("aria-expanded", "false");
		if (had) $("b-chat").focus({preventScroll: true});
	},
	reset() {
		this.last = 0;
		this.anew = false;
		this.list = [];
		this.scopeAt = 0;
		this.dot();
		if (this.open) this.render();
	},
	/* who can read written words here: {text, names, n, to, wait} from chat_scope. While the panel is open the answer comes with every call of Presence;
	   a database without schema12.sql is asked when the panel opens and then every 20 seconds. An answer that got lost changes nothing: the last one stays */
	scope: null,
	scopeAt: 0,
	scopeKey: "",
	scopeN: 0,
	/* "new": the server sorts out whose words reach whom (schema11.sql). Until that is known, or on an older server: stamps only,
	   and words from people who are not friends are not shown. Remembered, so that the dot is right before the panel is first opened */
	srv: store.get("chatsrv", ""),
	recheck() {
		this.scopeAt = 0;
		if (this.open) this.ask();
	},
	/* the readers are those of one seat in one room */
	place() {
		const key = Presence.room + ":" + P.seat;
		if (key === this.scopeKey) return key;
		this.scopeAt = 0;
		this.scope = null;
		return (this.scopeKey = key);
	},
	setScope(x, srv = "new") {
		this.place();
		this.scope = this.shut.length
			? null
			: x; /* nobody can be written to until the server knows of the block */
		if (srv !== this.srv) store.set("chatsrv", (this.srv = srv));
	},
	/* news now: the next call brings the lines and the readers */
	ask() {
		if (this.open && this.usable() && P.seat >= 0) this.poll();
	},
	/* a database without schema12.sql: the readers by their own call */
	async askOld() {
		const key = this.place();
		if (Date.now() - this.scopeAt < 20e3) return;
		this.scopeAt = Date.now();
		let r = {error: {}};
		const n = ++this.scopeN;
		try {
			r = await Presence.sb.rpc("chat_scope", {p_room: Presence.room});
		} catch (e) {}
		if (key !== this.scopeKey || n !== this.scopeN) return;
		if (!r.error && r.data) this.setScope(r.data);
		else if (r.error && (r.status === 404 || r.error.code === "PGRST202")) this.setScope(null, "old");
		else this.scopeAt = Date.now() - 16e3;
		this.render();
	},
	/* what may be on screen */
	shown() {
		if (this.rest()) return [];
		return this.list.filter(
			r => r.kind === "stamp" || r.mine || this.srv === "new" || Friends.ids.has(r.user_id)
		);
	},
	/* the name of somebody who is not known here is chosen freely and could carry words, so it is not shown (schema11.sql leaves it out) */
	who(r) {
		return r.name && (this.srv === "new" || Friends.ids.has(r.user_id)) ? r.name : "";
	},
	san(r) {
		const n = this.who(r);
		return n ? t("chSan", {n}) : t("chSomeone");
	},
	seen: 0,
	dot() {
		if (this.open) this.seen = Math.max(this.seen, this.last);
		$("chatDot").hidden = this.open || !this.shown().some(r => !r.mine && r.id > this.seen);
	},
	/* somebody was blocked: their lines go away at once, and the readers are asked for anew before anything can be written */
	forget(handle, tok) {
		this.from = performance.now(); /* an answer that is still on its way knows nothing of the block */
		this.scopeN++;
		this.scope = null;
		this.list = this.list.filter(x => x.mine || !((handle && x.handle === handle) || (tok && x.t === tok)));
		this.anew = true; /* the server says once more which lines may be seen */
		this.dot();
		this.render();
		this.recheck();
		if (!this.open) Presence.push(0);
	},
	/* blocks the server has not taken yet: {id, handle, t, n}. They count here at once and are sent again with every round */
	shut: store.get("blockq", []),
	isShut(t, handle) {
		return this.shut.some(q => (t && (q.t === t || q.u === t)) || (handle && q.handle === handle));
	},
	async sendBlocks() {
		for (const q of [...this.shut]) {
			let r = null;
			try {
				r = await Presence.api("block", q);
			} catch (e) {
				if (!/^(PGRST\d+|[0-9A-Z]{5})$/.test(e.code || "")) return; /* no answer: with the next round */
				if (++q.n >= 5) r = "error"; /* the server is there but could not do it, five times */
			}
			if (r) this.shut = this.shut.filter(x => x !== q);
			store.set("blockq", this.shut);
			if (r) this.scopeAt = 0;
			if (r === "ok") Friends.refresh();
			else if (r) msg("fr_error");
		}
	},
	/* the server keeps only "13 or over: yes/no" (schema9.sql); the birth month itself stays on this device */
	ageSent: "",
	async sendAge(force) {
		if (!P.birth || !Presence.online || (!force && this.ageSent === Presence.uid + P.birth)) return;
		this.ageSent = Presence.uid + P.birth;
		try {
			const r = await Presence.call("set_chat_age", {p_ym: P.birth});
			this.under = r === "under";
			if (this.under) {
				Safe.kid();
				this.render();
			}
		} catch (e) {
			this.ageSent = "";
		}
	},
	/* the setting "use the room chat" as yes/no, so that nobody is named as a reader who has switched it off */
	offSent: store.get("chatoffsent", ""),
	async sendOff() {
		const want = Lock.on || P.chatOff || !P.chatYes ? Presence.uid : "";
		if (!Presence.online || !Presence.uid || want === this.offSent || (!P.birth && !Safe.st)) return;
		try {
			const r = await Presence.sb.rpc("set_chat_on", {p_on: !want});
			/* "none": the age is not answered yet, there is nobody to be named; told again with the next round after the answer */
			if (r.data === "none") return;
			if (!r.error) store.set("chatoffsent", (this.offSent = want));
			else if (r.status === 404) this.offSent = want; /* the older database has no such setting */
		} catch (e) {}
	},
	/* new lines and the readers come with the next call of Presence. Resolves when that call is done */
	async poll() {
		if (!Presence.online) return;
		if (Presence.busy) await Presence.round;
		await Presence.step();
	},
	/* is there anybody who would see a new line: the open panel or the dot on the button */
	wanted() {
		return (
			this.usable() &&
			(this.open || (!document.hidden && $("sleep").hidden && !$("b-chat").hidden && P.seat >= 0))
		);
	},
	liveAt: -1e9 /* the last line, or the panel was opened */,
	from: -1e9,
	anew: false,
	/* the answer of a call to the server: lines, and with the panel open the readers of written words. at: when the question was asked */
	take(rows, scope, at = 0) {
		if (at < this.from) return;
		if (!Presence.old && this.srv !== "new")
			store.set("chatsrv", (this.srv = "new")); /* schema12.sql needs schema11.sql */
		if (scope) this.setScope(scope);
		else if (Presence.old && this.open && this.usable()) this.askOld();
		if (rows && this.anew) {
			this.anew = false;
			this.list = [];
			if (!rows.length) this.dot();
		}
		if (rows?.length) {
			const news = rows.filter(
				r =>
					!(P.chatHide || []).includes(r.id) &&
					!(!r.mine && this.isShut(r.t || r.user_id, r.handle)) &&
					!this.list.some(x => x.id === r.id) &&
					(r.kind !== "stamp" || STAMPS[r.body])
			);
			this.list = [...this.list, ...news].slice(-60);
			this.last = Math.max(this.last, ...rows.map(r => r.id));
			this.liveAt = performance.now();
			this.dot();
		}
		this.render();
	},
	line(r) {
		const who = r.mine ? t("you") : this.who(r) || t("chSomeone");
		const body =
			r.kind === "stamp"
				? `<span class="ch-stamp">${stampPic(r.body)}<span>${stampHtml(r.body)}</span></span>`
				: esc(r.body);
		return `<li class="${r.mine ? "me" : ""}${r.kind === "stamp" ? " st" : ""}"><b>${esc(who)}</b><span>${body}</span>${r.mine ? "" : `<button type="button" class="ch-more" data-rep="${esc(r.id)}" aria-label="${esc(t("chReportAria", {n: this.san(r)}))}">…</button>`}</li>`;
	},
	rules: () =>
		`<p class="note">${esc(t("chRulesP"))}</p><ul class="chrules">${["chR1", "chR2", "chR3", "chR4"].map(k => `<li>${esc(t(k))}</li>`).join("")}</ul>`,
	/* yes to the rules; from here on others can write to this student */
	yes() {
		P.chatYes = true;
		P.chatOff = false;
		saveP();
		track("chat_on");
		this.sendOff();
		this.render();
		Safe.card();
		this.recheck();
		this.poll();
	},
	/* the kind of stamps that is open */
	group: "hi",
	/* the panel is built once per state; afterwards only what changed is painted, so words being typed are never lost */
	view: "",
	render() {
		const el = $("chatP");
		if (!this.open) return;
		const g = this.grown(),
			stop = Safe.stop(),
			view = Lock.on
				? "lock"
				: !Presence.online
					? "offline" + [Presence.left, Presence.lost, Presence.trying, Net.asked].map(Number).join("")
					: stop
						? "stop" + stop
						: P.chatOff
							? "off"
							: g == null
								? "age"
								: !g
									? "under"
									: !P.chatYes
										? "rules"
										: this.rest()
											? "rest" + this.rest()
											: "chat";
		if (view === this.view) {
			if (view === "chat") this.paint();
			return;
		}
		this.view = view;
		const head = `<div class="ch-h">${ic("chat")}<b>${esc(t("ctTitle"))}</b><button type="button" class="x" data-ch="close" aria-label="閉じる">✕</button></div>`;
		if (view === "lock") el.innerHTML = head + Lock.box("lkChat");
		else if (!Presence.online)
			el.innerHTML =
				head +
				(Presence.lost
					? `<p class="note">${esc(Net.why("chOffline"))}</p>${Net.again()}`
					: `<p class="note">${esc(t("frLoading"))}</p>`);
		else if (stop) el.innerHTML = head + stop;
		else if (view === "off")
			el.innerHTML =
				head +
				`<p class="note">${esc(t("chOffNote"))}</p><button type="button" class="btn" data-ch="on">${esc(t("chTurnOn"))}</button>`;
		else if (view === "age") el.innerHTML = head + Age.form('data-ch="age"');
		else if (view === "rules")
			el.innerHTML =
				head +
				this.rules() +
				`<div class="askacts"><button type="button" class="btn main" data-ch="yes">${esc(t("chYes"))}</button><button type="button" class="btn quiet" data-ch="close">${esc(t("chNotNow"))}</button></div>`;
		else if (view.startsWith("rest"))
			el.innerHTML =
				head +
				`<p class="calmline">${esc(t("chRest", {h: FR.hour(new Date(this.rest()))}))}</p><p class="note">${esc(t("chRestN"))}</p>`;
		else if (view === "under") el.innerHTML = head + `<p class="note">${esc(t("chUnder13"))}</p>`;
		else {
			el.innerHTML =
				head +
				`<div class="ch-b"><p class="ch-safe" id="chRule"></p><ul class="ch-list" aria-live="polite"></ul><p class="ch-safe" id="chRep"></p></div>
			<div class="ch-a"><div class="ch-g" role="group" aria-label="${esc(t("chKinds"))}">${STAMP_GROUPS.map(([k, n]) => `<button type="button" class="u-chip" data-sg="${k}">${esc(n)}</button>`).join("")}</div><div class="ch-stamps" role="group" aria-label="${esc(t("chStamps"))}"></div>
			<div class="ch-foot"><div class="ch-who"><p class="ch-to" id="chTo" role="status"></p><button type="button" class="ch-inv btn" data-ch="invite">${esc(t("chInvite"))}</button></div>
			<form class="ch-in" data-ch="form"><input id="chText" maxlength="60" autocomplete="off"><button type="submit" class="btn">${esc(t("chSend"))}</button></form><p class="ch-safe" id="chSafe"></p>
			<p class="fm" id="chMsg" role="status"></p></div></div>`;
			/* whoever reads the newest line keeps it in sight when the field, a hint or the keyboard makes the list shorter */
			const L = el.querySelector(".ch-list");
			let end = true;
			L.onscroll = () => (end = L.scrollHeight - L.scrollTop - L.clientHeight < 40);
			new ResizeObserver(() => {
				if (end) L.scrollTop = L.scrollHeight;
			}).observe(L);
			this.paint();
		}
	},
	paint() {
		const el = $("chatP"),
			put = (e, x) => {
				if (e.textContent !== x) e.textContent = x;
				e.hidden = !x;
			},
			sat = P.seat >= 0,
			sc = sat && this.place() ? this.scope : null,
			old = this.srv === "old",
			/* the word filter and the people who read reports know Japanese: elsewhere stamps only */
			can = !old && JA && !!sc?.text;
		put($("chRule"), t(old ? "chRuleStamp" : !JA ? "chRuleJa" : sc?.all ? "chRuleAll" : "chRule"));
		const st = el.querySelector(".ch-stamps");
		let at = 0;
		/* a stamp that stands there stays the same button: a tap is never lost while the panel is painted */
		for (const [g, , ks] of STAMP_GROUPS)
			for (const k of ks) {
				if (this.srv !== "new" && +k.slice(1) > 8) {
					st.querySelector(`[data-stamp=${k}]`)?.remove();
					continue;
				}
				if (st.children[at]?.dataset.stamp !== k) {
					const b = document.createElement("button");
					b.type = "button";
					b.dataset.stamp = k;
					b.dataset.g = g;
					b.innerHTML = `${stampPic(k)}<span>${stampHtml(k)}</span>`;
					st.insertBefore(b, st.children[at] || null);
				}
				/* a class, not hidden: small phones show the stamps of all groups in one row */
				st.children[at++].classList.toggle("off", g !== this.group);
			}
		for (const b of el.querySelectorAll("[data-sg]"))
			b.setAttribute("aria-pressed", b.dataset.sg === this.group);
		const L = el.querySelector(".ch-list"),
			rows = this.shown(),
			sig = rows.map(r => r.id + this.who(r)).join() || "-";
		/* on short phones the rule steps back once it is known */
		el.classList.toggle("knows", !!P.chatKnown);
		if (L.dataset.sig !== sig) {
			const end = L.scrollHeight - L.scrollTop - L.clientHeight < 40;
			L.dataset.sig = sig;
			L.innerHTML = rows.length
				? rows.map(r => this.line(r)).join("")
				: `<li class="ch-empty">${esc(t("chEmpty"))}</li>`;
			if (end) this.newest();
		}
		const ns = (sc?.names || []).map(n => t("chSan", {n})).join("、"),
			more = (sc?.n || 0) - (sc?.names || []).length;
		put(
			$("chTo"),
			!sat
				? t("chSitFirst")
				: old || !JA
					? ""
					: !sc
						? t("chScopeWait")
						: !can
							? t(sc.wait ? "chWait" : "chNoFriend")
							: sc.all
								? t("chToAll")
								: more > 0
									? t("chToMore", {n: ns, m: more})
									: t("chTo", {n: ns})
		);
		put($("chSafe"), can ? t("chSafe") : "");
		put($("chRep"), rows.some(r => !r.mine) ? t("chRepHint") : "");
		el.querySelector(".ch-inv").hidden = !sc || can || old || !JA || !!sc.wait;
		el.querySelector(".ch-in").hidden = !can;
		if (can) {
			const i = $("chText"),
				ph = t(sc.all ? "chPhAll" : "chPh");
			if (i.placeholder !== ph) {
				i.placeholder = ph;
				i.setAttribute("aria-label", ph);
				i.setAttribute("aria-describedby", "chTo chSafe");
			}
		}
	},
	async send(kind, body) {
		if (Lock.on) {
			this.render();
			return false;
		}
		/* the people the panel names, and the room, at the moment of the tap: whatever is read while this waits adds nobody. When none of them is left the
		   server says so and the words stay in the field */
		const to = [...(this.scope?.to || [])],
			room = Presence.room,
			go = async () =>
				(
					await (kind === "text"
						? Presence.sb.rpc("send_room_text", {
								p_room: room,
								p_body: body,
								p_to: to
							})
						: Presence.sb.rpc("send_room_message", {p_room: Presence.room, p_kind: kind, p_body: body}))
				).data;
		/* the server takes messages only from somebody it has just heard from */
		if (!Presence.fresh() || Date.now() - Presence.okAt > 80e3) await Presence.step();
		this.say("");
		let r = await go();
		/* one round finds out that the seat is gone, the next one takes it again */
		for (let i = 0; i < 2 && r === "not_seated"; i++) {
			await Presence.step();
			r = await go();
		}
		if (r === "age") {
			await this.sendAge(true);
			r = await go();
		}
		if (r === "care") {
			openCare();
			return true;
		}
		if (r === "banned") await Safe.read().catch(() => {});
		if (r === "ok") {
			this.say("");
			if (!P.chatKnown) {
				P.chatKnown = true;
				saveP();
				this.render();
			}
			this.poll().then(() => this.newest());
			return true;
		}
		this.say(t("ch_" + (r || "error")));
		if (r === "no_friend") this.recheck();
		return false;
	},
	/* a line that was reported is not shown here any more */
	hide(id) {
		P.chatHide = [...(P.chatHide || []), id].slice(-200);
		saveP();
		this.list = this.list.filter(x => x.id !== id);
		this.dot();
		this.render();
	}
};
addEventListener("keydown", e => {
	if (
		e.key !== "Escape" ||
		e.isComposing ||
		e.defaultPrevented ||
		!Chat.open ||
		document.querySelector("dialog[open]")
	)
		return;
	e.preventDefault();
	Chat.close();
});
$("b-chat").onclick = () => {
	Speaker.close();
	Chat.toggle();
};
