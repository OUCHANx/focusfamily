/* The one navigation of the app, with real taps on phones and a PC, without a server:
   a  the bottom bar with its five places stands on every page and in the town, every tap area is at least 44 px, one line of text, nothing sticks out; 「オフライン」 lies on nothing
   b  その他: three groups, every entry leads where it says, and the bar brings the student back
   c  the middle button by state: no seat → a seat in the last used room with the timer sheet; seated → starts; running → the time, opens and folds the controls, also from a page; paused → 再開する
   d  町: closes what is open, from a page back to the 3D view, in a room どこへ行く？, in the town the list of places with the town on top
   e  pages: one line of at most 60 px with back and title, no second navigation
   f  never two main (blue) buttons on one screen; what is chosen never looks like one
   g  PC: 72 px buttons with 14 px labels, 44 px chips, digits of 72 to 96 px at the top centre, friends as a column that lies on nothing
   h  the character creator says キャラクターを変える / これにする to somebody who has a character; reached from the closet and the settings
   i  a room before a session: one chip, chat and view at the top; 席 → 全体 → 歩く; the overview fills the free part; one way to stand up
   j  続きから in the town: last room, subject and length, running after one tap
   k  PC: Esc closes one thing with each press, what lies on top first, also from inside a field; not the Esc that ends a conversion into kanji
   node navtest.mjs [390x844 …]   (ROOT=/other/checkout, CHROME=/path, OUT=/folder for the pictures) */
import fs from "fs";
import path from "path";
import {ROOT, serve, launch, visitor, meet, wait} from "./tap.mjs";
const OUT = process.env.OUT || path.join(ROOT, "tools", "shots", "nav");
fs.mkdirSync(OUT, {recursive: true});
const sizes = process.argv.slice(2).length ? process.argv.slice(2) : ["390x844", "320x568", "844x390", "1280x800"];
let bad = 0;
const ok = (n, c, x) => {
	if (!c) bad++;
	console.log(c ? "ok  " : "FAIL", n, c ? "" : JSON.stringify(x ?? ""));
};
const save = () => {
	if (!/^http/.test(location.protocol) || localStorage.getItem("focusfamily.v1.prefs")) return;
	const now = Date.now(),
		d = 864e5,
		L = (k, v) => localStorage.setItem("focusfamily.v1." + k, JSON.stringify(v));
	L("prefs", {nick: "テスト", onboarded: true, helloD: "2999-12-31", avatar: {hair: 1, hc: 0, skin: 0}, city: true, map: "class", seat: -1, hintN: 9, hints: {town: 3, room: 3, my: 3}, closetOpen: true, lp: true, dim: false, q: "low", exams: [{id: "x", name: "共通テスト", date: new Date(now + 25 * d).toISOString().slice(0, 10)}]});
	L("sessions", [1, 2].map(k => ({id: "s" + k, start: now - k * d - 36e5, end: now - k * d, min: 60, subj: "", subjName: "英語", cat: "lang", memo: "", mode: 50, pauses: 0, map: "class"})));
	L("mycity", {items: [], inv: {}, akari: 300, coins: 0, seeded: true, starter: true, kkGift: true, nk: 40});
};
const srv = serve(),
	b = await launch();
