/* 文字のきせかえ (js/letters.js, tools/letters.py), on a phone without 3D: node tools/letterstest.mjs [out-dir]      (CHROME=/path/to/chrome)
   files     every look and clock face of the sheet has its files, every kana, figure and mark is in both weights, nothing lies there that nobody can choose
   quiet     somebody who chose nothing: no letters but FF Maru are asked for; the ways to the sheet are there
   looks     every look on the main screens at 320 and 390 points: nothing wider than the screen, no word cut off that fits with FF Maru; figures equally wide
   clocks    every face: ten figures of one width, 88:88 and 8:88:88 fit into the clock card and the view of a session
   choice    a tap in the sheet, the reload, the backup, もとに戻す, wrong keys in the saved data
   offline   what was chosen is there without a connection; what is not on the device is refused and the old letters stay
   pixels    the retro picture comes with pixel letters, a choice of one's own holds */
import fs from "fs";
import path from "path";
import {ROOT, serve, launch, visitor, wait} from "./tap.mjs";
import {openLab, BASE, PRE} from "./applab.mjs";
import {LOOKS, FIGS} from "../js/letters.js";
const OUT = process.argv[2] || path.join(ROOT, "tools", "shots"),
	F = path.join(ROOT, "assets/fonts"),
	FACES = FIGS.flatMap(x => x.slice(1)),
	read = f => fs.readFileSync(path.join(F, f), "utf8");
let bad = 0;
const ok = (n, got, want = true) => {
	const p = JSON.stringify(got) === JSON.stringify(want);
	if (!p) bad++;
	console.log(`${p ? "ok  " : "FAIL"} ${n}${p ? "" : ` → got ${JSON.stringify(got).slice(0, 600)}, want ${JSON.stringify(want)}`}`);
};

/* ---- files ---- */
const range = (a, b) => [...Array(b - a + 1)].map((_, i) => a + i),
	KANA = [...range(0x3041, 0x3094), ...range(0x30a1, 0x30f6), 0x30fc, ...range(0x30, 0x39), ..."、。「」・ー々〜！？%:"].map(c => (typeof c === "string" ? c.codePointAt(0) : c)),
	covers = (css, weight) => {
		const got = new Set();
		for (const m of css.matchAll(/font-weight:([\d ]+);[^}]*unicode-range:([^}]*)}/g))
			if (m[1] === weight) for (const r of m[2].split(",")) for (const [a, b] of [r.trim().slice(2).split("-")]) range(parseInt(a, 16), parseInt(b || a, 16)).forEach(c => got.add(c));
		return KANA.filter(c => !got.has(c)).map(c => String.fromCodePoint(c)).join("");
	};
