/* 絵にする and さつえいモード. One line per check; exits 1 when one fails.
   node tools/sharetest.mjs [outdir]      (CHROME=/path/to/chrome; ONLY=a,b to run some parts; ROOT=/other/checkout)
   a  the sums and the words of a picture alone (js/share.js, no browser)
   b  記録 without 3D: today, the week, one day of the calendar, both forms, what is written on it (no name, unless switched on), saving a file, nothing sent
   c  a browser that can share: the file goes to its sheet
   d  the card after a session on a small phone: the small button is free, the main button stands where it stood
   e  with 3D: my figure at the desk is on it, the view of the student is the same afterwards
   f  さつえいモード: only me, no button and no name, the camera moves (not with reduced motion), a tap or Esc ends it, the timer does not notice */
import fs from "fs";
import path from "path";
import {ROOT, wait} from "./tap.mjs";
import {BASE, openLab, rec} from "./applab.mjs";
const {sumUp, shareText} = await import(path.join(ROOT, "js/share.js")),
	OUT = process.argv[2] || path.join(ROOT, "tools/shots/share"),
	ONLY = (process.env.ONLY || "").split(",").filter(Boolean),
	on = k => !ONLY.length || ONLY.includes(k);
fs.mkdirSync(OUT, {recursive: true});
let fail = 0;
const ok = (name, good, x = "") => {
	if (!good) fail++;
	console.log(good ? "ok  " : "FAIL", name, good ? "" : typeof x === "string" ? x : JSON.stringify(x));
};
setTimeout(() => {
	console.log("FAIL timeout");
	process.exit(1);
}, 900e3);
const NICK = "ひみつのなまえ",
	SUBJ = [
		{id: "a", name: "英語", cat: "lang", goal: 0},
		{id: "b", name: "数学", cat: "sci", goal: 0},
		{id: "c", name: "国語", cat: "hum", goal: 0}
	],
	/* a Wednesday; the week began on 21 December */
	NOW = process.env.NOW || "2026-12-23T18:00" /* NOW=2026-12-23T13:00: the pictures by day */,
	SESS = [
		rec("2026-12-15T17:00", 40, "数学", {map: "cafe"}),
		rec("2026-12-21T17:00", 50, "数学", {map: "grand"}),
		rec("2026-12-22T17:00", 25, "国語", {map: "cafe"}),
		rec("2026-12-23T07:00", 25, "国語", {map: "cafe"}),
		rec("2026-12-23T16:00", 50, "英語", {map: "grand"}),
		rec("2026-12-23T17:00", 50, "数学", {map: "grand"})
	],
	data = (o = {}, s = SESS) => ({sessions: s, prefs: {...BASE, nick: NICK, subjects: SUBJ, akTold: true, closetOpen: true, dream: "ひみつ高校", ...o}}),
	/* what is written on a canvas, letter by letter as the student would read it; and what leaves the page */
	spy = v =>
		v.p.evaluate(() => {
			const f = CanvasRenderingContext2D.prototype.fillText;
			window.__drawn = [];
			CanvasRenderingContext2D.prototype.fillText = function (s, ...a) {
				window.__drawn.push(s);
				return f.call(this, s, ...a);
			};
		}),
	drawn = v => v.p.evaluate(() => window.__drawn.splice(0).join("|")),
	pic = (v, what = "the picture") => v.until(() => document.querySelector("#pcPic img")?.complete && !document.querySelector("#pcGo").disabled, null, 60000, what),
	size = v =>
		v.p.evaluate(async () => {
			const im = document.querySelector("#pcPic img"),
				b = await (await fetch(im.src)).blob(),
				d = await createImageBitmap(b);
			return {w: d.width, h: d.height, type: b.type, kb: Math.round(b.size / 1024), alt: im.alt};
		}),
	keep = async (v, name) => {
		const b64 = await v.p.evaluate(async () => {
			const b = await (await fetch(document.querySelector("#pcPic img").src)).blob();
			return await new Promise(z => {
				const r = new FileReader();
				r.onload = () => z(r.result.split(",")[1]);
				r.readAsDataURL(b);
			});
		});
		fs.writeFileSync(path.join(OUT, name + ".png"), Buffer.from(b64, "base64"));
	};
