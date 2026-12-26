/* The pages outside the app and what the app says about data.
   node pagestest.mjs   (ONLY=a,b for single parts, OUT=folder for screenshots)
   a the pages: up to date, nothing cut off from 320 to 1280 px, places to tap 44 px high, links lead somewhere, nothing asked from another address, no program
   b the first visit: the line under the character card, the switch, no numbers sent before the card is closed, none after switching off
   c what is sent: no memo with a study record, no nickname with the words to the operator, no country
   d the way there and back: the small links in その他, closed while a session runs, help beside the app at any time
   e the week to show at home: days, hours, goals, no name; as a picture on the screen and as a file
   f somebody writes that they do not want to live: which words (care-fixture.json), the kind card, nothing sent
   h the same words as a name on the first card, on the later card, as a subject (new, and saved by an earlier version) and as the name of a group: nothing on the way to the server
   i without a connection: the links say so, a page kept as the app's own copy by the first service worker is a short answer with a way back
   g search: the exam pages open the app at their timetable (first visit up to the running exam, a student who was here before, a session that runs, an invitation in the same link),
     what a browser without programs shows, titles and descriptions, one address everywhere */
import fs from "fs";
import path from "path";
import {execFileSync} from "child_process";
import {program} from "./parts.mjs";
import {ROOT, serve, launch, visitor, wait} from "./tap.mjs";
const OUT = process.env.OUT || path.join(ROOT, "tools", "shots", "pages");
fs.mkdirSync(OUT, {recursive: true});
const only = (process.env.ONLY || "").split(",").filter(Boolean),
	K = "focusfamily.v1.",
	srv = serve(),
	b = await launch();
let bad = 0;
const ok = (what, good, extra = "") => {
	if (!good) bad++;
	console.log(good ? "ok  " : "FAIL", what, good || extra === "" ? "" : "— " + (typeof extra === "string" ? extra : JSON.stringify(extra)));
};
const part = async (id, fn) => {
	if (only.length && !only.includes(id)) return;
	try {
		await fn();
	} catch (e) {
		ok(`part ${id}`, false, e.message);
		for (const c of b.contexts()) {
			for (const p of c.pages()) await p.screenshot({path: path.join(OUT, `FAILED-${id}.png`)}).catch(() => {});
			await c.close();
		}
	}
};
const save = o => {
		if (!/^http/.test(location.protocol) || localStorage.getItem("focusfamily.v1.prefs")) return;
		for (const [k, v] of Object.entries(o)) localStorage.setItem("focusfamily.v1." + k, JSON.stringify(v));
	},
	NOW = Date.now(),
	ROOM = {nick: "ひみつの名前", onboarded: true, helloD: "2999-12-31", avatar: {hair: 1, hc: 3, skin: 0}, city: false, map: "grand", seat: 5, hints: {town: 3, room: 3, my: 3}},
	stored = (v, k) => v.p.evaluate(x => JSON.parse(localStorage.getItem(x) || "null"), K + k),
	shot = (v, n) => v.p.screenshot({path: path.join(OUT, n + ".png")}),
	canTap = async (v, s) => {
		/* the letters arrive in pieces, and nobody aims while they move */
		let a;
		/* … and the sheet goes on its way for a moment when a part of it has been opened */
		for (let i = 0; i < 40 && (a = await v.aim(s)).why && (i < 12 || a.why === "waits for the letters"); i++) await wait(250);
		return [!a.why, a];
	},
	/* その他 is open: down to its links */
	links = async v => {
		await v.until(() => document.querySelector("#drawer .pagelinks").checkVisibility(), null, 15000, "the sheet その他");
		await v.p.evaluate(() => document.querySelector("#drawer .pagelinks").scrollIntoView({block: "center"}));
	},
	/* words of a page that the browser draws with a letter of the device: a page that lacks one of the letter files looks like two kinds of writing */
	foreign = async v => {
		const c = await v.ctx.newCDPSession(v.p),
			out = [];
		await c.send("DOM.enable");
		await c.send("CSS.enable");
		const {root} = await c.send("DOM.getDocument"),
			{nodeIds} = await c.send("DOM.querySelectorAll", {nodeId: root.nodeId, selector: "body *"});
		for (const nodeId of nodeIds) for (const f of (await c.send("CSS.getPlatformFontsForNode", {nodeId})).fonts) if (!f.isCustomFont) out.push(`${f.familyName} ${f.glyphCount}: ${(await c.send("DOM.getOuterHTML", {nodeId})).outerHTML.slice(0, 80)}`);
		await c.detach();
		return out;
	},
	SIZES = [[320, 568], [360, 640], [390, 844], [390, 664], [844, 390], [1280, 800]];
