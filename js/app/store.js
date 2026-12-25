/* Saving on this device: store.get and store.set, what happens when it is full or damaged, two tabs that write at the same time. */
/* ---- links: written by tools/fmt.mjs ---- */
import {isObj} from "./base.js";
import {P} from "./prefs.js";
import {track1} from "./records.js";
export {STORE_PRE, STORE_BIG, isTemp, merge3, Saver, store};
/* ---- end of links ---- */
/* ---------- saving on this device ----------
   get: a text that cannot be read is never overwritten. It is kept under "….broken", what is still readable is used, and the student is told.
   set: answers true or false. A failed save stays in memory, room is made, it is tried again with every later save and the student sees a line that stays (Saver).
   Two tabs: before prefs, sessions and mycity are written, what another tab wrote in the meantime is taken over first (live, pull).
   A tab that has slept: in its first moment it still reads what stood here when it fell asleep, so it writes nothing shared until everything has come (awake). */
const STORE_PRE = "focusfamily.v1.",
	/* shared by all open tabs: merged before they are written */
	STORE_BIG = new Set(["prefs", "gone", "sessions", "mycity", "days", "scores"]),
	/* can be made again or belongs to this moment on this device: never in a backup */
	STORE_TEMP = new Set(
		"evq fbq outbox sessdel gone blockq chatsrv safesrv linkkey invitek movekey mark wiped wiping slow3d tab gen undo test invite ginvite inviter inapp errn err0 news ntfd srv circle cheered cheerSeen invSeen".split(
			" "
		)
	);
