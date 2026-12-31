/* What the app sends to the operator and gets from him, on a phone against local stand-ins (ports 8876 and 8877, OPS_PORT moves them): node opstest.mjs [out-dir]
   numbers   a new student who came through a link with ?s=line: the entrance once, the steps up to the first finished session, times, picture quality; nothing with the switch off
   news      the line on top of その他, the dot until it was read, the list; nothing on a database without schema14.sql
   feedback  kind and device go along, no nickname; five a day; words of despair stay on the device and bring the kind card; kept while offline; works on an older database */
import fs from "fs";
import path from "path";
import {spawn} from "child_process";
import {ROOT, serve, launch, visitor, wait} from "./tap.mjs";
const OUT = process.argv[2] || path.join(ROOT, "tools", "shots"),
	P0 = +process.env.OPS_PORT || 8876;
fs.mkdirSync(OUT, {recursive: true});
let bad = 0;
const ok = (n, got, want = true) => {
	const p = JSON.stringify(got) === JSON.stringify(want);
	if (!p) bad++;
	console.log(`${p ? "ok  " : "FAIL"} ${n}${p ? "" : ` → got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`}`);
};
const mocks = [],
	mock = (port, max = "") =>
		new Promise((yes, no) => {
			const c = spawn("node", [path.join(ROOT, "tools", "mock-supabase.mjs")], {env: {...process.env, MOCK_PORT: port, FF_SQL_MAX: max}, stdio: ["ignore", "pipe", "inherit"]});
			mocks.push(c);
			c.stdout.on("data", d => /mock on/.test(d) && yes());
			c.on("exit", x => x && no(new Error("stand-in " + port + " ended")));
		}),
	sql = async (port, q) => {
		const r = await fetch(`http://localhost:${port}/mock/sql`, {method: "POST", body: q}),
			j = await r.json();
		if (!r.ok) throw new Error(j.message + " in " + q.slice(0, 90));
		return j;
	},
	until = async (f, ms = 30000) => {
		for (const t = Date.now(); ; await wait(300)) {
			const v = await f().catch(() => null);
			if (v || Date.now() - t > ms) return v;
		}
	};
await Promise.all([mock(P0), mock(P0 + 1, "12")]);
const site = port => serve(`window.FOCUSFAMILY_CONFIG={supabaseUrl:"http://localhost:${port}",supabaseKey:"test"};`),
	S = [site(P0), site(P0 + 1)],
	b = await launch(),
	errs = [];
/* old: somebody who has used the app before, without 3D weight */
const open = async (i, q, o = {}) => {
	const v = await visitor(b, 390, 844, {
		...o,
		ctx: {bypassCSP: true},
		arg: o.old,
		init: old => {
			if (!old || localStorage.getItem("focusfamily.v1.prefs")) return;
			const n = Date.now();
			for (const [k, x] of Object.entries({prefs: {nick: "テスト", onboarded: true, avatar: {hair: 1, hc: 3, skin: 0}, city: false, map: "grand", seat: -1, hintN: 9, akTold: true, q: "low", ...old.prefs}, sessions: old.sessions || [{id: "s0", start: n - 9e7, end: n - 9e7 + 18e5, min: 30, subj: "", subjName: "英語", cat: "lang", memo: "", mode: 25, seat: 3, map: "grand"}], ...(old.timer ? {timer: {...old.timer, start: n - 1497e3, seg: n - 1497e3, hb: n}} : {})}))
				localStorage.setItem("focusfamily.v1." + k, JSON.stringify(x));
		}
	});
	v.p.on("pageerror", e => console.log("page error:", e.message, (e.stack || "").split("\n")[1] || ""));
	await v.p.goto(S[i].url + q);
	return v;
};
const evq = v => v.p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.evq") || "[]")),
	names = l => [...new Set(l.map(e => e.name))],
	online = v => v.until(() => Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k)), null, 90000, "sign-in"),
	shot = (v, n) => v.p.screenshot({path: path.join(OUT, `ops-${n}.png`)}),
	end = async v => {
		errs.push(...v.errs);
		await v.ctx.close();
	};