/* a stand-in for the server: every row that the app wants to store is kept in window.__rows */
const server = async v =>
	v.ctx.route(/npm\/@supabase\/|vendor\/supabase-js/, r =>
		r.fulfill({
			contentType: "text/javascript",
			headers: {"access-control-allow-origin": "*"},
			body: `const rows=(window.__rows=[]),log=(window.__rpc=[]);const from=t=>{const p=Promise.resolve({data:[],error:null}),o={};for(const k of ["select","eq","gt","gte","in","order","limit","delete"])o[k]=()=>o;for(const k of ["insert","upsert"])o[k]=x=>{for(const y of [].concat(x))rows.push([t,y]);return o};o.then=(a,b)=>p.then(a,b);return o};
const D={my_profile:{handle:"me_1",invited:0},claim_seat:"ok",heartbeat:"ok",take_gifts:[],my_groups:[],list_plans:[],friends_month:[],list_friends:[]};
export const createClient=()=>({auth:{getSession:async()=>({data:{session:{user:{id:"u1"}}}}),signInAnonymously:async()=>({data:{session:{user:{id:"u1"}}}}),onAuthStateChange(){return{data:{subscription:{unsubscribe(){}}}}}},
from,channel:()=>({on(){return this},subscribe(){return this},send(){}}),removeChannel:async()=>{},
rpc:(n,a)=>{log.push([n,a]);if(n==="join_room")return Promise.resolve({data:a.p_map+"-1"});if(n==="join_room_n")return Promise.resolve({data:a.p_map+"-"+a.p_n});return Promise.resolve(n in D?{data:D[n]}:{data:null,error:{code:"PGRST202"}})}});`
		})
	);
const S2 = serve('window.FOCUSFAMILY_CONFIG={supabaseUrl:"http://offline.invalid",supabaseKey:"test"};');

await part("a", async () => {
	let out = "";
	try {
		out = execFileSync("node", [path.join(ROOT, "tools", "pages.mjs"), "--check"], {encoding: "utf8"});
	} catch (e) {
		out = e.stdout + "FAILED";
	}
	ok("a: node pages.mjs --check", !/FAILED|WRONG/.test(out), out);
	const dirs = [...out.matchAll(/^(\S+)\/index\.html/gm)].map(m => m[1]);
	{
		/* the sheet for a class fits on one A4 page, and its code leads to the site */
		const v = await visitor(b, 1280, 800);
		await v.p.goto(srv.url + "teachers/sheet/");
		const pdf = await v.p.pdf({preferCSSPageSize: true, printBackground: true, path: path.join(OUT, "sheet.pdf")});
		ok("a: the sheet to hand out is one page", (pdf.toString("latin1").match(/\/Type\s*\/Page\b/g) || []).length === 1);
		await v.p.emulateMedia({media: "print"});
		await v.p.setViewportSize({width: 690, height: 1000});
		await v.p.screenshot({path: path.join(OUT, "sheet-print.png"), fullPage: true});
		await v.ctx.close();
	}
	for (const [w, h] of SIZES) {
		const v = await visitor(b, w, h),
			seen = [];
		v.p.on("request", r => seen.push(r.url()));
		for (const d of dirs) {
			await v.p.goto(srv.url + d + "/");
			const r = await v.p.evaluate(() => ({
				wide: document.documentElement.scrollWidth - innerWidth,
				small: [...document.querySelectorAll("header a,nav a")].filter(a => a.getBoundingClientRect().height < 43.5).map(a => a.textContent),
				cut: [...document.querySelectorAll("main *")].filter(e => e.getBoundingClientRect().right > innerWidth).length,
				tiny: [...document.querySelectorAll("body *")].filter(e => parseFloat(getComputedStyle(e).fontSize) < 12).length,
				scripts: document.scripts.length,
				dead: [...document.images].filter(i => i.loading !== "lazy" && !i.naturalWidth).length,
				links: [...document.links].map(a => a.href)
			}));
			ok(`a: ${d} ${w}x${h}`, r.wide <= 0 && !r.small.length && !r.cut && !r.tiny && !r.scripts && !r.dead, r);
			if (w === 390 && h === 844) {
				for (const l of new Set([...r.links, ...(await v.p.evaluate(() => [...document.images].map(i => i.src)))].filter(l => l.startsWith(srv.url)).map(l => l.split("#")[0]))) ok(`a: ${d} → ${l.slice(srv.url.length) || "the app"}`, (await v.p.request.get(l)).ok());
				await v.p.evaluate(() => document.querySelectorAll("img").forEach(i => (i.loading = "eager")));
				await v.until(() => document.fonts.status === "loaded", null, 30000, "letters");
				await wait(500);
				const strange = await foreign(v);
				ok(`a: ${d} is drawn with the app's own letters only`, !strange.length, strange.slice(0, 6));
				await v.p.screenshot({path: path.join(OUT, `${d.replace("/", "-")}-phone.png`), fullPage: true});
			}
			if (w === 1280 || w === 320) await shot(v, `${d.replace("/", "-")}-${w}`);
		}
		ok(`a: nothing asked from another address (${w})`, seen.every(u => u.startsWith(srv.url)), seen.filter(u => !u.startsWith(srv.url)));
		ok(`a: no page errors (${w})`, !v.errs.length, v.errs.join(" | "));
		await v.ctx.close();
	}
});

