/* Store and quest book: what is bought can be taken back, nothing asks for money, and every chapter can be finished alone. One line per check; exits 1 when one fails.
   node tools/questtest.mjs [outdir]      (CHROME=/path/to/chrome; ONLY=r,m to run some parts; ROOT=/other/checkout)
   r  the rules alone (js/quests.js, no browser): ten chapters, any four of five, none needs another real person, the hours of the story, what is counted from when
   s  a new student: 100 あかり, no floor lamp, no coins, no プレミアム, no crown; buying in the town, in My Home and in the closet, and taking it back within five seconds
   m  a visitor of 23 December keeps what was bought, placed, taken and opened; coins become あかり; a place opened by study stays open
   q  the quests in the app: starter furniture does not count, a chapter is finished alone beside a sample person, the next one waits for its hours
   t  what went wrong once: a double tap on a price, the same thing bought again, taken back while it is moved, one bench placed three times, the session that opens a chapter, the keyboard, a second tab
   g  the garden of My Home on a phone: the thing in the hand comes into sight, also when it was bought on another page; put down, the house and the sky are back and it is still in sight;
      sitting down puts it back into もちもの; in a very low window nothing moves
   v  the quest book and the store at six sizes: nothing cut off, buttons of 44 px, the text of ten chapters */
import fs from "fs";
import http from "http";
import path from "path";
import {ROOT, launch, visitor, wait} from "./tap.mjs";
const Q = await import(path.join(ROOT, "js/quests.js")),
	J = await import(path.join(ROOT, "js/journey.js")),
	DAY = await import(path.join(ROOT, "js/day.js")),
	OUT = process.argv[2] || path.join(ROOT, "tools/shots/quest"),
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
}, 600e3);
const at = s => Date.parse(s + "+09:00"),
	key = ms => new Date(ms + 5 * 36e5).toISOString().slice(0, 10),
	rec = (s, min, o = {}) => ({id: s + min, start: at(s), end: at(s) + min * 6e4, min, subj: "a", subjName: "英語", cat: "lang", memo: "", mode: min, pauses: 0, pausedMin: 0, leaves: 0, seat: 3, map: "grand", ...o}),
	MONEY = /コイン|プレミアム|円|👑|🪙|スタンドライト/;

if (on("r")) {
	ok("r: ten chapters of five tasks, four are enough", Q.CH.length === 10 && Q.NEED === 4 && Q.CH.every((c, i) => c.id === i + 1 && c.qs.length === 5 && new Set(c.qs.map(q => q.id)).size === 5));
	/* what a student can do without anybody: everything but a real friend; next to somebody counts sample people */
	const ALONE = ["min", "long", "days", "week", "rooms", "subj", "goal", "side", "friend", "put", "wear", "todo", "read", "first", "home", "aim"];
	ok("r: every task can be done alone", Q.CH.every(c => c.qs.every(q => ALONE.includes(q.k))));
	ok("r: tasks next to somebody say that sample people count", Q.CH.every(c => c.qs.every(q => !["side", "friend"].includes(q.k) || /^qn_/.test(q.note))));
	/* 2000 days of one hour, 15 of them in each place, alone: every chapter ends before the hours of the one after the next */
	const PL = ["grand", "class", "bloom", "cafe", "train", "light", "obs", "green", "wa", "roof", "night"],
		all = [],
		qAt = {},
		qb = {},
		qn = {},
		read = {},
		log = {},
		done = {};
	let T = at("2026-12-23T16:00");
	const ctx = n => ({n, at: qAt[n] || 0, all, did: qn[n], day: key, monday: DAY.monday, days: log, read, first: all.length, home: 1, aim: 1, friends: 0, best: 0});
	for (let d = 0; d < 260; d++, T += 864e5) {
		const min = all.reduce((a, s) => a + s.min, 0);
		for (const n of Q.opens({qAt, qb, min, marks: J.CHAPTERS})) {
			qAt[n] = n === 1 ? 0 : T - 1;
			ok(`r: chapter ${n} opens at its hours`, n === 1 || min >= J.CHAPTERS[n - 1], min);
		}
		const n = Math.max(...Object.keys(qAt).map(Number)),
			want = Q.CH[n - 1].qs.find(q => q.map && Q.valueOf(q, ctx(n)) < q.goal)?.map;
		all.push({id: "x" + d, start: T, end: T + 36e5, min: 60, subjName: ["英語", "数学", "国語"][d % 3], map: want || PL[d % PL.length]});
		log[key(T)] = {g: 60};
		read[n] = 1;
		qn[n] = {side: (qn[n]?.side || 0) + 60};
		if (!qb[n] && Q.CH[n - 1].qs.filter(q => Q.valueOf(q, ctx(n)) >= q.goal).length >= Q.NEED) {
			qb[n] = true;
			done[n] = min / 60 + 1;
		}
	}
	ok("r: alone, one hour a day, no list, no shop, no furniture: all ten chapters end", Object.keys(qb).length === 10, done);
	ok("r: and each one before the next opens", Object.entries(done).every(([n, h]) => n > 9 || h * 60 <= J.CHAPTERS[+n] + 60), done);
	const q = (k, o = {}) => ({k, goal: 99, ...o}),
		rows = [rec("2026-12-21T12:00", 60), rec("2026-12-22T12:00", 50, {map: "cafe", subjName: "数学"}), rec("2026-12-23T12:00", 20, {map: "my"})],
		c = {n: 2, at: 0, all: rows, day: key, monday: DAY.monday, days: {"2026-12-22": {g: 30}}, best: 6};
	const V = (x, from = 0, more = {}) => Q.valueOf(x, {...c, at: from, ...more});
	ok("r: what is counted", [V(q("min", {goal: 999})), V(q("min", {map: "cafe"})), V(q("long", {min: 50})), V(q("days")), V(q("rooms")), V(q("subj")), V(q("week")), V(q("goal"))].join() === "130,50,2,3,2,2,6,1");
	const from = at("2026-12-22T13:30");
	ok("r: only what comes after the chapter opened", [V(q("min"), from), V(q("days"), from), V(q("rooms"), from), V(q("week"), from), V(q("goal"), from), V(q("goal"), from, {did: {g0: 1}})].join() === "20,1,0,1,1,0");
	ok("r: a friend or 25 minutes beside somebody", Q.valueOf(Q.CH[1].qs[2], {...c, friends: 1}) === 25 && Q.valueOf(Q.CH[1].qs[2], {...c, did: {side: 10}}) === 10);
	const it = [{k: 1}, {k: 2, p: 1}, {k: 3, p: from + 1}];
	ok("r: things in the garden: the student's own, put down after the chapter opened", [V(q("put"), 0, {items: it}), V(q("put"), from, {items: it}), V(q("put"))].join() === "2,1,0");
	ok("r: an old task that is gone still counts as one of the four", Q.taken(2, {"2-hour": true, "2-gift": true, "3-five": true, "2-friend": false}) === 2);
}

