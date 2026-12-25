/* Cheers, promises for two, invitations that count, the board of the week, the week of a group as a picture. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./groups.js";
import {I18N} from "./words.js";
import {$, Float, dayKey, esc} from "./base.js";
import {store} from "./store.js";
import {P, now, setP, t} from "./prefs.js";
import {MAPS} from "./seats.js";
import {Day, days, track} from "./records.js";
import {S, Tabs} from "./clock.js";
import {Toast, msg} from "./toast.js";
import {Ntf} from "./timer.js";
import {lastRoom} from "./timerview.js";
import {Presence} from "./presence.js";
import {closeCard} from "./room.js";
import {INVITE_OPEN, UNLOCK, hmFmt, invitedN, isOpen, nextUnlock} from "./places.js";
import {MC, renderAkari, saveMC} from "./shop.js";
import {Chat} from "./chat.js";
import {Friends, Invite, faceOf, myFace} from "./friends.js";
import {Safe} from "./safe.js";
import {Lock} from "./lock.js";
import {changed} from "./profile.js";
import {ntfSet} from "./pictures.js";
import {giveFile} from "./backup.js";
import {Hello} from "./hello.js";
import * as DAY from "../day.js";
import * as FR from "../friends.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
export {Circle, GroupWeek};
/* ---- end of links ---- */
/* ---------- the circle of friends (schema14.sql, schema15.sql): cheers, invitations that count, promises for two, the board of the week ----------
   The rules without a screen stand in js/friends.js. A database without schema14.sql keeps the page as it was: gifts of light and the list of the month. */