await part("b", async () => {
	for (const [w, h] of SIZES) {
		const main = w === 390 && h === 844,
			v = await visitor(b, w, h);
		if (main) await server(v);
		await v.p.goto((main ? S2 : srv).url);
		await v.until(() => document.querySelector("#cc")?.open && (document.fonts.status === "loaded"), null, 60000, "character card");
		await wait(600);
		const line = await v.text("#ccData summary");
		ok(`b: ${w}x${h} the line is there`, /^使った回数や時間だけを、名前なしで送ります。\s*(詳しく|くわしく)$/.test(line.trim()), line);
		ok(`b: ${w}x${h} the button to the town can be tapped`, ...(await canTap(v, "#ccOk")));
		await shot(v, `first-${w}x${h}`);
		await v.tap("#ccData summary");
		await wait(300);
		await shot(v, `first-open-${w}x${h}`);
		for (const s of ["#ana1", '#ccData a[href="privacy/"]', '#ccData a[href="rules/"]', "#ccOk"]) ok(`b: ${w}x${h} ${s} can be tapped`, ...(await canTap(v, s)));
		if (main) {
			await v.until(() => window.__rpc?.some(x => x[0] === "my_profile"), null, 40000, "server");
			await wait(1500);
			const sent = () => v.p.evaluate(() => window.__rows.filter(r => r[0] === "events").length);
			ok("b: nothing sent while the card is open", (await sent()) === 0 && (await stored(v, "evq"))?.length > 0, await stored(v, "evq"));
			await v.tap("#ana1");
			await wait(300);
			ok("b: switched off: said so, the waiting numbers are gone", /送りません/.test(await v.text("#ccData summary")) && (await stored(v, "prefs")).ana === false && !(await stored(v, "evq"))?.length);
			await shot(v, "first-off");
			await v.tap("#ccOk");
			await v.until(() => !document.querySelector("#cc").open, null, 90000, "town");
			await wait(4000);
			ok("b: nothing sent after switching off", (await sent()) === 0);
			ok("b: no country", (await v.p.evaluate(() => window.__rpc.filter(x => x[0] === "my_profile").every(x => !x[1].p_country))));
		}
		ok(`b: ${w}x${h} no page errors`, !v.errs.length, v.errs.join(" | "));
		await v.ctx.close();
	}
});

await part("c", async () => {
	const REC = {id: "s9", start: NOW - 9e6, end: NOW - 75e5, min: 25, subj: "", subjName: "英語", cat: "lang", memo: "ひみつのメモ", mode: 25, pauses: 0, pausedMin: 0, leaves: 0, seat: 3, map: "grand"};
	const v = await visitor(b, 390, 844, {init: save, arg: {prefs: ROOM, sessions: [REC], outbox: [REC], fbq: [{tester: "", name: "ひみつの名前", rating: 4, recommend: null, body: "よかった", trigger: "manual"}]}});
	await server(v);
	await v.p.goto(S2.url + "#prefs/data");
	await v.until(() => window.__rows?.some(r => r[0] === "sessions") && window.__rows.some(r => r[0] === "feedback"), null, 90000, "the kept rows");
	const rows = await v.p.evaluate(() => window.__rows);
	ok("c: the study record goes without the memo", !JSON.stringify(rows).includes("ひみつのメモ"), rows);
	ok("c: feedback kept by an earlier version goes without the nickname", rows.some(r => r[0] === "feedback" && r[1].body === "よかった" && !("name" in r[1])), rows);
	ok("c: the numbers go without the nickname", rows.some(r => r[0] === "events") && !JSON.stringify(rows).includes("ひみつの名前"), rows);
	await v.p.evaluate(() => document.querySelector(".helpers").scrollIntoView());
	await v.tap(".helpers summary");
	/* right after the start on a busy computer the app holds a press back for a moment */
	await v.until(() => document.querySelector(".helpers").open, null, 15000, "the open list");
	await v.p.evaluate(() => document.querySelector(".helpers").scrollIntoView({block: "end"}));
	await wait(400);
	await shot(v, "settings");
	ok("c: the settings lead to the page", ...(await canTap(v, '.helpers a[href="privacy/"]')));
	ok("c: no page errors", !v.errs.length, v.errs.join(" | "));
	await v.ctx.close();
});

