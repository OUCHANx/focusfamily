/* Visits: the homes of friends one can go to, the visit itself, and what friends may see of one's own home (schema16.sql). */
/* ---- links: written by tools/fmt.mjs ---- */
import {Circle} from "./circle.js";
import {I18N} from "./words.js";
import {$, dayKey, esc, isUp} from "./base.js";
import {store} from "./store.js";
import {AVX, P, hash, now, placeNow, setPlace, t, uid, visiting} from "./prefs.js";
import {S} from "./clock.js";
import {Toast, msg} from "./toast.js";
import {Presence} from "./presence.js";
import {occ} from "./seating.js";
import {closeCard, inRoom, sit} from "./room.js";
import {CATALOG, MC, onHouse} from "./shop.js";
import {Friends, faceOf} from "./friends.js";
import {Safe} from "./safe.js";
import {Lock} from "./lock.js";
import {Bar} from "./bar.js";
import {Travel} from "./profile.js";
import {No3D, giveSeat, switching, walk} from "./go.js";
import {Map3D} from "./map3d.js";
import {Hint} from "./coach.js";
import {curView} from "./boot.js";
import * as AVM from "../avatar.js";
import {burst} from "../fx.js";
import {icon as ic} from "../icons.js";
export {Visit};
/* ---- end of links ---- */
/* ---------- a friend comes to see the home (schema16.sql) ----------
   The place is My Home (P.mine) with the things and the figure of a friend: js/app/myhome.js takes both from Visit.of. The device never hears of it: setPlace({visit: true}) keeps the place from before,
   so a reload, a closed app and another tab find the student where they were. Every other walk ends the visit.
   What friends see of the own home is sent only while the student has said yes, and nothing but the things that stand in the garden and the look of the figure. */