if (on("a")) {
	const s = sumUp(SESS.slice(3));
	ok("a: the sum, the longest subject first, the place with the most time", s.total === 125 && s.subj.map(x => x.name + x.min).join() === "英語50,数学50,国語25" && s.place === "grand", s);
	const m = sumUp([...SESS, rec("2026-12-23T12:00", 5, "読書", {hand: 1})]);
	ok("a: more than three subjects: two and the rest, together the whole sum", m.subj.length === 3 && m.subj[2].rest === 2 && m.subj.reduce((n, x) => n + x.min, 0) === m.total && m.hand === 5, m);
	const x = {...s, place: "中央図書館", title: "今日", date: "12月23日", week: [true, true, true, false, false, false, false], name: ""};
	ok("a: the words for those who do not see it", shareText(x) === "今日、12月23日、2時間5分集中しました。場所は中央図書館。英語50分、数学50分、国語25分。今週は月・火・水に勉強しました。", shareText(x));
	ok("a: without subjects", !/英語|数学/.test(shareText(x, false)));
	ok("a: a name only when it is given", shareText({...x, name: "みか"}).startsWith("みかさんの今日"));
}
const flat = on("b") || on("c") || on("d") ? await openLab(OUT) : null;
if (on("b")) {
	const v = await flat(NOW, data(), 390, 844, "#log"),
		sent = [];
	v.p.on("request", r => /^(blob|data):/.test(r.url()) || (r.method() !== "GET" && sent.push(r.url())) || (!/127\.0\.0\.1/.test(r.url()) && sent.push(r.url())));
	await spy(v);
	await v.press("#b-pic");
	await pic(v);
	let s = await size(v),
		w = await drawn(v);
	ok("b: 記録 → がんばりを絵にする: a tall picture of today, 1080 × 1920", s.w === 1080 && s.h === 1920 && s.type === "image/png" && s.kb < 4000, s);
	ok("b: on it: the time, the subjects, the place, the name of the app and its address", ["2", "時間", "5", "分", "英語", "数学", "国語", "中央図書館", "Focusfamily", "ouchanx.github.io/focusfamily"].every(x => w.split("|").includes(x)), w);
	ok("b: not on it: the nickname, the wish, what is not Japanese", !/ひみつ/.test(w + s.alt) && !/[A-Za-z]/.test(w.replace(/Focusfamily|ouchanx\.github\.io\/focusfamily/g, "")), w);
	await keep(v, "day-tall-flat");
	await v.shot("sheet-390");
	await v.press("#pcForm [data-v='1']");
	await v.until(() => document.querySelector("#pcPic img")?.naturalWidth === 1200, null, 60000, "the wide form");
	s = await size(v);
	ok("b: the wide form, 1200 × 675", s.w === 1200 && s.h === 675, s);
	await keep(v, "day-wide-flat");
	await drawn(v);
	await v.press("#pcName");
	await pic(v);
	await wait(600);
	w = await drawn(v);
	ok("b: the nickname stands on it only when it was switched on", w.split("|").includes(NICK), w);
	await v.press("#pcSubj");
	await wait(300);
	await pic(v);
	await wait(600);
	w = await drawn(v);
	ok("b: without the subjects", !/英語|数学|国語/.test(w), w);
	await v.press("#pcOf [data-v=week]");
	await wait(300);
	await pic(v);
	await wait(600);
	w = await drawn(v);
	ok("b: the week: its sum and its days", w.includes("今週") && w.includes("3|時間|20|分") && w.includes("12/21〜12/27"), w);
	const [d] = await Promise.all([v.p.waitForEvent("download"), v.press("#pcGo")]);
	await d.saveAs(path.join(OUT, "saved.png"));
	const f = fs.readFileSync(path.join(OUT, "saved.png"));
	ok("b: where a browser cannot share: 保存する gives the file", (await v.text("#pcGo")) === "保存する" && /^focusfamily-week-2026-12-21\.png$/.test(d.suggestedFilename()) && f.readUInt32BE(16) === 1200 && f.readUInt32BE(20) === 675, d.suggestedFilename());
	await v.press("#pc .close");
	/* a day of the calendar */
	await v.js("()=>{logTab('all');return 1}");
	await v.press("#calGrid [data-k='2026-12-22']");
	await v.press("#lgPic");
	await drawn(v);
	await pic(v);
	w = (await size(v)).alt;
	ok("b: a day of the calendar: that day, its place, the name switched off again", /^この日、12月22日/.test(w) && /カフェ/.test(w) && /25分/.test(w), w);
	await v.press("#pc .close");
	ok("b: nothing was sent anywhere", !sent.length, sent);
	ok("b: no errors", !v.errs.length, v.errs);
	await v.ctx.close();
	const n = await flat(NOW, data({}, []), 390, 844, "#log");
	ok("b: without a record there is nothing to make a picture of", !(await n.has("#b-pic")));
	await n.ctx.close();
}
if (on("c")) {
	const v = await flat(NOW, data(), 320, 568, "#log");
	await v.p.evaluate(() => {
		navigator.canShare = o => !!o.files?.length;
		navigator.share = async o => (window.__shared = {n: o.files.length, name: o.files[0].name, type: o.files[0].type, size: o.files[0].size, more: Object.keys(o).join()});
	});
	await v.press("#b-pic");
	await pic(v);
	await v.shot("sheet-320");
	ok("c: 送る stands on the button", (await v.text("#pcGo")) === "送る");
	await v.press("#pcGo");
	const s = await v.p.evaluate(() => window.__shared);
	ok("c: one file goes to the sheet of the phone, and nothing beside it", s?.n === 1 && s.type === "image/png" && s.size > 20000 && s.name === "focusfamily-2026-12-23.png" && s.more === "files", s);
	/* a browser that says it can and then refuses (a rule of the place where the page stands): the file is saved, and the student reads so. A closed sheet is no fault and says nothing */
	const press = async name => {
		await v.p.evaluate(n => {
			navigator.share = () => Promise.reject(new DOMException("x", n));
			document.getElementById("toast").textContent = "";
		}, name);
		const file = v.p.waitForEvent("download", {timeout: 4000}).then(d => d.suggestedFilename(), () => "");
		await v.press("#pcGo");
		return [await file, await v.p.evaluate(() => /保存しました/.test(document.getElementById("toast").textContent))].join();
	};
	ok("c: a closed sheet is silent, a second tap while it is open too", (await press("AbortError")) === ",false" && (await press("InvalidStateError")) === ",false");
	const kept = await press("NotAllowedError");
	ok("c: a refused sheet: the file is saved instead, and it is said", kept === "focusfamily-2026-12-23.png,true", kept);
	ok("c: nothing wider than a narrow phone", await v.p.evaluate(() => document.querySelector("#pc").scrollWidth <= document.querySelector("#pc").clientWidth + 1));
	ok("c: no errors", !v.errs.length, v.errs);
	await v.ctx.close();
}
const session = v => v.js(`()=>{S.phase="focus";S.mode=25;S.start=Date.now()-26*60e3;S.seg=S.start;S.acc=0;S.pausedMs=0;finish(false);return 1}`);
if (on("d"))
	for (const [w, h] of [
		[320, 568],
		[390, 844]
	]) {
		const v = await flat(NOW, data(), w, h, "#room");
		await session(v);
		await v.card();
		const r = await v.p.evaluate(() => {
			const box = s => document.querySelector(s).getBoundingClientRect(),
				a = box("#rwPic"),
				hit = b => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top,
				words = [];
			for (const e of document.querySelectorAll("#reward .rhead :is(.rt,.rm b,.rm span,.rs,.rg),#reward .rbody>*,#rwX")) {
				const q = document.createRange();
				q.selectNodeContents(e);
				if (e.getClientRects().length && [...q.getClientRects()].some(b => b.width && hit(b))) words.push(e.className || e.id || e.tagName);
			}
			const m = box("#rwAgain"),
				c = box("#reward");
			return {words, w: a.width, h: a.height, main: m.bottom <= c.bottom && m.top > c.top && m.bottom < innerHeight, on: document.elementFromPoint(m.left + m.width / 2, m.top + m.height / 2)?.closest("button")?.id};
		});
		await v.shot(`card-${w}`);
		ok(`d: ${w}: the small button covers no word and is large enough for a finger`, !r.words.length && r.w >= 44 && r.h >= 44, r);
		ok(`d: ${w}: もう1回集中する is in sight`, r.main && r.on === "rwAgain", r);
		await v.tap("#rwPic");
		await pic(v);
		const s = await size(v);
		ok(`d: ${w}: it opens the picture of today`, /^今日/.test(s.alt) && s.w === 1080, s);
		await v.press("#pc .close");
		ok(`d: ${w}: the card is still there`, await v.has("#rwAgain"));
		ok(`d: ${w}: no errors`, !v.errs.length, v.errs);
		await v.ctx.close();
	}