/* visit_…: what this device knows about the own home (visit.js) */
const isTemp = k => STORE_TEMP.has(k) || k.startsWith("visit_");
/* the readable part of a damaged save: whole rows of a list, or an object up to the last complete entry */
function salvage(raw, list) {
	if (list) {
		const out = [];
		for (const m of raw.match(/\{[^{}]*\}/g) || [])
			try {
				out.push(JSON.parse(m));
			} catch (e) {}
		return out.length ? out : null;
	}
	const st = [],
		cuts = [];
	let str = false;
	for (let i = 0; i < raw.length; i++) {
		const c = raw[i];
		if (str) {
			if (c === "\\") i++;
			else if (c === '"') str = false;
		} else if (c === '"') str = true;
		else if (c === "{" || c === "[") st.push(c === "{" ? "}" : "]");
		else if (c === "}" || c === "]") {
			st.pop();
			cuts.push([i + 1, st.slice().reverse().join("")]);
		} else if (c === ",") cuts.push([i, st.slice().reverse().join("")]);
		if (cuts.length > 60) cuts.shift();
	}
	for (const [i, end] of cuts.reverse())
		try {
			const x = JSON.parse(raw.slice(0, i) + end);
			if (isObj(x) && Object.keys(x).length) return x;
		} catch (e) {}
	return null;
}
/* both tabs changed the same thing since they last agreed (base): what only one of them changed is taken from that one; amounts (sum) add up both changes */
function merge3(base, mine, theirs, sum) {
	const J = JSON.stringify;
	if (J(mine) === J(theirs)) return mine;
	if (J(mine) === J(base)) return theirs;
	if (J(theirs) === J(base)) return mine;
	if (sum && typeof mine === "number" && typeof theirs === "number") return mine + theirs - (+base || 0);
	if (isObj(mine) && isObj(theirs)) {
		const out = {},
			b = isObj(base) ? base : {};
		for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
			const v = merge3(b[k], mine[k], theirs[k], sum);
			if (v !== undefined) out[k] = v;
		}
		return out;
	}
	return mine === undefined ? theirs : mine;
}
/* the line that stays while something could not be saved or read; drawn as soon as the page can show it (Saver.draw, further down) */
const Saver = {
	bad: false,
	draw: null,
	fail() {
		if (this.bad) return;
		this.bad = Oops.unsaved = true;
		this.draw?.();
	},
	ok() {
		if (!this.bad) return;
		this.bad = Oops.unsaved = false;
		this.draw?.(true);
	}
};
const store = {
	mem: {} /* key → text that could not be written yet */,
	seen: {} /* key → text as this tab last read or wrote it (only the keys in live) */,
	live: {} /* key → (their version, the last common one) => take it into the running app */,
	here: {} /* the same keys → what the running app has now */,
	kept: new Set() /* damaged and no room for the copy: this key is not written */,
	lost: [] /* damaged at this start: [key, was a part readable] */,
	works: true,
	gen: null,
	reloading: false,
	own: false /* this tab opened with records or made one (not: heard of them from another tab) */,
	raw(k) {
		try {
			return localStorage.getItem(STORE_PRE + k);
		} catch (e) {
			this.works = false;
			return null;
		}
	},
	open() {
		try {
			this.gen = localStorage.getItem(STORE_PRE + "gen");
			if (this.put("test", "1")) localStorage.removeItem(STORE_PRE + "test");
			else this.works = false;
		} catch (e) {
			this.works = false;
		}
	},
	/* write a text; when there is no room, first the waiting usage events go, then old copies */
	put(k, raw) {
		return this.fit(STORE_PRE + k, raw);
	},
	/* the same for a key of any name (the sign-in: net.js) */
	fit(key, raw) {
		const free = [
			() => localStorage.removeItem(STORE_PRE + "evq"),
			() => {
				for (const o of Object.keys(localStorage))
					if (o.startsWith("tomoshibi.v1.") && this.raw(o.slice(13)) != null) localStorage.removeItem(o);
			},
			() => localStorage.removeItem(STORE_PRE + "undo")
		];
		for (;;) {
			try {
				localStorage.setItem(key, raw);
				return true;
			} catch (e) {
				const f = free.shift();
				if (!f) return false;
				try {
					f();
				} catch (x) {
					return false;
				}
			}
		}
	},
	broken(k, raw, d) {
		const x = salvage(raw, Array.isArray(d)),
			old = this.raw(k + ".broken");
		/* the longer copy is the more valuable one */
		if ((old && old.length > raw.length) || this.put(k + ".broken", raw)) {
			if (x) this.put(k, (this.seen[k] = JSON.stringify(x)));
			else
				try {
					localStorage.removeItem(STORE_PRE + k);
				} catch (e) {}
		} else {
			this.kept.add(k);
			this.mem[k] = JSON.stringify(x || d);
		}
		this.lost.push([k, !!x]);
		return x || d;
	},
	get(k, d) {
		if (k in this.mem) return JSON.parse(this.mem[k]);
		let v = this.raw(k);
		if (v == null) {
			try {
				v = localStorage.getItem("tomoshibi.v1." + k);
			} catch (e) {}
			if (v != null) this.put(k, v);
		}
		if (v == null) return d;
		let x;
		try {
			x = JSON.parse(v);
			if ((Array.isArray(d) && !Array.isArray(x)) || (isObj(d) && !isObj(x))) throw 0;
		} catch (e) {
			return this.broken(k, v, d);
		}
		if (STORE_BIG.has(k)) this.seen[k] = v;
		return x;
	},
	/* ---- the first moment after sleep ----
	   A phone puts a tab to sleep and wakes it up again, and meanwhile the student has gone on in another tab. What was written there reaches this page only some milliseconds after it runs again (measured: up to 26). Before that it reads old things:
	   it would record a session that has long been ended there, and its old list would go over the new one. So for a third of a second it decides nothing about the session (Tabs.mine, saveS, check), and what is shared is written only after that (late).
	   A page that is not seen gets its timers once a second at the best and once a minute at the worst. A page that is seen can only be so busy that it stands still, and whoever takes its session over meanwhile and
	   changes it needs longer than five seconds for that. */
	beat: performance.now() /* when it last ran */,
	dark: document.hidden,
	rouse: null /* a promise, as long as that moment lasts */,
	anew: false /* that moment begins once more */,
	late: new Set(),
	woke() {} /* everything has come (clock.js) */,
	awake() {
		const n = performance.now(),
			slept = n - this.beat > (this.dark ? 3e3 : 5e3);
		this.beat = n;
		this.dark = document.hidden;
		if (slept) this.rouse ??= this.wait();
		return !this.rouse;
	},
	/* the same for a tab that has just got the session from another one or lost it: what was written there last can still be on its way. A whole moment from now on, also when one is going on already */
	doubt() {
		this.anew = true;
		return (this.rouse ??= this.wait());
	},
	async wait() {
		const rest = ms => new Promise(r => setTimeout(r, ms)),
			can = !!navigator.locks?.query,
			ask = () => (can ? navigator.locks.query().catch(() => {}) : rest(100));
		do {
			this.anew = false;
			let t = performance.now();
			/* the second timer is set by the answer of the browser and not by another timer: else it could come a minute late in a page that is not seen */
			await Promise.race([can && ask(), rest(1e3)]);
			await rest(300);
			/* It came late all the same: the page has slept once more, or the browser slows down the timers of a page that nobody sees. Its answers it does not slow down: forty of them, one after the other, take longer than words that are on their way (measured: 18) */
			if (performance.now() - t > 3e3)
				for (let i = can ? 40 : 1, from = (t = performance.now()); i && t - from < 300; i--) {
					await ask();
					const n = performance.now();
					if (can && n - t > 3e3) [i, from] = [40, n];
					t = n;
				}
		} while (this.anew);
		this.rouse = null;
		this.beat = performance.now();
		this.woke();
		for (const k of this.late) {
			this.late.delete(k);
			this.pull(k);
			this.set(k, this.here[k]());
		}
	},
	set(k, v) {
		if (this.here[k] && !this.awake()) {
			this.late.add(k);
			return true;
		}
		if (this.moved()) return false;
		this.pull(k);
		/* looking showed that this tab opens again: it must not write over what it found */
		if (this.reloading) return false;
		const raw = JSON.stringify(v);
		if (!this.kept.has(k) && (this.raw(k) === raw || this.put(k, raw))) {
			delete this.mem[k];
			if (this.live[k]) this.seen[k] = raw;
			if (Object.keys(this.mem).length) this.retry();
			else Saver.ok();
			return true;
		}
		this.mem[k] = raw;
		if (!isTemp(k)) {
			Saver.fail();
			/* later: this can happen before the rest of the program is there */
			setTimeout(() => track1("save_fail"));
		}
		return false;
	},
	retry() {
		if (this.moved()) return;
		for (const k of Object.keys(this.mem))
			if (!this.kept.has(k) && this.put(k, this.mem[k])) {
				if (this.live[k]) this.seen[k] = this.mem[k];
				delete this.mem[k];
			}
		if (!Object.keys(this.mem).length) Saver.ok();
	},
	/* take over what another tab wrote; true when there was something */
	pull(k) {
		const f = this.live[k];
		if (!f || this.kept.has(k)) return false;
		const v = this.raw(k),
			was = this.seen[k];
		if (v == null || v === was || !this.same()) return false;
		try {
			const x = JSON.parse(v);
			f(x, was ? JSON.parse(was) : undefined);
		} catch (e) {
			return false;
		}
		this.seen[k] = v;
		return true;
	},
	/* the browser data was cleared while this tab was open and another tab began anew: the tab with records of its own puts them back, first of all whose data this is; the empty one opens again */
	same() {
		/* everything has been deleted or brought back in another tab: this page opens again, and until it does so it takes nothing over and, above all, puts nothing back */
		if (this.moved()) return false;
		let id = "";
		try {
			id = JSON.parse(this.raw("prefs")).id;
		} catch (e) {}
		if (!id || !P.id || id === P.id) return id === P.id;
		if (this.own) {
			if ([null, "[]", this.seen.sessions].includes(this.raw("sessions")))
				for (const k of new Set(["prefs", ...Object.keys(this.live)]))
					if (this.seen[k]) this.put(k, this.seen[k]);
		} else {
			this.reloading = true;
			location.reload();
		}
		return false;
	},
	/* another tab put a backup back: everything here is old, so nothing more is written and the page opens again */
	moved() {
		if (this.reloading) return true;
		const g = this.raw("gen");
		if (g == null || g === this.gen) return false;
		this.reloading = true;
		location.reload();
		return true;
	}
};
store.open();
