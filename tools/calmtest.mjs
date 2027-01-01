/* The calm focus view, with real taps, without a server:
   a  4 s after the start everything but one block is gone: 集中中, large digits, subject and to-do, a thin line; no message, no quest dot, the block lies clear of the chips
   b  a tap where 終わる would stand only brings the buttons back (nothing is pressed), they go again after 4 s; a second tap presses
   c  a key brings them back, a key on a button nobody sees presses nothing; Space still pauses
   d  「この部屋で◯人が集中中」 counts real people only and is not there when I am alone
   e  60 s without a touch: the last picture of the room, dark, with the time and the quiet line; nothing is drawn; the letters move every minute; the first tap only wakes; もっと暗く is black
   f  a pause keeps the buttons, the line under the time says what happens and it is read aloud, the bar goes on with 再開する
   g  the first three sessions say how to get the buttons back, the fourth does not
   h  reduced motion: the buttons go without a fade, and the picture does not glide
   node calmtest.mjs [390x844 …]   (ROOT=/other/checkout, CHROME=/path, OUT=/folder for the pictures) */
import fs from "fs";
import path from "path";
import {ROOT, serve, launch, visitor, meet, wait} from "./tap.mjs";
const OUT = process.env.OUT || path.join(ROOT, "tools", "shots", "calm");
fs.mkdirSync(OUT, {recursive: true});
const sizes = process.argv.slice(2).length ? process.argv.slice(2) : ["390x844", "320x568", "844x390", "1280x800"];
let bad = 0;
const ok = (n, c, x) => {
	if (!c) bad++;
	console.log(c ? "ok  " : "FAIL", n, c ? "" : JSON.stringify(x ?? ""));
};
const save = ([map, calmN]) => {
	if (!/^http/.test(location.protocol) || localStorage.getItem("focusfamily.v1.prefs")) return;
	const now = Date.now(),
		L = (k, v) => localStorage.setItem("focusfamily.v1." + k, JSON.stringify(v));
	L("prefs", {nick: "テスト", onboarded: true, helloD: "2999-12-31", avatar: {hair: 1, hc: 1, skin: 0}, city: false, map, seat: 20, hintN: 9, hints: {town: 3, room: 3, my: 3}, closetOpen: true, lp: true, q: "low", calmN, todo: {day: new Date(now).toISOString().slice(0, 10), items: [{t: "単語を50こ", done: false}]}});
	L("sessions", [{id: "s1", start: now - 864e5 - 36e5, end: now - 864e5, min: 60, subj: "", subjName: "英語", cat: "lang", memo: "", mode: 50, pauses: 0, map}]);
};
const srv = serve(),
	b = await launch();