Object.assign(I18N.ja, {
	crCheer: "応援する",
	crCheerS: "応援",
	crCheerOn: "応援ずみ",
	crCheerAria: "{n}を応援する",
	cr_ok: "応援を送りました。次の「おつかれさま」のカードに出ます",
	cr_limit: "この人には、今日もう送りました",
	cr_full: "応援を送れるのは、1日30人までです",
	cr_age: "13歳になるまでは、友だちだけを応援できます",
	cr_no: "いまは送れません",
	cr_error: "送れませんでした。もう一度どうぞ",
	crInv: "{n}が、はじめての25分を終えました",
	crInvN: "{n}さんたち{m}人が、はじめての25分を終えました",
	crInvAny: "{x}",
	crInvWho: "招待した人",
	crInvPlace: "。お礼に「{x}」が開きました",
	crInvLook: "。お礼に、おそろいの服が届きました",
	crInvAll: "。町の場所が、全部開きました",
	crPairGot: "招待してくれた友だちと、おそろいの服が届きました",
	clNeedInv: "友だちを{n}人招待するともらえます（いま{h}人）",
	unitP: "人",
	ivH: "友だちをもっと招待する",
	ivP: "リンクから来た友だちがはじめての25分を終えると、町からお礼が届きます。",
	ivN: "いま{n}人が25分を終えました",
	iv1: "次の場所が開く",
	iv3: "おそろいの服",
	iv5: "全部の場所が開く",
	ivDone: "届きました",
	ivWait: "リンクから来て、まだ25分に届いていない人：{n}人",
	pmH: "今日の約束",
	pmWhy: "友だちと同じ時間に座ると、はじめやすくなります。",
	pmFrom: "{n}さんから",
	pmWith: "{n}さんと",
	pmYes: "やる",
	pmNo: "こんどにする",
	pmMake: "ほかの約束も作る",
	pmWait: "返事を待っています",
	pmBusy: "この時間は、難しいようです",
	pmBack: "取り消す",
	pmQuit: "やめる",
	pmOk: "わかりました",
	pmGo: "席へ行く",
	pmLine: "{w}に{m}分・{p}",
	pmLineNow: "いま、約束の時間です（{m}分・{p}）",
	pmWhen: "いつ？",
	pmLen: "長さ",
	pmMin: "{n}分",
	pmWho: "だれをさそう？（押すと、すぐ届きます）",
	pmAsk: "{n}さん",
	pmAskAria: "{n}さんを、{w}の{m}分にさそう",
	pmMore: "ほかの友だち",
	pmNote: "5分前に、アプリの中で知らせます。2人とも10分以上勉強できたら、2人にあかりが10届きます。",
	pmNtf: "通知でも受け取る",
	pm_ok: "さそいました。{w}に{m}分です",
	pm_no: "いまは、この人をさそえません",
	pm_already: "その時間には、もう約束があります",
	pm_limit: "さそえるのは、1日10回、これからの約束は5つまでです",
	pm_invalid: "その時間は、もう選べません",
	pm_error: "送れませんでした。もう一度どうぞ",
	pmYesOk: "約束しました。{w}に、いっしょにやりましょう",
	pmNear: "もうすぐ約束の時間です",
	pmSoonP: "{n}さんと、{w}から{m}分",
	pmSoonMsg: "あと{k}分で、{n}さんとの約束の時間です",
	pmBoth: "{n}さんとの約束を達成",
	pmBothMsg: "{n}さんとの約束を守れました。あかり+10",
	heProm: "{w}、{n}さんと{m}分の約束があります",
	heAsk: "{n}さんから：{w}に{m}分、いっしょにやりませんか？",
	heCall: "{n}さんを、{w}の{m}分にさそう",
	bdH: "今週のボード",
	bdP: "1日の目標に届いた日の数です。月曜の朝4時に、みんな0日からはじまります。",
	bdDays: "{n}日",
	bdBar: "目標に届いた日は7日のうち{n}日",
	bdMe: "あなた",
	bdOff: "ボードに出ない",
	bdOffN: "いまは、ボードに名前が出ていません。",
	bdNone: "だれかが勉強すると、ここにボードができます。",
	bdMine: "今週のあなた",
	bdAlone: "先週の自分とくらべています。友だちがふえると、ここが今週のボードになります。",
	bdNow: "今週",
	bdWas: "先週",
	bdMore: "先週より{n}日多く、目標に届いています",
	bdRow: "{d}日・{m}",
	plAll: "みんなへの約束",
	plAllNew: "友だちみんなに約束を出す"
});
const Circle = {
	/* the newest file of supabase/ that this server has; remembered, so that the first screen is right */
	lv: store.get("srv", 0),
	get on() {
		return this.lv >= 14;
	},
	uid: "",
	lvAt: -1e9,
	meAt: -1e9,
	at: -1e9,
	plansAt: -1e9,
	/* {u, plans: my_plans, me: my_social, pals: [[@ID, name]]}: kept for the first screen of the next visit, never in a backup */
	mem: store.get("circle", {}),
	cheers: [],
	fresh: [],
	inv: null,
	asks: null,
	/* until when the chat rests, because a promise of a group with 「予定のあいだはチャットを閉じる」 is running */
	quiet: 0,
	board: null,
	get plans() {
		return this.mem.plans || [];
	},
	get me() {
		return this.mem.me || null;
	},
	keep(x) {
		this.mem = {...this.mem, ...x, u: Presence.uid};
		store.set("circle", this.mem);
	},
	/* another account on this device, or none */
	forget() {
		this.mem = {};
		store.set("circle", {});
		store.set("cheerSeen", 0);
		store.set("invSeen", 0);
		Object.assign(this, {
			uid: "",
			at: -1e9,
			plansAt: -1e9,
			cheers: [],
			fresh: [],
			inv: null,
			got: "",
			asks: null,
			quiet: 0,
			board: null
		});
	},
	/* the parents' lock: no name of a friend stays here. After it everything is asked again */
	shut() {
		this.keep({plans: [], pals: []});
		Object.assign(this, {at: -1e9, boardAt: -1e9, cheers: [], fresh: [], asks: null, quiet: 0, board: null});
	},
	/* who is no friend any more is gone from the promises (so no reminder names them), the cheers, the board and the welcome card. A block counts without an answer of the server, too */
	drop(ok) {
		const l = this.plans.filter(p => !p.ask || ok(p.handle));
		if (l.length < this.plans.length) this.keep({plans: l});
		this.cheers = this.cheers.filter(c => !c.handle || ok(c.handle));
		this.fresh = this.fresh.filter(f => !f.handle || ok(f.handle));
		if (this.board) this.board = {...this.board, rows: this.board.rows.filter(r => r.me || ok(r.handle))};
		if (this.mem.pals?.some(p => !ok(p[0]))) this.keep({pals: this.mem.pals.filter(p => ok(p[0]))});
		this.asks = Math.min(this.asks || 0, FR.promises(this.plans, now()).asked.length);
	},
	/* no answer changes nothing: what is known stays */
	async rpc(n, a) {
		if (!Presence.online || Lock.on) return null;
		const {data, error} = await Presence.sb.rpc(n, a || {}).then(
			r => r,
			error => ({error})
		);
		if (data === "moved") Presence.moveOn();
		return error ? null : data;
	},
	/* once per account and page: what this server can do. An older one is asked again after half an hour */
	async hello() {
		const p = performance.now();
		if (this.uid === Presence.uid && (this.lv >= 15 || p - this.lvAt < 1800e3)) {
			/* the first round after a lost connection comes before the line stands again: the settings follow in the next one */
			if (this.on && !this.me && p - this.meAt > 20e3) {
				this.meAt = p;
				if (await this.social()) this.goal();
			}
			return;
		}
		this.lvAt = p;
		const {data, error} = await Presence.sb.rpc("app_meta");
		if (error && !["PGRST202", "42501"].includes(error.code)) return;
		const was = this.on;
		this.lv = data?.schema || 0;
		store.set("srv", this.lv);
		if (this.mem.u && this.mem.u !== Presence.uid) this.forget();
		this.uid = Presence.uid;
		if (this.on && !this.me) await this.social();
		if (this.on !== was) Friends.soft();
		this.goal();
	},
	/* ---- my own settings on the server: the board, the totals, the goal of a day ---- */
	async social(x) {
		const d = await this.rpc(x ? "set_social" : "my_social", x);
		if (d) this.keep({me: d});
		if (x && !d && !("p_goal" in x)) msg("pvOff");
		Safe.card();
		return !!d;
	},
	/* the board counts the days on which the goal was reached, so the server needs the goal. Changed without a line or behind the lock: it follows with the next news (read) */
	goal() {
		const g = Math.max(15, Math.min(480, DAY.goalOf(P)));
		if (this.on && this.me && this.me.goal !== g && Presence.online && !Lock.on) this.social({p_goal: g});
	},
	/* ---- news: cheers, invited friends, promises that wait, the resting chat. One call at opening, after a session, and every 10 minutes while somebody looks ---- */
	due() {
		if (!this.on || !Presence.online || Lock.on || document.hidden) return;
		const p = performance.now();
		if (this.quiet && now() > this.quiet) {
			this.quiet = 0;
			Chat.render();
		}
		this.tell();
		/* a promise may begin while the chat is open: then it has to close soon */
		const chat = Chat.open && Chat.usable();
		if (p - this.at > (chat ? 60e3 : 600e3)) this.read(chat && this.asks != null);
	},
	/* few: only the news, not the list of promises, unless one more waits for an answer */
	async read(few) {
		if (!this.on || !Presence.online || Lock.on) return;
		this.at = performance.now();
		const d = await this.rpc("my_inbox", {
			p_cheer: store.get("cheerSeen", 0) || null,
			p_invite: store.get("invSeen", 0) || null
		});
		if (!d) return;
		this.cheers = (d.cheers || []).filter(c => c.id > store.get("cheerSeen", 0));
		this.count(d.invite);
		const q = d.quiet || 0;
		if (q !== this.quiet) {
			this.quiet = q;
			Chat.render();
		}
		const asks = this.asks;
		this.asks = d.asks || 0;
		if (few === true ? this.asks !== asks : this.asks || this.plans.length || Friends.ids.size)
			await this.readPlans();
		$("frDot").hidden = !(Friends.req || this.asks);
		/* somebody asks since the last visit: the welcome card that stands there says so, too */
		if (this.asks && $("hePm") && !$("bcard").hidden && !$("hePm").querySelector(".hepm"))
			$("hePm").innerHTML = this.welcome();
		this.card();
		this.goal();
	},
	async readPlans() {
		this.plansAt = performance.now();
		const l = await this.rpc("my_plans");
		if (!Array.isArray(l)) return;
		const same = JSON.stringify(l) === JSON.stringify(this.plans);
		this.keep({plans: l});
		if (!same && !$("friends").hidden) Friends.soft();
		this.reward();
	},
	/* everything that changed a promise */
	async planned() {
		await this.readPlans();
		this.asks = FR.promises(this.plans).asked.length;
		$("frDot").hidden = !(Friends.req || this.asks);
		Friends.soft();
	},
	/* a session is over: it is sent first, because the server counts by it */
	async after() {
		if (!this.on) return;
		await Presence.flush().catch(() => {});
		for (let i = 0; i < 40 && Presence.flushing; i++) await new Promise(r => setTimeout(r, 250));
		await this.read();
	},
	/* ---- cheers: free, once per person and day, no words. They wait for the next reward card ---- */
	cheered(h) {
		const c = store.get("cheered", {});
		return c.d === dayKey(now()) && c.l.includes(h);
	},
	async cheer(who, ...also) {
		const r = await this.rpc("cheer", {p_who: who});
		if (r === "ok" || r === "limit") {
			const c = store.get("cheered", {}),
				d = dayKey(now());
			store.set("cheered", {d, l: [...(c.d === d ? c.l : []), who, ...also.filter(Boolean)]});
		}
		if (r === "ok") track("cheer");
		msg("cr_" + (r || "error"));
		return r;
	},
	/* somebody who is no friend can be cheered from 13 on, like the stamps of the chat. The month of birth is asked when it is not known; true when the way is free */
	async may() {
		if (Chat.grown() == null && !(await Safe.askAge())) return false;
		await Chat.sendAge();
		if (Chat.grown()) return true;
		msg("cr_age");
		return false;
	},
	/* the place on the reward card for what came from friends: filled now, or when the answer arrives while the card is open */
	slot: () => `<div class="rcirc" id="rwCirc" role="status" hidden></div>`,
	lines: [],
	card() {
		const el = $("rwCirc");
		if (!el || $("reward").hidden || Lock.on) return;
		/* another tab may have told it already */
		this.cheers = this.cheers.filter(c => c.id > store.get("cheerSeen", 0));
		this.fresh = this.fresh.filter(f => f.id > store.get("invSeen", 0));
		if (this.cheers.length) {
			this.lines.push([FR.cheerText(this.cheers), 0, "heart", "rose"]);
			store.set("cheerSeen", Math.max(...this.cheers.map(c => c.id)));
			this.cheers = [];
		}
		if (this.fresh.length || this.got) this.lines.push([this.news(), 0, "gift", "sun"]);
		if (!this.lines.length) return;
		el.hidden = false;
		el.innerHTML = this.lines
			.map(
				([x, a, i = "friends", tone = "mint"]) =>
					`<p class="ru rfr">${UI.tile(i, tone)}<b>${esc(x)}</b>${a ? `<em>${ic("spark")}+${a}</em>` : ""}</p>`
			)
			.join("");
		Float.later();
	},
	/* ---- invitations: a friend counts with the first 25 minutes. 1: the next place, 3: the pair outfit, 5: every place (INVITE_OPEN) ---- */
	count(x) {
		if (!x) return;
		const before = this.inv ? this.inv.came + "/" + this.inv.done : "";
		this.inv = {came: x.came || 0, done: x.done || 0};
		Friends.invited = this.inv.done;
		const more = this.inv.done > (P.invitedSeen || 0);
		if (more) setP({invitedSeen: this.inv.done});
		const got = this.gifts();
		if (got || more) changed();
		const ids = new Set(this.fresh.map(f => f.id));
		this.fresh.push(...(x.fresh || []).filter(f => f.id > store.get("invSeen", 0) && !ids.has(f.id)));
		if (got) this.got = got;
		if (this.inv.came + "/" + this.inv.done !== before && !$("friends").hidden) Friends.soft();
		this.tell();
		if (this.inv.done < 3 && !P.pair && this.lv >= 15) this.pair();
	},
	/* what the number has opened. It is written down and never closes again */
	gifts() {
		const n = invitedN();
		let got = "";
		if (n >= 1 && !P.invPlace) {
			const u = nextUnlock();
			if (u) {
				setP({invPlace: u.id, placeOn: [...(P.placeOn || []), u.id]});
				got = "place";
			}
		}
		if (n >= 3 && !P.pair) {
			this.wear();
			got = "look";
		}
		if (n >= INVITE_OPEN && !P.invAll) {
			setP({invAll: 1});
			got = "all";
		}
		return got;
	},
	/* said here, so the next reward card does not say it again */
	wear() {
		setP({pair: 1, lookOn: [...new Set([...(P.lookOn || []), "pairdusk", "pairnight"])]});
	},
	/* the other half of the pair: whoever came through an invitation gets the outfit with the friend */
	async pair() {
		if (performance.now() - (this.pairAt ?? -1e9) < 3600e3) return;
		this.pairAt = performance.now();
		if ((await this.rpc("my_pair")) !== true || P.pair) return;
		this.wear();
		msg("crPairGot");
	},
	/* who finished the first 25 minutes, and what came for it; said once. The numbers follow the order in which they finished (schema15.sql). Nobody in the list: another device has told the names, this one the present */
	news() {
		const l = this.fresh,
			n = l.length,
			name = l.find(f => f.name)?.name,
			by = name ? t("chSan", {n: name}) : t("crInvWho"),
			got = this.got;
		if (n) store.set("invSeen", Math.max(...l.map(f => f.id)));
		this.fresh = [];
		this.got = "";
		return (
			(n > 1 && name ? t("crInvN", {n: name, m: n}) : t("crInv", {n: by})) +
			(got === "place"
				? t("crInvPlace", {x: t(MAPS[P.invPlace].name)})
				: got === "look"
					? t("crInvLook")
					: got === "all"
						? t("crInvAll")
						: "")
		);
	},
	/* never into a running session; while the reward card is open it stands there (card) */
	tell() {
		this.fresh = this.fresh.filter(f => f.id > store.get("invSeen", 0));
		if (
			!(this.fresh.length || this.got) ||
			Lock.on ||
			S.phase !== "idle" ||
			document.hidden ||
			!$("reward").hidden
		)
			return;
		msg("crInvAny", {x: this.news()});
	},
	/* the invitation with its three steps. few: friends are here already, so it is a smaller card */
	invHtml(few) {
		const n = invitedN(),
			step = (at, i) =>
				`<li class="${n >= at ? "ok" : ""}"><span class="iv-ic">${ic(i)}${n >= at ? `<i>${ic("check")}</i>` : ""}</span><b>${at}人</b><span>${esc(t("iv" + at))}</span>${n >= at ? `<small>${esc(t("ivDone"))}</small>` : ""}</li>`,
			wait = this.inv ? this.inv.came - this.inv.done : 0;
		return `<section class="fr-inv iv">${few ? `<h3>${esc(t("ivH"))}</h3>` : `<div class="fr-two" aria-hidden="true"><span class="u-face">${myFace()}</span><span class="fr-x2">${ic("spark")}×2</span><span class="u-face fr-new">？</span></div><p>${esc(t("frInvT"))}</p>`}<button type="button" class="btn main" data-a="copy">${ic("share")}${esc(t("frCopy"))}</button><p class="note">${esc(t("ivP"))}</p><ol class="ivs">${step(1, "places")}${step(3, "shirt")}${step(5, "home")}</ol>${n ? `<small>${esc(t("ivN", {n}))}</small>` : ""}${wait > 0 ? `<small>${esc(t("ivWait", {n: wait}))}</small>` : ""}${Invite.box(Friends.link())}</section>`;
	},
	/* ---- promises: two people, one time. The words are fixed, nothing can be written ---- */
	at0: 0,
	len: 25,
	/* the form for one more promise is open */
	open: false,
	/* a place that is open for everybody */
	place: () => (UNLOCK[lastRoom()] === 0 ? lastRoom() : "grand"),
	name: p => p.name || "@" + p.handle,
	line: p =>
		t(p.ask === "yes" && p.at <= now() ? "pmLineNow" : "pmLine", {
			w: FR.when(p.at, now()),
			m: p.min,
			p: t(MAPS[p.map]?.name || "mapCity")
		}),
	slots() {
		const s = FR.slots(now());
		if (!s.list.includes(this.at0)) this.at0 = s.pick;
		return s.list;
	},
	promised: () => Object.values(FR.promises(Circle.plans, now())).some(l => l.length),
	pmHtml(friends, stop) {
		const L = FR.promises(this.plans, now()),
			face = h => faceOf(h, Friends.list.find(f => f.handle === h)?.color),
			row = (p, head, sub, acts, below) =>
				`<div class="f pm${below ? " ask" : ""}">${UI.person({name: t(head, {n: this.name(p)}), state: "none", say: this.line(p) + (sub ? "\n" + t(sub) : ""), pic: face(p.handle), right: below ? "" : `<span class="acts2">${acts}</span>`})}${below ? `<div class="acts2">${acts}</div>` : ""}</div>`,
			b = (a, k, p, cls = "btn") =>
				`<button type="button" class="${cls}" data-a="${a}" data-p="${esc(p.id)}">${esc(t(k))}</button>`,
			rows = [
				...L.asked.map(p =>
					row(p, "pmFrom", "", b("cyes", "pmYes", p, "btn main") + b("cno", "pmNo", p), true)
				),
				...L.next.map(p => {
					const go = FR.live(p, now()) && MAPS[p.map] && isOpen(p.map);
					return row(
						p,
						"pmWith",
						"",
						(go
							? `<button type="button" class="btn main" data-a="go" data-m="${esc(p.map)}">${esc(t("pmGo"))}</button>`
							: "") + b("cquit", "pmQuit", p, "btn quiet"),
						go
					);
				}),
				...L.mine.map(p => row(p, "pmWith", "pmWait", b("cquit", "pmBack", p, "btn quiet"))),
				...L.no.map(p => row(p, "pmWith", "pmBusy", b("cquit", "pmOk", p, "btn quiet")))
			];
		if (!friends.length && !rows.length) return "";
		const form = stop || !friends.length ? "" : this.pmForm(friends);
		return (
			UI.group(t("pmH"), rows.length ? rows : [`<p class="note">${esc(t("pmWhy"))}</p>`, form], "calendar") +
			(rows.length && form
				? `<details class="pl-new" data-pmf${this.open ? " open" : ""}><summary class="btn">${ic("calendar")}${esc(t("pmMake"))}</summary><div class="u-rows">${form}</div></details>`
				: "") +
			`<p class="note">${esc(t("pmNote"))}</p>${P.plNtf && Ntf.ok() ? "" : `<button type="button" class="btn quiet pmntf" data-a="cntf">${ic("bell")}${esc(t("pmNtf"))}</button>`}`
		);
	},
	/* time and length are chosen already: one tap on a friend is the whole proposal */
	pmForm(friends) {
		const chip = (k, v, on, x) =>
				`<button type="button" class="u-chip" data-a="cset" data-k="${k}" data-v="${v}" aria-pressed="${on}">${esc(x)}</button>`,
			who = f =>
				`<button type="button" class="btn pm-b" data-a="cask" data-h="${esc(f.handle)}" aria-label="${esc(t("pmAskAria", {n: this.name(f), w: FR.when(this.at0, now()), m: this.len}))}"><span class="u-face">${faceOf(f.handle, f.color)}</span><span>${esc(t("pmAsk", {n: this.name(f)}))}</span></button>`,
			times = this.slots(),
			l = [...friends].sort((a, b) => !!b.map_id - !!a.map_id);
		return `<div class="pmf"><p id="pmL1">${esc(t("pmWhen"))}</p><div class="u-chips" role="group" aria-labelledby="pmL1">${times.map(x => chip("at0", x, x === this.at0, FR.when(x, now()))).join("")}</div><p id="pmL2">${esc(t("pmLen"))}</p><div class="u-chips" role="group" aria-labelledby="pmL2">${[25, 50].map(m => chip("len", m, m === this.len, t("pmMin", {n: m}))).join("")}</div><p id="pmL3">${esc(t("pmWho"))}</p><div class="pmw" role="group" aria-labelledby="pmL3">${l.slice(0, 6).map(who).join("")}</div>${l.length > 6 ? `<details class="pl-new"><summary class="btn">${esc(t("pmMore"))}</summary><div class="pmw">${l.slice(6).map(who).join("")}</div></details>` : ""}</div>`;
	},
	async ask(h, at, len = this.len) {
		const r = await this.rpc("propose_plan", {
			p_handle: h,
			p_starts: new Date(at).toISOString(),
			p_minutes: len,
			p_map: this.place()
		});
		if (r === "ok") track("promise", {of: "ask"});
		msg("pm_" + (r || "error"), {w: FR.when(at, now()), m: len});
		await this.planned();
		return r;
	},
	async answer(id, yes) {
		const p = this.plans.find(x => x.id === id),
			r = await this.rpc("answer_plan", {p_id: id, p_yes: yes});
		if (!r) msg("pm_error");
		else if (yes && r === "ok") {
			track("promise", {of: "yes"});
			if (p) msg("pmYesOk", {w: FR.when(p.at, now())});
		} else if (yes) msg("pm_no");
		await this.planned();
		return r;
	},
	/* taken back, or not possible any more */
	async quit(id) {
		if (!(await this.rpc("join_plan", {p_id: id, p_join: false}))) msg("pm_error");
		await this.planned();
	},
	/* what the reminder reads: agreed promises of the next hours, without asking the server again */
	soon() {
		if (Lock.on) return [];
		return FR.promises(this.plans, now()).next.map(p => ({
			at: p.at,
			map: p.map,
			min: p.min,
			name: this.name(p)
		}));
	},
	/* five minutes before: a card with the way there when the student is free, otherwise one line */
	call(p, rest) {
		if (!Hello.free() || !MAPS[p.map] || !isOpen(p.map))
			return msg("pmSoonMsg", {k: Math.ceil(rest / 60e3), n: p.name});
		const c = $("bcard");
		c.className = "bcard mid";
		c.dataset.k = "";
		c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><h3 id="bcT">${esc(t("pmNear"))}</h3><p>${esc(t("pmSoonP", {n: p.name, w: FR.when(p.at, now()), m: p.min}))}</p><button type="button" class="btn main go pmgo">${esc(t("pmGo"))}</button>`;
		c.hidden = false;
		Toast.say(t("pmNear") + "。" + c.querySelector("p").textContent, document.body);
		c.querySelector(".x").onclick = closeCard;
		c.querySelector(".go").onclick = () => {
			c.hidden = true;
			Friends.goTo(p.map, "");
		};
	},
	/* both sat down: 10 あかり, once for each promise */
	reward() {
		const paid = P.promPaid || [],
			l = FR.kept(this.plans, paid);
		if (!l.length || !Tabs.mine()) return;
		setP({promPaid: [...paid, ...l.map(p => p.id)].slice(-60)});
		MC.akari += 10 * l.length;
		saveMC();
		renderAkari();
		track("promise", {of: "both"});
		if (!$("reward").hidden && $("rwCirc"))
			this.lines.push(...l.map(p => [t("pmBoth", {n: this.name(p)}), 10]));
		else for (const p of l) msg("pmBothMsg", {n: this.name(p)});
	},
	/* ---- the welcome card: what is agreed, what waits for an answer, or one tap to ask a friend ---- */
	welcome() {
		if (!this.on || Lock.on || Safe.ban()) return "";
		const L = FR.promises(this.plans, now()),
			day = p => new Date(p.at).toDateString() === new Date(now()).toDateString(),
			nx = L.next.find(day),
			as = L.asked[0],
			v = p => ({n: this.name(p), w: FR.when(p.at, now()), m: p.min});
		if (nx) return `<div class="hepm"><p>${ic("calendar")}<span>${esc(t("heProm", v(nx)))}</span></p></div>`;
		if (as && !Presence.lost)
			return `<div class="hepm"><p>${ic("calendar")}<span>${esc(t("heAsk", v(as)))}</span></p><div class="hepa"><button type="button" class="btn" data-c="yes" data-p="${esc(as.id)}">${esc(t("pmYes"))}</button><button type="button" class="btn quiet" data-c="no" data-p="${esc(as.id)}">${esc(t("pmNo"))}</button></div></div>`;
		const f = this.mem.pals?.[0];
		if (!f || Presence.lost || L.mine.length) return "";
		this.slots();
		return `<button type="button" class="btn helink" data-c="ask" data-h="${esc(f[0])}">${ic("friends")}<span>${esc(t("heCall", {n: f[1], w: FR.when(this.at0, now()), m: this.len}))}</span></button>`;
	},
	helloTap(c) {
		c.onclick = async e => {
			const b = e.target.closest("[data-c]");
			if (!b) return;
			const box = b.closest(".hepm") || b;
			for (const x of [b, ...box.querySelectorAll("button")]) x.disabled = true;
			const r =
				b.dataset.c === "ask"
					? await this.ask(b.dataset.h, this.at0)
					: await this.answer(+b.dataset.p, b.dataset.c === "yes");
			if (r == null) for (const x of [b, ...box.querySelectorAll("button")]) x.disabled = false;
			else box.remove();
		};
	},
	/* the friends for that card: whom the last promise was with, then the others */
	pals() {
		const last = this.plans.filter(p => p.ask && p.handle).at(-1)?.handle,
			l = Friends.list
				.filter(f => f.state === "friend")
				.sort((a, b) => (b.handle === last) - (a.handle === last));
		const v = l.slice(0, 3).map(f => [f.handle, this.name(f)]);
		if (JSON.stringify(v) !== JSON.stringify(this.mem.pals || [])) this.keep({pals: v});
	},
	/* ---- the board: days with the goal first, five people and the own place ---- */
	/* days first, then the time; before the first day only the time stands there, never a nought */
	score: (d, m) => (d ? `${esc(t("bdDays", {n: d}))}<small>${esc(hmFmt(m))}</small>` : esc(hmFmt(m))),
	/* the bar is the seven days of the week, not a race against the first */
	rowHtml: r =>
		`<li class="${r.me ? "me" : ""}"><span class="fr-no">${esc(r.place ?? "")}</span><span class="u-face">${r.me ? myFace() : faceOf(r.handle, r.color || Friends.list.find(f => f.handle === r.handle)?.color)}</span><span class="u-txt"><b>${esc(r.me ? t("bdMe") : r.name || "@" + r.handle)}</b>${UI.bar(r.days / 7, t("bdBar", {n: r.days}), {tone: r.me ? "" : "sun"})}</span><em>${Circle.score(r.days, r.minutes)}</em></li>`,
	/* d: the answer of week_board, null while it is on its way */
	rows(d) {
		const me = d.me && !d.rows.some(r => r.me) ? {...d.me, me: true} : null;
		return d.rows.length || me?.minutes
			? `<ol class="fr-rank bd">${d.rows.map(this.rowHtml).join("")}${me?.place ? this.rowHtml(me) : ""}</ol>${me && !me.place && me.minutes ? `<p class="note">${esc(t("bdMine"))}：${esc(me.days ? t("bdRow", {d: me.days, m: hmFmt(me.minutes)}) : hmFmt(me.minutes))}</p>` : ""}`
			: `<p class="note">${esc(t("bdNone"))}</p>`;
	},
	bdHtml() {
		const d = this.board,
			off = !!this.me && !this.me.board;
		return (
			UI.group(
				t("bdH"),
				[
					`<div id="bdBox">${d ? this.rows(d) : `<p class="note">${esc(t("frLoading"))}</p>`}</div>`,
					UI.row({title: t("bdOff"), sub: off ? t("bdOffN") : "", sw: off, at: 'id="bdOff" data-a="cboard"'})
				],
				"medal"
			) + `<p class="note">${esc(t("bdP"))}</p>`
		);
	},
	/* nobody to compare with: this week and the last one, from the records on this device */
	alone() {
		const k = dayKey(now()),
			mon = DAY.monday(k),
			seven = m => [...Array(7)].map((_, i) => DAY.shift(m, i)),
			w = FR.twoWeeks(Day.tally(), days, DAY.goalOf(P), seven(mon), seven(DAY.shift(mon, -7))),
			row = (x, l, tone) =>
				`<li><span class="u-txt"><b>${esc(t(l))}</b>${UI.bar(x.days / 7, t("bdBar", {n: x.days}), {tone})}</span><em>${this.score(x.days, x.min)}</em></li>`;
		/* two empty weeks say nothing to somebody who is new */
		if (!w.now.min && !w.was.min) return "";
		return (
			UI.group(
				t("bdMine"),
				`<ol class="fr-rank bd two">${row(w.now, "bdNow", "")}${row(w.was, "bdWas", "sun")}</ol>`,
				"chart"
			) + `<p class="note">${w.more ? esc(t("bdMore", {n: w.more})) + "。" : ""}${esc(t("bdAlone"))}</p>`
		);
	},
	async readBoard() {
		const d = await this.rpc("week_board");
		if (!d) return;
		this.board = d;
		if ($("bdBox")) $("bdBox").innerHTML = this.rows(d);
	},
	async act(b) {
		const a = b.dataset.a,
			id = +b.dataset.p;
		if (a === "cset") {
			this[b.dataset.k] = +b.dataset.v;
			this.open = true;
			Friends.render();
			return;
		}
		if (a === "cboard") {
			await this.social({p_board: !b.checked});
			await this.readBoard();
			return Friends.render();
		}
		if (a === "cntf") {
			$("plNtf").checked = true;
			await ntfSet($("plNtf"));
			msg(P.plNtf ? "ntfOn" : "Notification" in window ? "ntfDenied" : "ntfNo");
			return Friends.render();
		}
		b.disabled = true;
		if (a === "ccheer") {
			await this.cheer(b.dataset.h);
			Friends.render();
		} else if (a === "cask") await this.ask(b.dataset.h, this.at0);
		else if (a === "cyes" || a === "cno") await this.answer(id, a === "cyes");
		else if (a === "cquit") await this.quit(id);
		b.disabled = false;
	}
};
Object.assign(I18N.ja, {
	chRest: "グループの予定の時間なので、チャットは{h}まで閉じています。",
	chRestN: "通報とブロックは、いつでも使えます。",
	gwH: "グループの今週",
	gwGoal: "目標 {n}時間",
	gwBar: "目標の{n}パーセント",
	gwAll: "みんなの勉強を合わせた時間です。",
	gwOpen: "みんなの勉強を合わせた時間です。ほかの人の分は、1時間ごとに増えます。",
	gwFew: "いまは、あなたの時間だけです。合計に入る人が6人以上になると、みんなの分も出ます。",
	gwNew: "だれかが勉強すると、ここに、みんなの時間が出ます。",
	gwDone: "今週の目標に届きました。",
	gwDays: "3人以上が勉強した日",
	gwCard: "1週間のまとめを見る",
	gwSet: "目標と決まり（リーダー）",
	gwSetL: "1週間の目標（みんなの合計）",
	gwHours: "{n}時間",
	gwNoGoal: "目標なし",
	gwSave: "この目標にする",
	gwSaved: "グループの目標を決めました",
	gwQuiet: "予定のあいだはチャットを閉じる",
	gwQuietN: "このグループの予定に参加している人だけです",
	gwQuietOn: "このグループの予定に参加しているあいだ、チャットは閉じます。",
	gwQuietYes: "予定に参加している人のチャットは、予定のあいだ閉じます",
	gwQuietNo: "予定のあいだもチャットを使えます",
	gtH: "テスト週間",
	gtNew: "テスト週間を作る（リーダー）",
	gtP: "テストの前の日まで、毎日同じ時間の予定を作ります。長くて14日分です。参加するかは、それぞれが決めます。",
	gtDay: "テストの日",
	gtTime: "はじめる時間",
	gtWill: "{a}から{b}まで、毎日{h}に{m}分（{n}日分）",
	gtWill1: "{a}{h}に{m}分（1日分）",
	gtNo: "明日から40日くらいまでの日で、まだ来ていない時間を選んでください。",
	gtMake: "この内容で作る",
	gtMade: "テスト週間の予定を{n}日分、作りました",
	gtSpan: "{a}〜{b}・毎日{h}・{m}分",
	gtOne: "{a}{h}・{m}分",
	gtJoin: "全部参加する",
	gtJoined: "テスト週間に参加しました。来られない日があっても、だいじょうぶです",
	gtLeave: "参加をやめる",
	gtEnd: "テスト週間を消す",
	gtEndQ: "テスト週間の予定を、全部消しますか？",
	gtEndN: "まだはじまっていない日の予定が、グループの全員の画面から消えます。",
	gcT: "グループの1週間",
	gcName: "グループ名を入れる",
	gcMe: "自分の名前をのせる",
	gcMeN:
		"名前がのるのは、自分でオンにした人だけです。オンにすると、グループのほかの人が送る画像にも、あなたの名前がのります。何分勉強したかは、だれの分ものりません。",
	gcPub: "公開グループのまとめには、人の名前はのりません。",
	gcSend: "画像を送る",
	gcSave: "画像を保存する",
	gcNote: "この画像は、あなたが送るまで、どこにも届きません。",
	gcMeOn: "グループの人が作るまとめに、あなたの名前がのるようになりました",
	gcMeOff: "まとめから、あなたの名前を消しました",
	gcMeNo: "13歳になっていないか、まだ答えていないので、名前はのせられません"
});
/* the week of a group as a picture to pass on (group_card in schema15.sql, js/friends.js). Without names, unless a member allows the own one; how much one person studied is never on it */
const GroupWeek = {
	g: null,
	back: 0,
	title: false,
	pic: null,
	n: 0,
	open(g) {
		this.g = g;
		this.back = 0;
		this.title = false;
		let d = $("gc");
		if (!d) {
			d = document.createElement("dialog");
			d.id = "gc";
			d.className = "sheet";
			d.setAttribute("aria-labelledby", "gcT");
			document.body.append(d);
		}
		const share = !!navigator.canShare?.({files: [new File([""], "a.png", {type: "image/png"})]}),
			sw = (at, k) => UI.row({title: t(k), sw: false, at});
		d.innerHTML = `<div class="sh"><span class="sh-ic">${ic("chart")}</span><h2 id="gcT" tabindex="-1" autofocus>${esc(t("gcT"))}</h2><button type="button" class="close" aria-label="閉じる">✕</button></div><div class="u-tabs" role="group" aria-label="${esc(t("wkWhich"))}">${[0, 1].map(i => `<button type="button" data-w="${i}">${esc(t("wk" + i))}</button>`).join("")}</div><div class="wkpic" id="gcPic" role="status"></div><div class="u-rows">${sw(' id="gcG"', "gcName")}${g.is_public ? "" : sw(' id="gcMe"', "gcMe")}</div><p class="note">${esc(t(g.is_public ? "gcPub" : "gcMeN"))} ${esc(t("gcNote"))}</p><div class="plfoot"><div class="acts"><button type="button" class="btn main" id="gcGo">${esc(t(share ? "gcSend" : "gcSave"))}</button></div></div>`;
		d.querySelector(".close").onclick = () => d.close();
		d.querySelector(".u-tabs").onclick = e => {
			const b = e.target.closest("button");
			if (!b) return;
			this.back = +b.dataset.w;
			this.draw();
		};
		$("gcG").onchange = e => {
			this.title = e.target.checked;
			this.draw();
		};
		if ($("gcMe")) $("gcMe").onchange = e => this.name(e.target);
		$("gcGo").onclick = async () => {
			track("share_card", {of: "group"});
			const {blob, name} = this.pic;
			if ((await giveFile(new File([blob], name, {type: "image/png"}), share)) === "saved") msg("wkSaved");
		};
		d.showModal();
		this.draw();
	},
	/* only for the own name. The server refuses it under 13 and in a public group */
	async name(el) {
		if (el.checked && Chat.grown() == null && !(await Safe.askAge())) return void (el.checked = false);
		const on = el.checked;
		if (on) await Chat.sendAge();
		const r = await Circle.rpc("group_named", {p_id: this.g.id, p_on: on});
		msg(r === "ok" ? (on ? "gcMeOn" : "gcMeOff") : r === "no" ? "gcMeNo" : "pvOff");
		this.draw();
	},
	async draw() {
		const n = ++this.n,
			d = $("gc");
		for (const b of d.querySelectorAll("[data-w]"))
			b.setAttribute("aria-pressed", String(+b.dataset.w === this.back));
		$("gcGo").disabled = true;
		let html = `<p class="empty">${esc(t("wkNo"))}</p>`,
			pic = null;
		try {
			const c = await Circle.rpc("group_card", {p_id: this.g.id, p_back: this.back}),
				css = getComputedStyle(document.documentElement);
			if (n !== this.n) return;
			if (c && $("gcMe")) $("gcMe").checked = !!c.named;
			if (c && !c.minutes) html = `<p class="empty">${esc(t("wkNone"))}</p>`;
			else if (c) {
				pic = await FR.drawGroup(c, {
					css: x => css.getPropertyValue(x).trim(),
					name: this.title ? this.g.name : ""
				});
				pic.name = `focusfamily-group-${c.week}.png`;
			}
		} catch (e) {}
		if (n !== this.n) return;
		if (this.pic) URL.revokeObjectURL(this.pic.url);
		this.pic = pic;
		if (pic) {
			pic.url = URL.createObjectURL(pic.blob);
			html = `<img src="${pic.url}" width="${pic.w}" height="${pic.h}" alt="${esc(pic.alt)}">`;
		}
		$("gcPic").innerHTML = html;
		$("gcGo").disabled = !pic;
	}
};