const MIME = {".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".webp": "image/webp", ".png": "image/png"},
	srv = http
		.createServer((q, s) => {
			const u = decodeURIComponent(new URL(q.url, "http://x").pathname);
			if (u === "/config.js") return s.end("window.FOCUSFAMILY_CONFIG={};");
			const f = path.join(ROOT, u.endsWith("/") ? u + "index.html" : u);
			if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
				s.writeHead(404);
				return s.end();
			}
			s.writeHead(200, {"content-type": MIME[path.extname(f)] || "application/octet-stream"});
			if (!f.endsWith("index.html")) return fs.createReadStream(f).pipe(s);
			/* the test may look inside the app: this policy would not allow eval */
			const h = fs.readFileSync(f, "utf8").replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ""),
				i = h.lastIndexOf("</script>");
			s.end(h.slice(0, i) + "window.__in=c=>eval(c);\n" + h.slice(i));
		})
		.listen(0),
	b = "smqtgv".split("").some(on) ? await launch() : null;
const PRE = "focusfamily.v1.",
	BASE = {helloD: "2999-12-31", nick: "テスト", onboarded: true, avatar: {hair: 1, hc: 3, skin: 0}, city: true, map: "grand", seat: -1, hints: {town: 3, room: 3, my: 3}, hintN: 9, instOk: 1, akTold: true, closetOpen: true, lp: true, subjects: [{id: "a", name: "英語", cat: "lang", goal: 0}]};
async function app(data, w = 390, h = 844) {
	const v = await visitor(b, w, h, {
		sw: "block",
		init: ([n, real, l, pre]) => {
			const R = Date,
				d = R.now.bind(R);
			let off = n - real;
			window.__fwd = m => (off += m * 6e4);
			window.Date = class extends R {
				constructor(...a) {
					a.length ? super(...a) : super(d() + off);
				}
				static now() {
					return d() + off;
				}
			};
			if (!localStorage.getItem("test.set")) {
				localStorage.setItem("test.set", "1");
				for (const k in l) localStorage.setItem(pre + k, JSON.stringify(l[k]));
			}
		},
		arg: [at("2026-12-23T16:00"), Date.now(), data, PRE]
	});
	v.js = f => v.p.evaluate(c => window.__in(c), `(${f})()`);
	v.get = k => v.p.evaluate(x => JSON.parse(localStorage.getItem(x) || "null"), PRE + k);
	/* a picture may take seconds here: the message with a button waits for it, as under a finger */
	v.shot = async n => {
		await v.js("()=>{Toast.hold=!!Toast.act}");
		return v.p.screenshot({path: path.join(OUT, n + ".png")});
	};
	v.has = s => v.p.evaluate(x => [...document.querySelectorAll(x)].some(e => e.getClientRects().length), s);
	v.open = async () => {
		/* the same address again would only move within the page: a true new start */
		if (v.p.url().includes("/index.html")) await v.p.reload();
		else await v.p.goto(`http://127.0.0.1:${srv.address().port}/index.html${data.hooks ? "?ff-test" : ""}#room`);
		await v.until(() => window.__in && document.getElementById("wallet")?.dataset.ok, null, 60000, "the page");
		await wait(900);
	};
	/* the message with 元に戻す: tapped where it is seen */
	v.back = async () => {
		/* a tap right after the purchase would be the second half of a double tap */
		await wait(350);
		await v.tap("#toast .btn", 4500);
		await wait(300);
	};
	await v.open();
	return v;
}
const shop = (v, tab = "shop") => v.js(`()=>{document.querySelectorAll("dialog[open]").forEach(d=>d.close());openStore("${tab}")}`),
	see = (v, s) => v.p.evaluate(x => document.querySelector(x).scrollIntoView({block: "center"}), s);

