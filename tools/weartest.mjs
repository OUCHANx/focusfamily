/* Clothes and the character creator: what a student chose stays as it was chosen. One line per check; exits 1 when one fails.
   node tools/weartest.mjs [outdir]      (CHROME=/path/to/chrome; ONLY=c,t to run some parts; ROOT=/other/checkout)
   c  the creator changes only what was touched: clothes keep their own colour, a suit from head to foot stays on, the free colour picker stays open
   t  trying on: what is owned stays, what is locked goes when the store closes, also after the page was closed in the middle; a look that is only tried on is not saved;
      neither the creator nor 元に戻す keeps what was only tried on
   o  one page of the store at a time, もとの服, the mark in the row of ready figures, letters of double size (a setting of the browser)
   p  every picture of the closet and of the creator comes (needs the 3D in its full quality, so not with LIGHT=1) */
import fs from "fs";
import path from "path";
import {ROOT, launch, serve, visitor, wait} from "./tap.mjs";
const A = await import(path.join(ROOT, "js/avatar.js")),
	OUT = process.argv[2] || path.join(ROOT, "tools/shots/wear"),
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
}, 420e3);
const free = x => (x.unlock?.type || "free") === "free",
	pick = (slot, f) => A.CATALOG.find(x => x.slot === slot && f(x)),
	OLD = "#e4584f" /* the colour of the top worn before */,
	/* a top of one's own with a first colour, and one that must be reached first */
	mine = pick("top", x => free(x) && x.palette[0] && x.palette[0] !== OLD && x.id !== A.normalize(null).top.id),
	/* opened by a set of clothes that has to be reached by studying */
	locked = pick("top", x => x.unlock?.type === "quest" && Object.keys(A.PRESETS).some(k => A.PRESETS[k].top?.id === x.id && !A.skinStatus(k, {}).open)),
	skirt = pick("bottom", x => free(x) && x.id !== A.normalize(null).bottom.id && x.palette.length > 1),
	srv = serve(),
	b = await launch();
/* a student who has been here before, in these clothes */
const come = async (avatar, o = {}) => {
	const v = await visitor(b, o.w || 390, o.h || 844, {
		init: ({akari, ...a}) => {
			if (localStorage.getItem("focusfamily.v1.prefs")) return;
			if (akari) localStorage.setItem("focusfamily.v1.mycity", JSON.stringify({items: [], inv: {}, seeded: true, nk: 1, akari}));
			localStorage.setItem("focusfamily.v1.prefs", JSON.stringify({nick: "みお", onboarded: true, helloD: "2999-12-31", hintN: 9, startN: 9, closetOpen: true, ...a}));
		},
		arg: {avatar: {...A.normalize(null), ...avatar}, color: OLD, akari: o.akari}
	});
	await v.p.goto(srv.url + "?ff-test");
	await v.until(() => window.__ff && document.querySelector("canvas, #no3d"), null, 60e3, "the app stands");
	await v.p.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close()));
	/* a page that was busy for five seconds writes a moment later (store.awake) */
	v.saved = async () => {
		await wait(1500);
		return v.p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")));
	};
	v.press = sel => v.p.evaluate(s => {
			const e = document.querySelector(s);
			if (!e) throw new Error("not there: " + s);
			e.click();
		}, sel);
	v.closet = async () => {
		await v.press("#drawer [data-go=store]");
		await v.until(() => document.getElementById("shop").open && document.querySelector('#storeTabs [data-st="closet"]'), null, 15e3, "the store opens");
		await v.press('#storeTabs [data-st="closet"]');
		await v.until(() => document.querySelector("#shop [data-cat]") && document.querySelector("#shop [data-cc]"), null, 15e3, "the closet opens");
		await wait(150);
	};
	v.creator = async () => {
		await v.closet();
		await v.press("#shop [data-cc]");
		await v.until(() => document.getElementById("cc").open, null, 15e3, "the creator opens");
	};
	v.done = async () => {
		await v.press("#ccOk");
		await wait(500);
		await v.p.evaluate(() => document.getElementById("shop").open && document.getElementById("shop").close());
		await wait(200);
	};
	v.put = async (cat, id) => {
		await v.press(`[data-cat="${cat}"]`);
		await wait(120);
		await v.press(`[data-item="${cat}:${id}"]`);
		await wait(450);
	};
	return v;
};
const part = async (k, f) => {
	if (!on(k)) return;
	try {
		await f();
	} catch (e) {
		ok(k + ": runs to its end", false, e.message);
	}
};

