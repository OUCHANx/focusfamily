/* The line to the server: settings, time limits, and which functions a newer or older database has (New, Old). */
/* ---- links: written by tools/fmt.mjs ---- */
import "./calm.js";
import {I18N} from "./words.js";
import {store} from "./store.js";
import {SEATS} from "./seats.js";
import {Presence} from "./presence.js";
import {Friends} from "./friends.js";
export {CFG, SUPABASE_JS, NET_LIMIT, netEnd, SignIn, netFetch, New, Old};
/* ---- end of links ---- */
/* ================= the live room: seat, people, chat, gifts and head counts =================
   What the student does happens on this device at once; Presence tells the server in the background and tries again when that fails.
   With schema12.sql (New) one call, tick, keeps the seat until the planned end and brings what changed in the own room;
   with an older database (Old) the same answers are put together from the functions it has. Without config.js tabs of one browser see each other. */
const CFG = window.FOCUSFAMILY_CONFIG || window.TOMOSHIBI_CONFIG || {};
Object.assign(I18N.ja, {
	fr_gone: "この人には、いま申請できません。",
	m_roomMoved: "この部屋には座れる席がなかったので、となりの部屋の席に移りました。",
	m_noChairSolo: "空いている席は、となりの人のひとり札で空けてあります。ほかの場所を選んでください。",
	m_elsewhere: "べつの画面でこのアプリを使っています。この画面で部屋に入るには、席を選んでください。",
	m_elsewhere2: "べつの画面でもこのアプリを使っています。ほかの人には、そちらの席が見えています。",
	m_moveLimit: "部屋をたくさん移ったので、少しのあいだ、ほかの人は見えません。",
	m_clock: "この端末の時計が変わったので、タイマーを合わせました。",
	m_boostLate: "友だちといっしょに集中した分、あかりを{n}たしました。",
	chBlockLater: "通信が届かなかったので、つながりしだいブロックします。",
	seatTaken: "使用中です。"
});
/* seen from js/app/, where presence.js loads it (refcheck.mjs looks whether it is there) */
const SUPABASE_JS = "../../vendor/supabase-js-2.119.0/supabase.js",
	NET_LIMIT = 8e3;
/* every request to the server ends after 8 seconds at the latest, also loading the library for it */
const netEnd = p =>
	Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("no answer in time")), NET_LIMIT))]);
/* The sign-in of a device is the account of the student: friends, groups and gifts hang on it, and nobody can bring it back. The library throws it away after any "no" to its request for a new pass, also when only
   too many have asked at the same moment (a whole school behind one address) or the server has been stopped for a while, and the app would go on as somebody new. So a "no" counts only when it says that this sign-in
   is over. Any other one becomes "not now" (503): the sign-in stays, and it is asked again later. After "too many" this device keeps still for a minute; the library would ask eight times in half a minute */
const SIGN_OVER =
	/refresh_token_(not_found|already_used)|session_(not_found|expired)|user_(not_found|banned)|invalid_grant|invalid refresh token/i;
const notNow = () => new Response('{"msg":"rate limit"}', {status: 503});
let fullAt = 0;
/* Where the library keeps the sign-in. Left to itself it first tries whether it can write, and when the storage of the browser is full it does not even read the sign-in that is there: the student would be somebody
   new at every start. Here what is there is always read. A new pass makes room for itself, and one that finds none is kept in memory (now) until there is some, or until another page has written a newer one */
const SignIn = {
	now: {},
	getItem(k) {
		const x = this.now[k],
			raw = this.raw(k);
		if (!x || x.old !== raw) {
			delete this.now[k];
			return raw;
		}
		this.setItem(k, x.raw);
		return x.raw;
	},
	setItem(k, raw) {
		if (store.fit(k, raw)) delete this.now[k];
		else this.now[k] = {raw, old: this.raw(k)};
	},
	removeItem(k) {
		delete this.now[k];
		try {
			localStorage.removeItem(k);
		} catch (e) {}
	},
	raw(k) {
		try {
			return localStorage.getItem(k);
		} catch (e) {
			return null;
		}
	}
};
/* The library compares the end of its pass with the clock of this device, and the server names that end by its own clock. On a device that is behind (an old PC, a clock set back for a game) the library takes a pass for
   good that has run out, and never asks for a new one; on one that is ahead it asks for one before every call. So the hour of a new pass is counted here, by the clock of this device … */
