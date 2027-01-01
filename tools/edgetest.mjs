/* The corners of the bar, the calm view and the sheets, with real taps and keys, without a server:
   a  the card of chapter 1: text and both buttons on the screen, also on a phone held sideways
   b  やること opens the panel with the list and its field in sight
   c  Tab through 設定, 受験・テスト and 記録: the focused thing never lies under the bar or the header
   d  the character card: the text of the first button stays inside its rim
   e  a running session keeps its picture when a panel or a page was open, and no button is written anew with every second
   f  the name of the middle button holds what stands on it: 残り時間 and the time
   g  no old message in a running session: neither 座りました after 続きから nor 一時停止中 after 再開する, and the pause is said once
   h  マイホーム: 席を立つ and 立つ ask before a running session ends
   i  the day of the exam: no 「まで、あと」, nothing cut
   j  a used pause leaves no dead button above the bar; a break has one way on there; the panel has both
   k  targets of 44 px in the panel, on the cards and on a PC
   l  the card of another person never stands over the clock of a session
   m  the sign of my home on the smallest phones: the word before the first あかり, the drawn house beside the number
   n  a long list ends above a message, and has its height again when the message stood somewhere else in between
   o  a mouse that slips a little on a picture or on a link still clicks, and so does one under which the picture is exchanged; a mouse that rests on a sign is told its name
   p  a list that is drawn anew, because somebody came or went or after an own press, keeps the place of the keyboard
   q  after a click with the mouse the space bar belongs to the timer, as it is said under はじめる; a button that the keyboard has gone to keeps it
   node edgetest.mjs [parts, for example a,c] [390x664 …]   (ROOT=/other/checkout, CHROME=/path, OUT=/folder for the pictures) */
import fs from "fs";
import path from "path";
import {ROOT, serve, launch, visitor, wait} from "./tap.mjs";
import {site} from "./lib/app.mjs";
const OUT = process.env.OUT || path.join(ROOT, "tools", "shots", "edge"),
	args = process.argv.slice(2),
	only = args.filter(x => !/^\d+x\d+$/.test(x)).join().split(",").filter(Boolean),
	mine = args.filter(x => /^\d+x\d+$/.test(x));
fs.mkdirSync(OUT, {recursive: true});
let bad = 0;
const ok = (n, c, x) => {
	if (!c) bad++;
	console.log(c ? "ok  " : "FAIL", n, c ? "" : JSON.stringify(x ?? ""));
};
const save = ([prefs, extra]) => {
	if (!/^http/.test(location.protocol) || localStorage.getItem("focusfamily.v1.prefs")) return;
	const now = Date.now(),
		L = (k, v) => localStorage.setItem("focusfamily.v1." + k, JSON.stringify(v));
	L("prefs", {nick: "テスト", onboarded: true, avatar: {hair: 1, hc: 1, skin: 0}, city: false, map: "class", seat: 18, lastRoom: "class", hintN: 9, hints: {town: 3, room: 3, my: 3}, closetOpen: true, lp: true, q: "low", dim: false, calmN: 3, ...prefs});
	L("sessions", [1, 2].map(k => ({id: "s" + k, start: now - k * 864e5 - 36e5, end: now - k * 864e5, min: 60, subj: "", subjName: "英語", cat: "lang", memo: "", mode: 50, pauses: 0, map: "class"})));
	for (const k in extra) L(k, extra[k]);
};
/* a session that has been running for some minutes */
const run = (min, o) => {
	const n = Date.now(),
		t = n - min * 6e4;
	return {timer: {phase: "focus", mode: 50, custom: 50, subj: "", subjName: "英語", cat: "lang", memo: "", start: t, acc: 0, seg: t, pauses: 0, pausedMs: 0, leaves: 0, hb: n, ...o}, hudMin: true};
};
const srv = serve(),
	b = await launch(),
	/* the same with a door to the inside (window.__in): for what only other people could do */
	open = only.length && !/[pq]/.test(only) ? null : site({inside: true}),
	exams = [{id: "x", name: "共通テスト", date: new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10)}];
