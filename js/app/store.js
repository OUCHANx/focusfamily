/* Saving on this device: store.get and store.set, what happens when it is full or damaged, two tabs that write at the same time. */
/* ---- links: written by tools/fmt.mjs ---- */
import {isObj} from "./base.js";
import {P} from "./prefs.js";
import {track1} from "./records.js";
export {STORE_PRE, STORE_BIG, STORE_TEMP, merge3, Saver, store};
/* ---- end of links ---- */
/* ---------- saving on this device ----------
   get: a text that cannot be read is never overwritten. It is kept under "….broken", what is still readable is used, and the student is told.
   set: answers true or false. A failed save stays in memory, room is made, it is tried again with every later save and the student sees a line that stays (Saver).
   Two tabs: before prefs, sessions and mycity are written, what another tab wrote in the meantime is taken over first (live, pull). */
const STORE_PRE = "focusfamily.v1.",
	/* shared by all open tabs: merged before they are written */
	STORE_BIG = new Set(["prefs", "gone", "sessions", "mycity", "days"]),
	/* can be made again or belongs to this moment on this device: never in a backup */
	STORE_TEMP = new Set(
		"evq fbq outbox sessdel gone blockq chatsrv safesrv linkkey invitek movekey mark wiped slow3d tab gen undo test invite ginvite inviter inapp errn err0 news ntfd srv circle cheered cheerSeen invSeen visit".split(
			" "
		)
	);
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
				localStorage.setItem(STORE_PRE + k, raw);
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
	set(k, v) {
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
		if (!STORE_TEMP.has(k)) {
			Saver.fail();
			/* later: this can happen before the rest of the program is there */
			setTimeout(() => track1("save_fail"));
		}
		return false;
	},
	retry() {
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
