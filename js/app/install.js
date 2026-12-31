/* A new version of the app, the home screen, and the files kept for a visit without a connection. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./settings.js";
import {I18N} from "./words.js";
import {$, asset, dayKey, esc} from "./base.js";
import {store} from "./store.js";
import {P, now, setP, t} from "./prefs.js";
import {sessions, track} from "./records.js";
import {S} from "./clock.js";
import {msg} from "./toast.js";
import {Presence} from "./presence.js";
import {Chat} from "./chat.js";
import {Friends} from "./friends.js";
import {Groups} from "./groups.js";
import {Circle} from "./circle.js";
import {Ask, Safe} from "./safe.js";
import {Lock} from "./lock.js";
import {Move, Wipe} from "./move.js";
import {Blocks} from "./people.js";
import {Quality, redraw3D} from "./map3d.js";
import {lettersName} from "./look.js";
import {Backup} from "./backup.js";
export {Ver, Install, keepFiles};
/* ---- end of links ---- */
/* ================= a new version =================
   version.json is asked for when the page is looked at again and every 30 minutes. The page never opens again by itself: a chip offers it, and never during a session. */
Object.assign(I18N.ja, {
	verNew: "新しいバージョンがあります",
	verGo: "更新する",
	verNo: "バージョン {v}"
});
const Ver = {
	next: "" /* the newer version that is waiting */,
	shut: "" /* closed with ✕: not shown again before the next version */,
	at: Date.now(),
	async look() {
		this.at = Date.now();
		try {
			const {v} = await (await fetch("version.json", {cache: "no-store"})).json();
			/* just updated, but the page itself has not reached every server yet: do not ask again and again */
			const tried = sessionStorage.getItem("focusfamily.ver");
			if (/^[\d.]{8,16}$/.test(v) && v.localeCompare(APP_VER, "en", {numeric: true}) > 0 && v !== tried)
				this.next = v;
			else this.next = "";
			/* worker.js fetches it now: 「更新する」 then opens it at once, on a slow line too */
			if (this.next) navigator.serviceWorker?.controller?.postMessage({next: this.next});
		} catch (e) {}
		this.draw();
	},
	draw() {
		const el = $("newver");
		el.hidden = !this.next || this.next === this.shut || S.phase !== "idle";
		if (el.hidden || el.firstChild) return;
		el.innerHTML = `<span>${esc(t("verNew"))}</span><button type="button" class="btn">${esc(t("verGo"))}</button><button type="button" class="x" aria-label="閉じる">✕</button>`;
		el.querySelector(".x").onclick = () => {
			this.shut = this.next;
			this.draw();
		};
		el.querySelector(".btn").onclick = () => {
			if (S.phase !== "idle") return this.draw();
			try {
				sessionStorage.setItem("focusfamily.ver", this.next);
			} catch (e) {}
			track("update", {v: this.next});
			location.reload();
		};
	}
};
$("ver").textContent = t("verNo", {v: APP_VER});
document.addEventListener("visibilitychange", () => {
	if (!document.hidden && Date.now() - Ver.at > 60e3) Ver.look();
});
setInterval(() => document.hidden || Ver.look(), 30 * 60e3);
/* the page may have come from the kept copy (weak connection): asked once the start is over */
setTimeout(() => Ver.look(), 8e3);
/* ================= home screen =================
   Offered on the reward card of the second finished session (the first card explains あかり) and once more on another day; never inside the installed app. Chrome and Android show their own prompt (pwaEv).
   On iPhone and iPad the app on the home screen begins empty (its storage is its own), so the steps start with a copy of the backup and end with putting it back; Install.first() offers that on its first screen. */
