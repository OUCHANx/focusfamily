/* What the app says and where: no connection, messages, inviting, the timer in the town, the camera button, narrow phones, and the words themselves.
   node voicetest.mjs   (ONLY=a,b for single parts, OUT=folder for screenshots). Nothing here reaches the live database: the client library is answered here. */
import fs from "fs";
import path from "path";
import {program} from "./parts.mjs";
import {ROOT, serve, launch, visitor, meet, wait} from "./tap.mjs";
const OUT = process.env.OUT || path.join(ROOT, "tools", "shots", "voice");
fs.mkdirSync(OUT, {recursive: true});
const only = (process.env.ONLY || "").split(",").filter(Boolean),
	want = id => !only.length || only.includes(id);
let bad = 0,
	b = null;
const ok = (what, good, extra = "") => {
	if (!good) bad++;
	console.log(good ? "ok  " : "FAIL", what, good || extra === "" ? "" : "— " + (typeof extra === "string" ? extra : JSON.stringify(extra)));
};

/* w: the words. No browser needed */
if (want("w")) {
	const src = program(ROOT),
		ja = {},
		from = src.indexOf("\tja: {"),
		to = src.indexOf("\n\ten: {"),
		en = src.indexOf("\n};", to);
	const take = (txt, re) => {
		for (const m of txt.matchAll(re)) ja[m[1]] = m[2];
	};
	take(src.slice(from, to), /\n\t\t(\w+):\s*"((?:[^"\\]|\\.)*)"/g);
	take(src.slice(en), /\n\t(\w+):\s*"((?:[^"\\]|\\.)*)"/g);
	const words = Object.entries(ja).filter(([, v]) => /[ぁ-んァ-ヶ一-龠]/.test(v)),
		find = (re, skip = () => false) => words.filter(([k, v]) => re.test(v) && !skip(k)).map(([k, v]) => k + ": " + v),
		none = (what, re, skip) => {
			const f = find(re, skip);
			ok("w: " + what, !f.length, f.slice(0, 6));
		},
		story = k => /^(grEmpty$|frNone$|b\d|ch\d|tm[A-Z]|qSay|sprite|qc\d|it_statue)/.test(k);
	ok("w: the dictionary was read", words.length > 700, words.length);
	none("old names of things", /セッション|サンプル|デモ|プレビュー|ロビー|ワールド|オーケー|OK|紹介|友達|ショップ|街(?!灯)|村|じゅんび中|休けい|テスター/);
	none("no words of the workshop", /タブ(?!レット)|同期|ローカル|ブラウザ|localStorage|開発者|オンライン/, k => /^(pwaOther|ntf|bLaw)/.test(k)); // the browser itself is meant in these
	none("one polite voice outside the mascot and the story", /(だよ|だね|てね|でね|なんだ|(?<!読)んだ|るよ|たよ|みて)([。！!]|$)|[てで]ね（/, story);
	none("points are あかり; 灯り is for the story", /灯り(?!精)/, story);
}

const K = "focusfamily.v1.",
	NOW = Date.now(),
	AV = {hair: 1, hc: 3, skin: 0},
	DONE = [
		{id: "s0", start: NOW - 90e6, end: NOW - 86.5e6, min: 30, subj: "", subjName: "英語", cat: "lang", memo: "", mode: 25, pauses: 0, pausedMin: 0, leaves: 0, seat: 3, map: "class"}
	],
	BASE = {nick: "テスト", onboarded: true, helloD: "2999-12-31", avatar: AV, hints: {town: 3, room: 3, my: 3}, goal: "juken", birth: "2008-04", asked7: true, map: "grand"},
	TOWN = {...BASE, city: true, seat: -1},
	ROOM = {...BASE, city: false, seat: 5},
	save = o => {
		if (!/^http/.test(location.protocol) || localStorage.getItem("focusfamily.v1.prefs")) return;
		for (const [k, v] of Object.entries(o)) localStorage.setItem("focusfamily.v1." + k, JSON.stringify(v));
	};
const srv = serve(),
	net = serve('window.FOCUSFAMILY_CONFIG={supabaseUrl:"http://offline.invalid",supabaseKey:"test"};');