if (on("d")) {
	/* from 3:40 to 4:06 on a Monday: the session belongs to the evening before, and so does its picture */
	const v = await flat("2026-12-21T03:40", data({}, []), 390, 844, "#room");
	await v.js(`()=>{start("m_start");loop();return 1}`);
	await wait(400);
	await v.to("2026-12-21T04:06");
	await v.js("()=>{finish(false);return 1}");
	await v.card();
	await v.tap("#rwPic");
	await pic(v).catch(() => {});
	const alt = await v.p.evaluate(() => document.querySelector("#pcPic img")?.alt || document.querySelector("#pcPic").innerText);
	ok("d: a session over four in the morning: its picture is the one of the day on which it began", /12月20日.*25分/.test(alt), alt);
	ok("d: no errors", !v.errs.length, v.errs);
	await v.ctx.close();
}
if (on("e") || on("f")) {
	const deep = await openLab(OUT, {glb: true}),
		room = async (w, h, o, more) => {
			const v = await deep(NOW, data(o), w, h, "?ff-test#room", more);
			await v.until(() => window.__ffDraw?.n > 2 && window.__in("typeof Map3D.photo") === "function" && !document.getElementById("loading"), null, 150000, "the room");
			/* somebody else sits here, too */
			await v.js(`()=>{const i=SEATS.findIndex((s,i)=>i!==P.seat&&!occ[i]&&!blocked.has(i)&&Math.hypot(s.x-SEATS[P.seat].x,s.z-SEATS[P.seat].z)<4);window.__i=i;occ[i]={id:"x1",name:"だれか",kind:"tab",phase:"focus",seat:i,since:Date.now()};Map3D.update();return i}`);
			await wait(1500);
			return v;
		};
	if (on("e")) {
		const v = await room(390, 844, {q: "high"});
		await v.js(`()=>{Map3D.setView("walk");return 1}`);
		await wait(1500);
		const cam = () => v.p.evaluate(() => window.__ff.Map3D.camAt().join()),
			was = await cam(),
			px = await v.p.evaluate(() => {
				const c = document.querySelector("#stage canvas,canvas");
				return [c.width, c.height].join();
			});
		const p = await v.p.evaluate(() => {
			const c = window.__ff.Map3D.photo(400, 400),
				d = c.getContext("2d").getImageData(0, 0, 400, 400).data,
				n = new Set();
			for (let i = 0; i < d.length; i += 404) n.add((d[i] >> 4) + "," + (d[i + 1] >> 4) + "," + (d[i + 2] >> 4));
			return {w: c.width, h: c.height, n: n.size};
		});
		ok("e: a picture from my seat, with something on it", p.w === 400 && p.h === 400 && p.n > 30, p);
		await wait(1200);
		ok("e: the view of the student is the one it was", (await cam()) === was && px === (await v.p.evaluate(() => [document.querySelector("#stage canvas,canvas").width, document.querySelector("#stage canvas,canvas").height].join())), [was, await cam(), px]);
		await v.js(`()=>{Map3D.setView("seat");return 1}`);
		await session(v);
		await v.card();
		await v.shot("card-3d");
		await v.tap("#rwPic");
		await pic(v);
		await keep(v, "day-tall");
		await v.shot("sheet-3d");
		await v.press("#pcForm [data-v='1']");
		await v.until(() => document.querySelector("#pcPic img")?.naturalWidth === 1200, null, 60000, "the wide form");
		await keep(v, "day-wide");
		await v.press("#pcOf [data-v=week]");
		await wait(400);
		await pic(v);
		await wait(1500);
		await keep(v, "week-wide");
		await v.press("#pc .close");
		await wait(1500);
		await v.shot("room-after");
		/* a day somewhere else: my figure before the drawn town */
		await v.p.evaluate(() => window.__in('Pic.wide=false;Pic.open("day","2026-12-22")'));
		await pic(v);
		await keep(v, "day-elsewhere");
		ok("e: no errors", !v.errs.length, v.errs);
		await v.ctx.close();
	}
	if (on("f")) {
		const v = await room(390, 844, {q: "high"}),
			state = () => v.p.evaluate(() => JSON.stringify(window.__in("({p:S.phase,s:S.start,g:S.seg,a:S.acc,m:S.mode,seat:P.seat,map:P.map})"))),
			seen = () =>
				v.p.evaluate(() => ({
					film: !document.getElementById("film").hidden,
					menu: getComputedStyle(document.getElementById("menu")).visibility,
					tags: [...document.querySelectorAll(".tag")].filter(e => !e.hidden && getComputedStyle(e).visibility !== "hidden").length,
					words: document.getElementById("film").innerText,
					cam: window.__ff.Map3D.camAt().join()
				}));
		await v.tap("#b-info");
		await v.press("#filmB");
		await wait(1200);
		let a = await seen();
		ok("f: その他 → さつえい: the menu, the buttons and the names are gone", a.film && a.menu === "hidden" && !a.tags && !/だれか|ひみつ/.test(a.words), a);
		ok("f: today's sum is large, the mark is small", /今日/.test(a.words) && /2時間5分/.test(a.words) && /Focusfamily/.test(a.words), a.words);
		await v.shot("film-idle");
		ok("f: the camera moves", await v.until(c => window.__ff.Map3D.camAt().join() !== c, a.cam, 15000).then(() => true, () => false));
		await v.p.touchscreen.tap(200, 500);
		await wait(800);
		a = await seen();
		ok("f: one tap ends it, and presses nothing else", !a.film && a.menu === "visible" && (await v.p.evaluate(() => !document.querySelector("dialog[open]") && document.getElementById("prof").hidden)), a);
		/* while the timer runs, after the buttons have gone by themselves */
		await v.js(`()=>{start("m_start");loop();window.setFold?.(true);return 1}`);
		await wait(5500);
		const was = await state();
		await v.js("()=>{Film.start();return 1}");
		await wait(5500);
		await v.shot("film-run");
		a = await seen();
		ok("f: while a session runs its clock is shown, with today's sum", /\d+:\d\d/.test(a.words) && /今日 2時間5分/.test(a.words), a.words);
		await v.p.touchscreen.tap(200, 500);
		await wait(800);
		a = await seen();
		ok("f: a tap ends it here, too; the timer did not notice", !a.film && (await state()) === was && /"p":"focus"/.test(was), [was, await state()]);
		await v.js("()=>{Film.start();return 1}");
		await wait(300);
		await v.p.keyboard.press("Escape");
		await wait(400);
		ok("f: Esc ends it", !(await seen()).film);
		await v.js("()=>{Film.start();return 1}");
		await session(v);
		await v.card();
		ok("f: the card at the end of a session comes first", !(await seen()).film);
		/* the phone takes the picture away (another app in front): the room is built anew, with everybody in it, and by then the film is over */
		await v.js(`()=>{$("reward").hidden=true;Film.start();return 1}`);
		await wait(800);
		const before = (await seen()).film;
		await v.js(`()=>{window.__late=[];const ext=GL3.r.getContext().getExtension("WEBGL_lose_context");ext.loseContext();const f=Film;window.__eye=setInterval(()=>{if(Map3D.film&&f.on&&!GL3.r.getContext().isContextLost())__late.push(1)},20);return 1}`);
		await v.until(() => !window.__in("Film.on"), null, 40000, "the end of the film").catch(() => {});
		await v.until(() => window.__in("!!Map3D.film&&buildReady"), null, 90000, "the new room").catch(() => {});
		await wait(600);
		ok("f: a room that is built anew ends it before anybody else can be seen", before && !(await seen()).film && !(await v.p.evaluate(() => (clearInterval(window.__eye), window.__late.length))), [before, await seen()]);
		ok("f: no errors", !v.errs.length, v.errs);
		await v.ctx.close();
		const r = await room(844, 390, {q: "high"}, {reduced: true, touch: true});
		await r.js("()=>{Film.start();return 1}");
		await wait(1500);
		const c = await r.p.evaluate(() => window.__ff.Map3D.camAt().join());
		await wait(2500);
		ok("f: with reduced motion the camera stands still", c === (await r.p.evaluate(() => window.__ff.Map3D.camAt().join())) && (await r.p.evaluate(() => !document.getElementById("film").hidden)));
		await r.shot("film-still");
		await r.ctx.close();
	}
}
console.log(fail ? `${fail} FAILED` : "all ok");
process.exit(fail ? 1 : 0);