if (on("s")) {
	const v = await app({});
	const M = await v.get("mycity");
	ok("s: nothing saved: 100 あかり and the starter furniture, no floor lamp", M.akari === 100 && M.items.length === 8 && M.inv.sofa === 1 && M.inv.lamp === 2 && !M.inv.floorlamp && !M.coins, M);
	await v.js(`()=>{Object.assign(P,${JSON.stringify(BASE)});saveP();sessions.push(${JSON.stringify(rec("2026-12-22T17:00", 25))});saveSessions();document.querySelectorAll("dialog[open]").forEach(d=>d.close());changed();renderAkari()}`);
	await v.open();
	await shop(v);
	await wait(400);
	ok("s: no money anywhere in the store", !MONEY.test(await v.text("#shop")) && !(await v.has("#shop [data-st=coins],#shop [data-st=premium],.wal.co")), await v.text("#shop"));
	ok("s: two tabs, 29 + 3 things less the lamp", (await v.p.evaluate(() => [document.querySelectorAll("#storeTabs button").length, document.querySelectorAll("#shopGrid .sc").length, !!document.querySelector("[data-buy=floorlamp]")])).join() === "2,32,false", await v.p.evaluate(() => document.querySelectorAll("#shopGrid .sc").length));
	ok("s: three large goals of 1,500 to 3,000", (await v.js("()=>Object.values(CATALOG).filter(x=>x[0]>=1500&&x[0]<=3000).length")) === 3);
	await v.shot("s-store");
	await see(v, "[data-buy=cactus]");
	await v.tap("[data-buy=cactus]");
	await wait(300);
	ok("s: bought in the town: the store stays, the message offers the way back", (await v.has("#shop")) && /サボテンを買いました.*元に戻す/.test(await v.text("#toast")) && (await v.js("()=>MC.akari+':'+MC.inv.cactus")) === "75:3", [await v.text("#toast"), await v.js("()=>MC.akari+':'+MC.inv.cactus")]);
	await v.shot("s-bought");
	await v.back();
	ok("s: taken back: every あかり, one thing less", (await v.js("()=>MC.akari+':'+MC.inv.cactus")) === "100:2" && /戻しました/.test(await v.text("#toast")) && !(await v.has("#toast .btn")), [await v.js("()=>MC.akari+':'+MC.inv.cactus"), await v.text("#toast")]);
	await wait(4200);
	await see(v, "[data-buy=path]");
	await v.tap("[data-buy=path]");
	const t0 = Date.now();
	await v.until(() => document.querySelector("#toast").hidden, null, 9000, "the message goes");
	ok("s: the way back stands for five seconds", Date.now() - t0 > 3800 && Date.now() - t0 < 7500, Date.now() - t0);
	ok("s: and then it is bought", (await v.js("()=>MC.akari+':'+MC.inv.path")) === "95:9");
	/* the closet */
	await v.js("()=>{MC.akari=200;saveMC();renderAkari();clCat='eyewear'}");
	await shop(v, "closet");
	await wait(500);
	ok("s: the closet has no price in money, the star glasses cost あかり", !MONEY.test(await v.text("#shop")) && /180/.test(await v.text("[data-item='eyewear:eyewear_star']")), await v.text("#tabOther"));
	await see(v, "[data-item='eyewear:eyewear_star']");
	await v.tap("[data-item='eyewear:eyewear_star']");
	await wait(400);
	ok("s: bought and worn without a question of the browser", (await v.js("()=>MC.akari+':'+MC.owned+':'+(AVX().eyewear?.id||'')")) === "20:star:eyewear_star" && /星めがねを買いました/.test(await v.text("#toast")), [await v.js("()=>MC.akari+':'+MC.owned+':'+(AVX().eyewear?.id||'')"), await v.text("#toast")]);
	await v.shot("s-closet");
	await v.back();
	ok("s: taken back, and off again", (await v.js("()=>MC.akari+':'+(MC.owned||[])+':'+(AVX().eyewear?.id||'')")) === "200::", await v.js("()=>MC.akari+':'+(MC.owned||[])+':'+(AVX().eyewear?.id||'')"));
	/* the headwear: 王冠 */
	await v.js("()=>{clCat='headwear';renderStore()}");
	ok("s: 王冠 costs 300 あかり", /300/.test(await v.text("[data-item='headwear:headwear_crown']")));
	/* My Home: placed at once, and gone again */
	await v.js("()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());MC.akari=400;saveMC();goPlace('my')}");
	await v.until(() => window.__in("!!Map3D.place"), null, 60000, "My Home");
	await wait(1500);
	const n0 = await v.js("()=>MC.items.length");
	await shop(v);
	await see(v, "[data-buy=tree]");
	await v.tap("[data-buy=tree]");
	await v.until(() => !document.querySelector("#shop").open && !document.querySelector("#myAct").hidden, null, 6000, "the thing in the hand");
	ok("s: at home the store closes and the thing is in the hand", /元に戻す/.test(await v.text("#toast")), await v.text("#toast"));
	await v.shot("s-home");
	await v.back();
	ok("s: taken back from the hand", (await v.js("()=>MC.akari+':'+MC.inv.tree+':'+MC.items.length")) === `400:2:${n0}` && !(await v.has("#myAct")), await v.js("()=>MC.akari+':'+MC.inv.tree+':'+MC.items.length"));
	await wait(4200);
	const lawn = await v.js("()=>{buyItem('bench');const t=$('stage').getBoundingClientRect();return [[t.right-40,t.top+t.height*.61],[t.right-60,t.top+t.height*.69],[t.right-90,t.top+t.height*.65]]}");
	await wait(700);
	/* where a thing of the first garden stands already nothing can be put down: then the next place, as a student would do it */
	for (const [x, y] of lawn) {
		if ((await v.js("()=>MC.items.length")) > n0) break;
		await v.p.touchscreen.tap(x, y);
		await wait(500);
	}
	const placed = await v.js("()=>MC.items.length+':'+Quests.val(Quests.CH[0],Quests.CH[0].qs[2])+':'+$('toast').innerText.includes('元に戻す')");
	ok("s: placed within the five seconds, the way back still stands", placed === `${n0 + 1}:1:true`, placed);
	await v.back().catch(() => {});
	ok("s: taken back out of the garden, nothing counted", (await v.js("()=>MC.akari+':'+MC.items.length+':'+Quests.val(Quests.CH[0],Quests.CH[0].qs[2])+':'+MC.inv.bench")) === `400:${n0}:0:1`, await v.js("()=>MC.akari+':'+MC.items.length+':'+Quests.val(Quests.CH[0],Quests.CH[0].qs[2])+':'+MC.inv.bench"));
	/* the large ones stand in the garden */
	await v.js("()=>{for(const [t,x,z] of [['gazebo',5,9],['treehouse',9,9],['beacon',13,8]])MC.items.push({k:MC.nk++,t,x,z,r:0});saveMC();Map3D.unplace('x')}");
	await v.p.setViewportSize({width: 1280, height: 800});
	await wait(800);
	await v.p.mouse.move(700, 420);
	for (let i = 0; i < 12; i++) {
		await v.p.mouse.wheel(0, 240);
		await wait(80);
	}
	await wait(2500);
	await v.shot("s-large");
	ok("s: no errors", !v.errs.length, v.errs);
	await v.ctx.close();
}