Object.assign(I18N.ja, {
	vsH: "遊びに行ける家",
	vsTold: "家をえらぶと、相手にあなたの名前が伝わります。",
	vsMore: "もっと見る",
	vsGo: "家におじゃまする",
	vsGoA: "{n}の家に遊びに行く",
	vsHome: "{n}の家",
	vsWay: "{n}の家に向かっています…",
	vsBye: "帰る",
	vsNo: "いまは、この家に行けません。",
	vsBusy: "集中しているあいだは、友だちの家に行けません。",
	vsAskT: "友だちに、この家を見せますか？",
	vsAskP: "見えるのは、庭に置いたものと、あなたのキャラクターだけです。あとから設定で変えられます。",
	vsYes: "見せる",
	vsNot: "見せない",
	vsIsOn: "友だちが、この家に遊びに来られます",
	vsIsOff: "家は、だれにも見えません",
	vsSoon: "つながりしだい、だれにも見えなくなります",
	vsWait: "準備しています…",
	vsLeft: "この家は、新しいスマホに引っこしました。見せるかどうかは、新しいスマホの「設定」で変えられます",
	vsSee: "見えるのは、庭に置いたものと、あなたのキャラクターだけです",
	vsOut: "いまは、この家を見られません。もとの場所にもどりました。",
	vsTurn: "もとの場所にもどっています…",
	vsList: "{l}が遊びに来ました",
	vsMany: "{l}、ほか{n}人が遊びに来ました"
});
/* a thing of the catalogue, and no name from inside the language */
const known = k => Object.prototype.hasOwnProperty.call(CATALOG, k);
/* was it pressed with the keyboard? Then the next button that makes sense has the focus afterwards: what was pressed has often gone from the screen */
const byKeys = () => !!document.activeElement?.matches(":focus-visible");
/* on a low screen that button only comes back with the next picture (Float): tried again, as long as nothing else has the focus (what has just gone from the screen still has it until that picture) */
const hold = (id, n = 3) => {
	$(id).focus({preventScroll: true});
	const a = document.activeElement;
	if (n && (a === document.body || !a?.getClientRects().length)) requestAnimationFrame(() => hold(id, n - 1));
};
const Visit = {
	/* does this server know homes? Remembered with the number of its newest file (Circle.lv) */
	get on() {
		return Circle.lv >= 16 && !Lock.on && !Safe.ban();
	},
	/* a device that cannot draw 3D has no way there: nothing is offered that ends in a "no". Without a connection it is only for now */
	get way() {
		return this.on && !["gl", "bug"].includes(No3D.why);
	},
	/* the friend whose home stands on the screen: {handle, name, color, look, items: [{k, t, x, z, r}], from: placeNow() before the visit}, or null */
	guest: null,
	get of() {
		return visiting() ? this.guest : null;
	},
	/* the handles of friends whose home is open now, and what their figures look like: a home shows the figure too, so its small face is the real one everywhere (faceOf) */
	open: [],
	looks: new Map(),
	lookAs(h) {
		return this.open.includes(h) ? this.looks.get(h) : null;
	},
	openAt: -1e9,
	openWas: 0,
	all: false,
	going: false,
	/* what this device knows about the own home. say: the last press {n: its mark, v: 見せる or 見せない}, yes: the mark of the press to which the server has said yes, on: what the student wants (true | false |
	   null: not answered yet | not there: this device does not know), srv: what the server has for certain (true: open | false: closed | null: never answered | not there: nobody knows), w1, w0: a mark of the last "open"
	   and of the last "close" that was sent or answered, fly: every "open" that is on its way: [its mark, when it was sent; 0: no answer came, so it may still arrive], bye: since when the data of the device are being
	   deleted, sent: the garden and the look that were sent last (hash), seen: the last visit that was told, askD, asks: the day of the last question and how many there were. Never in a backup.
	   Each of them stands in a small key of its own (visit_on …), with the account it belongs to: when two tabs write in the same moment, neither loses what the other one has just written, and none brings back something old
	   while it writes something else. They are read anew every time.
	   A page that has just woken up still reads the old ones for some milliseconds, and would send a 見せる after the 見せない of another tab. So due(), and whatever goes on after an answer, waits for that moment first
	   (store.awake); a press is held back for all of the app (clock.js) */
	KEYS: "say yes on srv w1 w0 fly bye sent seen askD asks".split(" "),
	/* all of them, and n: the mark of the last press. A 見せない holds from the moment it is pressed, a 見せる from the yes of the server */
	get mem() {
		const m = {};
		for (const k of this.KEYS) {
			const [v, u] = store.get("visit_" + k, []);
			if (v === undefined || (u && Presence.uid && u !== Presence.uid)) continue;
			m[k] = v;
			if (u) m.u = u;
		}
		const {say, yes} = m;
		return say ? {...m, n: say.n, on: say.v && (yes === say.n || m.on)} : m;
	},
	/* undefined: this device does not know it (any more). What it knew for an earlier account goes with the first word for a new one: before the next sign-in is done nobody could tell them apart */
	keep(x) {
		const m = this.mem,
			me = Presence.uid;
		if (me)
			for (const k of this.KEYS) {
				const [, u] = store.get("visit_" + k, []);
				if (u && u !== me) store.set("visit_" + k, []);
			}
		if ("on" in x && x.on !== m.on) x = {...x, yes: x.on ? m.n : ""};
		for (const k in x) store.set("visit_" + k, x[k] === undefined ? [] : [x[k], me || m.u || ""]);
	},
	can(h) {
		return this.way && this.open.includes(h);
	},
	name: f => t("chSan", {n: f.name || "@" + f.handle}),
	/* ---- the page 友だち: whose home is open. friends: the list of the page ---- */
	html(friends) {
		const l = this.way ? friends.filter(f => this.open.includes(f.handle)) : [],
			few = this.all ? l : l.slice(0, 8);
		if (!l.length) return "";
		return `<section class="u-group vs"><h3>${ic("home")}${esc(t("vsH"))}</h3><p class="note">${esc(t("vsTold"))}</p><div class="u-rows vs-l">${few
			.map(
				f =>
					`<button type="button" class="vs-f" data-a="visit" data-h="${esc(f.handle)}" aria-label="${esc(t("vsGoA", {n: this.name(f)}))}"><span class="vs-p"><span class="u-face">${faceOf(f.handle, f.color)}</span><i>${ic("home")}</i></span><b>${esc(f.name || "@" + f.handle)}</b></button>`
			)
			.join(
				""
			)}</div>${few.length < l.length ? `<button type="button" class="btn quiet" data-a="vall">${esc(t("vsMore"))}</button>` : ""}</section>`;
	},
	/* asked with the page, at most once a minute */
	async readOpen() {
		if (!this.on || !Friends.ids.size || performance.now() - this.openAt < 60e3) return;
		this.openAt = performance.now();
		const g = this.of,
			l = await Circle.rpc("homes_open");
		if (!Array.isArray(l)) return;
		/* closed while somebody was there: the visit is over */
		if (g && this.of === g && !l.some(x => x?.h === g.handle)) {
			if (switching) this.openAt = -1e9;
			else this.end().then(() => msg("vsOut"));
		}
		const old = this.openWas;
		this.openWas = hash(JSON.stringify(l));
		if (this.openWas === old || !(l.length || this.open.length)) return;
		this.looks = new Map(l.filter(x => typeof x?.h === "string").map(x => [x.h, this.look(x.look, "")]));
		this.open = [...this.looks.keys()];
		Friends.soft();
	},
	/* who is no friend any more: the home is closed at once, and whoever is there goes home */
	drop(ok) {
		const l = this.open.filter(ok);
		/* only then the list has to be drawn anew: a click on it would be lost in that moment */
		if (l.length < this.open.length) this.openWas = 0;
		this.open = l;
		if (this.of && !ok(this.of.handle)) this.end();
	},
	/* the lock for families, another account */
	shut() {
		Object.assign(this, {open: [], openAt: -1e9, openWas: 0, all: false, asked: false});
		if (this.of || this.going) this.end();
	},
	forget() {
		this.shut();
		this.knew = null;
		for (const k of this.KEYS) store.set("visit_" + k, []);
	},
	/* ---- there and back ---- */
	busy() {
		if (!["focus", "paused", "exam"].includes(S.phase)) return false;
		msg("vsBusy");
		return true;
	},
	/* the way there, until one has arrived or is back. back: one has turned round on the way, stop: does not wait for the answer any longer */
	trip: null,
	back: false,
	stop: null,
	async go(h) {
		if (switching || this.going || this.busy()) return;
		const clear = () => {
			Bar.shut();
			Bar.world();
			for (const k of ["places", "reward"]) $(k).hidden = true;
			if (!$("bcard").hidden) closeCard();
		};
		/* already there: the garden is shown again, and the friend waves */
		if (this.of?.handle === h) {
			clear();
			return void Map3D.greet?.();
		}
		this.going = true;
		this.back = false;
		const keys = byKeys();
		/* what there is to say is said when the cover has gone */
		return (this.trip = this.setOut(h, clear).then(k => {
			if (k) msg(k);
			if (keys && this.of) hold($("b-vch").hidden || $("b-vch").disabled ? "b-vbye" : "b-vch");
		}));
	},
	async setOut(h, clear) {
		/* on a slow line the way begins before the answer is there: a tap that shows nothing is pressed twice */
		let off = false;
		const at = () => [placeNow(), P.seat].join(),
			was = at(),
			f = Friends.list.find(x => x.handle === h),
			start = g => {
				if (off || this.back) return;
				off = true;
				clear();
				Travel.start("my", t("vsWay", {n: this.name(g)}));
			},
			late = setTimeout(() => f && this.going && !switching && at() === was && start(f), 400);
		try {
			/* where no 3D stands there is nothing to go to, and the friend is told of nobody */
			const stop = new Promise(r => (this.stop = r)),
				g =
					this.on && !No3D.why
						? this.read(await Promise.race([Circle.rpc("home_visit", {p_who: h}), stop]), h)
						: null;
			if (this.back) return "";
			if (!g) {
				this.open = this.open.filter(x => x !== h);
				Object.assign(this, {openAt: -1e9, openWas: 0});
				Friends.soft();
				return "vsNo";
			}
			this.looks.set(h, g.look);
			/* the answer took a moment: a session may have begun, or the student has gone somewhere else */
			if (switching || this.busy() || at() !== was) return "";
			start(g);
			await walk(() => {
				g.chair = this.of ? this.of.chair : P.seat;
				giveSeat();
				g.from = this.of?.from || placeNow();
				this.guest = g;
				setPlace({home: true, desk: false, visit: true}, {keep: false});
			});
			if (!this.of) return "";
			if (this.back) {
				await this.leave();
				return "";
			}
			if (No3D.why) {
				await this.leave();
				return "vsNo";
			}
			this.openAt = performance.now();
			Toast.say(t("vsHome", {n: this.name(g)}), document.body);
			return "";
		} finally {
			this.going = false;
			clearTimeout(late);
			await Travel.end();
			if (this.of) {
				Map3D.arrive?.();
				/* when the picture has to be built anew later, the two stand together already */
				this.of.met = true;
			}
		}
	},
	/* the way home. While one is still on the way there: not gone yet, one stays; else one turns round as soon as the garden stands */
	end(on) {
		if (!this.going) return this.leave(on);
		this.back = true;
		this.stop?.();
		if (switching) {
			const [map, , city, mine] = this.guest?.from || placeNow();
			Travel.start(city ? "town" : mine ? "my" : map, t("vsTurn"));
		}
		return this.trip;
	},
	/* back to where the student was, on the same chair when nobody has taken it. on: the way leads on at once, so the town between is not drawn */
	async leave(on) {
		const g = this.of;
		if (!g || switching) return;
		const back = () => setPlace({at: g.from});
		if (on && g.from[2]) return back();
		if (!g.from[2] && !g.from[3]) Travel.start(P.map);
		try {
			await walk(back);
		} finally {
			Travel.end();
		}
		if (g.chair >= 0 && P.seat < 0 && inRoom() && !occ[g.chair]) sit(g.chair);
	},
	/* that way led nowhere (a room that is not open, no free chair): the picture of the friend's garden goes all the same */
	mend() {
		if (!visiting() && !switching && document.documentElement.dataset.ready === "visit")
			return walk(() => {});
	},
	/* what the server says, once more by the rules of the app: what does not fit is left out, null when it is no home at all */
	read(d, h) {
		if (!d || typeof d !== "object" || !Array.isArray(d.items)) return null;
		const items = [],
			full = new Set();
		for (const x of d.items.slice(0, 400)) {
			if (!Array.isArray(x)) continue;
			const [k, a, b, r] = x;
			/* a thing of a newer version is not known here */
			if (typeof k !== "string" || !known(k) || ![a, b, r].every(Number.isInteger)) continue;
			const [, w, d2] = CATALOG[k],
				[lx, lz] = r % 2 ? [d2, w] : [w, d2];
			if (r < 0 || r > 3 || a < 0 || b < 0 || a + lx > 20 || b + lz > 20) continue;
			/* the rule of every garden: nothing on the house, and one thing on a place */
			const here = [];
			for (let i = 0; i < lx; i++) for (let j = 0; j < lz; j++) here.push([a + i, b + j]);
			if (here.some(c => onHouse(...c) || full.has(c.join()))) continue;
			for (const c of here) full.add(c.join());
			items.push({k: items.length + 1, t: k, x: a, z: b, r});
		}
		const text = v => (typeof v === "string" ? v : "");
		return {
			handle: text(d.handle) || h,
			name: text(d.name),
			color: /^#[\da-f]{6}$/i.test(d.color) ? d.color : "",
			look: this.look(d.look, d.color),
			items
		};
	},
	/* a saved avatar with nothing in it that the 3D program does not know */
	look(raw, color) {
		const hex = v => typeof v === "string" && /^#[\da-f]{6}$/i.test(v),
			a = {v: AVM.AVATAR_V},
			r = raw && typeof raw === "object" ? raw : {};
		for (const s of AVM.SLOTS) {
			const x = r[s];
			/* what this version knows, and only where it belongs */
			if (x && AVM.byId(x.id)?.slot === s)
				a[s] = {id: x.id, color: hex(x.color) || (s === "hair" && AVM.HAIR_COLS[x.color]) ? x.color : null};
		}
		if (hex(r.skin) || AVM.SKINS[r.skin]) a.skin = r.skin;
		if (hex(r.eyeC)) a.eyeC = r.eyeC;
		for (const k of ["eyes", "brow", "mouth", "cheek", "ht", "bd"])
			if (Number.isInteger(r[k]) && r[k] >= 0 && r[k] < 12) a[k] = r[k];
		if (typeof r.preset === "string") a.preset = r.preset;
		return AVM.normalize(a, hex(color) ? color : "");
	},
	/* the row of buttons under a friend's garden, in the place of 飾る */
	bar() {
		const g = this.of,
			done = !!g && Circle.cheered(g.handle),
			b = $("b-vch");
		$("myBar").classList.toggle("visit", !!g);
		$("b-inv").hidden = !!g;
		$("b-vbye").hidden = !g;
		b.hidden = !g || !!Safe.ban();
		if (b.dataset.on === String(done)) return;
		b.dataset.on = done;
		b.disabled = done;
		b.classList.toggle("main", !done);
		b.innerHTML = `${ic(done ? "check" : "heart")}<span>${esc(t(done ? "crCheerOn" : "crCheer"))}</span>`;
		Bar.quiet();
	},
	async cheer() {
		const g = this.of,
			b = $("b-vch"),
			q = b.getBoundingClientRect();
		if (!g || b.disabled) return;
		b.disabled = true;
		const r = await Circle.cheer(g.handle);
		if (this.of !== g) return;
		b.disabled = false;
		if (r === "ok") {
			/* the hearts fly where the friend stands */
			burst(...(Map3D.greet?.() || [q.left + q.width / 2, q.top]));
		}
		this.bar();
		if (b.disabled) $("b-vbye").focus({preventScroll: true});
		if (!$("friends").hidden) Friends.soft();
	},
	/* ---- the own home: may friends come? ---- */
	asked: false,
	came: [],
	sentAt: -1e9,
	lookAt: -1e9,
	/* what lies in the box, words, times and あかり are not sent */
	mine() {
		return {
			items: MC.items
				.filter(i => known(i.t) && [i.x, i.z, i.r].every(v => Number.isInteger(v) && v >= 0 && v < 20))
				.slice(0, 400)
				.map(i => [i.t, i.x, i.z, i.r % 4]),
			look: this.look(P.lent ? P.lent.a : AVX(), P.color)
		};
	},
	sum: x => hash(JSON.stringify([x.items, x.look])),
	/* Two things have to become the same: what the student wants (on; under the lock for families every home is closed) and what the server has (srv). A step sends one word and is sure of the server only when its
	   answer has come; as long as it is not sure, the next step follows. So no lost answer leaves a home open that should be closed */
	line: Promise.resolve(),
	/* one after the other: each one looks at its start how things are then */
	queue(f) {
		return (this.line = this.line.then(f, f));
	},
	/* the next step: "ask" (what has the student once said?), true: open it, false: close it, null: all is well, or the same step has just failed (20 seconds, after a "no" ten minutes).
	   An "open" on its way is waited for a moment, because it may be a 見せる that has just been pressed in another tab: not under the lock, and not when the page is being put away */
	/* what the server can do: the number that all tabs share. This page may have been opened before the newest file was run */
	get lv() {
		return Math.max(Circle.lv, store.get("srv", 0) || 0);
	},
	next(leaving) {
		const m = this.mem,
			shut = Lock.on || this.goes(m),
			v = !!m.on && !shut,
			loose = (m.fly || []).some(f => leaving || shut || Math.abs(now() - f[1]) > 15e3),
			well = v ? m.srv === true : !loose && (m.srv === false || (m.on === null && m.srv === null)),
			k =
				m.on !== undefined && !well && (!v || this.on)
					? v
					: m.on === undefined || ((m.on !== null || Lock.on) && this.knew !== Presence.uid)
						? "ask"
						: null;
		return this.lv < 16 || (k === this.rest.k && performance.now() < this.rest.at) ? null : k;
	},
	/* the data of the device are being deleted, here or in another tab: from now on nothing opens the home any more */
	goes: m => Math.abs(now() - (m.bye || 0)) < 15e3,
	rest: {k: null, at: 0},
	waits: false,
	step() {
		this.waits = true;
		return this.queue(async () => {
			const k = this.next(),
				at = performance.now() + 20e3;
			try {
				if (k === "ask") {
					const a = await this.state();
					/* locked, and no answer to the question: closed all the same */
					if (!a && Lock.on) await this.put(false);
					this.rest = {k: a ? null : k, at};
				} else if (k !== null) await this.put(k);
			} finally {
				this.waits = false;
			}
			if (k !== null) Safe.card();
		});
	},
	/* Circle.rpc lets nothing through under the lock. No answer within 12 seconds is none */
	async tell(n, a) {
		if (!Presence.online) return null;
		const {data, error} = await Promise.race([
			Presence.sb.rpc(n, a).then(
				r => r,
				error => ({error})
			),
			new Promise(r => setTimeout(r, 12e3, {error: true}))
		]);
		/* A page that has slept for less than store.awake() notices still reads the old words of the other tabs, for some milliseconds */
		await new Promise(r => setTimeout(r, 100));
		if (!store.awake()) await store.rouse;
		if (data === "moved") Presence.moveOn();
		return error ? null : data;
	},
	/* 見せる goes in two steps: first the mark that the server has given to the last 見せない and its clock, then the word together with both. When a 見せない has come in between, or when more than 20 seconds have
	   gone by, the answer is "old": so a word that was held up on its way opens nothing any more. Between the two steps it is looked once more whether the student still wants it: another window may have been quicker.
	   Until its answer has come it stands in "fly", for every tab and also after this page is gone: when the student does not want it (any more), a 見せない follows it */
	async unlock(x) {
		const wish = () => [this.on, this.mem.on, this.mem.n, this.mem.w0].join(),
			w = wish(),
			d = await this.tell("home_state", {p_seen: this.mem.seen || null});
		if (!d || typeof d !== "object" || wish() !== w || this.goes(this.mem)) return null;
		const id = uid(),
			fly = () => this.mem.fly || [];
		this.keep({fly: [...fly(), [id, now()]].slice(-9)});
		const r = await this.tell("home_save", {p: {on: true, closed: d.closed ?? null, at: d.at, ...x}});
		this.keep({fly: fly().flatMap(f => (f[0] !== id ? [f] : r ? [] : [[id, 0]]))});
		return r;
	},
	/* opens or closes the home on the server. Every sending leaves a mark at its start and at its end: when another tab has sent the other word meanwhile, nobody knows which of the two came last */
	async put(v) {
		const rest = (this.rest = {k: v, at: performance.now() + 20e3}),
			x = v ? this.mine() : null,
			[own, other] = v ? ["w1", "w0"] : ["w0", "w1"],
			was = this.mem;
		this.keep({[own]: uid(), ...(!v ? {srv: undefined} : was.on === undefined ? {on: null} : {})});
		if (v) this.sentAt = performance.now();
		const r = v ? await this.unlock(x) : await this.tell("home_save", {p: {on: false}}),
			alone = this.mem[other] === was[other],
			no = v && ["bad", "no", "slow"].includes(r);
		if (!alone || (!v && r !== "ok")) this.keep({[own]: uid(), srv: undefined});
		else if (r === "ok") this.keep({[own]: uid(), srv: v, sent: v ? this.sum(x) : 0});
		/* refused: everything is as it was */
		else this.keep({[own]: uid(), ...(no && was.on === undefined ? {on: was.on} : {})});
		/* whatever was on its way when this 見せない was sent opens nothing any more */
		if (!v && r === "ok")
			this.keep({fly: (this.mem.fly || []).filter(f => !(was.fly || []).some(w => w[0] === f[0]))});
		if (no) rest.at += 580e3;
		if (r === "ok" && this.mem.srv === v) {
			rest.k = null;
			this.knew = Presence.uid;
		}
		return r;
	},
	/* the new garden and the new look of a home that is open. The server says "off" when it is not (any more): so a save that comes late, or from another tab, never opens what was closed */
	async send() {
		const x = this.mine(),
			same = this.watch();
		this.sentAt = performance.now();
		const r = await Circle.rpc("home_save", {p: x});
		if (!store.awake()) await store.rouse;
		if (r === "ok" || r === "bad") this.keep({sent: this.sum(x)});
		if (r === "off" && same()) {
			this.keep({on: false, srv: false, sent: 0});
			Safe.card();
		}
		if (r === "slow") this.sentAt += 600e3;
		return r;
	},
	/* has nothing been pressed or sent since? */
	watch() {
		const mark = () => [this.mem.n, this.mem.w0, this.mem.w1].join(),
			m = mark();
		return () => mark() === m;
	},
	/* 見せる was pressed here, and its answer is not there yet: on a slow line that takes a while, and the switch says so */
	asks: "",
	get wait() {
		return !!this.asks && this.mem.n === this.asks;
	},
	/* the switch in the settings and the two buttons of the card: what was pressed last counts. 見せない holds from this moment, also without a connection; 見せる only when the server has said yes */
	show(v) {
		const n = uid(),
			last = () => this.mem.n === n;
		this.keep({say: {n, v}, ...(v ? {} : {on: false})});
		this.asks = v ? n : "";
		if (v) setTimeout(() => this.wait && Safe.card(), 600);
		else Safe.card();
		return this.queue(async () => {
			if (!last()) return false;
			const say = async () => Presence.online && (!v || this.on) && (await this.put(v)) === "ok",
				first = await say(),
				/* put away before the answer had come, this page (or another one, which did not know of this press yet) has closed it again */
				shut = () => v && this.mem.srv !== true,
				ok = first && (!shut() || (last() && (await say()) && !shut()));
			if (this.asks === n) this.asks = "";
			if (last()) {
				if (v && ok) this.keep({on: true});
				/* heard just now that the account has gone to another phone: that has been said already (Presence.moveOn), and nothing is promised here any more */
				if (!Presence.left)
					msg(
						v ? (ok ? "vsIsOn" : Presence.online ? "fr_error" : "pvOff") : this.late ? "vsSoon" : "vsIsOff"
					);
			}
			Safe.card();
			/* put away meanwhile: now nobody looks once a second (due). What a lost answer may have left open is closed at once */
			if (document.hidden) this.due(true);
			return ok;
		});
	},
	/* is it certain that nobody can see the home, and that nothing is on its way that would open it? */
	get shutUp() {
		const m = this.mem;
		return [false, null].includes(m.srv) && !m.fly?.length;
	},
	/* 見せない was said, and it is not certain yet that the server has heard it */
	get late() {
		const m = this.mem;
		return m.on !== undefined && !m.on && !this.shutUp;
	},
	/* this device gives the account up (設定, この端末のデータも消す): nobody could close the home later. A little longer than one request may take (Net). The answer is empty when nobody can see the home,
	   otherwise it is the sentence for the student: friends see it, or perhaps they do (this device has never heard how it is: a new phone, and no connection since) */
	async bye() {
		/* no server file, or the account has gone to another phone together with the home */
		if (this.lv < 16 || Presence.left) return "";
		const m = this.mem,
			say = m.srv === undefined && m.on === undefined ? "wp2Maybe" : "wp2Home";
		let ok = false;
		for (let i = 0; i < 3 && !ok; i++) {
			/* from now on nothing opens the home any more, in no tab. Said anew every time: the device may have slept in between */
			this.keep({bye: now()});
			if (
				!this.shutUp &&
				!(
					Presence.online &&
					(await Promise.race([this.put(false), new Promise(r => setTimeout(r, 9e3))])) === "ok"
				)
			)
				break;
			/* what another tab has sent just before it knew of this is heard a moment later. Slept for longer than the mark holds: once more, for a 見せる that slept as well goes on now */
			await store.doubt();
			ok = this.shutUp && this.goes(this.mem);
		}
		/* it did not work, and perhaps the student leaves it at that: then everything is as it was */
		if (!ok) this.keep({bye: 0});
		/* or it has just been heard that the account has gone to another phone */
		return ok || Presence.left ? "" : say;
	},
	/* once a second (Presence). leaving: the page is being put away */
	due(leaving) {
		if (!store.awake()) {
			/* put away in that very moment: as soon as it is over */
			if (leaving) store.rouse.then(() => document.hidden && this.due(true));
			return;
		}
		/* locked, stopped or no friend any more while the way was still going on */
		if (this.of && !switching) {
			if (!this.on || !Friends.list.some(f => f.state === "friend" && f.handle === this.of.handle))
				this.end();
			else if (!leaving) this.readOpen();
		}
		if (!Presence.online) return;
		const n = performance.now();
		/* the last chance for a while: what has to be closed does not wait for its turn */
		if (leaving) {
			this.rest.k = null;
			const k = this.next(true);
			if (k === false || (k === "ask" && Lock.on)) this.put(false).then(() => Safe.card());
		} else if (!this.waits && this.next() !== null) this.step();
		if (!this.on) return;
		const home = P.mine && !visiting();
		if (!home) {
			this.asked = false;
			this.homeAt = -1e9;
		} else if (leaving);
		else if (this.asked) this.card();
		else if (document.documentElement.dataset.ready === "home" && n > this.homeAt) {
			this.homeAt = n + 20e3;
			this.queue(() => this.state());
		}
		const m = this.mem;
		if (!m.on || m.srv !== true || (!leaving && (n - this.lookAt < 5e3 || n - this.sentAt < 60e3))) return;
		this.lookAt = n;
		if (this.sum(this.mine()) !== m.sent) this.send();
	},
	/* the account for which the server has said on this page how it is. Whoever has once answered the question asks it once on every page: so a mistake does not live long */
	knew: null,
	homeAt: -1e9,
	/* asked every time My Home opens, and by step(): is it shown, and who came since? True when there was an answer that counts */
	async state() {
		const same = this.watch(),
			d = await this.tell("home_state", {p_seen: this.mem.seen || null}),
			m = this.mem;
		/* something was pressed or sent meanwhile: this answer is an old one */
		if (!d || typeof d !== "object" || !same()) return false;
		const v = typeof d.on === "boolean" ? d.on : null;
		this.knew = Presence.uid;
		/* a no stays a no. Any other wish is what the server says, when this device never knew it or was wrong about what is there */
		const wrong = m.on === undefined || (m.on !== false && ![undefined, v].includes(m.srv));
		this.keep({srv: v, ...(wrong ? {on: v} : {})});
		if (Lock.on) return true;
		this.asked = P.mine && !visiting();
		this.came = (Array.isArray(d.came) ? d.came : []).filter(c => c?.id > (m.seen || 0));
		Safe.card();
		this.card();
		return true;
	},
	/* in My Home, when nothing else is on the screen: who came, said once; the question. Closed without an answer it comes once a day, on three days: after that the switch in 設定 is enough */
	card() {
		if (!P.mine || visiting()) return;
		const day = dayKey(now()),
			ask =
				this.mem.on === null &&
				Friends.ready &&
				Friends.ids.size &&
				this.mem.askD !== day &&
				!(this.mem.asks > 2);
		if (
			!(this.came.length || ask) ||
			S.phase !== "idle" ||
			P.homeSit ||
			switching ||
			curView !== "room" ||
			!$("travel").hidden ||
			!$("myAct").hidden ||
			document.querySelector("dialog[open]") ||
			["bcard", "places", "friends", "drawer", "reward", "coach"].some(isUp)
		)
			return;
		Hint.hide();
		const c = $("bcard"),
			l = this.came;
		c.className = "bcard mid vs-c";
		c.dataset.k = "";
		if (l.length) {
			this.came = [];
			this.keep({seen: Math.max(...l.map(x => x.id))});
			const two = l.slice(0, 2).map(x => this.name(x)),
				k = l.length > 2 ? "vsMany" : "vsList",
				n = l.length - 2;
			Toast.say(t(k, {l: two.join("、"), n}), document.body);
			c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><div class="vs-w" aria-hidden="true">${l
				.slice(0, 5)
				.map(
					x =>
						`<span class="u-face">${faceOf(x.handle, Friends.list.find(f => f.handle === x.handle)?.color)}</span>`
				)
				.join(
					""
				)}</div><h3 id="bcT">${esc(t(k, {l: "\n", n})).replace("\n", () => two.map((x, i) => `<span class="vs-n">${esc(x) + (two[i + 1] ? "、" : "")}</span>`).join(""))}</h3>`;
		} else {
			this.keep({askD: day, asks: (this.mem.asks || 0) + 1});
			Toast.say(t("vsAskT") + t("vsAskP"), document.body);
			c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><h3 id="bcT">${esc(t("vsAskT"))}</h3><p>${esc(t("vsAskP"))}</p><div class="acts"><button type="button" class="btn main" data-v="1">${esc(t("vsYes"))}</button><button type="button" class="btn" data-v="">${esc(t("vsNot"))}</button></div>`;
		}
		c.hidden = false;
		const shut = keys => {
			closeCard();
			if (keys) hold("b-inv");
		};
		c.querySelector(".x").onclick = () => shut(byKeys());
		for (const b of c.querySelectorAll("[data-v]"))
			b.onclick = async () => {
				const keys = byKeys(),
					both = [...c.querySelectorAll("[data-v]")];
				for (const x of both) x.disabled = true;
				const said = this.show(!!b.dataset.v);
				if (b.dataset.v) {
					/* a slow line: one button is left, and it says that the app is waiting */
					const slow = setTimeout(() => {
						b.textContent = t("vsWait");
						for (const x of both) x.hidden = x !== b;
					}, 600);
					await said;
					clearTimeout(slow);
				}
				/* closed meanwhile, and another card has come */
				if (b.isConnected && !c.hidden) shut(keys);
			};
	}
};
$("b-vch").onclick = () => Visit.cheer();
$("b-vbye").onclick = async () => {
	const keys = byKeys();
	await Visit.end();
	if (keys && !visiting()) hold("placeChip");
};
$("homeOn").onchange = e => Visit.show(e.target.checked);
/* put away: what has to be closed is sent at once. Back in My Home after a while: who came is asked anew */
let awayAt = 0;
document.addEventListener("visibilitychange", () => {
	if (document.hidden) {
		awayAt = now();
		Visit.due(true);
	} else if (awayAt && now() - awayAt > 5 * 60e3) {
		Visit.asked = false;
		Visit.homeAt = -1e9;
	}
});