for (const [key, name] of LOOKS.slice(1)) {
	const css = read(`look/${key}.css`),
		gone = [...css.matchAll(/url\(([^)]*)\)/g)].map(m => m[1]).filter(f => !fs.existsSync(path.join(F, "look", f)));
	ok(`${name}: its files are there`, gone, []);
	/* what a pixel or a brush does not have comes from FF Maru; kana, figures and marks may not be mixed */
	ok(`${name}: every kana, figure and mark, in sentences and in titles`, ["1 600", "601 1000"].map(w => covers(css, w)), ["", ""]);
}
const py = fs.readFileSync(path.join(ROOT, "tools/letters.py"), "utf8"),
	built = x => [...py.slice(py.indexOf(`\n${x} = {`), py.indexOf("\n}", py.indexOf(`\n${x} = {`))).matchAll(/"(?!kana")([a-z]+)": \("([^"]+)"/g)].map(m => m[1] + " " + m[2]).sort();
ok("the sheet and tools/letters.py know the same looks", LOOKS.slice(1).map(x => x[0] + " " + x[1]).sort(), built("LOOKS"));
ok("…and the same clock faces", FACES.slice(1).map(x => x[0] + " " + x[1]).sort(), built("CLOCKS"));
ok("every clock face has its file", FACES.slice(1).filter(([k]) => !fs.existsSync(path.join(F, "clock", k + ".woff2"))), []);
/* clock figures that were taken out: who had chosen them gets a set that is there */
{
	const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"),
		gone = [...html.slice(html.indexOf("\tgone: {"), html.indexOf("}", html.indexOf("\tgone: {"))).matchAll(/([a-z]+): "([a-z]+)"/g)].map(m => m.slice(1));
	ok("figures that were taken out lead to others that are there", [gone.length > 0, gone.filter(([a, b]) => FACES.some(f => f[0] === a) || !FACES.some(f => f[0] === b))], [true, []]);
	/* the law: every file is in the list of makers, every maker has his line in the licence text */
	const list = read("README.md"),
		law = read("OFL-letters.txt"),
		files = ["look", "clock", "sign"].flatMap(d => fs.readdirSync(path.join(F, d)).filter(f => f.endsWith(".woff2") && !f.startsWith("colon-")).map(f => `${d}/${f.split(/[-.]/)[0]}`));
	ok("every file of letters is in the list of makers", [...new Set(files)].filter(f => !list.includes("`" + f + "`")), []);
	ok("every maker of the list has his line in the licence text", [...list.matchAll(/^\| ([^|]+) \| [^|]+ \| `@?[^`]+@[\d.]+`/gm)].map(m => m[1]).filter(n => !law.includes(`\n${n}: `)), []);
	/* a sign that only one weight has would stand too strong between thin ones (a sign that neither weight has, like 﨑 in すっきり, still comes from FF Maru and is a little stronger) */
	const signs = (css, w) => new Set([...css.matchAll(/font-weight:([\d ]+);[^}]*unicode-range:([^}]*)}/g)].filter(m => m[1] === w).flatMap(m => m[2].split(",").flatMap(r => { const [a, b] = r.slice(2).split("-").map(x => parseInt(x, 16)); return range(a, b || a); })));
	ok("every look: sentences and titles have the same signs", LOOKS.slice(1).map(([k, n]) => { const css = read(`look/${k}.css`), [a, b] = ["1 600", "601 1000"].map(w => signs(css, w)); return n + " " + [...a].filter(c => !b.has(c)).concat([...b].filter(c => !a.has(c))).map(c => String.fromCodePoint(c)).join(""); }).filter(x => !x.endsWith(" ")), []);
	ok("names: 邉 齊 凜 瑛 颯 come in the letters of every look", LOOKS.slice(1).filter(([k]) => ![0x9089, 0x9f4a, 0x51dc, 0x745b, 0x98af].every(c => read(`look/${k}.css`).split("\n").some(l => /-n1\.woff2/.test(l) && l.includes("U+" + c.toString(16).toUpperCase())))).map(x => x[1]), []);
}
ok("the samples of the sheet are there", LOOKS.flatMap(([k, , , t, s, kana]) => kana ? [`${k}-t-try`, `${k}-s-try`] : [t && `${t}-t-try`, s && `${s}-s-try`]).filter(f => f && !fs.existsSync(path.join(F, "look", f + ".woff2"))), []);

const app = await openLab(OUT),
	T = "2026-12-23T12:00",
	fonts = v => v.p.evaluate(() => performance.getEntriesByType("resource").map(e => new URL(e.name).pathname).filter(u => /assets\/fonts\/(look|clock|sign)\//.test(u))),
	/* no change of letters is over before the browser has them */
	still = async v => {
		await v.p.evaluate(async () => {
			for (let i = 0; i < 3; i++) {
				document.body.getBoundingClientRect();
				await document.fonts.ready;
				await new Promise(r => setTimeout(r, 60));
			}
		});
	},
	set = async (v, o) => {
		await v.p.evaluate(x => window.__in(`(async x => { for (const k of ["let","fig","figd","figc"]) delete P[k]; Object.assign(P, x); Letters.set(P); return (await Letters.here(P, "let")) && (await Letters.here(P, "fig")); })(${JSON.stringify(x)})`), o);
		await still(v);
	};

/* ---- quiet ---- */
{
	const v = await app(T, {}, 390, 844, "#log");
	await v.go("#prefs");
	await v.go("#exam");
	ok("nothing chosen: no letters of a look, a clock or a place are loaded", await fonts(v), []);
	ok("the ways to the sheet: その他, the card of the timer, 設定 (when it has its row)", await v.p.evaluate(() => [!!document.querySelector("#drawer [data-letters=let]"), !!document.querySelector("#hudL [data-letters=fig],.hudL [data-letters=fig]"), !document.querySelector("#letBox")?.hidden]), [true, true, true]);
	await v.ctx.close();
}

/* ---- looks ---- */
/* what is cut off or sticks out, by the words themselves */
const cut = () => {
	const out = [];
	if (document.documentElement.scrollWidth > innerWidth + 1) out.push("the page is wider than the screen");
	for (const e of document.querySelectorAll("button,.btn,.chip,.u-chip,label,h1,h2,h3,b,small,p,span,a,select")) {
		if (!e.getClientRects().length || !e.textContent.trim() || e.closest(".vh,[hidden],svg,.u-chips,.u-tabs")) continue;
		const r = e.getBoundingClientRect(),
			s = getComputedStyle(e);
		if (!r.width || s.visibility === "hidden") continue;
		if (r.right > innerWidth + 1 && !e.closest("[style*=overflow],.chips")) out.push("outside: " + e.textContent.trim().slice(0, 24));
		if (e.matches("button,.btn,.chip,.u-chip") && e.scrollWidth > e.clientWidth + 2 && s.display !== "inline") out.push("too wide: " + e.textContent.trim().slice(0, 24));
	}
	return [...new Set(out)];
};
for (const w of [320, 390]) {
	const v = await app(T, {}, w, 780, "#log"),
		PAGES = ["#log", "#prefs", "#exam", "#room"],
		now = async () => {
			const out = [];
			for (const h of PAGES) {
				await v.go(h);
				await still(v);
				for (const x of await v.p.evaluate(cut)) out.push(h + " " + x);
			}
			await v.js(() => openLetters("let"));
			await v.until(() => document.querySelector("#letters")?.open);
			await still(v);
			for (const x of await v.p.evaluate(cut)) out.push("sheet " + x);
			await v.p.evaluate(() => document.querySelector("#letters").close());
			return out;
		},
		base = new Set(await now());
	for (const [key, name] of LOOKS.slice(1)) {
		await set(v, {let: key});
		ok(`${name} at ${w}: nothing is cut off`, (await now()).filter(x => !base.has(x)), []);
		if (w === 390)
			ok(
				`${name}: figures of one width`,
				await v.p.evaluate(k => {
					const g = document.createElement("canvas").getContext("2d");
					return [500, 800].map(b => {
						g.font = `${b} 100px "FF ${k}"`;
						const l = [..."0123456789"].map(c => g.measureText(c).width);
						return Math.max(...l) - Math.min(...l) < 0.6;
					});
				}, key),
				[true, true]
			);
	}
	ok(`no mistakes in the program at ${w}`, v.errs, []);
	await v.ctx.close();
}

/* ---- clocks ---- */
{
	const v = await app(T, {}, 320, 640, "#room"),
		out = [];
	for (const [key, name] of FACES.slice(1))
		for (const dot of ["", "heart"]) {
			await set(v, {fig: key, ...(dot && {figd: dot})});
			const r = await v.p.evaluate(k => {
				const g = document.createElement("canvas").getContext("2d");
				g.font = `100px "FF Clock ${k}"`;
				const l = [..."0123456789"].map(c => g.measureText(c).width),
					e = document.createElement("b"),
					big = parseFloat(getComputedStyle(document.documentElement).fontSize);
				e.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;white-space:nowrap;font-family:var(--fig)";
				document.body.append(e);
				const wide = (t, px) => ((e.style.fontSize = px), (e.textContent = t), e.getBoundingClientRect().width);
				const out = [Math.max(...l) - Math.min(...l), wide("88:88", "var(--fs-clock-s)"), wide("8:88:88", "var(--fs-clock-h)"), wide("11:11", "var(--fs-clock-s)")];
				e.remove();
				return out;
			}, key);
			if (r[0] > 0.6) out.push(name + ": figures of different widths");
			if (Math.abs(r[1] - r[3]) > 0.6) out.push(name + ": the clock trembles");
			if (r[1] > 288 || r[2] > 296) out.push(`${name}: too wide for 320 points (${r.slice(1, 3).map(Math.round)})`);
		}
	ok("every clock face: figures of one width, and it fits on 320 points", [...new Set(out)], []);
	await v.ctx.close();
}

/* ---- choice ---- */
{
	const v = await app(T, {}, 390, 844, "#prefs");
	await v.js(() => openLetters("let"));
	await v.until(() => document.querySelector("#letters")?.open);
	await v.press("#letters [data-let=pen]");
	await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).let === "pen", null, 20000, "kept");
	ok("a tap puts the letters on at once", await v.p.evaluate(() => getComputedStyle(document.querySelector("#letters .lt-txt b")).fontFamily.startsWith('"FF pen"')));
	await v.press("#letters [role=tab][data-k=fig]");
	for (const [k, x] of [["fig", "koguma"], ["figd", "heart"], ["figc", "sakura"]]) await v.press(`#letters [data-${k}=${x}]`);
	await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).figc === "sakura", null, 20000, "kept");
	await v.shot("letters-clock");
	ok("the backup holds the choice", await v.js(() => (({let: a, fig, figd, figc}) => [a, fig, figd, figc])(Backup.keys().prefs)), ["pen", "koguma", "heart", "sakura"]);
	await v.p.reload();
	await v.until(() => window.__in && document.getElementById("wallet")?.dataset.ok);
	await still(v);
	ok("after the reload the letters are the same", await v.p.evaluate(() => [getComputedStyle(document.body).fontFamily.slice(0, 8), getComputedStyle(document.querySelector("#clock")).fontFamily.slice(0, 32), document.documentElement.dataset.ink]), ['"FF pen"', '"FF Colon heart", "FF Clock kogu', "sakura"]);
	await v.js(() => openLetters("fig"));
	await v.until(() => document.querySelector("#letters")?.open);
	await v.press("#letters .lt-back");
	ok("もとに戻す on the clock leaves the letters alone", await v.get("prefs").then(p => [p.let, p.fig, p.figd, p.figc].map(x => x ?? null)), ["pen", null, null, null]);
	await v.press("#letters [role=tab][data-k=let]");
	await v.press("#letters .lt-back");
	ok("…and on the letters gives back FF Maru", await v.p.evaluate(() => getComputedStyle(document.body).fontFamily.slice(0, 9)), '"FF Maru"');
	/* two taps on a bad line, and neither can be loaded: what was chosen before them stays */
	await v.press("#letters [data-let=pen]");
	await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).let === "pen", null, 20000, "kept");
	const lost = r => setTimeout(() => r.abort().catch(() => {}), 3000);
	await v.p.route(/assets\/fonts\/look\/(waku|book)/, lost);
	await v.press("#letters [data-let=waku]");
	await wait(150);
	await v.press("#letters [data-let=book]");
	ok("…the second tap comes while the first letters are still on their way", await v.p.evaluate(() => document.querySelector("#letters .lt-say").textContent), "文字を読みこんでいます…");
	await v.until(() => /読みこめません/.test(document.querySelector("#letters .lt-say").textContent), null, 40000, "the words that they cannot come");
	ok("two taps while the line is bad: the letters from before come back", await v.js(() => P.let), "pen");
	await v.p.unroute(/assets\/fonts\/look\/(waku|book)/, lost);
	await v.press("#letters .lt-back");
	/* 画面の雰囲気 in the settings: its letters are named in the row above it */
	await v.p.evaluate(() => document.querySelector("#letters").close());
	const named = async x => {
		await v.p.evaluate(k => document.querySelector(`#look [value=${k}]`).click(), x);
		await wait(500);
		return v.p.evaluate(() => document.querySelector("#letVal").textContent);
	};
	ok("レトロ and くっきり: the row 文字のかたち names the letters of now", [await named("retro"), await named("clear")], ["ゲーム", "まるもじ"]);
	/* saved data from somewhere else */
	await v.p.evaluate(p => localStorage.setItem(p + "prefs", JSON.stringify({...JSON.parse(localStorage.getItem(p + "prefs")), fig: "manmaru"})), PRE);
	await v.p.reload();
	await v.until(() => window.__in && document.getElementById("wallet")?.dataset.ok);
	ok("figures that are no longer there: the nearest ones stand on the clock", await v.p.evaluate(() => getComputedStyle(document.querySelector("#clock")).fontFamily.slice(0, 17)), '"FF Clock odango"');
	await v.p.evaluate(p => localStorage.setItem(p + "prefs", JSON.stringify({...JSON.parse(localStorage.getItem(p + "prefs")), let: "nobody", fig: '"};x{', figc: 7})), PRE);
	await v.p.reload();
	await v.until(() => window.__in && document.getElementById("wallet")?.dataset.ok);
	await v.js(() => openLetters("let"));
	await v.until(() => document.querySelector("#letters")?.open);
	ok("a look nobody knows: the app opens with FF Maru", await v.p.evaluate(() => [document.fonts.check('16px "FF Maru"', "あ"), getComputedStyle(document.querySelector("#clock")).fontFamily.includes("x{")]), [true, false]);
	ok("no mistakes in the program", v.errs, []);
	await v.ctx.close();
}