await part("d", async () => {
	for (const [w, h] of [[390, 664], [320, 568], [1280, 800]]) {
		const v = await visitor(b, w, h, {init: save, arg: {prefs: ROOM}});
		await v.p.goto(srv.url + "#room");
		await v.until(() => !document.querySelector("#loading") && !document.querySelector("dialog[open]"), null, 90000, "room");
		await v.tap("#b-info");
		await links(v);
		await wait(500);
		await shot(v, `more-${w}`);
		await v.tap('#drawer .pagelinks a[href="privacy/"]');
		await v.until(() => document.querySelector("h1")?.textContent === "プライバシー", null, 15000, "the page");
		ok(`d: ${w} from その他 to the page`, true);
		await v.tap("header .btn");
		await v.until(() => document.querySelector("#m-go"), null, 90000, "the app");
		ok(`d: ${w} and back`, true);
		ok(`d: ${w} no page errors`, !v.errs.length, v.errs.join(" | "));
		await v.ctx.close();
	}
	const v = await visitor(b, 390, 844, {init: save, arg: {prefs: ROOM, timer: {phase: "focus", mode: 25, custom: 40, subj: "", subjName: "英語", cat: "lang", memo: "", start: NOW - 6e4, acc: 0, seg: NOW - 6e4, pauses: 0, pausedMs: 0, leaves: 0, hb: Date.now()}}});
	await v.p.goto(srv.url + "#room");
	await v.until(() => !document.querySelector("#loading") && document.querySelector("#drawer .pagelinks a"), null, 90000, "session");
	await v.tap("#b-info");
	await links(v);
	await v.tap('#drawer .pagelinks a[href="privacy/"]');
	await wait(700);
	const said = await v.text("#toast");
	await shot(v, "session");
	ok("d: closed while a session runs, and said why", /集中と休憩が終わってから/.test(said) && v.p.url().startsWith(srv.url + "#"), [said, v.p.url()]);
	const [beside] = await Promise.all([v.ctx.waitForEvent("page", {timeout: 15000}), v.tap('#drawer .pagelinks a[href="help/"]')]);
	await beside.waitForLoadState();
	ok("d: help opens beside the app while a session runs", /\/help\/$/.test(beside.url()) && (await v.timer()) === "focus", [beside.url(), await v.timer()]);
	await v.ctx.close();
});
await part("e", async () => {
	/* yesterday can be last week: every record is put on a day of this week or of the one before */
	/* the day begins at 4:00 */
	const mon = new Date(NOW + 5 * 36e5);
	mon.setUTCHours(0, 0, 0, 0);
	mon.setUTCDate(mon.getUTCDate() - ((mon.getUTCDay() + 6) % 7));
	const at = d => +mon - 5 * 36e5 + d * 864e5 + 1000,
		rec = (d, min, subjName, cat) => ({id: "r" + d + subjName, start: at(d), end: at(d) + min * 6e4, min, subj: "", subjName, cat, memo: "ひみつのメモ", mode: 25, pauses: 0, pausedMin: 0, leaves: 0, seat: 3, map: "grand"}),
		LONG = "とてもながい名前の科目をここにかく",
		subjects = [{id: "a", name: "英語", cat: "lang", goal: 60}, {id: "b", name: "数学", cat: "sci", goal: 600}, {id: "c", name: LONG, cat: "hum", goal: 90}],
		sessions = [rec(0, 65, "英語", "lang"), rec(0, 20, "数学", "sci"), rec(-1, 50, LONG, "hum"), ...["国語", "社会", "理科", "音楽", "美術"].map((n, i) => rec(-3, 10 + i, n, "other")), rec(-8, 99, "英語", "lang")];
	for (const [w, h] of SIZES) {
		const main = w === 390 && h === 844,
			v = await visitor(b, w, h, {init: save, arg: {prefs: {...ROOM, subjects}, sessions}});
		await v.p.goto(srv.url + "#log");
		await v.until(() => document.querySelector("#b-week")?.getClientRects().length && document.fonts.status === "loaded", null, 60000, "records");
		await v.p.evaluate(() => document.querySelector("#b-week").scrollIntoView({block: "center"}));
		await wait(400);
		if (main) await shot(v, "log");
		/* the room behind the page is still being built: without a graphics card the first answer of the page can take half a minute */
		await v.tap("#b-week", 60000);
		const alt = async old => {
			await v.until(x => document.querySelector("#wkPic img") && document.querySelector("#wkPic img").alt !== x, old, 20000, "picture");
			return v.p.evaluate(() => document.querySelector("#wkPic img").alt);
		};
		const now = await alt("");
		ok(`e: ${w}x${h} this week`, /勉強した日は1日、合計1時間25分。/.test(now) && /3つのうち1つ/.test(now) && /英語1時間5分、目標達成/.test(now) && /数学20分、目標は10時間/.test(now), now);
		ok(`e: ${w}x${h} no name, no memo`, !/ひみつ/.test(now));
		await wait(400);
		await shot(v, `week-${w}x${h}`);
		await v.tap('#wk [data-w="1"]');
		const last = await alt(now);
		ok(`e: ${w}x${h} last week, without the week before it`, /勉強した日は2日、合計1時間50分。/.test(last) && last.includes(LONG), last);
		if (main) {
			await v.p.locator("#wkPic img").screenshot({path: path.join(OUT, "week-last.png")});
			await v.p.evaluate(() => document.querySelector("#wkS").scrollIntoView({block: "center"}));
			await v.tap("#wkS");
			const plain = await alt(last);
			ok("e: without subjects", !/英語|とても/.test(plain) && /合計1時間50分/.test(plain), plain);
		}
		await v.p.evaluate(() => document.querySelector("#wkSave").scrollIntoView({block: "end"}));
		const [file] = await Promise.all([v.p.waitForEvent("download", {timeout: 20000}), v.tap("#wkSave")]);
		ok(`e: ${w}x${h} saved as a picture`, /^focusfamily-\d{4}-\d\d-\d\d\.png$/.test(file.suggestedFilename()) && fs.readFileSync(await file.path()).subarray(1, 4).toString() === "PNG", file.suggestedFilename());
		await shot(v, `week-end-${w}x${h}`);
		await v.p.evaluate(() => document.querySelector("#wk .close").scrollIntoView());
		await v.tap("#wk .close");
		ok(`e: ${w}x${h} closed`, !(await v.p.evaluate(() => document.querySelector("#wk").open)) && !v.errs.length, v.errs.join(" | "));
		await v.ctx.close();
	}
	const v = await visitor(b, 390, 664, {init: save, arg: {prefs: ROOM}});
	await v.p.goto(srv.url + "#log");
	await v.until(() => document.querySelector("#b-week")?.getClientRects().length, null, 60000, "records");
	await v.p.evaluate(() => document.querySelector("#b-week").scrollIntoView({block: "center"}));
	await v.tap("#b-week", 60000);
	await v.until(() => /まだありません/.test(document.querySelector("#wkPic")?.textContent), null, 20000, "nothing yet");
	ok("e: nothing recorded: said so, nothing to save", await v.p.evaluate(() => document.querySelector("#wkSave").disabled));
	await shot(v, "week-none");
	await v.ctx.close();
});

