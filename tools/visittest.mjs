/* A visit to the home of a friend (js/app/visit.js, supabase/schema16.sql), two students in two browsers against the stand-in server, never the real one.
     node visittest.mjs way      the question, going there, cheering, coming back, the back button, a reload
     node visittest.mjs own      from the own home, the bar of the app, はじめる, who came, what is sent, the switch in 設定
     node visittest.mjs no       what must not happen: turned off, unfriended, locked, no connection, while focusing, wrong data, an older database, without 3D
     node visittest.mjs safe     a home that was closed never opens by itself: two windows, a save that comes late, the lock for families, a new phone; what the app leaves out, and what it must not leave out
     node visittest.mjs lost     answers that never come, and who comes first: 見せる and 見せない on a bad line, the lock set and taken off quickly, a phone that is put away, the move to a new phone, a phone that is emptied
     node visittest.mjs near     large things in front of the door never hide one of the two (four sizes), the same home once more, back to the same chair, a slow line
     node visittest.mjs turn     turning round on the way, the card after a session, はじめる after a chair, a friend who closes the home, a graphics chip that gives up, the light of a lamp that gives way
     node visittest.mjs pics     pictures at four sizes, by day and by night, with a full and an empty garden (tools/shots/visit-*.png); also what a picture costs
   Every visit is drawn in 3D; the other places are not (?3d is only in the address of whoever goes somewhere). */
import path from "path";
const PART = process.argv[2] || "way";
process.argv[2] = "16";
const {ok, user, online, until, over, world, ghost, API, OUT, W, said, srv, b} = await import("./roomlab.mjs");
const {ready} = await import("./lib/app.mjs");

/* the stand-in server ends with the test, also when a step breaks */
process.on("uncaughtException", async e => {
	console.log("     " + String(e?.stack || e).slice(0, 600));
	await ok("the test ran to its end", false);
	await over();
});

const sql = async q => {
		const r = await (await fetch(API + "/mock/sql", {method: "POST", body: q})).json();
		if (r.message) throw new Error(r.message + ": " + q.slice(0, 120));
		return r;
	},
	calls = async name => (await (await fetch(API + "/mock/calls")).json()).filter(c => c.call.includes(name)),
	net = m => fetch(`${API}/mock/net?mode=${m}`),
	uid = p => p.evaluate(() => __t.Presence.uid),
	handle = async p => (await sql(`select handle from profiles where user_id='${await uid(p)}'`))[0].handle,
	pals = async (a, c) => {
		const [x, y] = [await uid(a), await uid(c)].sort();
		await sql(`insert into friendships(a,b,status,requested_by) values('${x}','${y}','accepted','${x}') on conflict do nothing`);
		for (const p of [a, c]) await p.evaluate(() => __t.Friends.refresh());
	},
	text = (p, s) => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.checkVisibility()).map(e => e.innerText).join(" "), s),
	tap = (p, s) => p.evaluate(s => {
		const e = [...document.querySelectorAll(s)].find(e => e.checkVisibility());
		if (!e) throw new Error("not to be seen: " + s);
		e.click();
	}, s),
	see = (p, s, ms = 8e3) => until(() => p.evaluate(s => !!document.querySelector(s)?.checkVisibility(), s), ms),
	shot = (p, n) => p.screenshot({path: path.join(OUT, `visit-${n}.png`), timeout: 90e3}),
	saved = p => p.evaluate(() => {
		const {map, seat, city, mine, homeSit} = JSON.parse(localStorage.getItem("focusfamily.v1.prefs"));
		return JSON.stringify({map, seat, city, mine: !!mine, homeSit: !!homeSit});
	}),
	garden = (p, items) => p.evaluate(items => {
		__t.MC.items = items.map(([t, x, z, r], k) => ({k: k + 1, t, x, z, r, p: 1}));
		__t.MC.nk = items.length + 1;
	}, items),
	/* the panel 友だち, read anew */
	page = async p => {
		await until(() => p.evaluate(() => document.getElementById("travel").hidden), 30e3);
		await p.evaluate(async () => {
			for (const d of document.querySelectorAll("dialog[open]")) d.close();
			document.getElementById("bcard").hidden = true;
			const f = document.getElementById("friends");
			if (f.hidden) document.getElementById("b-friends").click();
			await __t.Friends.refresh();
			__t.Visit.openAt = -1e9;
			await __t.Visit.readOpen();
		});
		await W(500);
	},
	there = async (p, ms = 90e3) => {
		await ready(p, "visit", ms);
		await until(() => p.evaluate(() => document.getElementById("travel").hidden && __t.Map3D.pair?.().step === 2), 20e3);
	};
const toTown = async p => {
	if (p.url().includes("3d")) await until(() => p.evaluate(() => !!document.documentElement.dataset.ready), 90e3);
	await until(() => p.evaluate(async () => (await __t.goPlace("city"), __t.placeId() === "city")), 30e3);
	if (p.url().includes("3d")) await ready(p, "town");
};
/* a friend without a screen shows the own home, in two steps like the app: the mark and the clock of the server, then the word */
const shows = async (g, items = []) => {
	const d = await g.call("home_state", {p_seen: null});
	return g.call("home_save", {p: {on: true, closed: d.closed ?? null, at: d.at, items, look: {}}});
};
/* does anything lie over a button? Looked at nine places of it. Gives back what does lie there: "" is good */
const free = (p, ...l) => p.evaluate(l => l.flatMap(s => [...document.querySelectorAll(s)].filter(e => e.checkVisibility()).flatMap(e => {
		const r = e.getBoundingClientRect(),
			/* outside its round corners there is no button: the places lie inside of them */
			c = Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) * (/%/.test(getComputedStyle(e).borderTopLeftRadius) ? r.width / 100 : 1) || 0, r.width / 2, r.height / 2) * 0.3 + 2,
			at = [r.left + c, r.left + r.width / 2, r.right - c].flatMap(x => [r.top + c, r.top + r.height / 2, r.bottom - c].map(y => document.elementFromPoint(x, y))),
			over = at.find(h => !h || !e.contains(h));
		return over === undefined ? [] : [`${s} under ${over?.id || over?.className || over?.tagName || "the edge"}`];
	})).join(), l),
	/* where the keyboard is */
	focus = p => p.evaluate(() => document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName),
	/* an eye of its own, not the rays of the app: a fine net over each of the two. How much of what is there of them can be seen? */
	bare = p => p.evaluate(async () => {
		const T = await import("three"),
			{camera, both, room} = __t.Map3D.inside(),
			ray = new T.Raycaster(),
			things = room.filter(g => g.visible);
		camera.updateMatrixWorld();
		return both.map(g => {
			const b = new T.Box3().setFromObject(g),
				q = [0, 1, 2, 3, 4, 5, 6, 7].map(i => new T.Vector3(i & 1 ? b.min.x : b.max.x, i & 2 ? b.min.y : b.max.y, i & 4 ? b.min.z : b.max.z).project(camera)),
				[x0, x1, y0, y1] = [Math.min(...q.map(v => v.x)), Math.max(...q.map(v => v.x)), Math.min(...q.map(v => v.y)), Math.max(...q.map(v => v.y))];
			let all = 0,
				seen = 0;
			for (let i = 0; i < 24; i++) for (let j = 0; j < 36; j++) {
				ray.setFromCamera(new T.Vector2(x0 + (x1 - x0) * (i + 0.5) / 24, y0 + (y1 - y0) * (j + 0.5) / 36), camera);
				const me = ray.intersectObject(g, true).find(h => h.object.geometry.type !== "CircleGeometry");
				if (!me) continue;
				all++;
				if (!ray.intersectObjects(things, true).some(h => h.distance < me.distance)) seen++;
			}
			return Math.round((seen / Math.max(1, all)) * 100);
		});
	});
/* a garden somebody has loved for a month */
const NICE = [
	["path", 9, 17, 0], ["path", 9, 15, 0], ["bench", 6, 9, 0], ["sakura", 3, 9, 0], ["sakura", 13, 4, 0], ["flower", 5, 9, 0], ["flower", 8, 9, 0], ["lamp", 9, 7, 0], ["pond", 12, 7, 0],
	["bush", 15, 7, 0], ["flower", 11, 7, 0], ["flower", 11, 8, 0], ["tree", 16, 3, 0], ["gazebo", 14, 11, 0], ["flower", 13, 12, 0], ["flower", 17, 12, 0], ["lamp", 13, 14, 0], ["armchair", 7, 2, 2], ["lowtable", 8, 3, 0],
	["rug", 8, 4, 0], ["floorlamp", 10, 2, 0], ["shelf", 7, 1, 0], ["tree", 2, 13, 0], ["bush", 4, 14, 0], ["bench", 3, 11, 1], ["fence", 17, 17, 0], ["flower", 5, 16, 0], ["cactus", 12, 3, 0], ["fountain", 14, 15, 0]
];
/* what one picture costs: [draw calls, triangles] of every frame */
const count = p => p.addInitScript(() => {
	window.__c = [0, 0];
	window.__frames = [];
	const raf = window.requestAnimationFrame.bind(window),
		G = WebGL2RenderingContext.prototype;
	window.requestAnimationFrame = f => raf(t => {
		const [a, b] = window.__c;
		f(t);
		if (window.__c[0] > a) window.__frames.push([window.__c[0] - a, Math.round(window.__c[1] - b)]);
	});
	for (const [f, n, i] of [["drawElements", 1, 0], ["drawArrays", 2, 0], ["drawElementsInstanced", 1, 4], ["drawArraysInstanced", 2, 3]]) {
		const o = G[f];
		G[f] = function (...a) {
			window.__c[0]++;
			if (a[0] === 4) window.__c[1] += (a[n] / 3) * (i ? a[i] : 1);
			return o.apply(this, a);
		};
	}
});
/* a phone: the 3D is only drawn where the address asks for it */
const PHONE = {viewport: {width: 390, height: 844}},
	/* the lock for families, as if somebody at home had just set it or taken it off */
	lock = (p, v) => p.evaluate(v => {
		__t.P.lock = v ? {s: "a".repeat(32), h: "b".repeat(64), at: Date.now(), n: 0, w: 0, free: 0} : null;
		if (v) __t.Lock.shut();
		else __t.Friends.at = -1e9;
		__t.Lock.all();
	}, v),
	/* the full picture: only there do the people move */
	base = {q: "high", seat: -1, akTold: true, city: true, mine: false, hints: {town: 9, room: 9, my: 9}},
	LOOK = {hair: {id: "hair_bob", color: "#8a5a3c"}},
	two = async (view = PHONE.viewport, more = {}) => {
		const Y = await user("127.0.0.1", "ゆい", {...base, color: "#5fae7c", avatar: {hair: 4, hc: 4, skin: 0, eyes: 1}}, {vp: {width: 390, height: 844}, q: PART === "way" || PART === "own" ? "?3d" : ""}),
			S = await user("localhost", "そら", {...base, ...more}, {vp: view, q: "?3d", route: PART === "pics" ? count : null});
		await ok("both are online", (await online(Y)) && (await online(S)));
		/* user() leads into the first room */
		for (const p of [Y, S]) {
			await until(() => p.evaluate(() => __t.Friends.ready && !__t.switching), 30e3);
			await toTown(p);
		}
		return [Y, S];
	};
