/* A device that draws no 3D picture (an iPhone before iOS 16.4, a computer without a graphics chip): it gets the town and the seats as lists, and the same timer. With real taps, without a server:
   a  a seat from the list, 25 minutes, the big clock at once; in the break 席を変える shows the list again, a tap sits down, the clock comes back; another room in the break
   b  続ける in the town during a break takes a seat and opens the timer
   c  opened again during a session, the list of seats is not seen for a moment before the clock
   d  a card that was open does not lie over the clock of the exam
   e  on a tablet a panel takes the place of the big clock: then the time stands in the bar at the bottom
   f  a browser that is too old says so in one sentence and does not load for ever
   node flattest.mjs [a b …]   (CHROME=/path, OUT=/folder for the pictures) */
import fs from "fs";
import path from "path";
import {ROOT, launch, serve, up, visitor, wait} from "./tap.mjs";
const OUT = process.env.OUT || path.join(ROOT, "tools", "shots", "flat");
fs.mkdirSync(OUT, {recursive: true});
const parts = process.argv.slice(2);
let bad = 0;
const ok = (n, c, x) => {
	if (!c) bad++;
	console.log(c ? "ok  " : "FAIL", n, c ? "" : JSON.stringify(x ?? ""));
};
/* saved data once, and a clock that can be moved (it stays moved when the page is opened again) */
const first = () => {
	if (!/^http/.test(location.protocol)) return;
	if (!localStorage.getItem("focusfamily.v1.prefs"))
		localStorage.setItem("focusfamily.v1.prefs", JSON.stringify({nick: "テスト", onboarded: true, helloD: "2999-12-31", avatar: {hair: 1}, city: false, map: "grand", seat: -1, birth: "2008-04", tone: "day"}));
	const D = Date;
	let skew = +(sessionStorage.getItem("skew") || 0);
	window.Date = class extends D {
		constructor(...a) {
			a.length ? super(...a) : super(D.now() + skew);
		}
		static now() {
			return D.now() + skew;
		}
	};
	window.__clock = ms => sessionStorage.setItem("skew", (skew += ms));
	window.__now = () => {
		const L = k => JSON.parse(localStorage.getItem("focusfamily.v1." + k) || "{}"),
			p = L("prefs");
		return {ph: L("timer").phase || "idle", seat: p.seat, map: p.map, city: !!p.city};
	};
	/* what is seen, picture by picture: the list of seats, the big clock */
	window.__seen = [];
	const look = () => {
		const n = document.getElementById("no3d");
		if (n) window.__seen.push([Math.round(performance.now()), document.getElementById("grids").checkVisibility(), document.getElementById("fview").checkVisibility()]);
		if (window.__seen.length < 600) requestAnimationFrame(look);
	};
	requestAnimationFrame(look);
};
const srv = serve(),
	b = await launch({args: ["--disable-3d-apis"]});