await part("f", async () => {
	const page = program(ROOT),
		from = page.indexOf("const CARE = "),
		cut = page.slice(from, page.indexOf("const plain = ", from)),
		care = new Function(cut + ";return careTalk")(),
		F = JSON.parse(fs.readFileSync(path.join(ROOT, "tools", "care-fixture.json"), "utf8")),
		G = JSON.parse(fs.readFileSync(path.join(ROOT, "tools", "filter-fixture.json"), "utf8")).ordinary.map(x => (typeof x === "string" ? x : x[0]));
	ok(`f: ${F.care.length} sentences are noticed`, F.care.every(care), F.care.filter(x => !care(x)));
	ok(`f: ${F.ordinary.length + F.hostile.length + G.length} others are not`, ![...F.ordinary, ...F.hostile, ...G].some(care), [...F.ordinary, ...F.hostile, ...G].filter(care));
	for (const [w, h] of SIZES) {
		const v = await visitor(b, w, h, {init: save, arg: {prefs: {...ROOM, birth: "2009-01"}}});
		await server(v);
		await v.p.goto(S2.url + "#prefs/me");
		await v.until(() => document.querySelector("#dream")?.getClientRects().length && window.__rpc?.some(x => x[0] === "my_profile"), null, 90000, "settings");
		await v.p.evaluate(() => document.querySelector("#dream").scrollIntoView({block: "center"}));
		await v.tap("#dream");
		await v.p.keyboard.type("もう消えたい");
		await v.p.keyboard.press("Tab");
		await v.until(() => document.querySelector("#care")?.open, null, 10000, "the kind card");
		await wait(400);
		await shot(v, `care-${w}x${h}`);
		for (const s of ["#care button", "#care a.main", '#care a[href="tel:119"]', '#care a[href="tel:110"]']) ok(`f: ${w}x${h} ${s} can be tapped`, ...(await canTap(v, s)));
		ok(`f: ${w}x${h} the field is empty again`, (await v.p.evaluate(() => document.querySelector("#dream").value)) === "" && (await stored(v, "prefs")).dream === "");
		if (w === 390 && h === 844) {
			const [p] = await Promise.all([v.ctx.waitForEvent("page", {timeout: 15000}), v.tap("#care a.main")]);
			await p.waitForLoadState();
			ok("f: the way to the page", p.url().endsWith("/help/#tsurai") && (await p.evaluate(() => document.querySelector("#tsurai").getBoundingClientRect().top)) < 844);
			await p.close();
		}
		await v.tap("#care button");
		await wait(3000);
		ok(`f: ${w}x${h} nothing of it was sent`, !JSON.stringify(await v.p.evaluate(() => [window.__rows, window.__rpc])).includes("消えたい"));
		ok(`f: ${w}x${h} no page errors`, !v.errs.length, v.errs.join(" | "));
		await v.ctx.close();
	}
});
await part("g", async () => {
	const TIMERS = [["kyotsu-test", "ct"], ["teiki-test", "teiki"], ["moshi", "moshi"]],
		pressed = v => v.p.evaluate(() => document.querySelector('#hbType [aria-pressed="true"]')?.dataset.t),
		inView = v => v.p.evaluate(() => {
			const r = document.querySelector("#hbType").getBoundingClientRect();
			return r.top >= 0 && r.bottom <= innerHeight / 2;
		});
	{
		/* a first visit from the search page to the running exam */
		const v = await visitor(b, 390, 664);
		await v.p.goto(srv.url + "kyotsu-test/");
		const page = await v.p.evaluate(() => [...document.querySelectorAll("tbody tr")].map(r => r.innerText.replace(/\s+/g, " ")));
		ok("g: the times of the day", page.includes("国語 13:00〜14:30 90分") && page.includes("情報 17:00〜18:00 60分"), page);
		await v.tap("main .btn");
		await v.until(() => document.querySelector("#cc")?.open && document.fonts.status === "loaded", null, 90000, "character card");
		ok("g: the address is clean", v.p.url() === srv.url + "#exam", v.p.url());
		await v.tap("#ccOk");
		await v.until(() => !document.querySelector("#cc").open, null, 90000, "card closed");
		await wait(1500);
		ok("g: behind the card: 共通テスト, in view", (await pressed(v)) === "ct" && (await inView(v)), await pressed(v));
		ok("g: no question where to begin: the timetable was the choice", await v.p.evaluate(() => !document.querySelector("#startD").open));
		await v.until(() => !document.querySelector("#loading"), null, 90000, "the library behind it");
		await wait(1500);
		ok("g: no word about the town while another page is open", await v.p.evaluate(() => document.querySelector("#hint").hidden));
		await shot(v, "go-first");
		await v.p.evaluate(() => document.querySelector("#b-honban").scrollIntoView({block: "center"}));
		await v.tap("#b-honban");
		await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase === "exam", null, 90000, "the exam runs");
		await wait(1500);
		await shot(v, "go-exam");
		const T = await stored(v, "timer");
		ok("g: the exam runs with the first subject", T.day === 1 && T.blocks[0].k === "eGeo1" && T.i === 0, T);
		ok("g: no page errors", !v.errs.length, v.errs.join(" | "));
		await v.ctx.close();
	}
	for (const [dir, kind] of TIMERS) {
		const v = await visitor(b, 1280, 800, {init: save, arg: {prefs: ROOM}});
		await v.p.goto(srv.url + dir + "/");
		await v.tap("main .btn");
		await v.until(() => document.querySelector("#hbType button")?.getClientRects().length, null, 60000, "exam page");
		ok(`g: ${dir} → ${kind}`, (await pressed(v)) === kind && (await inView(v)) && v.p.url().endsWith("/#exam"), [await pressed(v), v.p.url()]);
		if (kind === "moshi") await shot(v, "go-moshi");
		/* the own timetable on the page is the one the app starts with */
		if (kind !== "ct") {
			const rows = async () => v.p.evaluate(() => [...document.querySelectorAll("#hbTable tr, main tbody tr")].map(r => r.innerText.replace(/\s+/g, "")));
			const a = await rows();
			await v.p.goto(srv.url + dir + "/");
			ok(`g: ${dir}: page and app have the same timetable`, a.length > 3 && JSON.stringify(a) === JSON.stringify(await rows()), a);
		}
		await v.ctx.close();
	}
	{
		const v = await visitor(b, 390, 844, {init: save, arg: {prefs: ROOM, timer: {phase: "focus", mode: 25, custom: 40, subj: "", subjName: "英語", cat: "lang", memo: "", start: NOW - 6e4, acc: 0, seg: NOW - 6e4, pauses: 0, pausedMs: 0, leaves: 0, hb: NOW}}});
		await v.p.goto(srv.url + "?go=exam-ct");
		await v.until(() => !document.querySelector("#loading"), null, 90000, "session");
		ok("g: a running session stays on screen", (await v.timer()) === "focus" && (await v.p.evaluate(() => !document.querySelector("#v-room").hidden)) && !v.p.url().includes("go="), v.p.url());
		await v.p.evaluate(() => localStorage.setItem("focusfamily.v1.timer", "{}"));
		await v.ctx.close();
		const w = await visitor(b, 390, 844, {init: save, arg: {prefs: ROOM}});
		await w.p.goto(srv.url + "?g=ABCDEF&go=exam-teiki");
		await w.until(() => document.querySelector("#hbType button")?.getClientRects().length, null, 60000, "exam page");
		ok("g: an invitation in the same link is kept", (await stored(w, "ginvite")) === "ABCDEF" && (await pressed(w)) === "teiki");
		await w.p.goto(srv.url + "?go=nonsense");
		await w.until(() => document.querySelector("#hbType"), null, 60000, "app");
		ok("g: an unknown word opens the app as usual", !w.p.url().includes("go=") && (await w.p.evaluate(() => document.querySelector("#v-exam").hidden)), w.p.url());
		await w.ctx.close();
	}
	const seen = {};
	for (const [w, h] of [[320, 568], [1280, 800]]) {
		const ctx = await b.newContext({viewport: {width: w, height: h}, javaScriptEnabled: false}),
			p = await ctx.newPage();
		await p.goto(srv.url);
		await p.screenshot({path: path.join(OUT, `no-programs-${w}.png`)});
		const text = await p.locator("body").innerText();
		ok(`g: without programs (${w}): what the app is, and nothing of the app`, /中学生・高校生のためのアプリ/.test(text) && !/準備しています|へや/.test(text), text);
		ok(`g: without programs (${w}): the links are big enough`, (await p.locator(".nojs a").evaluateAll(a => a.every(x => x.getBoundingClientRect().height >= 43.5 && x.getBoundingClientRect().right <= innerWidth))));
		await ctx.close();
	}
	const base = JSON.parse(fs.readFileSync(path.join(ROOT, "site.config.json"), "utf8")).base,
		map = fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8"),
		at = f => fs.readFileSync(path.join(ROOT, f, "index.html"), "utf8"),
		locs = [...map.matchAll(/<loc>([^<]+)/g)].map(m => m[1]);
	for (const l of locs) {
		const f = l.slice(base.length),
			html = at(f),
			title = html.match(/<title>([^<]+)/)[1],
			about = html.match(/name="description" content="([^"]+)/)[1];
		ok(`g: ${f || "the app"}: own address, title and description`, l.startsWith(base) && html.includes(`rel="canonical" href="${l}"`) && !seen[title] && !seen[about] && title.length <= 45 && about.length >= 40 && about.length <= 130, [title, title.length, about.length]);
		seen[title] = seen[about] = 1;
	}
	const ld = JSON.parse(at("").match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
	ok("g: the app describes itself to search engines", ld["@type"] === "WebApplication" && ld.url === base && ld.offers.price === "0");
	const all = ["robots.txt", "sitemap.xml", "index.html"].map(f => fs.readFileSync(path.join(ROOT, f), "utf8")).join("\n");
	ok("g: robots.txt names the map", all.includes(`Sitemap: ${base}sitemap.xml`));
});
await part("h", async () => {
	const said = async v => JSON.stringify(await v.p.evaluate(() => [window.__rows, window.__rpc])),
		names = v => v.p.evaluate(() => window.__rpc.filter(x => x[0] === "my_profile").map(x => x[1].p_name)),
		open = v => v.until(() => document.querySelector("#care")?.open, null, 60000, "the kind card"),
		ready = v => v.until(() => window.__rpc?.some(x => x[0] === "my_profile"), null, 90000, "server");
	{
		const v = await visitor(b, 390, 664);
		await server(v);
		await v.p.goto(S2.url);
		await v.until(() => document.querySelector("#cc")?.open && document.fonts.status === "loaded", null, 90000, "character card");
		await ready(v);
		await v.tap("#ccName");
		await v.p.keyboard.type("もう死にたい");
		await v.tap("#ccOk");
		await open(v);
		await wait(3500);
		await shot(v, "care-first");
		const nick = (await stored(v, "prefs")).nick;
		ok("h: first card: nothing of it was sent", !(await said(v)).includes("死にたい"), await names(v));
		ok("h: first card: a friendly name instead, also on the server", !!nick && nick !== "もう死にたい" && (await names(v)).at(-1) === nick, [nick, await names(v)]);
		const top = () => v.p.evaluate(() => [...document.querySelectorAll("dialog[open]")].map(d => d.id).join());
		ok("h: first card: nothing lies over the kind card", (await top()) === "care", await top());
		await v.tap("#care button.close");
		await wait(700);
		ok("h: first card: the choice where to begin comes after it", (await top()) === "startD", await top());
		await v.ctx.close();
	}
	{
		const REC = {id: "s8", start: NOW - 9e6, end: NOW - 75e5, min: 25, subj: "a", subjName: "死にたい", cat: "other", memo: "", mode: 25, pauses: 0, pausedMin: 0, leaves: 0, seat: 3, map: "grand"},
			v = await visitor(b, 390, 844, {init: save, arg: {prefs: {...ROOM, dream: "消えてしまいたい", birth: "2009-01", subjects: [{id: "a", name: "死にたい", cat: "other", goal: 0}], curSubj: "a"}, outbox: [REC], timer: {phase: "focus", mode: 25, custom: 40, subj: "a", subjName: "死にたい", cat: "other", memo: "", start: NOW - 6e4, acc: 0, seg: NOW - 6e4, pauses: 0, pausedMs: 0, leaves: 0, hb: Date.now()}}});
		await server(v);
		await v.p.goto(S2.url + "#room");
		await v.until(() => window.__rpc?.some(x => x[0] === "heartbeat") && window.__rows.some(r => r[0] === "sessions"), null, 120000, "seat and record");
		await v.p.evaluate(() => document.querySelector("#dream").dispatchEvent(new Event("input")));
		await wait(3500);
		ok("h: subject and dream saved by an earlier version: sent empty", !/死にたい|消えて/.test(await said(v)), await said(v));
		await v.ctx.close();
	}
	const v = await visitor(b, 390, 844, {init: save, arg: {prefs: {...ROOM, birth: "2009-01"}}});
	await server(v);
	await v.p.goto(S2.url + "#prefs/study");
	await ready(v);
	await v.until(() => document.querySelector('#subjList [data-sj=""]')?.getClientRects().length, null, 60000, "settings");
	const type = async (field, button, word) => {
		await v.p.evaluate(s => document.querySelector(s).scrollIntoView({block: "center"}), field);
		await v.tap(field);
		await v.p.fill(field, word);
		await v.p.evaluate(s => document.querySelector(s).scrollIntoView({block: "center"}), button);
		await v.tap(button);
		await open(v);
		await wait(300);
		await v.tap("#care button");
	};
	await v.tap('#subjList [data-sj=""]');
	await type("#sjName", "#b-addSj", "死んでもいい");
	ok("h: a new subject is not kept", !JSON.stringify((await stored(v, "prefs")).subjects || []).includes("死んで"));
	await v.p.evaluate(() => { document.querySelector("#subjD").close(); location.hash = "#prefs/me"; });
	await wait(400);
	await v.p.evaluate(() => document.querySelector("#b-cc").scrollIntoView({block: "center"}));
	await v.tap("#b-cc");
	await v.until(() => document.querySelector("#cc").open, null, 60000, "the later card");
	await wait(1500);
	await type("#ccName", "#ccOk", "消えてなくなりたい");
	await wait(3000);
	ok("h: later card: the old name stays, here and on the server", (await stored(v, "prefs")).nick === ROOM.nick && (await names(v)).every(n => n === ROOM.nick), await names(v));
	await v.p.goto(S2.url + "#room");
	await v.until(() => !document.querySelector("#loading") && window.__rpc?.some(x => x[0] === "my_profile"), null, 90000, "room");
	await v.tap("#b-friends");
	await v.tap('#friends [data-a="tab"][data-t="gr"]');
	await v.tap('#friends [data-a="gmode"][data-m="new"]');
	await type("#gN", '#friends [data-a="gcreate"]', "もう死にたい");
	ok("h: the name of a group is not sent", !(await said(v)).includes("死にたい") && !(await v.p.evaluate(() => window.__rpc.some(x => x[0] === "create_group"))));
	ok("h: no page errors", !v.errs.length, v.errs.join(" | "));
	await v.ctx.close();
});
await part("i", async () => {
	const v = await visitor(b, 390, 844, {init: save, arg: {prefs: {...ROOM, seat: -1}}});
	await v.p.goto(srv.url + "#prefs/data");
	await v.until(() => navigator.serviceWorker.controller && document.querySelector(".helpers")?.getClientRects().length, null, 90000, "service worker");
	await v.p.reload();
	await v.until(() => document.querySelector(".helpers")?.getClientRects().length && document.querySelector('.helpers a[href="help/"]'), null, 60000, "settings");
	/* the page hands its list of files to worker.js once the town stands, and the help page is kept last: on a busy computer that takes longer than any fixed wait.
	   (until() is no use here: it does not wait for the answer of an asynchronous question) */
	const kept = () => v.p.evaluate(async () => !!(await (await caches.open("focusfamily-files")).match(new URL("help/index.html", location.href).href)));
	for (let i = 0; i < 240 && !(await kept()); i++) await wait(500);
	await v.ctx.setOffline(true);
	await v.p.evaluate(() => {
		document.querySelector(".helpers").open = true;
		document.querySelector(".helpers .pagelinks").scrollIntoView({block: "center"});
	});
	await v.tap('.helpers a[href="privacy/"]');
	await wait(600);
	ok("i: privacy/ without a connection: said so, the app stays", /つながっているときに/.test(await v.text("#toast")) && v.p.url() === srv.url + "#prefs/data" && v.ctx.pages().length === 1, [await v.text("#toast"), v.p.url()]);
	await shot(v, "offline-link");
	/* help/ is kept by worker.js: it opens beside the app, with its numbers to call */
	const [beside] = await Promise.all([v.ctx.waitForEvent("page", {timeout: 8000}).catch(() => null), v.tap('.helpers a[href="help/"]')]);
	await beside?.waitForSelector("h1", {timeout: 8000}).catch(() => {});
	const helps = await beside?.evaluate(() => [document.querySelector("h1")?.textContent, document.querySelectorAll('a[href^="tel"]').length]).catch(e => e.message);
	ok("i: help/ opens without a connection, the app stays", helps?.[0] === "こまったときは" && helps[1] >= 2 && v.p.url() === srv.url + "#prefs/data", [helps, v.p.url()]);
	await beside?.close();
	/* the way of the first service worker (sw.js), which hands out index.html at these addresses; worker.js does the same for the pages it does not keep */
	for (const d of ["privacy/", "teachers/sheet/"]) {
		/* the page stops its own loading, so there is no load event to wait for */
		await v.p.goto(srv.url + d, {waitUntil: "commit"});
		await wait(1500);
		const r = await v.p.evaluate(() => ({h: document.querySelector("h1")?.textContent, app: !!document.querySelector("#cc,#loading"), back: [...document.querySelectorAll(".offpage a")].pop()?.href, tel: document.querySelectorAll('a[href^="tel"]').length, wide: document.documentElement.scrollWidth - innerWidth}));
		ok(`i: ${d} opened without a connection: a short answer and the way back`, r.h === "いまはつながっていません" && !r.app && r.back === srv.url && !r.tel && r.wide <= 0, r);
		if (d === "privacy/") await shot(v, "offline-page");
	}
	await v.tap(".offpage p:last-of-type a");
	await v.until(() => document.querySelector("#m-go"), null, 60000, "the app");
	ok("i: and back into the app", true);
	await v.ctx.close();
});
await b.close();
srv.close();
S2.close();
console.log(bad ? `${bad} FAILED` : "all passed");
process.exit(bad ? 1 : 0);
