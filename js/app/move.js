/* 引っこし to a new phone, and deleting everything (Wipe). */
/* ---- links: written by tools/fmt.mjs ---- */
import {Lock, hexOf, pbkdf} from "./lock.js";
import {I18N} from "./words.js";
import {$, esc, ymd} from "./base.js";
import {STORE_PRE, store} from "./store.js";
import {P, t, uid} from "./prefs.js";
import {sessions} from "./records.js";
import {msg} from "./toast.js";
import {CFG} from "./net.js";
import {Net, Presence} from "./presence.js";
import {Chat} from "./chat.js";
import {Friends} from "./friends.js";
import {Visit} from "./visit.js";
import {Ask, Safe} from "./safe.js";
import {Backup, Pack, giveFile, onIos} from "./backup.js";
export {isKey, Move, Wipe};
/* ---- end of links ---- */
/* a new phone (schema13.sql): the older one packs everything it has (the backup), locks it with a key made from a code of 12 letters and leaves only that box and a hash with the
   server, for 10 minutes. The new one makes the same key from the code, opens the box and takes over the account. Neither the code nor the key ever leaves the two phones */
Object.assign(I18N.ja, {
	dtH: "引っこし・データを消す",
	dtMoveP: "記録も友だちも、12文字のコードで新しいスマホにうつせます。",
	dtWipeP: "サーバーとこの{dev}にあるデータを、ファイルに書き出したり、消したりできます。",
	dtOut: "データを書き出す",
	dtWipe: "データを消す",
	mvOut: "引っこしコードを作る",
	mvIn: "引っこしコードを入れる",
	mvOutP:
		"記録、友だち、グループ、あかり、設定を、新しいスマホに移します。コードは10分間、1回だけ使えます。新しいスマホを用意してから作ってください。",
	mvNever: "このコードは、だれにも教えないでください。",
	mvNeverP:
		"コードを知った人は、あなたの記録と友だちを受けとれてしまいます。人に聞かれたら、答えないでください。",
	mvMake: "コードを作る",
	mvMaking: "作っています…",
	mvHow1: "新しいスマホで、Focusfamilyを開きます。",
	mvHow2: "はじめの画面か「設定」の「引っこしコードを入れる」を押して、このコードを入れます。",
	mvLeft: "あと{m}分{s}秒",
	mvTaken: "新しいスマホがデータを受けとりました。終わるまで待ってください。",
	mvOver: "10分たったので、このコードはもう使えません。",
	mvAgain: "新しいコードを作る",
	mvCopy: "コードをコピー",
	mvCopied: "コピーしました",
	mvStop: "このコードを使えなくする",
	mvStopped: "コードを使えなくしました",
	mvDoneT: "引っこしが終わりました",
	mvDoneP:
		"友だちとチャットの続きは、新しいほうで使えます。この{dev}の記録とタイマーは、このまま残っています。",
	mvDoneW: "この{dev}を人に渡すときは、先にデータを消してください。",
	mvInP: "前のスマホの「設定」で「引っこしコードを作る」を押すと、12文字のコードが出ます。",
	mvCodeT: "引っこしコード",
	mvInL: "引っこしコード（12文字）",
	mvInGo: "次へ",
	mvOpening: "データを受けとっています…",
	mvLen: "コードは12文字です。もう一度確かめてください",
	mvNo: "このコードは使えません。文字がちがうか、10分たっています。前のスマホで新しいコードを作ってください。",
	mvTry: "間違いが続きました。10分待ってから、もう一度入れてください。",
	mvSelf: "これは、この{dev}で作ったコードです。新しいスマホで入れてください。",
	mvBad: "データを開けませんでした。前のスマホで新しいコードを作ってください。",
	mvOldWeb: "この{dev}では、コードで受けとれません。前のスマホで「ファイルに保存」を使ってください。",
	mvNet: "通信が届きませんでした。電波のよい所で、もう一度どうぞ。",
	mvBusy: "集中が終わってから、引っこしてください。",
	mvBig:
		"記録がとても多いので、コードでは送れません。バックアップの「ファイルに保存」を使うと、新しいスマホに記録をうつせます。友だちは、そのあともう一度つないでください。",
	mvLimit: "コードを作れるのは、1時間に6回までです。少し待ってからどうぞ。",
	mvFull: "いま、こみあっています。少し待ってから、もう一度どうぞ。",
	mvMerge: "いまの記録は消えません。そのほかは、前のスマホの内容になります。友だちも、こちらに移ります。",
	mvPut: "この{dev}に移す",
	mvPutting: "移しています。このまま待ってください…",
	mvLate: "とちゅうで時間ぎれになりました。前のスマホで新しいコードを作って、もう一度入れてください。",
	m_mvDone: "引っこしが終わりました。ここで続けられます",
	mvWait: "引っこしのとちゅうです。つながると、友だちも移ります",
	mvFirst: "前のスマホから引っこす"
});
const MV_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/* where the sign-in of this app is kept */
const isKey = k => k.startsWith(`sb-${(/\/\/([^.:/]+)/.exec(CFG.supabaseUrl) || [])[1]}-auth-token`);
const Move = {
	/* the code this device made: {code, end}; only while the page is open */
	mine: null,
	timer: 0,
	can: () => Lock.can && Safe.on,
	draw() {
		$("dtMove").hidden = !this.can();
		this.first();
	},
	code: () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => MV_ABC[b % 32]).join(""),
	/* small letters, wide letters, spaces and lines are all fine */
	clean: x =>
		x
			.normalize("NFKC")
			.toUpperCase()
			.replace(/[^A-Z0-9]/g, ""),
	show4: c => c.match(/.{4}/g).join("-"),
	async keys(code) {
		const b = await pbkdf(code, "focusfamily-move", 310000, 512);
		return {
			aes: await crypto.subtle.importKey("raw", b.slice(0, 32), "AES-GCM", false, ["encrypt", "decrypt"]),
			p_key: hexOf(b.slice(32))
		};
	},
	/* base64 of 12 bytes iv + the encrypted text */
	async seal(aes, text) {
		const iv = crypto.getRandomValues(new Uint8Array(12)),
			c = new Uint8Array(
				await crypto.subtle.encrypt({name: "AES-GCM", iv}, aes, new TextEncoder().encode(text))
			),
			a = new Uint8Array(12 + c.length);
		a.set(iv);
		a.set(c, 12);
		let x = "";
		for (let i = 0; i < a.length; i += 8192) x += String.fromCharCode(...a.subarray(i, i + 8192));
		return btoa(x);
	},
	async open(aes, box) {
		const a = Uint8Array.from(atob(box), c => c.charCodeAt(0));
		return new TextDecoder().decode(
			await crypto.subtle.decrypt({name: "AES-GCM", iv: a.subarray(0, 12)}, aes, a.subarray(12))
		);
	},
	/* ----- the older phone ----- */
	/* "" when there is a code now, else the key of the sentence that says why not */
	async make() {
		if (Backup.busy()) return "mvBusy";
		if (!Presence.online) return "mvNet";
		/* what is still waiting goes to the server first */
		await Presence.flush().catch(() => {});
		const code = this.code(),
			k = await this.keys(code),
			box = await this.seal(k.aes, await Pack.pack(Backup.make()));
		if (box.length > 1e6) return "mvBig";
		const {data, error} = await Friends.rpc("move_start", {p_key: k.p_key, p_box: box});
		if (error || !data) return "mvNet";
		if (data.error === "moved") {
			Presence.moveOn();
			return "mvDoneP";
		}
		if (!data.ok) return {size: "mvBig", limit: "mvLimit", busy: "mvFull"}[data.error] || "mvNet";
		this.mine = {code, end: Date.now() + 595e3};
		return "";
	},
	live() {
		return this.mine && Date.now() < this.mine.end ? this.mine : null;
	},
	out() {
		if (this.live()) return this.codeCard();
		Ask.show(
			t("mvOut"),
			`<p>${esc(t("mvOutP"))}</p><p><b>${esc(t("mvNever"))}</b></p><p class="msg err" role="alert"></p><div class="askacts"><button type="button" class="btn main" data-make>${esc(t("mvMake"))}</button></div>`
		);
		const b = $("askB").querySelector("[data-make]");
		b.onclick = async () => {
			b.disabled = true;
			b.textContent = t("mvMaking");
			const stuck = await this.make().catch(() => "mvNet");
			if (!b.isConnected || !$("askD").open) return;
			if (!stuck) return this.codeCard();
			b.disabled = false;
			b.textContent = t("mvMake");
			$("askB").querySelector(".err").textContent = t(stuck);
			if (stuck === "mvBig")
				b.replaceWith(
					Object.assign(document.createElement("button"), {
						type: "button",
						className: "btn main",
						textContent: t("bkSave"),
						onclick: () => Backup.file()
					})
				);
		};
	},
	/* the code in big letters, also in the steps for the home screen */
	big: c =>
		`<p class="mvcode" role="img" aria-label="${esc([...c].join(" "))}">${c
			.match(/.{4}/g)
			.map(x => `<span>${x}</span>`)
			.join("")}</p>`,
	async copy(b) {
		let ok = false;
		try {
			await navigator.clipboard.writeText(this.show4(this.mine.code));
			ok = true;
		} catch (e) {}
		if (ok) b.textContent = t("mvCopied");
	},
	codeCard() {
		const m = this.mine;
		Ask.show(
			t("mvCodeT"),
			`${this.big(m.code)}<p class="mvleft" id="mvLeft" role="timer"></p><p class="calmline"><b>${esc(t("mvNever"))}</b><br>${esc(t("mvNeverP"))}</p><ol class="mvhow"><li>${esc(t("mvHow1"))}</li><li>${esc(t("mvHow2"))}</li></ol><div class="askacts"><button type="button" class="btn" data-copy>${esc(t("mvCopy"))}</button><button type="button" class="btn danger" data-stop>${esc(t("mvStop"))}</button></div>`
		);
		const B = $("askB");
		B.onclick = async e => {
			if (e.target.closest("[data-copy]")) return this.copy(e.target.closest("[data-copy]"));
			if (!e.target.closest("[data-stop]")) return;
			const r = await Friends.rpc("move_cancel").catch(() => ({error: 1}));
			if (r.error) return msg("mvNet");
			/* there was no code any more: over, or the account has just gone */
			if (r.data === "none") {
				const x = await Friends.rpc("move_state").catch(() => ({error: 1}));
				if (x.error) return msg("mvNet");
				if (x.data?.state === "moved") return this.gone();
			}
			this.mine = null;
			Ask.close();
			msg("mvStopped");
		};
		clearInterval(this.timer);
		let n = 0,
			asking = false;
		const step = async () => {
			const L = $("mvLeft");
			if (this.mine !== m || !L || !$("askD").open) return clearInterval(this.timer);
			const s = Math.max(0, Math.ceil((m.end - Date.now()) / 1e3));
			if (!m.taken) L.textContent = s ? t("mvLeft", {m: Math.floor(s / 60), s: s % 60}) : t("mvOver");
			/* the new phone has 10 minutes of its own from the moment it has the box */
			if (n++ % 5 === 0 && !document.hidden && !asking) {
				asking = true;
				const x = (await Friends.rpc("move_state").catch(() => null))?.data;
				asking = false;
				if (this.mine !== m || !L.isConnected) return;
				if (x?.state === "moved") return this.gone();
				m.taken = x?.state === "taken";
				if (m.taken) L.textContent = t("mvTaken");
			}
			if (!s && !m.taken) {
				clearInterval(this.timer);
				this.mine = null;
				B.innerHTML = `<p>${esc(t("mvOver"))}</p><div class="askacts"><button type="button" class="btn main" data-again>${esc(t("mvAgain"))}</button></div>`;
				B.onclick = e => e.target.closest("[data-again]") && this.out();
			}
		};
		this.timer = setInterval(step, 1e3);
		step();
	},
	/* the account has gone to the new phone */
	gone() {
		clearInterval(this.timer);
		this.mine = null;
		Presence.moveOn();
		Ask.show(
			t("mvDoneT"),
			`<p>${esc(t("mvDoneP"))}</p><p>${esc(t("mvDoneW"))}</p><div class="askacts"><button type="button" class="btn" data-p="close">${esc(t("ppClose"))}</button><button type="button" class="btn danger" data-wipe>${esc(t("dtWipe"))}</button></div>`
		);
		$("askB").onclick = e => {
			if (e.target.closest("[data-wipe]")) Wipe.open();
			else if (e.target.closest("[data-p]")) Ask.close();
		};
	},
	/* ----- the new phone ----- */
	/* on the first screen: whoever has used it before does not have to begin again */
	first() {
		const c = $("cc");
		if (!this.can() || P.avatar || sessions.length || !c.open || c.querySelector("[data-mvin]")) return;
		const b = (k, cls) => `<button type="button" class="${cls}" data-mvin>${esc(t(k))}</button>`,
			old = c.querySelector(".insold");
		/* the app on the home screen begins empty: there both ways stand on top */
		if (old) old.querySelector("button").insertAdjacentHTML("beforebegin", b("mvIn", "btn"));
		else {
			if (!c.querySelector(".mvfirst"))
				$("ccData").insertAdjacentHTML("beforebegin", `<div class="mvfirst"></div>`);
			c.querySelector(".mvfirst").innerHTML = b("mvFirst", "link");
		}
		c.querySelector("[data-mvin]").onclick = () => this.in();
	},
	in() {
		Ask.show(
			t("mvIn"),
			`<form class="lockf"><p>${esc(t("mvInP"))}</p><label class="f" for="mvC">${esc(t("mvInL"))}</label><input type="text" class="mvin" id="mvC" maxlength="40" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false"><p class="msg err" role="alert"></p><div class="askacts"><button type="submit" class="btn main">${esc(t("mvInGo"))}</button></div></form>`
		);
		const f = $("askB").querySelector("form"),
			b = f.querySelector("button");
		f.onsubmit = async e => {
			e.preventDefault();
			b.disabled = true;
			b.textContent = t("mvOpening");
			f.querySelector(".err").textContent = "";
			const stuck = await this.take(this.clean($("mvC").value)).catch(() => "mvNet");
			if (!f.isConnected || !$("askD").open) return;
			if (typeof stuck !== "string") return this.look(stuck);
			b.disabled = false;
			b.textContent = t("mvInGo");
			f.querySelector(".err").textContent = t(stuck);
			$("mvC").focus();
		};
	},
	/* the opened box {g, p_key}, or the key of the sentence that says why not */
	async take(code) {
		if (code.length !== 12) return "mvLen";
		if (Backup.busy()) return "mvBusy";
		/* this device was moved away from, or emptied, before: it needs an account to receive one */
		if (Presence.left) await Presence.anew();
		for (let i = 0; i < 40 && !Presence.online; i++) await new Promise(r => setTimeout(r, 250));
		if (!Presence.online) return "mvNet";
		const k = await this.keys(code),
			{data, error} = await Friends.rpc("move_take", {p_key: k.p_key});
		if (error || !data) return "mvNet";
		if (!data.ok) return {no: "mvNo", limit: "mvTry", self: "mvSelf"}[data.error] || "mvNet";
		let g;
		try {
			g = await Backup.read(await this.open(k.aes, data.box));
		} catch (e) {
			return "mvBad";
		}
		if (typeof g === "string") return {bkOldWeb: "mvOldWeb", bkNew: "bkNew"}[g] || "mvBad";
		return g.v2 ? {g, p_key: k.p_key} : "mvBad";
	},
	look(x) {
		Ask.show(
			t("mvIn"),
			`${Backup.sum(x.g)}<p>${esc(t("mvMerge"))}</p><p class="msg err" role="alert"></p><div class="askacts"><button type="button" class="btn main" data-put>${esc(t("mvPut"))}</button><button type="button" class="btn" data-no>${esc(t("ppNot"))}</button></div>`
		);
		$("askB").onclick = async e => {
			const b = e.target.closest("button");
			if (!b) return;
			if (b.matches("[data-no]")) return Ask.close();
			for (const y of $("askB").querySelectorAll("button")) y.disabled = true;
			b.textContent = t("mvPutting");
			const stuck = await this.put(x);
			if (!stuck) return;
			$("askB").querySelector(".err").textContent = t(stuck);
			b.textContent = t("mvPut");
			for (const y of $("askB").querySelectorAll("button")) y.disabled = false;
		};
	},
	/* a move that was cut off after the records were put in: {k, n}, from the last time this page was open. It stays on the device until the server has given an answer */
	cut: store.get("movekey", null),
	/* first everything into this device, then the server hands over the account: a full device or a code that is over changes nothing */
	async put({g, p_key}) {
		if (Backup.busy()) return "mvBusy";
		store.pull("sessions");
		/* what this device knew about the home of its own empty account does not hold for the one that comes */
		const back = Backup.write({
			...Backup.next(g),
			linkkey: null,
			undo: null,
			...Object.fromEntries(Visit.KEYS.map(k => ["visit_" + k, null])),
			movekey: {k: p_key, n: 0}
		});
		if (!back) return "bkNoRoom";
		store.reloading = true; /* from here on this page writes nothing more */
		for (let i = 0; i < 4; i++) {
			const {data, error} = await Friends.rpc("move_finish", {p_key}).catch(e => ({error: e}));
			if (!error && data !== "ok") {
				back();
				store.reloading = false;
				this.forget();
				return "mvLate";
			}
			if (!error) {
				this.forget();
				Backup.restart("m_mvDone");
				return "";
			}
			await new Promise(r => setTimeout(r, 1500));
		}
		/* no answer: the page opens again and asks until there is one (resume) */
		Backup.restart("");
		return "";
	},
	forget() {
		this.cut = null;
		delete store.mem.movekey;
		try {
			localStorage.removeItem(STORE_PRE + "movekey");
		} catch (e) {}
	},
	/* the answer to the last step was lost, or the app was closed before it: asked again right after the next connection, before anything else is read */
	async resume() {
		const c = this.cut;
		if (!c?.k) return;
		const {data, error} = await Presence.sb.rpc("move_finish", {p_key: c.k});
		if (error) {
			/* no answer: later. The server is there but cannot do it: five times */
			if (!/^(PGRST\d+|[0-9A-Z]{5})$/.test(error.code || "") || (c.n = (c.n || 0) + 1) < 5) throw error;
		}
		this.forget();
		if (data === "ok") {
			Visit.forget();
			return msg("m_mvDone");
		}
		Ask.show(
			t("mvIn"),
			`<p>${esc(t("mvLate"))}</p><div class="askacts"><button type="button" class="btn main" data-in>${esc(t("mvIn"))}</button></div>`
		).querySelector("[data-in]").onclick = () => this.in();
	}
};
/* opened again without a connection: why the friends are not here yet */
if (Move.cut)
	setTimeout(() => {
		if (Move.cut) msg("mvWait");
	}, 4e3);
