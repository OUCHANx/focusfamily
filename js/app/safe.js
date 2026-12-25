/* Safe with other people: the one sheet for questions (Ask), the month of birth (Age), privacy (Safe). */
/* ---- links: written by tools/fmt.mjs ---- */
import {Visit} from "./visit.js";
import {I18N} from "./words.js";
import {$, dayKey, esc} from "./base.js";
import {store} from "./store.js";
import {P, now, setP, t} from "./prefs.js";
import {msg} from "./toast.js";
import {Presence} from "./presence.js";
import {Chat} from "./chat.js";
import {Friends} from "./friends.js";
import {Groups} from "./groups.js";
import {Circle} from "./circle.js";
import {Lock} from "./lock.js";
import {Move} from "./move.js";
import {changedFar} from "./profile.js";
import {icon as ic} from "../icons.js";
export {JA, Ask, Age, Safe};
/* ---- end of links ---- */
/* ================= safe with other people (schema13.sql): the own questions of the app, month of birth, report, block, privacy, stop =================
   A database without schema13.sql has no reports on people, no list of blocked people and no switches: what it cannot do is not shown. */
Object.assign(I18N.ja, {
	ageT: "生まれた年と月を教えてください",
	ageH: "生まれた年と月",
	plDay: "日",
	plTime: "時刻",
	ageN: "あとから変えられません。\nほかの人には見えません。",
	ageGo: "これで決める",
	ageLater: "あとで答える",
	chRulesP: "はじめる前に、4つのやくそくを読んでください。",
	chR1: "知らない人とは、スタンプだけ。文字が届くのは、友だちと、招待コードで入ったグループの人だけです。",
	chR2: "名前・学校・住所・連絡先は書かない。聞かれても、答えない。",
	chR3: "会う約束はしない。",
	chR4: "いやなことがあったら、「…」を押して通報・ブロックする。",
	chYes: "やくそくを守って使う",
	chNotNow: "いまは使わない",
	chRuleJa: "スマホやパソコンの言葉が日本語ではないので、スタンプだけ使えます。",
	frStudy: "勉強中",
	frAskNote:
		"相手が13歳未満のときや、生まれた年と月をまだ答えていないときは、相手にもあなたのユーザー名を入れてもらうと、友だちになれます。",
	fr_banned: "いまは、友だち申請やグループを使えません",
	fr_h_ng: "きつい言葉や、ほかのアプリの連絡先に見えるものは使えません",
	fr_h_limit: "ユーザー名を変えられるのは、1週間に3回までです",
	ppMore: "{n}さんの操作（通報・ブロックなど）",
	ppH: "いやなことがあったら",
	ppP: "選ぶと、運営に通報が届きます。だれが通報したかは、相手に伝わりません。",
	rs_contact: "連絡先を聞かれた",
	rs_meet: "会おうと言われた",
	rs_words: "いやな言葉",
	rs_sexual: "えっちな言葉",
	rs_other: "そのほか",
	ppBlock: "ブロックする",
	ppBlockSure: "もう一度押すと、ブロックします",
	ppBlockN:
		"おたがいに見えなくなり、部屋・チャット・申請・応援・グループで会いません。相手には知らせません。「設定」からやめられます。",
	ppBlockF: "友だちもやめることになります。",
	ppBlockOld: "チャット・友だち申請・あかりが、おたがいに届かなくなります。相手には知らせません。",
	ppBlocked: "ブロックしました。おたがいに見えません",
	ppDone: "通報しました",
	ppAlready: "もう通報してあります",
	ppDoneP: "運営が読んで確かめます。だれが通報したかは、相手に伝わりません。",
	ppTell: "返事はしないで、おうちの人や先生にも話してください。",
	ppHelp: "相談できるところを見る",
	ppNo: "通報が届きませんでした",
	ppNoP: "この人はもうここにいないか、通信が届きませんでした。少し待って、もう一度どうぞ。",
	ppLimit: "今日できる通報の数をこえました。いやな相手は、ブロックしてください。",
	ppClose: "閉じる",
	ppNot: "やめる",
	blkT: "ブロックした人",
	blkN: "ブロックした人（{n}人）",
	blkNone: "ブロックした人はいません。",
	blkNoName: "名前のない人",
	blkAt: "{d}にブロック",
	blkOff: "ブロックをやめる",
	blkSure: "もう一度押すと、やめます",
	blkBack: "ブロックをやめると、また同じ部屋で見えるようになります。友だちには戻りません。",
	pvH: "プライバシー",
	pvRoom: "どの部屋にいるか、友だちに見せる",
	pvRoomN: "オフのときは、友だちに「勉強中」とだけ見えます。",
	pvAsk: "知らない人からの友だち申請を受けとる",
	pvAskN:
		"オフのときに申請できるのは、あなたの招待リンクかユーザー名を知っている人と、招待コードで入ったグループの人だけです。",
	pvAge: "生まれた年と月（まだ答えていません）",
	pvAgeGo: "答える",
	pvBlkGo: "見る",
	pvLink: "招待リンク",
	pvLinkGo: "新しくする",
	pvLinkQ: "招待リンクを新しくしますか？",
	pvLinkN: "知らない人に広まってしまったときに使います。前に送ったリンクからは、申請が届きにくくなります。",
	pvLinkOk: "招待リンクを新しくしました",
	pvOff: "つながっているときに変えられます",
	stopUntil:
		"{d}まで、チャット、友だち申請、あかりや応援を送ること、グループに入ること、友だちの家に行くことはできません。",
	stopEver:
		"チャット、友だち申請、あかりや応援を送ること、グループに入ること、友だちの家に行くことは、もうできません。",
	stopWhy: "利用のルールが守られなかったためです。タイマーと記録は、いつもどおり使えます。",
	stopRules: "利用のルールを読む"
});
/* the word filter and the people who read the reports know Japanese: in a browser without Japanese there are stamps only and no public groups */
const JA = (navigator.languages?.length ? navigator.languages : [navigator.language || "ja"]).some(l =>
	/^ja\b/i.test(l)
);
/* one sheet for all questions of this kind; the browser's own pop-ups are not used */
const Ask = {
	/* icon: a picture before the title (js/icons.js) */
	show(title, html, icon = "") {
		let d = $("askD");
		if (!d) {
			d = document.createElement("dialog");
			d.id = "askD";
			d.className = "sheet askd";
			d.setAttribute("aria-labelledby", "askT");
			d.innerHTML = `<div class="sh"><span class="sh-ic"></span><h2 id="askT" tabindex="-1" autofocus></h2><button type="button" class="close" aria-label="${esc(t("ppClose"))}">✕</button></div><div id="askB"></div>`;
			document.body.append(d);
			d.querySelector(".close").onclick = () => d.close();
			d.addEventListener("click", e => e.target === d && d.close());
		}
		$("askT").textContent = title;
		d.querySelector(".sh-ic").innerHTML = icon && ic(icon);
		d.querySelector(".sh-ic").hidden = !icon;
		$("askB").innerHTML = html;
		$("askB").onclick = null;
		d.scrollTop = 0;
		if (!d.open) d.showModal();
		else $("askT").focus();
		return d;
	},
	close() {
		$("askD")?.close();
	},
	/* resolves true when the button "go" was pressed. soft: nothing is lost by it, so it is not red */
	yes(title, text, go, soft) {
		return new Promise(done => {
			let yes = false;
			const d = this.show(
				title,
				`${text ? `<p>${esc(text)}</p>` : ""}<div class="u-ask"><button type="button" class="btn ${soft ? "main" : "danger last"}" data-yes>${esc(go)}</button><button type="button" class="btn" data-no>${esc(t("ppNot"))}</button></div>`
			);
			d.querySelector("[data-yes]").onclick = () => {
				yes = true;
				d.close();
			};
			d.querySelector("[data-no]").onclick = () => d.close();
			d.addEventListener("close", () => done(yes), {once: true});
		});
	},
	/* a button that needs a second press */
	twice(b, sure, go) {
		if (b.classList.contains("armed")) {
			if (Date.now() - b.dataset.at > 350) go(); /* a double tap is one press */
			return;
		}
		b.dataset.was = b.textContent;
		b.dataset.at = Date.now();
		b.textContent = sure;
		b.classList.add("armed");
	}
};
/* A key that is held down is one press. The keyboard repeats it by itself after a moment, and that must not be the second press on a button that asks for two */
addEventListener("keydown", e => e.repeat && e.target.closest?.(".armed") && e.preventDefault(), true);
/* the month of birth: asked in the same words wherever chat, friends or groups are opened for the first time. It stays on this device; the server hears it once and keeps
   only "13 or over: yes / no". Until it is answered an account is treated like one of a child */