if (on("m")) {
	const old = Array.from({length: 7}, (_, i) => rec(`2026-12-${15 + i}T17:00`, 50)),
		city = {items: [{k: 1, t: "floorlamp", x: 9, z: 9, r: 0}, {k: 2, t: "sofa", x: 12, z: 9, r: 0}], inv: {floorlamp: 1, tree: 2}, akari: 742, coins: 30, owned: ["beret", "crown"], seeded: true, starter: true, kkGift: true, nk: 3},
		prefs = {...BASE, v: 4, read: {1: 1}, qc: {"1-first": true, "1-home": true, "1-decor": true, "1-exam": true, "2-hour": true, "2-streak2": true}, qb: {1: true}, giftsSent: 1, coSeen: true, rh: {d: 5, w: 1, s: 0}};
	const v = await app({prefs, sessions: old, mycity: city});
	let s = await v.js("()=>({ak:MC.akari,co:MC.coins,in:MC.coinIn,it:MC.items.map(x=>x.t).join(),inv:MC.inv.floorlamp,own:MC.owned.join(),v:P.v,qc:Object.keys(P.qc).length,qb:P.qb,at:P.qAt,now:Quests.now(),open:P.placeOn})");
	ok("m: what was bought and placed stays, the floor lamp too", s.it === "floorlamp,sofa" && s.inv === 1 && s.own === "beret,crown", s);
	ok("m: 30 coins become 180 あかり, the gift that was sent is paid (30)", s.ak === 742 + 180 + 30 && s.co === 0 && s.in === 180 && s.v === 5, s);
	ok("m: chapter 2 stays open below its hours or not, with three of the four done", s.at[2] === 0 && s.now.id === 2 && s.now.d === 3, s);
	await v.js("()=>openQuests()");
	ok("m: the book shows it", /第2章/.test(await v.text("#quests")) && /3 \/ 4/.test(await v.text("#quests")), await v.text("#quests"));
	await v.shot("m-quests");
	await shop(v);
	ok("m: the store says once what became of the coins", /コインは、180あかりにかわりました/.test(await v.text("#coinNote")), await v.text("#coinNote"));
	await v.js("()=>$('shop').close()");
	await wait(300);
	await shop(v);
	ok("m: only once", !(await v.has("#coinNote")));
	/* a record goes away: the place stays */
	ok("m: places opened by study are written down", ["cafe", "train", "light", "obs", "green"].every(x => s.open.includes(x)), s.open);
	await v.js("()=>{sessions.length=1;saveSessions()}");
	await v.open();
	ok("m: with fewer hours they stay open", (await v.js("()=>doneMin()+':'+['cafe','green','wa'].map(isOpen)")) === "50:true,true,false", await v.js("()=>doneMin()+':'+['cafe','green','wa'].map(isOpen)"));
	ok("m: what the student had placed carries its mark", (await v.js("()=>MC.items.map(x=>x.p).join()")) === "1,1");
	ok("m: the steps run once", (await v.js("()=>MC.akari")) === s.ak);
	const text = await v.js("()=>{$('places').hidden=true;openCard('m:wa');const x=$('bcard').innerText;openCard('m:obs');return x+$('bcard').innerText}");
	await v.js("()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());$('places').hidden=true;openCard('m:wa')}");
	await wait(500);
	await v.shot("m-card");
	ok("m: no plan for money on the card of a place", !MONEY.test(text) && /5人招待すると/.test(text), text);
	/* the things of the older version wait at home */
	await v.js("()=>{closeCard();goPlace('my')}");
	await v.until(() => window.__in("!!Map3D.things"), null, 60000, "My Home");
	await v.js("()=>openInv()");
	ok("m: the floor lamp is among the things and can be placed", await v.has("#myAct [data-put=floorlamp]"));
	ok("m: no errors", !v.errs.length, v.errs);
	await v.ctx.close();
	/* far on the way, everything taken */
	const F = await app({prefs: {...prefs, qc: Object.fromEntries("1-first 1-home 1-decor 1-exam 2-hour 2-streak2 2-friend 2-gift 3-five 3-streak5 3-open5 3-rooms3".split(" ").map(k => [k, true])), qb: {1: true, 2: true, 3: true}, read: {1: 1, 2: 1, 3: 1}}, sessions: Array.from({length: 40}, (_, i) => rec(`2026-11-${String(1 + (i % 28)).padStart(2, "0")}T${10 + Math.floor(i / 28) * 4}:00`, 60)), mycity: {...city, coins: 0}});
	s = await F.js("()=>({now:Quests.now(),ak:MC.akari,at:P.qAt,five:Quests.val(Quests.CH[3],Quests.CH[3].qs[0])})");
	ok("m: 40 hours and three chapters: chapter 4 opens and counts from now, nothing is paid for before", s.now?.id === 4 && s.now.d === 0 && s.at[4] > 0 && s.at[5] == null && s.ak === 742, s);
	await F.ctx.close();
}