for (const size of sizes) {
	const [w, h] = size.split("x").map(Number),
		v = await visitor(b, w, h, {init: save, sw: "block"}),
		p = v.p,
		wide = w >= 1024;
	const shot = n => p.screenshot({path: path.join(OUT, `${size}-${n}.png`)}),
		T = (n, c, x) => ok(`${size} ${n}`, c, x),
		seen = s => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden"; }, s),
		more = async k => { await v.tap("#b-info"); await wait(400); await p.evaluate(k => document.querySelector(`#drawer [data-go="${k}"]`).scrollIntoView({block: "center"}), k); await v.tap(`#drawer [data-go="${k}"]`); await wait(800); },
		close = async () => { await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close())); await wait(300); },
		phase = () => v.timer(),
		/* what stands open, the list of friends, one Esc (k) */
		up = () => p.evaluate(() => ["reward", "bcard", "places", "friends", "drawer", "chatP", "spkP", "prof"].filter(i => !document.getElementById(i).hidden).join()),
		list = async () => { await p.evaluate(() => document.querySelector("#b-friends").click()); await wait(500); },
		esc = async () => { await p.keyboard.press("Escape"); await wait(300); return up(); },
		/* the bar on this screen, and the main (yellow) buttons that can be seen */
		look = async (n, on) => {
			const r = await p.evaluate(() => {
				const m = document.querySelector("#menu"),
					q = e => { const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom}; },
					bs = [...m.querySelectorAll("button")],
					root = getComputedStyle(document.documentElement),
					rgb = c => { const x = document.createElement("i"); x.style.color = c; document.body.append(x); const y = getComputedStyle(x).color; x.remove(); return y; },
					accent = rgb(root.getPropertyValue("--lit").trim()),
					top = document.querySelector("dialog[open]"),
					vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== "hidden" && (!top || top.contains(e)); };
				return {
					bar: q(m), bs: bs.map(e => ({...q(e), t: e.innerText.trim(), one: [...e.querySelectorAll("b")].every(x => { const g = document.createRange(); g.selectNodeContents(x); return x.scrollWidth <= e.clientWidth && new Set([...g.getClientRects()].map(z => z.top | 0)).size <= 1; })})),
					on: bs.filter(e => e.classList.contains("on")).map(e => e.id),
					main: [...document.querySelectorAll("button,a,summary,[role=button]")].filter(e => vis(e) && !e.closest("#tags") && getComputedStyle(e).backgroundColor === accent).map(e => e.id || e.textContent.trim().slice(0, 20)),
					chosen: [...document.querySelectorAll("[aria-pressed=true],[aria-selected=true],[aria-checked=true]")].filter(e => vis(e) && e.getAttribute("role") !== "switch" && getComputedStyle(e).backgroundColor === accent).map(e => e.textContent.trim().slice(0, 20)),
					side: document.documentElement.scrollWidth > innerWidth
				};
			});
			T(`a: ${n}: the bar is whole and at the bottom`, r.bs.length === 5 && r.bar.x >= 0 && r.bar.r <= w && r.bar.b <= h && r.bar.b > h - 40 && !r.side, r.bar);
			T(`a: ${n}: five tap areas of 44 px, each name in one line`, r.bs.every(x => x.w >= 44 && x.h >= 44 && x.one), r.bs);
			if (on) T(`a: ${n}: shows where I am`, r.on.length === 1 && r.on[0] === on, r.on);
			T(`f: ${n}: at most one main button`, r.main.length <= 1, r.main);
			T(`f: ${n}: what is chosen does not look like a main button`, !r.chosen.length, r.chosen);
			await shot(n);
			return r;
		};
	/* 「オフライン」 beside a long row of points lies on no other chip and no button */
	const offline = async n => {
		const hit = await p.evaluate(async () => {
			const c = document.querySelector("#netChip"),
				w = document.querySelector("#wallet"),
				was = w.innerHTML,
				q = e => e.getBoundingClientRect(),
				still = ms => new Promise(r => setTimeout(r, ms));
			w.innerHTML = was.replace("300", "123,456");
			c.hidden = false;
			dispatchEvent(new Event("resize"));
			await still(400);
			const a = q(c),
				on = [...document.querySelectorAll("#stage .hud :is(.chip,.round)")]
					.filter(e => e !== c && e.getClientRects().length)
					.filter(e => { const r = q(e); return r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top; })
					.map(e => e.id);
			/* on a narrow phone the crossed cloud alone, with its name for a reader */
			if (a.width < 44 || !/オフライン/.test(c.textContent + c.getAttribute("aria-label")) || a.left < 0 || a.right > innerWidth) on.push("not whole");
			c.hidden = true;
			w.innerHTML = was;
			dispatchEvent(new Event("resize"));
			await still(300);
			return on;
		});
		T(`a: ${n}: 「オフライン」 lies on nothing`, !hit.length, hit);
	};
	try {
		await p.goto(srv.url + "?ff-test");
		await v.until(() => !document.querySelector("#loading") && [...document.querySelectorAll(".tag")].some(t => !t.hidden), null, 90000, "the town");
		await wait(1500);
		await close();
		const t0 = await look("town", "m-town");
		T("a: 町 記録 はじめる 友だち その他", t0.bs.map(x => x.t).join() === "町,記録,はじめる,友だち,その他", t0.bs.map(x => x.t));
		await offline("town");
		/* the narrowest phones: in the sheet of places, one tap away */
		T("d: the days until the exam stand on the chip of the town", w < 375 || /あと\d+日/.test(await v.text("#placeChip")), await v.text("#placeChip"));
		/* d: the list of places */
		await v.tap("#m-town");
		await wait(500);
		T("d: 町 in the town opens the places, the town on top", /いまの町/.test(await v.text("#places")) && /入れる場所/.test(await v.text("#places")) && /あと\d+日/.test(await v.text("#places")), (await v.text("#places")).slice(0, 80));
		await look("places", "m-town");
		await v.tap("#m-town");
		await wait(300);
		T("d: and closes them", !(await seen("#places")));
		/* b: その他 */
		await v.tap("#b-info");
		await wait(500);
		await look("more", "b-info");
		const g = await p.evaluate(() => ({h: [...document.querySelectorAll("#drawer h2")].map(e => e.textContent), n: [...document.querySelectorAll("#drawer [data-go]")].map(e => (e.querySelector("b") || e).innerText.trim())}));
		T("b: three groups", g.h.join() === "あなたの町,勉強,アプリ" && g.n.join() === "マイホーム,クローゼット,ストア,クエスト,受験・テスト,カレンダー,物語,設定,音楽,使い方,さつえい,感想を送る", g);
		await v.tap("#b-info");
		await wait(300);
		T("b: a second tap closes it", !(await seen("#drawer")));
		for (const [k, id, t] of [["store", "shop", /家具/], ["closet", "shop", /クローゼット/], ["quest", "quests", /クエスト/], ["help", "howto", /はじめる/], ["fb", "fb", /感想/]]) {
			await more(k);
			const d = await p.evaluate(() => document.querySelector("dialog[open]")?.id),
				x = d ? await v.text("#" + d) : "";
			T(`b: ${k}`, (d === id || !!d) && t.test(x), [d, x.slice(0, 60)]);
			await close();
		}
		await more("cal");
		T("b: カレンダー is the month in 記録", await p.evaluate(() => location.hash === "#log") && /年\d+月/.test(await v.text("#calMon")), await v.text("#calMon"));
		await p.evaluate(() => (location.hash = "#room"));
		await wait(400);
		await more("music");
		T("b: 音楽 opens the music", await seen("#spkP"));
		await p.evaluate(() => (document.querySelector("#spkP").hidden = true));
		/* e: the pages */
		for (const [k, t] of [["#exam", "受験・テスト"], ["#story", "物語"], ["#prefs", "設定"], ["#log", "記録"]]) {
			if (k === "#log") {
				await v.tap("#m-log");
				await wait(700);
			} else await more(k);
			await p.evaluate(() => scrollTo(0, 0));
			await wait(300);
			await look("page-" + k.slice(1), k === "#log" ? "m-log" : "b-info");
			const hd = await p.evaluate(() => { const e = document.querySelector("#hd"), r = e.getBoundingClientRect(); return {h: r.height, t: document.querySelector("#hdT").textContent, back: document.querySelector("#hdBack").getAttribute("aria-label"), nav: [...document.querySelectorAll("nav")].filter(x => x.getClientRects().length && x.id !== "menu" && x.id !== "setNav" && !x.closest(".pagelinks")).length}; });
			T(`e: ${k}: one line with back and title, no second navigation`, hd.h <= 60 && hd.t === t && !!hd.back && !hd.nav, hd);
			/* the end of the page can be scrolled clear of the bar */
			const end = await p.evaluate(async () => { scrollTo(0, 1e6); await new Promise(r => setTimeout(r, 300)); const l = [...document.querySelectorAll("main .view:not([hidden]) :is(button,input,select,a)")]
				.filter(e => e.checkVisibility() && e.getClientRects().length).pop(); return l ? l.getBoundingClientRect().bottom - document.querySelector("#menu").getBoundingClientRect().top : -1; });
			T(`e: ${k}: the last button comes free of the bar`, end <= 0, end);
		}
		await v.tap("#b-friends");
		await wait(600);
		T("b: 友だち opens on a page too", await seen("#friends"));
		await v.tap("#b-friends");
		await v.tap("#hdBack");
		await wait(700);
		T("e: back returns to the 3D view", (await seen("#stage")) && !(await seen("#hd")));
		/* friends */
		await v.tap("#b-friends");
		await wait(wide ? 1500 : 600);
		const fr = await look("friends", "b-friends");
		if (wide) {
			const [f, m, s] = [await v.box("#friends"), await v.box("#menu"), await v.box("#stage")];
			T("g: the friends are a column of their own", !meet(f, m) && !meet(f, s) && f.h > h - 60, [f, m, s]);
			await more("quest");
			await close();
			T("g: and stay while other things open", await seen("#friends"));
			T("g: the buttons of the bar are 72 px wide and 48 px high or more, the labels 12 px or more", fr.bs.every(x => x.w >= 71.5 && x.h >= 47.5) && (await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#m-log b")).fontSize))) >= 12, fr.bs);
			const ch = await p.evaluate(() => [...document.querySelectorAll(".stage .chip")].filter(e => e.getClientRects().length).map(e => [e.id, e.getBoundingClientRect().height]));
			T("g: chips of 44 px", ch.length > 1 && ch.every(x => x[1] >= 43.5), ch);
		}
		await v.tap("#b-friends");
		await wait(700);
		/* c: from the town to a running session */
		await v.tap("#m-go");
		await v.until(() => !document.querySelector("#hudL").hidden && document.querySelector("#b-start").getClientRects().length && !document.querySelector("#travel").offsetParent, null, 120000, "seat and timer sheet");
		await wait(1500);
		let pr = await p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")));
		T("c: はじめる takes a seat in the last used room and opens the timer", pr.map === "class" && !pr.city && pr.seat >= 0 && (await phase()) !== "focus", [pr.map, pr.city, pr.seat]);
		await look("sheet", "m-town");
		await v.tap("#b-setBack");
		await wait(700);
		await look("seated", "m-town");
		T("c: seated: what will start stands above", /25分.*変える/.test((await v.text("#b-sess")).replace(/\s/g, "")), await v.text("#sessBar"));
		/* i: the room before a session */
		{
			const top = await p.evaluate(() => [...document.querySelectorAll("#stage .hud :is(.chip,.round)")].filter(e => e.getClientRects().length && e.id !== "netChip").map(e => e.id)),
				chip = await p.evaluate(() => { const c = document.querySelector("#placeChip"); return {t: c.innerText, cut: [...c.querySelectorAll("b,small")].some(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)}; }),
				up = await p.evaluate(() => [...document.querySelectorAll("#stage button")].filter(e => /席を立つ|町へ出る|戻る/.test(e.innerText + e.getAttribute("aria-label")) && e.getClientRects().length && getComputedStyle(e).visibility !== "hidden").length);
			T("i: at the top one chip, the chat and the view, no points", top.join() === "placeChip,b-chat,b-view", top);
			T("i: the chip shows the room, without a connection no number of people, nothing cut", !chip.cut && /放課後の教室$/.test(chip.t.trim()) && !/人/.test(chip.t), chip);
			T("i: no way out twice on the screen", !up, up);
			await offline("room");
			const views = [];
			for (let k = 0; k < 4; k++) {
				views.push(await p.evaluate(() => [document.querySelector("#b-view").dataset.v, window.__ff.Map3D.eyeOn].join()));
				if (k === 1) {
					/* 全体: the corners of the room lie in the free part of the screen, and it is used */
					await wait(900);
					const r = await p.evaluate(() => window.__ff.Map3D.planBox());
					T("i: 全体 fills the free part of the screen", r.x0 >= -4 && r.x1 <= r.w + 4 && r.y0 >= r.top - 8 && r.y1 <= r.end + 8 && ((r.x1 - r.x0) / r.w > 0.78 || (r.y1 - r.y0) / (r.end - r.top) > 0.78), r);
					await look("overview", "m-town");
				}
				if (k < 3) await v.tap("#b-view");
				await wait(300);
			}
			T("i: 視点: 席, 全体, 歩く and again", views.join(" ") === "seat,true all,false walk,false seat,true", views);
			await v.tap("#b-sess");
			await wait(500);
			await p.evaluate(() => document.querySelector("#b-leave").scrollIntoView({block: "center"}));
			T("i: 席を立つ stands in the timer sheet", (await seen("#b-leave")) && /席を立つ/.test(await v.text("#b-leave")));
			T("i: so does the music", await seen("#b-snd"));
			await v.tap("#b-setBack");
			await wait(400);
		}
		await v.tap("#b-info");
		await wait(400);
		T("c: an open sheet has the room of that row", !(await seen("#sessBar")) && (await seen("#drawer")));
		await v.tap("#m-town");
		await wait(300);
		T("d: 町 closes an open sheet first", !(await seen("#drawer")) && !(await seen("#bcard")));
		await v.tap("#m-town");
		await wait(500);
		T("d: 町 on a seat asks where to go", /どこへ行く/.test(await v.text("#bcard")), await v.text("#bcard"));
		await look("where");
		await v.tap("#bcard .x");
		if (wide) {
			/* the chat cannot be seen while a card stands */
			await v.tap("#b-chat");
			await wait(400);
			await v.tap("#m-town");
			await wait(500);
			const room = [await up(), await esc(), await esc()];
			T("k: the card goes before the chat that waits under it", room.join("|") === "bcard,chatP|chatP|", room);
			/* a profile lies on the column of the friends. Closed it stays closed, also when the people are drawn again */
			await list();
			await p.evaluate(() => window.__ff.select(JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).seat));
			await wait(400);
			const prof = [await up(), await esc(), await esc()];
			for (let k = 0; k < 2; k++) {
				await p.evaluate(() => document.querySelector("#b-solo").click());
				await wait(300);
			}
			T("k: a profile goes before the column of the friends, and does not come back by itself", prof.join("|") === "friends,prof|friends|" && !(await up()), [...prof, await up()]);
			/* on a page the list of friends is a column */
			await v.tap("#m-log");
			await wait(700);
			await list();
			await v.tap("#b-info");
			await wait(400);
			const page = [await up(), await esc(), await esc()];
			T("k: その他 goes before the column of the friends", page.join("|") === "friends,drawer|friends|", page);
			await v.tap("#hdBack");
			await wait(700);
		}
		await v.tap("#m-go");
		await wait(1500);
		T("c: seated: one tap starts", (await phase()) === "focus", await phase());
		/* while a session runs the buttons go 4 s after the last touch (calmtest.mjs); a key brings them back */
		const back = () => p.keyboard.press("Shift");
		await back();
		const run = await look("running", "m-town"),
			go = run.bs[2].t.replace(/\s/g, "");
		T("c: running: the middle shows the time", /残り時間\d\d:\d\d/.test(go) && !run.main.length, [go, run.main]);
		if (wide) {
			const c = await p.evaluate(() => { const e = document.querySelector("#fvClock"), r = e.getBoundingClientRect(); return {f: parseFloat(getComputedStyle(e).fontSize), mid: r.x + r.width / 2, y: r.y}; });
			T("g: large digits at the top centre", c.f >= 72 && c.f <= 96 && Math.abs(c.mid - w / 2) < 12 && c.y < h / 4, c);
		}
		await back();
		T("c: 一時停止, 終わる and やること stand above the bar", (await seen("#b-pause")) && (await seen("#b-end")) && (await v.text("#b-sess")) === "やること" && !(await seen("#hudL")), await v.text("#sessBar"));
		await v.tap("#m-go");
		await wait(800);
		T("c: a tap on the time opens the panel, with the same two buttons", (await seen("#hudL")) && (await seen("#b-pause")) && (await seen("#b-end")));
		await look("controls", "m-town");
		await v.tap("#m-go");
		await wait(800);
		T("c: the next folds it", !(await seen("#hudL")) && (await seen("#fview")));
		await back();
		await v.tap("#m-log");
		await wait(700);
		T("c: the time goes on in the bar of a page", /\d\d:\d\d/.test(await v.text("#m-go")));
		await v.tap("#m-go");
		await wait(1000);
		T("c: from a page the tap leads back to the room and its buttons", (await seen("#stage")) && (await seen("#b-end")) && (await seen("#fview")));
		await back();
		await v.tap("#b-pause");
		await wait(700);
		const pa = await look("paused", "m-town");
		T("c: paused: 再開する, and 終わる and やること above the bar", pa.bs[2].t === "再開する" && (await seen("#b-end")) && (await v.text("#b-sess")) === "やること", [pa.bs[2].t, await v.text("#sessBar")]);
		await v.tap("#m-go");
		await wait(700);
		T("c: it goes on", (await phase()) === "focus", await phase());
		await p.evaluate(() => window.setFold(false));
		await wait(500);
		await v.tap("#b-end");
		await wait(900);
		await p.evaluate(() => (document.querySelector("#reward").hidden = true));
		/* h: the character */
		await more("closet");
		await look("closet");
		await p.evaluate(() => document.querySelector("#shop [data-cc]").scrollIntoView({block: "center"}));
		await v.tap("#shop [data-cc]");
		await v.until(() => document.querySelector("#cc").open, null, 8000, "the creator");
		await wait(1200);
		T("h: the creator speaks of changing", (await v.text("#ccT")) === "キャラクターを変える" && (await v.text("#ccOk")) === "これにする", [await v.text("#ccT"), await v.text("#ccOk")]);
		await look("creator");
		await p.evaluate(() => document.querySelector("#ccOk").scrollIntoView({block: "center"}));
		await v.tap("#ccOk");
		await wait(900);
		await close();
		await more("#prefs");
		await v.tap("#setMe");
		await wait(400);
		await v.p.evaluate(() => document.querySelector("#b-cc").scrollIntoView({block: "center"}));
		await v.tap("#b-cc");
		await wait(900);
		T("h: also from the settings", await p.evaluate(() => document.querySelector("#cc").open));
		await close();
		/* my home */
		await more("home");
		await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).mine === true && !document.querySelector("#travel").offsetParent, null, 60000, "my home");
		await wait(1500);
		await close();
		await look("home", "m-town");
		await v.tap("#m-town");
		await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).city === true, null, 60000, "the town again");
		T("d: 町 leads out of my home", true);
		/* j: 続きから: from opening the app to a running timer in one tap */
		await v.until(() => !document.querySelector("#loading") && [...document.querySelectorAll(".tag")].some(t => !t.hidden), null, 90000, "the town stands");
		await wait(800);
		await close();
		const last = await v.text("#b-cont"),
			mini = await v.box("#mini"),
			n1 = v.taps;
		T("j: the town offers the last room, subject and length", /(?:つづき|続き)から 放課後の教室\s*英語[・\s]*25分/.test(last), last);
		T("j: the row lies on nothing", !meet(await v.box("#sessBar"), mini) && !meet(await v.box("#sessBar"), await v.box("#menu")), [await v.box("#sessBar"), mini]);
		await look("town-again", "m-town");
		if (wide) {
			await list();
			await p.evaluate(() => [...document.querySelectorAll("#tags .tag")].find(t => !t.hidden).click());
			await wait(500);
			const seen = [await up(), await esc(), await esc()];
			T("k: Esc closes one thing with each press, the card first", seen.join("|") === "bcard,friends|friends|", seen);
			await list();
			/* a field of its own: without a connection the list has none */
			await p.evaluate(() => document.querySelector("#friends").appendChild(document.createElement("input")).focus());
			await p.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent("keydown", {key: "Escape", bubbles: true, isComposing: true})));
			const still = await up();
			T("k: from inside a field, too, but not while a word is being converted", still === "friends" && (await esc()) === "", [still, await up()]);
		}
		await v.tap("#b-cont");
		await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase === "focus" && !document.querySelector("#travel").offsetParent, null, 90000, "running");
		pr = await p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")));
		T("j: one tap: seated in the last room, running", v.taps - n1 === 1 && pr.map === "class" && pr.seat >= 0, [v.taps - n1, pr.map, pr.seat]);
		T("no page errors", !v.errs.length, v.errs);
	} catch (e) {
		await shot("FAILED").catch(() => {});
		T("walk", false, e.message);
	}
	await v.ctx.close();
}
await b.close();
srv.close();
console.log(bad ? `\n${bad} check(s) FAILED` : "\nall checks passed");
process.exit(bad ? 1 : 0);