for (const size of sizes) {
	const [w, h] = size.split("x").map(Number),
		wide = w >= 1024,
		v = await visitor(b, w, h, {init: save, arg: ["grand", 2], sw: "block", reduced: size === "320x568"}),
		p = v.p;
	const shot = n => p.screenshot({path: path.join(OUT, `${size}-${n}.png`)}),
		T = (n, c, x) => ok(`${size} ${n}`, c, x),
		phase = () => v.timer(),
		calm = () => p.evaluate(() => document.body.classList.contains("calm")),
		/* what can be seen on the 3D view, by name */
		seen = () =>
			p.evaluate(() => {
				const vis = e => {
					if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === "hidden") return false;
					for (let x = e; x; x = x.parentElement) if (+getComputedStyle(x).opacity < 0.05) return false;
					return true;
				};
				return ["#fview", "#menu", "#placeChip", "#b-chat", "#b-view", "#b-pause", "#b-end", "#b-sess", "#tags .tag:not([hidden]):not(.sign)", "#toast", "#hint", "#qDot", "#hudL", "#sleep"].filter(s => vis(document.querySelector(s))).join(" ");
			}),
		press = async (x, y) => (v.touch ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)),
		goCalm = () => v.until(() => document.body.classList.contains("calm"), null, 9000, "the buttons go");
	try {
		await p.goto(srv.url + "?ff-test");
		await v.until(() => !document.querySelector("#loading") && !!document.querySelector("#b-sess").getClientRects().length, null, 90000, "the room");
		await wait(1500);
		/* messages are looked for all the time */
		await p.evaluate(() => {
			window.__said = [];
			setInterval(() => { const e = document.querySelector("#toast"); if (!e.hidden) window.__said.push(e.textContent); }, 100);
		});
		/* the page itself notes when the block comes and when the buttons go: seen from outside a busy machine is late */
		await p.evaluate(() => {
			const w = (window.__when = {});
			new MutationObserver(() => {
				if (!document.querySelector("#fview").hidden) w.block ??= performance.now();
				if (document.body.classList.contains("calm")) w.calm ??= performance.now();
			}).observe(document.body, {attributes: true, subtree: true, attributeFilter: ["hidden", "class"]});
		});
		await v.tap("#m-go");
		await v.until(() => !document.querySelector("#fview").hidden, null, 9000, "the block");
		await wait(700);
		const s0 = await seen();
		T("a: at the start the buttons are there", /#menu/.test(s0) && /#b-pause/.test(s0) && /#b-end/.test(s0) && /#fview/.test(s0) && !/#hudL/.test(s0), s0);
		const end = await v.box("#b-end");
		T("a: buttons of 44 px, clear of the bar", end.h >= 44 && end.w >= 44 && !meet(end, await v.box("#menu")) && !meet(await v.box("#b-pause"), end), end);
		await shot("start");
		await goCalm();
		const dt = await p.evaluate(() => Math.round(window.__when.calm - window.__when.block));
		await wait(700);
		const s1 = await seen();
		T("a: after about 4 s only the block is left", s1 === "#fview" && dt > 3000 && dt < 7500, [s1, dt]);
		/* whoever sits here without a connection is a sample person, and says so in this view too. The picture of a session stands near to me: where nobody else is in it, my own eyes look at them */
		const read = () => p.evaluate(() => [[...document.querySelectorAll("#tags .tag:not([hidden])")].filter(e => e.style.visibility !== "hidden").map(e => e.className + e.textContent), getComputedStyle(document.getElementById("tags")).opacity, getComputedStyle(document.getElementById("tags")).visibility]);
		let signs = await read();
		if (!signs[0].length) {
			await p.evaluate(() => window.__ff.Map3D.setCam("eye"));
			await wait(1500);
			signs = await read();
			await shot("eye");
			await p.evaluate(() => window.__ff.Map3D.setCam("auto"));
			await wait(1500);
		}
		T("a: sample people keep the sign 見本", signs[0].length > 0 && signs[0].every(x => x === "tag smpl sign見本") && signs[1] === "1" && signs[2] === "visible", JSON.stringify(signs));
		await wait(2200);
		await shot("calm");
		const bl = await p.evaluate(() => {
			const q = s => { const r = document.querySelector(s).getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height}; },
				c = document.querySelector("#fvClock"),
				range = document.createRange();
			range.selectNodeContents(c);
			return {t: document.querySelector("#fview").innerText.replace(/\s+/g, " ").trim(), px: parseFloat(getComputedStyle(c).fontSize), clock: q("#fvClock"), lines: range.getClientRects().length, sub: q("#fvSub"), win: [...document.querySelectorAll("#fvBar .w-pass i")].map(e => { const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, h: r.height}; }), now: [...document.querySelectorAll("#fvBar .w-pass i")].map((e, i) => (e.classList.contains("now") ? i : "")).join(""), who: !document.querySelector("#fvWho").hidden, over: document.documentElement.scrollWidth > innerWidth};
		});
		T("a: 集中中, the time, the subject and the to-do", /集中中 24:\d\d .*英語・単語を50こ/.test(bl.t), bl.t);
		T("a: digits of 48 to 96 px in one line", bl.px >= 48 && bl.px <= 96 && bl.lines === 1 && !bl.over, bl);
		T("a: the windows of the session stand below the time, one for every five minutes", bl.win.length === 5 && bl.win.every(x => x.w >= 12 && x.h >= 16 && x.x >= 0 && x.x + x.w <= w && x.y >= bl.clock.y + bl.clock.h), bl.win);
		T("a: the first of them is the one that fills now", bl.now === "0", bl.now);
		if (wide) T("a: at the top centre", Math.abs(bl.clock.x + bl.clock.w / 2 - w / 2) < 8 && bl.clock.y < h / 4, bl.clock);
		T("g: how to get the buttons back", /ボタンが出ます/.test(bl.t), bl.t);
		T("d: alone: no line about others", !bl.who, bl.t);
		/* b: the tap (or the quick click of a mouse) that wakes presses nothing */
		await press(end.x + end.w / 2, end.y + end.h / 2);
		await wait(500);
		T("b: a tap where 終わる stands only brings the buttons back", !(await calm()) && (await phase()) === "focus" && (await v.text("#b-end")) === "終わる" && !(await p.evaluate(() => document.querySelector("#prof").getClientRects().length)), [await seen(), await phase(), await v.text("#b-end")]);
		await goCalm();
		T("b: and they go again", true);
		await press(w / 2, h * 0.6);
		await wait(400);
		T("b: a tap on the picture does the same and opens nothing", !(await calm()) && !(await p.evaluate(() => !document.querySelector("#prof").hidden)));
		await v.tap("#b-sess");
		await wait(700);
		T("b: やること opens the panel with the list of today", /単語を50こ/.test(await v.text("#hudL")) && !/#fview/.test(await seen()), await seen());
		await shot("panel");
		await wait(5000);
		T("b: an open panel stays", !(await calm()));
		await v.tap("#m-go");
		await wait(300);
		await v.tap("#m-log");
		await wait(5500);
		T("b: a page keeps its bar", !(await calm()) && /#menu/.test(await seen()), await seen());
		await v.tap("#m-go");
		await wait(300);
		/* c: keys */
		await goCalm();
		await p.keyboard.press("Tab");
		await wait(300);
		T("c: a key brings the buttons back", !(await calm()));
		await p.evaluate(() => document.querySelector("#b-end").focus());
		await goCalm();
		await p.keyboard.press("Enter");
		await wait(300);
		T("c: Enter on a button nobody sees only shows it", !(await calm()) && (await v.text("#b-end")) === "終わる" && (await phase()) === "focus", [await phase(), await v.text("#b-end")]);
		await p.evaluate(() => document.activeElement.blur());
		/* d: two real people and one on a break; the samples never count */
		const peer = await v.ctx.newPage();
		await peer.route("**/peer.html", r => r.fulfill({contentType: "text/html", body: "<p>"}));
		await peer.goto(srv.url + "peer.html");
		await p.bringToFront();
		await peer.evaluate(() => {
			const c = (window.c = new BroadcastChannel("focusfamily-grand-1")),
				say = () => [["a", 12, "focus"], ["b", 13, "focus"], ["c", 14, "break"]].forEach(([id, seat, phase]) => c.postMessage({id: "peer-" + id, name: "友" + id, color: "#7a2f3a", seat, solo: false, phase, task: "", since: phase === "focus" ? Date.now() - 6e5 : 0, cc: "", ts: Date.now()}));
			say();
			setInterval(say, 3000);
		});
		await v.until(() => /3人/.test(document.querySelector("#fvWho").textContent), null, 9000, "the line about the others").catch(() => {});
		T("d: real people who focus are counted, with me", (await v.text("#fvWho")) === "この部屋で3人が集中中", await v.text("#fvWho"));
		/* e: the dark picture */
		await goCalm();
		const was = await v.box("#fvClock");
		if (size === "390x844") {
			await v.until(() => !document.querySelector("#sleep").hidden, null, 75000, "the dark picture after a minute");
			T("e: the dark picture comes by itself after a minute", true);
		} else await p.evaluate(() => window.__ff.dim());
		await wait(1500);
		const n0 = await p.evaluate(() => window.__ffDraw.n);
		await wait(3000);
		const e1 = await p.evaluate(() => {
			const s = document.querySelector("#sleep"), r = document.querySelector("#sleepClock").getBoundingClientRect();
			return {n: window.__ffDraw.n, t: s.innerText.replace(/\s+/g, " ").trim(), y: r.y, bg: getComputedStyle(s).backgroundColor, say: s.getAttribute("aria-label")};
		});
		T("e: nothing is drawn any more", e1.n === n0, [n0, e1.n]);
		T("e: the time and the quiet line on it", /^集中中 2\d:\d\d この部屋で3人が集中中$/.test(e1.t) && !!e1.say, e1);
		T("e: the clock stays where it was (12 px at most)", Math.abs(e1.y - was.y) <= 13, [e1.y, was.y]);
		const pic = await p.screenshot({path: path.join(OUT, `${size}-dim.png`)});
		const light = await p.evaluate(async src => {
			const i = new Image();
			i.src = "data:image/png;base64," + src;
			await i.decode();
			const c = document.createElement("canvas");
			c.width = c.height = 64;
			const g = c.getContext("2d");
			g.drawImage(i, 0, i.height * 0.5, i.width, i.height * 0.5, 0, 0, 64, 64);
			const d = g.getImageData(0, 0, 64, 64).data,
				L = [];
			for (let k = 0; k < d.length; k += 4) L.push(d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11);
			return {mean: L.reduce((a, x) => a + x, 0) / L.length, max: Math.max(...L), min: Math.min(...L)};
		}, pic.toString("base64"));
		T("e: the picture of the room is still there, at low light", light.mean > 3 && light.mean < 60 && light.max - light.min > 15, light);
		const mv = await p.evaluate(() => { const R = Date.now, at = () => ["--dx", "--dy"].map(n => document.querySelector("#sleep").style.getPropertyValue(n)).join(" "), a = at(); Date.now = () => R() + 6e4; return new Promise(r => setTimeout(() => { const b = at(); /* both ways: a real minute may end meanwhile, and two minutes later one of them is the same again */ Date.now = R; r([a, b]); }, 1300)); });
		T("e: the letters move every minute", mv[0] !== mv[1], mv);
		await press(end.x + end.w / 2, end.y + end.h / 2);
		await wait(600);
		T("e: the first tap only wakes", !/#sleep/.test(await seen()) && /#b-end/.test(await seen()) && (await phase()) === "focus" && (await v.text("#b-end")) === "終わる", [await seen(), await phase()]);
		await p.evaluate(() => { const c = document.querySelector("#dark"); c.checked = true; c.dispatchEvent(new Event("change")); window.__ff.dim(); });
		await wait(1300);
		T("e: もっと暗く is black, with the time", await p.evaluate(() => getComputedStyle(document.querySelector("#sleep")).backgroundColor === "rgb(0, 0, 0)" && !!document.querySelector("#sleepClock").getClientRects().length));
		await shot("black");
		await press(w / 2, h / 2);
		await wait(400);
		const said = await p.evaluate(() => [...new Set(window.__said.splice(0))]);
		T("a: no message during all this", !said.length, said);
		T("a: no quest dot", !/#qDot/.test(await seen()));
		/* f: pause */
		await v.tap("#b-pause");
		await wait(1200);
		T("f: the pause is said", /一時停止中 .*5分をこえると/.test(await v.text("#fview")) && /一時停止/.test(await p.evaluate(() => document.querySelector("#live").textContent)));
		await wait(5000);
		const s2 = await seen(),
			orange = await p.evaluate(accent => [...document.querySelectorAll("#stage button,#menu button,#menu .ball")].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && getComputedStyle(e).backgroundColor === accent).map(e => e.closest("button").id), await p.evaluate(() => { const x = document.createElement("i"); x.style.color = "var(--lit)"; document.body.append(x); const c = getComputedStyle(x).color; x.remove(); return c; }));
		T("f: in a pause the buttons stay", /#menu/.test(s2) && /#b-end/.test(s2) && !(await calm()), s2);
		T("f: one strong button: 再開する in the bar", orange.join() === "m-go" && (await v.text("#m-go")) === "再開する", [orange, await v.text("#m-go")]);
		await shot("paused");
		await v.tap("#m-go");
		await wait(500);
		T("f: it goes on", (await phase()) === "focus");
		await v.until(() => +document.querySelector("#fvClock").textContent.split(":")[0] < 24, null, 75000, "a minute of study");
		await goCalm();
		/* the end */
		await press(w / 2, h * 0.6);
		/* within the first minute one press ends the session: only after that the button asks back, for four seconds. On a busy computer a second tap from outside may come later than that: so it is made inside the page, as soon as the button asks.
		   A click that comes with the first picture of the buttons only wakes (c): then nothing asks, and it is tapped again */
		let asks = false;
		for (let n = 0; n < 5 && !asks && (await phase()) === "focus"; n++) {
			await v.tap("#b-end");
			asks = await p.evaluate(async () => {
				const b = document.querySelector("#b-end"),
					armed = () => b.classList.contains("armed");
				for (let i = 0; i < 30 && !armed(); i++) await new Promise(r => setTimeout(r, 50));
				if (!armed()) return false;
				await new Promise(r => setTimeout(r, 450));
				b.click();
				return true;
			});
		}
		await wait(1200);
		T("b: a second tap ends", asks && (await phase()) !== "focus" && !/#fview/.test(await seen()), [asks, await phase(), await seen()]);
		T("no page errors", !v.errs.length, v.errs);
		if (size === "320x568") {
			/* g, h: the fourth session */
			await p.evaluate(() => { document.querySelector("#reward").hidden = true; });
			await wait(500);
			const glide = await p.evaluate(() => getComputedStyle(document.querySelector("#menu")).transitionDuration);
			T("h: reduced motion: no fade", /^0s/.test(glide), glide);
			await v.tap("#m-go");
			if ((await phase()) !== "focus") {
				await wait(600);
				await v.tap("#m-go");
			}
			await goCalm();
			T("g: the fourth session does not explain any more", !/ボタンが出ます/.test(await v.text("#fview")), await v.text("#fview"));
		}
		/* the settings */
		await p.evaluate(() => { document.querySelector("#reward").hidden = true; location.hash = "#prefs/screen"; });
		await wait(700);
		const row = () => p.evaluate(() => [document.querySelector("#dim").checked, !!document.querySelector("#darkRow").getClientRects().length]),
			r1 = await row();
		await p.evaluate(() => document.querySelector("#dim").click());
		const r2 = await row();
		T("e: もっと暗く is offered only while 画面を暗くする is on", r1.join() === "true,true" && r2.join() === "false,false", [r1, r2]);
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
