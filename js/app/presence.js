/* Presence: the own seat on the server and the people of the room, and what is said when the line is gone (Net). */
/* ---- links: written by tools/fmt.mjs ---- */
import {CFG, New, Old, SUPABASE_JS, SignIn, netEnd, netFetch} from "./net.js";
import {I18N} from "./words.js";
import {$, Float, dayKey, esc, firstPaint} from "./base.js";
import {store} from "./store.js";
import {P, indoors, now, saveP, setPlace, t} from "./prefs.js";
import {ROOMS, seatName} from "./seats.js";
import {EV_KNOWN, News, Rec, outId, timed, track, track1} from "./records.js";
import {PAUSE_MAX, S, askHold, focusMs, goalMs, hasEnd} from "./clock.js";
import {Toast, msg} from "./toast.js";
import {Shared} from "./together.js";
import {myPhase, pipOpen} from "./todo.js";
import {plain} from "./calm.js";
import {Ambient, Boost, Clock} from "./seating.js";
import {closeCard, setSel} from "./room.js";
import {Music} from "./music.js";
import {setProfFor} from "./panel.js";
import {Chat} from "./chat.js";
import {Friends} from "./friends.js";
import {Groups} from "./groups.js";
import {Circle} from "./circle.js";
import {Visit} from "./visit.js";
import {Safe} from "./safe.js";
import {Lock} from "./lock.js";
import {Move, Wipe, isKey} from "./move.js";
import {changed, changedFar, myStats, renderProf} from "./profile.js";
import {Map3D} from "./map3d.js";
import {sendFb} from "./coach.js";
export {Presence, Net};
/* ---- end of links ---- */
const Presence = {
	peers: new Map() /* people of the room by seat number (between tabs: by the id of the tab) */,
	ch: null,
	cfg: !!(CFG.supabaseUrl && CFG.supabaseKey),
	lost: false /* the server cannot be reached, or there is none: the app goes on with this device alone and says so (Net) */,
	lostAt: 0,
	busyNet: false /* it asks us to wait (too many new students from one address) */,
	signed: false /* the server knows us */,
	/* everything that needs the server right now asks this one */
	get online() {
		return this.signed && !this.lost;
	},
	/* the account went to another phone (schema13.sql says 'moved'): no more calls from here. For the rest of the app that is like no connection: what this device
	   has goes on, the timer too, and Net says why */
	left: store.get("wiped", 0) > 0,
	/* the same, because the student deleted everything on the server (Wipe): remembered, so that no new account is made until the student asks for one */
	wiped: store.get("wiped", 0) > 0,
	moveOn() {
		if (this.left) return;
		this.left = this.lost = true;
		this.lostAt = now();
		this.seat0 = -1;
		this.held = false;
		this.room = null;
		this.cnt = {};
		this.rc = {};
		this.drop();
		/* 見せない was said here and the server has not heard it: the home has gone along, and only the new phone can close it */
		if (Visit.late && !this.wiped) msg("vsLeft");
		Visit.shut();
		Net.render();
		Safe.card();
		Wipe.fresh();
		changed();
	},
	/* what belongs to the account goes from this device; records, name and looks stay. mine: the sign-in, too (when another window has deleted everything it sees to that, and may be somebody new already) */
	async forget(mine = true) {
		if (mine) {
			await this.sb?.auth.signOut({scope: "local"}).catch(() => {});
			SignIn.now = {};
			try {
				for (const k of Object.keys(localStorage)) if (isKey(k)) localStorage.removeItem(k);
			} catch (e) {}
		}
		for (const [k, v] of [
			["handle", ""],
			["inviter", null],
			["giftSeen", 0],
			["linkkey", null]
		])
			store.set(k, v);
		Object.assign(Friends, {
			handle: "",
			invited: 0,
			list: [],
			ids: new Set(),
			ready: false,
			req: null,
			at: -1e9
		});
		Object.assign(Groups, {list: null, view: 0, detail: null, mode: "", found: null});
		Object.assign(Safe, {uid: "", st: null, at: -1e9});
		Circle.forget();
		Visit.forget();
		Chat.under = false;
		Chat.reset();
		this.cards.clear();
		$("frDot").hidden = true;
		this.signed = false;
		this.uid = null;
	},
	/* go on here as a new person: a new account, what this device has stays. When another window has begun anew already, its new account is the one of this window, too, and stays as it is */
	async anew() {
		if (this.hand) return;
		this.hand = true;
		Net.render();
		if (!this.wiped || store.get("wiped", 0)) await this.forget();
		store.set("wiped", 0);
		store.set("wiping", "");
		this.left = this.wiped = false;
		this.fails = 0;
		this.profSent = "";
		await this.step();
		this.hand = false;
		Net.render();
	},
	get trying() {
		return this.lost && (this.busy || this.hand);
	},
	hand: false /* the student has asked for a try */,
	sb: null,
	uid: null,
	old: false /* the database has no schema12.sql */,
	oldAt: -1e9 /* when it was asked last */,
	room: null /* the room the server has let us into, for example "cafe-1" */,
	seat0: -1 /* the seat the server keeps for us */,
	held: false /* this page has asked for a seat and not given it back: only such a seat is given back from here */,
	rev: 0,
	offset: null /* server clock minus the clock of this device */,
	timed: false /* the server told its time (schema12.sql): what everybody starts together goes by it */,
	away: false /* the same account is in use on another screen: wait for the student's tap */,
	limited: 0,
	toward: null /* {map, n}: the copy of a room the app has chosen because people are there */,
	cnt: {},
	rc: {},
	day: "",
	days: {},
	cntTown: false /* read while the town was shown: numbers read in a room are read again there */,
	waits: 0 /* how many wait for the next shared start, in the whole town */,
	/* how many studied in each place today; yesterday's numbers are gone at four in the morning */
	get today() {
		return this.day === dayKey(now()) ? this.days : {};
	},
	nick: null /* the name the others see while a new one is being typed */,
	name() {
		return plain(this.nick ?? P.nick) || t("defName");
	},
	me() {
		return {
			id: P.id,
			name: this.name(),
			color: P.color,
			seat: P.seat,
			solo: P.solo,
			phase: myPhase(),
			task: plain(S.subjName),
			since: S.phase !== "idle" && S.phase !== "break" ? S.start : 0,
			ts: now()
		};
	},
	init() {
		setInterval(() => {
			if (document.hidden && !pipOpen()) return;
			if (!this.cfg) {
				if (P.city) this.counts();
				this.push();
				for (const [k, v] of this.peers) if (now() - v.ts > 45e3) this.peers.delete(k);
			}
			Ambient.step();
			changedFar();
		}, 15e3);
		if (this.cfg && this.left) {
			this.lost = true;
			this.lostAt = now();
			Net.render();
		}
		if (!this.cfg) {
			this.lost = true;
			this.lostAt = now();
			this.local();
			addEventListener("pagehide", () => {
				try {
					this.ch?.postMessage({id: P.id, bye: 1});
				} catch (e) {}
			});
			Net.render();
			return;
		}
		setInterval(() => this.beat(), 1e3);
		setInterval(() => (document.hidden && !pipOpen()) || this.flush(), 60e3);
		addEventListener("online", () => this.wakeUp());
		addEventListener("offline", () => this.bad({offline: 1}));
		addEventListener("pageshow", e => {
			if (e.persisted) this.wakeUp();
		});
		this.beat();
	},
	local() {
		try {
			this.ch?.close();
		} catch (e) {}
		try {
			this.ch = new BroadcastChannel("focusfamily-" + P.map + "-1");
			this.ch.onmessage = e => {
				const d = e.data || {};
				if (d.bye) this.peers.delete(d.id);
				else if (d.id && d.id !== P.id) {
					const fresh = !this.peers.has(d.id);
					this.peers.set(d.id, d);
					if (fresh) this.push();
				}
				changedFar();
			};
		} catch (e) {
			this.ch = null;
		}
		this.push();
	},
	/* ---------- requests ---------- */
	ok({data, error}) {
		if (error) throw error;
		return data;
	},
	/* requests outside the rounds: one that got no answer at all lets the next round find out whether the connection is gone */
	heard(r) {
		if (r?.error && !r.status) this.push(0);
		return r;
	},
	async call(name, args) {
		return this.ok(await this.sb.rpc(name, args || {}));
	},
	/* one step of the talk with the server; a database without the new functions is recognised by its one clear answer. It is asked again every 30 minutes, and
	   when the older answer does not know the own seat: a page that stays open notices the new functions by itself */
	async api(k, x) {
		if (this.old && k === "tick" && performance.now() - this.oldAt > 1800e3) this.old = false;
		if (!this.old)
			try {
				return await New[k](x);
			} catch (e) {
				if (e.code !== "PGRST202") throw e;
				this.old = true;
				this.oldAt = performance.now();
			}
		const a = await Old[k](x);
		if (k === "tick" && a.res === "no_seat" && this.seat0 >= 0 && performance.now() - this.oldAt > 60e3) {
			this.oldAt = -1e9;
			return this.api(k, {...x, rev: 0});
		}
		return a;
	},
	async connect() {
		if (!this.sb) {
			/* the page shows first; the client is only for a configured server */
			await firstPaint;
			const {createClient} = await netEnd(import(SUPABASE_JS + (this.fails ? "?again=" + this.fails : "")));
			this.sb = createClient(CFG.supabaseUrl, CFG.supabaseKey, {
				auth: {persistSession: true, autoRefreshToken: true, storage: SignIn},
				global: {fetch: netFetch}
			});
		}
		let {session} = this.ok(await this.sb.auth.getSession());
		if (await Wipe.over(session)) return;
		if (!session) session = this.ok(await this.sb.auth.signInAnonymously()).session;
		this.uid = session.user.id;
		this.signed = true;
	},
	/* ---------- when to talk ---------- */
	fails: 0,
	busy: false,
	lastAt: -1e9,
	triedAt: -1e9,
	tickAt: -1e9,
	cntAt: -1e9,
	okAt: 0,
	dueAt: 0,
	waitMs: 0,
	pushT: 0,
	asked: "",
	touchAt: 0,
	/* pauses between two calls. Chat open: 6 s, 10 s when no line has come for a minute. Behind the dim screen 80 s (the phone's radio may sleep, and a friend who
	   studies with a dim screen stays among the readers of written words, which takes a sign of life every 90 s). 60 s while a session or a break runs or nobody has
	   touched the screen for 3 minutes. Else 20 s, or 30 s when nobody else is in the room. In the town 60 s for the numbers on the buildings */
	every() {
		if (!this.want() || this.away) return 60e3;
		const still = performance.now() - this.touchAt;
		if (Shared.cheering()) return 10e3;
		if (Chat.open && Chat.usable() && still < 120e3)
			return performance.now() - Chat.liveAt < 60e3 ? 6e3 : 10e3;
		if (!$("sleep").hidden) return this.old ? 60e3 : 80e3;
		return S.phase !== "idle" || still > 180e3 ? 60e3 : this.peers.size ? 20e3 : 30e3;
	},
	beat() {
		if ((document.hidden && !pipOpen()) || !this.cfg || this.left) return;
		this.expire();
		const k = this.key();
		if (k !== this.asked) {
			/* a session started here: this screen is the one in use */
			if (this.away && ["focus", "exam"].includes(S.phase) && this.asked.startsWith('["idle"'))
				this.away = false;
			this.asked = k;
			/* a shared session starts and ends for everybody in the same second: the news of it are spread over some seconds */
			this.push(Shared.crowd() ? 300 + Math.random() * 6e3 : 300);
		}
		Wipe.line();
		const p = performance.now();
		if (this.busy) return;
		Friends.due();
		Circle.due();
		Visit.due();
		if (
			this.fails
				? p >= this.triedAt + this.waitMs
				: this.dueAt
					? p >= this.dueAt
					: p >= this.lastAt + this.every()
		)
			this.step();
	},
	/* tell the server soon (own actions). While it cannot be reached: at most one try in 5 seconds */
	push(ms = 300) {
		if (!this.cfg) {
			try {
				this.ch?.postMessage(this.me());
			} catch (e) {}
			return;
		}
		const p = performance.now();
		if (this.fails) {
			if (!this.busyNet) this.waitMs = Math.min(this.waitMs, 5e3);
			return;
		}
		this.dueAt = p + ms;
		clearTimeout(this.pushT);
		this.pushT = setTimeout(() => this.beat(), ms + 5);
	},
	/* the connection or the page is back */
	wakeUp() {
		if (this.fails) {
			if (!this.busyNet) this.waitMs = Math.min(this.waitMs, 1e3);
			this.beat();
		} else this.push(0);
	},
	/* the button 「もう一度つなぐ」: one try now. Where there is nothing to reach, or right after a try that was turned away, it takes a moment before it answers */
	async retry() {
		if (this.hand || this.online || this.left) return this.online;
		this.hand = true;
		Net.render();
		if (!this.cfg) await new Promise(r => setTimeout(r, 600));
		else {
			const rest = this.busy ? 0 : this.triedAt + (this.busyNet ? 5e3 : 600) - performance.now();
			if (rest > 0) await new Promise(r => setTimeout(r, rest));
			if (this.lost) await this.step();
		}
		this.hand = false;
		Net.render();
		return this.online;
	},
	/* the page is about to be hidden: only news that is not told yet */
	hide() {
		if (!this.cfg) {
			this.push();
			return;
		}
		if (pipOpen() || this.busy || this.fails || this.left) return;
		if (this.dueAt || this.key() !== this.asked) {
			this.asked = this.key();
			this.step();
		}
		this.flush();
	},
	show() {
		if (!this.cfg) this.push();
		else this.wakeUp();
	},
	/* one round with the server; whoever asks while one is running waits for that one */
	round: null,
	step() {
		if (this.left) return Promise.resolve();
		if (!this.busy) this.round = this.go();
		return this.round;
	},
	async go() {
		this.busy = true;
		this.dueAt = 0;
		this.triedAt = performance.now();
		let again = false;
		try {
			const first = !this.signed,
				no = this.sb?.auth.lastRefreshFailure;
			/* a "no" to the wish for a new pass is remembered by the library for a minute, by the clock of this device: when that has been set back since, the minute would last for hours */
			if (no?.expiresAt > Date.now() + 60e3) this.sb.auth.lastRefreshFailure = null;
			if (this.lost) Net.render();
			if (first) await this.connect();
			if (this.left) return;
			await Move.resume();
			await Chat.sendAge();
			await Chat.sendOff();
			await Safe.hello();
			Lock.tell();
			await Circle.hello();
			await Chat.sendBlocks();
			if (!this.left) again = await this.sync();
			if (this.left) return;
			const p = performance.now();
			/* in a room only for the line about today */
			if (
				P.city ? p - this.cntAt > 55e3 || !this.cntTown : !this.old && this.want() && p - this.cntAt > 900e3
			)
				await this.readCounts();
			this.lastAt = performance.now();
			this.good();
			if (first) {
				this.flush();
				Chat.render();
				changed();
			}
			if (first) {
				Friends.ready ? Friends.refresh(true) : Friends.init();
				News.get();
			}
		} catch (e) {
			this.bad(e);
		} finally {
			this.busy = false;
			if (this.lost) Net.render();
		}
		if (this.fails || this.left) return;
		if (again) this.push(50);
		if (document.hidden && (this.dueAt || this.key() !== this.asked)) {
			this.asked = this.key();
			this.step();
		}
	},
	good() {
		const back = this.lost;
		this.fails = 0;
		this.lost = this.busyNet = false;
		if (!back) return;
		track("reconnect", {min: Math.round((now() - this.lostAt) / 60e3)});
		this.cntAt = Friends.at = -1e9;
		this.flush();
		this.push(0);
		Net.render();
		changed();
	},
	/* pauses between tries grow: 5 s, 15 s, 60 s; never all devices of a class at the same moment. One lost answer says nothing yet, except before the first one */
	bad(e) {
		/* asked for a new pass, it says so only in words (netFetch) */
		const full = e?.status === 429 || /rate.limit/i.test(`${e?.code} ${e?.message}`);
		if (!e?.offline) console.warn("server not reached", e?.message || e);
		if (!this.fails || !(e?.offline || this.hand))
			this.fails++; /* pressing the button does not make the pauses longer */
		this.busyNet = full;
		this.waitMs = ([5e3, 15e3][this.fails - 1] || 60e3) * (1 + Math.random() * 0.3);
		if (full) this.waitMs = 60e3 * (1 + Math.random());
		if (!this.lost && !full && !e?.offline && this.lastAt > 0 && this.fails < 2 && navigator.onLine) return;
		if (!this.lost) {
			if (navigator.onLine && !e?.offline) track1("online_fail", {code: e?.status || 0});
			this.lost = true;
			this.lostAt = now();
			/* nobody can be counted from here now */
			this.cnt = {};
			this.rc = {};
			changed();
		}
		Net.render();
	},
	/* ---------- where we are ---------- */
	/* the place this screen shows; in the town and at home only while a session keeps the seat */
	want() {
		return indoors() || (P.seat >= 0 && S.phase !== "idle") ? P.map : null;
	},
	/* what is running now, as lengths in seconds: the server counts with its own clock */
	state() {
		if (askHold) return {};
		const s = ms => Math.max(0, Math.round(ms / 1e3)),
			T = now(),
			subject = plain(S.subjName).slice(0, 16),
			b = S.blocks?.[S.i];
		if (S.phase === "focus")
			return {
				phase: "focus",
				subject,
				ago: s(focusMs()),
				left: hasEnd() ? s(goalMs() - focusMs()) : null
			};
		if (S.phase === "paused")
			return {phase: "paused", subject, ago: s(T - S.pauseAt), left: s(PAUSE_MAX - (T - S.pauseAt))};
		if (S.phase === "break") return {phase: "break", subject, ago: null, left: s(S.breakEnd - T)};
		if (S.phase === "exam" && b)
			return {
				phase: b.brk ? "break" : "exam",
				subject,
				ago: s(T - S.bStart),
				left: s(S.blocks.slice(S.i).reduce((a, x) => a + x.min * 60e3, S.bStart - T))
			};
		if (S.due) return {phase: "wait", subject: "", ago: null, left: s(Shared.left())};
		return {phase: "idle", subject: "", ago: null, left: null};
	},
	/* everything others can see: when it changes, the server is told at once */
	key() {
		return JSON.stringify([
			S.phase,
			...(S.phase === "idle"
				? [S.due || 0]
				: [S.i, S.seg, S.pauseAt, S.breakEnd, S.bStart, S.mode, S.custom, S.subjName, askHold]),
			P.seat,
			!!P.solo,
			P.map,
			!!P.city,
			!!P.mine,
			this.name(),
			P.color,
			Music.station(Music.here())
		]);
	},
	redo: 0,
	noSeatAt: -1e9,
	gone: false,
	/* brings the server in line with this screen, then reads the news. true: something moved meanwhile, go round once more */
	async sync() {
		const map = this.want();
		for (let i = 0; i < 2; i++) {
			if ((this.held || this.seat0 >= 0) && (P.seat < 0 || !map) && !this.away) {
				await this.call("leave_seat");
				this.seat0 = -1;
				this.held = false;
			}
			const inRoom = map && this.room?.startsWith(map + "-");
			/* the session that went on without a chair is over: asked for at once */
			if (this.gone && S.phase === "idle") this.noSeatAt = -1e9;
			if (map && !this.away && Date.now() > this.limited) {
				const seatOff = P.seat >= 0 && P.seat !== this.seat0 && performance.now() - this.noSeatAt > 55e3;
				if (!inRoom || seatOff) {
					if (!(await this.enter(map, inRoom))) return true;
					continue;
				}
			}
			break;
		}
		return this.tick(map);
	},
	async enter(map, same) {
		const seat = P.seat,
			solo = !!P.solo,
			to = this.toward?.map === map ? this.toward.n : 0,
			pick = to || (P.roomPick || {})[map] || null;
		if (seat >= 0) this.held = true; /* also when the answer gets lost */
		const a = await this.api("enter", {
			map,
			same: same ? this.room : null,
			n: pick,
			seat: seat >= 0 ? seat : null,
			solo: seat >= 0 && solo,
			name: this.name(),
			color: P.color
		});
		this.toward = null;
		if (a.res === "not_signed_in") {
			this.signed = false;
			throw new Error(a.res);
		}
		/* a session of the same account runs on another screen: walking in here leaves its seat alone */
		if (a.res === "elsewhere") {
			this.stepBack();
			return true;
		}
		if (a.res !== "ok") {
			this.limited = Date.now() + (a.res === "limit" ? 5 : 60) * 60e3;
			this.room = null;
			this.seat0 = -1;
			this.drop();
			if (a.res === "limit") msg("m_moveLimit");
			return true;
		}
		const other = same && this.room !== a.room;
		if (this.room !== a.room) {
			this.drop();
			Chat.reset();
		}
		this.room = a.room;
		this.rev = 0;
		if (this.seat0 < 0) this.profSent = "";
		this.seat0 = a.seat ?? -1;
		if (seat >= 0) this.held = this.seat0 >= 0;
		if (this.want() !== map || P.seat !== seat) return false; /* the student has walked on meanwhile */
		if (a.note && pick && !to) {
			P.roomPick[map] = 0;
			saveP();
			msg(a.note === "full" ? "rmFull" : "rmAuto");
		}
		if (seat < 0) return true;
		if (this.seat0 < 0) {
			/* no chair is left: a running session goes on without one, and it is asked for again every minute */
			this.noSeatAt = performance.now();
			if (S.phase === "idle") {
				setPlace({seat: -1});
				/* after a session that went on without a chair: that message waits until the reward card is closed */
				if (!this.gone) msg(a.shut ? "m_noChairSolo" : "m_full");
				changed();
			} else if (!this.gone) msg("m_seatGoneOn");
			this.gone = true;
			return true;
		}
		if (this.gone) Toast.drop("m_seat");
		this.gone = false;
		if (this.seat0 !== seat) {
			const eye = Map3D.eyeOn;
			setPlace({seat: setSel(this.seat0)});
			setProfFor(-1);
			const on = S.phase !== "idle" && S.phase !== "break";
			if (other) msg("m_roomMoved");
			else if (!this.auto) msg(on ? "m_seatMovedOn" : "m_seatMoved");
			else if (!on) msg("m_sat", {s: seatName(P.seat)}); /* the app had chosen the seat, not the student */
			if (eye) {
				Map3D.setEye?.(false);
				Map3D.setEye?.(true);
			} else Map3D.focus?.(P.seat);
		} else if (other) msg("m_roomMoved");
		if (solo && P.solo && !a.solo) {
			setPlace({solo: false});
			if (this.seat0 === seat) msg("m_soloNo");
		}
		changed();
		await this.sendProfile().catch(() => {});
		return true;
	},
	async tick(map) {
		const inRoom = map && !this.away && this.room?.startsWith(map + "-"),
			seat = P.seat,
			own = inRoom && seat >= 0 && seat === this.seat0,
			st = own ? this.state() : {},
			solo = own ? !!P.solo : null,
			from = performance.now(),
			satN = this.satN;
		/* in the town the numbers matter; gifts and requests every second time. After a call without an answer always: only an answer shows that the connection is back */
		if (
			!inRoom &&
			!this.fails &&
			!this.lost &&
			performance.now() - this.tickAt < 110e3 &&
			this.offset != null
		) {
			if (!map) this.drop();
			return false;
		}
		const a = await this.api("tick", {
			room: inRoom ? this.room : null,
			rev: this.rev,
			msg: own && Chat.wanted() ? (Chat.anew ? 0 : Chat.last) : null,
			scope: own && Chat.open && Chat.usable(),
			gift: store.get("giftSeen", 0),
			...st,
			solo,
			name: this.name(),
			color: P.color,
			music: Music.station(Music.here())
		});
		if (a.res === "not_signed_in") {
			this.signed = false;
			throw new Error(a.res);
		}
		this.tickAt = performance.now();
		if (a.moved) {
			this.moveOn();
			return false;
		}
		if (Safe.on && !!a.ban !== !!Safe.ban()) Safe.read().catch(() => {});
		if (a.now) {
			const off = a.now - Date.now() + (performance.now() - from) / 2;
			Clock.news(off);
			this.offset = off;
			this.srv0 = a.now + (performance.now() - from) / 2 - performance.now();
			this.timed = true;
		} else {
			this.offset = 0;
			this.timed = false;
		}
		if (!a.old) Friends.news(a);
		if (this.want() !== map || satN !== this.satN)
			return true; /* the student has sat down meanwhile: this answer is about the time before */
		if (!inRoom) {
			this.drop();
			return false;
		}
		if (a.res === "no_room") {
			this.room = null;
			this.seat0 = -1;
			return this.once();
		}
		/* the seat was changed on another screen of the same account */
		const seat1 = a.seat ?? -1;
		if (a.res === "elsewhere" && seat1 < 0 && P.seat >= 0 && S.phase !== "idle") {
			/* the other screen only stands in a room: the session here takes its seat again */
			this.room = null;
			this.seat0 = -1;
			return this.once();
		}
		if (a.res === "elsewhere" || (seat1 >= 0 && seat1 !== this.seat0)) {
			this.stepBack();
			return false;
		}
		this.apply(a);
		if (P.seat === seat) Chat.take(a.chat, a.scope, from);
		if (seat1 < 0 && this.seat0 >= 0) {
			this.seat0 = -1;
			if (P.seat >= 0) return this.once();
		}
		if (own && solo && !a.solo && P.solo && P.seat === seat) {
			setPlace({solo: false});
			msg("m_soloNo");
			changed();
		}
		changedFar();
		if (P.seat !== seat) return true;
		if (a.seats?.some(s => !this.peers.has(s)) && this.rev) {
			this.rev = 0;
			return this.once();
		}
		this.redo = 0;
		return false;
	},
	/* the same account is in use on another screen: this one waits for the student's tap */
	stepBack() {
		this.away = true;
		this.held = false;
		this.room = null;
		this.seat0 = -1;
		this.drop();
		if (S.phase === "idle") {
			/* not kept: the other screen can be a tab of this browser, which shares what is saved and sits on that chair */
			setPlace({seat: setSel(-1)}, {keep: false});
			Map3D.setEye?.(false);
		}
		msg(P.seat < 0 ? "m_elsewhere" : "m_elsewhere2");
		changed();
	},
	/* going round again is meant for a single correction, not for a loop */
	once() {
		return ++this.redo < 4;
	},
	/* ---------- the people of the room ---------- */
	/* somebody who is blocked, by either side: only that the seat is taken */
	veil: seat => ({
		id: "h" + seat,
		seat,
		hidden: true,
		name: "",
		color: "",
		phase: "idle",
		task: "",
		since: 0,
		until: 0
	}),
	UI: {exam: "focus", paused: "break", wait: "idle"},
	apply(a) {
		const was = [...this.peers.values()],
			T = Date.now(),
			/* the same moment read twice differs by the time the answers were on their way: that is no change */
			at = (x, k, id) => {
				const y = x ? Math.round(x - this.offset) : 0,
					o = was.find(p => p.id === id)?.[k];
				return o && Math.abs(o - y) < 5e3 ? o : y;
			};
		if (a.all) this.peers.clear();
		for (const p of a.people || [])
			this.peers.set(
				p.seat,
				p.hidden || Chat.isShut(p.t)
					? this.veil(p.seat)
					: {
							id: p.t,
							name: p.name || "",
							color: p.color,
							seat: p.seat,
							solo: !!p.solo,
							phase: this.UI[p.phase] || p.phase,
							act: p.phase,
							task: p.subject || "",
							friend: !!p.friend,
							since: at(p.since, "since", p.t),
							until: at(p.until, "until", p.t),
							...(p.more || {})
						}
			);
		const taken = new Set(a.seats || []);
		for (const s of this.peers.keys()) if (!taken.has(s)) this.peers.delete(s);
		for (const p of this.peers.values()) p.ts = T;
		this.rev = a.rev || 0;
		this.okAt = T;
		Boost.news(was);
	},
	drop() {
		if (!this.peers.size) return;
		Boost.settle();
		this.peers.clear();
		this.rev = 0;
	},
	fresh() {
		return Date.now() - this.okAt < 150e3;
	},
	/* how many people are there is not known: in other places as soon as the connection is gone, in the own room after 4 minutes */
	blind(room) {
		return this.lost && (!room || (this.cfg ? now() - this.lostAt > 240e3 : !this.peers.size));
	},
	/* between two calls people stand up by their own planned end (+2 min); without a connection those who sent no plan leave after a while */
	expire() {
		if (!this.peers.size || (!this.fresh() && !this.lost)) return;
		const T = Date.now();
		let n = 0;
		for (const [k, p] of this.peers)
			if (p.until ? T > p.until + 120e3 : T - p.ts > 240e3) {
				this.peers.delete(k);
				n++;
			}
		if (n) changedFar();
	},
	/* the rest of a profile card is read when the card is opened, and again after 2 minutes */
	cards: new Map(),
	card(p) {
		const c = this.cards.get(p.id);
		if (p.hidden || (c && Date.now() - c.at < 120e3)) return c?.d || {};
		this.cards.set(p.id, {at: Date.now(), d: c?.d || {}});
		this.api("card", p.id).then(
			d => {
				this.cards.set(p.id, {at: Date.now(), d: d ? {handle: d.handle, ...(this.old ? {} : d)} : {}});
				renderProf();
			},
			() => this.cards.delete(p.id)
		);
		return c?.d || {};
	},
	/* ---------- called by the rest of the app: this screen first, the server afterwards ---------- */
	auto: false,
	satN: 0,
	seat(auto) {
		this.satN++;
		this.auto = !!auto;
		this.away = false;
		this.limited = 0;
		this.noSeatAt = -1e9;
		this.gone = false;
		this.push(0);
	},
	leave() {
		this.push();
	},
	move() {
		this.drop();
		Chat.reset?.();
		this.away = false;
		this.limited = 0;
		this.gone = false;
		this.room = null;
		this.rev = 0;
		if (this.cfg) this.push(0);
		else this.local();
	},
	profSent: "",
	profile() {
		if (this.online) this.sendProfile().catch(() => {});
	},
	async sendProfile() {
		if (this.seat0 < 0) return;
		const st = myStats(),
			a = {
				/* only a database that shows it to friends and group members alone gets it (schema13.sql) */
				p_dream: Safe.on ? plain(P.dream).slice(0, 30) : "",
				p_streak: 0 /* the rhythm of the days is nobody else's business; the server still asks for the field */,
				/* the totals only when the student shows them, and the server (schema14.sql) gives them to friends alone */
				p_hours: Circle.on && Circle.me?.totals ? st.hours : 0,
				p_sessions: Circle.on && Circle.me?.totals ? st.sess : 0
			},
			k = JSON.stringify([this.room, a]);
		if (k === this.profSent) return;
		await this.call("set_profile", a);
		this.profSent = k;
	},
	counts() {
		if (this.cfg) {
			this.push(0);
			return;
		}
		const c = Object.fromEntries(ROOMS.map(r => [r, 0]));
		c[P.map] = this.peers.size + (P.seat >= 0 ? 1 : 0);
		this.cnt = c;
	},
	async readCounts() {
		const a = (await this.api("counts")) || {};
		this.cntAt = performance.now();
		this.cnt = {...Object.fromEntries(ROOMS.map(r => [r, 0])), ...(a.maps || {})};
		this.rc = a.rooms || {};
		this.cntTown = P.city;
		this.day = dayKey(now());
		this.days = a.today || {};
		this.waits = a.wait || 0;
		changedFar();
	},
	/* records: kept locally first, sent when online (offline-safe outbox) */
	upload(o) {
		const q = store.get("outbox", []);
		if (!q.some(x => outId(x) === o.id)) q.push(o.id);
		store.set("outbox", q);
		this.flush();
	},
	/* a sent record was corrected or deleted here: the server deletes it (delete_session, schema14.sql) and gets the corrected one again under the same id.
	   The ids wait in "sessdel" until there is a connection and the database has the function */
	unsend(id, later) {
		const out = store.get("outbox", []),
			waits = out.some(x => outId(x) === id),
			q = store.get("sessdel", []);
		/* not sent yet: what is sent is read from the records at that moment, also when a tab with an older version has put the whole record there */
		if (out.some(x => x?.id === id))
			store.set(
				"outbox",
				out.map(x => (outId(x) === id ? id : x))
			);
		if ((!waits || this.flushing) && !q.includes(id)) store.set("sessdel", [...q, id]);
		if (!later) this.flush();
	},
	/* a deleted record is back */
	resend(o) {
		const q = store.get("sessdel", []);
		if (q.includes(o.id) && !this.flushing)
			store.set(
				"sessdel",
				q.filter(x => x !== o.id)
			);
		else this.upload(o);
	},
	noDel: -1e9 /* when the database last did not know the function */,
	async flushGone() {
		if (Rec.undo || performance.now() - this.noDel < 1800e3) return;
		for (const id of store.get("sessdel", []).slice(0, 50)) {
			const {error} = await this.sb.rpc("delete_session", {p_id: id});
			if (error) {
				if (error.code === "PGRST202") this.noDel = performance.now();
				return;
			}
			store.set(
				"sessdel",
				store.get("sessdel", []).filter(x => x !== id)
			);
			const o = timed.find(s => s.id === id),
				out = store.get("outbox", []);
			if (o && !out.some(x => outId(x) === id)) store.set("outbox", [...out, id]);
		}
	},
	flushing: false,
	async flush() {
		if (!this.online || this.lost || this.flushing) return;
		this.flushing = true;
		try {
			/* on the first visit the numbers wait until the line under the character card has been there to read (ccData) */
			const ev = P.avatar ? store.get("evq", []).slice(0, 100) : [];
			if (ev.length) {
				const rows = ev.map(e => ({tester: P.tester || "", name: e.name, props: e.props, created_at: e.at}));
				let {error} = await this.sb.from("events").insert(rows);
				/* a row the server refuses (an event name or size it does not know) must not block every later event from this device */
				if (error && error.code === "23514") {
					const ok = rows.filter(r => EV_KNOWN.has(r.name) && r.name !== "reconnect");
					if (ok.length)
						await this.sb
							.from("events")
							.insert(ok)
							.then(
								() => {},
								() => {}
							);
					error = null;
				}
				if (!error) store.set("evq", store.get("evq", []).slice(ev.length));
			}
			let n = 0;
			for (const row of store.get("fbq", [])) {
				if (!(await sendFb(row))) break;
				n++;
			}
			if (n) store.set("fbq", store.get("fbq", []).slice(n));
			await this.flushSessions();
		} finally {
			this.flushing = false;
		}
	},
	async flushSessions() {
		await this.flushGone();
		/* what still has to be deleted there first waits */
		const wait = new Set(store.get("sessdel", [])),
			q = store
				.get("outbox", [])
				.filter(x => !wait.has(outId(x)))
				.slice(0, 100);
		if (!q.length) return;
		const by = new Map(timed.map(s => [s.id, s]));
		const rows = q
			.flatMap(x => (typeof x === "string" ? by.get(x) || [] : x))
			.map(o => ({
				id: o.id,
				started_at: new Date(o.start).toISOString(),
				ended_at: new Date(o.end).toISOString(),
				minutes: o.min,
				subject: plain(o.subjName).slice(0, 16),
				category: o.cat || "other",
				/* the memo stays on this device (privacy/ says so) */
				mode: String(o.mode ?? ""),
				pauses: o.pauses || 0,
				paused_minutes: o.pausedMin || 0,
				leaves: o.leaves || 0,
				seat: o.seat ?? null,
				exam: !!o.exam
			}));
		const {error} = !rows.length
			? {}
			: await this.sb.from("sessions").upsert(rows, {onConflict: "user_id,id", ignoreDuplicates: true});
		/* take out only what was sent: a session finished while this upload was running stays in the outbox */
		if (!error) {
			const sent = new Set(q.map(outId));
			store.set(
				"outbox",
				store.get("outbox", []).filter(o => !sent.has(outId(o)))
			);
		}
	}
};
/* what the student sees while there is no connection: a small chip beside the name of the place, and behind it one card that says what still works */
Object.assign(I18N.ja, {
	netChip: "オフライン",
	netT: "いまはつながっていません",
	netWhy: "記録はこの{dev}に保存されています。つながると、友だちやチャットが使えます。",
	netTry: "もう一度つなぐ",
	netDoing: "つないでいます…",
	netFull: "いま、こみあっています",
	netFullChip: "こみあっています",
	netFullWhy: "記録はこの{dev}に保存されています。少し待つと、自動でつながります。",
	netStill: "まだつながりません。電波のよい所で、もう一度どうぞ。",
	netOn: "つながりました",
	mvChip: "引っこしました",
	mvT: "別のスマホに引っこしました",
	mvWhy: "友だちやチャットは、新しいスマホで続きができます。ここにある記録とタイマーは、このまま使えます。",
	mvGo: "この{dev}で新しくはじめる",
	mvGoN: "新しい人として町に入ります。前の友だちは、ここには出ません。",
	wpChip: "ひとりで使用中",
	wipT: "サーバーにつないでいません",
	wipWhy: "サーバーのデータを消したので、いまはこの{dev}だけで動いています。タイマーと記録は使えます。",
	wpGoN:
		"友だちやチャットをまた使うときにおします。この{dev}にある名前と記録はそのままで、前の友だちとユーザー名は戻りません。"
});
const Net = {
	asked: false,
	was: false,
	/* the button wherever something needs the connection */
	btn: main =>
		`<button type="button" class="btn${main ? " main" : ""} net-go" data-net${Presence.trying ? " disabled" : ""}>${esc(t(Presence.trying ? "netDoing" : "netTry"))}</button>`,
	/* the one sentence where something needs the server: k is what this place says without a connection */
	why: k => t(Presence.wiped ? "wipWhy" : Presence.left ? "mvWhy" : k),
	still() {
		return `<p class="note net-still" role="status">${this.asked && !Presence.trying ? esc(t("netStill")) : ""}</p>`;
	},
	/* under the list of places: who the others are, or that nobody can know it now */
	note() {
		$("demoNote").dataset.i = Presence.blind() ? "demoNote" : "demoNoteOn";
		$("demoNote").textContent = t($("demoNote").dataset.i);
	},
	render() {
		const lost = Presence.lost;
		$("netChip").hidden = !lost;
		$("netChip").querySelector(".nt").dataset.i = Presence.wiped
			? "wpChip"
			: Presence.left
				? "mvChip"
				: Presence.busyNet
					? "netFullChip"
					: "netChip";
		{
			const x = $("netChip").querySelector(".nt");
			x.textContent = t(x.dataset.i);
			/* on a phone only the sign is seen: a dot says that more than the connection is the matter */
			$("netChip").classList.toggle("hot", x.dataset.i !== "netChip");
		}
		this.note();
		const c = $("bcard");
		if (!c.hidden && c.dataset.k === "net") {
			if (lost) this.card();
			else closeCard();
		}
		if (this.was && !lost && this.asked) msg("netOn");
		if (this.was !== lost || this.asked) {
			if (!$("friends").hidden) Friends.render();
			Chat.render();
		}
		if (!lost) this.asked = false;
		this.was = lost;
		Float.later();
	},
	/* what the last try gave, and the button */
	again() {
		if (Presence.left)
			return `<div class="net-row"><p class="note">${esc(t(Presence.wiped ? "wpGoN" : "mvGoN"))}</p><button type="button" class="btn net-go" data-anew${Presence.hand ? " disabled" : ""}>${esc(t(Presence.hand ? "netDoing" : "mvGo"))}</button></div>`;
		return `<div class="net-row">${this.still()}${this.btn(true)}</div>`;
	},
	card() {
		const c = $("bcard");
		for (const id of ["places", "drawer", "friends"]) $(id).hidden = true;
		c.className = "bcard mid";
		c.dataset.k = "net";
		c.hidden = false;
		c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><h3>${esc(t(Presence.wiped ? "wipT" : Presence.left ? "mvT" : Presence.busyNet ? "netFull" : "netT"))}</h3><p>${esc(Net.why(Presence.busyNet ? "netFullWhy" : "netWhy"))}</p>${this.again()}`;
		c.querySelector(".x").onclick = closeCard;
	}
};
$("netChip").onclick = () => {
	Net.asked = false;
	Net.card();
};
document.addEventListener("click", async e => {
	if (e.target.closest("[data-anew]")) return Presence.anew();
	if (!e.target.closest("[data-net]")) return;
	Net.asked = true;
	await Presence.retry();
});