const part = async (k, sizes, prefs, extra, f) => {
	if (only.length && !only.includes(k)) return;
	for (const size of mine.length ? mine : sizes) {
		const [w, h] = size.split("x").map(Number),
			v = await visitor(b, w, h, {init: prefs && save, arg: [prefs, extra], sw: "block"}),
			p = v.p,
			T = (n, c, x) => ok(`${k} ${size}: ${n}`, c, x),
			shot = n => p.screenshot({path: path.join(OUT, `${k}-${size}-${n}.png`)});
		try {
			await p.goto((/[pq]/.test(k) ? open.url : srv.url) + "?ff-test");
			if (prefs) {
				await v.until(() => !document.querySelector("#loading") && !document.querySelector("#travel").offsetParent, null, 90000, "the 3D view");
				await wait(1500);
			}
			await f({v, p, T, shot, w, h, phase: () => v.timer(), wakeUp: () => p.keyboard.press("Shift")});
			T("no page errors", !v.errs.length, v.errs);
		} catch (e) {
			await shot("FAILED").catch(() => {});
			T("walk", false, e.message);
		}
		await v.ctx.close();
	}
};
/* is the whole thing on the screen, and is it itself that lies there? */
const whole = (p, sel) =>
	p.evaluate(s => {
		const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length),
			r = e?.getBoundingClientRect();
		if (!r) return "not there";
		if (r.top < 0 || r.left < 0 || r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5) return `outside ${r.top | 0}..${r.bottom | 0}`;
		for (const y of [r.top + 6, r.top + r.height / 2, r.bottom - 6]) {
			const t = document.elementFromPoint(r.left + r.width / 2, y);
			if (t !== e && !e.contains(t)) return `at ${y | 0} lies ${t?.id || t?.className || t?.tagName}`;
		}
		return "";
	}, sel);
/* what tears out of its button or is cut off inside a box */
const spill = (p, sel) =>
	p.evaluate(s =>
		[...document.querySelectorAll(s)].filter(e => e.getClientRects().length).filter(e => {
			const g = document.createRange(),
				r = e.getBoundingClientRect();
			g.selectNodeContents(e);
			return [...g.getClientRects()].some(q => q.width && (q.left < r.left + 4 || q.right > r.right - 4));
		}).map(e => e.id || e.textContent.trim().slice(0, 20)), sel);

