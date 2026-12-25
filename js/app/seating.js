/* Who sits where, sample people (見本), the clock of the server, the bonus of friends. */
/* ---- links: written by tools/fmt.mjs ---- */
import {Presence} from "./presence.js";
import {dayKey} from "./base.js";
import {COLORS, DICT, NOW, P, hash, indoors, now, setPlace} from "./prefs.js";
import {SEATS} from "./seats.js";
import {S, saveS} from "./clock.js";
import {msg} from "./toast.js";
import {edgeIn} from "./timerview.js";
import {NET_LIMIT} from "./net.js";
import {inRoom, sit} from "./room.js";
import {MC, renderAkari, saveMC} from "./shop.js";
export {Boost, Clock, Ambient, occ, blocked, seating, besideMe, autoSeat};
/* ---- end of links ---- */
/* friend bonus: every minute of focus while a friend focuses in the same room counts double. It is counted from the times of both sessions, so it also works while
   the phone is locked: S.fb is the moment up to which it is counted, S.fx the time so far in ms, S.fm the same in whole minutes */
const Boost = {
	late: null,
	/* how much of a…b at least one of these friends was focusing, in ms */
	cover(list, a, b) {
		const L = list
			.filter(p => p.friend && p.seat >= 0 && p.phase === "focus")
			.map(p => [Math.max(a, p.since || a), Math.min(b, p.end ?? (p.until || p.ts))])
			.filter(([x, y]) => y > x)
			.sort((x, y) => x[0] - y[0]);
		let n = 0,
			to = a;
		for (const [x, y] of L) {
			if (y <= to) continue;
			n += y - Math.max(x, to);
			to = y;
		}
		return n;
	},
	add(list, b) {
		const a = Math.max(S.fb || 0, S.seg || 0);
		if (!["focus", "paused"].includes(S.phase) || b <= a) return;
		S.fx = (S.fx ?? (S.fm || 0) * 60e3) + this.cover(list, a, b);
		S.fm = Math.floor(S.fx / 60e3);
		S.fb = b;
	},
	end: () => (S.phase === "paused" ? S.pauseAt : now()),
	/* before people are forgotten or a session ends: with what is known of them. A friend who sent a plan is taken to have kept to it */
	settle(at) {
		const b = at || this.end(),
			fresh = Presence.fresh(),
			a = Math.max(S.fb || 0, S.seg || 0);
		if (at && !fresh && S.phase === "focus" && Presence.online)
			this.late = {a, b, had: this.cover([...Presence.peers.values()], a, b), at: Date.now()};
		this.add([...Presence.peers.values()], b);
	},
	/* the room has just been read: who was there before, who is there now */
	news(was) {
		const here = [...Presence.peers.values()].map(p => ({...p, end: p.ts})),
			T = Date.now(),
			gone = was.map(p => ({...p, end: p.until && p.until <= T ? p.until : p.ts})),
			l = this.late;
		if (l) {
			/* the session ended before the room could be read again: add what was missed, for friends who came while this screen was off */
			this.late = null;
			const n = Math.floor((this.cover([...here, ...gone], l.a, l.b) - l.had) / 60e3);
			if (n >= 1 && T - l.at < 300e3) {
				MC.akari += n;
				saveMC();
				renderAkari();
				msg("m_boostLate", {n});
			}
		}
		if (S.phase !== "focus" && S.phase !== "paused") return;
		this.add([...here, ...gone], this.end());
		saveS();
	}
};
/* the clock of the device against performance.now(). When it jumps by more than a minute the server's clock tells whether the device slept (then the time counts)
   or the clock was changed (then the running timer is moved along, so nothing is won or lost). Until the server has answered (9 seconds at the latest) nothing
   ends. A clock is mostly changed in the settings, so a jump while the page is hidden is noticed on the return; if a session would end while the page is still
   hidden, the server is asked this one time */