if (on("q")) {
	const v = await app({prefs: {...BASE, akTold: false, closetOpen: false, city: false, seat: -1}});
	await v.js("()=>openQuests()");
	ok("q: starter furniture does not count", (await v.js("()=>MC.items.length")) === 8 && (await v.p.evaluate(() => { const q = [...document.querySelectorAll("#quests .q")].find(e => /マイホームにものを1つ置く/.test(e.textContent)); return !!q && !q.matches(".ok,.has"); })), await v.text("#quests"));
	ok("q: says that four of five are enough, and what opens the next chapter", /5つのうち4つできたら/.test(await v.text("#quests")) && /第2章は、第1章のごほうびを受け取ると/.test(await v.text("#quests")));
	await v.shot("q-first");
	/* 手入力: a record typed in reaches the goal of its day, but finishes no quest and opens nothing */
	const typed = await v.js(
		"()=>{const a=Quests.CH[0],b=Quests.CH[3],val=()=>[Quests.val(a,a.qs[0]),Quests.val(b,b.qs.find(q=>q.k==='goal')),doneMin()],start=now()-5*36e5,row=Rec.add({subj:'a',subjName:'英語',cat:'lang',min:240,memo:'',start,end:start+240*6e4}),r=[val(),!!days[dayKey(start)]?.g];Rec.drop(row.id);Rec.done();return JSON.stringify([...r,val(),sessions.length])}"
	);
	ok("q: a record typed in reaches the goal of the day, but no quest", typed === "[[0,0,0],true,[0,0,0],0]", typed);
	/* alone, offline: a sample person is next to the seat */
	const study = async (m, k = 1) => {
		for (let i = 0; i < k; i++) {
			await v.js(`()=>{document.querySelectorAll("dialog[open]").forEach(d=>d.close());$("reward").hidden=true;S={phase:"idle",mode:${m},custom:40,subj:"a",memo:""};saveS();P.curSubj="a";renderSubjSelect();if(!besideMe()){for(let i=0;i<SEATS.length;i++)if(!occ[i]||occ[i].you){P.seat=i;if(besideMe())break}saveP();changed()}begin()}`);
			await v.p.evaluate(x => window.__fwd(x), m + 0.1);
			await v.js("()=>{loop()}");
			await v.until(() => !document.querySelector("#reward").hidden, null, 8000, "the card");
			await wait(400);
		}
		/* the list of what was done opens with a tap */
		await v.js("()=>{const d=$('reward').querySelector('details');if(d)d.open=true}");
		return v.text("#reward");
	};
	await v.js("()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());switchMap('grand')}");
	await v.until(() => window.__in("!P.city&&!switching"), null, 60000, "the library");
	let r = await study(25);
	ok("q: the first card pays the first quest", /はじめて15分以上集中する \+20/.test(r), r);
	ok("q: next to a sample person", (await v.js("()=>besideMe()+':'+occ.filter(p=>p&&p.kind==='sample').length")).startsWith("true"), await v.js("()=>besideMe()+':'+occ.filter(p=>p).map(p=>p.kind)"));
	await v.js("()=>{$('reward').hidden=true;P.goal='juken';P.qHomeSat=true;saveP();MC.items[0].p=now();openQuests()}");
	ok("q: placed by the student: done", await v.has("[data-claim=decor]"));
	for (const id of ["decor", "home", "exam"]) {
		await see(v, `[data-claim=${id}]`);
		await v.tap(`[data-claim=${id}]`);
		await wait(250);
	}
	ok("q: four taken: the chapter pays 40, the fifth task may wait", /4 \/ 4/.test(await v.text("#quests")) && (await v.has("[data-bonus]")) && (await v.has("#quests .q:not(.ok):not(.has)")), await v.text("#quests"));
	const a0 = await v.js("()=>MC.akari");
	await see(v, "[data-bonus]");
	await v.shot("q-bonus");
	await v.tap("[data-bonus]");
	await wait(300);
	ok("q: paid", (await v.js("()=>MC.akari")) === a0 + 40 && (await v.js("()=>P.qb[1]&&P.qAt[2]==null")));
	ok("q: the second one waits for the third hour, together with the story", /第2章は、あと2時間35分勉強すると、物語の第2章といっしょに/.test(await v.text("#quests")), await v.text("#quests"));
	await see(v, ".qlock");
	await v.shot("q-wait");
	/* to three hours, then chapter 2 alone */
	await study(50, 3);
	await study(15);
	ok("q: opened with the third hour, nothing counted yet", (await v.js("()=>JSON.stringify([doneMin(),Quests.now()])")) === JSON.stringify([190, {id: 2, d: 0}]), await v.js("()=>JSON.stringify([doneMin(),Quests.now()])"));
	await v.js("()=>{(P.read||={})[2]=1;saveP();$('reward').hidden=true;switchMap('class')}");
	await v.until(() => window.__in("P.map==='class'&&!P.city&&!switching"), null, 60000, "the classroom");
	await v.p.evaluate(() => window.__fwd(60 * 20));
	r = await study(50);
	ok("q: beside a sample person and in the classroom", /だれかのとなりで合計25分集中する/.test(r) || /ほか/.test(r), r);
	await v.p.evaluate(() => window.__fwd(60 * 24));
	r = await study(25);
	const s = await v.js("()=>({qb:P.qb,qc:Object.keys(P.qc).filter(k=>k[0]==='2'),now:Quests.now()})");
	ok("q: chapter 2 is finished without any other person", s.qb[2] === true && s.qc.length >= 4, [s, r]);
	ok("q: and no coins were paid", !(await v.js("()=>MC.coins")) && !MONEY.test(r));
	await v.js("()=>{$('reward').hidden=true;openQuests()}");
	await v.shot("q-two");
	ok("q: no errors", !v.errs.length, v.errs);
	await v.ctx.close();
}