await part("a", ["844x390", "667x375", "320x568", "390x664"], {ch1: 1}, {}, async ({v, p, T, shot}) => {
	await v.until(() => document.querySelector("#bcard.ch1:not([hidden])"), null, 20000, "the card of chapter 1");
	await wait(500);
	for (const s of ["#bcard h3", "#bcard h3 + p", "#bcard [data-w=read]", "#bcard [data-w=later]", "#bcard .x"]) T(s + " is in sight", !(await whole(p, s)), await whole(p, s));
	await shot("chapter");
	await v.tap("#bcard [data-w=read]");
	T("読む opens the story", await p.evaluate(() => !!document.querySelector("dialog[open]")));
});
await part("b", ["390x664", "320x568", "844x390", "1280x800", "390x844"], {todo: {day: "", items: []}}, run(3), async ({v, p, T, shot, wakeUp, h}) => {
	const list = async n => {
		await wakeUp();
		await v.tap("#b-sess");
		await wait(700);
		/* on a phone held sideways the head of the list makes room for its rows */
		for (const s of [...(h < 500 && n === "two" ? [] : ["#todoHud h2"]), "#todoHud .td-in input", "#todoHud .td-in .btn"]) T(`${n}: ${s} is in sight`, !(await whole(p, s)), await whole(p, s));
		await shot(n);
	};
	await list("empty");
	for (const x of ["英単語", "漢字"]) {
		await p.evaluate(() => document.querySelector("#todoHud .td-in input").focus());
		await p.keyboard.type(x);
		await p.keyboard.press("Enter");
		await wait(300);
	}
	await v.tap("#m-go");
	await wait(500);
	await list("two");
	T("the first thing of the list too", !(await whole(p, "#todoHud .td label")), await whole(p, "#todoHud .td label"));
	T("たたむ lies on nothing", (await p.evaluate(() => { const b = document.querySelector("#b-fold"), a = b.getBoundingClientRect(); return document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2) === b; })));
});
await part("c", ["390x664", "320x568", "844x390", "1280x800"], {city: true, exams: [{id: "x", name: "共通テスト", date: "2027-01-16"}]}, {}, async ({p, T, shot}) => {
	for (const pg of ["prefs", "exam", "log"]) {
		await p.evaluate(x => (location.hash = x), "#" + pg);
		await wait(700);
		for (const key of ["Tab", "Shift+Tab"]) {
			const hid = [];
			let n = 0;
			for (let i = 0; i < 90; i++) {
				await p.keyboard.press(key);
				const x = await p.evaluate(() => {
					const e = document.activeElement;
					if (!e?.closest("main")) return null;
					const r = (e.type === "file" ? e.closest("label") || e : e).getBoundingClientRect(),
						m = document.querySelector("#menu").getBoundingClientRect(),
						d = document.querySelector("#hd").getBoundingClientRect(),
						/* WCAG 2.4.11 asks that it is not hidden entirely; here its middle must be free */
						y = r.top + Math.min(r.height, m.top - d.bottom) / 2;
					return {n: e.id || e.textContent.trim().slice(0, 16) || e.tagName, bad: y > m.top || y < d.bottom};
				});
				if (x) n++;
				if (x?.bad) hid.push(x.n);
			}
			if (hid.length) await shot(pg);
			T(`${pg}, ${key}: ${n} stops, none under the bar or the header`, n > 2 && !hid.length, hid);
		}
	}
});
await part("d", ["320x568", "360x640", "390x664"], null, null, async ({v, p, T, shot}) => {
	await v.until(() => document.querySelector("#cc")?.open, null, 60000, "the character card");
	await wait(1200);
	const s = await spill(p, "#cc .acts :is(.btn,.link)");
	T("the text of both buttons stays inside", !s.length, s);
	T("both are in sight", !(await whole(p, "#ccOk")) && !(await whole(p, "#ccLater")), [await whole(p, "#ccOk"), await whole(p, "#ccLater")]);
	await shot("card");
});
await part("e", ["1280x800", "390x844"], {}, run(3), async ({v, p, T, shot, wakeUp}) => {
	const calm = () => v.until(() => document.body.classList.contains("calm"), null, 15000, "calm"),
		cam = () => p.evaluate(() => window.__ff.Map3D.camAt());
	await calm();
	/* a mouse click is lost when what it was pressed on is written anew before it is let go: that must not happen with every second */
	const anew = await p.evaluate(async () => {
		let n = 0;
		const o = new MutationObserver(l => (n += l.filter(m => m.target.closest("button,a") && [...m.removedNodes].some(x => x.nodeType === 1)).length));
		o.observe(document.body, {childList: true, subtree: true});
		await new Promise(r => setTimeout(r, 4000));
		o.disconnect();
		return n;
	});
	T("no button is written anew with every second", anew < 3, anew);
	const c0 = await cam();
	await shot("1");
	/* the people around me change while the panel or the page is open */
	for (const [n, open, back] of [["panel", "#b-sess", "#m-go"], ["page", "#m-log", "#hdBack"], ["panel", "#b-sess", "#m-go"]]) {
		await wakeUp();
		await v.tap(open);
		await wait(900);
		await p.evaluate(() => window.__ff.Map3D.stir());
		await v.tap(back);
		await calm();
		await wait(3000);
		const c = await cam();
		T(`the same picture after a ${n}`, c.every((x, i) => Math.abs(x - c0[i]) < 0.02), [c0, c]);
	}
	await shot("2");
});
await part("f", ["390x664"], {}, run(3), async ({v, p, T, wakeUp}) => {
	await wakeUp();
	const ax = async () => (await p.locator("#menu").ariaSnapshot()).split("\n").find(x => /残り時間|つづける|再開/.test(x)) || "";
	T("残り時間 and the time are the name", /残り時間 4\d:\d\d/.test(await ax()), await ax());
	T("what a press does is said after it", await p.evaluate(() => /やること/.test(document.getElementById(document.querySelector("#m-go").getAttribute("aria-describedby"))?.textContent)));
	await v.tap("#m-log");
	await wait(600);
	T("on a page too", /残り時間 4\d:\d\d/.test(await ax()), await ax());
	await v.tap("#hdBack");
	await wakeUp();
	await v.tap("#b-pause");
	await wait(400);
	T("paused: 再開する", /再開する/.test(await ax()) && !(await p.evaluate(() => document.querySelector("#m-go").hasAttribute("aria-describedby"))), await ax());
});
await part("g", ["390x664", "1280x800"], {city: true, seat: -1}, {}, async ({v, p, T, shot, phase, wakeUp}) => {
	await v.tap("#b-cont");
	await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase === "focus" && !document.querySelector("#travel").offsetParent, null, 90000, "running");
	await wait(250);
	const said = () => p.evaluate(() => (document.querySelector("#toast").hidden ? "" : document.querySelector("#toast").textContent));
	T("続きから: no 座りました over the running session", !(await said()), await said());
	await wakeUp();
	await v.tap("#b-pause");
	await wait(700);
	T("the pause is said once, under the time", !(await said()) && /5分をこえると/.test(await v.text("#fvSub")), [await said(), await v.text("#fvSub")]);
	await shot("paused");
	await v.tap("#m-go");
	await wait(700);
	T("and gone after 再開する", (await phase()) === "focus" && !(await said()) && !/こえると/.test(await v.text("#fview")), await said());
});
await part("l", ["390x664", "768x1024"], {}, {}, async ({v, p, T, shot, phase}) => {
	const open = () => p.evaluate(() => { const {occ} = window.__ff.Map3D.seatInfo(); window.__ff.select(occ.findIndex(o => o && o.kind === "sample")); }),
		seen = s => p.evaluate(s => { const e = document.querySelector(s); return !!e.getClientRects().length && getComputedStyle(e).visibility !== "hidden"; }, s);
	await open();
	await wait(500);
	T("the card of somebody is open", await seen("#prof"));
	await v.tap("#m-go");
	await wait(900);
	T("it closes when the session starts", (await phase()) === "focus" && !(await seen("#prof")) && (await seen("#fview")));
	await open();
	await wait(500);
	T("opened again it stands alone, the time in the bar", (await seen("#prof")) && !(await seen("#fview")) && /24:/.test(await v.text("#m-go")));
	await shot("card");
});
await part("h", ["390x844", "1280x800"], {mine: true, homeSit: true, qHomeSat: true, map: "grand", seat: -1}, run(5), async ({v, p, T, shot, phase, wakeUp}) => {
	await wakeUp();
	await v.tap("#b-sess");
	await wait(600);
	const up = async () => {
		await p.evaluate(() => document.querySelector("#b-leave").scrollIntoView({block: "center"}));
		await v.tap("#b-leave");
	};
	await up();
	await wait(500);
	T("席を立つ asks and names the minutes", (await phase()) === "focus" && /5分で記録/.test(await v.text("#bcard")), await v.text("#bcard"));
	await shot("ask");
	await v.tap("#bcard [data-w=stay]");
	await wait(400);
	T("このまま続ける: it runs on", (await phase()) === "focus");
	await up();
	await v.tap("#bcard [data-w=out]");
	await wait(700);
	T("席を立つ on the card ends and records", (await phase()) === "idle" && (await p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.sessions")).length)) === 3, await phase());
});
{
	/* the app's day begins at four in the morning in Japan; the card of the day was answered already (seen) */
	const d = new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10);
	await part("i", ["320x568", "390x664", "1280x800"], {city: true, exams: [{id: "a", name: "とてもながい名前の県立第一高等学校の推薦入試", date: d, seen: d}]}, {}, async ({v, p, T, shot}) => {
		await v.tap("#placeChip");
		await v.until(() => document.querySelector("#cdcard")?.checkVisibility() && document.querySelector("#cdcard").textContent.trim(), null, 9e3, "the card of the exam");
		await wait(400);
		const x = await v.text("#cdcard");
		T("the day itself: 今日が本番, without あと", /推薦入試 ?今日が本番$/.test(x), x);
		T("nothing is cut", await p.evaluate(() => { const a = document.querySelector("#cdcard").getBoundingClientRect(); return [...document.querySelectorAll("#cdcard :is(span,b)")].every(e => { const r = e.getBoundingClientRect(); return r.left >= a.left - 1 && r.right <= a.right + 1 && e.scrollWidth <= e.clientWidth + 1; }); }));
		await shot("day");
	});
}
await part("j", ["390x664", "320x568", "1280x800"], {}, run(5, {mode: 25, custom: 25, pauses: 1}), async ({v, p, T, shot, wakeUp, phase}) => {
	const seen = s => p.evaluate(s => !!document.querySelector(s).getClientRects().length, s),
		row = () => p.evaluate(() => { const l = [...document.querySelectorAll("#sessBar button")].filter(e => e.getClientRects().length); return {n: l.map(e => e.id), rows: new Set(l.map(e => Math.round(e.getBoundingClientRect().top))).size}; });
	await wakeUp();
	const r = await row();
	T("the pause is used: it stands beside 終わる and やること in one row, off, and says why", r.n.sort().join() === "b-end,b-pause,b-sess" && r.rows === 1 && (await p.evaluate(() => { const b = document.querySelector("#sessBar #b-pause"); return b.disabled && b.textContent.trim() === "一時停止は25分ごとに1回" && b.scrollWidth <= b.clientWidth + 1; })), r);
	await shot("row");
	await v.tap("#b-sess");
	await wait(500);
	T("the panel says why there is no pause", (await v.text("#b-pause")) === "一時停止は25分ごとに1回");
	await p.evaluate(() => { const k = "focusfamily.v1.timer", t = JSON.parse(localStorage.getItem(k)); return (window.__t = JSON.stringify({phase: "break", mode: 25, custom: 25, subj: "", memo: "", breakEnd: Date.now() + 24e4})) && k && t; });
	await v.ctx.addInitScript(() => { if (sessionStorage.br) return; sessionStorage.br = 1; localStorage.setItem("focusfamily.v1.timer", JSON.stringify({phase: "break", mode: 25, custom: 25, subj: "", memo: "", breakEnd: Date.now() + 24e4})); });
	await p.reload();
	await v.until(() => !document.querySelector("#loading") && document.querySelector("#sessBar button").offsetParent !== undefined, null, 90000, "the room");
	await wait(2000);
	if (!(await seen("#hudL"))) {
		T("a break: 続ける only in the bar", (await row()).n.join() === "b-sess", await row());
		await v.tap("#b-sess");
		await wait(500);
	}
	T("休憩をとばす stands in the panel", await seen("#b-skip"));
	await v.tap("#b-skip");
	await wait(500);
	T("and ends the break", (await phase()) === "idle", await phase());
});
await part("k", ["390x664", "844x390", "1280x800"], {}, {}, async ({v, p, T, shot}) => {
	const small = () =>
		p.evaluate(() => [...document.querySelectorAll("#hudL button,#bcard button,#hudL input:not([type=checkbox],.vh),#hudL select:not(.vh)")].filter(e => e.getClientRects().length).map(e => [e.id || e.textContent.trim().slice(0, 12), e.getBoundingClientRect()]).filter(x => x[1].height < 43.5 || x[1].width < 43.5).map(x => `${x[0]} ${x[1].width | 0}x${x[1].height | 0}`));
	await v.tap("#m-town");
	await wait(500);
	T("the card どこへ行く？", !(await small()).length, await small());
	await shot("where");
	await v.tap("#bcard .x");
	await v.tap("#b-sess");
	await wait(600);
	T("the timer sheet before a session", !(await small()).length, await small());
	await shot("sheet");
	await v.tap("#b-start");
	await wait(700);
	await p.keyboard.press("Shift");
	await v.tap("#b-sess");
	await wait(600);
	T("the panel of a running session", !(await small()).length, await small());
	await shot("panel");
});
for (const [n, extra] of [["before the first record", {sessions: []}], ["later", {}]])
	await part("m", ["320x568", "360x640"], {city: true, seat: -1}, extra, async ({v, p, T, shot, w}) => {
		await p.evaluate(() => window.__ff.goPlace("my"));
		await v.until(() => document.querySelector("#placeChip.my")?.offsetParent && !document.querySelector("#travel").offsetParent, null, 60000, "my home");
		await wait(400);
		const x = await p.evaluate(() => [...document.querySelectorAll("#placeChip :is(.pc-r,.pc-t),#wallet")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 20 && r.height > 12; }).map(e => e.id || e.className).join());
		T(`${n}: the sign shows ${x}`, x === (n === "later" ? (w < 375 ? "pc-r,wallet" : "pc-r,pc-t,wallet") : w < 375 ? "pc-t" : "pc-r,pc-t"), x);
		await shot("home-" + (n === "later" ? 2 : 1));
	});