Object.assign(I18N.ja, {
	insOffer: "ホーム画面に追加すると、アプリのようにすぐ開けます。",
	insOfferPc: "アプリとして追加すると、すぐに開けます。",
	insHow: "やり方を見る",
	insDone: "追加しました。つぎからは、そこから開けます。",
	insLater: "「設定」から、いつでも追加できます。",
	insP: "ホーム画面のアプリは、はじめは空です。記録をコピーして持っていきます。",
	ins1: "いまの記録をコピーします。",
	ins1ok: "コピーしました。はりつけるまで、ほかの文字はコピーしないでください。",
	ins2: "共有ボタンをおします。画面の下か右上、または「…」の中にあります。",
	ins3: "「ホーム画面に追加」を選んで、「追加」をおします。",
	ins4: "ホーム画面のFocusfamilyを開きます。「バックアップから戻す」を選んで、はりつけます。",
	insFr: "友だちとグループは、ホーム画面のアプリでもう一度つなぎます。",
	insOld: "前に使っていた記録を、ここに戻せます。",
	insMvP: "ホーム画面のアプリは、はじめは空です。記録も友だちも、引っこしコードで持っていきます。",
	insMv1: "引っこしコードを作って、コピーします。10分間、1回だけ使えます。だれにも教えないでください。",
	insMv4: "ホーム画面のFocusfamilyを開きます。「引っこしコードを入れる」を押して、はりつけます。"
});
let pwaEv = null;
addEventListener("beforeinstallprompt", e => {
	e.preventDefault();
	pwaEv = e;
});
const Install = {
	on: matchMedia("(display-mode: standalone)").matches || navigator.standalone === true,
	/* a browser on iPhone or iPad that has 「ホーム画面に追加」 (not the small browsers inside other apps) */
	ios:
		(/iP(hone|ad|od)/.test(navigator.userAgent) ||
			(/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)) &&
		/Safari\//.test(navigator.userAgent) &&
		!/Line\/|Instagram|FBA[NV]|Twitter|TikTok|musical_ly|YJApp|GSA\//.test(navigator.userAgent),
	mates: () => !!(Friends.list?.length || Groups.list?.length),
	ok(how) {
		if (P.instOk) return;
		setP({instOk: true});
		track("install_ok", {how});
	},
	async prompt() {
		const e = pwaEv;
		pwaEv = null;
		e.prompt();
		return (await e.userChoice).outcome === "accepted";
	},
	/* the account can go along with a code (Move) */
	code: () => Move.can() && Presence.online,
	/* without the code friends stay with the browser on iPhone, so somebody who has some is not talked into it */
	due() {
		return (
			!this.on &&
			(P.inst?.n || 0) < 2 &&
			P.inst?.d !== dayKey(now()) &&
			!!(pwaEv || (this.ios && (!this.mates() || this.code())))
		);
	},
	offer(el) {
		setP({inst: {n: (P.inst?.n || 0) + 1, d: dayKey(now())}});
		track("install_shown", {how: pwaEv ? "prompt" : "ios", at: "reward"});
		const d = document.createElement("div");
		d.className = "bkr";
		d.innerHTML = `<p role="status">${esc(t(matchMedia("(pointer:coarse)").matches ? "insOffer" : "insOfferPc"))}</p><button type="button" class="btn">${esc(t(pwaEv ? "pwaBtn" : "insHow"))}</button>`;
		d.querySelector("button").onclick = async () => {
			if (!pwaEv) return this.steps();
			const ok = await this.prompt();
			d.querySelector("p").textContent = t(ok ? "insDone" : "insLater");
			d.querySelector("button").remove();
		};
		el.querySelector(".racts").prepend(d);
	},
	steps() {
		const mv = this.code();
		$("insFr").hidden = mv || !this.mates();
		$("insP").textContent = t(mv ? "insMvP" : "insP");
		$("ins1").textContent = t(mv ? "insMv1" : "ins1");
		$("ins4").textContent = t(mv ? "insMv4" : "ins4");
		$("insCopy").hidden = false;
		$("insCopy").textContent = t(mv ? "mvMake" : "bkCopy");
		$("insCopy").dataset.mv = mv ? "1" : "";
		$("insCode").innerHTML = "";
		$("inst").showModal();
	},
	/* the first screen of the empty app on the home screen */
	first() {
		if (this.on) this.ok("open");
		if (!this.on || P.avatar || sessions.length || !$("cc").open) return;
		const d = document.createElement("div");
		d.className = "insold";
		d.innerHTML = `<p>${esc(t("insOld"))}</p><button type="button" class="btn">${esc(t("bkBack"))}</button>`;
		d.querySelector("button").onclick = () => Backup.open();
		$("cc").querySelector(".sh").after(d);
		/* here the way from an old phone stands on top, too */
		$("cc").querySelector(".mvfirst")?.remove();
		Move.first();
	}
};
addEventListener("appinstalled", () => Install.ok("prompt"));
$("insCopy").onclick = async () => {
	const b = $("insCopy");
	if (b.dataset.mv === "2") return Move.copy(b);
	if (b.dataset.mv) {
		b.disabled = true;
		b.textContent = t("mvMaking");
		const stuck = Move.live() ? "" : await Move.make().catch(() => "mvNet");
		b.disabled = false;
		b.textContent = t(stuck ? "mvMake" : "mvCopy");
		if (stuck) return void ($("insCode").innerHTML = `<p class="msg err">${esc(t(stuck))}</p>`);
		$("insCode").innerHTML = Move.big(Move.mine.code);
		b.dataset.mv = "2";
		return;
	}
	const ok = await Backup.copy();
	$("ins1").textContent = t(ok ? "ins1ok" : "bkNoCopy");
	if (ok) $("insCopy").hidden = true;
};
$("inst").addEventListener("click", e => {
	if (e.target.closest(".close") || e.target === $("inst")) $("inst").close();
});
/* the first visit loads its files before the service worker watches: once the picture stands, it is told which files that were, so that the next visit opens without a connection */
let filesKept = false;
function keepFiles() {
	if (filesKept || !("serviceWorker" in navigator)) return;
	filesKept = true;
	const sw = navigator.serviceWorker,
		/* every address of this version: what is not in the list belongs to an older one and is thrown away */
		files = Object.keys(FILES).map(asset),
		/* the small pictures of the rooms, which the first visit did not show yet. The large pictures (0.5 MB) are kept one by one when they are looked at; without a connection the small one takes the place */
		more = ["js/qr.js", "js/week.js", "js/share.js", "js/story.js", "js/letters.js"]
			.concat(Object.keys(FILES).filter(f => f.startsWith("places/s/")))
			.map(asset);
	const tell = async () => {
		const r = await sw.ready;
		/* a newer worker that waits beside the old one stores the files too */
		(r.waiting || r.active)?.postMessage({
			files,
			keep: performance
				.getEntriesByType("resource")
				.map(e => e.name)
				.filter(u => u.startsWith(location.origin))
				.concat(more),
			waits: !!r.waiting,
			page: location.href.split("#")[0]
		});
	};
	/* at once, because a first visit can be short; again for what came a little later, and when a newer worker is ready */
	tell();
	setTimeout(tell, 10e3);
	sw.ready.then(r => {
		const wait = w => w?.addEventListener("statechange", () => w.state === "installed" && tell());
		wait(r.installing);
		r.addEventListener("updatefound", () => wait(r.installing));
	});
	/* the first versions had their worker in sw.js: worker.js replaces it once nothing has been loaded for 3 seconds (why: see worker.js) */
	let n = -1,
		still = 0;
	const quiet = setInterval(() => {
		const k = performance.getEntriesByType("resource").length;
		still = k === n && [...document.images].every(i => i.complete || i.loading === "lazy") ? still + 1 : 0;
		n = k;
		if (still < 3) return;
		clearInterval(quiet);
		addWorker();
	}, 1e3);
}
const addWorker = () =>
	navigator.serviceWorker.register("worker.js", {updateViaCache: "none"}).catch(() => {});