const go = async (S, name = "ゆい") => {
	await page(S);
	await until(() => S.evaluate(() => __t.Visit.open.length), 10e3);
	await tap(S, "#friends .vs-f");
	await there(S);
};

if (PART === "way") {
	const [Y, S] = await two();
	/* ---- the question in the own home ---- */
	await ready(Y, "town");
	await Y.evaluate(() => __t.goPlace("my"));
	await ready(Y, "home");
	await W(2500);
	await ok("a student without friends is asked nothing in My Home", !(await text(Y, "#bcard")));
	await Y.evaluate(() => __t.goPlace("city"));
	await ready(Y, "town");
	await pals(Y, S);
	await garden(Y, NICE);
	await Y.evaluate(() => __t.goPlace("my"));
	await ready(Y, "home");
	await see(Y, "#bcard");
	await ok("with a friend My Home asks once, and says what is seen", /見せますか？/.test(await text(Y, "#bcard")) && /庭に置いたものと、あなたのキャラクターだけです/.test(await text(Y, "#bcard")), await text(Y, "#bcard"));
	await W(700);
	await shot(Y, "ask");
	await page(S);
	await W(1500);
	await ok("before the answer nobody can come: the friends page has no such place", !/遊びに行ける家/.test(await text(S, "#friends")));
	await Y.focus("#bcard [data-v='1']");
	await Y.keyboard.press("Enter");
	await ok("見せる with the keyboard: afterwards 飾る has the focus", !!(await until(async () => (await focus(Y)) === "b-inv", 8e3)), await focus(Y));
	await ok("見せる: said in one line, the card is gone", (await said(Y, "遊びに来られます")) || !!(await until(() => said(Y, "遊びに来られます"), 5e3)));
	await ok("…with the things and the look, and nothing else", await (async () => {
		const d = await S.evaluate(async h => __t.Circle.rpc("home_visit", {p_who: h}), await handle(Y));
		return d && Object.keys(d).sort().join() === "color,handle,items,look,name" && d.items.length === NICE.length && !!d.look;
	})());
	/* ---- the same question on a phone on its side, on a slow line and with the keyboard: 飾る is not on the screen as long as the card is ---- */
	const again = async () => {
		await Y.evaluate(() => (__t.Visit.keep({say: undefined, on: null, askD: "", asks: 0}), __t.Visit.card()));
		await see(Y, "#bcard");
		await W(300);
	};
	await Y.setViewportSize({width: 844, height: 390});
	await Y.route(/rpc\/home_state/, async r => (await W(1800), r.continue()));
	await again();
	await Y.focus("#bcard [data-v='1']");
	await Y.keyboard.press("Enter");
	await W(1000);
	const waits = await text(Y, "#bcard .acts");
	await shot(Y, "ask-slow");
	await ok("a slow line: one button is left, and it says that the app is waiting", waits.trim() === "準備しています…", waits);
	await ok("…then the card is gone, and 飾る has the focus at 844x390, too", !!(await until(async () => (await focus(Y)) === "b-inv", 8e3)) && !(await see(Y, "#bcard", 300)) && (await Y.evaluate(() => __t.Visit.mem.on)) === true, await focus(Y));
	await Y.unroute(/rpc\/home_state/);
	await again();
	await Y.focus("#bcard [data-v='1']");
	await Y.keyboard.press("Escape");
	await ok("Escape is like the cross of the card: 飾る has the focus, and nothing has been answered", !!(await until(async () => (await focus(Y)) === "b-inv", 4e3)) && !(await see(Y, "#bcard", 300)) && (await Y.evaluate(() => __t.Visit.mem.on)) === null, await focus(Y));
	await Y.setViewportSize(PHONE.viewport);
	await Y.evaluate(() => __t.Visit.show(true));
	await sql("delete from home_visits").catch(e => console.log("     " + e.message));
	await Y.evaluate(() => __t.goPlace("city"));
	await ready(Y, "town");
	/* ---- the friends page and the way ---- */
	await page(S);
	await see(S, "#friends .vs-f");
	const f = await text(S, "#friends");
	await ok("友だち: 遊びに行ける家 stands over the friends, and says that the name is told", /遊びに行ける家/.test(f) && /相手にあなたの名前が伝わります/.test(f) && f.indexOf("遊びに行ける家") < f.lastIndexOf("ゆい"), f.slice(0, 90));
	await W(500);
	await shot(S, "friends");
	await S.evaluate(() => document.querySelector("#friends .vs").scrollIntoView({block: "center"}));
	await W(400);
	await shot(S, "section");
	/* a home shows the figure of the friend, so the small face is the real one, over the homes and in the list */
	const faces = () => S.evaluate(() => [".vs-f .u-face", ".f .u-face"].map(q => document.querySelector("#friends " + q)?.innerHTML));
	await ok("…with the real face of the friend, the same one in the list below", !!(await until(async () => {
		const [a, b] = await faces();
		return a && a === b && /<img/.test(a);
	}, 20e3)) && (await S.evaluate(h => JSON.stringify(__t.Visit.lookAs(h)), await handle(Y))) === (await Y.evaluate(() => JSON.stringify(__t.Visit.mine().look))), (await faces()).map(x => String(x).slice(0, 60)).join(" | "));
	await tap(S, "#friends .fr-more");
	await W(500);
	await ok("…the card of the friend has it, too", /家におじゃまする/.test(await text(S, "dialog[open]")), (await text(S, "dialog[open]")).slice(0, 40).replace(/\s+/g, " "));
	await shot(S, "card");
	const before = await saved(S),
		mc = await S.evaluate(() => JSON.stringify(__t.MC));
	await go(S);
	await ok("the friend's home: its name on the chip", /ゆいさんの家/.test(await text(S, "#placeChip")), await text(S, "#placeChip"));
	await ok("…応援する and 帰る, no 飾る, no shop, no desk", /応援する/.test(await text(S, "#myBar")) && /帰る/.test(await text(S, "#myBar")) && !/飾る|ストア/.test(await text(S, "#myBar")) && !(await see(S, "#akari", 300)) && !/すわる|クローゼット/.test(await text(S, "#tags")), await text(S, "#myBar"));
	const pair = await S.evaluate(() => __t.Map3D.pair());
	await ok("…both people stand there, side by side", pair.seen.every(Boolean) && Math.abs(pair.you[0] - pair.me[0]) < 2 && Math.abs(pair.you[1] - pair.me[1]) < 1, JSON.stringify(pair));
	await ok("nothing of it is on the device", (await saved(S)) === before && (await S.evaluate(() => JSON.stringify(__t.MC))) === mc, await saved(S));
	await S.evaluate(() => __t.P.nick = "そら") && (await S.evaluate(() => __t.homeSit(true)));
	await ok("nobody sits down at the desk of a friend", !(await S.evaluate(() => __t.P.homeSit)) && (await saved(S)) === before);
	await W(2600);
	await shot(S, "there");
	const signs = await S.evaluate(() => [...document.querySelectorAll(".tag.sign")].filter(e => e.checkVisibility()).map(e => [e.textContent.trim(), e.getAttribute("aria-hidden"), e.tabIndex].join()));
	await ok("the two names are signs: no button for a screen reader or the keyboard", signs.length === 2 && signs.every(x => x.endsWith(",true,-1")), signs.join(" | "));
	/* ---- phones on their side ---- */
	for (const [w, h] of [[844, 390], [740, 360], [720, 360], [667, 375], [640, 360], [568, 320], [320, 568]]) {
		await S.setViewportSize({width: w, height: h});
		await W(500);
		const over = await free(S, "#b-vch", "#b-vbye", "#m-town", "#m-log", "#m-go", "#b-friends", "#b-info", "#placeChip");
		await ok(`nothing lies over a button at ${w}x${h}`, !over && (await see(S, "#b-vch", 300)) && (await see(S, "#b-vbye", 300)), over);
	}
	await S.setViewportSize(PHONE.viewport);
	await W(500);
	/* a tap on a thing and on the friend opens nothing */
	await S.mouse.click(195, 400);
	await W(300);
	await ok("a tap in the garden opens nothing", !(await see(S, "#bcard", 200)) && !(await see(S, "#myAct", 200)));
	/* ---- the cheer ---- */
	await tap(S, "#b-vch");
	await ok("応援する: sent, and the button says so", (await until(() => said(S, "応援を送りました"), 6e3)) && (await until(async () => /応援ずみ/.test(await text(S, "#myBar")), 4e3)) && (await S.evaluate(() => document.getElementById("b-vch").disabled)));
	await W(350);
	await shot(S, "cheer");
	/* ---- home again ---- */
	await tap(S, "#b-vbye");
	await ready(S, "town");
	await ok("帰る: where one was before", (await S.evaluate(() => __t.placeId() + !!__t.Visit.of)) === "cityfalse" && !(await see(S, "#myBar", 300)) && (await saved(S)) === before);
	/* ---- with the keyboard ---- */
	await page(S);
	await S.focus("#friends .vs-f");
	await S.keyboard.press("Enter");
	await there(S);
	await W(400);
	await ok("with the keyboard: there the next button has the focus (応援ずみ cannot be pressed, so 帰る)", (await focus(S)) === "b-vbye", await focus(S));
	await S.keyboard.press("Enter");
	await ready(S, "town");
	await W(700);
	await ok("…and back in the town the name of the place", (await focus(S)) === "placeChip", await focus(S));
	/* ---- Back, reload ---- */
	await go(S);
	await S.evaluate(() => history.back());
	await ok("the back button leads home", !!(await until(() => S.evaluate(() => !__t.visiting()), 8e3)));
	await ready(S, "town");
	await go(S);
	await S.reload();
	await S.waitForFunction(() => window.__t);
	await ready(S, "town");
	await ok("a reload: where one was before", !(await S.evaluate(() => __t.visiting())) && (await saved(S)) === before, await saved(S));
	await online(S);
	await until(() => S.evaluate(() => __t.Friends.ready && __t.Circle.lv >= 16), 20e3);
}