await part("c", async () => {
	let v = await come({top: {id: mine.id, color: null}});
	await v.creator();
	await v.press('#ccTabs [data-tab="face"]');
	await v.press('#ccMouth [data-k="1"]');
	await v.done();
	let P = await v.saved();
	ok("c: another mouth is saved", P.avatar.mouth === 1, P.avatar);
	ok("c: the top keeps its own first colour", P.avatar.top.id === mine.id && [null, mine.palette[0]].includes(P.avatar.top.color), P.avatar.top);
	ok("c: others see the colour that is really worn", P.color === mine.palette[0], P.color);
	await v.creator();
	await v.press('#ccCloth [data-k="1"]');
	await v.done();
	P = await v.saved();
	ok("c: a colour chosen in the creator is taken", P.avatar.top.color && P.avatar.top.color === P.color && P.color !== mine.palette[0], [P.avatar.top, P.color]);
	/* the free picker: the same element after the page has been drawn again */
	await v.creator();
	await v.press('#ccTabs [data-tab="hair"]');
	const same = await v.p.evaluate(async () => {
		const e = document.querySelector("#ccHc [data-pick]");
		for (const c of ["#112233", "#445566"]) {
			e.value = c;
			e.dispatchEvent(new Event("input", {bubbles: true}));
			await new Promise(r => setTimeout(r, 300));
		}
		return {there: e.isConnected, value: e.value, one: document.querySelectorAll("#ccHc [data-pick]").length, on: document.querySelector("#ccHc .ccpick").dataset.on};
	});
	ok("c: the free colour picker stays open while colours are tried", same.there && same.value === "#445566" && same.one === 1 && same.on === "true", same);
	await v.done();
	P = await v.saved();
	ok("c: the freely picked colour is saved", P.avatar.hair.color === "#445566", P.avatar.hair);
	ok("c: no error on the page", !v.errs.length, v.errs);
	await v.ctx.close();

	v = await come({...A.applyPreset(A.normalize(null), "orbit"), preset: "orbit"});
	await v.creator();
	await v.press('#ccTabs [data-tab="face"]');
	await v.press('#ccBrow [data-k="1"]');
	await v.done();
	P = await v.saved();
	ok("c: the space suit stays on", P.avatar.fullBody?.id === "full_space" && P.avatar.brow === 1, P.avatar);
	await v.ctx.close();
});

await part("o", async () => {
	const v = await come({top: {id: mine.id, color: mine.palette[1] || null}}),
		before = (await v.saved()).avatar;
	await v.closet();
	ok("o: nothing changed yet: もとの服 rests", await v.p.evaluate(() => document.querySelector("#shop [data-reset]").disabled));
	await v.put("bottom", skirt.id);
	await v.press('[data-skin="orbit"], [data-cat="fullBody"]').catch(() => {});
	await v.press("#shop [data-reset]");
	await wait(450);
	const now = (await v.saved()).avatar;
	ok("o: もとの服 brings back what was worn when the closet was opened", now.top.id === before.top.id && now.top.color === before.top.color && now.bottom.id === before.bottom.id, [before.top, now.top, now.bottom]);
	await v.press('#storeTabs [data-st="shop"]');
	await wait(300);
	ok("o: 家具 shows only the furniture", await v.p.evaluate(() => !!document.getElementById("tabShop").getClientRects().length && !document.getElementById("tabOther").getClientRects().length));
	/* words side by side must not lie over each other; measured on the letters themselves */
	const over = sel => v.p.evaluate(s => {
			const T = [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && e.textContent.trim()).map(e => {
				const r = document.createRange();
				r.selectNodeContents(e);
				const b = r.getBoundingClientRect();
				return {t: e.textContent.trim(), l: b.left, r: b.right, y: b.top, b: b.bottom};
			});
			return T.flatMap((a, i) => T.slice(i + 1).filter(c => a.l < c.r - 1 && c.l < a.r - 1 && a.y < c.b - 1 && c.y < a.b - 1).map(c => a.t + "×" + c.t));
		}, sel),
		big = [];
	await v.p.evaluate(() => (document.documentElement.style.fontSize = "200%"));
	await wait(500);
	big.push(...(await over("#storeTabs button")));
	await v.press('#storeTabs [data-st="closet"]');
	await wait(400);
	big.push(...(await over("#storeTabs button")), ...(await over("#shop .wd-cats button")));
	await v.p.evaluate(() => document.getElementById("shop").close());
	big.push(...(await over("#menu button>b")));
	await v.p.evaluate(() => document.getElementById("b-info").click());
	await wait(400);
	big.push(...(await over("#drawer .more b")));
	await v.press("#drawer [data-go=fb]");
	await wait(400);
	big.push(...(await over("#fbKind button")));
	await v.p.evaluate(() => document.getElementById("fb").close());
	ok("o: letters of double size: no word lies over its neighbour", !big.length, big);
	ok("o: no error on the page", !v.errs.length, v.errs);
	await v.ctx.close();
	const w = await visitor(b, 390, 844);
	await w.p.goto(srv.url + "?ff-test");
	await w.until(() => document.getElementById("cc").open && document.querySelector("#ccStart [aria-pressed=true]"), null, 60e3, "the first choice stands");
	const marks = () => w.p.evaluate(() => document.querySelectorAll("#ccStart [aria-pressed=true]").length);
	ok("o: first visit: one ready figure is marked", (await marks()) === 1);
	await w.p.evaluate(() => document.getElementById("ccLuck").click());
	await wait(200);
	ok("o: after おまかせ none is marked", (await marks()) === 0);
	await w.p.evaluate(() => document.getElementById("ccUndo").click());
	await wait(200);
	ok("o: after もどす it is marked again", (await marks()) === 1);
	await w.ctx.close();
});