if (on("t")) {
	const CITY = {items: [], inv: {tree: 2, bench: 1}, akari: 7000, coins: 0, seeded: true, starter: true, kkGift: true, nk: 5},
		D = {prefs: {...BASE, v: 5}, sessions: [rec("2026-12-22T12:00", 60)], mycity: CITY},
		st = v => v.js("()=>MC.akari+':'+(MC.inv.beacon||0)+':'+(MC.inv.bench||0)+':'+MC.items.length"),
		mid = async (v, s) => {
			const c = await v.box(s);
			return [c.x + c.w / 2, c.y + c.h / 2];
		};
	let v = await app(D);
	await shop(v);
	await see(v, "[data-buy=beacon]");
	await wait(400);
	let c = await mid(v, "[data-buy=beacon]");
	await v.p.touchscreen.tap(...c);
	await wait(120);
	await v.p.touchscreen.tap(...c);
	await wait(400);
	ok("t: a double tap on a price buys one", (await st(v)) === "4000:1:1:0", await st(v));
	await wait(400);
	await v.back();
	ok("t: and one tap gives everything back", (await st(v)) === "7000:0:1:0", await st(v));
	await v.p.touchscreen.tap(...c);
	await wait(900);
	await v.p.touchscreen.tap(...c);
	await wait(700);
	ok("t: bought again while the message stands: it says 2こ", (await st(v)) === "1000:2:1:0" && /小さな灯台を2こ買いました[^]*ぜんぶ元に戻す/.test(await v.text("#toast")), [await st(v), await v.text("#toast")]);
	await v.shot("t-two");
	await v.back();
	ok("t: and takes both back", (await st(v)) === "7000:0:1:0", await st(v));
	/* a second tab buys: the open store here shows it */
	const w = await v.ctx.newPage();
	await w.goto(`http://127.0.0.1:${srv.address().port}/index.html#room`);
	await w.waitForFunction(() => window.__in && document.getElementById("wallet")?.dataset.ok, null, {timeout: 60000});
	await w.evaluate(() => window.__in("MC.akari=2900;saveMC()"));
	await wait(700);
	ok("t: bought in a second tab: the open store shows the あかり of now", /2,900/.test(await v.text("#shopAk")) && (await v.p.evaluate(() => document.querySelector("[data-buy=beacon]").disabled && !document.querySelector("[data-buy=treehouse]").disabled)), await v.text("#shopAk"));
	await w.close();
	/* My Home */
	await v.js("()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());MC.akari=400;saveMC();Toast.hide();goPlace('my')}");
	await v.until(() => window.__in("!!Map3D.place"), null, 60000, "My Home");
	await wait(1500);
	/* the middle of the garden that stays free over the bar; it comes into sight there first (showHand in index.html) */
	const tile = await v.js("()=>{const t=$('stage').getBoundingClientRect();return [t.left+t.width*.5,t.top+t.height*.4]}"),
		put = async () => {
			await wait(1700);
			await v.p.touchscreen.tap(...tile);
			/* the camera sinks again */
			await wait(1700);
		},
		act = a => v.js(`()=>{const b=document.querySelector("#myAct [data-a=${a}]");b&&b.click();return !!b}`);
	/* drawing My Home may take longer here than the five seconds of the message: it is held, as under a finger */
	await v.js("()=>{buyItem('sofa');Toast.hold=true}");
	await wait(1700);
	const seen = await v.js("()=>{const [x,y]=Map3D.hand(),e=document.elementFromPoint(x,y),b=$('myAct').getBoundingClientRect();return [x|0,y|0,e?.tagName,x>30&&x<innerWidth-30&&y>70&&y<b.top]}");
	ok("t: the thing in the hand is in sight, not behind the bar", seen[2] === "CANVAS" && seen[3], seen);
	await put();
	const s0 = await v.js("()=>MC.items.length+':'+MC.akari"),
		/* a finger on the thing that was put down last */
		pick = async () => {
			await v.p.touchscreen.tap(...(await v.js("()=>Map3D.hand(MC.items.at(-1).k)")));
			await wait(300);
		};
	await pick();
	const moving = await act("move");
	await wait(200);
	await v.back();
	await v.js("()=>{Toast.hold=false}");
	ok("t: taken back while it is moved: nothing stays in the hand", moving && s0 === "1:280" && (await v.js("()=>MC.items.length+':'+MC.akari")) === "0:400" && !(await v.has("#myAct")) && (await v.has("#b-inv")), [s0, moving, await v.js("()=>MC.items.length+':'+MC.akari"), await v.has("#myAct")]);
	await v.p.touchscreen.tap(...tile);
	await wait(300);
	ok("t: and the next tap in the garden is a quiet one", !v.errs.length, v.errs);
	const val = () => v.js("()=>Quests.val({id:6},{k:'put',goal:3})");
	for (let i = 0; i < 3; i++) {
		await v.js("()=>{P.qAt[6]=1;Map3D.place('bench')}");
		await put();
		if (i < 2) {
			await pick();
			await act("stash");
			await wait(200);
		}
	}
	ok("t: one bench placed three times is one thing", (await val()) === 1 && (await v.js("()=>MC.items.length")) === 1, [await val(), await v.js("()=>MC.items.length")]);
	await pick();
	await act("stash");
	ok("t: put away again: none", (await val()) === 0, await val());
	ok("t: no errors", !v.errs.length, v.errs);
	await v.ctx.close();
	/* the session that opens chapter 4 and reaches the goal of the day, beside a sample person */
	v = await app({...D, prefs: {...D.prefs, city: false, qAt: {1: 0, 2: 0, 3: 0}, qc: Object.fromEntries("1-first 1-home 1-decor 1-exam 1-read 2-hour 2-streak2 2-friend 2-class 2-read 3-five 3-streak5 3-side 3-rooms3 3-read".split(" ").map(k => [k, true])), qb: {1: true, 2: true, 3: true}}, sessions: [rec("2026-12-21T05:00", 860)]});
	await v.js("()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());switchMap('grand')}");
	await v.until(() => window.__in("!P.city&&!switching"), null, 60000, "the library");
	const sit = async m => {
		await v.js(`()=>{document.querySelectorAll("dialog[open]").forEach(d=>d.close());$("reward").hidden=true;S={phase:"idle",mode:${m},custom:50,subj:"a",memo:""};saveS();P.curSubj="a";renderSubjSelect();for(let i=0;i<SEATS.length&&!besideMe();i++)if(!occ[i]||occ[i].you)P.seat=i;saveP();changed();begin()}`);
		await v.p.evaluate(x => window.__fwd(x), m + 0.1);
		await v.js("()=>{loop()}");
		await v.until(() => !document.querySelector("#reward").hidden, null, 8000, "the card");
		await wait(300);
		return v.js("()=>besideMe()+' '+(P.qAt[4]>0)+' '+Quests.CH[3].qs.map(q=>q.id+Quests.val(Quests.CH[3],q)).join()+' '+(days[dayKey(now())]?.g>0)");
	};
	let r = await sit(50);
	ok("t: the session that opens a chapter counts for none of its tasks", r === "true true cafe0,goal0,side0,wear0,read0 true", r);
	await v.p.evaluate(() => window.__fwd(30));
	r = await sit(25);
	ok("t: the next one counts", r === "true true cafe0,goal0,side25,wear0,read0 true", r);
	await v.ctx.close();
	/* the keyboard */
	v = await app(D, 1280, 800);
	await shop(v);
	await v.p.evaluate(() => document.querySelector("[data-buy=tree]").focus());
	await v.p.keyboard.press("Enter");
	await wait(6500);
	const live = await v.p.evaluate(() => document.querySelector("#live").textContent);
	ok("t: bought with the keyboard: the message stands longer and says so", (await v.has("#toast .btn")) && /20秒のあいだ/.test(live), live);
	let n = 0;
	const there = () => v.p.evaluate(() => !!document.activeElement?.closest("#toast"));
	while (n++ < 60 && !(await there())) {
		await v.p.keyboard.press("Tab");
		await wait(250);
	}
	ok("t: reached with Tab at four keys a second", await there(), n);
	await v.p.keyboard.press("Enter");
	await wait(300);
	const back = await v.js("()=>MC.akari+':'+MC.inv.tree+':'+(document.activeElement.dataset.buy||document.activeElement.tagName)");
	ok("t: taken back, and the keyboard is on the price again", back === "7000:2:tree", back);
	ok("t: no errors with the keyboard", !v.errs.length, v.errs);
	await v.ctx.close();
}