try {
	/* ---- numbers ---- */
	{
		const v = await open(0, "?s=line&t=7");
		await v.until(() => document.querySelector("#cc")?.open, null, 40000, "character card");
		ok("the tag of the link goes out of the address", new URL(v.p.url()).search, "");
		ok("the entrance is written down once", (await evq(v)).filter(e => e.name === "source").map(e => e.props), [{s: "line"}]);
		/* the way from an old phone comes late, when the server has answered: the button must not move under the finger */
		const at = () => v.p.evaluate(() => Math.round(document.querySelector("#ccOk").getBoundingClientRect().top)),
			y0 = await at();
		await v.until(() => document.querySelector("#cc [data-mvin]"), null, 40000, "the way from an old phone");
		ok("the button of the first card stays where it is when the server answers", await at(), y0);
		await v.tap("#ccOk");
		await v.tap("#stGo", 40000);
		await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase === "focus", null, 40000, "the timer runs");
		const want = ["creator_done", "enter_room", "first_frame_ms", "load_ms", "open", "quality", "sit", "source", "start"],
			miss = async () => {
				const l = names([...(await evq(v)), ...(await sql(P0, "select distinct name from events"))]);
				return want.filter(x => !l.includes(x));
			};
		await until(async () => !(await miss()).length, 120000);
		ok("a new student: every step is told", await miss(), []);
		ok("…they reach the server, with the tester number", await until(async () => (await sql(P0, "select count(*)::int n from events where name='creator_done' and tester='7'"))[0].n === 1, 90000));
		/* the last steps travel in the next parcel */
		await until(async () => (await sql(P0, "select _stat_week(_week_of(_study_day(now()))) w"))[0].w.funnel?.[4] === 1, 90000);
		ok("…the funnel and the entrance count them", (await sql(P0, "select _stat_week(_week_of(_study_day(now()))) w"))[0].w.funnel?.slice(0, 5), [1, 1, 1, 1, 1]);
		ok("…no Japanese, no name, no address in what was sent", (await sql(P0, "select count(*)::int n from events where props::text ~ '[^ -~]' or props::text ~ 'http'"))[0].n, 0);
		/* a parcel stays in the page until its answer is there: only then is it on one side alone, and can be counted */
		await until(async () => !(await evq(v)).some(e => e.name === "source"), 90000);
		await v.p.goto(S[0].url + "?s=x");
		await wait(4000);
		ok("…a second link does not change the entrance", (await sql(P0, "select count(*)::int n from events where name='source'"))[0].n + (await evq(v)).filter(e => e.name === "source").length, 1);
		await end(v);
	}
	{
		const v = await open(0, "", {old: {prefs: {seat: 5}, sessions: [], timer: {phase: "focus", mode: 25, custom: 40, subj: "", subjName: "英語", cat: "lang", memo: "", acc: 0, pauses: 0, pausedMs: 0, leaves: 0}}});
		await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.sessions") || "[]").length === 1, null, 90000, "the session ends");
		ok("the first finished session is told once", await until(async () => (await sql(P0, "select count(*)::int n from events where name='first_finish'"))[0].n + (await evq(v)).filter(e => e.name === "first_finish").length === 1));
		await end(v);
	}
	{
		const v = await open(0, "?s=qr", {old: {prefs: {ana: false}}});
		await online(v);
		await wait(3000);
		ok("with 「使い方の数字を送る」 off nothing is written down", (await evq(v)).length, 0);
		await end(v);
	}
	/* ---- news and feedback ---- */
	{
		await sql(P0, "insert into news(day,body,voice) values(_study_day(now())-1,'夜の自習室に、雨の音をふやしました。',true),(_study_day(now())-9,'ふるいお知らせです。',false),(_study_day(now())+3,'まだ出ないお知らせ',false)");
		const v = await open(0, "", {old: {}});
		await online(v);
		await v.until(() => !document.querySelector("#loading") && !document.querySelector("#qDot").hidden, null, 90000, "dot on その他");
		await wait(1000);
		await v.tap("#b-info");
		await v.until(() => document.querySelector("#newsL").textContent.trim(), null, 9e3, "the news").catch(() => {});
		ok("news: one line on top of その他, with a dot", await v.p.evaluate(() => [document.querySelector("#newsL").textContent.replace(/^\d+月\d+日　/, ""), document.querySelector("#newsDot").hidden]), ["夜の自習室に、雨の音をふやしました。", false]);
		await shot(v, "more-390");
		await v.tap("#newsC");
		await wait(500);
		ok("…the list, without the one of a later day", await v.p.evaluate(() => [...document.querySelectorAll("#newsD li")].map(e => [/みんなの声でできたこと/.test(e.textContent), e.lastChild.data])), [[true, "夜の自習室に、雨の音をふやしました。"], [false, "ふるいお知らせです。"]]);
		await shot(v, "news-390");
		ok("…read: the dots are gone", await v.p.evaluate(() => [document.querySelector("#newsDot").hidden, document.querySelector("#qDot").hidden || !document.querySelector("#qDot2").hidden]), [true, true]);
		/* feedback, opened from the news */
		await v.p.keyboard.press("Escape");
		ok("…closed by key: the reading goes on at その他", await until(() => v.p.evaluate(() => document.activeElement.id === "b-info")));
		await v.p.setViewportSize({width: 844, height: 390});
		await wait(600);
		await v.tap("#b-info");
		await wait(500);
		ok(
			"on its side all three groups and the news fit above the bar, nothing lies over another",
			await v.p.evaluate(() => {
				const top = document.querySelector("#menu").getBoundingClientRect().top,
					/* さつえい is there only at a seat */
					l = [...document.querySelectorAll("#drawer .more button")].filter(e => e.offsetWidth),
					r = l.map(e => e.getBoundingClientRect()),
					n = document.querySelector("#newsC").getBoundingClientRect(),
					hit = l.filter((e, i) => !e.contains(document.elementFromPoint(r[i].x + r[i].width / 2, r[i].y + r[i].height / 2)));
				return [r.every(b => b.bottom <= top), hit.length, r.some(b => b.right > n.left && b.left < n.right && b.bottom > n.top + 1 && b.top < n.bottom - 1), n.height >= 44];
			}),
			[true, 0, false, true]
		);
		await shot(v, "more-844");
		await v.p.setViewportSize({width: 390, height: 844});
		await wait(600);
		await v.p.evaluate(() => (document.querySelector("#drawer").hidden = false));
		await wait(300);
		await v.tap("#newsC");
		await v.tap("#newsD .btn");
		await v.tap("#fbKind [data-k=wish]");
		await v.p.fill("#fbBody", "雨の音がほしいです");
		ok("the form says what not to write", /名前・学校・連絡先は書かないでください/.test(await v.text("#fb")));
		await v.p.setViewportSize({width: 320, height: 568});
		await wait(300);
		await shot(v, "feedback-320");
		ok("…nothing is wider than a small phone", await v.p.evaluate(() => document.querySelector("#fb").scrollWidth <= document.querySelector("#fb").clientWidth));
		await v.p.setViewportSize({width: 390, height: 844});
		await wait(300);
		await shot(v, "feedback-390");
		await v.tap("#fbSend");
		ok("feedback: kind, device, no name", await until(async () => (await sql(P0, "select kind,device,body,name,trigger from feedback"))[0]), {kind: "wish", device: "phone", body: "雨の音がほしいです", name: "", trigger: "news"});
		const again = async x => {
			await v.until(() => !document.querySelector("dialog[open]"), null, 9000, "closed");
			await v.p.evaluate(() => {
				document.querySelector("#drawer").hidden = false;
			});
			await wait(400);
			await v.tap("#drawer [data-go=fb]");
			await v.p.fill("#fbBody", x);
			await v.tap("#fbSend");
		};
		await again("もう死にたい");
		await v.until(() => document.querySelector("#care")?.open, null, 9000, "the kind card");
		ok("words of despair: the kind card, nothing is sent or kept", [(await sql(P0, "select count(*)::int n from feedback"))[0].n, await v.p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.fbq") || "[]").length)], [1, 0]);
		await v.p.evaluate(() => document.querySelector("#care").close());
		await sql(P0, "insert into feedback(user_id,body) select user_id,'x'||i from feedback, generate_series(1,4) i");
		await again("六つめ");
		ok("the sixth of a day: said kindly", await until(async () => /1日に5回/.test(await v.text("#fbMsg"))));
		await end(v);
	}
	/* ---- the operator empties a name ---- */
	{
		const v = await open(0, "", {old: {prefs: {nick: "わるいなまえ"}}}),
			name = async () => (await sql(P0, "select p.name from profiles p order by created_at desc limit 1"))[0]?.name,
			there = () => v.until(() => !document.querySelector("#loading"), null, 90000, "room");
		await online(v);
		ok("a name reaches the server", await until(async () => (await name()) === "わるいなまえ", 60000));
		await sql(P0, "select admin_act('secret','user',(select handle from profiles order by created_at desc limit 1),'hide')");
		ok("…the operator empties it", await name(), "");
		await v.p.reload();
		await there();
		const mine = await until(() => v.p.evaluate(() => (n => (n && n !== "わるいなまえ" ? n : ""))(JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).nick)), 60000);
		ok("…the app opened again: it does not come back, a friendly name stands there, here and on the server", !!mine && (await until(async () => (await name()) === mine)));
		ok("…and the student is told", await until(async () => /運営が使えなくしました/.test(await v.p.evaluate(() => document.querySelector("#msg").textContent + document.querySelector("#toast").textContent))));
		await end(v);
	}
	/* ---- a database without schema14.sql ---- */
	{
		const v = await open(1, "", {old: {}});
		await online(v);
		await v.until(() => !document.querySelector("#loading"), null, 90000, "room");
		await wait(3000);
		await v.tap("#b-info");
		await wait(400);
		ok("older database: no news line", await v.p.evaluate(() => document.querySelector("#newsC").hidden));
		await v.ctx.setOffline(true);
		await v.tap("#drawer [data-go=fb]");
		await v.tap("#fbKind [data-k=trouble]");
		await v.p.fill("#fbBody", "つながらないときに書いた");
		await v.tap("#fbSend");
		ok("offline: it is kept", await until(async () => /つながったときに送ります/.test(await v.text("#fbMsg"))));
		await v.ctx.setOffline(false);
		await v.p.reload();
		ok("older database: it arrives all the same", await until(async () => (await sql(P0 + 1, "select body from feedback"))[0]?.body, 90000), "つながらないときに書いた");
		ok("…and nothing waits any more", await until(async () => (await v.p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.fbq") || "[]").length)) === 0));
		await end(v);
	}
} catch (e) {
	bad++;
	console.log("FAIL", e.message.split("\n")[0], (e.stack || "").match(/opstest\.mjs:\d+/)?.[0]);
	for (const [i, c] of b.contexts().entries()) for (const p of c.pages()) await p.screenshot({path: path.join(OUT, `ops-fail-${i}.png`)}).catch(() => {});
}
console.log(bad || errs.length ? `FAIL (${bad})` : "PASS", errs.join(" | ") || "no page errors");
await b.close();
for (const s of S) s.close();
for (const m of mocks) m.kill();
process.exit(bad || errs.length ? 1 : 0);