const ownHour = async r => {
	const {expires_at, ...pass} = await r.json();
	return new Response(JSON.stringify(pass), {status: r.status});
};
/* … and when the server turns a pass away all the same (the clock was changed since), a new one is fetched: one for all calls that wait for it */
let passing = null;
const freshPass = async old => {
	const {auth} = Presence.sb,
		has = (await auth.getSession()).data.session?.access_token;
	return has && has !== old ? has : (await auth.refreshSession()).data.session?.access_token;
};
const newPass = old =>
	(passing ??= netEnd(freshPass(old))
		.catch(() => "")
		.finally(() => (passing = null)));
const netFetch = async (url, o = {}, last) => {
	const pass = /\/auth\/v1\/token\b/.test(url);
	/* the clock of the device may have been changed since, in both directions */
	if (pass && Math.abs(Date.now() - fullAt) < 60e3) return notNow();
	const c = new AbortController(),
		stop = () => c.abort();
	setTimeout(stop, NET_LIMIT);
	if (o.signal?.aborted) stop();
	else o.signal?.addEventListener("abort", stop);
	const r = await fetch(url, {...o, signal: c.signal});
	if (r.ok) return pass || /\/auth\/v1\/signup\b/.test(url) ? ownHour(r) : r;
	const why = await r
		.clone()
		.text()
		.catch(() => "");
	if (!pass) {
		const headers = new Headers(o.headers),
			fresh =
				!last &&
				r.status === 401 &&
				/jwt expired/i.test(why) &&
				(await newPass(headers.get("Authorization")?.slice(7)));
		if (!fresh) return r;
		headers.set("Authorization", "Bearer " + fresh);
		return netFetch(url, {...o, headers}, true);
	}
	if (SIGN_OVER.test(why)) return r;
	if (r.status !== 429) return new Response(why, {status: 503});
	fullAt = Date.now();
	return notNow();
};
/* functions of schema12.sql */
const New = {
	enter: x =>
		Presence.call("enter_room", {
			p_map: x.map,
			p_n: x.n,
			p_seat: x.seat,
			p_solo: x.solo,
			p_name: x.name,
			p_color: x.color
		}),
	tick: x =>
		Presence.call("tick", {
			p_room: x.room,
			p_rev: x.rev,
			p_msg: x.msg,
			p_gift: x.gift,
			p_phase: x.phase ?? null,
			p_subject: x.subject ?? null,
			p_ago: x.ago ?? null,
			p_left: x.left ?? null,
			p_solo: x.solo ?? null,
			p_name: x.name,
			p_color: x.color,
			p_music: x.music,
			p_scope: x.scope || null
		}),
	counts: () => Presence.call("room_counts"),
	card: tok => Presence.call("seat_card", {p_tok: tok}),
	gift: tok => Presence.call("gift_to", {p_tok: tok}),
	ask: tok => Presence.call("friend_by", {p_tok: tok}),
	/* by the message, by the number of the person in this room, or by the @ID */
	block: r =>
		r.id
			? Presence.call("block_by", {p_tok: null, p_msg: r.id})
			: r.t
				? Presence.call("block_by", {p_tok: r.t, p_msg: null})
				: Presence.call("block_user", {p_handle: r.handle})
};
/* the same answers from a database without schema12.sql */
const Old = {
	music: null,
	rows: async room =>
		Presence.ok(
			await Presence.sb
				.from("seat_claims")
				.select("*")
				.eq("room_id", room)
				.gt("updated_at", new Date(Date.now() - 90e3).toISOString())
		) || [],
	async enter(x) {
		let room = x.same || null,
			note;
		if (!room && x.n) {
			const r = await Presence.call("join_room_n", {p_map: x.map, p_n: x.n});
			if (String(r).startsWith(x.map + "-")) room = r;
			else note = r === "full" ? "full" : "too_far";
		}
		if (!room) room = await Presence.call("join_room", {p_map: x.map});
		if (!String(room).startsWith(x.map + "-")) return {res: room};
		const out = {res: "ok", room, n: +room.split("-")[1], note};
		if (x.seat == null) return out;
		const lay = SEATS,
			from = lay[x.seat];
		let i = x.seat;
		for (let k = 0; k < 4 && i != null; k++) {
			const r = await Presence.call("claim_seat", {
				p_room: room,
				p_seat: i,
				p_solo: !!x.solo,
				p_name: x.name,
				p_color: x.color
			});
			if (r === "ok" || r === "ok_solo") return {...out, seat: i, solo: r === "ok_solo", moved: i !== x.seat};
			if (r !== "taken" && r !== "blocked") break;
			/* the next free one: same kind of seat first, then the nearest number */
			const shut = new Set([i]);
			let n = 0;
			for (const c of await this.rows(room)) {
				if (c.user_id === Presence.uid) continue;
				n++;
				shut.add(c.seat);
				if (c.solo) for (const j of lay[c.seat]?.nb || []) shut.add(j);
			}
			i = [...lay.keys()]
				.filter(j => !shut.has(j))
				.sort(
					(a, b) =>
						(lay[a].zone !== from?.zone) - (lay[b].zone !== from?.zone) ||
						Math.abs(a - x.seat) - Math.abs(b - x.seat)
				)[0];
			out.shut = n < lay.length; /* chairs are empty, but beside a solo card */
		}
		return out;
	},
	async tick(x) {
		const out = {res: "ok", old: true};
		if (!x.room) {
			if (Presence.fails) await this.counts(); /* is the connection back? Only an answer can tell */
			return out;
		}
		if (x.phase) {
			const r = await Presence.call("heartbeat", {
				p_phase: {exam: "focus", paused: "break", wait: "idle"}[x.phase] || x.phase,
				p_subject: x.subject || "",
				p_since:
					x.phase === "focus" || x.phase === "exam" ? new Date(Date.now() - x.ago * 1e3).toISOString() : null,
				p_solo: !!x.solo,
				p_name: x.name,
				p_color: x.color
			});
			if (r === "no_seat") out.res = r;
			if (x.music !== this.music) {
				this.music = x.music;
				Presence.call("set_music", {p_station: x.music}).catch(() => {});
			}
		}
		const rows = await this.rows(x.room),
			me = rows.find(r => r.user_id === Presence.uid);
		if (me) {
			out.seat = me.seat;
			out.solo = !!me.solo;
		} else out.res = "no_seat";
		out.all = true;
		out.people = rows
			.filter(r => r !== me)
			.map(r => ({
				t: r.user_id,
				seat: r.seat,
				name: r.name,
				color: r.color,
				phase: r.phase,
				subject: r.subject,
				solo: r.solo,
				friend: Friends.ids.has(r.user_id),
				since: r.since ? Date.parse(r.since) : 0,
				more: {
					music: r.music,
					dream: r.dream,
					streak: null /* not shown for others, also when an older app still sends it */,
					hours: r.hours != null ? +r.hours : null,
					nsess: r.nsess
				}
			}));
		out.seats = out.people.map(p => p.seat);
		if (x.msg != null && me)
			out.chat = ((await Presence.call("room_messages_since", {p_room: x.room, p_after: x.msg})) || [])
				.slice()
				.reverse();
		return out;
	},
	async counts() {
		const maps = {},
			rooms = {};
		for (const r of Presence.ok(
			await Presence.sb
				.from("seat_claims")
				.select("room_id")
				.gt("updated_at", new Date(Date.now() - 90e3).toISOString())
		) || []) {
			const m = String(r.room_id).split("-")[0];
			maps[m] = (maps[m] || 0) + 1;
			rooms[r.room_id] = (rooms[r.room_id] || 0) + 1;
		}
		return {maps, rooms, today: {}};
	},
	card: async uid => ({handle: await Presence.call("handle_of", {p_user: uid})}),
	gift: uid => Presence.call("send_gift", {p_user: uid}),
	ask: uid => Presence.call("request_friend", {p_handle: Presence.cards.get(uid)?.d.handle || ""}),
	block: r => Presence.call("block_user", {p_handle: r.handle})
};