/* ---- pixels ---- */
{
	const v = await app(T, {prefs: {...BASE, look: "retro"}}, 390, 844, "#log");
	await still(v);
	ok("the retro picture comes with pixel letters and figures", await v.p.evaluate(() => [getComputedStyle(document.body).fontFamily.slice(0, 8), getComputedStyle(document.querySelector("#clock")).fontFamily.slice(0, 14)]), ['"FF dot"', '"FF Clock dot"']);
	await set(v, {let: "ud", fig: "eki"});
	ok("…a choice of one's own holds", await v.p.evaluate(() => getComputedStyle(document.body).fontFamily.slice(0, 7)), '"FF ud"');
	await v.ctx.close();
	/* a room with a blackboard: its letters can come while the room is still being built */
	const c = await app(T, {prefs: {...BASE, look: "retro", map: "class"}}, 390, 844, "#room");
	await c.until(() => document.documentElement.dataset.ready || document.querySelector("#no3d"), null, 90000, "the room or the card without 3D");
	ok("the blackboard in pixel letters: no mistakes in the program", c.errs, []);
	await c.ctx.close();
}

/* ---- offline ---- */
{
	const site = serve(),
		b = await launch(),
		v = await visitor(b, 390, 844, {
			init: ([pre, prefs]) => {
				if (!localStorage.getItem(pre + "prefs")) localStorage.setItem(pre + "prefs", JSON.stringify(prefs));
			},
			arg: [PRE, {...BASE, q: "low"}]
		}),
		kept = f => v.p.evaluate(async x => (await Promise.all((await caches.keys()).map(async k => !!(await (await caches.open(k)).match(x))))).some(Boolean), f),
		pick = async k => {
			await v.p.evaluate(x => document.querySelector(x).scrollIntoView({block: "center", behavior: "instant"}), `#letters [data-let=${k}]`);
			await v.tap(`#letters [data-let=${k}]`);
		},
		open = async () => {
			await v.p.evaluate(() => window.openLetters("let"));
			await v.until(() => document.querySelector("#letters")?.open);
		};
	await v.p.goto(site.url + "#log");
	await v.until(() => navigator.serviceWorker.controller, null, 90000, "the offline worker");
	await open();
	await pick("ud");
	await v.until(() => JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).let === "ud", null, 30000, "kept");
	for (const t0 = Date.now(); Date.now() - t0 < 30000 && !(await kept("assets/fonts/look/ud-s-b.woff2")); ) await wait(300);
	ok("the whole look is kept on the device", [await kept("assets/fonts/look/ud.css"), await kept("assets/fonts/look/ud-t-a.woff2"), await kept("assets/fonts/look/ud-t-b.woff2"), await kept("assets/fonts/look/ud-s-b.woff2")], [true, true, true, true]);
	/* the page is kept when all of its parts are there: on a busy computer that takes a while */
	for (const t0 = Date.now(); Date.now() - t0 < 90000 && !(await kept("index.html")); ) await wait(500);
	ok("the page with all of its parts is kept, too", await kept("index.html"));
	await v.ctx.setOffline(true);
	site.close();
	await v.p.reload();
	await v.until(() => window.openLetters, null, 60000, "the app opens without a connection");
	ok("without a connection the chosen letters are there", await v.p.evaluate(async () => (await document.fonts.load('800 16px "FF ud"', "今日の記録")).map(f => f.status)).then(l => l.length > 0 && l.every(x => x === "loaded")));
	await open();
	await pick("book");
	await v.until(() => /読みこめません/.test(document.querySelector("#letters .lt-say").textContent), null, 40000, "the words that it cannot come");
	ok("letters that are not on the device: refused, the old ones stay", await v.p.evaluate(() => [JSON.parse(localStorage.getItem("focusfamily.v1.prefs")).let, getComputedStyle(document.body).fontFamily.slice(0, 7)]), ["ud", '"FF ud"']);
	await b.close();
}
console.log(bad ? `${bad} wrong` : "all good");
process.exit(bad ? 1 : 0);
