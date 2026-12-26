/* あんしんロック: a number that keeps chat and friends closed. */
/* ---- links: written by tools/fmt.mjs ---- */
import {Ask, Safe} from "./safe.js";
import {$, esc, isObj} from "./base.js";
import {P, now, saveP, setP, t} from "./prefs.js";
import {msg} from "./toast.js";
import {Presence} from "./presence.js";
import {Chat} from "./chat.js";
import {Friends} from "./friends.js";
import {Groups} from "./groups.js";
import {Circle} from "./circle.js";
import {Visit} from "./visit.js";
import {changed} from "./profile.js";
export {pbkdf, hexOf, Lock};
/* ---- end of links ---- */
/* what a code is turned into before it is kept or sent: nobody can read the code from it */
const pbkdf = async (code, salt, n, bits) => {
	const e = new TextEncoder(),
		k = await crypto.subtle.importKey("raw", e.encode(code), "PBKDF2", false, ["deriveBits"]);
	return new Uint8Array(
		await crypto.subtle.deriveBits(
			{name: "PBKDF2", hash: "SHA-256", salt: e.encode(salt), iterations: n},
			k,
			bits
		)
	);
};
const hexOf = b => Array.from(b, x => x.toString(16).padStart(2, "0")).join("");
const Lock = {
	/* only over https (and on this computer itself) */
	can: !!globalThis.crypto?.subtle,
	ok: x => isObj(x) && /^[0-9a-f]{32}$/.test(x.s) && /^[0-9a-f]{64}$/.test(x.h),
	get on() {
		return this.ok(P.lock);
	},
	hash: async (code, s) => hexOf(await pbkdf(code, s, 200000, 256)),
	/* what the server says the time is, as long as there is a connection */
	now: () => (Presence.online && Presence.srv0 ? Presence.srv0 + performance.now() : now()),
	day: at => `${new Date(at).getMonth() + 1}月${new Date(at).getDate()}日`,
	/* the sentence in the place of what is closed */
	box: k =>
		`<p class="calmline">${esc(t(k))}</p><div class="askacts"><button type="button" class="btn" data-lock>${esc(t("lkOff"))}</button></div>`,
	/* friends come to the home from this device. An account that has gone to another phone has taken it along */
	get home() {
		return !!Visit.mem.on && !(Presence.left && !Presence.wiped);
	},
	draw() {
		$("lockCard").hidden = !this.can && !this.on;
		const f = this.on && P.lock.free;
		$("lkSay").textContent =
			t(this.on ? "lkSayOn" : "lkSayOff") +
			/* locked without a connection: friends see the home until the server has heard of it */
			(this.home ? t(!this.on ? "lkHomeOff" : Visit.shutUp ? "lkHomeOn" : "lkHomeSoon") : "") +
			(f ? t("lkSayFree", {d: this.day(f)}) : "");
		$("lkGo").textContent = t(this.on ? "lkOff" : "lkOn");
	},
	/* everything that depends on it */
	all() {
		Safe.card();
		if (!$("friends").hidden) Friends.render();
		Chat.render();
		changed();
	},
	/* the server follows: no request from strangers, no room for friends. Tried again with every round until it has answered (the lock can be set without a connection) */
	telling: false,
	async tell() {
		if (this.telling || !this.on || !Presence.online || !(Safe.st?.strangers || Safe.st?.room)) return;
		this.telling = true;
		try {
			const {data, error} = await Presence.sb.rpc("set_privacy", {p_strangers: false, p_room: false});
			if (!error && data) Safe.take(data);
		} catch (e) {}
		this.telling = false;
	},
	/* locked on this page or in another tab: nothing of friends, groups and chat stays behind */
	shut() {
		Chat.close();
		Chat.sendOff();
		this.tell();
		Friends.list = [];
		Friends.ids = new Set();
		Friends.offerH = "";
		$("frDot").hidden = true;
		Object.assign(Groups, {list: null, view: 0, detail: null, mode: "", found: null, pend: ""});
		Circle.shut();
		Visit.shut();
	},
	/* another tab has locked or unlocked */
	came() {
		if (this.on) this.shut();
		else Friends.at = -1e9;
		this.all();
	},
	pin: (id, label) =>
		`<label class="f" for="${id}">${esc(t(label))}</label><input type="text" class="pin" id="${id}" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off">`,
	val: id => $(id).value.normalize("NFKC").trim(),
	start() {
		Ask.show(
			t("lkOn"),
			`<form class="lockf"><p>${esc(t("lkSetP"))}</p>${this.pin("lkA", "lkNew")}${this.pin("lkB", "lkNew2")}<p class="note">${esc(t("lkWarn"))}</p><p class="msg err" role="alert"></p><div class="askacts"><button type="submit" class="btn main">${esc(t("lkOn"))}</button></div></form>`,
			"lock"
		);
		const f = $("askB").querySelector("form"),
			say = (k, id) => {
				f.querySelector(".err").textContent = t(k);
				$(id).focus();
			};
		f.onsubmit = async e => {
			e.preventDefault();
			const a = this.val("lkA");
			if (!/^\d{4}$/.test(a)) return say("lkBad4", "lkA");
			if (/^(\d)\1{3}$/.test(a) || "01234567890".includes(a) || "09876543210".includes(a))
				return say("lkEasy", "lkA");
			if (this.val("lkB") !== a) return say("lkDiff", "lkB");
			f.querySelector("button").disabled = true;
			const s = hexOf(crypto.getRandomValues(new Uint8Array(16)));
			setP({lock: {s, h: await this.hash(a, s), at: Date.now(), n: 0, w: 0, free: 0}, chatOff: true});
			this.shut();
			Ask.close();
			this.all();
			msg("lkDone");
		};
	},
	/* the number of the parent: true when it is right */
	pass(title, text = "") {
		return new Promise(done => {
			const d = Ask.show(
				title,
				`<form class="lockf">${text ? `<p>${esc(text)}</p>` : ""}${this.pin("lkA", "lkPin")}<p class="msg err" role="alert"></p><div class="askacts"><button type="submit" class="btn main">${esc(t("lkNext"))}</button>${P.lock.free ? "" : `<button type="button" class="btn quiet" data-forgot>${esc(t("lkForgot"))}</button>`}</div></form>`,
				"lock"
			);
			const f = $("askB").querySelector("form"),
				err = f.querySelector(".err");
			d.addEventListener("close", () => done(false), {once: true});
			f.onsubmit = async e => {
				e.preventDefault();
				const L = P.lock;
				if (!L) return done(true);
				const wait = () => Math.ceil((L.w - this.now()) / 60e3);
				if (wait() > 0) return void (err.textContent = t("lkWait", {m: wait()}));
				const v = this.val("lkA");
				if (!/^\d{4}$/.test(v)) return void (err.textContent = t("lkBad4"));
				const b = f.querySelector("[type=submit]");
				b.disabled = true;
				const right = (await this.hash(v, L.s)) === L.h;
				b.disabled = false;
				L.n = right ? 0 : (L.n || 0) + 1;
				/* after every fifth wrong number a pause: 10 minutes, then twice as long each time, a day at most */
				L.w = !right && L.n % 5 === 0 ? this.now() + Math.min(864e5, 6e5 * 2 ** (L.n / 5 - 1)) : 0;
				saveP();
				if (right) return done(true);
				err.textContent = L.w ? t("lkWait", {m: wait()}) : t("lkWrong");
				$("lkA").value = "";
				$("lkA").focus();
			};
			const g = f.querySelector("[data-forgot]");
			if (g)
				g.onclick = async () => {
					if (!(await Ask.yes(t("lkForgot"), t("lkForgotP"), t("lkForgotGo"), true)) || !P.lock) return;
					P.lock.free = this.now() + 7 * 864e5;
					saveP();
					this.draw();
					msg("lkForgotOk", {d: this.day(P.lock.free)});
				};
		});
	},
	async off() {
		if (!this.on) return;
		const f = P.lock.free;
		if (
			!(await (f && this.now() >= f
				? Ask.yes(t("lkOff"), t("lkFreeP"), t("lkOff"), true)
				: this.pass(t("lkOff"))))
		)
			return;
		Ask.close();
		setP({lock: null});
		Friends.at = -1e9;
		this.all();
		if (Friends.ready) Friends.claim().catch(() => {});
		msg(this.home && !Safe.ban() ? "lkGoneH" : "lkGone");
	}
};
document.addEventListener("click", e => {
	if (e.target.closest("[data-lock]")) Lock.off();
});