if (on("g")) {
	const v = await app({prefs: {...BASE, v: 5}, sessions: [rec("2026-12-22T17:00", 25)], hooks: 1}, 390, 664);
	await v.js("()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());MC.akari=3000;MC.items=[];saveMC();goPlace('my')}");
	await v.until(() => window.__in("!!Map3D.place"), null, 60000, "My Home");
	await wait(1500);
	const cam = () => v.js("()=>Map3D.camAt()"),
		/* the direction of the camera: how far it looks down (0 = to the horizon, 1 = to the ground) */
		down = c => 2 * (c[4] * c[5] - c[3] * c[6]),
		inSight = k => v.js(`()=>{const p=Map3D.hand(${k});if(!p)return null;const [x,y]=p,s=$('stage').getBoundingClientRect(),b=$('myAct'),e=document.elementFromPoint(x,y),low=b.hidden?$('menu').getBoundingClientRect().top:b.getBoundingClientRect().top;return e?.tagName==='CANVAS'&&x>s.left+30&&x<s.right-30&&y>s.top+70&&y<low}`),
		tap = async p => {
			await v.p.touchscreen.tap(...p);
			await wait(1700);
		},
		free = () => v.js("()=>{const s=$('stage').getBoundingClientRect();return [s.left+s.width*.5,s.top+s.height*.36]}"),
		c0 = await cam();
	await v.js("()=>buyItem('sofa')");
	await wait(1700);
	const c1 = await cam();
	ok("g: bought: seen from above, and in sight", (await inSight()) && down(c1) > down(c0) + 0.2, [c0, c1]);
	await v.shot("g-hand");
	await tap(await free());
	const c2 = await cam();
	ok("g: put down: the look of before is back, and the thing is still in sight", (await inSight("MC.items.at(-1).k")) && Math.abs(down(c2) - down(c0)) < 0.03 && !(await v.has("#myAct")), [down(c0), down(c2)]);
	await v.shot("g-down");
	await tap(await v.js("()=>Map3D.hand(MC.items.at(-1).k)"));
	ok("g: a finger on it chooses it, and it stays in sight", (await v.has("#myAct [data-a=stash]")) && (await inSight("MC.items.at(-1).k")));
	await v.js("()=>document.querySelector('#myAct [data-a=done]').click()");
	await wait(1700);
	ok("g: done: the look of before again", Math.abs(down(await cam()) - down(c0)) < 0.03, down(await cam()));
	/* bought while 記録 is open */
	await v.js("()=>{location.hash='#log'}");
	await wait(500);
	await v.js("()=>buyItem('tree')");
	await wait(900);
	await v.js("()=>{location.hash='#room'}");
	await wait(1900);
	ok("g: bought on another page: in sight when the garden is shown again", await inSight());
	/* to the desk with a thing in the hand */
	const inv = await v.js("()=>MC.inv.tree");
	await v.js("()=>{openInv();Map3D.place('tree');homeSit(true);Bar.sheet()}");
	await wait(1900);
	const c3 = await cam();
	ok("g: at the desk nothing is in the hand, and the view is that of the desk", !(await v.has("#myAct")) && (await v.js("()=>MC.inv.tree")) === inv && Math.hypot(c3[0] + 5.35, c3[1] - 2.05) < 1, [c3, inv]);
	await v.js("()=>homeSit(false)");
	await wait(900);
	/* a window as low as half a phone */
	await v.p.setViewportSize({width: 390, height: 360});
	await wait(900);
	const c4 = await cam();
	await v.js("()=>{Map3D.place('tree')}");
	await wait(900);
	ok("g: in a very low window the camera stays where it is", JSON.stringify(await cam()) === JSON.stringify(c4), [c4, await cam()]);
	ok("g: no errors", !v.errs.length, v.errs);
	await v.ctx.close();
}