/* everything as one file, and everything deleted: first on the server, then on this device */
Object.assign(I18N.ja, {
	xpP: "サーバーとこの{dev}にあるあなたのデータを、1つのファイルにします。メモや生まれた年と月も入るので、人に渡さないでください。",
	xpP2: "自分が通報されたことは、入りません。このファイルは、バックアップとしても使えます。",
	xpGo: "ファイルを作る",
	xpDoing: "作っています…",
	xpSave: "ファイルを保存",
	xpName: "Focusfamilyのデータ_{d}.json",
	xpOk: "ファイルに保存しました。",
	xpHalf:
		"サーバーのデータは、いま受けとれませんでした。このファイルには、この{dev}のデータだけが入っています。",
	xpLimit:
		"サーバーのデータを受けとれるのは、1時間に6回までです。このファイルには、この{dev}のデータだけが入っています。",
	wp1: "1. サーバーのデータ",
	wp1P: "名前、ユーザー名、勉強の記録、友だち、グループ、友だちに見せている家、チャット、感想、使い方の数字を、すべて消します。もとには戻せません。",
	wp1N: "あなたが作ったグループは、次に長くいる人がリーダーになります。あなたが作った約束も消えます。通報された発言は、だれのものかを外して、180日まで残します。",
	wp1Go: "サーバーのデータをすべて消す",
	wp1Sure: "もう一度押すと、消えます",
	wp1Doing: "消しています…",
	wp1Ok: "サーバーのデータを消しました。",
	wp1Moved:
		"この{dev}のデータは、サーバーでは新しいスマホのものになっています。消すときは、新しいスマホの「設定」から消してください。",
	wp1Off: "つながっているときに消せます。",
	wp1No:
		"サーバーから返事がありませんでした。電波のよい所で、もう一度「サーバーのデータをすべて消す」を押してください。",
	wp1Not:
		"サーバーのデータは、まだ消えていません。消すときは、「設定」の「データを消す」から、もう一度押してください。",
	wp2: "2. この{dev}のデータ",
	wp2P: "記録、キャラクター、マイホーム、あかり、設定を、すべて消します。もとには戻せません。",
	wp2First:
		"先に1を押してください。2だけを消すと、サーバーに残ったデータを、あとから自分で消せなくなります。",
	wp2Mark: "利用停止の印だけは残ります。",
	wp2Home:
		"家は、友だちに見えたままになります。つながりのよいときに消すと、見えなくなります。それでも消すときは、もう一度押してください。",
	wp2Maybe:
		"友だちに家を見せていたら、見えたままになります。つながりのよいときに消すと、見えなくなります。それでも消すときは、もう一度押してください。",
	wp2Go: "この{dev}のデータも消す",
	wpBack: "つながりました。いまは1も押せます。この{dev}のデータだけを消すときは、もう一度押してください。",
	wpBusy: "集中が終わってから、もう一度押してください。",
	wpStop: "消すのをやめました。この{dev}のデータは、そのままです。",
	wpKeep: "残しておきたい記録があるときは、先に「データを書き出す」を使ってください。",
	wpLock: "データを消すには、おうちの人の番号がいります。",
	m_wpAll: "この{dev}のデータを消しました"
});
const Wipe = {
	/* the backup with the answer of the server and the month of birth beside it: it can be put back like every backup */
	async file() {
		let server = null,
			why = "";
		if (Presence.online) {
			const {data, error} = await Friends.rpc("my_data").catch(e => ({error: e}));
			if (error || !data || data.error) why = data?.error === "limit" ? "xpLimit" : "xpHalf";
			else server = data;
		} else if (!Presence.wiped) why = "xpHalf";
		const o = {...Backup.make(), device: {birth: P.birth || null}, ...(server ? {server} : {})};
		return {
			why,
			f: new File([JSON.stringify(o, null, 1)], t("xpName", {d: ymd(new Date())}), {type: "application/json"})
		};
	},
	save() {
		Ask.show(
			t("dtOut"),
			`<p>${esc(t("xpP"))}</p><p>${esc(t("xpP2"))}</p><p class="msg" role="status"></p><div class="askacts"><button type="button" class="btn main" data-go>${esc(t("xpGo"))}</button></div>`
		);
		const b = $("askB").querySelector("[data-go]"),
			say = $("askB").querySelector(".msg");
		let x = null;
		b.onclick = async () => {
			if (!x) {
				b.disabled = true;
				b.textContent = t("xpDoing");
				x = await this.file();
				b.disabled = false;
				b.textContent = t("xpSave");
				if (x.why) say.textContent = t(x.why);
				/* the share sheet of iPhone and iPad opens only in a press of its own */
				if (onIos()) return;
			}
			if (await giveFile(x.f, onIos())) say.textContent = (x.why ? t(x.why) : "") + t("xpOk");
		};
	},
	/* the button that is at work, and its word meanwhile: only one at a time. 1 is on its way to the server and goes on when the sheet is closed; a sheet that is opened again shows it */
	run: null,
	/* The button keeps the keyboard, and the word is said aloud */
	work(k, say) {
		this.run = [k, say];
		if (!this.up) return;
		for (const x of $("askB").querySelectorAll("[data-w]"))
			if (x.dataset.w === k) {
				x.setAttribute("aria-disabled", "true");
				x.textContent = t(say);
			} else x.disabled = true;
		$("askB").querySelector("[data-say]").textContent = t(say);
	},
	/* this sheet is on the screen, and no other question of the app has taken its place */
	get up() {
		return !!$("askD")?.open && !!$("askB").querySelector("[data-w]");
	},
	/* what the sheet can offer has changed: drawn anew, unless one of its buttons is at work */
	fresh() {
		if (this.up && !this.run) this.draw();
	},
	/* it is not deleted this time: the sheet as it is now, and why, under the button k. Whoever has gone on to something else hears it in a line and keeps what is on the screen */
	stays(why, k) {
		this.run = null;
		if (!this.up) return msg(why);
		this.draw();
		this.err(why, k);
	},
	/* the sheet was closed: 2 has not deleted anything yet as long as its button speaks, so that calls it off */
	turn: null,
	halt() {
		if (this.run?.[0] !== "phone") return;
		this.run = this.turn = null;
		msg("wpStop");
	},
	shut: () => Wipe.halt(),
	/* there is something on the server that this device can delete */
	get there() {
		return Safe.on && !Presence.left;
	},
	async open() {
		if (Lock.on && !(await Lock.pass(t("dtWipe"), t("wpLock")))) return;
		/* what has been said on this sheet already */
		if (!this.run) Object.assign(this, {told: "", back: false});
		this.draw();
	},
	btn: (k, x) =>
		`<div class="askacts"><button type="button" class="btn danger" data-w="${k}">${esc(t(x))}</button></div>`,
	/* Can 1 be pressed? No answer the last time: then it can, whatever the page thinks of its connection. When everything is gone and only the answer got lost, the server knows this account no longer, and that looks like no connection */
	lost: false,
	get can() {
		return Presence.online || this.lost;
	},
	/* the button of 1, and only its line without a connection */
	one: () => (Wipe.can ? Wipe.btn("server", "wp1Go") : `<p class="note">${esc(t("wp1Off"))}</p>`),
	/* once a second (Presence): the connection comes and goes while the sheet is open */
	line() {
		const d = $("askB")?.querySelector("[data-one]"),
			on = String(this.can);
		if (!d || this.run || d.dataset.one === on) return;
		const here = d.contains(document.activeElement);
		d.dataset.one = on;
		d.innerHTML = this.one();
		if (here) (d.querySelector("button") || d).focus();
	},
	draw(done) {
		const mark = store.get("mark", null)?.k;
		Ask.show(
			t("dtWipe"),
			`<p class="vh" role="status" data-say></p>` +
				(done ? "" : `<p>${esc(t("wpKeep"))}</p>`) +
				(Safe.on || Presence.left
					? `<h3>${esc(t("wp1"))}</h3>` +
						(Presence.wiped
							? `<p role="status">${esc(t("wp1Ok"))}</p>`
							: Presence.left
								? `<p>${esc(t("wp1Moved"))}</p>`
								: `<p>${esc(t("wp1P"))}</p><p class="note">${esc(t("wp1N"))}</p><div data-one="${this.can}" tabindex="-1" aria-live="polite">${this.one()}</div><p class="msg err" role="alert" data-e="server"></p>`) +
						`<h3>${esc(t("wp2"))}</h3>`
					: "") +
				`<p>${esc(t("wp2P"))}${mark ? esc(t("wp2Mark")) : ""}</p>${this.there ? `<p class="note">${esc(t("wp2First"))}</p>` : ""}${this.btn("phone", "wp2Go")}<p class="msg err" role="alert" data-e="phone"></p>`
		).addEventListener("close", this.shut);
		$("askB").onclick = e => {
			const x = e.target.closest("[data-w]");
			if (x && !this.run) Ask.twice(x, t("wp1Sure"), () => this[x.dataset.w]());
		};
		if (this.run) this.work(...this.run);
	},
	/* why, under the button that was pressed: a sentence that says 「もう一度」 must not stand at the other one */
	err(why, k = "phone") {
		const e = $("askB").querySelector(`[data-e=${k}]`);
		if (!e) return;
		e.textContent = t(why);
		/* the sheet has just been drawn anew and stands at its top again */
		e.scrollIntoView({block: "nearest"});
	},
	async server() {
		this.work("server", "wp1Doing");
		/* until the answer is there (over) */
		store.set("wiping", Presence.uid);
		/* the account can have gone to a new phone without this one knowing it: here only an empty shell would be deleted */
		const m = await Presence.sb.rpc("move_state").then(
			r => r.data,
			() => {}
		);
		if (m?.state === "moved") {
			store.set("wiping", "");
			this.run = null;
			Presence.moveOn();
			return this.up ? this.draw() : msg("wp1Moved");
		}
		/* An answer can get lost when everything is gone already. Whoever asks again hears "ok" then, too: not through Friends.rpc, which asks nothing while the page believes there is no connection */
		for (let i = 0; ; i++) {
			const {data, error} = await Presence.sb.rpc("delete_my_account").then(
				r => Presence.heard(r),
				e => ({error: e})
			);
			if (!error && data === "ok") break;
			if (i > 1) {
				this.lost = true;
				return this.stays("wp1No", "server");
			}
			await new Promise(r => setTimeout(r, 1500));
		}
		store.set("wiped", Date.now());
		await this.gone(true);
	},
	/* Everything on the server is deleted. here: by this page, or it has just found out that it was */
	async gone(here = false) {
		this.lost = false;
		Presence.wiped = true;
		Presence.moveOn();
		await Presence.forget(here);
		/* what was still waiting to be sent */
		for (const k of ["outbox", "evq", "fbq", "blockq"]) store.set(k, []);
		store.set("wiping", "");
		Chat.shut = [];
		Net.render();
		Safe.card();
		this.run = null;
		if (this.up) this.draw(true);
		else if (here) msg("wp1Ok");
	},
	/* another window of this browser has done it (clock.js) */
	heard() {
		if (store.get("wiped", 0) && !Presence.wiped) this.gone();
	},
	/* Before this device signs in (Presence.connect): true when everything on the server is deleted, and then nobody signs up again without being asked. Another window has done it meanwhile, or this app was closed
	   between the press and the answer: then the server is asked whether the account is still there */
	async over(session) {
		const u = store.get("wiping", ""),
			here = !store.get("wiped", 0);
		if (here && !u) return false;
		if (here && session) {
			const mine = session.user.id === u,
				no = mine && (await Presence.sb.auth.getUser()).error;
			if (no && no.code !== "user_not_found") throw no;
			if (!no) {
				store.set("wiping", "");
				if (mine) msg("wp1Not");
				return false;
			}
		}
		if (here) store.set("wiped", Date.now());
		await this.gone(here);
		return true;
	},
	/* nothing of this app stays in the browser, except the mark of a stop */
	async phone() {
		if (Backup.busy()) return this.err("wpBusy");
		const turn = (this.turn = {}),
			off = () => {
				if (this.turn === turn && !this.up) this.halt();
				return this.turn !== turn;
			};
		/* the connection may have just come back, and the page does not know it yet. Then 1 can be pressed now, and that is said once: what stays on the server nobody could delete later */
		if (this.there && !Presence.online && navigator.onLine) {
			this.work("phone", "netDoing");
			await Promise.race([Presence.retry(), new Promise(r => setTimeout(r, 10e3))]);
			if (off()) return;
			if (Presence.online && !this.back) {
				this.back = true;
				return this.stays("wpBack");
			}
		}
		this.work("phone", "wp1Doing");
		const open = await Visit.bye(),
			line = Presence.online ? "on" : "off";
		if (off()) {
			/* called off: the home opens again at once, and not only when the mark is old. The phone may be put away before that */
			if (!this.turn) Visit.keep({bye: 0});
			return;
		}
		/* friends could still see the home, and nobody could close it any more: said once, the next time it goes on. Said without a connection it is said again when there is one now and it did not work all the same:
		   the sentence itself advises to try it with a connection */
		if (open && (!this.told || (this.told === "off" && line === "on"))) {
			this.told = line;
			return this.stays(open);
		}
		/* a shared start has begun a session meanwhile */
		if (Backup.busy()) return this.stays("wpBusy");
		const mark = store.get("mark", null)?.k;
		/* the empty shell that a moved account leaves behind */
		if (Presence.left && !Presence.wiped && Presence.sb)
			await Promise.race([
				Presence.sb.rpc("delete_my_account").then(
					() => {},
					() => {}
				),
				new Promise(r => setTimeout(r, 4e3))
			]);
		if (off()) return;
		store.reloading = true;
		const all = () => {
				for (const k of Object.keys(localStorage))
					if (
						(k.startsWith(STORE_PRE) && k !== STORE_PRE + "gen") ||
						k.startsWith("tomoshibi.v1.") ||
						isKey(k)
					)
						localStorage.removeItem(k);
			},
			tell = () => localStorage.setItem(STORE_PRE + "gen", uid());
		try {
			/* other open tabs hear of it first and write nothing back. In a storage that is full to the last letter there is no room for this one word before the rest has gone */
			try {
				tell();
			} catch (e) {
				all();
				tell();
			}
			all();
			if (mark) localStorage.setItem(STORE_PRE + "mark", JSON.stringify({k: mark}));
			for (const k of Object.keys(sessionStorage))
				if (k.startsWith("focusfamily.")) sessionStorage.removeItem(k);
			sessionStorage.setItem("focusfamily.say", "m_wpAll");
		} catch (e) {}
		location.replace(location.pathname);
	}
};