if (PART === "own") {
	const [Y, S] = await two();
	await pals(Y, S);
	await garden(Y, NICE);
	await Y.evaluate(() => __t.Visit.show(true));
	/* ---- from the own home, and はじめる ---- */
	await S.evaluate(() => __t.goPlace("my"));
	await ready(S, "home");
	await S.evaluate(() => (document.getElementById("bcard").hidden = true));
	await go(S);
	await tap(S, "#m-go");
	await ok("はじめる: one tap, home first, then the own desk", !!(await until(() => S.evaluate(() => !__t.visiting() && __t.P.mine && __t.P.homeSit), 30e3)), await S.evaluate(() => JSON.stringify([__t.placeId(), __t.P.homeSit, __t.S.phase])));
	await ready(S, "home");
	await S.evaluate(() => __t.homeSit(false));
	await go(S);
	await tap(S, "#m-town");
	await until(() => S.evaluate(() => !__t.visiting()), 8e3);
	await ok("町 leads away as from any place", await S.evaluate(() => __t.placeId() === "city"));
	await ready(S, "town");
	await go(S);
	await tap(S, "#m-go");
	await ok("はじめる on a visit from the town: a chair in a room, as from the town", !!(await until(() => S.evaluate(() => !__t.visiting() && __t.P.seat >= 0), 40e3)), await S.evaluate(() => JSON.stringify([__t.placeId(), __t.P.seat])));
	await ready(S, "room");
	/* a page that has stood still for seconds (a busy computer that draws a new room) lets nothing begin in the next moment */
	await until(() => S.evaluate(() => (__t.start(), __t.S.phase === "focus")), 9e3);
	await S.evaluate(() => __t.Visit.go(__t.Visit.open[0]));
	await ok("while focusing nobody goes", (await said(S, "集中しているあいだは")) && !(await S.evaluate(() => __t.visiting())));
	/* ---- who came ---- */
	await Y.evaluate(() => __t.goPlace("my"));
	await ready(Y, "home");
	await see(Y, "#bcard");
	await ok("the owner is told by name who came", /そらさんが遊びに来ました/.test(await text(Y, "#bcard")), await text(Y, "#bcard"));
	await W(500);
	await shot(Y, "came");
	await tap(Y, "#bcard .x");
	await Y.evaluate(() => __t.goPlace("city"));
	await ready(Y, "town");
	await Y.evaluate(() => __t.goPlace("my"));
	await ready(Y, "home");
	await W(3500);
	await ok("…once", !(await see(Y, "#bcard", 300)), await text(Y, "#bcard"));
	/* ---- the app is put away in My Home, and a friend comes meanwhile ---- */
	const g = await ghost(),
		[a1, a2] = [g.id, await uid(Y)].sort();
	await sql(`insert into profiles(user_id,name,handle,color) values('${g.id}','みお','palmio','#4f96e0') on conflict (user_id) do update set name=excluded.name,handle=excluded.handle; insert into friendships(a,b,status,requested_by) values('${a1}','${a2}','accepted','${a1}')`);
	await Y.evaluate(() => __lock(true));
	await g.call("home_visit", {p_who: await handle(Y)});
	await Y.evaluate(() => __lock(false));
	await W(3000);
	await ok("a glance at another app: nothing is asked anew", !(await see(Y, "#bcard", 300)), await text(Y, "#bcard"));
	await Y.evaluate(() => __lock(true));
	await world(6, Y, S);
	await Y.evaluate(() => __lock(false));
	await ok("the app was away for six minutes: who came meanwhile is told", !!(await until(async () => /みおさんが遊びに来ました/.test(await text(Y, "#bcard")), 20e3)), await text(Y, "#bcard"));
	await Y.evaluate(() => (document.getElementById("bcard").hidden = true));
	/* ---- a change of the garden, the switch ---- */
	const n0 = (await calls("home_save")).length;
	await Y.evaluate(() => {
		__t.MC.items.push({k: 99, t: "statue", x: 17, z: 0, r: 0, p: 1});
		__t.Visit.sentAt = __t.Visit.lookAt = -1e9;
	});
	await until(async () => (await calls("home_save")).length > n0, 8e3);
	await W(3000);
	await ok("a change of the garden is sent once", (await calls("home_save")).length === n0 + 1, (await calls("home_save")).length - n0);
	await Y.evaluate(() => (location.hash = "#prefs/data"));
	await see(Y, "#pvHome");
	await ok("設定 has the switch, and it is on", await Y.evaluate(() => document.getElementById("homeOn").checked));
	await Y.evaluate(() => document.getElementById("pvHome").scrollIntoView({block: "center"}));
	await W(400);
	await shot(Y, "switch");
	await Y.evaluate(() => document.getElementById("homeOn").click());
	await until(() => said(Y, "だれにも見えません"), 6e3);
	await page(S);
	await ok("off: the friends page forgets the home at once", !!(await until(async () => !/遊びに行ける家/.test(await text(S, "#friends")), 8e3)));
}

if (PART === "no") {
	const [Y, S] = await two();
	await ready(S, "town");
	await pals(Y, S);
	await garden(Y, NICE);
	await Y.evaluate(() => __t.Visit.show(true));
	const h = await handle(Y),
		stay = async what => {
			await until(() => said(S, "いまは、この家に行けません"), 12e3);
			/* on a slow line the cover was up: it fades while the sentence is read */
			await until(() => S.evaluate(() => document.getElementById("travel").hidden), 3e3);
			await ok(what, (await said(S, "いまは、この家に行けません")) && (await S.evaluate(() => __t.placeId() === "city" && !__t.Visit.of && document.getElementById("travel").hidden)), await S.evaluate(() => JSON.stringify([__t.placeId(), document.getElementById("travel").hidden, __t.Visit.going, __t.msgs])));
			await S.evaluate(() => (__t.msgs.length = 0));
		};
	/* the data of others: every kind of nonsense is left out */
	await S.evaluate(() => (__t.msgs.length = 0));
	const r = await S.evaluate(() => {
		const V = __t.Visit,
			bad = {
				name: "<img src=x onerror=alert(1)>",
				color: "red",
				look: {hair: {id: "nothing", color: "javascript:"}, skin: {a: 1}, eyes: 1e9, top: 7, x: "y"},
				items: [["bench", 9, 9, 0], ["bench", 19, 9, 0], ["constructor", 1, 1, 0], ["ufo", 3, 9, 0], ["tree", 1.5, 2, 0], ["tree", -1, 2, 0], ["tree", 6, 9, 4], "x", null, ["tree", "6", 9, 0]]
			};
		return [V.read(bad, "yui"), V.read(null, "a"), V.read({items: "x"}, "a"), V.read({items: []}, "a")];
	});
	await ok("broken things are left out, a broken look becomes the plain one", r[0].items.length === 1 && r[0].color === "" && !!r[0].look && r[1] === null && r[2] === null && r[3].items.length === 0, JSON.stringify(r[0]).slice(0, 200));
	/* turned off while the page is open */
	await page(S);
	await see(S, "#friends .vs-f");
	await Y.evaluate(() => __t.Visit.show(false));
	await tap(S, "#friends .vs-f");
	await stay("turned off a moment ago: one quiet sentence, and everything as before");
	/* no connection */
	await Y.evaluate(() => __t.Visit.show(true));
	await net("down");
	await S.evaluate(h => __t.Visit.go(h), h);
	await stay("no connection: the same sentence");
	await net("ok");
	await S.evaluate(() => __t.Presence.wakeUp());
	await Y.evaluate(() => __t.Presence.wakeUp());
	await online(S);
	await online(Y);
	/* no friend any more, during the visit */
	await go(S);
	await S.evaluate(() => __t.Visit.drop(() => false));
	await ready(S, "town");
	await ok("no friend any more: the visit is over", !(await S.evaluate(() => __t.visiting())));
	await sql("delete from friendships");
	await S.evaluate(h => __t.Visit.go(h), h);
	await stay("…and nobody else gets in");
	await pals(Y, S);
	/* the question on small screens */
	await sql("delete from homes");
	await Y.evaluate(() => {
		__t.Visit.asked = false;
		__t.Visit.keep({say: undefined, on: undefined, srv: undefined, askD: "", asks: 0});
		__t.goPlace("my");
	});
	await Y.evaluate(() => __t.Visit.state());
	for (const [w, h] of [[320, 568], [844, 390], [844, 340], [667, 375], [640, 360], [568, 320]]) {
		await Y.setViewportSize({width: w, height: h});
		await Y.evaluate(() => (__t.Visit.keep({askD: "", asks: 0}), (document.getElementById("bcard").hidden = true), __t.Visit.card()));
		await W(500);
		const q = await Y.evaluate(() => {
			const r = document.getElementById("bcard").getBoundingClientRect();
			const g = document.createRange();
			g.selectNodeContents(document.getElementById("bcT"));
			const x = document.querySelector("#bcard .x").getBoundingClientRect(),
				hit = [...g.getClientRects()].some(b => b.right > x.left && b.bottom > x.top && b.top < x.bottom);
			return [...[r.top, r.bottom, r.left, r.right].map(Math.round), hit ? "the button lies on the title" : ""];
		});
		const over = await free(Y, "#bcard .acts .btn", "#bcard .x");
		await ok(`the question fits at ${w}x${h}, and both answers can be pressed at once`, /見せますか/.test(await text(Y, "#bcard")) && q[0] >= 0 && q[1] <= h && q[2] >= 0 && q[3] <= w && !q[4] && !over, q.join() + " " + over);
		await shot(Y, `ask-${w}`);
	}
	/* closed without an answer: not again on this day, and never more than on three days */
	const asks = (askD, asks) => Y.evaluate(([askD, asks]) => (__t.Visit.keep({askD: askD ?? __t.Visit.mem.askD, asks}), (document.getElementById("bcard").hidden = true), __t.Visit.card(), !document.getElementById("bcard").hidden), [askD, asks]);
	await tap(Y, "#bcard .x");
	await ok("the question closed with ✕: not again on this day, the next day once more, on a fourth day never", (await asks(null, 1)) === false && (await asks("2026-01-01", 2)) === true && (await asks("2026-01-01", 3)) === false);
	await Y.evaluate(() => (document.getElementById("bcard").hidden = true));
	await Y.evaluate(() => __t.goPlace("city"));
	await Y.evaluate(() => __t.Visit.show(true));
	/* the lock for families */
	await go(S);
	await S.evaluate(() => {
		Object.defineProperty(__t.Lock, "on", {get: () => true, configurable: true});
		__t.Visit.shut();
	});
	await ready(S, "town");
	await page(S);
	await W(1200);
	await ok("under the lock for families nothing of this is there", !(await S.evaluate(() => __t.Visit.on)) && !/遊びに行ける家/.test(await text(S, "#friends")));
	await S.evaluate(() => delete __t.Lock.on);
	/* 400 things, an empty garden, a device without 3D */
	await S.evaluate(() => (__t.msgs.length = 0));
	const full = [];
	for (let x = 0; x < 20; x++) for (let z = 0; z < 20; z++) if (!(x < 5 && z < 6)) full.push([["flower", "tree", "bush", "lamp", "path"][(x * 3 + z) % 5], x, z, x % 4]);
	await garden(Y, full);
	await Y.evaluate(() => __t.Visit.send());
	await go(S);
	await ok("a garden with every place taken", (await S.evaluate(() => __t.Visit.of?.items.length)) === full.length, full.length);
	await W(1200);
	await shot(S, "full");
	await S.evaluate(() => __t.Visit.end());
	await ready(S, "town");
	const N = await user("localhost", "のあ", {...base}, {vp: PHONE.viewport, q: "?3d", route: p => p.route(/three\.module|three\.core/, r => r.abort())});
	await online(N);
	await pals(Y, N);
	await until(() => N.evaluate(() => __t.Circle.lv >= 16), 20e3);
	await N.evaluate(() => __t.goPlace("city"));
	const was = await saved(N),
		me = await uid(N);
	await N.evaluate(h => __t.Visit.go(h), h);
	await ok("without 3D: the sentence, and back where one was", !!(await until(() => said(N, "いまは、この家に行けません"), 30e3)) && !(await N.evaluate(() => __t.visiting())) && (await saved(N)) === was && !(await calls("home_visit")).some(c => c.user === me), await N.evaluate(() => JSON.stringify([__t.placeId(), __t.Visit.on, __t.msgs])));
	await until(() => N.evaluate(() => (__t.Visit.openAt = -1e9, __t.Visit.readOpen(), __t.Visit.open.length)), 20e3);
	await page(N);
	await W(800);
	const offered = /遊びに行ける家/.test(await text(N, "#friends"));
	await N.evaluate(() => (__t.No3D.why = "gl", __t.Friends.render()));
	await W(400);
	await ok("without a connection the home is offered again; a device that cannot draw 3D is offered none", offered && !/遊びに行ける家/.test(await text(N, "#friends")), String(offered));
	/* an older database */
	await S.evaluate(() => (__t.Circle.lv = 15));
	await page(S);
	await W(1000);
	await ok("an older database: no word about homes", !/遊びに行ける家/.test(await text(S, "#friends")) && !(await S.evaluate(() => __t.Visit.on)));
}