const Clock = {
	d: 0,
	seen: false,
	until: 0,
	hold() {
		if (NOW != null) {
			this.seen = false;
			return false;
		}
		const p = performance.now(),
			d = Date.now() - p,
			jump = this.seen && Math.abs(d - this.d) > 60e3;
		if (document.hidden && !(jump && edgeIn() <= 0)) return p < this.until;
		this.d = d;
		this.seen = true;
		if (
			jump &&
			(S.phase !== "idle" || S.due) &&
			Presence.offset != null &&
			!Presence.old &&
			Presence.online &&
			!Presence.lost &&
			navigator.onLine
		) {
			this.until = p + NET_LIMIT + 1e3;
			Presence.tickAt = -1e9;
			Presence.push(0);
			if (document.hidden) Presence.step();
		}
		return p < this.until;
	},
	news(off) {
		const was = Presence.offset;
		this.until = 0;
		if (was == null || Math.abs(was - off) < 60e3) return;
		const by = was - off;
		Presence.okAt += by;
		for (const k of ["start", "seg", "pauseAt", "breakEnd", "bStart", "hiddenAt", "hb", "fb"])
			if (S[k]) S[k] += by;
		Presence.rev = 0;
		for (const p of Presence.peers.values()) for (const k of ["since", "until", "ts"]) if (p[k]) p[k] += by;
		if (S.phase === "idle") return;
		saveS();
		msg("m_clock");
	}
};
const Ambient = {
	people: [],
	/* 見本 people only keep a room from looking bare: three at most, one where one other student sits, none where three real students are, me included.
	   They come back when fewer than two are left, so a single person leaving does not refill the room. They are pale, carry their sign and are in no number (who) */
	MAX: 3,
	FULL: 3,
	calm: false,
	target() {
		let n = 0;
		for (const p of Presence.peers.values()) if (p.seat >= 0) n++;
		const real = n + (P.seat >= 0 ? 1 : 0);
		this.calm = real >= this.FULL || (this.calm && real >= this.FULL - 1);
		return this.calm ? 0 : Math.max(0, this.MAX - 2 * n);
	},
	build() {
		this.calm = false;
		const day = dayKey(now());
		this.people = Array.from({length: this.MAX}, (_, i) => this.make(day + ":" + i));
	},
	make(key) {
		const r = hash(key);
		return {
			id: "s" + key,
			ni: r % 16,
			color: COLORS[(r >>> 8) % COLORS.length],
			phase: (r >>> 11) % 5 ? "focus" : "break",
			since: now() - (((r >>> 14) % 45) + 1) * 60e3,
			pref: (r >>> 20) % 100,
			solo: false
		};
	},
	step() {
		for (const p of this.people) {
			const r = Math.random();
			if (p.phase === "focus" && now() - p.since > 25 * 60e3 && r < 0.25) {
				p.phase = "break";
				p.since = now();
			} else if (p.phase === "break" && now() - p.since > 5 * 60e3 && r < 0.4) {
				p.phase = "focus";
				p.since = now();
			}
		}
	}
};
/* who sits where. A seat is never shared; a solo card keeps both neighbours empty */
let occ = [],
	blocked = new Set();