const Age = {
	/* the friends panel asks at most once a day, or when a group needs the answer */
	due() {
		return (
			Presence.online && Chat.grown() == null && (!!Groups.wait || (P.birthLater || "") !== dayKey(now()))
		);
	},
	later() {
		setP({birthLater: dayKey(now())});
	},
	/* at, later: what the two buttons do; without `later` there is one. The lists begin ten years ago; the button waits until both are chosen */
	form(at, later, title = t("ageT")) {
		const y = new Date().getFullYear(),
			list = (n, f) => Array.from({length: n}, (_, i) => `<option>${f(i)}</option>`).join(""),
			sel = (k, name, unit, opts) =>
				`<label><span><select data-born="${k}" aria-label="${esc(t(name))}"><option value="">—</option>${opts}</select>${unit}</span></label>`;
		return `<div class="agef">${title ? `<p><b>${esc(title)}</b></p>` : ""}<div class="ageq">${sel(
			"y",
			"bYearOf",
			"年",
			list(61, i => y - 10 - i)
		)}${sel(
			"m",
			"bMonthOf",
			"月",
			list(12, i => i + 1)
		)}</div><p class="note">${esc(t("ageN"))}</p><div class="askacts"><button type="button" class="btn main" ${at} disabled>${esc(t("ageGo"))}</button>${later ? `<button type="button" class="btn quiet" ${later}>${esc(t("ageLater"))}</button>` : ""}</div></div>`;
	},
	/* the answer of the form inside el; false while something is missing */
	async take(el) {
		const y = el.querySelector("[data-born=y]").value,
			m = el.querySelector("[data-born=m]").value;
		if (!y || !m) return false;
		setP({birth: `${y}-${m.padStart(2, "0")}`});
		await Chat.sendAge(true);
		Chat.sendOff();
		if (!Chat.grown()) Safe.kid();
		if (Safe.on) await Safe.read().catch(() => {});
		Safe.card();
		return true;
	}
};
document.addEventListener("change", e => {
	const f = e.target.matches?.("[data-born]") && e.target.closest(".agef");
	if (f) f.querySelector(".btn.main").disabled = [...f.querySelectorAll("select")].some(s => !s.value);
});
/* what the server knows about safety and privacy of this account (my_safety), and what follows from it on the screens */
const Safe = {
	on:
		store.get("safesrv", 0) ===
		13 /* the database has schema13.sql; remembered, so that the first screen is right */,
	uid: "",
	at: -1e9,
	st: null,
	/* a stop that is still running: {n, forever, until} */
	ban() {
		const b = this.st?.ban;
		return b && (b.forever || b.until > now()) ? b : null;
	},
	/* the calm sentence for a stopped person, the same everywhere; "" for all others */
	stop() {
		const b = this.ban();
		if (!b) return "";
		const d = new Date(b.until || 0);
		return `<p class="calmline">${esc(b.forever ? t("stopEver") : t("stopUntil", {d: `${d.getMonth() + 1}月${d.getDate()}日`}))}${esc(t("stopWhy"))}<br><a href="rules/" target="_blank" rel="noopener">${esc(t("stopRules"))}</a></p>`;
	},
	/* once per account and page; an older database is asked again after half an hour */
	async hello() {
		if (this.uid === Presence.uid && (this.on || performance.now() - this.at < 1800e3)) return;
		this.at = performance.now();
		await this.read();
		if (Presence.left) return;
		/* a stop goes with the browser: a new account on this device tells the mark once */
		const m = store.get("mark", null);
		if (this.on && m?.k && m.u !== Presence.uid) {
			const r = await Presence.sb.rpc("carry_ban", {p_key: m.k});
			if (!r.error) store.set("mark", {k: m.k, u: Presence.uid});
			if (r.data === "banned") await this.read();
		}
		this.uid = Presence.uid;
	},
	async read() {
		const {data, error} = await Presence.sb.rpc("my_safety");
		if (error && error.code !== "PGRST202") throw error;
		this.take(error ? null : data);
	},
	take(x) {
		if (x?.moved) return Presence.moveOn();
		const was = JSON.stringify([this.on, this.st]);
		this.on = !!x;
		this.st = x;
		store.set("safesrv", x ? 13 : 0);
		if (x) {
			Chat.under = x.age === "under";
			if (Chat.under) this.kid();
			if (x.mark) store.set("mark", {k: x.mark, u: Presence.uid});
			Lock.tell();
		}
		if (JSON.stringify([this.on, x]) === was) return;
		this.card();
		Chat.render();
		if (!$("friends").hidden && !$("friends").contains(document.activeElement?.closest("input,select")))
			Friends.render();
		changedFar();
	},
	/* under 13: no numbers about the use are kept, and none are sent */
	kid() {
		if (!P.ana) return;
		setP({ana: false});
		store.set("evq", []);
	},
	async set(x) {
		if (!Presence.online) msg("pvOff");
		else {
			const {data, error} = await Presence.sb.rpc("set_privacy", x);
			if (error) msg("fr_error");
			else this.take(data);
		}
		this.card();
	},
	/* the card プライバシー in the settings */
	card() {
		const g = Chat.grown(),
			/* the account has gone to another phone, and the home with it: here nothing of it can be changed any more */
			gone = Presence.left && !Presence.wiped,
			st = this.on && !gone ? this.st : null,
			stop = this.stop(),
			open = !Lock.on,
			show = (id, v) => ($(id).hidden = !v);
		Lock.draw();
		show("pvLock", !open);
		show("pvStop", stop);
		$("pvStop").innerHTML = stop.replace(/^<p[^>]*>|<\/p>$/g, "");
		show("pvChat", open && g !== false && !stop);
		$("chatOn").checked = !!P.chatYes && !P.chatOff && g === true;
		show("pvRoom", open && st);
		$("roomOn").checked = !!st?.room;
		show("pvAsk", open && st && g !== false);
		$("askOn").checked = !!st?.strangers;
		for (const k of ["pvSoc", "pvTot"]) show(k, open && !gone && Circle.on && Circle.me);
		$("boardOff").checked = Circle.me?.board === false;
		$("totalOn").checked = !!Circle.me?.totals;
		/* there is something to show once the server has said how it is, or somebody could come. Who is stopped can still take the home back */
		show(
			"pvHome",
			open &&
				(gone
					? Visit.mem.on != null
					: Visit.on
						? Visit.mem.on != null || Friends.ids.size
						: stop && Visit.mem.on)
		);
		show("homeOn", !gone);
		$("homeOn").checked = Visit.wait || !!Visit.mem.on;
		$("homeP").textContent = t(gone ? "vsLeft" : Visit.wait ? "vsWait" : Visit.late ? "vsSoon" : "vsSee");
		show("pvKid", open && g === false);
		show("pvAge", open && g == null && Presence.online);
		show("pvBlk", st);
		$("pvBlkN").textContent = t("blkN", {n: st?.blocked || 0});
		show("pvLink", open && st && Friends.handle);
		Move.draw();
		$("ana").closest(".u-row").hidden = g === false;
	},
	/* the month of birth in the sheet; true when it is answered */
	askAge() {
		return new Promise(done => {
			const d = Ask.show(t("ageH"), Age.form("data-go", "", ""), "calendar");
			d.querySelector("[data-go]").onclick = async () => (await Age.take($("askB"))) && d.close();
			d.addEventListener("close", () => done(Chat.grown() != null), {once: true});
		});
	},
	/* switched on in the settings: month of birth, then the rules, then the chat is on */
	async gate() {
		if (!Presence.online && Chat.grown() == null) msg("pvOff");
		else if (Chat.grown() != null || (await this.askAge()))
			if (Chat.grown() && !P.chatYes) {
				const d = Ask.show(
					t("ctTitle"),
					Chat.rules() +
						`<div class="askacts"><button type="button" class="btn main" data-yes>${esc(t("chYes"))}</button><button type="button" class="btn" data-no>${esc(t("chNotNow"))}</button></div>`
				);
				d.querySelector("[data-yes]").onclick = () => {
					Chat.yes();
					d.close();
				};
				d.querySelector("[data-no]").onclick = () => d.close();
			} else if (Chat.grown()) Chat.yes();
		this.card();
	}
};
/* the lock for families: four digits chosen by a parent close chat, friends, groups and what can be bought one day. It lives on this device (P.lock: salt, hash, wrong tries)
   and travels with a backup and a move. The server only hears that chat and both switches are off. The timer, the records and the town are never closed; report and block neither */