if (PART === "safe") {
	const Y = await user("127.0.0.1", "ゆい", {...base, color: "#5fae7c", avatar: {hair: 4, hc: 4, skin: 0, eyes: 1}}, {vp: PHONE.viewport}),
		S = await user("localhost", "そら", base, {vp: PHONE.viewport});
	await ok("both are online", (await online(Y)) && (await online(S)));
	for (const p of [Y, S]) {
		await until(() => p.evaluate(() => __t.Friends.ready && !__t.switching && __t.Circle.lv >= 16), 30e3);
		await toTown(p);
	}
	await pals(Y, S);
	const y = await uid(Y),
		/* what the server says: is the home open? */
		open = async () => (await sql(`select shown from homes where user_id='${y}'`))[0]?.shown === true,
		/* time to look at the garden again, without waiting for the minute between two saves */
		soon = p => p.evaluate(() => (__t.Visit.sentAt = __t.Visit.lookAt = -1e9)),
		more = (p, x) => p.evaluate(x => __t.MC.items.push({k: 900 + x, t: "flower", x, z: 19, r: 0, p: 1}), x);
	/* ---- what the app takes over from others ---- */
	const own = await Y.evaluate(async () => {
		const V = __t.Visit,
			AVM = await import("/js/avatar.js"),
			mine = V.mine(),
			odd = V.look({top: {id: "constructor", color: "__proto__"}, hair: {id: "__proto__"}, headwear: {id: AVM.CATALOG.find(x => x.slot === "top").id}}),
			gone = [];
		for (const s of AVM.SLOTS)
			for (const x of AVM.CATALOG.filter(x => x.slot === s)) if (V.look({[s]: {id: x.id, color: null}})[s]?.id !== x.id && AVM.normalize({v: AVM.AVATAR_V, [s]: {id: x.id, color: null}})[s]?.id === x.id) gone.push(x.id);
		return {
			first: [mine.items.length, V.read({items: mine.items}).items.length],
			clothes: gone,
			strange: JSON.stringify([odd.headwear, odd.top?.id === "constructor", odd.hair?.id === "__proto__", !!V.look([]) && !!V.look("x") && !!V.look(null)]),
			one: V.read({items: Array.from({length: 400}, () => ["tree", 9, 9, 0])}).items.length,
			house: V.read({items: [["tree", 0, 0, 0], ["bench", 4, 5, 0], ["tree", 5, 5, 0]]}).items.map(i => i.x + "," + i.z).join(" ")
		};
	});
	await ok("the first garden arrives with everything in it", own.first[0] > 0 && own.first[0] === own.first[1], own.first.join());
	await ok("every piece of clothing arrives, too", !own.clothes.length, own.clothes.slice(0, 5).join());
	await ok("a hat that is a shirt, names from inside the language: left out", own.strange === "[null,false,false,true]", own.strange);
	await ok("400 things on one place are one, and nothing stands on the house", own.one === 1 && own.house === "5,5", own.one + " | " + own.house);
	/* ---- two windows of the same student ---- */
	await Y.evaluate(() => __t.Visit.show(true));
	await ok("見せる: open", await open());
	const Y2 = await user("127.0.0.1", "ゆい", base, {ctx: Y.context(), vp: PHONE.viewport});
	await until(() => Y2.evaluate(() => __t.Visit?.mem.on === true), 20e3);
	await ok("a second window knows that it is open", await Y2.evaluate(() => __t.Visit.mem.on === true));
	await until(() => Y2.evaluate(() => __t.Presence.online && __t.Circle.lv >= 16), 40e3);
	await Y2.evaluate(() => __t.Visit.show(false));
	await ok("見せない in the second window: closed", !(await open()));
	await more(Y, 1);
	await soon(Y);
	await W(4000);
	await ok("…and a new flower in the first window does not open it again", !(await open()) && !(await Y.evaluate(() => __t.Visit.mem.on)));
	await Y2.close();
	/* ---- a save on a slow line comes after 見せない ---- */
	await online(Y);
	await Y.evaluate(() => __t.Visit.show(true));
	await ok("open again", await open());
	let held = null;
	await Y.route("**/rpc/home_save", async r => {
		const p = r.request().postDataJSON()?.p;
		if (p && !("on" in p) && !held) {
			await new Promise(go => (held = go));
		}
		await r.continue();
	});
	await more(Y, 2);
	await soon(Y);
	await until(() => held, 9e3);
	await ok("a new flower is on its way", !!held);
	await Y.evaluate(() => __t.Visit.show(false));
	await ok("見せない meanwhile: closed", !(await open()));
	held?.();
	await W(1500);
	await ok("…the late save does not open it", !(await open()) && (await Y.evaluate(() => __t.Visit.mem.on)) === false, await Y.evaluate(() => JSON.stringify(__t.Visit.mem)));
	/* on, off, on, off: the last one counts */
	await Y.evaluate(() => Promise.all([true, false, true, false].map(v => __t.Visit.show(v))));
	await ok("four quick taps: the last one counts", !(await open()));
	await Y.evaluate(() => Promise.all([true, false, true].map(v => __t.Visit.show(v))));
	await ok("three quick taps: open", await open());
	/* ---- the lock for families ---- */
	await lock(Y, true);
	await soon(Y);
	await until(async () => !(await open()), 9e3);
	await ok("the lock for families closes the home", !(await open()));
	await more(Y, 3);
	await soon(Y);
	await W(3000);
	await ok("…it stays closed as long as the lock is on", !(await open()));
	await lock(Y, false);
	await soon(Y);
	await until(open, 9e3);
	await ok("…and is open again afterwards, as the student wanted it", await open());
	/* a phone that knows nothing yet (the account has moved there), already locked */
	await lock(Y, true);
	await Y.evaluate(() => {
		__t.Visit.keep({say: undefined, on: undefined, srv: undefined, sent: undefined});
		__t.Visit.knew = null;
	});
	await soon(Y);
	await until(async () => !(await open()), 12e3);
	await ok("a new phone with the lock on asks and closes it, too", !(await open()), await Y.evaluate(() => JSON.stringify(__t.Visit.mem)));
	await lock(Y, false);
	await soon(Y);
	await until(open, 9e3);
	/* a phone that has forgotten everything, without a lock: the switch says how it is */
	await Y.evaluate(() => {
		__t.Visit.keep({say: undefined, on: undefined, srv: undefined, sent: undefined});
		__t.Visit.knew = null;
	});
	await until(() => Y.evaluate(() => __t.Visit.mem.on === true), 9e3);
	await Y.evaluate(() => (location.hash = "#prefs/data"));
	await see(Y, "#pvHome");
	await ok("a phone that knows nothing asks once: the switch in 設定 is on", await Y.evaluate(() => document.getElementById("homeOn").checked));
	/* somebody whom the operator has stopped can still close it */
	await sql(`insert into user_bans (user_id, n, until, key) values ('${y}', 1, now() + interval '7 days', md5('test')); update chat_members set banned_until = now() + interval '7 days' where user_id = '${y}'`);
	await Y.evaluate(() => __t.Safe.read());
	await ok("a stopped student: the stop is known", await Y.evaluate(() => !!__t.Safe.ban() && !__t.Visit.on));
	await W(600);
	await ok("…still finds the switch, and can close the home with it", (await see(Y, "#pvHome", 4000)) && (await Y.evaluate(() => (document.getElementById("homeOn").click(), __t.Visit.line.then(() => true)))) && !(await open()), await Y.evaluate(() => JSON.stringify([__t.Visit.mem, __t.msgs.slice(-2)])));
}

