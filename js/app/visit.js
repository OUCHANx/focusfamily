/* Visits: the homes of friends one can go to, the visit itself, and what friends may see of one's own home (schema16.sql). */
/* ---- links: written by tools/fmt.mjs ---- */
import {Circle} from "./circle.js";
import {I18N} from "./words.js";
import {$, dayKey, esc, isUp} from "./base.js";
import {store} from "./store.js";
import {AVX, P, hash, now, placeNow, setPlace, t, visiting} from "./prefs.js";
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
	vsTold: "行くと、相手にあなたの名前が伝わります。",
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
	vsList: "{l}が遊びに来ました",
	vsMany: "{l}、ほか{n}人が遊びに来ました"
});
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
	/* what this device knows about the own home: {u: account, on: what the student wants (true | false | null: not answered yet), held: the lock for families has closed it, sent: what was sent last (hash),
	   seen: the last visit that was told, askD, asks: the day of the last question and how many there were}. Never in a backup, and read anew every time: another tab may have changed it */
	get mem() {
		const m = store.get("visit", {});
		return m.u && Presence.uid && m.u !== Presence.uid ? {} : m;
	},
	keep(x) {
		store.set("visit", {...this.mem, ...x, u: Presence.uid});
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
		const l = await Circle.rpc("homes_open");
		if (!Array.isArray(l)) return;
		const old = this.openWas;
		this.openWas = hash(JSON.stringify(l));
		if (this.openWas === old || !(l.length || this.open.length)) return;
		this.looks = new Map(l.filter(x => typeof x?.h === "string").map(x => [x.h, this.look(x.look, "")]));
		this.open = [...this.looks.keys()];
		Friends.soft();
	},
	/* who is no friend any more: the home is closed at once, and whoever is there goes home */
	drop(ok) {
		this.open = this.open.filter(ok);
		this.openWas = 0;
		if (this.of && !ok(this.of.handle)) this.end();
	},
	/* the lock for families, another account */
	shut() {
		Object.assign(this, {open: [], openAt: -1e9, openWas: 0, all: false, asked: false});
		if (this.of) this.end();
	},
	forget() {
		this.shut();
		store.set("visit", {});
	},
	/* ---- there and back ---- */
	busy() {
		if (!["focus", "paused", "exam"].includes(S.phase)) return false;
		msg("vsBusy");
		return true;
	},
	async go(h) {
		if (switching || this.going || this.busy()) return;
		const clear = () => {
			Bar.shut();
			Bar.world();
			$("places").hidden = true;
			if (!$("bcard").hidden) closeCard();
		};
		/* already there: the garden is shown again, and the friend waves */
		if (this.of?.handle === h) {
			clear();
			return void Map3D.greet?.();
		}
		this.going = true;
		/* on a slow line the way begins before the answer is there: a tap that shows nothing is pressed twice */
		let off = false;
		const f = Friends.list.find(x => x.handle === h),
			start = g => {
				if (off) return;
				off = true;
				clear();
				Travel.start("my", t("vsWay", {n: this.name(g)}));
			},
			late = setTimeout(() => f && this.going && !switching && start(f), 400);
		try {
			/* where no 3D stands there is nothing to go to, and the friend is told of nobody */
			const g = this.on && !No3D.why ? this.read(await Circle.rpc("home_visit", {p_who: h}), h) : null;
			if (!g) {
				this.open = this.open.filter(x => x !== h);
				Object.assign(this, {openAt: -1e9, openWas: 0});
				Friends.soft();
				return msg("vsNo");
			}
			this.looks.set(h, g.look);
			/* the answer took a moment: a session may have begun, or the student has gone somewhere else */
			if (switching || this.busy()) return;
			start(g);
			await walk(() => {
				g.chair = this.of ? this.of.chair : P.seat;
				giveSeat();
				g.from = this.of?.from || placeNow();
				this.guest = g;
				setPlace({home: true, desk: false, visit: true}, {keep: false});
			});
			if (!this.of) return;
			if (No3D.why) {
				await this.end();
				return msg("vsNo");
			}
			this.at = performance.now();
			Toast.say(t("vsHome", {n: this.name(g)}), document.body);
		} finally {
			this.going = false;
			clearTimeout(late);
			await Travel.end();
			if (this.of) Map3D.arrive?.();
		}
	},
	/* back to where the student was, on the same chair when nobody has taken it. on: the way leads on at once, so the town between is not drawn */
	async end(on) {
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
			if (typeof k !== "string" || !Object.hasOwn(CATALOG, k) || ![a, b, r].every(Number.isInteger)) continue;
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
				.filter(
					i =>
						Object.hasOwn(CATALOG, i.t) && [i.x, i.z, i.r].every(v => Number.isInteger(v) && v >= 0 && v < 20)
				)
				.slice(0, 400)
				.map(i => [i.t, i.x, i.z, i.r % 4]),
			look: this.look(P.lent ? P.lent.a : AVX(), P.color)
		};
	},
	/* on: shows the home. Without it only a home that is shown gets the new garden and the new look, and the server says "off" when it is not: so a save that comes late, or from another tab, never opens
	   what was closed. What was taken is remembered, so nothing is sent twice */
	async send(on) {
		const x = this.mine(),
			h = hash(JSON.stringify([x.items, x.look])),
			k = this.turn;
		this.sentAt = performance.now();
		const r = await Circle.rpc("home_save", {p: on ? {on: true, ...x} : x});
		if (r === "ok" || r === "bad") this.keep({sent: h});
		if (r === "off" && k === this.turn) {
			this.keep({on: false, sent: 0});
			Safe.card();
		}
		if (r === "slow") this.sentAt += 600e3;
		return r;
	},
	/* the switch in the settings and the two buttons of the card, one after the other: what was pressed last counts */
	turn: 0,
	line: Promise.resolve(),
	show(v) {
		this.turn++;
		const f = () => this.change(v);
		return (this.line = this.line.then(f, f));
	},
	async change(v) {
		const r = v ? await this.send(true) : await Circle.rpc("home_save", {p: {on: false}});
		if (r === "ok") {
			this.keep(v ? {on: true} : {on: false, sent: 0});
			msg(v ? "vsIsOn" : "vsIsOff");
		} else msg(Presence.online ? "fr_error" : "pvOff");
		Safe.card();
		return r === "ok";
	},
	/* the lock for families closes the home as well; without the lock it is as the student wanted it. Tried again until the server has answered */
	holdAt: -1e9,
	async hold(v) {
		this.holdAt = performance.now();
		this.turn++;
		const r = v ? await this.under("home_save", {p: {on: false}}) : await this.send(true);
		if (r === "ok") this.keep(v ? {held: true, sent: 0} : {held: false});
		if (r === "slow") this.holdAt += 600e3;
	},
	/* Circle.rpc lets nothing through under the lock */
	under: (n, a) =>
		Presence.sb.rpc(n, a).then(
			x => x.data,
			() => null
		),
	/* once a second (Presence). leaving: the page is being put away */
	due(leaving) {
		/* locked, stopped or no friend any more while the way was still going on */
		if (
			this.of &&
			!switching &&
			(!this.on || !Friends.list.some(f => f.state === "friend" && f.handle === this.of.handle))
		)
			this.end();
		if (!Presence.online) return;
		const m = this.mem,
			n = performance.now();
		if (m.on && Lock.on !== !!m.held && n - this.holdAt > 20e3) this.hold(Lock.on);
		/* the account has come from another phone: asked once, so that the switch in 設定 says how it is, and the lock knows of the home */
		if (Circle.lv >= 16 && m.on === undefined && !this.asked && this.knew !== Presence.uid) {
			this.knew = Presence.uid;
			this.state();
		}
		if (!this.on || m.held) return;
		const home = P.mine && !visiting();
		if (!home) this.asked = false;
		else if (!leaving && !this.asked && document.documentElement.dataset.ready === "home") this.state();
		else if (!leaving) this.card();
		if (!m.on || (!leaving && (n - this.lookAt < 5e3 || n - this.sentAt < 60e3))) return;
		this.lookAt = n;
		const x = this.mine();
		if (hash(JSON.stringify([x.items, x.look])) !== m.sent) this.send();
	},
	knew: null,
	/* asked once every time My Home opens: is it shown, and who came since */
	async state() {
		const k = this.turn;
		this.asked = P.mine && !visiting();
		const d = await (Lock.on ? this.under : Circle.rpc).call(Circle, "home_state", {
			p_seen: this.mem.seen || null
		});
		if (!d || typeof d !== "object" || k !== this.turn) return;
		this.keep({on: typeof d.on === "boolean" ? d.on : null});
		if (Lock.on) return;
		this.came = (Array.isArray(d.came) ? d.came : []).filter(c => c?.id > (this.mem.seen || 0));
		Safe.card();
		this.card();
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
				)}</div><h3 id="bcT">${esc(t(k, {l: "\n", n})).replace("\n", () => two.map(x => `<span class="vs-n">${esc(x)}</span>`).join("、"))}</h3>`;
		} else {
			this.keep({askD: day, asks: (this.mem.asks || 0) + 1});
			Toast.say(t("vsAskT") + t("vsAskP"), document.body);
			c.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><h3 id="bcT">${esc(t("vsAskT"))}</h3><p>${esc(t("vsAskP"))}</p><div class="acts"><button type="button" class="btn main" data-v="1">${esc(t("vsYes"))}</button><button type="button" class="btn" data-v="">${esc(t("vsNot"))}</button></div>`;
		}
		c.hidden = false;
		c.querySelector(".x").onclick = closeCard;
		for (const b of c.querySelectorAll("[data-v]"))
			b.onclick = async () => {
				for (const x of c.querySelectorAll("[data-v]")) x.disabled = true;
				await this.show(!!b.dataset.v);
				closeCard();
			};
	}
};
$("b-vch").onclick = () => Visit.cheer();
$("b-vbye").onclick = () => Visit.end();
$("homeOn").onchange = e => Visit.show(e.target.checked);
document.addEventListener("visibilitychange", () => document.hidden && Visit.due(true));
