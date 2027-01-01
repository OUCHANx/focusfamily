/* Friends: invitations, faces (Faces), the page with the list, requests and search. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./speaker.js";
import {I18N} from "./words.js";
import {$, asset, esc, isUp, keepFocus, oneMain} from "./base.js";
import {store} from "./store.js";
import {AVX, HCC, P, hash, now, setP, t} from "./prefs.js";
import {MAPS, ROOMS} from "./seats.js";
import {track} from "./records.js";
import {S, setupOpen} from "./clock.js";
import {msg} from "./toast.js";
import {Remind} from "./timer.js";
import {careStop, plain} from "./calm.js";
import {Net, Presence} from "./presence.js";
import {closeCard} from "./room.js";
import {hmFmt, isOpen, setQuickAfter} from "./places.js";
import {MC, renderAkari, saveMC} from "./shop.js";
import {Chat} from "./chat.js";
import {Groups, PLAN_WORDS} from "./groups.js";
import {Circle} from "./circle.js";
import {Visit} from "./visit.js";
import {Age, Safe} from "./safe.js";
import {Lock} from "./lock.js";
import {People} from "./people.js";
import {Bar} from "./bar.js";
import {changed} from "./profile.js";
import {peopleParts, three} from "./files3d.js";
import {No3D, switchMap, switching} from "./go.js";
import {Quality, seen3D} from "./map3d.js";
import {txPrev} from "./settings.js";
import {autoName} from "./creator.js";
import {Start} from "./hello.js";
import * as AVM from "../avatar.js";
import {studio} from "../faces.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
export {Invite, Faces, lookJob, nearPhoto, portrait, faceOf, myFace, myPortrait, portraitOf, Friends};
/* ---- end of links ---- */
/* an invitation: the phone's own share sheet with a sentence and the link; without one both are copied */
Object.assign(I18N.ja, {
	invFr: "いっしょに勉強しませんか。Focusfamilyで待っています。",
	invGr: "グループ「{n}」で、いっしょに勉強しませんか。",
	invQr: "カメラで読むコードを見せる",
	invQrHelp: "友だちのスマホのカメラをむけると、招待が開きます。",
	invQrAria: "招待リンクのコード",
	invQrNo: "つながっていないので、コードを出せません。下のリンクは使えます。",
	invLink: "招待リンク"
});
const Invite = {
	async send(text, url, done) {
		if (navigator.share)
			try {
				await navigator.share({title: "Focusfamily", text, url});
				track("invite_share", {to: /[?&]g=/.test(url) ? "group" : "friend"});
				return true;
			} catch (e) {
				if (e.name === "AbortError") return false;
			}
		try {
			await navigator.clipboard.writeText(text + "\n" + url);
			track("invite_share", {to: /[?&]g=/.test(url) ? "group" : "friend"});
			msg(done);
			return true;
		} catch (e) {
			/* neither is allowed here: show the link so that it can be copied by hand */
			const d = $("friends").querySelector(".qrbox");
			if (d) {
				d.open = true;
				d.querySelector("input").select();
			}
			return false;
		}
	},
	/* the code is drawn when it is opened for the first time */
	box: url =>
		`<details class="qrbox" data-u="${esc(url)}"><summary>${esc(t("invQr"))}</summary><div class="qrpic" aria-busy="true"></div><p>${esc(t("invQrHelp"))}</p><p class="qrno" hidden>${esc(t("invQrNo"))}</p><input readonly value="${esc(url)}" aria-label="${esc(t("invLink"))}"></details>`,
	async draw(d) {
		const h = d.querySelector(".qrpic");
		if (h.firstChild) return;
		try {
			const {qrSVG} = await import("../qr.js");
			h.innerHTML = qrSVG(d.dataset.u + "&s=qr", t("invQrAria"));
			h.hidden = h.nextElementSibling.hidden = false;
			d.querySelector(".qrno").hidden = true;
		} catch (e) {
			/* not loaded yet and no connection: the link below still works, and the code is tried again at the next opening */
			h.hidden = h.nextElementSibling.hidden = true;
			d.querySelector(".qrno").hidden = false;
		}
		h.removeAttribute("aria-busy");
		d.scrollIntoView({block: "nearest"});
	}
};
document.addEventListener(
	"toggle",
	e => e.target.matches?.(".qrbox") && e.target.open && Invite.draw(e.target),
	true
);
/* the small pictures of people (js/faces.js). On a visit that has shown no 3D picture yet, and on a phone that saves its strength, the photograph of a first look stays: nothing is loaded for a list of friends. One portrait (その他, 設定, the card of a person) is made on every phone that has shown 3D: its files are there already */
const Faces = studio({
	three: () => three(),
	parts: look => peopleParts(look),
	off: own =>
		!!No3D.why || (!own && Quality.low()) || !(Faces.now || seen3D.size || $("shop").open || $("cc").open),
	wait: () => $("shop").open || $("cc").open || !$("friends").hidden
});
/* what somebody with these choices (js/avatar.js) looks like, for Faces.pic: a = AVX() is the student */
const lookJob = (a, view = "bust", smp = false) => [
	view + (smp ? "s" : "") + JSON.stringify(a),
	() => ({view, look: CH => (smp ? CH.paler : x => x)(AVM.lookOf(CH, a))})
];
/* somebody else: the server tells the colour of the clothes, everything more comes from the user name, by the same rule as for the people in the rooms.
   A friend whose home one may visit shows the real figure there, and so here too */