/* a stand-in for the client library with a database without schema12.sql; window.__down: no request gets an answer. window.__seat: the seat the server holds for me */
const LIB = `const log=(window.__rpc=[]);window.__ev=window.__ev||[];
const ans=d=>window.__down?{data:null,error:{message:"TypeError: Failed to fetch"},status:0}:{data:d,error:null,status:200};
const chain=n=>{const o={};for(const k of ["select","eq","gt","gte","in","order","limit","upsert","delete"])o[k]=()=>o;o.insert=r=>{if(n==="events"&&!window.__down)window.__ev.push(...[].concat(r));return o};o.then=(a,b)=>Promise.resolve(ans(n==="seat_claims"&&window.__seat?[window.__seat]:[])).then(a,b);return o};
const D={my_profile:{handle:"me_1",invited:0},claim_invite:"ok",claim_seat:"ok",take_gifts:[],my_groups:[],list_plans:[],friends_month:[],list_friends:[]};
export const createClient=()=>({auth:{getSession:async()=>({data:{session:{user:{id:"u1"}}}}),signInAnonymously:async()=>({data:{session:{user:{id:"u1"}}}}),onAuthStateChange(){return{data:{subscription:{unsubscribe(){}}}}}},
from:chain,channel:()=>({on(){return this},subscribe(){return this},send(){}}),removeChannel:async()=>{},
rpc:async(n,a)=>{log.push([n,a]);if(!window.__down&&["enter_room","tick","room_counts","seat_card","gift_to","friend_by","block_by"].includes(n))return{data:null,error:{code:"PGRST202",message:"no such function"},status:404};
if(n==="heartbeat")return ans(window.__seat?"ok":"no_seat");if(n==="claim_seat"){const r=window.__claim?window.__claim(a):"ok";if(r==="ok"&&!window.__down)window.__seat={user_id:"u1",seat:a.p_seat,name:a.p_name,color:a.p_color,phase:"idle"};return ans(r)}
return ans(n==="join_room"?a.p_map+"-1":n in D?D[n]:null)}});`;
const open = async (data, w = 390, h = 844, o = {}) => {
	const v = await visitor(b, w, h, {init: save, arg: {prefs: data, sessions: DONE}, sw: "block", ...o});
	if (o.net)
		await v.ctx.route("**/vendor/supabase-js-*/**", r =>
			r.fulfill({contentType: "text/javascript", headers: {"access-control-allow-origin": "*"}, body: LIB})
		);
	if (o.pre) await v.ctx.addInitScript(o.pre);
	await v.p.goto((o.net ? net : srv).url + "?ff-test");
	await v.until(() => !document.querySelector("#loading") && document.querySelector("#travel").hidden && !!window.__ff, null, 120000, "the app is ready");
	await v.until(c => (c ? [...document.querySelectorAll(".tag")].some(t => !t.hidden && t.style.visibility !== "hidden") : !document.querySelector("#sessBar").hidden), data.city, 90000, "the place is there");
	return v;
};
const shot = (v, n) => v.p.screenshot({path: path.join(OUT, n + ".png")}),
	seen = (v, s) => v.p.evaluate(x => [...document.querySelectorAll(x)].some(e => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden"), s),
	say = (v, k, x) => v.p.evaluate(([k, x]) => window.__ff.msg(k, x), [k, x]);
const part = async (id, fn) => {
	if (!want(id)) return;
	b ||= await launch();
	try {
		await fn();
	} catch (e) {
		ok(`part ${id}`, false, e.message);
		for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({path: path.join(OUT, `FAILED-${id}.png`)}).catch(() => {});
	}
	for (const c of b.contexts()) await c.close();
};
const end = (v, id) => ok(`${id}: no page errors`, !v.errs.length, v.errs.join(" | "));
/* which things that can be pressed (or read in the bottom bars) lie under the message */
const GONE = "(no message)";
const under = v =>
	v.p.evaluate(gone => {
		const t = document.querySelector("#toast"),
			a = t.getBoundingClientRect(),
			top = [...document.querySelectorAll("dialog[open]")].pop(),
			out = [],
			/* the lower edge of the panel that a thing scrolls in */
			panel = e => {
				const p = e.closest(".drawer,.places,dialog,.hudL");
				return p && p !== e ? p.getBoundingClientRect().bottom : innerHeight;
			};
		if (t.hidden) return [gone];
		if (a.left < 11 || a.right > innerWidth - 11 || a.top < 0 || a.bottom > innerHeight) out.push(`off the edge ${a.left | 0}..${a.right | 0} ${a.top | 0}..${a.bottom | 0}`);
		for (const e of (top || document).querySelectorAll("button:not(.tag),input,select,a[href],#menu,#sessBar,#mini")) {
			const r = e.getBoundingClientRect();
			if (!r.width || t.contains(e) || getComputedStyle(e).visibility === "hidden" || e.closest("[hidden]")) continue;
			/* scrolled away inside its panel: something else is seen there */
			const x = r.left + r.width / 2,
				y = r.top + r.height / 2;
			if (y < 0 || y > innerHeight) continue;
			t.style.visibility = "hidden";
			const h = document.elementFromPoint(x, y);
			t.style.visibility = "";
			if (h !== e && !e.contains(h)) continue;
			if (Math.min(a.right, r.right) - Math.max(a.left, r.left) > 1 && Math.min(a.bottom, r.bottom, panel(e)) - Math.max(a.top, r.top) > 1) out.push(e.id || e.className || e.innerText);
		}
		return out;
	}, GONE);

/* a: the connection goes and comes back */
await part("a", async () => {
	const v = await open(TOWN, 320, 568, {net: true});
	await v.until(() => window.__rpc?.some(x => x[0] === "my_profile"), null, 40000, "online");
	ok("a: no chip while connected", !(await seen(v, "#netChip")));
	await v.p.evaluate(() => (window.__down = true));
	await v.until(() => !document.querySelector("#netChip").hidden, null, 80000, "the chip after two requests without an answer (the town asks once a minute)");
	await wait(400);
	await shot(v, "net-chip-320");
	const box = await v.p.evaluate(() => ["#netChip", "#wallet", "#placeChip", "#b-spk", "#b-friends"].map(s => document.querySelector(s)).filter(e => e?.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return {id: e.id, x: r.x, y: r.y, w: r.width, h: r.height}; }));
	ok("a: the chip lies on nothing", !box.slice(1).some(x => meet(box[0], x)), box);
	ok("a: the chip can be tapped", box[0].h >= 43.5 && box[0].w >= 44, box[0]);
	ok("a: without a connection the chip names no number", !/\d人/.test(await v.text("#placeChip")), await v.text("#placeChip"));
	await v.tap("#netChip");
	await wait(300);
	const card = await v.text("#bcard");
	ok("a: the card says what still works", /いまはつながっていません 記録はこのスマホに保存されています。つながると、友だちやチャットが使えます。/.test(card) && /もう一度つなぐ/.test(card), card);
	await v.tap("#bcard [data-net]");
	await v.until(() => /まだつながりません/.test(document.querySelector("#bcard .net-still").textContent), null, 20000, "the answer to the try");
	await shot(v, "net-card-320");
	await v.p.evaluate(() => (window.__down = false));
	await v.tap("#bcard [data-net]");
	await v.until(() => document.querySelector("#netChip").hidden && document.querySelector("#bcard").hidden, null, 20000, "connected again");
	ok("a: a message says so", /つながりました/.test(await v.text("#toast")), await v.text("#toast"));
	await v.p.evaluate(() => { window.__down = true; dispatchEvent(new Event("offline")); });
	await v.until(() => !document.querySelector("#netChip").hidden, null, 5000, "the device says offline");
	await v.p.evaluate(() => { window.__down = false; dispatchEvent(new Event("online")); });
	await v.until(() => document.querySelector("#netChip").hidden, null, 8000, "at once when the device is online again");
	await v.p.evaluate(() => { Object.defineProperty(document, "visibilityState", {get: () => "hidden", configurable: true}); dispatchEvent(new Event("pagehide")); });
	await v.until(() => window.__ev.some(e => (e.name || e.ev || e.event) === "reconnect"), null, 70000, "the event reconnect");
	ok("a: the way back is counted", true);
	end(v, "a");
});

/* b: messages never lie on a button, replace each other, wait during a session and are read aloud once */
await part("b", async () => {
	const sizes = [[390, 844], [390, 664], [360, 640], [320, 568], [844, 390], [1280, 800]];
	for (const [w, h] of sizes) {
		const v = await open(ROOM, w, h),
			hits = {};
		const look = async (n, keys = ["m_start", "m_homeBusy"]) => {
			for (const k of keys) {
				let u = [GONE];
				/* on a very busy machine the message can have gone again before it is looked at: then it is said once more */
				for (let i = 0; i < 4 && u[0] === GONE; i++) {
					/* while the timer runs the buttons go 4 s after the last touch: a key brings them back */
					await v.p.keyboard.press("Shift");
					await say(v, k, {s: "窓辺の席 6"});
					await wait(1000);
					/* a busy machine may still be sliding it in */
					await v.p.evaluate(() => Promise.all(document.querySelector("#toast").getAnimations().map(a => a.finished.catch(() => {}))));
					u = await under(v);
				}
				if (u.length) hits[n + " " + k] = u;
				await shot(v, `msg-${w}x${h}-${n}`);
			}
		};
		await look("seat");
		await v.p.evaluate(() => document.querySelector("#b-sess").click());
		await wait(700);
		/* the sheet before the start only ever meets this one */
		await look("timer", ["m_sat"]);
		await v.p.evaluate(() => document.querySelector("#b-start").click());
		await v.until(() => /集中をはじめました/.test(document.querySelector("#live").textContent), null, 6000, "the message after はじめる, read aloud");
		await wait(900);
		ok(`b: ${w}x${h} the start is only read aloud`, !/集中をはじめました/.test(await v.p.evaluate(() => { const e = document.querySelector("#toast"); return e.hidden ? "" : e.innerText; })));
		await look("running", ["m_homeBusy"]);
		await v.p.evaluate(() => document.querySelector("#b-friends").click());
		await wait(600);
		await look("friends", ["m_homeBusy"]);
		await v.p.evaluate(() => { document.querySelector("#b-friends").click(); document.querySelector("#b-info").click(); });
		await wait(600);
		await look("drawer", ["m_homeBusy"]);
		await v.p.evaluate(() => { document.querySelector("#b-info").click(); document.querySelector("#drawer [data-go=store]").click(); });
		await wait(900);
		await look("store", ["m_homeBusy"]);
		ok(`b: ${w}x${h} over no button`, !Object.keys(hits).length, hits);
		if (w === 390 && h === 844) {
			await v.p.evaluate(() => document.querySelector("#shop").close());
			await say(v, "m_pauseOver0");
			await say(v, "m_homeBusy");
			ok("b: one at a time, the new one stays", (await v.p.evaluate(() => document.querySelectorAll("#toast").length)) === 1 && /マイホームに行けません/.test(await v.text("#toast")));
			await wait(4500);
			await say(v, "gift_got", {n: "しろ"});
			await wait(300);
			ok("b: news from others waits while the timer runs", !/しろ/.test(await v.text("#toast")), await v.text("#toast"));
			await v.p.evaluate(() => { window.__said = []; new MutationObserver(() => { const x = document.querySelector("#live").textContent; if (x) window.__said.push(x); }).observe(document.querySelector("#live"), {childList: true, characterData: true, subtree: true}); });
			await v.p.evaluate(() => document.querySelector("#b-end").click());
			await v.until(() => /しろ/.test(document.querySelector("#toast").innerText) && !document.querySelector("#toast").hidden, null, 25000, "the waiting news after the session");
			await wait(400);
			ok("b: read aloud once", (await v.p.evaluate(() => window.__said.filter(x => /しろ/.test(x)).length)) === 1 && (await v.p.evaluate(() => document.querySelector("#toast").getAttribute("aria-hidden") === "true" && !document.querySelector("#tmSay").hasAttribute("aria-live"))), await v.p.evaluate(() => window.__said));
		}
		end(v, `b ${w}x${h}`);
		await v.ctx.close();
	}
});

/* c: friends from a seat, inviting, the code */
await part("c", async () => {
	for (const [w, h] of [[390, 844], [320, 568]]) {
		const v = await open(ROOM, w, h, {net: true, pre: () => {
			navigator.share = async x => { window.__shared = x; if (window.__noShare) throw Object.assign(new Error("no"), {name: "NotAllowedError"}); };
			Object.defineProperty(navigator, "clipboard", {value: {writeText: async x => { window.__copied = x; }}});
		}});
		await v.until(() => window.__rpc?.some(x => x[0] === "my_profile"), null, 40000, "online");
		await v.tap("#b-friends");
		await v.until(() => !!document.querySelector("#friends [data-a=copy]"), null, 10000, "the invitation");
		await wait(500);
		const f = await v.box("#friends"),
			s = await v.box("#menu"),
			i = await v.box("#friends [data-a=copy]");
		ok(`c: ${w} the panel is a real panel above the bar`, f.h > 200 && s && !meet(f, s) && i.y + i.h < f.y + f.h, {f, s, i});
		await shot(v, `friends-seat-${w}`);
		ok(`c: ${w} it says what friends give`, /いっしょに|同時に/.test(await v.text("#friends .fr-inv")), await v.text("#friends"));
		await v.tap("#friends [data-a=copy]");
		await wait(300);
		const sh = await v.p.evaluate(() => window.__shared);
		ok(`c: ${w} the share sheet gets a sentence and the link`, /\?f=me_1$/.test(sh?.url || "") && /勉強/.test(sh?.text || ""), sh);
		await v.p.evaluate(() => (window.__noShare = true));
		await v.tap("#friends [data-a=copy]");
		await wait(400);
		ok(`c: ${w} otherwise both are copied`, /勉強[^]*\n.*\?f=me_1$/.test(await v.p.evaluate(() => window.__copied || "")) && /コピー/.test(await v.text("#toast")), [await v.p.evaluate(() => window.__copied), await v.text("#toast")]);
		await v.p.evaluate(() => document.querySelector("#friends .qrbox summary").click());
		await v.until(() => !!document.querySelector("#friends .qrpic svg"), null, 8000, "the code");
		await wait(600);
		const q = await v.box("#friends .qrpic svg"),
			fb = await v.box("#friends");
		ok(`c: ${w} the code is large enough and fits the panel`, q.w >= 180 && q.x >= fb.x && q.x + q.w <= fb.x + fb.w, q);
		await shot(v, `friends-code-${w}`);
		await v.p.evaluate(() => { window.__down = true; dispatchEvent(new Event("offline")); });
		await v.until(() => !!document.querySelector("#friends [data-net]"), null, 8000, "the way back in the panel");
		await wait(400);
		ok(`c: ${w} without a connection the own invitation stays`, await seen(v, "#friends [data-a=copy]"));
		await shot(v, `friends-offline-${w}`);
		end(v, `c ${w}`);
		await v.ctx.close();
	}
});

/* d: はじめる in the town: a free seat in the last used room, with the timer sheet open; the second tap starts */
await part("d", async () => {
	const v = await open({...TOWN, map: "class"}, 360, 640);
	await v.tap("#m-go");
	await v.until(() => !document.querySelector("#hudL").hidden && document.querySelector("#b-start").getClientRects().length && !document.querySelector("#travel").offsetParent, null, 90000, "the timer sheet");
	await wait(900);
	ok("d: one orange button: while the sheet has its own, the one in the bar is cream", await v.p.evaluate(() => document.querySelector("#menu").classList.contains("quiet")));
	await shot(v, "town-timer-360");
	await v.p.evaluate(() => document.querySelector("#b-other").scrollIntoView({block: "center"}));
	await v.tap("#b-other");
	await v.until(() => !document.querySelector("#places").hidden, null, 8000, "the places");
	ok("d: the other link opens the places", true);
	await wait(400);
	await v.tap("#m-go");
	await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase === "focus", null, 90000, "the session runs");
	const p = await v.p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")));
	ok("d: in that room, on a seat", p.map === "class" && !p.city && p.seat >= 0, [p.map, p.city, p.seat]);
	await wait(1500);
	await shot(v, "town-timer-runs-360");
	end(v, "d");
});