if ("serviceWorker" in navigator && location.protocol !== "file:")
	addEventListener("load", async () => {
		const r = await navigator.serviceWorker.getRegistration().catch(() => {});
		if (!r?.active || r.active.scriptURL.endsWith("/worker.js")) addWorker();
	});
$("pwaBtn").onclick = async () => {
	const n = $("pwaNote"),
		say = k => {
			n.hidden = false;
			n.textContent = t(k);
		};
	if (Install.on) return say("pwaAlready");
	if (pwaEv || Install.ios) track("install_shown", {how: pwaEv ? "prompt" : "ios", at: "prefs"});
	if (pwaEv) return say((await Install.prompt()) ? "pwaDone" : "pwaLater");
	if (Install.ios) return Install.steps();
	say(/iP(hone|ad|od)/.test(navigator.userAgent) ? "pwaIos" : "pwaOther");
};
$("strict").onchange = e => {
	setP({strict: e.target.checked});
};
$("chatOn").onchange = e => {
	/* the rules come first here too */
	if (e.target.checked && !(P.chatYes && Chat.grown())) return Safe.gate();
	setP({chatOff: !e.target.checked});
	Chat.render();
	Chat.sendOff();
};
$("roomOn").onchange = e => Safe.set({p_room: e.target.checked});
$("boardOff").onchange = e => Circle.social({p_board: !e.target.checked});
$("totalOn").onchange = async e => {
	/* what stands on the server follows at once: the totals, or nothing */
	if (await Circle.social({p_totals: e.target.checked})) Presence.profile();
};
$("askOn").onchange = async e => {
	/* on only after the month of birth is answered: it is asked here, the switch follows the answer */
	if (e.target.checked && Chat.grown() == null && !(await Safe.askAge())) return Safe.card();
	Safe.set({p_strangers: $("askOn").checked});
};
$("b-age").onclick = () => Safe.askAge();
$("b-blk").onclick = () => Blocks.open();
$("b-mvOut").onclick = () => Move.out();
$("b-mvIn").onclick = () => Move.in();
$("b-export").onclick = () => Wipe.save();
$("b-wipe").onclick = () => Wipe.open();
$("b-lock").onclick = () => (Lock.on ? Lock.off() : Lock.start());
$("b-link").onclick = async () => {
	if (!(await Ask.yes(t("pvLinkQ"), t("pvLinkN"), t("pvLinkGo"), true))) return;
	msg((await Friends.myLink(true)) ? "pvLinkOk" : "fr_error");
};
Object.assign(I18N.ja, {
	qualL: "画質",
	qualAuto: "自動（おすすめ）",
	qualHigh: "きれい",
	qualLow: "かるい（動きが少なく、電池が長もち）",
	seasonL: "町に季節を出す",
	lookN: "「レトロ」のほうが電池を使いません。",
	lookClearS: "なめらかな線",
	lookRetroS: "ドット絵ふう"
});
$("quality").onchange = e => {
	setP({q: e.target.value, lp: e.target.value === "low"});
	Quality.down = 0;
	/* choosing 自動 again measures this phone anew */
	store.set("slow3d", 0);
	Quality.fresh(true);
	redraw3D();
};
$("season").onchange = e => {
	setP({season: e.target.checked});
	if (P.city) redraw3D();
};
$("look").onchange = e => {
	setP({look: e.target.value});
	/* レトロ comes with pixel letters, unless the student chose others */
	Letters.set(P);
	lettersName().catch(() => {});
	redraw3D("look");
};
