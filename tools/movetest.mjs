/* The own data in the own hands, in real pages against the stand-in server: node movetest.mjs [13|12b] [out-dir]
   The lock for families (four digits, wrong tries, forgotten number), a move to a new phone with the code of 12 letters, the older phone afterwards, one file with everything,
   deleting on the server and on this device, the steps for the home screen. With an older database: what it cannot do is not shown. */
import {launch, site} from "./lib/app.mjs";
import fs from "fs";
import path from "path";
import {spawn} from "child_process";
import {fileURLToPath} from "url";
const TOOLS = path.dirname(fileURLToPath(import.meta.url)),
	MODE = process.argv[2] || "13",
	NEW = parseInt(MODE) > 12,
	OUT = process.argv[3] || path.join(TOOLS, "shots");
fs.mkdirSync(OUT, {recursive: true});
const W = ms => new Promise(r => setTimeout(r, ms)),
	errs = [];
let bad = 0,
	mlog = "";
const until = async (f, ms = 20e3) => {
	const t = Date.now();
	let v;
	while (Date.now() - t < ms) {
		try {
			v = await f();
		} catch (e) {
			v = null;
		}
		if (v) return v;
		await W(250);
	}
	return null;
};
const ok = (n, got, want = true) => {
	const g = JSON.stringify(got),
		w = JSON.stringify(want);
	if (g !== w) bad++;
	console.log(g === w ? "ok   " + n : `FAIL ${n} → got ${g}, want ${w}`);
};
const mock = spawn(process.execPath, [path.join(TOOLS, "mock-supabase.mjs"), MODE, "0"], {stdio: ["ignore", "pipe", "inherit"]});
mock.stdout.on("data", d => (mlog += d));
await until(() => mlog.includes("mock on"), 90e3);
const API = `http://localhost:${mlog.match(/mock on (\d+)/)[1]}`;
const sql = q => fetch(API + "/mock/sql", {method: "POST", body: q}).then(r => r.json()),
	calls = async () => (await fetch(API + "/mock/calls")).json(),
	net = m => fetch(API + "/mock/net?mode=" + m);
/* the page with a door for the test, only in the copy served here; without the 3D picture */
const srv = site({
	api: API,
	last: `window.__t={Presence,Friends,Groups,Chat,Safe,Lock,Move,Wipe,Backup,Install,P,MC,store,Ask,switchMap,get S(){return S},get sessions(){return sessions},start(){start();loop()},msgs:[]};new MutationObserver(()=>__t.msgs.push($("toast").textContent)).observe($("toast"),{childList:true,subtree:true,characterData:true});`,
	change: [["async function build3D() {", x => x + "return;"]]
});
/* without a language of the machine Chromium calls every file with a Japanese name "download" */
const env = {...process.env, LANG: process.env.LANG || "C.UTF-8"},
	b = await launch({env}),
	BASE = `http://localhost:${srv.port}/index.html`,
	PRE = "focusfamily.v1.";
/* pr null: an empty phone. sess: number of saved records */
const phone = async (nick, pr, {vp = [390, 844], sess = 0, ua, init} = {}) => {
	const small = vp[0] < 900,
		ctx = await b.newContext({
			bypassCSP: true /* the stand-in has another address than the one the page allows */,
			serviceWorkers: "block",
			viewport: {width: vp[0], height: vp[1]},
			isMobile: small,
			hasTouch: small,
			locale: "ja-JP",
			timezoneId: "Asia/Tokyo",
			acceptDownloads: true,
			permissions: ["clipboard-read", "clipboard-write"],
			...(ua ? {userAgent: ua} : {})
		});
	if (init) await ctx.addInitScript(init);
	if (pr)
		await ctx.addInitScript(
			([n, x, k, PRE]) => {
				if (localStorage.getItem("seeded")) return;
				localStorage.setItem("seeded", "1");
				localStorage.setItem(
					PRE + "prefs",
					JSON.stringify({nick: n, onboarded: true, helloD: "2999-12-31", hintN: 9, coach: 9, avatar: {hair: 0, hc: 1, skin: 0}, city: false, map: "grand", seat: -1, ...x})
				);
				if (k)
					localStorage.setItem(
						PRE + "sessions",
						JSON.stringify(
							Array.from({length: k}, (_, i) => {
								const s = Date.now() - (k - i) * 864e5;
								return {id: "s" + n.charCodeAt(0) + i, start: s, end: s + 15e5, min: 25, subj: "", subjName: "英語", cat: "eng", memo: "メモ" + i, mode: 25};
							})
						)
					);
			},
			[nick, pr, sess, PRE]
		);
	const p = await ctx.newPage();
	p.nick = nick;
	p.on("pageerror", e => errs.push(nick + ": " + e.message));
	p.on("dialog", d => {
		errs.push(nick + ": browser pop-up " + d.message());
		d.accept();
	});
	await p.goto(BASE + (pr ? "#room" : ""));
	await ready(p);
	return p;
};
const ready = async p => {
	await p.waitForFunction(() => window.__t, null, {timeout: 60e3});
	await until(() => p.evaluate(() => __t.Friends.ready && __t.Presence.online), 40e3);
	p.h = await p.evaluate(() => __t.Friends.handle);
	p.id = await p.evaluate(() => __t.Presence.uid);
};
const rpc = (p, fn, args = {}) =>
	p.evaluate(
		async ([fn, args]) => {
			const r = await __t.Presence.sb.rpc(fn, args);
			return r.error ? "error " + r.error.code : r.data;
		},
		[fn, args]
	);
