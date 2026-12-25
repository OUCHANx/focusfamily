/* Screens for buying. Nothing can be bought: they are hidden while PAY is false (shop.js). */
/* ---- links: written by tools/fmt.mjs ---- */
import {itemState, keepUnder, oldWear, openStore, rebuildSoon, renderStore, setClCat, storeTab, topCol, tryBack,
	tryOn, wearAx, wearSet} from "./closet.js";
import {I18N} from "./words.js";
import {$, esc, monthKey} from "./base.js";
import {AVX, P, now, saveP, t} from "./prefs.js";
import {Day} from "./records.js";
import {S} from "./clock.js";
import {msg} from "./toast.js";
import {MC, bought, renderAkari, saveMC, twice} from "./shop.js";
import {Lock} from "./lock.js";
import {Bar} from "./bar.js";
import {Quests} from "./quests.js";
import {openCC} from "./creator.js";
import * as AVM from "../avatar.js";
import {icon as ic} from "../icons.js";
export {Buy};
/* ---- end of links ---- */
/* ---------- purchase screens (reports/課金画面の購買意欲デザイン.md): prices in yen, 1 coin = 1 yen, honest bonus, no timers,
   a final confirmation with the 特商法12条の6 items, age check and monthly caps for minors. Payment itself is 準備中. ---------- */