const fits = (i, solo) => !occ[i] && !blocked.has(i) && (!solo || SEATS[i].nb.every(j => !occ[j]));
const take = (i, p) => {
	occ[i] = p;
	if (p.solo) for (const j of SEATS[i].nb) blocked.add(j);
};
function seating() {
	occ = Array(SEATS.length).fill(null);
	blocked = new Set();
	if (P.seat >= 0) take(P.seat, {...Presence.me(), kind: "me"});
	for (const p of Presence.peers.values())
		if (p.seat >= 0 && !occ[p.seat] && !blocked.has(p.seat))
			take(p.seat, {...p, solo: p.solo && SEATS[p.seat].nb.every(j => !occ[j]), kind: "tab"});
	/* sample people sit near you, so that the view from your seat is not empty: across the table, but to the side. Right in front, where one would look you in the face all the time, only where
	   there is no other chair; beside you or behind you after the chairs across */
	const me = SEATS[P.seat],
		far = i => {
			const s = SEATS[i],
				dx = s.x - me.x,
				dz = s.z - me.z,
				c = Math.cos(me.ry),
				sn = Math.sin(me.ry),
				side = Math.abs(dx * c - dz * sn),
				ahead = -(dx * sn + dz * c);
			return Math.hypot(dx, dz) + (ahead > 0.3 && ahead < 5 && side < 0.6 ? 50 : 0) + (ahead < 0.3 ? 3 : 0);
		},
		near = me
			? [...SEATS.keys()]
					.filter(i => i !== P.seat)
					.sort((a, b) => far(a) - far(b))
					.slice(0, 14)
			: [];
	for (const p of Ambient.people.slice(0, Ambient.target())) {
		const all = [...SEATS.keys()],
			from = p.pref % SEATS.length,
			/* not one behind the other: the next one sits on another side, where there is a chair */
			apart = near.filter(i =>
				occ.every(
					(q, j) => q?.kind !== "sample" || Math.hypot(SEATS[j].x - SEATS[i].x, SEATS[j].z - SEATS[i].z) > 2.8
				)
			),
			i = [...apart, ...near, ...all.slice(from), ...all.slice(0, from)].find(i => fits(i, false));
		if (i != null) take(i, {...p, name: DICT.names[p.ni], kind: "sample"});
	}
}
/* somebody sits next to me: elbow to elbow, or across the same table. Sample people count, so that nobody needs a friend for a quest */
const besideMe = () => {
	const me = indoors() && SEATS[P.seat];
	return (
		!!me &&
		occ.some(
			(p, i) =>
				p &&
				i !== P.seat &&
				SEATS[i] &&
				(me.nb.includes(i) || Math.hypot(SEATS[i].x - me.x, SEATS[i].z - me.z) < 2.6)
		)
	);
};
/* a free seat for whoever does not choose one: at a long table, so that others who study are in view, and near the real people who are here (not elbow to elbow when there is a choice).
   Booths and single seats stay for those who choose them. -1 when the room is full */
function freeSeat() {
	if (!inRoom()) return -1;
	seating();
	const all = [...SEATS.keys()];
	let pool = all.filter(i => fits(i, P.solo));
	if (!pool.length) {
		pool = all.filter(i => fits(i, false));
		if (!pool.length) return -1;
		/* sit() follows at once and keeps it */
		setPlace({solo: false}, {keep: false});
	}
	const table = i => SEATS.filter(s => s.grp[0] === SEATS[i].grp[0] && s.grp[1] === SEATS[i].grp[1]).length,
		big = Math.min(4, Math.max(...pool.map(table))),
		real = all.filter(i => occ[i]?.kind === "tab"),
		score = i =>
			Math.min(
				3,
				real.filter(j => Math.hypot(SEATS[j].x - SEATS[i].x, SEATS[j].z - SEATS[i].z) < 4.5).length
			) - (SEATS[i].nb.some(j => real.includes(j)) ? 0.5 : 0);
	pool = pool.filter(i => table(i) >= big);
	/* nobody within reach of any table: then the nearest one to somebody */
	const top = Math.max(...pool.map(score)),
		gap = i => Math.min(...real.map(j => Math.hypot(SEATS[j].x - SEATS[i].x, SEATS[j].z - SEATS[i].z))),
		rate = pool.filter(i => score(i) === top),
		min = real.length ? Math.min(...rate.map(gap)) : 0,
		use = rate.filter(i => !real.length || gap(i) < min + 0.6);
	return use[Math.floor(Math.random() * use.length)];
}
function autoSeat() {
	if (!inRoom()) return false;
	const i = freeSeat();
	if (i >= 0) sit(i, false, true);
	/* the room is full, or the chairs left are kept free by solo cards: the server has a chair in the next room (Presence.enter moves us there) */
	else if (Presence.online && !Presence.old) sit(Math.max(0, occ.indexOf(null)), true, true);
	else msg(occ.includes(null) ? "m_noChairSolo" : "m_full");
	return P.seat >= 0;
}