Object.assign(I18N.ja, {
	lkH: "あんしんロック（おうちの人へ）",
	lkSayOff: "チャット・友だち・グループを、4けたの番号で閉じられます。タイマー、記録、町はそのまま使えます。",
	lkHomeOff: "友だちに見せている家も、見えなくなります。",
	lkHomeOn: "友だちに見せていた家も、いまは見えません。",
	lkHomeSoon: "友だちに見せていた家は、つながりしだい見えなくなります。",
	lkSayOn: "かかっています。チャット・友だち・グループは閉じています。通報とブロックは使えます。",
	lkSayFree: "{d}から、番号なしで外せます。番号を入れてロックを外すと、この予定はなくなります。",
	lkOn: "ロックをかける",
	lkOff: "ロックを外す",
	lkPriv: "あんしんロックがかかっています。チャットと友だちの設定は、ロックを外すと変えられます。",
	lkChat: "あんしんロックがかかっているので、チャットは閉じています。",
	lkFriends: "あんしんロックがかかっているので、友だちとグループは閉じています。",
	lkBuy: "あんしんロックがかかっているので、買えません。",
	lkSetP: "おうちの人が番号を決めてください。決めた番号は、ほかの人には見えません。運営にも分かりません。",
	lkNew: "番号（数字4けた）",
	lkNew2: "もう一度、同じ番号",
	lkWarn: "番号を忘れると、外せるまで7日かかります。紙などに書いておいてください。",
	lkBad4: "数字4つを入れてください",
	lkEasy: "すぐに当てられる番号です。別の番号にしてください",
	lkDiff: "2つの番号がちがいます",
	lkPin: "おうちの人の番号",
	lkWrong: "番号がちがいます",
	lkWait: "間違いが続いたので、あと{m}分待ってください",
	lkNext: "次へ",
	lkForgot: "番号を忘れた",
	lkForgotP: "7日たつと、番号なしでロックを外せます。それまで「設定」に、その日づけが出ます。",
	lkForgotGo: "7日後に外せるようにする",
	lkForgotOk: "{d}から、番号なしでロックを外せます",
	lkFreeP: "番号を入れなくても、外せます。",
	lkDone: "あんしんロックをかけました",
	lkGone: "ロックを外しました。チャットなどは「プライバシー」でオンにできます",
	lkGoneH:
		"ロックを外しました。友だちに見せていた家は、また見えるようになります。チャットなどは「プライバシー」でオンにできます"
});