await part("t", async () => {
	const start = A.normalize(null).top.id,
		v = await come({}, {akari: 900});
	await v.closet();
	await v.put("top", locked.id);
	let P = await v.saved();
	ok("t: a locked top is tried on", P.avatar.top.id === locked.id && P.lent?.a, P.avatar.top);
	await v.press("[data-save]");
	await wait(150);
	ok("t: a look that is only tried on is not saved", !((await v.saved()).looks || []).length);
	await v.put("bottom", skirt.id);
	await v.press(`[data-color="bottom:${skirt.palette[1]}"]`);
	await wait(200);
	await v.p.evaluate(() => document.getElementById("shop").close());
	await wait(400);
	P = await v.saved();
	ok("t: the locked top goes when the store closes", P.avatar.top.id === start && !P.lent, [P.avatar.top, P.lent]);
	ok("t: what is owned and was put on meanwhile stays, with its colour", P.avatar.bottom.id === skirt.id && P.avatar.bottom.color === skirt.palette[1], P.avatar.bottom);
	/* the page is closed in the middle of trying on */
	await v.closet();
	await v.put("top", locked.id);
	await v.p.reload();
	await v.until(() => window.__ff && document.querySelector("canvas, #no3d"), null, 60e3, "the app stands again");
	await v.p.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close()));
	await v.closet();
	await v.put("bottom", skirt.id);
	await v.p.evaluate(() => document.getElementById("shop").close());
	await wait(400);
	P = await v.saved();
	ok("t: after the page was closed in the middle the own clothes are back", P.avatar.top.id === start && !P.lent, [P.avatar.top, P.lent]);
	/* 顔や髪型を変える while something locked is tried on */
	const night = pick("bottom", x => x.unlock?.type === "quest"),
		hat = pick("headwear", x => x.unlock?.type === "akari"),
		own = P.avatar;
	await v.closet();
	await v.put("bottom", night.id);
	await v.press("#shop [data-cc]");
	await v.until(() => document.getElementById("cc").open, null, 15e3, "the creator opens");
	await v.done();
	P = await v.saved();
	ok("t: the creator opened while trying on: the own clothes are saved", P.avatar.bottom.id === own.bottom.id && P.avatar.shoes.id === own.shoes.id && !P.lent, [P.avatar.bottom, P.lent]);
	/* a hat bought while something locked is tried on, and given back after the store was closed */
	await v.closet();
	await v.put("bottom", night.id);
	await v.put("headwear", hat.id);
	await v.p.evaluate(() => document.getElementById("shop").close());
	await wait(400);
	P = await v.saved();
	ok("t: the hat bought meanwhile stays on the own clothes", P.avatar.headwear?.id === hat.id && P.avatar.bottom.id === own.bottom.id, [P.avatar.headwear, P.avatar.bottom]);
	await v.press("#toast button");
	await wait(400);
	P = await v.saved();
	ok("t: 元に戻す after the store was closed: the own clothes, without the hat", !P.avatar.headwear && P.avatar.bottom.id === own.bottom.id && !P.lent, [P.avatar.headwear, P.avatar.bottom, P.lent]);
	ok("t: no error on the page", !v.errs.length, v.errs);
	await v.ctx.close();
});

if (!process.env.LIGHT)
	await part("p", async () => {
		const v = await come({}, {w: 1280, h: 900});
		await v.closet();
		const cats = await v.p.evaluate(() => [...document.querySelectorAll("#shop [data-cat]")].map(e => e.dataset.cat));
		ok("p: the kinds of clothes are there", cats.length > 7, cats);
		for (const c of cats) {
			await v.press(`[data-cat="${c}"]`);
			await v
				.until(() => !document.querySelector("#shop [data-fp]") && document.querySelector("#shop .wd-body img"), null, 60e3, c)
				.then(() => ok(`p: closet, ${c}: every picture came`, true), async () =>
					ok(`p: closet, ${c}: every picture came`, false, await v.p.evaluate(() => [...document.querySelectorAll("#shop [data-fp]")].map(e => e.closest("button")?.getAttribute("aria-label") || e.closest("button")?.innerText).slice(0, 5)))
				);
			await v.p.screenshot({path: path.join(OUT, `closet-${c}.png`)});
		}
		await v.press("#shop [data-cc]");
		for (const k of ["face", "hair", "wear"]) {
			await v.press(`#ccTabs [data-tab="${k}"]`);
			await v
				.until(() => ![...document.querySelectorAll("#cc [data-fp]")].some(e => e.getClientRects().length), null, 60e3, k)
				.then(() => ok(`p: creator, ${k}: every picture came`, true), () => ok(`p: creator, ${k}: every picture came`, false));
			await v.p.screenshot({path: path.join(OUT, `creator-${k}.png`)});
		}
		ok("p: no error on the page", !v.errs.length, v.errs);
		await v.ctx.close();
	});

await b.close();
srv.close();
console.log(fail ? fail + " wrong" : "clothes: all fine");
process.exit(fail ? 1 : 0);