const Buy = {
	view: null,
	plan: "year",
	PACKS: [
		{y: 160, c: 160},
		{y: 480, c: 500},
		{y: 980, c: 1050},
		{y: 1960, c: 2150},
		{y: 4900, c: 5500}
	],
	PLANS: {month: {y: 480, per: "bPerMonth"}, year: {y: 3960, per: "bPerYear"}},
	yen: n => n.toLocaleString() + "円",
	age() {
		const b = P.birth;
		if (!b) return null;
		const [y, m] = b.split("-").map(Number),
			d = new Date();
		return d.getFullYear() - y - (d.getMonth() + 1 < m ? 1 : 0);
	},
	cap() {
		const a = this.age();
		return a == null ? null : a < 16 ? 5000 : a < 18 ? 10000 : 0;
	},
	spent() {
		return (MC.spend || {})[monthKey(now())] || 0;
	},
	first(y) {
		return !(MC.bought || []).includes(y);
	},
	html(tab) {
		const v = this.view;
		if (v && v.tab === tab)
			return v.kind === "confirm" ? this.confirm(v) : v.kind === "law" ? this.law() : this.parents();
		return tab === "coins" ? this.coins() : this.prem();
	},
	foot() {
		return `<p class="buy-links"><button type="button" class="link" data-bv="law">${esc(t("bLaw"))}</button><button type="button" class="link" data-bv="parents">${esc(t("bParents"))}</button></p>`;
	},
	coins() {
		const best = this.PACKS.reduce((a, p) => (p.c / p.y > a.c / a.y ? p : a));
		return `<p class="pm-status"><b>${ic("coin", "cur")} ${esc((MC.coins || 0).toLocaleString())} ${esc(t("coinUnit"))}</b>${esc(t("bCoinRate"))}</p>
    <ul class="pm-rows buy-packs">${this.PACKS.map((p, i) => {
			const extra = p.c - p.y;
			return `<li><span class="pm-ic coin-pile" data-n="${i}">${ic("coin")}</span>
      <span><b>${p.c.toLocaleString()} ${esc(t("coinUnit"))}</b><small>${extra > 0 ? esc(t("bExtra", {n: extra, p: Math.round((extra / p.y) * 100)})) : esc(t("bNoExtra"))}${this.first(p.y) ? ` ・ <span class="buy-first">${esc(t("bFirst", {n: p.c.toLocaleString()}))}</span>` : ""}</small>${p === best ? `<i class="buy-best">${esc(t("bBest"))}</i>` : ""}</span>
      <button type="button" class="btn buy-price" data-pack="${p.y}" aria-label="${esc(t("bPackAria", {c: p.c.toLocaleString(), y: this.yen(p.y)}))}">${this.yen(p.y)}</button></li>`;
		}).join("")}</ul>
    <p class="note">${esc(t("bCoinUse"))}</p>${this.foot()}`;
	},
	prem() {
		const rows = [
				["door", "pm2"],
				["coin", "pm3"],
				["spark", "pm4"]
			],
			pl = this.PLANS,
			m = pl.month.y,
			yr = pl.year.y,
			off = Math.round((1 - yr / (m * 12)) * 100);
		return `<p class="pm-status"><b>${esc(t("pmOn"))}</b>${esc(t("pmFree"))}</p>
    <h3 class="buy-h">${esc(t("bSupportH"))}</h3><p class="buy-lead">${esc(t("bSupport"))}</p>
    <ul class="pm-rows">${rows.map(([i, k]) => `<li><span class="pm-ic">${ic(i)}</span><span><b>${esc(t(k))}</b><small>${esc(t(k + "d"))}</small></span><em>${esc(t("pmUsing"))}</em></li>`).join("")}</ul>
    <div class="buy-plans" role="radiogroup" aria-label="${esc(t("bPlan"))}">${["month", "year"].map(k => `<button type="button" role="radio" aria-checked="${this.plan === k}" data-plan="${k}"><b>${esc(t(k === "month" ? "bMonth" : "bYear"))}</b><span>${this.yen(pl[k].y)}<small>${esc(t(pl[k].per))}</small></span>${k === "year" ? `<small class="buy-sub">${esc(t("bYearNote", {m: this.yen(Math.round(yr / 12)), p: off}))}</small>` : `<small class="buy-sub">${esc(t("bMonthNote"))}</small>`}</button>`).join("")}</div>
    <button type="button" class="btn main buy-go" data-prem="${esc(this.plan)}">${esc(t("bPremGo"))}</button>
    <p class="note">${esc(t("bCancelHow"))}</p>${this.foot()}`;
	},
	ageForm() {
		const y = new Date().getFullYear();
		return `<div class="buy-age"><b>${esc(t("bAgeQ"))}</b><p class="note">${esc(t("bAgeWhy"))}</p>
    <div class="buy-age-row"><label>${esc(t("bYearOf"))}<select id="bAgeY">${Array.from(
			{length: 80},
			(_, i) => y - 6 - i
		)
			.map(v => `<option>${v}</option>`)
			.join("")}</select></label>
    <label>${esc(t("bMonthOf"))}<select id="bAgeM">${Array.from({length: 12}, (_, i) => `<option>${i + 1}</option>`).join("")}</select></label>
    <button type="button" class="btn" data-age="1">${esc(t("bAgeSave"))}</button></div></div>`;
	},
	confirm(v) {
		const isP = v.what === "prem",
			price = isP ? this.PLANS[v.plan].y : v.pack.y,
			name = isP
				? t(v.plan === "month" ? "bPremMonth" : "bPremYear")
				: t("bPackName", {c: v.pack.c.toLocaleString()});
		const cap = this.cap(),
			left = cap ? cap - this.spent() : null,
			over = cap && price > left;
		const next = new Date();
		if (isP) next.setMonth(next.getMonth() + (v.plan === "month" ? 1 : 12));
		const rows = [
			[
				"bRowItem",
				name + (!isP && this.first(v.pack.y) ? t("bRowFirst", {n: v.pack.c.toLocaleString()}) : "")
			],
			["bRowQty", t("bOne")],
			["bRowPrice", this.yen(price) + t("bTax")],
			["bRowPay", t(isP ? "bPayWhenSub" : "bPayWhen")],
			["bRowGet", t(isP ? "bGetSub" : "bGet")],
			...(isP
				? [
						[
							"bRowTerm",
							t(v.plan === "month" ? "bTermM" : "bTermY", {
								d: `${next.getMonth() + 1}月${next.getDate()}日`,
								y: this.yen(price)
							})
						],
						["bRowCancel", t("bCancelSub")]
					]
				: [
						["bRowCancel", t("bCancel")],
						["bRowExp", t("bExp")]
					])
		];
		return `<button type="button" class="link buy-back" data-bv="back">${esc(t("bBack"))}</button><h3 class="buy-h">${esc(t("bConfirmH"))}</h3>
    <dl class="buy-dl">${rows.map(([k, x]) => `<dt>${esc(t(k))}</dt><dd>${esc(x)}</dd>`).join("")}</dl>
    ${this.age() == null ? this.ageForm() : cap ? `<p class="buy-minor"><b>${esc(t("bAskParent"))}</b>${esc(t("bCapLeft", {c: this.yen(cap), l: this.yen(Math.max(0, left))}))}${over ? `<br>${esc(t("bOverCap"))}` : ""}</p>` : ""}
    <button type="button" class="btn main buy-go" disabled aria-describedby="buySoon">${esc(t("bPayBtn", {y: this.yen(price)}))}</button>
    <p class="note" id="buySoon">${esc(t(Lock.on ? "lkBuy" : "bSoonPay"))}</p>`;
	},
	law() {
		const rows = [
			"bLawSeller",
			"bLawAddr",
			"bLawContact",
			"bLawPrice",
			"bLawPay",
			"bLawWhen",
			"bLawCancel",
			"bLawEnv"
		];
		return `<button type="button" class="link buy-back" data-bv="back">${esc(t("bBack"))}</button><h3 class="buy-h">${esc(t("bLaw"))}</h3><dl class="buy-dl">${rows.map(k => `<dt>${esc(t(k))}</dt><dd>${esc(t(k + "V"))}</dd>`).join("")}</dl>`;
	},
	parents() {
		return `<button type="button" class="link buy-back" data-bv="back">${esc(t("bBack"))}</button><h3 class="buy-h">${esc(t("bParents"))}</h3>
    <ul class="buy-ul">${["bPar1", "bPar2", "bPar3", "bPar4"].map(k => `<li>${esc(t(k))}</li>`).join("")}</ul>`;
	},
	click(e) {
		const T = e.target,
			go = v => {
				this.view = v;
				renderStore();
				$("tabOther").scrollTop = 0;
				return true;
			};
		const bv = T.closest("[data-bv]");
		if (bv) return go(bv.dataset.bv === "back" ? null : {tab: storeTab, kind: bv.dataset.bv});
		const pk = T.closest("[data-pack]");
		if (pk)
			return go({
				tab: "coins",
				kind: "confirm",
				what: "coins",
				pack: this.PACKS.find(p => p.y === +pk.dataset.pack)
			});
		const pl = T.closest("[data-plan]");
		if (pl) {
			this.plan = pl.dataset.plan;
			renderStore();
			return true;
		}
		if (T.closest("[data-prem]")) return go({tab: "premium", kind: "confirm", what: "prem", plan: this.plan});
		if (T.closest("[data-age]")) {
			P.birth = `${$("bAgeY").value}-${String($("bAgeM").value).padStart(2, "0")}`;
			saveP();
			renderStore();
			return true;
		}
		return false;
	}
};
Object.assign(I18N.ja, {
	bCoinRate: "1コイン＝1円ぶん。コインは特別な服や家具に使えます。",
	bExtra: "{n}コイン おまけ（+{p}%）",
	bNoExtra: "おまけなし",
	bFirst: "はじめての1回は {n}コイン 追加",
	bBest: "いちばんお得",
	bPackAria: "{c}コインを{y}で買う",
	bCoinUse: "コインの有効期限はありません。勉強の機能は、コインがなくても全部使えます。",
	bLaw: "特定商取引法にもとづく表示",
	bParents: "保護者の方へ",
	bSupportH: "Focusfamilyを応援する",
	bSupport:
		"プレミアムの代金は、新しい部屋や服づくりと、サーバーの費用に使います。勉強の機能は、これからもずっと無料です。",
	bPlan: "プランを選ぶ",
	bMonth: "毎月",
	bYear: "1年ごと",
	bPerMonth: "／月",
	bPerYear: "／年",
	bYearNote: "月あたり {m}・{p}%お得",
	bMonthNote: "いつでもやめられます",
	bPremGo: "申し込み内容を見る",
	bCancelHow: "やめるときは「ストア → プレミアム → 解約する」で、いつでもやめられます。",
	bAgeQ: "生まれた年と月を教えてください",
	bAgeWhy: "はじめて買うときだけ聞いています。年齢にあわせて、1か月に使える金額の上限を決めるためです。",
	bYearOf: "年",
	bMonthOf: "月",
	bAgeSave: "決める",
	bPremMonth: "プレミアム（毎月）",
	bPremYear: "プレミアム（1年ごと）",
	bPackName: "{c}コイン",
	bRowFirst: "（はじめての1回は {n}コイン 追加）",
	bRowItem: "買うもの",
	bRowQty: "数量",
	bOne: "1つ",
	bRowPrice: "支払う金額",
	bTax: "（税込）",
	bRowPay: "支払いの時期と方法",
	bPayWhen: "申し込んだときに、クレジットカードなどで払います",
	bPayWhenSub: "申し込んだときと、そのあと更新日ごとに、クレジットカードなどで払います",
	bRowGet: "受け取り",
	bGet: "払ったあと、すぐにコインが増えます",
	bGetSub: "払ったあと、すぐに使えるようになります",
	bRowTerm: "契約の期間と更新",
	bTermM: "1か月ごとに自動で更新します。次の支払いは{d}・{y}です",
	bTermY: "1年ごとに自動で更新します。次の支払いは{d}・{y}です",
	bRowCancel: "取り消し・解約",
	bCancel:
		"デジタルの商品のため、受け取ったあとは取り消せません。18歳未満の人が保護者の同意なく買った場合は、取り消せることがあります",
	bCancelSub:
		"いつでも解約できます。更新日の前日までに解約すると、次から払いません。日割りの返金はありません",
	bRowExp: "コインの有効期限",
	bExp: "ありません",
	bConfirmH: "申し込み内容の確認",
	bBack: "戻る",
	bAskParent: "保護者の人に、買ってもいいか聞いてください。",
	bCapLeft: "今月の上限は{c}（あと{l}）です。",
	bOverCap: "今月はもう上限まで使ったので、この商品は来月まで買えません。",
	bPayBtn: "申し込む（{y}を払う）・準備中",
	bSoonPay: "お支払いの仕組みは準備中です。いまはまだ買えません。",
	bLawSeller: "販売事業者",
	bLawAddr: "所在地",
	bLawContact: "連絡先",
	bLawPrice: "販売価格",
	bLawPay: "支払い方法",
	bLawWhen: "引き渡しの時期",
	bLawCancel: "返品・解約",
	bLawEnv: "動作環境",
	bLawSellerV: "準備中（販売をはじめる前にのせます）",
	bLawAddrV: "準備中（請求があれば、すぐにお知らせします）",
	bLawContactV: "準備中",
	bLawPriceV: "それぞれの商品のページにのせた金額（税込）",
	bLawPayV: "クレジットカードなど（準備中）",
	bLawWhenV: "支払いが終わったあと、すぐ",
	bLawCancelV: "デジタルの商品のため、受け取ったあとの返品はできません。プレミアムはいつでも解約できます",
	bLawEnvV: "新しいブラウザ（クローム・サファリ・エッジ）",
	bPar1: "18歳未満の人は、1か月に使える金額に上限があります（16歳未満は5,000円、16〜17歳は10,000円）。",
	bPar2: "はじめて買うときに、生まれた年と月を聞いています。",
	bPar3:
		"スマホの見守り機能（iPhoneのスクリーンタイム、Androidのファミリーリンク）で、使える時間やお金をさらに決められます。",
	bPar4: "勉強の機能は、お金を払わなくても全部使えます。ガチャや、急がせる期間限定の売り方はしていません。"
});
$("tabOther").addEventListener("click", e => {
	if (Buy.click(e)) return;
	const g = e.target.closest("[data-go]");
	if (g) {
		$("shop").close();
		if (S.phase === "idle") Bar.go();
		else Bar.world();
		return;
	}
	if (e.target.closest("[data-cc]")) {
		/* what is only tried on goes back first: the event "close" comes later than openCC reads the figure */
		if (tryBack) {
			P.avatar = tryBack.a;
			P.color = topCol(tryBack.a);
			tryOn(null);
			saveP();
			rebuildSoon();
		}
		$("shop").close();
		openCC(() => openStore("closet"));
		return;
	}
	const sk = e.target.closest("[data-skin]");
	if (sk) {
		if (sk.dataset.try) {
			if (!tryBack) tryOn({a: P.avatar, c: P.color});
			msg("clTryMsg");
		} else tryOn(null);
		const a = wearSet(sk.dataset.skin);
		P.avatar = a;
		P.color = topCol(a);
		saveP();
		if (!sk.dataset.try) worn();
		renderStore();
		rebuildSoon();
		return;
	}
	const ct = e.target.closest("[data-cat]");
	if (ct) {
		setClCat(ct.dataset.cat);
		renderStore();
		return;
	}
	if (e.target.closest("[data-reset]")) {
		const a = oldWear();
		tryOn(null);
		wearAx(a);
		msg("clChanged");
		return;
	}
	if (e.target.closest("[data-save]")) {
		if (tryBack) return msg("clTryMsg");
		const looks = P.looks || [];
		const name = t("clLookName", {n: looks.length + 1});
		P.looks = [...looks, {name, a: AVX()}].slice(-3);
		saveP();
		msg("clSaved");
		renderStore();
		return;
	}
	const lk = e.target.closest("[data-look]");
	if (lk) {
		const l = (P.looks || [])[+lk.dataset.look];
		if (l) {
			tryOn(null);
			wearAx(AVM.normalize(l.a));
			msg("clChanged");
		}
		return;
	}
	const cl = e.target.closest("[data-color]");
	if (cl) {
		const [slot, v] = cl.dataset.color.split(":"),
			a = AVX();
		if (!a[slot]) return;
		a[slot] = {...a[slot], color: slot === "hair" ? +v : v};
		a.preset = "";
		keepUnder(b => (b[slot]?.id === a[slot].id ? {...b, [slot]: {...a[slot]}, preset: ""} : b));
		wearAx(a);
		return;
	}
	const b = e.target.closest("[data-item]");
	if (!b || twice(b.dataset.item)) return;
	const [slot, id] = b.dataset.item.split(":"),
		it = id && AVM.byId(id);
	if (it) {
		const s2 = itemState(it, Day.looks());
		if (!s2.own && s2.price) {
			const have = s2.cur === "coins" ? MC.coins || 0 : MC.akari;
			if (have < s2.price) {
				msg(s2.cur === "coins" ? "clPoorCoin" : "clPoor");
				return;
			}
			const was = {a: P.avatar, c: P.color, t: tryBack};
			MC[s2.cur] -= s2.price;
			MC.owned = [...new Set([...(MC.owned || []), it.part])];
			saveMC();
			renderAkari();
			bought({
				key: "buyDone",
				k: id,
				name: it.name,
				slow: !e.detail,
				back() {
					MC.owned = MC.owned.filter(x => x !== it.part);
					MC[s2.cur] += s2.price;
					/* the store is closed: nothing is tried on any more, the own clothes come back */
					const open = $("shop").open,
						own = (!open && was.t) || was;
					P.avatar = own.a;
					P.color = own.c;
					tryOn(open ? was.t : null);
					Quests.did("wear", -1);
					rebuildSoon();
				}
			});
		} else if (!s2.own) {
			if (!tryBack) tryOn({a: P.avatar, c: P.color});
			msg("clTryMsg");
		}
	}
	const put = a => {
			const b = AVM.equip(a, slot, id || null);
			if (!id) b[slot] = null;
			b.preset = "";
			return b;
		},
		own = !it || itemState(it, Day.looks()).own;
	if (own) keepUnder(put);
	wearAx(put(AVX()));
	if (own) worn();
});
/* somebody chose what to wear: said once, and counted for the quests */
const worn = () => {
	msg("clChanged");
	Quests.did("wear");
};