if (PART === "lost") {
	const Y = await user("127.0.0.1", "ゆい", base, {vp: PHONE.viewport}),
		N = await user("localhost", "ゆい", base, {vp: PHONE.viewport});
	await ok("both are online", (await online(Y)) && (await online(N)));
	for (const p of [Y, N]) {
		await until(() => p.evaluate(() => __t.Friends.ready && !__t.switching && __t.Circle.lv >= 16 && __t.Visit.mem.srv === null), 30e3);
		await toTown(p);
	}
	const g = await ghost(),
		y = await uid(Y),
		n = await uid(N),
		friend = async u => {
			const [a, c] = [u, g.id].sort();
			await sql(`insert into friendships(a,b,status,requested_by) values('${a}','${c}','accepted','${a}') on conflict do nothing`);
		},
		/* what a friend sees, not only what stands in the table */
		open = async () => /"h"/.test(JSON.stringify(await g.call("homes_open"))),
		mem = p => p.evaluate(() => JSON.stringify([__t.Visit.mem, __t.Visit.rest, __t.msgs.slice(-3)])),
		/* the device is certain of the server, and for "closed" nothing may be on its way any more that would open it */
		sure = (p, v) => until(() => p.evaluate(v => __t.Visit.mem.srv === v && (v || __t.Visit.shutUp), v), 9e3),
		wish = p => p.evaluate(() => __t.Visit.mem.on),
		later = p => p.evaluate(() => (__t.Visit.rest.at = 0)),
		text1 = p => p.evaluate(() => (__t.Safe.card(), [document.getElementById("homeOn").checked, document.getElementById("homeP").textContent].join()));
	await friend(y);
	for (const p of [Y, N]) await p.evaluate(() => __t.Friends.refresh());
	/* what happens to the requests about the own home: "" nothing, "lose": the server hears it, the answer gets lost, "cut": it never arrives, "wait": it is held until let go, "hang": it arrives when the app has given it up long ago. on: only this word */
	let mode = "",
		word = null,
		held = [];
	const line = p => p.route(/rpc\/home_(save|state)/, async r => {
			const v = r.request().postDataJSON()?.p?.on,
				k = r.request().url().includes("home_state") ? "state" : v;
			if (!mode || (word !== null && word !== k)) return r.continue();
			if (mode === "cut") return r.abort();
			/* it stays in the line, and the app gives it up. Let go, it arrives all the same: what does the server say? */
			if (mode === "hang") {
				const q = r.request();
				return void held.push(async () => {
					const a = await fetch(q.url(), {method: "POST", headers: await q.allHeaders(), body: q.postData()});
					await r.abort().catch(() => {});
					return a.json();
				});
			}
			if (mode === "lose") {
				await r.fetch();
				return r.abort();
			}
			await new Promise(go => held.push(go));
			await r.continue();
		}),
		free = () => {
			mode = "";
			for (const go of held.splice(0)) go();
		};
	await line(Y);
	/* ---- 見せる, and the answer gets lost ---- */
	[mode, word] = ["lose", true];
	await Y.evaluate(() => __t.Visit.show(true));
	mode = "";
	await ok("見せる without an answer: the switch stays off, and it is said that it did not work", (await wish(Y)) !== true && (await said(Y, "うまくいきませんでした")), await mem(Y));
	await ok("…so the home that has opened all the same is closed again at once", !!(await until(async () => !(await open()), 5e3)) && !!(await sure(Y, false)), await mem(Y));
	await Y.evaluate(() => __t.Visit.show(true));
	await ok("once more on a good line: open", (await open()) && (await wish(Y)) === true);
	/* ---- a slow line: the switch stays where it was put, and says that the app is waiting ---- */
	await Y.evaluate(() => __t.Visit.show(false));
	[mode, word] = ["wait", null];
	await Y.evaluate(() => {
		const b = document.getElementById("homeOn");
		b.checked = true;
		b.dispatchEvent(new Event("change", {bubbles: true}));
	});
	await W(1200);
	const slow = await text1(Y);
	await until(() => held.length, 5e3);
	free();
	await ok("見せる on a slow line: until the answer comes the switch says that it is being prepared", slow === "true,準備しています…" && !!(await until(async () => /^true,見えるのは/.test(await text1(Y)), 9e3)) && (await open()), slow + " | " + (await text1(Y)));
	/* 見せない before that answer: the sentence goes with the switch. Read as it stands there, without drawing it again */
	const stands = p => p.evaluate(() => [document.getElementById("homeOn").checked, document.getElementById("homeP").textContent].join()),
		flip = (p, v) => p.evaluate(v => {
			const b = document.getElementById("homeOn");
			b.checked = v;
			b.dispatchEvent(new Event("change", {bubbles: true}));
		}, v);
	await Y.evaluate(() => __t.Visit.show(false));
	[mode, word] = ["wait", null];
	await flip(Y, true);
	await W(900);
	const before = await stands(Y);
	await flip(Y, false);
	await W(100);
	const after = await stands(Y);
	await until(() => held.length, 5e3);
	free();
	await ok("見せない before that answer: the sentence changes at once with the switch", before === "true,準備しています…" && /^false,見えるのは/.test(after) && !!(await sure(Y, false)) && !(await open()), before + " | " + after);
	/* ---- 見せる hangs somewhere on its way and arrives when everybody has forgotten it ---- */
	for (const [what, press] of [["the app has given it up", false], ["見せない was pressed meanwhile", true]]) {
		await Y.evaluate(() => __t.Visit.show(false));
		[mode, word] = ["hang", true];
		const said1 = Y.evaluate(() => __t.Visit.show(true));
		await until(() => held.length, 9e3);
		if (press) {
			await W(1200);
			await Y.evaluate(() => void __t.Visit.show(false));
		}
		await said1;
		await sure(Y, false);
		mode = "";
		const shut = !(await open()),
			got = await Promise.all(held.splice(0).map(go => go()));
		await W(1500);
		await ok(`見せる hangs on its way, ${what}: it arrives late and opens nothing`, shut && !(await open()) && got.join() === "old" && (await wish(Y)) === false, got.join() + " " + (await mem(Y)));
	}
	await Y.evaluate(() => __t.Visit.show(true));
	await ok("once more: open", await open());
	/* ---- 見せない, and nothing arrives ---- */
	[mode, word] = ["cut", null];
	await Y.evaluate(() => (__t.msgs.length = 0, __t.Visit.show(false)));
	await ok("見せない on a dead line: the switch is off, and it says honestly that friends will see nothing as soon as there is a connection", (await wish(Y)) === false && (await said(Y, "つながりしだい")) && (await text1(Y)) === "false,つながりしだい、だれにも見えなくなります", (await text1(Y)) + " " + (await mem(Y)));
	await W(2500);
	const n1 = (await calls("home_save")).length;
	mode = "";
	await W(3000);
	await ok("…it is not tried every second", (await calls("home_save")).length === n1);
	await later(Y);
	await ok("…it is tried until the server has heard it", !!(await until(async () => !(await open()), 5e3)) && !!(await sure(Y, false)) && /^false,見えるのは/.test(await text1(Y)), await text1(Y));
	/* the same, and the phone is put away: the pause does not count */
	await Y.evaluate(() => __t.Visit.show(true));
	await ok("open again", await open());
	mode = "cut";
	await Y.evaluate(() => __t.Visit.show(false));
	mode = "";
	await Y.evaluate(() => __lock(true));
	await ok("the phone is put away: it is sent at that moment", !!(await until(async () => !(await open()), 3e3)), await mem(Y));
	await Y.evaluate(() => __lock(false));
	await online(Y);
	/* ---- the lock for families, quickly on and off ---- */
	await Y.evaluate(() => __t.Visit.show(true));
	await lock(Y, true);
	await ok("lock: closed within seconds", !!(await until(async () => !(await open()), 4e3)), await mem(Y));
	await lock(Y, false);
	await ok("no lock any more: open again within seconds", !!(await until(open, 4e3)), await mem(Y));
	await lock(Y, true);
	await ok("the lock again, a moment later: closed within seconds, too", !!(await until(async () => !(await open()), 4e3)), await mem(Y));
	await lock(Y, false);
	await until(open, 25e3);
	/* ---- the lock is set where there is no connection: friends still see the home, and the lock does not say that they do not ---- */
	const lockSays = p => p.evaluate(() => document.getElementById("lkSay").textContent);
	[mode, word] = ["cut", null];
	await lock(Y, true);
	await W(1500);
	const early = await lockSays(Y),
		stillOpen = await open();
	mode = "";
	await later(Y);
	await ok("the lock without a connection: it says that friends will see nothing as soon as there is one", stillOpen && /つながりしだい見えなくなります/.test(early) && !/いまは見えません/.test(early), early);
	await ok("…and that nobody can see the home when the server has heard it", !!(await until(async () => /いまは見えません/.test(await lockSays(Y)), 9e3)) && !(await open()), await lockSays(Y));
	/* the lock is taken off, and while the home opens again 見せない is pressed */
	[mode, word] = ["wait", true];
	await lock(Y, false);
	await until(() => held.length, 5e3);
	const press = Y.evaluate(() => __t.Visit.show(false));
	await W(600);
	free();
	await press;
	await W(1500);
	await ok("見せない while the home was opening again after the lock: closed, and the switch is off", !(await open()) && (await wish(Y)) === false && !!(await sure(Y, false)), await mem(Y));
	/* the answer to the opening after the lock gets lost, and the lock comes back */
	await Y.evaluate(() => __t.Visit.show(true));
	await lock(Y, true);
	await until(async () => !(await open()), 4e3);
	[mode, word] = ["lose", true];
	await lock(Y, false);
	await until(open, 4e3);
	await W(500);
	mode = "";
	const lostOne = await open();
	await lock(Y, true);
	await ok("the answer to the opening after the lock got lost, then the lock again: closed", lostOne && !!(await until(async () => !(await open()), 4e3)), await mem(Y));
	/* locked and at once put away */
	await lock(Y, false);
	await until(open, 25e3);
	/* … and its answer has come: a phone that is put away while that is still on its way is not certain of anything until it is taken out again */
	await until(() => Y.evaluate(() => __t.Visit.mem.srv === true && !__t.Visit.mem.fly?.length), 9e3);
	await ok("the wish of the student has outlived all this", (await open()) && (await wish(Y)) === true, await mem(Y));
	await Y.evaluate(() => {
		__t.P.lock = {s: "a".repeat(32), h: "b".repeat(64), at: Date.now(), n: 0, w: 0, free: 0};
		__t.Safe.card();
		__lock(true);
	});
	await ok("locked, and the phone put away in the same moment: closed", !!(await until(async () => !(await open()), 3e3)), await mem(Y));
	await ok("…and the lock says so, without being asked again", !!(await until(async () => /いまは見えません/.test(await lockSays(Y)), 3e3)), await lockSays(Y));
	await Y.evaluate(() => __lock(false));
	await lock(Y, false);
	await online(Y);
	await until(open, 9e3);
	/* ---- a phone that knows nothing, and the question fails ---- */
	const blank = () => Y.evaluate(() => {
		__t.Visit.keep({say: undefined, on: undefined, srv: undefined, sent: undefined});
		__t.Visit.knew = null;
		__t.Visit.rest.k = null;
	});
	[mode, word] = ["cut", "state"];
	await blank();
	await W(2500);
	const n2 = (await calls("home_state")).length;
	mode = "";
	await later(Y);
	await ok("the question how it is has failed: asked again, and the switch is on", !!(await until(async () => (await wish(Y)) === true, 5e3)) && (await calls("home_state")).length > n2, await mem(Y));
	mode = "cut";
	await blank();
	await lock(Y, true);
	await ok("the same under the lock: closed even so", !!(await until(async () => !(await open()), 5e3)), await mem(Y));
	mode = "";
	await lock(Y, false);
	await later(Y);
	await until(async () => (await wish(Y)) !== undefined, 9e3);
	/* ---- two windows that both do not know it for certain ---- */
	await Y.evaluate(() => __t.Visit.show(true));
	const Y2 = await user("127.0.0.1", "ゆい", base, {ctx: Y.context(), vp: PHONE.viewport});
	await until(() => Y2.evaluate(() => __t.Presence.online && __t.Circle.lv >= 16), 40e3);
	await Y.evaluate(() => (__t.Visit.keep({srv: undefined}), (__t.Visit.rest.k = null)));
	await ok("two windows find out together", !!(await until(() => Y.evaluate(() => __t.Visit.mem.srv === true), 25e3)) && (await open()), await mem(Y));
	await Promise.all([Y.evaluate(() => __t.Visit.show(true)), Y2.evaluate(() => __t.Visit.show(false))]);
	await W(4000);
	await ok("見せる in one window and 見せない in the other at the same time: the switch says what is there", (await open()) === (await wish(Y)) && (await wish(Y)) === (await wish(Y2)), await mem(Y));
	/* one window stands still and does not know yet that 見せない was pressed in the other one: pressed there, too, it does not turn it back */
	for (const p of [Y, Y2]) {
		await p.evaluate(() => (location.hash = "#prefs/data"));
		await see(p, "#homeOn");
		await p.evaluate(() => document.getElementById("pvHome").scrollIntoView({block: "center"}));
	}
	await Y.evaluate(() => __t.Visit.show(true));
	await until(() => Y2.evaluate(() => document.getElementById("homeOn").checked), 5e3);
	await W(600);
	const mid = p => p.evaluate(() => {
			const r = document.getElementById("homeOn").getBoundingClientRect();
			return [r.x + r.width / 2, r.y + r.height / 2];
		}),
		[at1, at2] = [await mid(Y), await mid(Y2)],
		busy = Y.evaluate(() => {
			const end = performance.now() + 8e3;
			while (performance.now() < end);
			return document.getElementById("homeOn").checked;
		});
	await W(500);
	await Y2.mouse.click(...at2);
	await ok("見せない in the second window, while the first one stands still", !!(await until(async () => !(await open()), 5e3)));
	const second = Y.mouse.click(...at1);
	await ok("(the first one still shows 見せる)", (await busy) === true);
	await second;
	await W(3e3);
	await ok("見せない in the first one, too: the home stays closed, and both say so", !(await open()) && !(await wish(Y)) && !(await wish(Y2)) && !(await Y.evaluate(() => document.getElementById("homeOn").checked)), await mem(Y));
	await Y2.close();
	await Y.evaluate(() => __t.Visit.show(true));
	await ok("open", await open());
	/* ---- the move to a new phone that knows of its own empty account ---- */
	await ok("the new phone has asked for itself: nobody has answered there yet", (await N.evaluate(() => JSON.stringify([__t.Visit.mem.on, __t.Visit.mem.srv]))) === "[null,null]", await mem(N));
	await friend(n);
	const code = await Y.evaluate(async () => (await __t.Move.make()) || __t.Move.mine.code);
	/* 見せない on the old phone, and at this moment nothing arrives */
	[mode, word] = ["cut", null];
	await Y.evaluate(() => (__t.msgs.length = 0, __t.Visit.show(false)));
	await N.evaluate(async code => {
		const x = await __t.Move.take(code);
		if (typeof x === "string") throw new Error(x);
		__t.Move.put(x);
	}, code).catch(e => /context|navigat/i.test(e.message) || console.log("     " + e.message));
	await N.waitForFunction(() => window.__t?.Friends.ready, null, {timeout: 60e3});
	await until(() => N.evaluate(() => __t.Presence.online && __t.Circle.lv >= 16), 30e3);
	await ok("after the move the new phone knows that the home is open", !!(await until(async () => (await wish(N)) === true, 9e3)) && (await open()), await mem(N));
	await lock(N, true);
	await ok("…and its lock closes it", !!(await until(async () => !(await open()), 5e3)), await mem(N));
	await lock(N, false);
	await until(open, 9e3);
	/* ---- the old phone has a line again: it cannot change the home any more, and says so ---- */
	mode = "";
	await later(Y);
	await ok("見せない came too late on the old phone: it is said that only the new one can change it", !!(await until(() => said(Y, "この家は、新しいスマホに引っこしました"), 40e3)) && (await open()), await mem(Y));
	await Y.evaluate(() => (location.hash = "#prefs/data"));
	await see(Y, "#pvHome");
	await ok("…設定 says the same, and has no switch there, nor any other for what stands on the server", /新しいスマホに引っこしました/.test(await text(Y, "#homeP")) && !(await see(Y, "#homeOn", 300)) && !(await Y.evaluate(() => ["pvRoom", "pvAsk", "pvSoc", "pvTot", "pvBlk"].some(i => document.getElementById(i).checkVisibility()))), await text(Y, "#pvHome"));
	await ok("…and the lock of the old phone promises nothing about that home", !/家/.test(await Y.evaluate(() => (__t.Visit.keep({say: undefined, on: true}), __t.Safe.card(), document.getElementById("lkSay").textContent))), await lockSays(Y));
	/* the same, heard only at the moment when the data of the device are being deleted */
	const told = await Y.evaluate(async () => {
		Object.assign(__t.Presence, {left: false, lost: false});
		__t.Visit.keep({say: undefined, on: true, srv: true, bye: 0});
		return [await __t.Visit.bye(), __t.Presence.left];
	});
	await ok("…and says nothing about it when its data are deleted: it could not close it any more", told.join() === ",true", told.join());
	await Y.evaluate(() => (__t.Visit.keep({on: false}), __t.Safe.card()));
	await Y.evaluate(() => document.getElementById("pvHome").scrollIntoView({block: "center"}));
	await W(400);
	await shot(Y, "moved");
	/* ---- a phone that is emptied: once with a line, once without ---- */
	const Z = await user("localhost", "りん", base, {vp: PHONE.viewport});
	await online(Z);
	await until(() => Z.evaluate(() => __t.Friends.ready && !__t.switching && __t.Circle.lv >= 16), 30e3);
	const z = await uid(Z),
		at = async u => (await sql(`select shown from homes where user_id='${u}'`))[0]?.shown,
		empty = (p, first) => p.evaluate(async first => {
			if (first) Object.assign(__t.Presence, first);
			await __t.Wipe.phone();
			return document.querySelector("#askB [data-e=phone]")?.textContent || "";
		}, first).catch(() => "gone"),
		fresh = async (p, u) => {
			await until(() => p.evaluate(() => !!window.__t), 30e3);
			return !!(await until(() => p.evaluate(u => __t.Presence.uid && __t.Presence.uid !== u, u), 30e3));
		};
	for (const p of [N, Z]) await line(p);
	await Z.evaluate(() => __t.Visit.show(true));
	mode = "cut";
	for (const p of [N, Z]) await p.evaluate(() => __t.Wipe.open());
	const first = await empty(N);
	await W(300);
	await shot(N, "wipe");
	const inSight = await N.evaluate(() => {
		const r = document.querySelector("#askB [data-e=phone]").getBoundingClientRect(),
			d = document.getElementById("askD").getBoundingClientRect();
		return r.top >= d.top && r.bottom <= d.bottom + 1 && r.height > 10;
	});
	await ok("a phone is emptied without a line: first it says that friends would still see the home, in sight, and nothing is lost yet", inSight && /友だちに見えたままになります/.test(first) && (await open()) && (await uid(N)) === n, first);
	mode = "";
	/* 1 can be pressed, 1 says when it can be pressed */
	const one = p => p.evaluate(() => [!!document.querySelector("#askB [data-w=server]"), /つながっているときに消せます/.test(document.getElementById("askB").textContent)].join());
	await N.context().setOffline(true);
	await N.evaluate(() => __t.Presence.push(0));
	const off = !!(await until(async () => (await one(N)) === "false,true", 40e3));
	await N.context().setOffline(false);
	await ok("…the open sheet follows the connection: without one the data on the server cannot be deleted, and the button comes back with it", off && !!(await until(async () => (await one(N)) === "true,false", 40e3)), await one(N));
	/* on the same sheet: the line has gone and is back, and the page would only notice it after its next try */
	const lost = {lost: true, fails: 3, waitMs: 60e3, triedAt: 1e9};
	await until(() => N.evaluate(() => !__t.Presence.busy && __t.Presence.online), 20e3);
	await N.evaluate(x => Object.assign(__t.Presence, x), lost);
	/* once more in the moment of the press: a round that was still on its way may have found the line again */
	const gone = !!(await until(async () => (await one(N)) === "false,true", 5e3)),
		back = await empty(N, {...lost, triedAt: 0});
	await ok("…pressed when the line is back it says first that the data on the server can go too, and nothing is lost yet", gone && /いまは1も押せます/.test(back) && (await one(N)) === "true,false" && (await uid(N)) === n && (await open()), back);
	await empty(N);
	await ok("…then it closes the home first, and everything goes", !!(await until(async () => !(await open()), 9e3)) && (await fresh(N, n)));
	/* a session is running */
	await Z.evaluate(() => __t.start());
	const runs = await empty(Z);
	await Z.evaluate(() => __t.finish());
	await until(() => Z.evaluate(() => __t.S.phase === "idle"), 9e3);
	await ok("in the middle of a session nothing is deleted, and it is said when that is possible", /^集中が終わってから、もう一度押してください。$/.test(runs) && (await uid(Z)) === z, runs);
	/* the server keeps us waiting: closing the sheet calls it off */
	[mode, word] = ["hang", null];
	const both = async p => {
			await p.click("#askB [data-w=phone]");
			await W(500);
			await p.click("#askB [data-w=phone]");
			await W(400);
		},
		buttons = p => p.evaluate(() => [...document.querySelectorAll("#askB [data-w]")].map(b => b.dataset.w + (b.disabled ? " off " : b.getAttribute("aria-disabled") ? " works " : " on ") + b.textContent).join());
	await Z.evaluate(() => __t.Wipe.open());
	await both(Z);
	const works = await buttons(Z);
	await ok("while it works nothing else can be pressed, the button keeps the keyboard, and the word is said aloud", /^server off [^,]*,phone works 消しています…$/.test(works) && (await Z.evaluate(() => document.activeElement.dataset.w === "phone" && document.querySelector("#askB [data-say]").textContent === "消しています…")), works);
	await Z.click("#askD .close");
	await ok("closed meanwhile: a line says that nothing is deleted", !!(await until(() => said(Z, "消すのをやめました"), 3e3)));
	/* another question of the app takes the place of the sheet: what is typed there stays */
	await Z.evaluate(() => __t.Wipe.open());
	await both(Z);
	await Z.evaluate(() => __t.Ask.show("ためし", '<input id="zz">'));
	await Z.fill("#zz", "ABCD");
	await W(12e3);
	await ok("…nor when another question has come in its place, and that one stays as it is", (await uid(Z)) === z && (await Z.evaluate(() => document.getElementById("zz")?.value)) === "ABCD");
	await Z.click("#askD .close");
	await Z.evaluate(() => __t.Wipe.open());
	const again = await buttons(Z);
	await ok("…opened again the sheet stands as at the beginning", /^server on [^,]*,phone on この[^,]*も消す$/.test(again), again);
	word = null;
	/* this one has never heard how it is (a new phone, and no connection since): it does not say that there is nothing */
	mode = "cut";
	await Z.evaluate(() => (__t.Visit.keep({say: undefined, on: undefined, srv: undefined}), (__t.Visit.knew = null)));
	await Z.evaluate(() => __t.Wipe.open());
	const once = await empty(Z),
		still = await uid(Z);
	/* that the account has been stopped is heard only while the button is at work */
	await Z.evaluate(() => {
		const {Visit} = __t,
			bye = Visit.bye;
		Visit.bye = async () => (localStorage.setItem("focusfamily.v1.mark", '{"k":"0123456789abcdef"}'), bye.call(Visit));
	});
	await empty(Z);
	mode = "";
	await ok("a phone that does not know it says “if”; pressed once more without a line it is emptied all the same", /友だちに家を見せていたら、見えたままになります/.test(once) && still === z && (await at(z)) === true && (await fresh(Z, z)), once);
	await ok("…the mark of a stop stays, also when it has come in the last moment", (await Z.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.mark"))?.k)) === "0123456789abcdef");
}

if (PART === "near") {
	const [Y, S] = await two();
	await ready(S, "town");
	await pals(Y, S);
	await Y.evaluate(() => __t.Visit.show(true));
	const h = await handle(Y),
		G = {
			"a tree house": [["treehouse", 3, 6, 0]],
			"a café": [["cafe", 3, 6, 0]],
			"three trees": [["tree", 2, 6, 0], ["tree", 4, 6, 0], ["tree", 5, 6, 0]],
			"a small forest": [["tree", 0, 6, 0], ["sakura", 1, 6, 0], ["tree", 2, 6, 0], ["lamp", 3, 6, 0], ["sakura", 4, 6, 0], ["tree", 5, 6, 0], ["lamp", 5, 5, 0], ["tree", 5, 4, 0], ["sakura", 5, 3, 0], ["gazebo", 1, 7, 0], ["treehouse", 4, 7, 0]]
		};
	for (const [name, items] of Object.entries(G)) {
		await garden(Y, items);
		await ok(name + ": sent", (await Y.evaluate(() => __t.Visit.send())) === "ok");
		await S.evaluate(h => __t.Visit.go(h), h);
		await there(S);
		const out = [];
		for (const [w, hh] of [[390, 844], [320, 568], [844, 390], [1280, 800]]) {
			await S.setViewportSize({width: w, height: hh});
			await until(() => S.evaluate(() => !__t.Map3D.pair().hid), 12e3);
			const x = await S.evaluate(() => __t.Map3D.pair());
			out.push([`${w}x${hh}`, x.hid, x.away, x.az]);
			if (name === "a small forest") await shot(S, `near-${w}`);
		}
		await ok(name + " in front of the door hides nobody, at four sizes", out.every(o => !o[1]), JSON.stringify(out));
		await S.setViewportSize(PHONE.viewport);
		await S.evaluate(() => __t.Visit.end());
		await ready(S, "town");
	}
	/* ---- a garden without a free place, every kind of large thing: measured with an eye of its own ---- */
	const big = {treehouse: [3, 3], beacon: [3, 3], cafe: [4, 3], watertower: [2, 2], books: [4, 3], house: [3, 3], gazebo: [3, 3], statue: [2, 2], sakura: [1, 1], tree: [1, 1], vending: [1, 1]},
		kinds = Object.keys(big),
		taken = new Set(),
		most = [];
	for (let z = 0; z < 20; z++) for (let x = 0; x < 20; x++) for (let j = 0; j < kinds.length; j++) {
		const k = kinds[(most.length + j) % kinds.length],
			c = [];
		for (let a = 0; a < big[k][0]; a++) for (let b = 0; b < big[k][1]; b++) c.push([x + a, z + b]);
		if (c.some(([a, b]) => a > 19 || b > 19 || (a < 5 && b < 6) || taken.has(a + "," + b))) continue;
		for (const q of c) taken.add(q.join());
		most.push([k, x, z, 0]);
		break;
	}
	await garden(Y, most);
	await Y.evaluate(() => __t.Visit.send());
	for (const start of [[390, 844], [1280, 800]]) {
		await S.setViewportSize({width: start[0], height: start[1]});
		await S.evaluate(h => __t.Visit.go(h), h);
		await there(S);
		const out = [];
		for (const [w, hh, list] of [[390, 844], [320, 568], [844, 390], [1280, 800], [1280, 800, true]]) {
			await S.setViewportSize({width: w, height: hh});
			await S.evaluate(v => document.getElementById("friends").hidden === v && document.getElementById("b-friends").click(), !!list);
			await W(1500);
			await until(() => S.evaluate(() => !__t.Map3D.pair().hid), 12e3);
			out.push([`${w}x${hh}${list ? " and the list" : ""}`, ...(await bare(S))]);
			await shot(S, `most-${start[0]}-${w}${list ? "-list" : ""}`);
		}
		await ok(`${most.length} large things, begun at ${start.join("x")}: of both at least three quarters can be seen, whatever the size`, out.every(o => o[1] >= 75 && o[2] >= 75), out.map(o => o.join(" ")).join(" | "));
		await S.evaluate(() => (document.getElementById("friends").hidden || document.getElementById("b-friends").click(), __t.Visit.end()));
		await ready(S, "town");
	}
	await S.setViewportSize(PHONE.viewport);
	/* ---- the same home once more ---- */
	await S.evaluate(h => __t.Visit.go(h), h);
	await there(S);
	await page(S);
	await S.evaluate(h => __t.Visit.go(h), h);
	await W(500);
	await ok("the home where one is already: the panel closes and the garden is there", !(await see(S, "#friends", 300)) && (await S.evaluate(() => !!__t.Visit.of && __t.Map3D.pair().step === 2)));
	await S.evaluate(() => __t.Visit.end());
	await ready(S, "town");
	/* ---- a slow line: the way begins before the answer ---- */
	let late = null;
	await S.route("**/rpc/home_visit", async r => {
		await new Promise(go => (late = go));
		await r.continue();
	});
	await S.evaluate(h => void __t.Visit.go(h), h);
	await W(1200);
	await ok("a slow line: the way to the friend begins at once", /ゆいさんの家に向かっています/.test(await text(S, "#travel")), await text(S, "#travel"));
	late();
	await there(S);
	await S.evaluate(() => __t.Visit.end());
	await ready(S, "town");
	await Y.evaluate(() => __t.Visit.show(false));
	await S.evaluate(() => (__t.msgs.length = 0));
	late = null;
	await S.evaluate(h => void __t.Visit.go(h), h);
	await until(() => late, 5e3);
	await W(1200);
	late();
	await until(() => said(S, "いまは、この家に行けません"), 9e3);
	await until(() => S.evaluate(() => document.getElementById("travel").hidden), 9e3);
	await ok("…and when the answer is no: the sentence, and the town as before", (await said(S, "いまは、この家に行けません")) && (await S.evaluate(() => document.getElementById("travel").hidden && __t.placeId() === "city" && !__t.Visit.of)));
	await S.unroute("**/rpc/home_visit");
	/* ---- from a chair and back to it ---- */
	await Y.evaluate(() => __t.Visit.show(true));
	await S.evaluate(() => __t.switchMap("grand"));
	await ready(S, "room:grand");
	await until(() => S.evaluate(() => (__t.sit(20), __t.P.seat === 20)), 9e3);
	await until(() => S.evaluate(() => __t.Presence.room), 9e3);
	await S.evaluate(h => __t.Visit.go(h), h);
	await there(S);
	await ok("on a visit nobody holds a chair", await S.evaluate(() => __t.P.seat < 0));
	await S.evaluate(() => __t.Visit.end());
	await ready(S, "room:grand");
	await ok("back from the visit on the same chair", !!(await until(() => S.evaluate(() => __t.P.seat === 20), 9e3)), await S.evaluate(() => __t.P.seat));
}

if (PART === "turn") {
	const [Y, S] = await two();
	await ready(S, "town");
	await pals(Y, S);
	/* a lamp and trees before the door: some of them have to give way */
	await garden(Y, [["lamp", 2, 6, 0], ["lamp", 3, 6, 0], ["tree", 4, 6, 0], ["lamp", 5, 6, 0], ["tree", 5, 5, 0], ["sakura", 1, 6, 0], ["bench", 12, 12, 0]]);
	await Y.evaluate(() => __t.Visit.show(true));
	const h = await handle(Y),
		now = () => S.evaluate(() => JSON.stringify({place: __t.placeId(), seat: __t.P.seat, phase: __t.S.phase, switching: __t.switching, going: __t.Visit.going, way: !document.getElementById("travel").hidden, reward: !document.getElementById("reward").hidden, sheet: !document.getElementById("hudL").classList.contains("min")})),
		walking = () => until(() => S.evaluate(() => __t.switching && __t.visiting()), 15e3),
		quiet = () => until(() => S.evaluate(() => !__t.switching && !__t.Visit.going && document.getElementById("travel").hidden), 60e3),
		set = () => S.evaluate(h => void __t.Visit.go(h), h);
	/* ---- Back on the way ---- */
	const url = S.url();
	/* everything that stands on the cover is written down in the page itself: a look from outside every quarter of a second misses a sentence when the page is busy */
	await S.evaluate(() => {
		const e = document.getElementById("travel");
		globalThis.__way = [];
		new MutationObserver(() => e.hidden || __way.push(e.textContent.trim())).observe(e, {attributes: true, childList: true, characterData: true, subtree: true});
	});
	await set();
	await S.evaluate(
		() =>
			new Promise(go => {
				const i = setInterval(() => {
					if (!__t.switching || !__t.visiting()) return;
					clearInterval(i);
					history.back();
					go();
				}, 10);
			})
	);
	await quiet();
	const way = [...new Set(await S.evaluate(() => __way))];
	await ok("Back on the way: the cover says that one goes back", way.some(x => /もとの場所にもどっています/.test(x)), way.join(" | "));
	await ready(S, "town");
	await ok("…and one is where one was, the app is still open", (await S.evaluate(() => __t.placeId())) === "city" && S.url() === url, await now());
	let late = null;
	await S.route("**/rpc/home_visit", async r => {
		await new Promise(go => (late = go));
		await r.continue().catch(() => {});
	});
	await set();
	await W(900);
	const cover = await text(S, "#travel");
	await S.evaluate(() => history.back());
	await ok("Back while the answer is still on its way: the cover goes at once, one stays", /向かっています/.test(cover) && !!(await until(() => S.evaluate(() => document.getElementById("travel").hidden && !__t.Visit.going), 3e3)) && (await S.evaluate(() => __t.placeId())) === "city" && S.url() === url, await now());
	late();
	await S.unroute("**/rpc/home_visit");
	await W(1500);
	await ok("…also when the answer comes in the end", (await S.evaluate(() => __t.placeId())) === "city" && (await S.evaluate(() => document.getElementById("travel").hidden)), await now());
	/* ---- the card after a session ---- */
	await S.evaluate(() => __t.switchMap("class"));
	await ready(S, "room:class");
	await until(() => S.evaluate(() => (__t.sit(3), __t.P.seat === 3)), 9e3);
	const done = async () => {
		await S.evaluate(() => {
			__t.start();
			__t.S.seg -= 26 * 60e3;
			__t.S.start -= 26 * 60e3;
		});
		await see(S, "#rwAgain", 20e3);
	};
	await done();
	await S.evaluate(h => void __t.Visit.go(h), h);
	await walking();
	await ok("a visit in the break: the card of the session goes away", !(await S.evaluate(() => document.getElementById("reward").checkVisibility())));
	/* もう1回集中する on the way: once the page stood still for good here */
	await S.evaluate(() => void __t.startAgain());
	const alive = await Promise.race([S.evaluate(() => 1), W(10e3)]);
	await ok("もう1回集中する on the way: the page goes on", alive === 1);
	if (!alive) await over();
	await ok("…back to the own chair, and the next session runs", !!(await until(() => S.evaluate(() => __t.S.phase === "focus" && __t.P.seat === 3 && !__t.visiting()), 60e3)), await now());
	await ready(S, "room:class");
	/* ---- はじめる in the garden, after a chair ---- */
	await S.evaluate(() => {
		__t.S.seg -= 26 * 60e3;
		__t.S.start -= 26 * 60e3;
	});
	await see(S, "#rwAgain", 20e3);
	await S.evaluate(() => {
		__t.S.phase = "idle";
		document.getElementById("reward").hidden = true;
	});
	await until(() => S.evaluate(() => __t.P.seat === 3), 5e3);
	await S.evaluate(h => void __t.Visit.go(h), h);
	await there(S);
	await tap(S, "#m-go");
	await until(() => S.evaluate(() => !__t.visiting() && !__t.switching), 40e3);
	await ready(S, "room:class");
	await W(700);
	const f = JSON.parse(await now());
	await ok("はじめる in the garden, after a chair: on the chair again with the sheet open, nothing runs yet", f.seat === 3 && f.phase === "idle" && f.sheet, JSON.stringify(f));
	await shot(S, "sheet");
	/* ---- はじめる while the answer of a friend is still on its way ---- */
	const g = await ghost(),
		[f1, f2] = [g.id, await uid(S)].sort();
	await sql(`insert into profiles(user_id,name,handle,color) values('${g.id}','みお','palmio','#4f96e0') on conflict (user_id) do update set name=excluded.name,handle=excluded.handle; insert into friendships(a,b,status,requested_by) values('${f1}','${f2}','accepted','${f1}')`);
	await ok("a second friend shows the own home", (await shows(g, [["bench", 12, 12, 0]])) === "ok");
	await S.evaluate(() => __t.Friends.refresh());
	await S.evaluate(() => document.getElementById("hudL").classList.add("min"));
	await S.evaluate(() => __t.goPlace("city"));
	await ready(S, "town");
	await S.route("**/rpc/home_visit", async r => {
		await new Promise(go => (late = go));
		await r.continue().catch(() => {});
	});
	const chair = async () => {
		await until(() => S.evaluate(() => __t.P.seat >= 0 && !__t.switching && !__t.Visit.going && document.getElementById("travel").hidden), 60e3);
		await W(1500);
		const x = JSON.parse(await now());
		return [x.seat >= 0 && x.phase === "idle" && x.sheet && !x.way && !x.going && !(await S.evaluate(() => __t.visiting())), JSON.stringify(x)];
	};
	late = null;
	await set();
	await W(150);
	await tap(S, "#m-go");
	await until(() => late, 5e3);
	await W(1500);
	late();
	await ok("a friend tapped, then はじめる at once: a chair and the sheet, nobody is carried off to the friend", ...(await chair()));
	/* from the garden of one friend to the next, and はじめる */
	for (const [what, press] of [["はじめる", () => tap(S, "#m-go")], ["本番モード", () => S.evaluate(() => void __t.startExam(1, false, false))]]) {
		await S.evaluate(() => document.getElementById("hudL").classList.add("min"));
		await S.unroute("**/rpc/home_visit");
		await S.evaluate(() => __t.goPlace("city"));
		await ready(S, "town");
		await S.evaluate(h => void __t.Visit.go(h), h);
		await there(S);
		await S.route("**/rpc/home_visit", async r => {
			await new Promise(go => (late = go));
			await r.continue().catch(() => {});
		});
		late = null;
		await S.evaluate(() => void __t.Visit.go("palmio"));
		await W(150);
		await press();
		await until(() => late, 5e3);
		await W(800);
		late?.();
		if (what === "はじめる") await ok("in the garden of a friend the next one tapped, then はじめる: a chair and the sheet", ...(await chair()));
		else await ok("…the same with 本番モード: a chair, and it runs", !!(await until(() => S.evaluate(() => __t.S.phase === "exam" && __t.P.seat >= 0 && !__t.visiting()), 60e3)), await now());
	}
	await S.unroute("**/rpc/home_visit");
	await S.evaluate(() => {
		__t.S.phase = "idle";
		__t.renderTimer();
		document.getElementById("hudL").classList.add("min");
	});
	await S.evaluate(() => __t.goPlace("city"));
	await ready(S, "town");
	/* ---- the light and the rim of what gives way ---- */
	await S.evaluate(h => void __t.Visit.go(h), h);
	await ready(S, "visit");
	const full = await S.evaluate(() => __t.Map3D.feet.n);
	await there(S);
	await until(() => S.evaluate(() => __t.Map3D.pair().away), 9e3);
	await W(600);
	const less = await S.evaluate(() => [__t.Map3D.feet.n, __t.Map3D.pair().away]);
	await ok("a thing that gives way takes the dark rim at its foot along", less[1] > 0 && less[0] < full, full + " → " + less);
	/* ---- the friend closes the home while somebody is there ---- */
	await Y.evaluate(() => __t.Visit.show(false));
	await S.evaluate(() => (__t.msgs.length = 0, (__t.Visit.openAt = -1e9)));
	await ok("the friend closes the home: the visit ends, in friendly words", !!(await until(() => S.evaluate(() => !__t.visiting()), 9e3)) && !!(await until(() => said(S, "もとの場所にもどりました"), 40e3)), await now());
	await quiet();
	/* ---- the graphics chip gives up while one walks ---- */
	await Y.evaluate(() => __t.Visit.show(true));
	await S.evaluate(h => void __t.Visit.go(h), h);
	await until(() => S.evaluate(() => __t.Map3D.pair?.().step === 1), 60e3);
	await S.evaluate(() => __t.GL3.r.forceContextLoss());
	await W(1000);
	await ok("the graphics chip gives up on the way through the garden: in the new picture the two stand together", !!(await until(() => S.evaluate(() => document.documentElement.dataset.ready === "visit" && __t.Map3D.pair().step === 2), 60e3)), await S.evaluate(() => JSON.stringify([__t.Map3D.pair?.(), __t.No3D.why])));
	await shot(S, "again");
}

if (PART === "pics") {
	const night = !!process.env.NIGHT,
		sizes = process.env.SIZE ? [process.env.SIZE.split("x").map(Number)] : [[390, 844], [320, 568], [844, 390], [1280, 800]];
	const [Y, S] = await two({width: sizes[0][0], height: sizes[0][1]}, night ? {tone: "night"} : {});
	await ready(S, "town");
	/* nine in the evening, for the server as well */
	if (night) await world(await S.evaluate(() => {
		const d = new Date();
		return (21 * 60 - d.getHours() * 60 - d.getMinutes() + 1440) % 1440;
	}), Y, S);
	await pals(Y, S);
	await garden(Y, process.env.EMPTY ? [] : NICE);
	await Y.evaluate(() => __t.Visit.show(true));
	const tag = (night ? "night-" : "") + (process.env.EMPTY ? "empty-" : "");
	for (const [i, [w, h]] of sizes.entries()) {
		await S.setViewportSize({width: w, height: h});
		if (!i) {
			/* a circle of many friends */
			for (const [k, n] of ["はる", "みお", "けんたろう", "Christopher1", "ゆうがたのねこだいすきで", "たいち", "さくら", "ゆうと", "ひなた"].entries()) {
				const g = await ghost(),
					[x, y] = [g.id, await uid(S)].sort();
				await sql(`insert into profiles(user_id,name,handle,color) values('${g.id}','${n}','pal${k}','#4f96e0') on conflict (user_id) do update set name=excluded.name,handle=excluded.handle; insert into friendships(a,b,status,requested_by) values('${x}','${y}','accepted','${x}')`);
				await shows(g);
			}
			await page(S);
			await S.evaluate(() => document.querySelector("#friends .vs").scrollIntoView({block: "center"}));
			await W(500);
			await shot(S, tag + "section");
			const n = await S.evaluate(() => document.querySelectorAll("#friends .vs-f").length),
				cut = await S.evaluate(() => [...document.querySelectorAll("#friends .vs-f b")].filter(b => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1).map(b => b.textContent));
			await ok("every name can be read, also the longest", !cut.length, cut.join());
			await tap(S, "#friends [data-a=vall]");
			await ok("eight faces, then もっと見る shows all ten", n === 8 && (await S.evaluate(() => document.querySelectorAll("#friends .vs-f").length)) === 10, n);
			await S.evaluate(h => document.querySelector(`#friends .vs-f[data-h="${h}"]`).setAttribute("data-first", ""), await handle(Y));
			await see(S, "#friends .vs-f");
			await tap(S, "#friends .vs-f[data-first]");
			await ready(S, "visit");
			await S.evaluate(() => (window.__frames.length = 0));
			await until(() => S.evaluate(() => __t.Map3D.pair().step === 1), 9e3);
			await W(700);
			await shot(S, tag + "walk");
			await there(S);
		}
		await W(1100);
		await shot(S, `${tag}${w}x${h}`);
	}
	console.log("     " + JSON.stringify(await S.evaluate(() => __t.Map3D.pair())));
	const cost = await S.evaluate(async () => {
		const most = i => Math.max(...window.__frames.map(f => f[i])),
			walk = [most(0), most(1)];
		window.__frames.length = 0;
		await new Promise(r => setTimeout(r, 4000));
		return {most: walk, still: [most(0), most(1)], pictures: window.__frames.length / 4};
	});
	console.log(`     the dearest picture (with the shadows, two sizes of screen): ${cost.most[1]} triangles, ${cost.most[0]} calls; standing still: ${cost.still[1]} triangles, ${cost.still[0]} calls, ${cost.pictures} pictures a second`);
	/* the same garden as the own home, without the two people */
	await S.evaluate(() => __t.Visit.end());
	await ready(S, "town");
	await garden(S, process.env.EMPTY ? [] : NICE);
	await S.evaluate(() => __t.goPlace("my"));
	await ready(S, "home");
	await W(1500);
	const c0 = await S.evaluate(() => [...window.__c]);
	/* another size of the screen draws it anew at once, one picture with the shadows */
	await S.setViewportSize({width: sizes[0][0], height: sizes[0][1] - 1});
	await W(2000);
	const own = (await S.evaluate(() => [...window.__c])).map((v, i) => Math.round(v - c0[i]));
	console.log(`     the same garden as My Home: ${own[1]} triangles, ${own[0]} calls`);
	await ok("a visit costs no more than the same garden and two people with their shadows (30,000 triangles each)", cost.most[1] <= own[1] + 6e4, cost.most[1] - own[1]);
}
await over();