await part("n", ["320x568"], {}, {}, async ({v, p, T, shot}) => {
	/* a message below a long list; a dialog comes, the message has to stand over it; when the dialog is gone the list ends above the message again and not where it stood in between */
	const at = () =>
		p.evaluate(() => {
			const box = e => e.getBoundingClientRect(),
				d = box(document.querySelector("#drawer")),
				t = document.querySelector("#toast");
			return {list: Math.round(d.height), gap: t.hidden ? null : Math.round(box(t).top - d.bottom)};
		});
	await v.tap("#b-info");
	await wait(700);
	await p.evaluate(() => window.__ff.msg("bkCopied"));
	await wait(700);
	const a = await at();
	T(`the list ends ${a.gap} px above the message`, a.gap > 0 && a.gap < 20, JSON.stringify(a));
	await p.evaluate(() => {
		document.querySelector("#quests").showModal();
		dispatchEvent(new Event("resize"));
	});
	await wait(900);
	await p.evaluate(() => {
		dispatchEvent(new Event("resize"));
		return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
	});
	await p.evaluate(() => document.querySelector("#quests").close());
	await wait(900);
	const c = await at();
	T(`after a dialog as well: ${c.list} px high`, c.gap > 0 && c.gap < 20 && Math.abs(c.list - a.list) < 3, JSON.stringify([a, c]));
	await shot("list");
});
await part("o", ["1280x800"], {city: true, seat: -1, exams}, {}, async ({v, p, T, shot}) => {
	const card = '#plList [data-k="m:grand"]',
		press = async (slip, meanwhile) => {
			if (!(await p.evaluate(() => document.querySelector("#bcard").hidden))) await p.keyboard.press("Escape");
			if (await p.evaluate(() => document.querySelector("#places").hidden)) await v.tap("#placeChip");
			await v.until(q => document.querySelector(q + " img")?.complete, card, 15000, "the photograph");
			await wait(500);
			const r = await v.box(card + " img"),
				x = r.x + r.w / 2,
				y = r.y + r.h / 2;
			await p.mouse.move(x, y);
			await p.mouse.down();
			if (slip) await p.mouse.move(x + slip, y + 2, {steps: 3});
			if (meanwhile) await p.evaluate(meanwhile, card);
			await wait(120);
			await p.mouse.up();
			await wait(500);
			return p.evaluate(() => !document.querySelector("#bcard").hidden);
		};
	T("a click on a photograph opens the card of the place", await press(0));
	T("…also when the mouse slips eight pixels", await press(8));
	T("…also when the photograph is exchanged in that moment", await press(0, q => {
		const i = document.querySelector(q + " img");
		i.outerHTML = i.outerHTML;
	}));
	await shot("card");
	await p.keyboard.press("Escape");
	T("a mouse that rests on the star and the number is told what they are", (await p.evaluate(() => {
		const r = document.querySelector("#wallet").getBoundingClientRect();
		return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest("[title]")?.title;
	})) === "あかり：ストアで使えます");
	/* a link: Chrome and Edge begin to drag it away from four pixels on */
	for (const [name, sel, hash, first] of [
		["the days until the exam", "#cdcard a", "#exam", async () => {
			if (await p.evaluate(() => document.querySelector("#places").hidden)) await v.tap("#placeChip");
		}],
		["a line of 設定", 'a[href="#prefs/sound"]', "#prefs/sound", () => p.evaluate(() => (location.hash = "#prefs"))]
	]) {
		await first();
		await wait(700);
		const r = await v.box(sel);
		await p.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
		await p.mouse.down();
		await p.mouse.move(r.x + r.w / 2 + 9, r.y + r.h / 2 + 2, {steps: 4});
		await wait(60);
		await p.mouse.up();
		await wait(500);
		T(`${name}: a mouse that slips on this link still opens it`, (await p.evaluate(() => location.hash)) === hash, await p.evaluate(() => location.hash));
	}
});
await part("p", ["1280x800"], {city: true, seat: -1, exams, akTold: true, qc: Object.fromEntries("1-first 1-home 1-decor 1-exam".split(" ").map(k => [k, true])), qb: {1: true}, qAt: {1: 1, 2: 1}}, {}, async ({v, p, T}) => {
	const run = c => p.evaluate(c => void __in(c), c),
		/* the keyboard stands on it, and it is the very thing that is meant */
		on = sel => p.evaluate(s => !!document.activeElement?.matches(s), sel),
		go = sel => p.evaluate(s => [...document.querySelectorAll(s)].find(e => e.checkVisibility())?.focus(), sel),
		what = () => p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120));
	await run('switchMap("class")');
	await v.until(() => document.documentElement.dataset.ready === "room:class", null, 90000, "the room");
	await run('$("placeChip").click(); $("list").open = true;');
	await wait(400);
	for (const [name, sel] of [["a seat", '#grids [data-s="12"]'], ["a person", "#people button:nth-of-type(2)"], ["the days until the exam", "#cdcard a"]]) {
		await go(sel);
		const there = await on(sel);
		/* as when somebody in the room begins, pauses or goes */
		await run("renderLists()");
		T(`somebody comes or goes: the keyboard stays on ${name}`, there && (await on(sel)), await what());
	}
	await go('#grids [data-s="12"]');
	await p.keyboard.press("Tab");
	T("… and the next one is the neighbour", await on('#grids [data-s="13"]'), await what());
	/* the one under the keyboard is gone: the nearest that is left */
	await go("#people button:nth-of-type(2)");
	await run('keepFocus($("people"), () => $("people").querySelectorAll("button")[1].remove())');
	T("whoever stood on a person who has gone stands on the nearest one", await on("#people button"), await what());
	for (const [name, first, sel, then = sel] of [
		["the station of the music", '$("places").hidden = true; Speaker.show()', "#spkP [data-st=piano]"],
		["the music of a place", 'Speaker.close(); openCard("m:grand")', "#bcard .mu"],
		["another chapter of the quests", "closeCard(); Quests.open()", "#qBody [data-ch]:not(:disabled)", "#qBody button"]
	]) {
		await run(first);
		await wait(900);
		await go(sel);
		const there = await on(sel);
		await p.keyboard.press("Enter");
		await wait(400);
		T(`${name}, chosen with the keyboard: it stays there`, there && (await on(then)), await what());
	}
	await run('$("quests").close(); openStore("closet"); setClCat("top"); drawShop()');
	await wait(600);
	T("a mouse that rests on a locked garment is told what it comes with", await p.evaluate(() => [...document.querySelectorAll("#shop .wd-i.locked[title]")].some(e => /もらえます/.test(e.title))));
});
await part("q", ["1280x800"], {map: "class", seat: 18, city: false, vibeAsked: true}, {}, async ({v, p, T}) => {
	const phase = () => p.evaluate(() => __in("S.phase")),
		space = async () => {
			const a = await phase();
			await p.keyboard.press("Space");
			await wait(700);
			return `${a} ${await phase()}`;
		},
		/* the keyboard goes there */
		go = async sel => {
			await p.keyboard.press("Tab");
			await p.evaluate(s => document.querySelector(s).focus(), sel);
		};
	await v.tap("#b-sess");
	await v.tap('#modes [data-len="15"]');
	let x = await space();
	T("15 minutes chosen with the mouse, then the space bar: it begins", x === "idle focus" && (await p.evaluate(() => __in("S.mode"))) === 15, x);
	/* the list of the music is drawn anew with every choice */
	await p.evaluate(() => void __in("finish(false); Speaker.show()"));
	await v.tap("#spkP [data-st=piano]");
	x = await space();
	T("another music chosen with the mouse, then the space bar: it begins", x === "idle focus" && (await p.evaluate(() => __in("Music.station(Music.here())"))) === "piano", x);
	/* the buttons have gone meanwhile */
	await p.evaluate(() => void __in("Speaker.close()"));
	await v.tap("#b-friends");
	await wait(300);
	await v.tap("#b-friends");
	await p.mouse.move(640, 300);
	await v.until(() => document.body.classList.contains("calm"), null, 15000, "the calm view");
	x = await space();
	T("in the calm view, with a button that was clicked before: one press on the space bar pauses", x === "focus paused", x);
	x = await space();
	T("… and one more goes on", x === "paused focus", x);
	await go("#b-friends");
	const was = await p.evaluate(() => document.querySelector("#friends").hidden);
	x = await space();
	T("a button that the keyboard has gone to: the space bar presses it", x === "focus focus" && (await p.evaluate(() => document.querySelector("#friends").hidden)) !== was, x);
	await p.evaluate(() => void __in('for (const k of ["friends", "drawer"]) $(k).hidden = true; $("places").hidden && $("placeChip").click()'));
	await wait(400);
	await go("#list summary");
	x = await space();
	T("… and opens the list of seats", x === "focus focus" && (await p.evaluate(() => document.querySelector("#list").open)), x);
});
await b.close();
srv.close();
open?.close();
console.log(bad ? `\n${bad} check(s) FAILED` : "\nall checks passed");
process.exit(bad ? 1 : 0);