const lookOfOther = (who, color, smp) =>
	(!smp && Visit.lookAs(who)) ||
	AVM.crowdOne(hash(String(who || "?")), /^#[\da-f]{6}$/i.test(color || "") ? color : "");
/* the photographs of the first looks (assets/skins/me_1 …, tools/skinshots.mjs), the one most like this look first. Where nobody has this hair the look itself chooses, so that two people do not get the same */
const alike = a => {
	const v = AVM.normalize(a),
		n = AVM.STARTS.length,
		h = hash(JSON.stringify(v)) % n,
		like = s =>
			(s.hair?.id === v.hair?.id ? 8 : 0) +
			(s.hair?.color === v.hair?.color ? 2 : 0) -
			Math.abs(s.skin - v.skin) / 2;
	return AVM.STARTS.map((s, i) => [like(AVM.normalize(s)), i, (i + h) % n])
		.sort((x, y) => Math.max(y[0], 6) - Math.max(x[0], 6) || x[2] - y[2])
		.map(x => x[1]);
};
/* friends differ as long as enough photographs fit the colour of their hair. The same friends get the same ones every time, and a new friend takes none away while the page is open */
const taken = new Map();
const photoOf = (who, a) => {
	const key = (h, v) => h + JSON.stringify(v.hair),
		mine = key(who, a);
	if (!taken.has(mine)) {
		const all = Friends.list
				.map(f => [f.handle, f.handle === who ? a : lookOfOther(f.handle, f.color)])
				.sort((x, y) => hash(x[0]) - hash(y[0])),
			keys = all.map(x => key(...x)),
			used = i => keys.filter(k => taken.get(k) === i).length;
		all.forEach(([, v], n) => {
			if (taken.has(keys[n])) return;
			const order = alike(v),
				fit = order.filter(i => AVM.likeHair(HCC(AVM.STARTS[i].hair.color), HCC(v.hair.color ?? 0)));
			taken.set(keys[n], (fit.length ? fit : order).sort((x, y) => used(x) - used(y))[0]);
		});
	}
	return taken.get(mine) ?? alike(a)[0];
};
const nearPhoto = (a, who) => asset(`assets/skins/me_${(who ? photoOf(who, a) : alike(a)[0]) + 1}.webp`);
/* a portrait for an arched window, the same everywhere: 設定, friends, invitations. A photograph stands there until the real one is made, and where 3D cannot be drawn */
const portrait = (a, smp = false, own = false, who = "") => {
	const [key, job] = lookJob(a, "me", smp);
	return Faces.pic(
		key,
		job,
		`<img src="${esc(nearPhoto(a, who))}" alt="" width="240" height="288" decoding="async">`,
		own
	);
};
const faceOf = (who, color, smp) => portrait(lookOfOther(who, color, smp), smp, false, who);
const myFace = () => portrait(AVX(), false, true);
/* one large portrait (a card, a page) */
const myPortrait = myFace;
const portraitOf = (who, color, smp) => portrait(lookOfOther(who, color, smp), smp, true);
const frHead = (k = "frTitle") => UI.sheetHead(t(k), "", {tag: "h3"});
const Friends = {
	handle: store.get("handle", ""),
	invited: 0,
	list: [],
	ids: new Set(),
	ready: false,
	/* without a connection the answer is "nothing" instead of an error in the middle of a tap */
	async rpc(n, a) {
		return Presence.online
			? Presence.heard(await Presence.sb.rpc(n, a || {}))
			: {data: null, error: {message: "offline"}};
	},
	at: -1e9,
	req: null,
	starting: false,
	/* asked about once a second. Requests and gifts come with the calls of Presence; the list itself (who is where) every 5 minutes, every minute while the panel is
	   open and nobody types in it, and every 20 seconds while the friend who sent the invitation has not answered yet (10 minutes at most) */
	due() {
		if (!Presence.online || Presence.busy) return;
		const p = performance.now() - this.at;
		if (!this.ready) {
			if (p > 30e3) this.init();
			return;
		}
		if (p < 20e3) return;
		const w = P.city && S.phase === "idle" ? store.get("inviter", null) : null;
		if (p > 300e3 || (p > 60e3 && !$("friends").hidden && !this.typing()) || (w && Date.now() - w.at < 6e5))
			this.refresh(true);
	},
	/* somebody writes or chooses in the panel, or has a form open there */
	typing: () =>
		$("friends").contains(document.activeElement?.closest("input,select,textarea,details") || null),
	async init() {
		if (!Presence.online || this.ready || this.starting) return;
		this.starting = true;
		this.at = performance.now();
		try {
			const data = await Presence.call("my_profile", {
				p_name: plain(P.nick) || t("defName"),
				p_color: P.color,
				p_country: ""
			});
			if (!data) return;
			this.handle = data.handle;
			store.set("handle", this.handle);
			/* schema14.sql counts whoever finished the first 25 minutes (Circle.read), an older database whoever opened the link */
			this.invited = Circle.on ? 0 : data.invited || 0;
			if (this.rename(data)) await this.send();
			this.ready = true;
			if (this.invited > (P.invitedSeen || 0)) {
				setP({invitedSeen: this.invited});
			}
			await this.myLink();
			await this.claim();
			await this.refresh();
			await Circle.read();
			this.invited1();
		} catch (e) {
			console.warn("friends unavailable", e);
		} finally {
			this.starting = false;
		}
	},
	/* the invitation in the link is used once there is a character: a page opened inside another app and left again for Safari keeps it in the link */
	async claim() {
		/* an invitation waits until the lock for families is off */
		if (!P.avatar || Lock.on) return;
		const inv = store.get("invite", "");
		if (inv) {
			const r = (
				await (Safe.on
					? this.rpc("open_link", {p_handle: inv, p_key: store.get("invitek", "") || null})
					: this.rpc("claim_invite", {p_handle: inv}))
			).data;
			if (r === "moved") return Presence.moveOn();
			if (r) {
				/* no answer: the invitation stays for the next start */
				store.set("invite", "");
				store.set("invitek", "");
			}
			if (r === "ok") {
				MC.akari += 30;
				saveMC();
				renderAkari();
				track("invite_claimed");
				this.offerH = inv;
				this.offerGift = true;
			}
			/* somebody who is here already opens the link of another friend: the request is offered, without the present */
			if (r === "already" && Safe.on) {
				this.offerH = inv;
				this.offerGift = false;
			}
			if (r === "ok" || r === "already") store.set("inviter", {h: inv, at: Date.now()});
		}
		Groups.invite();
	},
	thanks(n) {
		MC.akari += 5;
		saveMC();
		renderAkari();
		if (!Lock.on) msg("gift_got", {n});
	},
	/* gifts and the number of waiting requests come with every call of Presence; each gift is credited once, by its number */
	news(a) {
		for (const g of a.gifts || [])
			if (g.id > store.get("giftSeen", 0)) {
				store.set("giftSeen", g.id);
				this.thanks(g.name || t("defName"));
			}
		if (a.req == null || a.req === this.req || Lock.on) return;
		const more = this.req != null && a.req > this.req;
		this.req = a.req;
		$("frDot").hidden = !(a.req || Circle.asks);
		if (more) this.refresh(true);
	},
	/* quiet: nobody asked for it. Then a field in use is not drawn over (the text in it would be gone); the next refresh shows the news */
	async refresh(quiet) {
		if (!this.ready || !Presence.online || Lock.on) return;
		this.at = performance.now();
		if (Presence.old)
			for (const x of (await this.rpc("take_gifts").catch(() => null))?.data || [])
				this.thanks(x.name || "@" + x.handle);
		const {data, error} = await this.rpc("list_friends");
		if (error) return; /* no answer: what is shown stays */
		this.list = data || [];
		const had = [...this.ids].sort().join();
		this.ids = new Set(this.list.filter(f => f.state === "friend").map(f => f.user_id));
		if (Circle.on) {
			const l = new Set(this.list.filter(f => f.state === "friend").map(f => f.handle));
			Circle.drop(h => l.has(h));
			Visit.drop(h => l.has(h));
			Circle.pals();
		}
		if ([...this.ids].sort().join() !== had) {
			Chat.recheck();
			Presence.cards.clear(); /* a friend sees more on the card than a stranger */
			if (Presence.old) Presence.push(0);
		}
		$("frDot").hidden = !(this.list.some(f => f.state === "received") || Circle.asks);
		if (!$("friends").hidden) {
			if (this.tab === "gr") Groups.refresh(quiet);
			else if (!quiet || !this.typing()) this.render();
		}
		changed();
		this.invited1();
	},
	/* the operator emptied this name (schema14.sql): the server does not take it again, so a friendly one stands there until the student chooses another */
	rename(d) {
		if (!d?.rename) return false;
		const n = ($("nick").value = txPrev.nick = autoName());
		setP({nick: n, nickAuto: true});
		Presence.nick = null;
		Presence.push();
		changed();
		msg("nmOff");
		return true;
	},
	send() {
		return this.rpc("my_profile", {p_name: plain(P.nick), p_color: P.color, p_country: ""});
	},
	/* the name and colour chosen in the character card, for friends who already see this student */
	async hello() {
		if (!this.ready || !Presence.online) return;
		try {
			if (this.rename((await this.send()).data)) await this.send();
			await this.claim();
			await this.refresh();
		} catch (e) {}
	},
	offerH: "",
	offerGift: true,
	/* the card stays due until the student closes or uses it: a town that is still being built puts every card away */
	asked: "",
	answered() {
		if (this.asked === "offer") this.offerH = "";
		if (this.asked === "here") store.set("inviter", null);
		this.asked = "";
	},
	/* who came through a friend's link: first the friend request, and as soon as that friend is sitting somewhere the way there, in the same room */
	invited1() {
		if (
			!P.avatar ||
			Lock.on ||
			switching ||
			!$("travel").hidden ||
			$("loading") ||
			S.phase !== "idle" ||
			P.mine ||
			setupOpen ||
			Start.due() ||
			document.querySelector("dialog[open]") ||
			["bcard", "places", "friends", "drawer", "reward"].some(isUp)
		)
			return;
		if (this.offerH && this.list.some(f => f.handle === this.offerH)) this.offerH = "";
		if (this.offerH) {
			this.asked = "offer";
			this.offer(this.offerH);
			return;
		}
		const w = store.get("inviter", null);
		if (!w) return;
		if (Date.now() - w.at > 864e5) {
			store.set("inviter", null);
			return;
		}
		const f = this.list.find(x => x.handle === w.h && x.state === "friend" && x.map_id);
		if (!f || !MAPS[f.map_id] || !isOpen(f.map_id)) return;
		this.asked = "here";
		const c = $("bcard");
		c.className = "bcard mid";
		c.hidden = false;
		c.dataset.k = "";
		c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><h3>${esc(t("frHere", {h: "@" + f.handle, p: t(MAPS[f.map_id].name)}))}</h3><button type="button" class="btn main go">${esc(t("frHereGo"))}</button>`;
		c.querySelector(".x").onclick = closeCard;
		c.querySelector(".go").onclick = () => {
			this.answered();
			c.hidden = true;
			this.goTo(f.map_id, f.room_id);
		};
	},
	/* to a friend's place, into the same room number when it is known */
	goTo(map, room) {
		const n = +(String(room || "").startsWith(map + "-") ? String(room).split("-")[1] : 0);
		if (n > 0) {
			setP({roomPick: {...(P.roomPick || {}), [map]: n}});
		}
		setQuickAfter(false);
		Bar.world();
		switchMap(map);
	},
	offer(h) {
		const c = $("bcard");
		c.className = "bcard mid";
		c.hidden = false;
		c.dataset.k = "";
		c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><h3>${esc(t("frInvitedBy", {h: "@" + h}))}</h3>${this.offerGift ? `<p>${esc(t("frInviteGift"))}</p>` : ""}<button type="button" class="btn main go">${esc(t("frAddQ"))}</button>`;
		c.querySelector(".x").onclick = closeCard;
		c.querySelector(".go").onclick = async () => {
			this.answered();
			c.hidden = true;
			await this.request(h);
		};
	},
	/* a request to somebody in the room, by the number of the person in this room */
	async ask(p, name) {
		const r = await Presence.api("ask", p).catch(() => null),
			c = Presence.cards.get(p);
		if (c && (r === "sent" || r === "already")) c.d.asked = true;
		msg(r === "not_found" ? "fr_gone" : "fr_" + (r || "error"), {h: name});
		await this.refresh();
	},
	async request(h) {
		const r = (await this.rpc(Safe.on ? "ask_friend" : "request_friend", {p_handle: h})).data;
		if (r === "moved") {
			Presence.moveOn();
			return r;
		}
		if (r === "banned") await Safe.read().catch(() => {});
		msg("fr_" + (r || "error"), {h: "@" + String(h).replace(/^@/, "")});
		await this.refresh();
		return r;
	},
	/* the invitation carries a key: only who has the link itself can ask somebody under 13 to be friends (schema13.sql) */
	link() {
		const k = store.get("linkkey", null);
		return (
			location.origin +
			location.pathname +
			"?f=" +
			this.handle +
			(k?.k && (!Presence.uid || k.u === Presence.uid) ? "&k=" + k.k : "")
		);
	},
	/* the key is fetched once per account, right after the first connection, so that every link that is shown has it */
	async myLink(anew) {
		if (!Safe.on || (!anew && store.get("linkkey", null)?.u === Presence.uid)) return true;
		const {data} = await this.rpc("my_link", {p_new: !!anew});
		if (data?.moved) Presence.moveOn();
		if (data?.key) store.set("linkkey", {u: Presence.uid, k: data.key});
		return !!data?.key;
	},
	/* drawn again after an answer, unless somebody is typing or has something open */
	soft() {
		if (
			!$("friends").hidden &&
			this.tab === "fr" &&
			!$("friends").contains(document.activeElement?.closest("input:not([type=checkbox]),select,textarea"))
		)
			this.render();
	},
	/* p: the number of the person in this room */
	async gift(p) {
		if (MC.akari < 5) {
			msg("gift_poor");
			return;
		}
		const r = await Presence.api("gift", p).catch(() => null);
		if (r === "ok") {
			MC.akari -= 5;
			setP({giftsSent: (P.giftsSent || 0) + 1});
			saveMC();
			renderAkari();
			msg("gift_sent");
		} else msg(r === "limit" ? "gift_limit" : "gift_no");
	},
	tab: "fr",
	tabs() {
		return `<div class="u-tabs" role="tablist" aria-label="${esc(t("frTitle"))}">${[
			["fr", "frTabF", "person"],
			["gr", "frTabG", "friends"]
		]
			.map(
				([k, n, i]) =>
					`<button type="button" role="tab" data-a="tab" data-t="${k}" aria-selected="${this.tab === k}">${ic(i)}${esc(t(n))}</button>`
			)
			.join("")}</div>`;
	},
	/* the invitation: my own face, the empty place beside it, and what being two brings. few: friends are there already, so it is a small card and leaves the room to them */
	card(few) {
		return `<section class="fr-inv${few ? " few" : ""}"><div class="fr-two" aria-hidden="true"><span class="u-face">${myFace()}</span><span class="fr-x2">${ic("spark")}×2</span><span class="u-face fr-new">？</span></div><p>${esc(t("frInvT"))}</p><button type="button" class="btn main" data-a="copy">${ic("share")}${esc(t("frCopy"))}</button>${this.invited ? `<small>${esc(t("frInvited", {n: this.invited}))}</small>` : ""}${Invite.box(this.link())}</section>`;
	},
	/* what a friend is doing now, for the dot and for the line below the name */
	doing(f) {
		if (!f.map_id) return ["off", t("frOffline2")];
		if (f.phase === "study") return ["focus", t("frStudy")];
		const p = t(MAPS[f.map_id]?.name || "mapCity");
		if (f.phase === "focus")
			return [
				"focus",
				`${t("frFocusing", {m: f.since ? Math.max(1, Math.floor((now() - Date.parse(f.since)) / 60e3)) : 0})}\n${p}`
			];
		return f.phase === "break" ? ["break", `${t("lbBreak")}\n${p}`] : ["on", `${t("frThere")}\n${p}`];
	},
	/* one person in a list; acts: the buttons at the right, or below the name with `below` */
	row(f, acts, say, state, below) {
		return `<div class="f${below ? " ask" : ""}">${UI.person({name: f.name || "@" + f.handle, state, say, pic: faceOf(f.handle, f.color), right: below ? "" : acts})}${below ? `<div class="acts2">${acts}</div>` : ""}</div>`;
	},
	render() {
		keepFocus($("friends"), () => this.draw());
	},
	draw() {
		const el = $("friends");
		if (Lock.on) {
			el.innerHTML = `${frHead()}${Lock.box("lkFriends")}`;
			return;
		}
		/* no connection: the way back, and the own invitation if there is one */
		if (Presence.lost) {
			el.innerHTML = `${frHead()}${UI.say(Net.why("frOff"), {mood: "sleep"})}${Net.again()}${this.handle && !Presence.left ? this.card(true) : ""}`;
			/* one yellow button: the way back */
			el.querySelector(".fr-inv .main")?.classList.remove("main");
			return;
		}
		/* the first time: the month of birth, asked without saying what the answer changes. It can wait */
		if (this.ready && Age.due()) {
			el.innerHTML = frHead() + Age.form('data-a="age"', 'data-a="agelater"');
			return;
		}
		if (this.ready && this.tab === "gr") {
			el.innerHTML = frHead() + this.tabs() + Safe.stop() + Groups.html();
			oneMain(el);
			return;
		}
		if (!this.ready) {
			el.innerHTML = `${frHead()}<p class="note">${esc(t("frLoading"))}</p>`;
			return;
		}
		const of = s => this.list.filter(f => f.state === s),
			rec = of("received"),
			sent = of("sent"),
			/* who studies stands first, who is away last */
			fr = of("friend")
				.map(f => [f, ...this.doing(f)])
				.sort(
					(a, b) =>
						["focus", "break", "on", "off"].indexOf(a[1]) - ["focus", "break", "on", "off"].indexOf(b[1])
				),
			stop = Safe.stop(),
			open = $("frFind")?.open,
			b = (a, f, x, cls) =>
				`<button type="button" class="${cls}" data-a="${a}" data-h="${esc(f.handle)}">${esc(t(x))}</button>`;
		el.innerHTML =
			frHead() +
			this.tabs() +
			stop +
			/* somebody is waiting for an answer: first of all, with the note behind the names */
			(rec.length
				? UI.group(
						t("frReceived"),
						rec.map(f =>
							this.row(
								f,
								b("ok", f, "frAccept", "btn") +
									b("no", f, "frDecline", "btn") +
									b("block", f, "frBlock", "btn quiet"),
								"@" + f.handle,
								"none",
								true
							)
						),
						"mail"
					) + `<p class="note rq">${esc(t(Chat.words() ? "frReceivedNote" : "frReceivedNote0"))}</p>`
				: "") +
			(Circle.on ? this.page(fr, sent, stop, open) : this.pageOld(fr, sent, stop, open));
		oneMain(el);
		this.extras();
	},
	/* a friend: what they do now, 応援, the way to them, and what else can be done */
	friendRow([f, state, say]) {
		const n = f.name || "@" + f.handle,
			on = Circle.on && Circle.cheered(f.handle);
		return this.row(
			f,
			`<span class="fr-do">${
				Circle.on && !Safe.ban()
					? `<button type="button" class="btn fr-ch" data-a="ccheer" data-h="${esc(f.handle)}"${on ? " disabled" : ""} aria-label="${esc(t("crCheerAria", {n: t("chSan", {n})}) + (on ? "（" + t("crCheerOn") + "）" : ""))}">${ic(on ? "check" : "heart")}<span class="fr-chw">${esc(t(on ? "crCheerOn" : "crCheerS"))}</span></button>`
					: ""
			}${
				f.map_id && MAPS[f.map_id]
					? `<button type="button" class="btn fr-go" data-a="go" data-m="${esc(f.map_id)}" data-r="${esc(f.room_id || "")}" aria-label="${esc(t("frGoTo", {n}))}">${esc(t("frGo"))}</button>`
					: ""
			}</span><button type="button" class="fr-more" data-a="block" data-h="${esc(f.handle)}" aria-label="${esc(t("ppMore", {n}))}">…</button>`,
			say,
			state
		);
	},
	friendsHtml(fr) {
		return fr.length
			? UI.group(
					t("frList"),
					fr.map(x => this.friendRow(x)),
					"friends"
				)
			: "";
	},
	sentHtml(sent) {
		return sent.length
			? UI.group(
					t("frSent"),
					sent.map(f =>
						this.row(
							f,
							`<button type="button" class="btn quiet" data-a="rm" data-h="${esc(f.handle)}">${esc(t("frCancel"))}</button>`,
							"@" + f.handle,
							"none"
						)
					)
				)
			: "";
	},
	/* find somebody by name, and the own name */
	findHtml(stop, open) {
		return `<div class="u-rows fr-find"><details id="frFind"${open ? " open" : ""}><summary class="u-row">${UI.tile("search")}<span class="u-txt"><b>${esc(t("frFindT"))}</b><small>${esc(t("frMyId"))}　@${esc(this.handle)}</small></span><i class="u-go"></i></summary><div class="fr-in">${
			stop
				? ""
				: `<div class="fr-line"><input id="frQ" placeholder="${esc(t("frSearchPh"))}" maxlength="16" autocomplete="off" autocapitalize="off" aria-label="${esc(t("frSearchPh"))}"><button type="button" class="btn" data-a="add">${esc(t("frAdd"))}</button></div>`
		}<p class="fm" id="frMsg" role="status"></p>${stop || !Safe.on ? "" : `<p class="note">${esc(t("frAskNote"))}</p>`}<p class="fr-me"><span>${esc(t("frMyId"))}<b>@${esc(this.handle)}</b></span><button type="button" class="btn quiet" data-a="edit">${esc(t("frEdit"))}</button></p><div class="fr-line" id="frEditRow" hidden><input id="frNew" maxlength="15" value="${esc(this.handle)}" autocomplete="off" aria-label="${esc(t("frMyId"))}"><button type="button" class="btn" data-a="save">${esc(t("frSave"))}</button></div></div></details></div>`;
	},
	plansBox(h, name) {
		return `<section class="u-group"><h3>${ic("calendar")}${esc(t(h))}</h3><div id="frPlans"><p class="note">${esc(t("frLoading"))}</p></div>${this.planForm("fp", t(name), `<button type="button" class="btn main" data-a="plmake">${esc(t("plMake"))}</button>`)}</section>`;
	},
	/* today first: promises, who is there, the board. Inviting stands on top as long as nobody is here */
	page(fr, sent, stop, open) {
		if (!fr.length)
			return (
				Circle.pmHtml([], stop) +
				Circle.invHtml() +
				this.findHtml(stop, open) +
				this.sentHtml(sent) +
				Circle.alone()
			);
		/* a promise that stands comes first; before the empty form for a new one stands whose home is open: it is a short row, and nobody finds it below the form */
		const l = fr.map(x => x[0]),
			top = [Circle.pmHtml(l, stop), Visit.html(l)];
		if (!Circle.promised()) top.reverse();
		return (
			top.join("") +
			this.friendsHtml(fr) +
			Circle.bdHtml() +
			Circle.invHtml(true) +
			this.findHtml(stop, open) +
			this.sentHtml(sent) +
			this.plansBox("plAll", "plAllNew")
		);
	},
	/* the page of a database without schema14.sql */
	pageOld(fr, sent, stop, open) {
		return (
			this.card(fr.length) +
			(fr.length ? this.friendsHtml(fr) : UI.say(t("frNone"), {mood: "wave"})) +
			this.sentHtml(sent) +
			this.findHtml(stop, open) +
			this.plansBox("plH", "plNew") +
			`<section class="u-group"><h3>${ic("medal")}${esc(t("rkH"))}</h3><ol class="u-rows fr-rank" id="frRank"><li class="note">${esc(t("frLoading"))}</li></ol></section>`
		);
	},
	/* day and time as two lists: the same on every device, in Japanese order. The first proposal is the full or half hour that comes after the next 60 minutes */
	whenPick(p) {
		const a = new Date(Math.ceil((Date.now() + 36e5) / 18e5) * 18e5),
			z = n => String(n).padStart(2, "0"),
			day = i => {
				const d = new Date(new Date().setHours(12, 0, 0, 0) + i * 864e5),
					w = `（${"日月火水木金土"[d.getDay()]}）`;
				return `<option value="${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}"${d.toDateString() === a.toDateString() ? " selected" : ""}>${["今日", "明日"][i] || `${d.getMonth() + 1}月${d.getDate()}日`}${w}</option>`;
			},
			at = a.getHours() * 2 + (a.getMinutes() ? 1 : 0);
		return `<span class="pl-when"><select id="${p}W" aria-label="${esc(t("plDay"))}">${Array.from({length: 15}, (_, i) => day(i)).join("")}</select><select id="${p}H" aria-label="${esc(t("plTime"))}">${Array.from({length: 48}, (_, i) => `<option value="${z(i >> 1)}:${i % 2 ? "30" : "00"}"${i === at ? " selected" : ""}>${i >> 1}:${i % 2 ? "30" : "00"}</option>`).join("")}</select></span>`;
	},
	placeSel: id =>
		`<select id="${id}">${ROOMS.filter(r => MAPS[r])
			.map(r => `<option value="${r}">${esc(t(MAPS[r].name))}</option>`)
			.join("")}</select>`,
	/* the form for a time together, of friends (pl) and of a group (gp): closed it is a button. words: strangers read it, so what to do is chosen and not written (schema15.sql) */
	planForm(p, name, go, {min = 25, open, words} = {}) {
		return `<details class="pl-new"${open ? " open" : ""}><summary class="btn">${ic("calendar")}${esc(name)}</summary><div class="pl-form"><label>${esc(t("plTitle"))}${words ? `<select id="${p}T">${PLAN_WORDS.map(w => `<option>${esc(w)}</option>`).join("")}</select>` : `<input id="${p}T" maxlength="20" placeholder="${esc(t("plTitlePh"))}">`}</label><label>${esc(t("plWhen"))}${this.whenPick(p)}</label><div class="pl-two"><label>${esc(t("plMin"))}<select id="${p}M">${[25, 50, 60, 90, 120].map(m => `<option value="${m}"${m === min ? " selected" : ""}>${m}分</option>`).join("")}</select></label><label>${esc(t("plWhere"))}${this.placeSel(p + "P")}</label></div>${go}<p class="fm" id="${p}Msg" role="status"></p></div></details>`;
	},
	/* a time together: the day as a leaf of a calendar. span: other words for the time (many days in one line) */
	plan({title, at, min, map, by, live, acts, span, cls = ""}) {
		const x = new Date(at),
			day = Math.round((new Date(x).setHours(0, 0, 0, 0) - new Date(now()).setHours(0, 0, 0, 0)) / 864e5);
		return `<div class="pl${cls}"><span class="pl-day"><small>${day === 0 ? "今日" : day === 1 ? "明日" : x.getMonth() + 1 + "月"}</small><b>${x.getDate()}</b></span><span class="u-txt"><b>${esc(title)}</b><small>${span ? esc(span).replace(/[^〜・]+[〜・]?/g, '<span class="nw">$&</span>') : `${x.getHours()}:${String(x.getMinutes()).padStart(2, "0")}から${esc(min)}分`}</small><small>${esc(t(MAPS[map]?.name || "mapCity"))}</small><small>${esc(by)}${live ? `・<span class="on">${esc(t("grLive"))}</span>` : ""}</small></span><span class="acts2">${acts}</span></div>`;
	},
	async extras() {
		try {
			if (Circle.on) {
				Visit.readOpen();
				if (this.ids.size && performance.now() - (Circle.boardAt ?? -1e9) > 60e3) {
					Circle.boardAt = performance.now();
					await Circle.readBoard();
				}
				if ($("frPlans"))
					this.plansHtml(
						Circle.plans
							.filter(x => !x.ask)
							.map(x => ({
								...x,
								starts_at: x.at,
								minutes: x.min,
								map_id: x.map,
								owner_name: x.name,
								owner_handle: x.handle,
								members: x.n
							}))
					);
				return;
			}
			const {data: rk} = await this.rpc("friends_month");
			const R = $("frRank"),
				top = Math.max(1, ...(rk || []).map(r => r.minutes));
			if (R)
				R.innerHTML =
					(rk || [])
						.map(
							(r, i) =>
								`<li class="${r.me ? "me" : ""}"><span class="fr-no">${r.minutes ? i + 1 : ""}</span><span class="u-face">${r.me ? myFace() : faceOf(r.handle, r.color || this.list.find(f => f.handle === r.handle)?.color)}</span><span class="u-txt"><b>${esc(r.me ? t("you") : r.name || "@" + r.handle)}</b>${UI.bar(r.minutes / top, hmFmt(r.minutes), {tone: r.me ? "" : "sun"})}</span><em>${esc(hmFmt(r.minutes))}</em></li>`
						)
						.join("") || `<li class="note">${esc(t("rkNone"))}</li>`;
			this.plansHtml((await this.rpc("list_plans")).data);
		} catch (e) {}
	},
	plansHtml(pl) {
		const E = $("frPlans");
		if (!E) return;
		E.innerHTML = pl?.length
			? `<div class="u-rows">${pl
					.map(x =>
						this.plan({
							title: x.title,
							at: x.starts_at,
							min: x.minutes,
							map: x.map_id,
							by: t("plBy", {n: x.mine ? t("you") : x.owner_name || "@" + x.owner_handle, m: x.members}),
							acts:
								x.mine || x.joined
									? `<button type="button" class="btn quiet" data-a="plleave" data-p="${esc(x.id)}">${esc(t(x.mine ? "plDelete" : "plLeave"))}</button>`
									: `<button type="button" class="btn" data-a="pljoin" data-p="${esc(x.id)}">${esc(t("plJoin"))}</button>`
						})
					)
					.join("")}</div>`
			: `<p class="note">${esc(t("plNone"))}</p>`;
		oneMain($("friends"));
	},
	async act(b) {
		const a = b.dataset.a,
			h = b.dataset.h,
			M = $("frMsg");
		if (a === "tab") {
			this.tab = b.dataset.t;
			this.render();
			if (this.tab === "gr") Groups.refresh(true);
			else this.refresh(true);
			$("friends").querySelector(`[data-t="${this.tab}"]`)?.focus();
			return;
		}
		if (a[0] === "g" && a !== "go") {
			Groups.act(b);
			return;
		}
		if (a[0] === "c" && a !== "copy") return Circle.act(b);
		if (a === "visit") return Visit.go(h);
		if (a === "vall") {
			Visit.all = true;
			this.render();
			return $("friends").querySelectorAll(".vs-f")[8]?.focus();
		}
		if (a === "age" || a === "agelater") {
			if (a === "agelater") Age.later();
			else if (!(await Age.take($("friends")))) return;
			const w = Groups.wait;
			Groups.wait = null;
			this.render();
			if (w) await Groups.join(w.id, w.code, a === "agelater");
			return;
		}
		if (a === "edit") {
			$("frEditRow").hidden = false;
			$("frNew").focus();
			return;
		}
		if (a === "save") {
			if (careStop($("frNew"))) return;
			const r = (await this.rpc(Safe.on ? "change_handle" : "set_handle", {p_handle: $("frNew").value})).data;
			if (r === "moved") return Presence.moveOn();
			if (r === "ok") {
				const {data} = await this.rpc("my_profile", {p_name: null, p_color: null, p_country: null});
				this.handle = data.handle;
				store.set("handle", this.handle);
				this.render();
				msg("fr_saved");
			} else M.textContent = t("fr_h_" + (r || "invalid"));
			return;
		}
		if (a === "copy") {
			await Invite.send(t("invFr"), this.link(), "fr_copied");
			return;
		}
		if (a === "add") {
			const q = $("frQ").value.trim();
			if (!q) return;
			const f = (await this.rpc("find_user", {p_handle: q})).data;
			if (!f) {
				M.textContent = t("fr_not_found");
				return;
			}
			const r = await this.request(f.handle);
			M.textContent = t("fr_" + (r || "error"), {h: "@" + f.handle});
			return;
		}
		if (a === "ok" || a === "no") {
			await this.rpc("respond_friend", {p_handle: h, p_accept: a === "ok"});
			await this.refresh();
			return;
		}
		/* a request that is taken back */
		if (a === "rm") {
			await this.rpc("remove_friend", {p_handle: h});
			await this.refresh();
			return;
		}
		if (a === "block") {
			const f = this.list.find(x => x.handle === h) || {};
			People.open({
				name: f.name,
				handle: h,
				friend: f.state === "friend",
				place: f.state === "friend" ? "friend" : "request"
			});
			return;
		}
		if (a === "plmake") {
			if (careStop($("fpT"))) return;
			const w = $("fpW").value + "T" + $("fpH").value,
				r = (
					await this.rpc("create_plan", {
						p_title: $("fpT").value,
						p_map: $("fpP").value,
						p_starts: w ? new Date(w).toISOString() : null,
						p_minutes: +$("fpM").value
					})
				).data;
			if (r === "ok") {
				msg("pl_ok");
				Remind.again();
				if (Circle.on) await Circle.readPlans();
				this.render();
			} else $("fpMsg").textContent = t("pl_" + (r || "invalid"));
			return;
		}
		if (a === "pljoin" || a === "plleave") {
			await this.rpc("join_plan", {p_id: +b.dataset.p, p_join: a === "pljoin"});
			Remind.again();
			if (a === "pljoin") track("plan_join", {of: "friend"});
			if (Circle.on) await Circle.readPlans();
			this.extras();
			return;
		}
		if (a === "go") {
			$("friends").hidden = true;
			this.goTo(b.dataset.m, b.dataset.r);
		}
	}
};
Object.assign(I18N.ja, {
	frHere: "{h} さんは、いま {p}にいます",
	frHereGo: "いっしょに勉強する"
});