const shot = p => n => p.screenshot({path: path.join(OUT, n + ".png")});
const SEAT = "#grids button:not([class*=taken]):not(.blk):not(.me)";
async function student(w = 390, h = 844) {
	const v = await visitor(b, w, h, {touch: true, sw: "block", init: first});
	await v.p.goto(srv.url + "?ff-test#room");
	await up(v.p);
	await v.until(() => document.querySelector("#no3d")?.checkVisibility(), null, 60e3, "the card without 3D");
	await wait(700);
	const sees = q => v.p.evaluate(q => !!document.querySelector(q)?.checkVisibility({visibilityProperty: true}), q);
	return Object.assign(v, {
		sees,
		/* is this seen, and that not? What was opened or closed just now takes its place with the next picture, and a slow computer draws it late */
		async shows(yes, no, ms = 3000) {
			for (const t0 = Date.now(); ; await wait(50)) {
				if ((await sees(yes)) && !(no && (await sees(no)))) return true;
				if (Date.now() - t0 > ms) return false;
			}
		},
		shot: shot(v.p),
		ahead: ms => v.p.evaluate(ms => window.__clock(ms), ms),
		/* what is kept: the timer and the place */
		state: () => v.p.evaluate(() => window.__now()),
		/* the buttons go away after some seconds; the first touch only brings them back */
		async wake() {
			if (await v.p.evaluate(() => document.body.classList.contains("calm"))) {
				await v.p.touchscreen.tap(w / 2, h * 0.55);
				await wait(500);
			}
		},
		async room(id = "grand") {
			await v.tap(`#n3Town [data-k="m:${id}"]`);
			await v.tap("#bcard .go");
			await v.until(q => document.querySelector(q)?.checkVisibility(), SEAT, 15e3, "the list of seats");
		},
		/* 25 minutes from the seat on, and the card at the end closed: the break runs */
		async rest() {
			await v.tap(SEAT);
			await v.tap("#b-sess");
			await v.tap('[data-len="25"]');
			await v.tap("#b-start");
			await v.until(() => document.getElementById("fview").checkVisibility(), null, 8000, "the big clock");
			await v.ahead(25 * 60e3 + 500);
			await v.tap("#reward .x");
			await v.until(() => window.__now().ph === "break" && !document.getElementById("reward").checkVisibility(), null, 8000, "the break");
		}
	});
}
const PARTS = {
	async a() {
		const v = await student();
		await v.room();
		await v.rest();
		ok("a: in the break the big clock stands", await v.shows("#fview", "#grids"));
		await v.tap("#m-town");
		await v.tap("#bcard [data-w=seat]");
		await wait(900);
		await v.shot("a-break-stood");
		ok("a: 席を変える in the break shows the list of seats", await v.shows("#grids", "#fview"), await v.state());
		await v.tap(SEAT);
		await wait(900);
		const s = await v.state();
		ok("a: a tap sits down, and the clock of the break is back", s.seat >= 0 && s.ph === "break" && (await v.shows("#fview")), s);
		await v.tap("#m-town");
		await v.tap("#bcard [data-w=town]");
		await v.room("class");
		await v.tap(SEAT);
		await wait(900);
		const c = await v.state();
		ok("a: another room in the break as well", c.map === "class" && c.seat >= 0 && c.ph === "break", c);
		ok("a: no script errors", !v.errs.length, v.errs);
		await v.ctx.close();
	},
	async b() {
		const v = await student();
		await v.room();
		await v.rest();
		await v.tap("#m-town");
		await v.tap("#bcard [data-w=town]");
		await v.until(() => window.__now().city, null, 8000, "the town");
		await wait(600);
		await v.tap("#m-go");
		await wait(1500);
		await v.shot("b-town-break");
		const s = await v.state();
		ok("b: 続ける in the town during a break takes a seat and opens the timer", s.seat >= 0 && !s.city && (await v.shows("#b-start")), s);
		await v.tap("#b-start");
		await wait(900);
		ok("b: …and はじめる starts", (await v.state()).ph === "focus");
		ok("b: no script errors", !v.errs.length, v.errs);
		await v.ctx.close();
	},
	async c() {
		const v = await student();
		await v.room();
		await v.tap(SEAT);
		await v.tap("#b-sess");
		await v.tap("#b-start");
		await wait(1500);
		const list = [];
		for (let i = 0; i < 2; i++) {
			await v.p.reload();
			await up(v.p);
			await v.until(() => document.getElementById("fview").checkVisibility(), null, 20e3, "the clock after opening again");
			list.push(await v.p.evaluate(() => window.__seen.filter(x => x[1]).length));
		}
		ok("c: opened again during a session: the clock, and no list of seats before it", list.every(n => !n), list);
		ok("c: no script errors", !v.errs.length, v.errs);
		await v.ctx.close();
	},
	async d() {
		const v = await student();
		await v.room();
		await v.tap(SEAT);
		await v.tap("#m-town");
		await v.until(() => document.getElementById("bcard").checkVisibility(), null, 8000, "a card");
		await v.p.evaluate(() => (location.hash = "#exam"));
		await v.until(() => document.getElementById("b-honban")?.checkVisibility(), null, 10e3, "the page of the exams");
		await v.p.evaluate(() => document.getElementById("b-honban").scrollIntoView({block: "center"}));
		await v.tap("#b-honban");
		await v.until(() => window.__now().ph === "exam", null, 8000, "the exam");
		await wait(1200);
		await v.shot("d-exam");
		ok("d: the exam closes the card, its clock is free", await v.shows("#fview", "#bcard"));
		ok("d: no script errors", !v.errs.length, v.errs);
		await v.ctx.close();
	},
	async e() {
		const v = await student(768, 1024);
		await v.room();
		await v.tap(SEAT);
		await v.tap("#b-sess");
		await v.p.evaluate(() => document.querySelector("#drawer [data-go=music]").click());
		await v.until(() => document.getElementById("spkP").checkVisibility(), null, 8000, "the panel of the music");
		await v.p.evaluate(() => document.getElementById("b-start").click());
		await wait(1500);
		await v.shot("e-panel");
		const t = await v.p.evaluate(() => [...document.querySelectorAll("#goT,#fvClock")].filter(e => e.checkVisibility({visibilityProperty: true}) && e.getBoundingClientRect().width > 20).map(e => e.id + " " + e.textContent));
		ok("e: with the panel of the music open the time stands in the bar", t.length === 1 && /^goT \d\d:\d\d$/.test(t[0]), t);
		ok("e: the sign of the lost line does not lie on it", await v.p.evaluate(() => {
			const a = document.getElementById("netChip"),
				c = document.querySelector("#fview .fv-plate");
			if (!a?.checkVisibility({visibilityProperty: true}) || !c?.checkVisibility({visibilityProperty: true})) return true;
			const x = a.getBoundingClientRect(),
				y = c.getBoundingClientRect();
			return x.bottom <= y.top || x.top >= y.bottom || x.right <= y.left || x.left >= y.right;
		}));
		await v.tap("#spkP .close,#spkP .x");
		await wait(1500);
		ok("e: closed, the big clock is there and the bar shows its sign", (await v.shows("#fview")) && (await v.p.evaluate(() => document.getElementById("goT").textContent === "タイマー" && /\d\d:\d\d$/.test(document.getElementById("goS").textContent) && document.getElementById("goS").getBoundingClientRect().width < 20)));
		ok("e: no script errors", !v.errs.length, v.errs);
		await v.ctx.close();
	},
	async f() {
		/* the words of such a browser are taken away; the real ones cannot run here */
		const v = await visitor(b, 320, 568, {
			touch: true,
			sw: "block",
			init: () => {
				delete HTMLDialogElement.prototype.showModal;
				delete Array.prototype.at;
				delete String.prototype.at;
			}
		});
		await v.p.goto(srv.url);
		await wait(2500);
		await shot(v.p)("f-too-old");
		const x = await v.p.evaluate(() => {
			const e = document.getElementById("tooold"),
				r = e?.getBoundingClientRect();
			return {text: e?.innerText || "", all: !!r && r.width >= innerWidth && r.height >= innerHeight, top: !!e?.contains(document.elementFromPoint(innerWidth / 2, 90)) || document.elementFromPoint(innerWidth / 2, 90) === e};
		});
		ok("f: a browser that is too old says so, and nothing lies over it", /古い/.test(x.text) && x.all && x.top, x);
		await v.ctx.close();
	}
};
for (const [k, f] of Object.entries(PARTS))
	if (!parts.length || parts.includes(k))
		await f().catch(e => {
			bad++;
			console.log("FAIL", k + ": stopped,", e.message.slice(0, 240));
		});
await b.close();
srv.close();
console.log(bad ? `${bad} wrong` : "all checks passed");
process.exit(bad ? 1 : 0);