const txt = (p, q) => p.evaluate(q => document.querySelector(q)?.textContent || "", q),
	see = (p, q) =>
		p.evaluate(q => {
			const e = document.querySelector(q);
			return !!e && e.getClientRects().length > 0;
		}, q),
	said = (p, x) => until(() => p.evaluate(x => __t.msgs.some(m => m.includes(x)), x), 8000);
const press = async (p, q) => {
	for (let i = 0; ; i++)
		try {
			const e = await p.waitForSelector(q, {state: "visible", timeout: 15e3});
			await e.scrollIntoViewIfNeeded();
			await e.click({timeout: 5e3});
			return;
		} catch (e) {
			if (i > 2) throw new Error(p.nick + " " + q + ": " + e.message.split("\n")[0]);
			await W(400);
		}
};
const twice = async (p, q) => {
	await press(p, q);
	await W(500);
	await press(p, q);
};
const shot = (p, n) => p.screenshot({path: path.join(OUT, `move-${MODE}-${n}.png`)}),
	SIZES = [[390, 844], [390, 664], [360, 640], [320, 568], [844, 390], [1280, 800]];
/* the same thing on every size: nothing sticks out sideways, everything to press is at least 44 px */
const sizes = async (p, name, q) => {
	const vp = p.viewportSize(),
		out = [];
	for (const [w, h] of SIZES) {
		await p.setViewportSize({width: w, height: h});
		await W(400);
		if (!q.startsWith("#askD") && !q.startsWith("#cc") && !q.startsWith("#inst") && !q.startsWith("#friends")) await p.locator(q).scrollIntoViewIfNeeded();
		await shot(p, `${name}-${w}x${h}`);
		out.push(
			...(await p.evaluate(
				([q, w]) => {
					const P = document.querySelector(q),
						bad = [];
					if (!P) return [w + ": " + q + " is not there"];
					if (P.scrollWidth > P.clientWidth + 1) bad.push(w + ": sideways " + P.scrollWidth + ">" + P.clientWidth);
					for (const e of P.querySelectorAll("button,input:not([type=checkbox],[type=range],[type=file]),a.btn"))
						if (e.getClientRects().length && (e.offsetHeight < 44 || e.offsetWidth < 44))
							bad.push(`${w}: ${e.textContent.trim().slice(0, 14) || e.id} ${e.offsetWidth}x${e.offsetHeight}`);
					return bad;
				},
				[q, w]
			))
		);
	}
	await p.setViewportSize(vp);
	await W(300);
	ok(name + ": fits on six sizes", out, []);
};
const settings = async p => {
	await p.evaluate(() => {
		document.querySelectorAll("dialog[open]").forEach(d => d.close());
		document.getElementById("friends").hidden = true;
		location.hash = "#prefs/data";
	});
	await W(700);
};
const keysOf = p => p.evaluate(PRE => Object.keys(localStorage).filter(k => k.startsWith(PRE) || k.startsWith("sb-") || k.startsWith("tomoshibi")).sort(), PRE);
const type = async (p, q, v) => {
	await p.fill(q, "");
	await p.locator(q).pressSequentially(v);
};
const G = {birth: "2008-04", chatYes: true};
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
try {
	const A = await phone("あお", G, {sess: 40});
	await settings(A);
	if (!NEW) {
		ok("older database: no code for a move, no card that promises it", [await see(A, "#dtMove"), await see(A, "#b-wipe"), await see(A, "#lockCard")], [false, true, true]);
		await press(A, "#b-wipe");
		ok("…only what is on this device can be deleted", [await see(A, "[data-w=server]"), await see(A, "[data-w=phone]")], [false, true]);
		await shot(A, "wipe-old");
		await press(A, "#askD .close");
	}
	/* 1. the lock for families */
	await sizes(A, "lock-card", "#lockCard");
	await press(A, "#b-lock");
	await sizes(A, "lock-set", "#askD");
	const setPin = async (a, b) => {
		await type(A, "#lkA", a);
		await type(A, "#lkB", b);
		await press(A, "#askD [type=submit]");
		await W(200);
		return txt(A, "#askD .err");
	};
	ok("the number: four digits, not an easy one, twice the same", [await setPin("12", "12"), await setPin("1234", "1234"), await setPin("4711", "4712")].map(x => x.slice(0, 6)), ["数字4つを入", "すぐに当てら", "2つの番号が"]);
	if (NEW) {
		await rpc(A, "set_privacy", {p_strangers: true, p_room: true});
		await A.evaluate(() => __t.Safe.read());
	}
	await setPin("4711", "4711");
	ok("locked", !!(await until(() => A.evaluate(() => __t.Lock.on))));
	const kept = await A.evaluate(PRE => localStorage.getItem(PRE + "prefs"), PRE);
	ok("the number itself is not kept", [Object.values(JSON.parse(kept).lock).some(x => String(x) === "4711"), /^[0-9a-f]{64}$/.test(JSON.parse(kept).lock.h)], [false, true]);
	ok("the server follows: the chat is off", !!(await until(async () => (await sql(`select off from chat_members where user_id='${A.id}'`))[0]?.off === true)));
	if (NEW) ok("…no requests from strangers, no room for friends", !!(await until(async () => {
		const s = await rpc(A, "my_safety");
		return !s.strangers && !s.room;
	})));
	await settings(A);
	ok("settings: no switch of the chat, one sentence", [await see(A, "#pvChat"), await see(A, "#pvLock"), (await txt(A, "#lkSay")).includes("かかっています")], [false, true, true]);
	await shot(A, "locked-settings");
	await A.evaluate(() => (location.hash = "#room"));
	await W(500);
	await press(A, "#b-friends");
	ok("friends and groups are closed", [(await txt(A, "#friends")).includes("あんしんロック"), await see(A, "#frQ"), await see(A, "#friends [data-a=tab]")], [true, false, false]);
	await sizes(A, "locked-friends", "#friends");
	await A.evaluate(() => {
		document.getElementById("friends").hidden = true;
		document.getElementById("b-chat").hidden = false;
	});
	await press(A, "#b-chat");
	ok("the chat is closed", [(await txt(A, "#chatP")).includes("あんしんロック"), await see(A, "[data-stamp]")], [true, false]);
	await shot(A, "locked-chat");
	await press(A, "#chatP [data-lock]");
	const tryPin = async v => {
		await type(A, "#lkA", v);
		await press(A, "#askD [type=submit]");
		await until(() => A.evaluate(() => !document.querySelector("#askD [type=submit]")?.disabled));
		await W(150);
		return txt(A, "#askD .err");
	};
	ok("a wrong number", await tryPin("4712"), "番号がちがいます");
	await shot(A, "lock-wrong");
	for (let i = 0; i < 3; i++) await tryPin("9" + i + "17");
	ok("the fifth wrong one: ten minutes", (await tryPin("8888")).includes("あと10分"));
	ok("…also for the right one, and after a new start", [(await tryPin("4711")).includes("分待って"), await A.evaluate(() => __t.P.lock.w > Date.now() && __t.P.lock.n)], [true, 5]);
	await A.evaluate(() => (__t.P.lock.w = 0));
	await press(A, "#askD [data-forgot]");
	await shot(A, "lock-forgot");
	await press(A, "#askD [data-yes]");
	await settings(A);
	ok("forgotten: the day stands in the settings, the lock is still on", [/\d+月\d+日から、番号なしで/.test(await txt(A, "#lkSay")), await A.evaluate(() => __t.Lock.on)], [true, true]);
	await press(A, "#b-wipe");
	ok("deleting needs the number too", [await see(A, "#lkA"), await see(A, "[data-w]")], [true, false]);
	await press(A, "#askD .close");
	/* what an open invitation does under the lock: nothing */
	await A.evaluate(() => __t.store.set("invite", "somebody"));
	await A.evaluate(() => __t.Friends.claim());
	ok("an invitation waits until the lock is off", await A.evaluate(() => __t.store.get("invite", "")), "somebody");
	await A.evaluate(() => __t.store.set("invite", ""));
	/* a backup from before the lock does not open it */
	ok("a backup from before does not take the lock away", await A.evaluate(async () => {
		const o = __t.Backup.make();
		delete o.keys.prefs.lock;
		return !!__t.Backup.next(await __t.Backup.read(JSON.stringify(o))).prefs.lock;
	}));
	await press(A, "#b-lock");
	await tryPin("4711");
	ok("the right number: open; the chat stays off until it is wanted", !!(await until(() => A.evaluate(() => !__t.Lock.on && __t.P.chatOff))));
	await settings(A);
	ok("…and its switch is there again", [await see(A, "#pvChat"), await A.evaluate(() => document.getElementById("chatOn").checked)], [true, false]);
	if (NEW) {
		/* 2. a move */
		const F = await phone("ふう", G);
		await rpc(A, "request_friend", {p_handle: F.h});
		await rpc(F, "respond_friend", {p_handle: A.h, p_accept: true});
		const g = await rpc(A, "create_group", {p_name: "よるの勉強", p_purpose: "exam", p_public: false});
		await A.evaluate(() => {
			__t.MC.akari = 321;
			__t.P.dream = "獣医";
			__t.store.set("mycity", __t.MC);
			__t.store.set("prefs", __t.P);
		});
		/* the lock goes along */
		await press(A, "#b-lock");
		await setPin("4711", "4711");
		await until(() => A.evaluate(() => __t.Lock.on));
		await settings(A);
		await sizes(A, "data-card", "#dataCard");
		await press(A, "#b-mvOut");
		await sizes(A, "out", "#askD");
		await press(A, "#askD [data-make]");
		await until(() => see(A, "#askD .mvcode"));
		const code = (await txt(A, "#askD .mvcode")).trim();
		ok("a code of 12 letters without look-alikes, and the warning", [/^[A-HJ-NP-Z2-9]{12}$/.test(code), (await txt(A, "#askD")).includes("だれにも教えないでください"), /あと9分\d+秒/.test(await txt(A, "#mvLeft"))], [true, true, true]);
		await sizes(A, "code", "#askD");
		const row = (await sql(`select * from account_moves where user_id='${A.id}'`))[0];
		ok("the server has only a box it cannot read", [JSON.stringify(row).includes(code), /FF2|akari|獣医/.test(Buffer.from(row.box, "base64").toString("latin1")), row.box.length > 500], [false, false, true]);
		await press(A, "#askD [data-copy]");
		ok("copied", await A.evaluate(() => navigator.clipboard.readText()), code.match(/.{4}/g).join("-"));
		/* the new, empty phone */
		const N = await phone("新", null);
		ok("the first screen of a new phone offers the way", !!(await until(() => see(N, "#cc [data-mvin]"))));
		await sizes(N, "first", "#cc .mvfirst");
		await press(N, "#cc [data-mvin]");
		await sizes(N, "in", "#askD");
		const give = async (p, v) => {
			await p.fill("#mvC", v);
			await press(p, "#askD [type=submit]");
			await until(() => p.evaluate(() => !document.querySelector("#askD form") || !document.querySelector("#askD [type=submit]").disabled), 30e3);
			return txt(p, "#askD .err");
		};
		ok("too short; a wrong one", [(await give(N, "ABC")).includes("12文字"), (await give(N, "AAAA-AAAA-AAAA")).includes("使えません")], [true, true]);
		await give(N, " " + code.toLowerCase().match(/.{4}/g).join(" "));
		ok("small letters and spaces are fine: what is in it", !!(await until(async () => {
			const s = await txt(N, "#askD");
			return s.includes("あお") && s.includes("40回") && s.includes("321");
		})));
		await sizes(N, "look", "#askD");
		ok("the older phone sees that it was taken", !!(await until(async () => (await txt(A, "#mvLeft")).includes("受けとりました"), 10e3)));
		/* the answer to the last step gets lost once: asked again */
		await Promise.all([N.waitForNavigation({timeout: 60e3}), press(N, "#askD [data-put]")]);
		await ready(N);
		ok("the new phone: name, records, light, dream, memo", await N.evaluate(() => [__t.P.nick, __t.sessions.length, __t.MC.akari, __t.P.dream, __t.sessions[0].memo]), ["あお", 40, 321, "獣医", "メモ0"]);
		ok("…the same @ID, the friend, the group", [N.h, (await rpc(N, "list_friends")).filter(f => f.state === "friend").map(f => f.handle), (await rpc(N, "my_groups")).map(x => x.name)], [A.h, [F.h], ["よるの勉強"]]);
		ok("…the lock came along; the month of birth did not, the server knows the answer", await N.evaluate(() => [__t.Lock.on, __t.P.birth || "", __t.Chat.grown()]), [true, "", true]);
		ok("…nothing of the code is left", await N.evaluate(PRE => localStorage.getItem(PRE + "movekey"), PRE), null);
		ok("…and it says so", !!(await said(N, "引っこしが終わりました")));
		await shot(N, "arrived");
		await N.evaluate(() => __t.Presence.step());
		/* the older phone */
		ok("the older phone: done, with the way to delete", !!(await until(async () => (await txt(A, "#askT")) === "引っこしが終わりました" && (await see(A, "#askD [data-wipe]")), 15e3)));
		await sizes(A, "gone", "#askD");
		ok("…no more calls, its records are still there", [await A.evaluate(() => __t.Presence.left), await A.evaluate(() => __t.sessions.length)], [true, 40]);
		await press(A, "#askD [data-wipe]");
		await tryPin("4711");
		ok("…the server's data belongs to the new phone: only this device can be emptied", [await see(A, "[data-w=server]"), (await txt(A, "#askB")).includes("新しいスマホのもの")], [false, true]);
		await sizes(A, "wipe-moved", "#askD");
		const nav = A.waitForNavigation({timeout: 30e3});
		await twice(A, "[data-w=phone]");
		await nav;
		await ready(A);
		ok("the older phone is empty: first screen, a new account, no old records", [await see(A, "#cc"), A.id !== row.user_id, await A.evaluate(() => __t.sessions.length), (await sql(`select count(*)::int as n from profiles where user_id='${row.user_id}'`))[0].n], [true, true, 0, 0]);
		ok("…the new phone is untouched", (await rpc(N, "list_friends")).length, 1);
		await A.context().close();
		/* 3. a used code, the own code, a code taken back, and a lost answer at the last step */
		const M = await phone("もも", G, {sess: 3});
		await settings(M);
		await press(M, "#b-mvIn");
		ok("a used code", (await give(M, code)).includes("使えません"));
		await press(M, "#askD .close");
		await press(M, "#b-mvOut");
		await press(M, "#askD [data-make]");
		await until(() => see(M, "#askD .mvcode"));
		const code2 = (await txt(M, "#askD .mvcode")).trim();
		await press(M, "#askD .close");
		await press(M, "#b-mvOut");
		ok("closed by mistake: the same code is shown again", (await txt(M, "#askD .mvcode")).trim(), code2);
		await press(M, "#askD .close");
		await press(M, "#b-mvIn");
		ok("the own code on the own phone", (await give(M, code2)).includes("この"));
		await press(M, "#askD .close");
		const N2 = await phone("に", G, {sess: 2});
		await settings(N2);
		await press(N2, "#b-mvIn");
		await give(N2, code2);
		await until(() => see(N2, "#askD [data-put]"));
		await N2.evaluate(() => {
			/* the answer of the last step never arrives, the step itself is done */
			const f = __t.Friends.rpc.bind(__t.Friends);
			__t.Friends.rpc = async (n, a) => (n === "move_finish" ? {data: null, error: {message: "lost"}} : f(n, a));
		});
		await Promise.all([N2.waitForNavigation({timeout: 60e3}), press(N2, "#askD [data-put]")]);
		await ready(N2);
		ok("a lost answer: finished by itself after the page opened again", [N2.h, await N2.evaluate(() => __t.sessions.length), await N2.evaluate(() => __t.P.nick)], [M.h, 5, "もも"]);
		/* the page of the older phone hears of it without the open sheet */
		ok("the older phone says it in the friends panel", !!(await until(async () => {
			/* in the settings it asks once in two minutes: now */
			await M.evaluate(() => {
				__t.Presence.tickAt = -1e9;
				return __t.Presence.step();
			});
			return M.evaluate(() => __t.Presence.left);
		}, 30e3)));
		await M.evaluate(() => {
			document.querySelectorAll("dialog[open]").forEach(d => d.close());
			location.hash = "#room";
		});
		await press(M, "#b-friends");
		ok("…with the calm sentence", (await txt(M, "#friends")).includes("新しいスマホで続きができます"));
		/* back to the older phone: it takes an account of its own first */
		await settings(N2);
		await press(N2, "#b-mvOut");
		await press(N2, "#askD [data-make]");
		await until(() => see(N2, "#askD .mvcode"));
		const code3 = (await txt(N2, "#askD .mvcode")).trim();
		await settings(M);
		await press(M, "#b-mvIn");
		await give(M, code3);
		await until(() => see(M, "#askD [data-put]"));
		await Promise.all([M.waitForNavigation({timeout: 60e3}), press(M, "#askD [data-put]")]);
		const h2 = N2.h;
		await ready(M);
		ok("and back again: the older phone has the account once more", [M.h, await M.evaluate(() => __t.sessions.length)], [h2, 5]);
		await N2.context().close();
		/* a code that ran out between taking and finishing changes nothing */
		await settings(M);
		await press(M, "#b-mvOut");
		await press(M, "#askD [data-make]");
		await until(() => see(M, "#askD .mvcode"));
		const code4 = (await txt(M, "#askD .mvcode")).trim(),
			N3 = await phone("さん", G, {sess: 1});
		await settings(N3);
		await press(N3, "#b-mvIn");
		await give(N3, code4);
		await until(() => see(N3, "#askD [data-put]"));
		await sql("update account_moves set expires_at = now() - interval '1 minute' where moved_at is null");
		await press(N3, "#askD [data-put]");
		ok("time over at the last step: said, nothing has changed", [!!(await until(async () => (await txt(N3, "#askD .err")).includes("時間ぎれ"))), await N3.evaluate(PRE => [__t.P.nick, JSON.parse(localStorage.getItem(PRE + "sessions")).length, JSON.parse(localStorage.getItem(PRE + "prefs")).nick, __t.store.reloading], PRE)], [true, ["さん", 1, "さん", false]]);
		await shot(N3, "late");
		await press(M, "#askD .close");
		/* too large a backup, and no connection */
		await M.evaluate(() => {
			__t.Move.mine = null;
			__t.big = __t.Move.seal;
			__t.Move.seal = async () => "x".repeat(1000001);
		});
		await press(M, "#b-mvOut");
		await press(M, "#askD [data-make]");
		ok("a very large backup: a kind sentence and the file", [!!(await until(async () => (await txt(M, "#askD .err")).includes("とても多い"))), (await txt(M, "#askD .btn.main"))], [true, "ファイルに保存"]);
		await shot(M, "big");
		await press(M, "#askD .close");
		await N3.context().close();
		/* 4. everything in one file */
		await settings(M);
		await press(M, "#b-export");
		await sizes(M, "export", "#askD");
		const [dl] = await Promise.all([M.waitForEvent("download"), press(M, "#askD [data-go]")]),
			file = JSON.parse(fs.readFileSync(await dl.path(), "utf8"));
		ok("the file: name, both sides, the month of birth", [/^Focusfamily.*\.json$/.test(dl.suggestedFilename()) || dl.suggestedFilename(), file.keys.sessions.length, file.server?.profile?.handle, "birth" in file.device], [true, 5, M.h, true]);
		ok("…it can be put back like a backup", await M.evaluate(async x => (await __t.Backup.read(x)).rows?.length, JSON.stringify(file)), 5);
		await press(M, "#askD .close");
		/* 5. delete: the server, then this device; the mark of a stop stays */
		await M.evaluate(() => __t.store.set("mark", {k: "abc123", u: "x"}));
		await press(M, "#b-wipe");
		await sizes(M, "wipe", "#askD");
		await press(M, "[data-w=server]");
		await W(500);
		ok("one press deletes nothing", [(await txt(M, "[data-w=server]")).includes("もう一度"), (await sql(`select count(*)::int as n from profiles where user_id='${M.id}'`))[0].n], [true, 1]);
		/* the server has done it, and its answer gets lost, twice: it is asked again */
		let asked = 0;
		await M.route(/rpc\/delete_my_account/, async r => {
			if (++asked > 2) return r.continue();
			await r.fetch();
			await r.abort();
		});
		await press(M, "[data-w=server]");
		ok("the server's data is gone, and that is said although the answer got lost on its way", [!!(await until(async () => (await txt(M, "#askB")).includes("サーバーのデータを消しました"))), asked], [true, 3]);
		ok("…really", [(await sql(`select count(*)::int as n from profiles where user_id='${M.id}'`))[0].n, (await sql(`select count(*)::int as n from sessions where user_id='${M.id}'`))[0].n], [0, 0]);
		await shot(M, "wiped-server");
		await press(M, "#askD .close");
		await fetch(API + "/mock/calls?reset=1");
		await M.evaluate(() => (location.hash = "#room"));
		await M.reload();
		await M.waitForFunction(() => window.__t);
		await W(6000);
		ok("after a new start: no new account is made by itself, the records are there", [(await calls()).length, await M.evaluate(() => [__t.Presence.left, __t.sessions.length, __t.P.nick])], [0, [true, 5, "もも"]]);
		await press(M, "#b-friends");
		ok("…friends say why, with a way to begin again", [(await txt(M, "#friends")).includes("サーバーのデータを消したので"), await see(M, "#friends [data-anew]")], [true, true]);
		await sizes(M, "wiped-friends", "#friends");
		await M.evaluate(() => (document.getElementById("friends").hidden = true));
		await press(M, "#netChip");
		await shot(M, "wiped-chip");
		await settings(M);
		await press(M, "#b-wipe");
		const nav2 = M.waitForNavigation({timeout: 30e3});
		await twice(M, "[data-w=phone]");
		await nav2;
		await M.waitForFunction(() => window.__t);
		const left = await keysOf(M);
		ok("this device is empty; the mark stays, without the old account", [await M.evaluate(() => [__t.sessions.length, __t.P.nick, !!__t.P.avatar]), left.filter(k => /sessions|handle|undo|days|tomoshibi/.test(k)), await M.evaluate(PRE => JSON.parse(localStorage.getItem(PRE + "mark"))?.k, PRE)], [[0, "", false], [], "abc123"]);
		ok("…said once", !!(await said(M, "データを消しました")));
		await shot(M, "empty");
		ok("…shown to the server once, by the next new account", [!!(await until(() => M.evaluate(PRE => JSON.parse(localStorage.getItem(PRE + "mark"))?.u === __t.Presence.uid && !!__t.Presence.uid, PRE), 30e3)), (await calls()).filter(c => c.call === "rpc/carry_ban").length], [true, 1]);
		await M.context().close();
		/* 6. begin again after deleting; a second open tab writes nothing back */
		const D = await phone("でぃー", G, {sess: 4}),
			D2 = await D.context().newPage();
		await D2.goto(BASE + "#room");
		await D2.waitForFunction(() => window.__t);
		/* a page behind another one draws one picture a second, and a press waits for two */
		await D.bringToFront();
		await settings(D);
		/* no answer at all, on the smallest phone */
		const DEL = /rpc\/delete_my_account/,
			vp = D.viewportSize();
		await D.setViewportSize({width: 320, height: 568});
		await press(D, "#b-wipe");
		await D.route(DEL, r => r.abort());
		await twice(D, "[data-w=server]");
		ok("no answer: that is said", !!(await until(async () => (await txt(D, "[data-e=server]")).includes("返事がありませんでした"))));
		await W(400);
		await shot(D, "wipe-noanswer");
		const place = await D.evaluate(() => {
			const [d, b, e, two] = ["#askD", "[data-w=server]", "[data-e=server]", "[data-w=phone]"].map(q => document.querySelector(q).getBoundingClientRect());
			return [b.top > d.top + 40, e.bottom <= d.bottom + 1, e.top >= b.bottom, e.bottom <= two.top];
		});
		ok("…right under the button of 1, and both are in sight", place, [true, true, true, true]);
		await until(() => D.evaluate(() => !__t.Presence.busy && !__t.Presence.dueAt), 20e3);
		await D.evaluate(() => Object.assign(__t.Presence, {lost: true, fails: 3, waitMs: 60e3, triedAt: 1e9}));
		await W(2500);
		ok("…1 can be pressed once more, although the page believes that it is offline", [await D.evaluate(() => __t.Presence.online), await see(D, "[data-w=server]")], [false, true]);
		await D.evaluate(() => (__t.Presence.triedAt = 0));
		await until(() => D.evaluate(() => __t.Presence.online), 20e3);
		await D.setViewportSize(vp);
		/* by the keyboard; the server takes its time, and the sheet is closed meanwhile */
		await D.unroute(DEL);
		await D.route(DEL, async r => {
			await W(2500);
			await r.continue();
		});
		await D.focus("[data-w=server]");
		await D.keyboard.press("Enter");
		await W(500);
		await D.keyboard.press("Enter");
		await W(300);
		ok("while it works the button keeps the keyboard, and the word is said aloud", await D.evaluate(() => [document.activeElement?.dataset.w, document.querySelector("[data-say]").textContent]), ["server", "消しています…"]);
		await press(D, "#askD .close");
		ok("closed meanwhile: 1 goes on, and a line says that it is done", [!!(await said(D, "サーバーのデータを消しました")), await see(D, "#askB")], [true, false]);
		await D.unroute(DEL);
		await D.evaluate(() => (location.hash = "#room"));
		await press(D, "#b-friends");
		await press(D, "#friends [data-anew]");
		ok("begin again: a new account with a new @ID, the records stay here and are not sent", !!(await until(() => D.evaluate(h => __t.Presence.online && __t.Friends.handle && __t.Friends.handle !== h && __t.sessions.length === 4, D.h), 40e3)));
		ok("…", (await sql(`select count(*)::int as n from sessions where user_id='${await D.evaluate(() => __t.Presence.uid)}'`))[0].n, 0);
		await settings(D);
		await press(D, "#b-wipe");
		const nav3 = D.waitForNavigation({timeout: 30e3});
		await twice(D, "[data-w=phone]");
		await nav3;
		await W(2500);
		ok("two open tabs: the other one is empty too and brings nothing back", [await D2.evaluate(() => __t.sessions.length), await D.evaluate(PRE => JSON.parse(localStorage.getItem(PRE + "sessions") || "[]").length, PRE)], [0, 0]);
		await D.context().close();
		/* 7. the home screen of an iPhone: the steps with the code */
		const I = await phone("いぬ", G, {sess: 2, ua: IPHONE});
		await settings(I);
		await until(() => I.evaluate(() => __t.Install.ios && !!__t.Install.code()));
		await I.evaluate(() => { location.hash = "#prefs/screen"; });
		await W(500);
		await press(I, "#pwaBtn");
		ok("home screen: the steps with the code, friends go along", [(await txt(I, "#ins1")).includes("引っこしコード"), (await txt(I, "#ins4")).includes("引っこしコードを入れる"), await see(I, "#insFr")], [true, true, false]);
		await press(I, "#insCopy");
		await until(() => see(I, "#inst .mvcode"));
		await sizes(I, "install", "#inst");
		const code5 = (await txt(I, "#inst .mvcode")).trim();
		const H = await phone("家", null, {ua: IPHONE, init: () => Object.defineProperty(navigator, "standalone", {get: () => true})});
		ok("the empty app on the home screen: both ways on its first screen", !!(await until(() => H.evaluate(() => document.querySelectorAll("#cc .insold button").length === 2))));
		await sizes(H, "home-first", "#cc .insold");
		await press(H, "#cc [data-mvin]");
		await give(H, code5);
		await until(() => see(H, "#askD [data-put]"));
		await Promise.all([H.waitForNavigation({timeout: 60e3}), press(H, "#askD [data-put]")]);
		await ready(H);
		ok("…and it has everything", await H.evaluate(() => [__t.P.nick, __t.sessions.length]), ["いぬ", 2]);
		await I.context().close();
		await H.context().close();
		/* 8. fingers: a sheet stands still, also over the long settings page, and its last button is in sight */
		const T = await phone("とり", G, {sess: 2}),
			cdp = await T.context().newCDPSession(T),
			swipe = async (x, y, dy) => {
				await cdp.send("Input.dispatchTouchEvent", {type: "touchStart", touchPoints: [{x, y}]});
				for (let i = 1; i <= 12; i++) {
					await cdp.send("Input.dispatchTouchEvent", {type: "touchMove", touchPoints: [{x, y: y + (dy * i) / 12}]});
					await W(20);
				}
				await cdp.send("Input.dispatchTouchEvent", {type: "touchEnd", touchPoints: []});
				await W(600);
			},
			at = () => T.evaluate(() => [Math.round(document.getElementById("askD").getBoundingClientRect().top), Math.round(scrollY)]),
			moved = [];
		for (const [w, h] of [[390, 844], [320, 568]]) {
			await T.setViewportSize({width: w, height: h});
			await settings(T);
			for (const q of ["#b-mvOut", "#b-lock", "#b-wipe"]) {
				await press(T, q);
				await W(400);
				const was = await at();
				for (let i = 0; i < 3; i++) await swipe(w / 2, h * 0.7, -h * 0.45);
				const is = await at();
				if (is[0] !== was[0] || is[1] !== was[1]) moved.push([w, q, was, is]);
				if (q !== "#b-wipe" && !(await T.evaluate(() => {
					const r = document.querySelector("#askD .askacts:last-child button").getBoundingClientRect(),
						e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
					return !!e?.closest("#askD .askacts button");
				}))) moved.push([w, q, "button not in sight"]);
				await shot(T, `swiped-${w}${q.slice(3)}`);
				await press(T, "#askD .close");
				await W(300);
			}
		}
		ok("three swipes: the sheet and the page behind it stand still", moved, []);
		await T.setViewportSize({width: 390, height: 844});
		/* 9. the lock set without a connection reaches the server afterwards; a second tab closes its chat at once; the clock of the phone does not open it */
		await rpc(T, "set_privacy", {p_strangers: true, p_room: true});
		await T.evaluate(() => __t.Safe.read());
		const T2 = await T.context().newPage();
		T2.nick = "とり2";
		await T2.goto(BASE + "#room");
		await ready(T2);
		await T2.evaluate(() => {
			document.getElementById("b-chat").hidden = false;
			document.getElementById("b-chat").click();
		});
		ok("the second tab has its stamps", !!(await until(() => see(T2, "[data-stamp]"))));
		await net("down");
		await settings(T);
		await press(T, "#b-lock");
		await type(T, "#lkA", "4711");
		await type(T, "#lkB", "4711");
		await press(T, "#askD [type=submit]");
		await until(() => T.evaluate(() => __t.Lock.on));
		await W(300);
		ok("locked: the other tab has no stamps any more, and sends none", [!!(await until(async () => !(await see(T2, "[data-stamp]")), 3000)), await T2.evaluate(() => __t.Chat.send("stamp", "s1"))], [true, false]);
		await net("ok");
		ok("…the server hears of it after the connection is back, without a new start", !!(await until(async () => {
			const s = (await sql(`select strangers, show_room from people where user_id='${T.id}'`))[0];
			return s && !s.strangers && !s.show_room;
		}, 90e3)));
		await T2.close();
		await until(() => T.evaluate(() => __t.Presence.online && !!__t.Presence.srv0), 60e3);
		await settings(T);
		await press(T, "#b-lock");
		await press(T, "#askD [data-forgot]");
		await press(T, "#askD [data-yes]");
		ok("forgotten: the day is said at once", !!(await until(() => T.evaluate(() => __t.msgs.some(m => /^\d+月\d+日から、番号なしで(ロックを)?(はずせます|外せます)/.test(m))))));
		await shot(T, "forgot-said");
		await T.evaluate(() => {
			const D = Date.now;
			Date.now = () => D() + 8 * 864e5;
		});
		await press(T, "#b-lock");
		ok("the clock of the phone eight days ahead: the number is still asked", await see(T, "#lkA"), true);
		await T.context().close();
		/* 10. the app is closed between taking the box and the last step: finished at the next start; and when the time is over by then, a sentence with the way on */
		const cutOff = async late => {
			const O = await phone("おに", G, {sess: 3}),
				Q = await phone("くも", G),
				X = await phone("新", null);
			await rpc(O, "request_friend", {p_handle: Q.h});
			await rpc(Q, "respond_friend", {p_handle: O.h, p_accept: true});
			await settings(O);
			await press(O, "#b-mvOut");
			await press(O, "#askD [data-make]");
			await until(() => see(O, "#askD .mvcode"));
			await press(X, "#cc [data-mvin]");
			await give(X, (await txt(O, "#askD .mvcode")).trim());
			await until(() => see(X, "#askD [data-put]"));
			await net("down");
			const nav = X.waitForNavigation({timeout: 60e3});
			await press(X, "#askD [data-put]");
			await nav;
			await X.waitForFunction(() => window.__t);
			ok("no connection: it says that the move is not over", !!(await said(X, "引っこしのとちゅう")));
			await shot(X, "cut");
			const c = X.context(),
				Y = await c.newPage();
			await X.close();
			if (late) await sql("update account_moves set expires_at = now() - interval '1 minute' where moved_at is null");
			await net("ok");
			Y.nick = "新";
			await Y.goto(BASE);
			await ready(Y);
			if (late) {
				ok("closed in the middle, too late: a sentence and the button for a new code", !!(await until(async () => (await txt(Y, "#askB")).includes("時間ぎれ") && (await see(Y, "#askD [data-in]")))));
				await sizes(Y, "too-late", "#askD");
				await press(Y, "#askD [data-in]");
				ok("…leads to the field", await see(Y, "#mvC"), true);
			} else {
				ok("closed in the middle: the account, the records and the friend are there after the next start", [Y.h, await Y.evaluate(() => __t.sessions.length), (await rpc(Y, "list_friends")).map(f => f.handle)], [O.h, 3, [Q.h]]);
				ok("…and it says so", !!(await said(Y, "引っこしが終わりました")));
			}
			ok("…the key is gone from the device", await Y.evaluate(PRE => localStorage.getItem(PRE + "movekey"), PRE), null);
			for (const p of [O, Q, Y]) await p.context().close();
		};
		await cutOff(false);
		await cutOff(true);
		/* 11. "stop this code" after the account has gone */
		const Z = await phone("ぞう", G, {sess: 1});
		await settings(Z);
		await press(Z, "#b-mvOut");
		await press(Z, "#askD [data-make]");
		await until(() => see(Z, "#askD .mvcode"));
		await Z.evaluate(() => {
			const f = __t.Friends.rpc.bind(__t.Friends);
			let quiet = true;
			__t.Friends.rpc = (n, a) => (n === "move_cancel" ? ((quiet = false), f(n, a)) : n === "move_state" && quiet ? new Promise(() => {}) : f(n, a));
		});
		await sql(`update account_moves set moved_at = now(), box = null where user_id = '${Z.id}'`);
		await press(Z, "#askD [data-stop]");
		ok("a code that was already used cannot be stopped: the account has moved", [!!(await until(async () => (await txt(Z, "#askT")) === "引っこしが終わりました")), await Z.evaluate(() => [__t.Presence.left, __t.msgs.some(m => m.includes("使えなくしました"))])], [true, [true, false]]);
		await Z.context().close();
	} else {
		/* older database: this device can still be emptied */
		await press(A, "#b-wipe");
		const nav = A.waitForNavigation({timeout: 30e3});
		await twice(A, "[data-w=phone]");
		await nav;
		await A.waitForFunction(() => window.__t);
		ok("this device is empty", await A.evaluate(() => [__t.sessions.length, !!__t.P.avatar]), [0, false]);
		await W(3000);
		ok("no code on the first screen", await see(A, "[data-mvin]"), false);
		const I = await phone("いぬ", G, {sess: 2, ua: IPHONE});
		await settings(I);
		await I.evaluate(() => { location.hash = "#prefs/screen"; });
		await W(500);
		await press(I, "#pwaBtn");
		ok("home screen: the steps with the copied backup as before", [(await txt(I, "#ins1")).includes("記録をコピー"), await see(I, "#insCopy")], [true, true]);
	}
} catch (e) {
	bad++;
	console.log("FAIL stopped: " + e.stack.split("\n").slice(0, 4).join("\n"));
	for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({path: path.join(OUT, `move-${MODE}-stopped-${p.nick || "x"}.png`)}).catch(() => {});
}
if (errs.length) bad++, console.log(errs.slice(0, 8));
console.log(`\nschema ${MODE} ${bad ? bad + " FAILED" : "PASS"}`);
await b.close();
mock.kill();
process.exit(bad ? 1 : 0);