/* e: the view button of a room, and the choice of the view from the seat in the settings */
await part("e", async () => {
	const v = await open(ROOM);
	await v.until(() => /席/.test(document.querySelector("#b-view").innerText), null, 20000, "the view button");
	const say = await v.p.getAttribute("#b-view", "aria-label");
	ok("e: it says the view of now and the next one", say === "部屋の見え方：席。押すと「全体」にかわります", say);
	await v.p.evaluate(() => (location.hash = "#prefs/screen"));
	await wait(600);
	const all = await v.p.evaluate(() => [...document.querySelectorAll("#cam option")].map(o => o.textContent));
	ok("e: the five views from the seat", all.join() === "自動,目線,肩ごし,正面,ひき", all);
	await v.p.selectOption("#cam", "wide");
	ok("e: the choice is kept", (await v.p.evaluate(() => localStorage.getItem("focusfamily.v1.cam"))) === '"wide"');
	await v.p.evaluate(() => (location.hash = "#room"));
	await wait(900);
	await shot(v, "camera-390");
	end(v, "e");
});

/* f: narrow phones: nothing sticks out, no text is cut off */
await part("f", async () => {
	for (const [w, h] of [[320, 568], [360, 640]]) {
		const long = {...ROOM, subjects: [{id: "a", name: "数学ⅠA・ⅡB・C演習", cat: "math", goal: 300}, {id: "b", name: "英語リーディング", cat: "lang", goal: 0}]},
			v = await open(long, w, h);
		const out = async n => {
			const r = await v.p.evaluate(() => {
				const o = [];
				if (document.documentElement.scrollWidth > innerWidth) o.push("page " + document.documentElement.scrollWidth);
				const inBox = [...document.querySelectorAll("dialog[open]")].pop() || document;
				for (const e of inBox.querySelectorAll("button:not(.tag),h2,h3,input,.chip,nav a")) {
					const r = e.getBoundingClientRect();
					if (!r.width || getComputedStyle(e).visibility === "hidden" || e.closest(".vh,.wd-cats,.wd-strip,.shop-cats,.qtabs,.tsubj,.tags")) continue;
					if (r.left < -0.5 || r.right > innerWidth + 0.5) o.push((e.id || e.innerText || e.className) + ` ${r.left | 0}..${r.right | 0}`);
					else if (!["INPUT"].includes(e.tagName) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === "hidden") o.push("cut: " + (e.id || e.innerText));
				}
				return o;
			});
			ok(`f: ${w} ${n}`, !r.length, r.slice(0, 6));
			await shot(v, `narrow-${w}-${n}`);
		};
		await out("seat");
		const chip = await v.p.evaluate(() => { const b = document.querySelector("#placeChip b") || document.querySelector("#placeChip"); return {t: b.textContent, cut: b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 2}; });
		ok(`f: ${w} the name of the place is whole`, !chip.cut, chip);
		await v.p.evaluate(() => document.querySelector("#b-info").click());
		await wait(600);
		await out("more");
		const tl = await v.p.evaluate(() => [...document.querySelectorAll("#drawer .more b")].filter(e => { const r = e.getBoundingClientRect(), q = document.createRange(); q.selectNodeContents(e); return new Set([...q.getClientRects()].map(x => x.top | 0)).size !== 1 || r.left < 0 || r.right > innerWidth; }).map(e => e.textContent));
		ok(`f: ${w} every name in その他 stands in one line`, !tl.length, tl);
		await v.p.evaluate(() => { document.querySelector("#b-info").click(); document.querySelector("#drawer [data-go=quest]").click(); });
		await wait(600);
		ok(`f: ${w} the title has the focus, not the close button`, await v.p.evaluate(() => document.activeElement?.tagName === "H2"), await v.p.evaluate(() => document.activeElement?.className));
		await out("quests");
		await v.p.evaluate(() => { document.querySelector("#quests").close(); document.querySelector("#b-sess").click(); });
		await wait(600);
		await out("timer");
		/* the subjects stand on one line that rolls sideways: the chosen one is whole, and the last one can be reached */
		const sj = await v.p.evaluate(() => {
			const l = document.querySelector("#subjC"),
				on = l.querySelector("[aria-pressed=true]")?.getBoundingClientRect(),
				from = l.scrollLeft;
			l.scrollLeft = 9999;
			const last = l.lastElementChild.getBoundingClientRect().right;
			l.scrollLeft = from;
			return {chosen: !on || (on.left > -0.5 && on.right < innerWidth + 0.5), last: last < innerWidth + 0.5};
		});
		ok(`f: ${w} the chosen subject is whole, the last one can be reached`, sj.chosen && sj.last, sj);
		await v.p.evaluate(() => { document.querySelector("#b-setBack").click(); document.querySelector("#placeChip").click(); });
		await wait(700);
		await out("places");
		const tn = await v.p.evaluate(() => { const e = document.querySelector('#places [data-k="m:train"] b'), g = document.createRange(), n = [...e.childNodes].filter(x => x.nodeType === 3 && x.textContent.trim()); return n.map(x => { g.selectNodeContents(x); return new Set([...g.getClientRects()].map(q => q.top | 0)).size; }); });
		ok(`f: ${w} the name of the train breaks only between its two words`, tn.length === 2 && tn.every(x => x === 1), tn);
		for (const x of ["log", "exam", "prefs"]) {
			await v.p.evaluate(k => (location.hash = "#" + k), x);
			await wait(700);
			await out(x);
			if (x === "prefs") {
				await v.p.evaluate(() => (location.hash = "#prefs/data"));
				await wait(400);
				await out("prefs-data");
				ok(`f: ${w} the group for helpers is closed and last`, await v.p.evaluate(() => { const d = document.querySelector("#v-prefs .helpers"); return !!d && !d.open && d === d.parentElement.lastElementChild; }));
				await v.p.evaluate(() => (location.hash = "#prefs/study"));
				await wait(400);
				await out("prefs-study");
				await v.p.evaluate(() => document.querySelector("#subjList").scrollIntoView({block: "center"}));
				await wait(200);
				const nm = await v.p.evaluate(() => [...document.querySelectorAll("#subjList .nm")].map(e => e.scrollWidth <= e.clientWidth + 1 && e.clientWidth > 100));
				ok(`f: ${w} names of subjects are whole`, nm.length >= 2 && nm.every(Boolean), nm);
				await shot(v, `narrow-${w}-subjects`);
			}
		}
		end(v, `f ${w}`);
		await v.ctx.close();
	}
});
/* g: a friendly name for everybody, one goal after a session, one number in the story list */
await part("g", async () => {
	const timer = {phase: "focus", mode: 25, custom: 40, subj: "", subjName: "英語", cat: "lang", memo: "", start: NOW - 15e5, acc: 0, seg: Date.now() + 40e3 - 15e5, pauses: 0, pausedMs: 0, leaves: 0, hb: Date.now()},
		{nick, ...noName} = ROOM,
		v = await visitor(b, 360, 640, {init: save, arg: {prefs: noName, sessions: DONE, timer}, sw: "block"});
	await v.p.goto(srv.url + "?ff-test");
	await v.until(() => !document.querySelector("#reward").hidden, null, 150000, "the reward card");
	await wait(1500);
	const p = await v.p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")));
	ok("g: a name that was missing is there", !!p.nick && p.nickAuto === true, [p.nick, p.nickAuto]);
	/* late in the evening the card says that it is time to rest, and nothing points to the next goal */
	const goals = await v.p.evaluate(() => [document.querySelectorAll("#reward .rn").length, !!document.querySelector("#reward .rcare")]);
	ok("g: one goal only, and none at night", goals[0] === (goals[1] ? 0 : 1), [goals, await v.text("#reward")]);
	await shot(v, "reward-360");
	await v.p.evaluate(() => (location.hash = "#story"));
	await wait(900);
	await v.p.evaluate(() => document.querySelector("#road").scrollIntoView());
	await wait(300);
	ok("g: one number on the road", (await v.p.evaluate(() => [...document.querySelectorAll("#road .row")].filter(e => /あと/.test(e.innerText)).length)) === 1, await v.text("#road"));
	await shot(v, "story-360");
	end(v, "g");
});
/* l: a long row of points on the narrowest phone: 「オフライン」 goes below it instead of under the buttons on the right */
await part("l", async () => {
	for (const [w, h] of [[320, 568], [360, 640], [390, 664]]) {
		const v = await visitor(b, w, h, {init: save, arg: {prefs: ROOM, sessions: DONE, mycity: {items: [], inv: {}, akari: 4200, coins: 600, seeded: true, starter: true, kkGift: true, nk: 1}}, sw: "block"});
		await v.p.goto(srv.url + "?ff-test");
		await v.until(() => !document.querySelector("#loading") && !document.querySelector("#sessBar").hidden && !document.querySelector("#netChip").hidden, null, 120000, "own seat, no connection");
		await wait(1200);
		const x = await v.p.evaluate(() => {
			const q = e => { const r = e.getBoundingClientRect(); return {id: e.id, x: r.x, y: r.y, w: r.width, h: r.height}; };
			return {n: q(document.querySelector("#netChip")), o: [...document.querySelectorAll("#wallet,#placeChip,.hud.tright .round")].filter(e => e.getClientRects().length).map(q)};
		});
		ok(`l: ${w} the chip lies on nothing`, !x.o.some(o => meet(x.n, o)) && x.n.x >= 0, x);
		await v.tap("#netChip");
		await wait(300);
		ok(`l: ${w} and answers a tap`, /いまはつながっていません/.test(await v.text("#bcard")), await v.text("#bcard"));
		await wait(500);
		await shot(v, "net-long-" + w);
		const g = await v.p.evaluate(() => { const c = document.querySelector("#bcard"), q = c.getBoundingClientRect(), k = c.querySelector("[data-net]").getBoundingClientRect(), w = document.querySelector("#wallet").getBoundingClientRect(); return {card: [q.top | 0, q.bottom | 0], button: k.bottom | 0, wallet: w.bottom | 0}; });
		ok(`l: ${w} the card is whole and lies under the chips`, g.button <= g.card[1] - 4 && g.card[0] >= g.wallet, g);
		end(v, "l " + w);
		await v.ctx.close();
	}
});
/* h: somebody else has my seat after the connection was away: a free one is taken and said at once; while the timer runs it is read aloud and shown when the session is over */
await part("h", async () => {
	for (const [n, claim, run] of [["only my seat is gone", a => (a.p_seat === 5 ? "taken" : "ok"), true], ["no seat is free", () => "taken", true], ["before the start", a => (a.p_seat === 5 ? "taken" : "ok"), false]]) {
		const v = await open(ROOM, 390, 664, {net: true});
		await v.until(() => window.__rpc?.some(x => x[0] === "claim_seat"), null, 40000, "my seat is claimed");
		if (run) {
			await v.tap("#b-sess");
			await v.tap("#b-start");
			await wait(5500);
		}
		await v.p.evaluate(() => { window.__down = true; dispatchEvent(new Event("offline")); });
		await wait(1200);
		await v.p.evaluate(f => { window.__down = false; window.__seat = null; window.__claim = eval(f); dispatchEvent(new Event("online")); }, String(claim));
		const shown = () => /席がほかの人に/.test(document.querySelector("#toast").innerText) && !document.querySelector("#toast").hidden;
		if (run) await v.until(() => /席がほかの人に/.test(document.querySelector("#live").textContent), null, 6000, "read aloud: " + n);
		else await v.until(shown, null, 6000, "the message: " + n);
		await wait(500);
		const x = run ? await v.p.evaluate(() => document.querySelector("#live").textContent) : await v.text("#toast"),
			seat = await v.p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).seat),
			gone = n === "no seat is free";
		ok(`h: ${n}: the seat`, gone ? seat === 5 /* the session goes on, the server is asked for a chair again every minute */ : seat >= 0 && seat !== 5, seat);
		ok(`h: ${n}: the message`, /移りました/.test(x) === !gone && /記録は続いています/.test(x) === run, x);
		if (run) {
			ok(`h: ${n}: the timer runs on, nothing over it`, (await v.timer()) === "focus" && !(await v.p.evaluate(shown)), await v.timer());
			await v.p.evaluate(() => { const e = document.querySelector("#b-end"); e.click(); if ((JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase) === "focus") setTimeout(() => e.click(), 500); });
			await v.until(shown, null, 25000, "shown after the session: " + n);
			ok(`h: ${n}: shown after the session, without the running record`, !/記録は続いています/.test(await v.text("#toast")), await v.text("#toast"));
		}
		await shot(v, "seat-lost-" + (gone ? "none" : run ? "moved" : "idle"));
		end(v, "h " + n);
		await v.ctx.close();
	}
});
/* i: the own profile stays where it was scrolled to, and the offer to change the name can be tapped */
await part("i", async () => {
	for (const [w, h] of [[390, 664], [320, 568]]) {
		const v = await open({...ROOM, nick: "てくてくゆず", nickAuto: true}, w, h);
		await v.tap("#placeChip");
		await wait(600);
		await v.p.evaluate(() => document.querySelector("#people button").scrollIntoView({block: "center"}));
		await wait(300);
		await v.tap("#people button");
		await wait(700);
		if (await seen(v, "#places")) await v.tap("#placeChip");
		await wait(700);
		const y = await v.p.evaluate(async () => {
			const p = document.querySelector("#prof");
			p.scrollTop = 9999;
			const a = p.scrollTop;
			await new Promise(r => setTimeout(r, 2500));
			const z = p.scrollTop;
			p.scrollTop = 0;
			return [a, z];
		});
		ok(`i: ${w} the profile stays where it was scrolled to`, y[0] === y[1], y);
		await shot(v, "profile-" + w);
		await v.tap('#prof [data-pa="name"]');
		await v.until(() => document.querySelector("#cc")?.open, null, 5000, "the character card");
		ok(`i: ${w} the name can be changed from the top of the profile`, true);
		end(v, "i " + w);
		await v.ctx.close();
	}
});
/* j: on the first visit an answer from the server is seen although the coach is there */
await part("j", async () => {
	const v = await open(ROOM, 390, 664, {arg: {prefs: {...ROOM, onboarded: false, day1: new Date(Date.now() + 5 * 36e5 /* Japan, and a day begins at four */).toISOString().slice(0, 10)}}});
	await v.until(() => !document.querySelector("#coach").hidden, null, 8000, "the coach");
	for (const k of ["m_taken", "m_blocked"]) {
		await say(v, k);
		/* a message that somebody points at stays: on a busy computer it was gone between two questions of this check */
		await v.p.evaluate(() => document.querySelector("#toast").dispatchEvent(new Event("pointerenter")));
		await wait(700);
		const t = await v.box("#toast"),
			c = await v.box("#coach");
		ok(`j: ${k} is seen and does not lie on the coach`, !!t && !!c && !meet(t, c) && !(await under(v)).length, [t, c, await under(v)]);
	}
	await shot(v, "coach-message");
	end(v, "j");
});
/* k: the code for the camera without a connection */
await part("k", async () => {
	const v = await open(ROOM, 390, 664, {net: true});
	await v.until(() => window.__rpc?.some(x => x[0] === "my_profile"), null, 40000, "online");
	await v.ctx.route("**/js/qr.js*", r => r.abort());
	await v.tap("#b-friends");
	await v.until(() => !!document.querySelector("#friends .qrbox summary"), null, 10000, "the invitation");
	await v.p.evaluate(() => document.querySelector("#friends .qrbox summary").click());
	await v.until(() => /コードを出せません/.test(document.querySelector("#friends .qrbox").innerText), null, 8000, "a line that says why");
	ok("k: no empty box, the link is there", !(await seen(v, "#friends .qrpic")) && (await seen(v, "#friends .qrbox input")) && !/カメラをむける/.test(await v.text("#friends .qrbox")));
	await shot(v, "code-offline");
	end(v, "k");
});
await b?.close();
srv.close();
net.close();
console.log(bad ? `FAIL ${bad}` : "PASS");
process.exit(bad ? 1 : 0);
