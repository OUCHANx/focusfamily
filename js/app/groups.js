/* Groups: making, joining, planning times together, the week of a group. */
/* ---- links: written by tools/fmt.mjs ---- */
import {Friends, Invite, faceOf, myFace} from "./friends.js";
import {I18N} from "./words.js";
import {$, esc, headOf} from "./base.js";
import {store} from "./store.js";
import {P, now, t} from "./prefs.js";
import {MAPS} from "./seats.js";
import {track} from "./records.js";
import {RUN, S} from "./clock.js";
import {msg} from "./toast.js";
import {Remind} from "./timer.js";
import {careStop} from "./calm.js";
import {closeCard} from "./room.js";
import {hmFmt} from "./places.js";
import {Chat} from "./chat.js";
import {Circle, GroupWeek} from "./circle.js";
import {Age, Ask, JA, Safe} from "./safe.js";
import {Lock} from "./lock.js";
import {People} from "./people.js";
import {Start} from "./hello.js";
import * as FR from "../friends.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
import {sceneSVG} from "../scene.js";
import {tomoruSVG} from "../tomoru.js";
export {PLAN_WORDS, Groups, wayPic};
/* ---- end of links ---- */
/* ---------- groups (schema10.sql): make one, invite with a 6-letter code, plan study times together ---------- */
const G_PURP = ["exam", "test", "license", "reading", "other"];
/* the picture of what a group is for */
const G_LOOK = {
	exam: ["exam", "coral"],
	test: ["pencil", "sun"],
	license: ["medal", "mint"],
	reading: ["book", "lilac"],
	other: ["friends", "sky"]
};
/* what to do together in a public group: the same words stand in _plan_words() of schema15.sql */
const PLAN_WORDS = [
	"いっしょに集中",
	"朝の勉強",
	"放課後の勉強",
	"夜の勉強",
	"宿題",
	"過去問",
	"暗記",
	"テスト勉強"
];
const Groups = {
	list: null,
	view: 0,
	detail: null,
	mode: "",
	found: null,
	/* the week of the open group (week_board): the sum of all, the goal, and in a private group who stands on the board */
	board: null,
	boardOf: 0,
	/* {id, code}: the group to go on with when the month of birth is answered */
	wait: null,
	rpc(n, a) {
		return Friends.rpc(n, a);
	},
	paint(quiet) {
		if (Friends.tab === "gr" && !$("friends").hidden && !(quiet && Friends.typing())) Friends.render();
	},
	async refresh(quiet) {
		try {
			const {data} = await this.rpc("my_groups");
			this.list = data || [];
		} catch (e) {
			this.list = this.list || [];
		}
		if (this.view) {
			try {
				const id = this.view,
					[{data}, board] = await Promise.all([
						this.rpc("group_detail", {p_id: id}),
						Circle.on ? Circle.rpc("week_board", {p_group: id}) : null
					]);
				if (id !== this.view) return;
				this.detail = data;
				/* no answer about the week: the last one stays */
				if (board || this.boardOf !== id) this.board = board;
				this.boardOf = id;
				if (!data) this.view = 0;
			} catch (e) {}
		}
		this.paint(quiet);
	},
	async open(id) {
		this.view = id;
		this.detail = null;
		this.mode = "";
		this.paint();
		await this.refresh();
		$("friends").scrollTop = 0;
	},
	when(iso) {
		const d = new Date(iso);
		return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
	},
	/* the week of the whole group. Who has not studied is said nowhere, and there is no nought: a group of two cannot have a day with three */
	weekHtml(g) {
		const w = this.boardOf === g.id && this.board?.group;
		if (!w) return "";
		const goal = w.goal * 60,
			pct = goal ? Math.min(100, Math.round((w.minutes / goal) * 100)) : 0,
			card = `<div class="gw"><p class="gwn">${w.minutes ? `<b>${esc(hmFmt(w.minutes))}</b>` : ""}${goal ? `<span>${esc(t("gwGoal", {n: w.goal}))}</span>` : ""}</p>${goal ? UI.bar(pct / 100, t("gwBar", {n: pct}), {tone: "sun"}) : ""}<p>${esc(goal && w.minutes >= goal ? t("gwDone") : t(w.few ? "gwFew" : !w.minutes ? "gwNew" : g.is_public ? "gwOpen" : "gwAll"))}</p>${w.days ? `<p class="gwd">${ic("friends")}<span>${esc(t("gwDays"))}</span><b>${esc(t("bdDays", {n: w.days}))}</b></p>` : ""}</div>`,
			more =
				Circle.lv >= 15 && !w.few
					? [UI.row({ic: "share", tone: "mint", title: t("gwCard"), at: 'data-a="gcard"'})]
					: [];
		return (
			UI.group(t("gwH"), [card, ...more], "chart") +
			(w.mine
				? `<details class="pl-new gw-set"${this.setOpen ? " open" : ""}><summary class="btn">${ic("gear")}${esc(t("gwSet"))}</summary><div class="pl-form"><label>${esc(t("gwSetL"))}<select id="gwG">${[
						...new Set([0, 5, 10, 20, 30, 50, 80, 100, 150, 200, 300, w.goal])
					]
						.sort((a, b) => a - b)
						.map(
							n =>
								`<option value="${esc(n)}"${n === w.goal ? " selected" : ""}>${esc(n ? t("gwHours", {n}) : t("gwNoGoal"))}</option>`
						)
						.join(
							""
						)}</select></label><button type="button" class="btn" data-a="ggoal">${esc(t("gwSave"))}</button></div><div class="u-rows">${UI.row({title: t("gwQuiet"), sub: t("gwQuietN"), sw: !!w.quiet, at: 'id="gwQ" data-a="gquiet"'})}</div></details>`
				: w.quiet
					? `<p class="note">${esc(t("gwQuietOn"))}</p>`
					: "") +
			(g.is_public
				? ""
				: UI.group(t("bdH"), Circle.rows(this.board), "medal") + `<p class="note">${esc(t("bdP"))}</p>`)
		);
	},
	/* the promises of an exam week are one line: joined, left and taken away together */
	testHtml(g, x) {
		if (!x) return "";
		const b = (a, k, cls) => `<button type="button" class="btn ${cls}" data-a="${a}">${esc(t(k))}</button>`;
		return Friends.plan({
			title: t("gtH"),
			at: x.first,
			map: x.map,
			cls: " gt",
			span: t(x.days > 1 ? "gtSpan" : "gtOne", {
				a: FR.date(new Date(x.first)),
				b: FR.date(new Date(x.last)),
				h: FR.hour(new Date(x.first)),
				m: x.minutes
			}),
			by: t("grPlanN", {n: x.n}),
			live: x.live,
			acts:
				(x.live && x.joined && MAPS[x.map]
					? `<button type="button" class="btn main" data-a="go" data-m="${esc(x.map)}">${esc(t("grGoNow"))}</button>`
					: "") +
				(x.joined ? b("gtleave", "gtLeave", "quiet") : b("gtjoin", "gtJoin", "main")) +
				(g.mine ? b("gtend", "gtEnd", "quiet") : "")
		});
	},
	testForm() {
		const day = i => {
				const d = new Date(new Date(now()).setHours(12, 0, 0, 0) + i * 864e5);
				return `<option value="${FR.inputDate(d)}"${i === 7 ? " selected" : ""}>${esc(FR.date(d))}</option>`;
			},
			opt = (v, on, x) => `<option value="${v}"${on ? " selected" : ""}>${x}</option>`;
		return `<details class="pl-new"><summary class="btn">${ic("exam")}${esc(t("gtNew"))}</summary><div class="pl-form"><p class="note">${esc(t("gtP"))}</p><div class="pl-when gt-two"><label>${esc(t("gtDay"))}<select id="gtD" data-t>${Array.from({length: 40}, (_, i) => day(i + 1)).join("")}</select></label><label>${esc(t("gtTime"))}<select id="gtT" data-t>${[6, 7, 8, 9, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22].map(h => opt(h + ":00", h === 20, h + "時")).join("")}</select></label></div><div class="pl-two"><label>${esc(t("plMin"))}<select id="gtM" data-t>${[25, 50, 60, 90, 120].map(m => opt(m, m === 50, m + "分")).join("")}</select></label><label>${esc(t("plWhere"))}${Friends.placeSel("gtP")}</label></div><p class="note gt-say" id="gtSay" role="status"></p><button type="button" class="btn main" data-a="gtmake">${esc(t("gtMake"))}</button></div></details>`;
	},
	/* what the form would make, in words, before anything is made */
	testSay() {
		if (!$("gtSay")) return null;
		const w = FR.testWeek($("gtD").value, $("gtT").value, now());
		$("gtSay").textContent = w
			? t(w.days > 1 ? "gtWill" : "gtWill1", {
					a: FR.date(new Date(w.first)),
					b: FR.date(new Date(w.last)),
					h: FR.hour(new Date(w.first)),
					m: $("gtM").value,
					n: w.days
				})
			: t("gtNo");
		return w;
	},
	html() {
		if (this.view) return this.detailHtml();
		const L = this.list,
			m = this.mode;
		let h = "";
		if (L == null) h += `<p class="note">${esc(t("frLoading"))}</p>`;
		else if (!L.length) h += UI.say(t("grEmpty"), {mood: "wave"});
		else
			h += UI.group(
				t("grMine"),
				L.map(
					g =>
						`<button type="button" class="u-row gr" data-a="gopen" data-g="${esc(g.id)}">${UI.tile(...G_LOOK[g.purpose])}<span class="u-txt"><b>${esc(g.name)}</b>${g.studying ? `<small class="on">${esc(t("grStudying", {n: g.studying}))}</small>` : `<small>${esc(t("grp_" + g.purpose))}・${esc(t("grMembers", {n: g.members}))}</small>`}${g.next_at ? `<small>${esc(t("grNext", {d: this.when(g.next_at), p: g.next_title}))}</small>` : ""}</span><i class="u-go"></i></button>`
				),
				"friends"
			);
		const g = Chat.grown();
		if (Safe.ban()) return h + `<p class="note gsafe">${esc(t("grSafe"))}</p>`;
		h += `<div class="gacts">${[
			["new", "grMake", "pencil", "sun"],
			["code", "grJoinCode", "lock", "mint"],
			...(JA ? [["find", "grFind", "search", "sky"]] : [])
		]
			.map(
				([k, n, i, c]) =>
					`<button type="button" data-a="gmode" data-m="${k}" aria-expanded="${m === k}">${UI.tile(i, c)}<b>${esc(t(n))}</b></button>`
			)
			.join("")}</div>`;
		if (m === "new")
			h += `<div class="pl-form gform"><label>${esc(t("grName"))}<input id="gN" maxlength="20" placeholder="${esc(t("grNamePh"))}" autocomplete="off"></label>
      <label>${esc(t("grPurpose"))}<select id="gP">${G_PURP.map(k => `<option value="${k}">${esc(t("grp_" + k))}</option>`).join("")}</select></label>
      <fieldset class="gpub"><legend>${esc(t("grWho"))}</legend><label><input type="radio" name="gV" value="0" checked><span>${esc(t("grPrivate"))}</span></label>${JA && g ? `<label><input type="radio" name="gV" value="1"><span>${esc(t("grPublic"))}</span></label>` : ""}${Chat.words() ? `<p class="note">${esc(t("grTextNote"))}</p>` : ""}</fieldset>
      <button type="button" class="btn main" data-a="gcreate">${esc(t("grCreate"))}</button><p class="fm" id="gMsg" role="status"></p></div>`;
		if (m === "code")
			h += `<div class="pl-form gform"><label>${esc(t("grCode"))}<input id="gC" maxlength="6" placeholder="${esc(t("grCodePh"))}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <button type="button" class="btn main" data-a="gjoin">${esc(t("grJoin"))}</button><p class="fm" id="gMsg" role="status"></p></div>`;
		if (m === "find") {
			if (g == null) h += Age.form('data-a="age"');
			else if (!g) h += `<p class="note">${esc(t("grUnder13"))}</p>`;
			else {
				h += `<div class="pl-form gform"><label>${esc(t("grSearch"))}<input id="gQ" maxlength="20" placeholder="${esc(t("grSearchPh"))}" autocomplete="off"></label>
        <label>${esc(t("grPurpose"))}<select id="gF"><option value="">${esc(t("grAll"))}</option>${G_PURP.map(k => `<option value="${k}">${esc(t("grp_" + k))}</option>`).join("")}</select></label>
        <button type="button" class="btn main" data-a="gsearch">${esc(t("grSearchBtn"))}</button></div>`;
				if (this.found)
					h += this.found.length
						? UI.group(
								t("grFoundH"),
								this.found.map(
									g =>
										`<div class="f gf">${UI.tile(...G_LOOK[g.purpose])}<span class="u-txt"><b>${esc(g.name)}</b><small>${esc(t("grp_" + g.purpose))}・${esc(t("grMembers", {n: g.members}))}</small></span><span class="acts2">${g.joined ? `<button type="button" class="btn" data-a="gopen" data-g="${esc(g.id)}">${esc(t("grOpen"))}</button>` : `<button type="button" class="btn quiet" data-a="greport" data-g="${esc(g.id)}">${esc(t("grReport"))}</button><button type="button" class="btn" data-a="gjoinid" data-g="${esc(g.id)}">${esc(t("grJoinS"))}</button>`}</span></div>`
								)
							)
						: `<p class="note">${esc(t("grFoundNone"))}</p>`;
			}
		}
		return h + `<p class="note gsafe">${esc(t("grSafe"))}</p>`;
	},
	detailHtml() {
		const g = this.detail;
		const back = `<button type="button" class="btn quiet gback" data-a="gback">${ic("back")}${esc(t("grBack"))}</button>`;
		if (!g) return back + `<p class="note">${esc(t("frLoading"))}</p>`;
		const nowT = now();
		const plan = p => {
			const st = Date.parse(p.starts_at),
				live = nowT >= st - 6e5 && nowT < st + p.minutes * 6e4;
			return Friends.plan({
				title: p.title,
				at: p.starts_at,
				min: p.minutes,
				map: p.map_id,
				by: t("grPlanN", {n: p.n}),
				live,
				acts: p.joined
					? (live && MAPS[p.map_id]
							? `<button type="button" class="btn main" data-a="go" data-m="${esc(p.map_id)}">${esc(t("grGoNow"))}</button>`
							: "") +
						`<button type="button" class="btn quiet" data-a="gpleave" data-p="${esc(p.id)}">${esc(t(p.mine || g.mine ? "plDelete" : "plLeave"))}</button>`
					: `<button type="button" class="btn" data-a="gpjoin" data-p="${esc(p.id)}">${esc(t("plJoin"))}</button>`
			});
		};
		const F = Circle.on ? FR.foldTest(g.plans, now()) : {rest: g.plans, test: null};
		const mem = (x, i) =>
			`<div class="f gm">${UI.person({
				name: x.me ? t("you") : x.name || "@" + x.handle,
				state: x.studying ? "focus" : "off",
				say:
					(x.owner ? t("grLeader") + "・" : "") +
					(x.studying
						? MAPS[x.map_id]
							? t("grNowStudy", {p: t(MAPS[x.map_id].name)})
							: t("frStudy")
						: t("frOffline2")),
				pic: x.me
					? myFace()
					: faceOf(x.handle, x.color || Friends.list.find(f => f.handle === x.handle)?.color),
				right:
					(!x.me && x.studying && MAPS[x.map_id]
						? `<button type="button" class="btn fr-go" data-a="go" data-m="${esc(x.map_id)}" aria-label="${esc(t("frGoTo", {n: x.name || "@" + x.handle}))}">${esc(t("frGo"))}</button>`
						: "") +
					(x.me
						? ""
						: `<button type="button" class="fr-more" data-a="gmore" data-x="${i}" aria-label="${esc(t("ppMore", {n: x.name || "@" + x.handle}))}">…</button>`)
			})}</div>`;
		return (
			back +
			`<div class="gr-top">${UI.tile(...G_LOOK[g.purpose])}<div class="u-txt"><h3>${esc(g.name)}</h3><small>${esc(t("grp_" + g.purpose))}・${esc(t(g.is_public ? "grIsPublic" : "grIsPrivate"))}・${esc(t("grMembers", {n: g.members.length}))}</small></div></div>
			<section class="fr-inv gr-tk"><small>${esc(t("grInviteH"))}</small><b class="gcode">${esc(g.code)}</b><button type="button" class="btn main" data-a="gcopy">${ic("share")}${esc(t("grCopy"))}</button><p class="note">${esc(t(g.is_public ? "grTextPub" : Chat.words() ? "grTextPriv" : "grTextPriv0"))} ${esc(t("grInviteHelp", {n: this.max()}))}</p>${Invite.box(this.link(g.code))}</section>
			${this.weekHtml(g)}${UI.group(t("grPlans"), g.plans.length ? [this.testHtml(g, F.test), ...F.rest.map(plan)] : [`<p class="note">${esc(t("grPlansNone"))}</p>`], "calendar")}
			${
				Safe.ban()
					? ""
					: Friends.planForm(
							"gp",
							t("grPlanNew"),
							`<button type="button" class="btn main" data-a="gpmake">${esc(t("grPlanMake"))}</button>`,
							{min: 50, open: !g.plans.length, words: g.is_public}
						) + (Circle.on && g.mine && !F.test ? this.testForm() : "")
			}
			${UI.group(t("grMemH", {n: g.members.length}), g.members.map(mem), "person")}
			<div class="gend">${!g.mine && (g.is_public || Safe.on) ? `<button type="button" class="btn quiet" data-a="greport" data-g="${esc(g.id)}">${esc(t("grReport"))}</button>` : ""}<button type="button" class="btn quiet" data-a="gleave">${esc(t("grLeave"))}</button>${g.mine ? `<button type="button" class="btn danger" data-a="gdel">${esc(t("grDelete"))}</button>` : ""}</div>`
		);
	},
	/* how many fit into a group */
	max: () => (Circle.on ? 50 : 30),
	link(c) {
		return location.origin + location.pathname + "?g=" + c;
	},
	/* again: the month of birth was asked a moment ago */
	async join(id, code, again) {
		const r = (await this.rpc("join_group", {p_id: id, p_code: code})).data;
		if (r === "ok" || r === "already") {
			if (r === "ok") track("group_join", {by: code ? "code" : "list"});
			await this.refresh();
			const g = code ? this.list.find(x => x.code === code.toUpperCase()) : this.list.find(x => x.id === id);
			if (g?.is_public && !JA) {
				if (r === "ok") await this.rpc("leave_group", {p_id: g.id});
				msg("grJaOnly");
				await this.refresh();
				return r;
			}
			msg(r === "ok" ? "gr_joined" : "gr_already");
			if (g) this.open(g.id);
		} else {
			/* a public group: the same question as everywhere, then on with this group. Nobody else hears of the answer */
			if (r === "age" && !again) {
				if (Chat.grown() == null) {
					this.wait = {id, code};
					Friends.render();
					return r;
				}
				if (P.birth && Chat.grown()) {
					await Chat.sendAge(true);
					return this.join(id, code, true);
				}
			}
			if (r === "limit" && Safe.on) await Safe.read().catch(() => {});
			const M = $("gMsg"),
				say = Safe.ban()
					? "fr_banned"
					: r === "age" && Chat.grown() == null
						? "grAgeNeed"
						: "gr_" + (r || "error");
			if (M) M.textContent = t(say, {n: this.max()});
			else msg(say, {n: this.max()});
		}
		return r;
	},
	async act(b) {
		const a = b.dataset.a,
			g = +b.dataset.g || 0,
			D = this.detail;
		if (a === "gmode") {
			this.mode = this.mode === b.dataset.m ? "" : b.dataset.m;
			this.found = null;
			this.paint();
			({new: "gN", code: "gC", find: "gQ"})[this.mode] &&
				$({new: "gN", code: "gC", find: "gQ"}[this.mode])?.focus();
			return;
		}
		if (a === "gopen") {
			this.open(g);
			return;
		}
		if (a === "gback") {
			this.view = 0;
			this.detail = null;
			this.paint();
			this.refresh();
			return;
		}
		if (a === "gcreate") {
			if (careStop($("gN"))) return;
			const r =
				(
					await this.rpc("create_group", {
						p_name: $("gN").value,
						p_purpose: $("gP").value,
						p_public: document.querySelector("input[name=gV]:checked")?.value === "1"
					})
				).data || {};
			if (r.ok) {
				msg("gr_made");
				this.mode = "";
				await this.open(r.id);
			} else $("gMsg").textContent = t("gr_" + (r.error || "error"));
			return;
		}
		if (a === "gjoin") {
			const c = $("gC").value.trim();
			if (!/^[A-Za-z2-9]{6}$/.test(c)) {
				$("gMsg").textContent = t("gr_not_found");
				return;
			}
			await this.join(null, c);
			return;
		}
		if (a === "gjoinid") {
			await this.join(g, null);
			return;
		}
		if (a === "gsearch") {
			if (careStop($("gQ"))) return;
			try {
				const {data} = await this.rpc("find_groups", {p_q: $("gQ").value, p_purpose: $("gF").value});
				this.found = data || [];
			} catch (e) {
				this.found = [];
			}
			const q = $("gQ").value,
				f = $("gF").value;
			this.paint();
			$("gQ").value = q;
			$("gF").value = f;
			return;
		}
		if (a === "greport") {
			const f = D?.id === g ? D : this.found?.find(x => x.id === g);
			People.open({group: {id: g, name: f?.name || "", mine: D?.id === g}});
			return;
		}
		if (!D) return;
		if (a === "gcopy") {
			await Invite.send(t("invGr", {n: D.name}), this.link(D.code), "gr_copied");
			return;
		}
		if (a === "gpmake") {
			if (careStop($("gpT"))) return;
			const w = $("gpW").value + "T" + $("gpH").value,
				r = (
					await this.rpc("create_group_plan", {
						p_group: D.id,
						p_title: $("gpT").value,
						p_map: $("gpP").value,
						p_starts: w ? new Date(w).toISOString() : null,
						p_minutes: +$("gpM").value
					})
				).data;
			if (r === "ok") {
				msg("gr_planMade");
				Remind.again();
				await this.refresh();
			} else $("gpMsg").textContent = t("grp_err_" + (r || "invalid"));
			return;
		}
		if (a === "gcard") return GroupWeek.open(D);
		if (a === "ggoal" || a === "gquiet") {
			this.setOpen = true;
			const r = await Circle.rpc(
				"set_group",
				a === "ggoal" ? {p_id: D.id, p_goal: +$("gwG").value} : {p_id: D.id, p_quiet: b.checked}
			);
			Circle.at = -1e9;
			msg(r !== "ok" ? "gr_error" : a === "ggoal" ? "gwSaved" : b.checked ? "gwQuietYes" : "gwQuietNo");
			await this.refresh();
			return;
		}
		if (a === "gtmake") {
			const w = this.testSay();
			if (!w) return;
			b.disabled = true;
			const r = await Circle.rpc("group_test_week", {
				p_id: D.id,
				p_first: new Date(w.first).toISOString(),
				p_days: w.days,
				p_minutes: +$("gtM").value,
				p_map: $("gtP").value
			});
			b.disabled = false;
			if (r !== "ok") return void ($("gtSay").textContent = t("pm_error"));
			track("promise", {of: "test"});
			msg("gtMade", {n: w.days});
			Remind.again();
			await this.refresh();
			return;
		}
		if (a === "gtjoin" || a === "gtleave") {
			const join = a === "gtjoin",
				ids = FR.foldTest(D.plans, now()).test?.ids || [];
			if (Circle.lv >= 15) await Circle.rpc("join_group_test", {p_id: D.id, p_join: join});
			else for (const id of ids) await this.rpc("join_group_plan", {p_id: id, p_join: join});
			Remind.again();
			if (join) {
				track("plan_join", {of: "group"});
				msg("gtJoined");
			}
			await this.refresh();
			return;
		}
		if (a === "gtend") {
			if (!(await Ask.yes(t("gtEndQ"), t("gtEndN"), t("gtEnd")))) return;
			if (Circle.lv >= 15) await Circle.rpc("end_group_test", {p_id: D.id});
			else
				for (const id of FR.foldTest(D.plans, now()).test?.ids || [])
					await this.rpc("join_group_plan", {p_id: id, p_join: false});
			Remind.again();
			await this.refresh();
			return;
		}
		if (a === "gpjoin" || a === "gpleave") {
			await this.rpc("join_group_plan", {p_id: +b.dataset.p, p_join: a === "gpjoin"});
			Remind.again();
			if (a === "gpjoin") track("plan_join", {of: "group"});
			await this.refresh();
			return;
		}
		if (a === "gmore") {
			const x = D.members[+b.dataset.x],
				f = Friends.list.find(f => f.handle === x.handle);
			People.open({
				name: x.name,
				handle: x.handle,
				place: "group",
				friend: f?.state === "friend",
				/* members of a public group are strangers to each other */
				add: !D.is_public && !!x.handle && !f && !Safe.ban(),
				kick: D.mine ? D.id : 0
			});
			return;
		}
		if (a === "gleave") {
			if (!(await Ask.yes(t("grLeaveQ", {n: D.name}), D.mine ? "" : t("grLeaveNote"), t("grOut")))) return;
			await this.leave(D.id);
			return;
		}
		if (a === "gdel") {
			if (!(await Ask.yes(t("grDeleteQ", {n: D.name}), t("grDeleteNote"), t("grDelete")))) return;
			await this.rpc("delete_group", {p_id: D.id});
			this.view = 0;
			this.detail = null;
			msg("gr_deleted");
			await this.refresh();
			return;
		}
	},
	async leave(id) {
		await this.rpc("leave_group", {p_id: id});
		this.view = 0;
		this.detail = null;
		msg("gr_left");
		await this.refresh();
	},
	/* ?g=CODE invite links: ask once, after the friends system is ready */
	/* the town may still be closing cards while it loads, so the question is shown again until it is answered (at most 5 times) */
	async invite(n = 0) {
		if (Lock.on) return;
		if (Start.due() || RUN(S.phase)) return void setTimeout(() => this.invite(n), 5000);
		const c = n ? this.pend : store.get("ginvite", "");
		if (!c) return;
		if (!n) {
			store.set("ginvite", "");
			this.pend = c;
		}
		const el = $("bcard");
		if (!n || (el.hidden && !document.querySelector("dialog[open]"))) {
			el.className = "bcard mid";
			el.hidden = false;
			el.dataset.k = "";
			el.innerHTML = `<button type="button" class="x" aria-label="閉じる">✕</button><h3>${esc(t("grInvited"))}</h3><p>${esc(t(Chat.words() ? "grInvitedP" : "grInvitedP0", {c}))}</p><button type="button" class="btn main go">${esc(t("grJoin"))}</button>`;
			el.querySelector(".x").onclick = () => {
				this.pend = "";
				closeCard();
			};
			el.querySelector(".go").onclick = async () => {
				this.pend = "";
				el.hidden = true;
				Friends.tab = "gr";
				Groups.view = 0;
				$("places").hidden = $("drawer").hidden = true;
				$("friends").hidden = false;
				/* the month of birth first, when it was never asked */
				if (Age.due()) this.wait = {id: null, code: c};
				Friends.render();
				if (!this.wait) await this.join(null, c);
			};
		}
		if (n < 5) setTimeout(() => this.pend && this.invite(n + 1), 2500);
	}
};
Object.assign(I18N.ja, {
	frTabF: "友だち",
	frTabG: "グループ",
	grTitle: "グループ",
	grCount: "{n}こ",
	grEmpty: "仲間と時間を決めて、同じ部屋で勉強できるよ。作るか、招待コードで入ろう！",
	grMembers: "{n}人",
	grMine: "入っているグループ",
	grFoundH: "見つかったグループ",
	grJoinS: "入る",
	grStudying: "いま{n}人が勉強中",
	grNext: "次の予定：{d} {p}",
	grMake: "作る",
	grJoinCode: "コードで入る",
	grFind: "さがす",
	grName: "グループの名前",
	grNamePh: "例：朝の数学部",
	grPurpose: "目的",
	grWho: "だれが入れる？",
	grPrivate: "招待コードを知っている人だけ（おすすめ）",
	grPublic: "だれでも探せる（13歳から）",
	grCreate: "この内容で作る",
	grCode: "招待コード（6文字）",
	grCodePh: "例：AB3CD5",
	grJoin: "グループに入る",
	grUnder13: "公開グループは13歳から使えます。招待コードがあれば、友だちのグループには入れます。",
	grSearch: "グループの名前",
	grSearchPh: "例：英語",
	grAll: "すべて",
	grSearchBtn: "この条件で探す",
	grFoundNone: "見つかりませんでした。条件を変えるか、自分で作ってみよう",
	grOpen: "開く",
	grReport: "通報",
	grReportQ: "グループ「{n}」を通報する",
	grSafe: "グループには、学校名・住所・SNSのIDを書かないでください。知らない人に会う約束はしないでください。",
	grBack: "グループ一覧",
	grGoNow: "いまから入る",
	grLive: "いま勉強中",
	grPlanN: "{n}人が参加",
	grLeader: "リーダー",
	grNowStudy: "{p}で勉強中",
	grIsPublic: "公開",
	grIsPrivate: "招待のみ",
	grInviteH: "招待コード",
	grCopy: "招待を送る",
	grInviteHelp: "コードかリンクで、{n}人まで入れます。",
	grTextPriv:
		"同じ部屋にいるグループの人どうしで、文字も送りあえます。知らない人にはコードを渡さないでください。",
	grTextPriv0: "知らない人にはコードを渡さないでください。",
	grTextPub: "公開グループの人どうしが部屋で送れるのは、スタンプだけです。",
	grTextNote:
		"部屋で文字も送りあえるのは、招待コードのグループだけです。公開グループの人どうしはスタンプだけです。",
	grPlans: "勉強の予定",
	grPlansNone: "まだ予定はありません。時間と場所を決めて、みんなで勉強しよう",
	grPlanNew: "予定を作る",
	grPlanMake: "この内容で作る",
	grMemH: "メンバー（{n}人）",
	grLeave: "グループからぬける",
	grOut: "ぬける",
	grDelete: "グループを消す",
	grKick: "グループから外す",
	grKickQ: "{h}さんをグループから外しますか？",
	grKickNote: "外した人は、もうこのグループに入れません。招待コードは新しくなります。",
	grLeaveNote:
		"いやなことがあってぬけるときは、ぬける前に「通報」を押してください。ぬけたあとは通報できないことがあります。",
	grAgeNeed: "このグループに入る前に、生まれた年と月を答えてください。",
	grJaOnly: "公開グループは、スマホやパソコンの言葉が日本語のときだけ使えます。",
	grLeaveQ: "「{n}」からぬけますか？",
	grDeleteQ: "「{n}」を消しますか？",
	grDeleteNote: "メンバー全員のグループと予定がなくなります。",
	grInvited: "グループに招待されています",
	grInvitedP:
		"招待コード {c} のグループに入りますか？ 入ると、同じ部屋にいるグループの人と文字も送りあえます。知らない人からの招待なら、入らないでください。",
	grInvitedP0: "招待コード {c} のグループに入りますか？ 知らない人からの招待なら、入らないでください。",
	grp_exam: "受験",
	grp_test: "定期テスト",
	grp_license: "資格",
	grp_reading: "読書",
	grp_other: "そのほか",
	gr_made: "グループを作りました。招待コードを友だちに送ろう",
	gr_joined: "グループに入りました",
	gr_already: "もう入っているグループです",
	gr_not_found: "そのコードのグループは見つかりません",
	gr_full: "このグループは{n}人でいっぱいです",
	gr_limit: "入れるグループは10こまで（作れるのは3こまで）です",
	gr_age: "公開グループは13歳から使えます",
	gr_no: "このグループには入れません",
	gr_invalid: "名前（20字まで）を入れてください",
	gr_ng: "連絡先・URL・きつい言葉は名前に使えません",
	gr_error: "うまくいきませんでした。少し待ってからもう一度どうぞ",
	gr_copied: "招待の文とリンクをコピーしました",
	gr_planMade: "予定を作りました。メンバーに見えます",
	gr_left: "グループからぬけました",
	gr_deleted: "グループを消しました",
	grp_err_invalid: "なにをするか・いつ（30日以内）を入れてください",
	grp_err_ng: "連絡先・URL・きつい言葉は使えません",
	grp_err_limit: "予定は10こまでです",
	grp_err_no: "このグループのメンバーではありません"
});
for (const el of document.querySelectorAll("[data-ic]")) el.innerHTML = ic(el.dataset.ic);
/* the picture while a place is being made: the town, or the house one goes to */
const wayPic = (el, id) => {
	el.querySelector(".scene").innerHTML = sceneSVG(id);
	el.querySelector(".ld-tm").innerHTML = tomoruSVG("happy");
};
/* a drawn world is put into its place when that place is first seen: a closed sheet costs nothing */
{
	const io = new IntersectionObserver(
		es => {
			for (const {target: el, isIntersecting: on} of es)
				if (on) {
					io.unobserve(el);
					el.innerHTML = sceneSVG(el.dataset.scene);
				}
		},
		{rootMargin: "200px"}
	);
	for (const el of document.querySelectorAll("[data-scene]:not(#hdScene)")) io.observe(el);
	/* the title of a page gets paper behind it as soon as the first card reaches it */
	new IntersectionObserver(([e]) => $("hd").classList.toggle("stuck", !e.isIntersecting), {
		rootMargin: "-80px 0px 0px 0px"
	}).observe($("hdScene"));
	/* the same for the sheets */
	addEventListener("scroll", e => headOf(e.target), {capture: true, passive: true});
	/* ✕ of the sheets over the picture; the way back to the button that opened it */
	const FROM = {friends: "b-friends", drawer: "b-info", places: "placeChip"};
	document.addEventListener("click", e => {
		const s = e.target.closest("[data-shut]")?.closest("#friends,#drawer,#places");
		if (!s) return;
		s.hidden = true;
		$(FROM[s.id])?.focus({preventScroll: true});
	});
}
$("b-friends").onclick = () => {
	const el = $("friends");
	if (el.hidden) {
		Friends.render();
		$("places").hidden = $("bcard").hidden = $("drawer").hidden = true;
		Friends.refresh(true);
		if (performance.now() - Circle.at > 60e3) Circle.read();
	}
	el.hidden = !el.hidden;
};
$("friends").addEventListener("click", e => {
	const b = e.target.closest("button[data-a],input[data-a]");
	if (b) Friends.act(b);
});
$("friends").addEventListener("input", e => {
	if (e.target.matches("[data-t]")) Groups.testSay();
});
$("friends").addEventListener(
	"toggle",
	e => {
		if (e.target.matches("[data-pmf]")) Circle.open = e.target.open;
		else if (e.target.open) Groups.testSay();
	},
	true
);