if (on("v")) {
	const marks = J.CHAPTERS,
		v = await app({prefs: {...BASE, v: 5, qAt: Object.fromEntries(marks.map((_, i) => [i + 1, 0])), qb: Object.fromEntries(marks.map((_, i) => [i + 1, i < 6])), qc: {"7-ten": true}}, sessions: Array.from({length: 60}, (_, i) => rec(`2026-${i < 30 ? 10 : 11}-${String(1 + (i % 30)).padStart(2, "0")}T12:00`, 95, {map: "obs"})), mycity: {items: [], inv: {tree: 2}, akari: 640, coins: 0, seeded: true, starter: true, kkGift: true, nk: 40}});
	for (const [w, h] of [[390, 844], [390, 664], [360, 640], [320, 568], [844, 390], [1280, 800]]) {
		await v.p.setViewportSize({width: w, height: h});
		await v.js("()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());openQuests()}");
		await wait(350);
		const bad = await v.js(`()=>{const D=$("quests"),r=D.getBoundingClientRect(),out=[];
			for(let n=1;n<=10;n++){Quests.view=n;Quests.render();
				for(const e of D.querySelectorAll("*")){const q=e.getBoundingClientRect();if(q.width&&(q.right>r.right+.5||q.left<r.left-.5)&&!e.closest("svg"))out.push(n+" "+(e.className||e.tagName)+" cut")}
				for(const e of D.querySelectorAll("button:not(:disabled)")){const q=e.getBoundingClientRect();if(q.width&&(q.height<43.5||q.width<43.5))out.push(n+" "+e.textContent+" "+q.width+"x"+q.height)}
				if(/undefined|NaN|qk_|qn_|\\{/.test(D.innerText))out.push(n+" text "+D.innerText.slice(0,200));if(/[A-Za-z]/.test(D.innerText))out.push(n+" letters")}
			Quests.view=7;Quests.render();return [...new Set(out)].slice(0,8)}`);
		ok(`v: ${w}x${h}: ten chapters, nothing cut off, 44 px`, !bad.length, bad);
		await v.shot(`v-quests-${w}x${h}`);
		await shop(v);
		await wait(350);
		/* the end of the store, whatever scrolls there */
		await v.p.evaluate(() => {
			let e = document.querySelector("#shopGrid");
			while (e && !(e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement;
			if (!e) throw new Error("nothing scrolls in the store");
			e.scrollTop = 1e5;
		});
		await wait(500);
		await see(v, "[data-buy=tree]");
		await v.tap("[data-buy=tree]");
		await wait(350);
		const t = await v.box("#toast"),
			btn = await v.box("#toast .btn");
		ok(`v: ${w}x${h}: the message with its button is on the screen`, t && t.x >= 0 && t.x + t.w <= w + 0.5 && t.y >= 0 && t.y + t.h <= h && btn.h >= 44 && btn.w >= 44, [t, btn]);
		await v.shot(`v-store-${w}x${h}`);
		await v.back();
	}
	ok("v: every buy was taken back", (await v.js("()=>MC.akari+':'+MC.inv.tree")) === "640:2", await v.js("()=>MC.akari+':'+MC.inv.tree"));
	if (process.env.LONG) console.log(await v.js("()=>{let o='';for(let n=1;n<=10;n++){Quests.view=n;Quests.render();o+=$('qBody').innerText.replace(/\\n+/g,' | ')+'\\n\\n'}return o}"));
	await v.ctx.close();
}
await b?.close();
srv.close();
console.log(fail ? fail + " failed" : "all ok");
process.exit(fail ? 1 : 0);
