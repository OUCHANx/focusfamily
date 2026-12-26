/* The door of the own home: 見せる and 見せない (js/app/visit.js, supabase/schema16.sql). No browser, a few seconds.
     node doortest.mjs [days] [first seed]     first the days of the list FIXED, then 5000 days by chance (0: none); always the same ones for the same seed
     SHOW=1 node doortest.mjs 1 11606          one day, step by step
     FILE=<another visit.js>                   the same days with another version of the program (MOVE=<another move.js>: of the sheet that deletes the data)
     LIST=20                                   so many bad days are named (5)
   The program is taken as it is; the server, the line, the storage and the clock around it are made up. On such a day one phone or computer has one to three tabs, and things happen in any order: 見せる, 見せない,
   the lock for families on and off, a tab is put away, comes back, is loaded anew or closed, the clock is set to another time, the data of the device are deleted, the line goes and comes. On a bad line words get lost,
   hang somewhere and arrive much later or out of turn, and answers get lost. A tab that stood still goes on with what was due, and for some milliseconds it still reads old things (tabstest.mjs, waketest.mjs):
   the part of js/app/store.js that waits for that moment is taken as it is, too.
   Why like this: whoever thinks up such days one by one never thinks of all of them. The rules (1 to 7) stand where they are looked at. FIXED: days in which everything has to come at the same half second,
   so chance finds them only once in tens of thousands. Each one leaves the home open when one certain protection is taken out of visit.js. */
import fs from "fs";
import {fileURLToPath} from "url";
const DAYS = +(process.argv[2] ?? 5000),
	SEED = +process.argv[3] || 1,
	SHOW = !!process.env.SHOW,
	LIST = +process.env.LIST || 5,
	/* only in this many seconds a 見せる opens the home, see schema16.sql */
	FRESH = 20e3;
const src = fs.readFileSync(process.env.FILE || fileURLToPath(new URL("../js/app/visit.js", import.meta.url)), "utf8"),
	from = src.indexOf("\nconst Visit = {") + 1,
	to = src.indexOf("\n};\n", from) + 3;
if (!from || to < from) {
	console.log("FAIL  visit.js has no part “const Visit = { … };” any more: tools/doortest.mjs has to learn where it is now");
	process.exit(1);
}
/* every name that the part takes from outside; what a day does not need is an empty thing */
const NAMES =
	"Circle Lock Safe No3D visiting store Presence t esc ic faceOf hash Friends performance switching msg S Bar $ closeCard placeNow P Travel walk giveSeat setPlace Toast Map3D occ sit inRoom known CATALOG MC AVX AVM uid now document setTimeout clearTimeout Hint curView dayKey isUp burst byKeys hold onHouse navigator".split(
		" "
	);
/* a phone that takes over the account of another one */
const house = fs.readFileSync(process.env.MOVE || fileURLToPath(new URL("../js/app/move.js", import.meta.url)), "utf8");
if (!/\.\.\.Object\.fromEntries\(Visit\.KEYS\.map\(k => \["visit_" \+ k, null\]\)\)/.test(house)) {
	console.log("FAIL  move.js: with the move to a new phone everything has to go that this device knew about the home of its own empty account (Visit.KEYS)");
	process.exit(1);
}
const make = new Function(...NAMES, src.slice(from, to) + "\nreturn Visit;");
/* the sheet データを消す */
const sheet0 = house.indexOf("\nconst Wipe = {") + 1,
	sheet1 = house.indexOf("\n};", sheet0) + 3,
	sheetOf = new Function(
		..."Visit Presence store Backup $ msg t STORE_PRE uid isKey localStorage sessionStorage location Lock Safe navigator setTimeout".split(" "),
		house.slice(sheet0, sheet1) + "\nreturn Wipe;"
	);
/* the first moment after sleep */
const shop = fs.readFileSync(fileURLToPath(new URL("../js/app/store.js", import.meta.url)), "utf8"),
	first = shop.indexOf("\n\tbeat: performance.now()"),
	last = shop.indexOf("\n\tset(k, v) {", first);
if (first < 0 || last < first) {
	console.log("FAIL  store.js has no part from “beat” to “set” any more: tools/doortest.mjs has to learn where the first moment after sleep is now");
	process.exit(1);
}
const guard = new Function("performance", "document", "navigator", "setTimeout", `return {${shop.slice(first, last)}};`);
/* always the same chance for the same seed */
const dice = seed => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
	return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
/* until every promise that can go on has gone on */
const settle = async () => {
	for (let i = 0; i < 40; i++) await null;
};

async function day(seed, fixed) {
	const R = dice(seed),
		chance = p => R() < p,
		pick = l => l[Math.floor(R() * l.length)],
		log = [],
		bad = [],
		/* ---- the clock: [when, number, what] ---- */
		plan = [];
	let T = 0,
		n = 0,
		moves = 0,
		/* the clock of the device can be wrong */
		wrong = 0;
	const say = x => log.push(`${(T / 1e3).toFixed(2).padStart(9)}  ${x}`),
		after = (ms, f) => {
			const e = {t: T + ms, n: ++n, f};
			plan.push(e);
			return e;
		};
	/* ---- the server, as in schema16.sql ---- */
	const srv = {on: null, closed: null, marks: 0, saves: 0, closedAt: -1, shutAt: -1, late: false, heard: -1};
	/* ---- what the student has said, by the clock on the wall ---- */
	const said = {on: -1, off: -1, lock: -1, last: null, wiped: false},
		/* a 見せない that is older than the answer to the newest 見せる or than the end of the lock, or that was held up for so long that the app has given it up. That harms nobody: the home is closed, and the next look into
		   My Home shows it */
		late = sent => T - sent > 7.9e3 || (!!said.last?.v && !(sent >= said.last.at)) || (sent <= said.lock && !dev.lock);
	const hear = (name, a, sent, who) => {
		if (name === "home_state") return {on: srv.on, closed: srv.closed, at: T, came: []};
		if (name === "tick") return "ok";
		const p = a.p;
		if (p.on !== undefined) srv.heard = T;
		if (p.on === false) {
			if (srv.on) srv.shutAt = T;
			Object.assign(srv, {on: false, closed: "c" + ++srv.marks, closedAt: T, late: srv.on ? late(sent) : srv.late});
			say(`              closed            (${who})`);
			return "ok";
		}
		if (++srv.saves > 60) return "slow";
		if (p.on === undefined) return srv.on ? "ok" : "off";
		if (srv.closed !== p.closed || T - p.at > FRESH) {
			say(`              an old 見せる      (${who})`);
			return "old";
		}
		if (!srv.on) {
			/* RULE 1: when 見せない has been heard, only a newer 見せる opens the home, and nothing that was sent under the lock (another tab may hear of the lock a moment later) or after the data have been deleted */
			if (said.off > said.on && srv.closedAt >= said.off) bad.push(`1: 見せない was the last word and has been heard, and the home opens again at ${T / 1e3}`);
			if (dev.lock && sent - said.lock > 300 && srv.closedAt >= said.lock) bad.push(`1: closed under the lock, and the home opens again at ${T / 1e3}`);
			if (said.wiped) bad.push(`1: the data are deleted, and the home opens again at ${T / 1e3}`);
		}
		Object.assign(srv, {on: true, late: false});
		say(`              open              (${who})`);
		return "ok";
	};
	/* ---- the device: one storage for all tabs ---- */
	const dev = {box: new Map([["srv", "16"]]), lock: false, items: [{t: "tree", x: 6, z: 9, r: 0}]},
		line = {up: true, bad: 0},
		tabs = [],
		live = () => tabs.filter(x => !x.dead),
		/* on the screen, and it runs */
		seen = () => live().filter(x => !x.hidden && !x.frozen),
		/* and somebody can press something there: no hand is quicker at another tab than half a second */
		near = () => seen().filter(x => T - x.shown > 500),
		/* What a tab does, another one hears some milliseconds later, in the same order, and what was done in one go at the same time; one that stands still hears it when it has gone on */
		tells = (x, f) => {
			for (const o of live()) {
				if (o === x) continue;
				const way = x.ways.get(o) || {T: -1, at: 0};
				if (way.T !== T) x.ways.set(o, Object.assign(way, {T, at: Math.max(way.at, T + (fixed ? 10 : 1 + R() * 60))}));
				after(way.at - T, () => (o.frozen ? o.news.push(() => f(o)) : f(o)));
			}
		},
		/* a later word stands, its own or that of a third tab */
		write = (x, k, v) => {
			const at = ++n,
				reads = o => {
					if ((o.upto.get(k) || 0) > at) return;
					o.upto.set(k, at);
					o.view.set(k, v);
				};
			reads(x);
			dev.box.set(k, v);
			tells(x, reads);
		},
		/* mostly at once, sometimes very late. On a fixed day: as long as the day says, otherwise a tenth of a second */
		legs = [],
		travel = () => (fixed ? (legs.shift() ?? 100) : chance(line.bad ? 0.3 : 0.02) ? 1e3 + R() * 40e3 : 30 + R() * 400);
	const open = id => {
		/* mostly the sign-in of the last time still holds; otherwise the page does not know its account until the server has answered */
		const known = fixed || chance(0.6),
			tab = {id, uid: known ? "me" : null, lv: 16, shown: T, hidden: false, frozen: false, dead: false, online: known && line.up, lock: dev.lock, mine: !fixed && chance(0.4), held: [], news: [], ways: new Map(), view: new Map(dev.box), upto: new Map(), ear: -1},
			/* a tab that is frozen goes on when it is seen again, a dead one never */
			inside = f => (tab.dead ? 0 : tab.frozen ? tab.held.push(f) : f());
		const rpc = (name, a) =>
			new Promise(done => {
				const arg = JSON.parse(JSON.stringify(a)),
					sent = T,
					who = `${id} ${name}${arg.p ? " " + arg.p.on : ""}, sent ${(T / 1e3).toFixed(2)}`;
				let over = false;
				const end = r => {
					if (over) return;
					over = true;
					inside(() => done(r));
				};
				/* it never even leaves the device, and nobody hears of it (the library waits for a new key of the account) */
				if (line.mute) return;
				/* the app waits 8 seconds for an answer (Net); the words themselves may still be on their way */
				after(8e3, () => end({error: true}));
				if (!line.up || chance(line.bad)) {
					say(`              lost              (${who})`);
					if (!line.up) after(50 + R() * 2e3, () => end({error: true}));
					return;
				}
				const mute = chance(line.bad);
				after(travel(), () => {
					const r = hear(name, arg, sent, who),
						at = T;
					if (mute) say(`              its answer is lost (${who})`);
					else
						after(travel(), () => {
							/* the app goes on with an answer a tenth of a second after it has come (Visit.tell) */
							if (!over) after(100, () => (tab.ear = Math.max(tab.ear, at)));
							end({data: r, error: null});
						});
				});
			});
		const none = new Proxy(() => none, {get: (_, k) => (k === Symbol.toPrimitive ? () => "" : none)}),
			world = {
				Circle: {
					get lv() {
						return tab.lv;
					},
					rpc: async (k, a) => (tab.online && !tab.lock ? ((await rpc(k, a)).data ?? null) : null)
				},
				Presence: {
					get uid() {
						return tab.uid;
					},
					left: false,
					wiped: false,
					sb: {rpc},
					moveOn() {},
					get online() {
						return tab.online;
					},
					/* one round with the server, and one at a time: only when it has answered the page knows that the line is back */
					async retry() {
						if (tab.online || tab.hand) return tab.online;
						tab.hand = true;
						if (!(await rpc("tick", {})).error) Object.assign(tab, {uid: "me", online: true});
						tab.hand = false;
						return tab.online;
					}
				},
				navigator: {
					get onLine() {
						return line.up;
					}
				},
				Lock: {
					get on() {
						return tab.lock;
					}
				},
				Safe: {ban: () => false, card() {}},
				No3D: {why: ""},
				store: Object.assign(
					guard({now: () => T}, {get hidden() { return tab.hidden; }}, {locks: {query: () => new Promise(done => after(fixed ? 5 : 1 + R() * 20, () => inside(done)))}}, (f, ms, ...x) => after(ms, () => inside(() => f(...x)))),
					{get: (k, d) => (tab.view.has(k) ? JSON.parse(tab.view.get(k)) : d), set: (k, v) => write(tab, k, JSON.stringify(v))}
				),
				P: {
					lent: null,
					color: "",
					homeSit: false,
					get mine() {
						return tab.mine;
					}
				},
				Friends: {ids: {size: 1}, list: [], ready: true, soft() {}},
				S: {phase: "idle"},
				MC: dev,
				AVX: () => ({}),
				AVM: {SLOTS: [], SKINS: {}, HAIR_COLS: {}, AVATAR_V: 1, normalize: a => a, byId: () => null},
				CATALOG: {},
				known: () => true,
				visiting: () => false,
				switching: false,
				curView: "town",
				hash: x => x,
				uid: () => "m" + ++n,
				/* the year is a real one: a mark that is not there (0) is long ago */
				now: () => 1.7e12 + T + wrong,
				performance: {now: () => T},
				setTimeout: (f, ms, ...x) => after(ms, () => inside(() => f(...x))),
				clearTimeout: e => e && (e.f = () => {}),
				document: {
					get hidden() {
						return tab.hidden;
					},
					querySelector: () => null,
					documentElement: {
						dataset: {
							get ready() {
								return tab.mine ? "home" : "town";
							}
						}
					}
				},
				msg(k) {
					say(`${id} says ${k}`);
					/* RULE 2: what is said is true at that moment. That friends can come may be over again when an old 見せない has reached the server after its last answer to this tab: nobody can know that yet, and nobody is harmed */
					if (k === "vsIsOff" && srv.on && said.off > said.on) bad.push(`2: it is said that nobody can see the home, and it is open (${T / 1e3})`);
					if (k === "vsIsOn" && !srv.on && srv.shutAt <= tab.ear && said.on > said.off && !dev.lock) bad.push(`2: it is said that friends can come, and it is closed (${T / 1e3})`);
				}
			};
		tab.store = world.store;
		tab.world = world;
		tab.V = make(...NAMES.map(k => (k in world ? world[k] : none)));
		tabs.push(tab);
		if (!known) signs(tab, 300 + R() * 3e3);
		return tab;
	};
	const signs = (x, ms) => after(ms, () => line.up && Object.assign(x, {uid: "me", online: true}));
	/* what the device knows, read as Visit.mem does */
	const mem = () => {
			const m = {};
			for (const [k, l] of dev.box) {
				if (!k.startsWith("visit_")) continue;
				const [v, u] = JSON.parse(l);
				if (v !== undefined && (!u || u === "me")) m[k.slice(6)] = v;
			}
			return m.say ? {...m, n: m.say.n, on: m.say.v && (m.yes === m.say.n || m.on)} : m;
		},
		/* the device knows this and nothing else */
		knows = (x, who = "me") => {
			for (const k of [...dev.box.keys()]) if (k.startsWith("visit_")) dev.box.delete(k);
			for (const k in x) dev.box.set("visit_" + k, JSON.stringify([x[k], who]));
		},
		/* the home is open and should not be */
		open1 = () => srv.on === true && (dev.lock || !mem().on),
		away = x => {
			const good = line.up && !line.bad && x.online,
				was = ++moves;
			x.hidden = true;
			x.since = T;
			x.V.due(true);
			x.frozen = chance(0.5);
			/* RULE 6: put away on a good line, and nobody else looks: what should be closed is closed all the same */
			if (good && !seen().length)
				after(70e3, () => {
					if (moves === was && open1()) bad.push(`6: put away on a good line, and the home stays open (${T / 1e3})`);
				});
		},
		/* It goes on: first with what was due, one after the other: its timers, its answers and its look once a second. What was written meanwhile comes some milliseconds after that (measured: up to 26) */
		wakes = x => {
			if (!x.frozen) return;
			x.frozen = false;
			x.shown = T;
			for (const f of [...x.held.splice(0), () => x.hidden || x.V.due()])
				after(0, () => (x.dead ? 0 : x.frozen ? x.held.push(f) : f()));
			const l = x.news.splice(0);
			after(fixed ? 20 : 1 + R() * 25, () => {
				for (const f of l) x.frozen ? x.news.push(f) : f();
			});
		},
		back = x => {
			x.hidden = false;
			Object.assign(x, {lock: dev.lock, online: line.up && !!x.uid, shown: T});
			wakes(x);
			if (T - x.since > 300e3) Object.assign(x.V, {asked: false, homeAt: -1e9});
		},
		end = x => {
			if (!x.hidden) away(x);
			x.dead = true;
		},
		press = (x, v) => {
			const me = (said.last = {v, on: said.on});
			said[v ? "on" : "off"] = T;
			x.V.show(v).then(ok => Object.assign(me, {ok, at: T}));
		},
		lock = x => {
			dev.lock = x.lock = !dev.lock;
			said.lock = T;
			if (x.lock) x.V.shut();
			tells(x, o => {
				if (o.lock === dev.lock) return;
				o.lock = dev.lock;
				if (o.lock) o.V.shut();
			});
		};
	/* ---- what can happen: [how often, what] ---- */
	const one = (l, name, f) => () => {
			if (!l().length) return;
			const x = pick(l());
			say(`${x.id}: ${name(x)}`);
			f(x);
		},
		ACTS = [
			[6, one(() => near().filter(x => !x.lock), () => "見せる", x => press(x, true))],
			[6, one(near, () => "見せない", x => press(x, false))],
			[4, one(near, () => (dev.lock ? "the lock goes" : "the lock comes"), lock)],
			[2, one(() => (dev.lock ? [] : near()), () => "the lock comes, and it is put away at once", x => (lock(x), away(x)))],
			/* one thing follows upon a 見せる within half a second */
			[4, one(() => near().filter(x => !x.lock), () => "見せる, and at once something else", x => {
				const then = pick(["見せない", "見せない", "is put away", "is closed", "the lock comes"]);
				press(x, true);
				for (const f of chance(0.4) && then === "見せない" ? [then, "is put away"] : [then])
					after(R() * 500, () => {
						if (x.dead || x.hidden) return;
						say(`${x.id}: ${f}`);
						if (f === "見せない") press(x, false);
						else if (f === "is put away") away(x);
						else if (f === "is closed") end(x);
						else if (!dev.lock) lock(x);
					});
			})],
			[2, one(near, () => "is put away", away)],
			[4, one(() => live().filter(x => x.hidden), () => "is seen again", back)],
			[0.7, one(() => (seen().length > 1 ? seen() : []), () => "is so busy that it stands still, beside another window", x => {
				x.frozen = true;
				x.since = T;
				after((6 + R() * 45) * 1e3, () => wakes(x));
			})],
			[2, one(live, () => "is loaded anew", x => (end(x), open(x.id)))],
			[2, () => live().length < 3 && say(`${open("ABCDEFGHIJKLMNOPQRSTUVWXYZ"[tabs.length % 26]).id}: a new tab`)],
			[1, one(() => (live().length > 1 ? live() : []), () => "is closed", end)],
			[2, () => {
				line.up = !line.up;
				say(line.up ? "--- the line is back" : "--- no line");
				for (const x of live()) line.up ? signs(x, R() * 3e3) : after(R() * 3e3, () => (x.online = line.up && !!x.uid));
			}],
			[4, () => {
				line.bad = line.bad ? 0 : 0.35;
				say(line.bad ? "--- a bad line" : "--- a good line");
			}],
			[2, one(near, x => (x.mine ? "leaves My Home" : "goes to My Home"), x => (x.mine = !x.mine))],
			[1, () => {
				if (live().some(x => x.wipes)) return;
				wrong = chance(0.5) ? 0 : (R() - 0.5) * 1e9;
				say("--- the clock of the device is set to another time");
			}],
			[1, () => {
				dev.items.push({t: "tree", x: dev.items.length % 20, z: 9, r: 0});
			}],
			/* この端末のデータも消す: when the app says that nothing stays behind, nothing may stay behind */
			[0.6, one(near, () => "deletes the data of the device", x => {
				x.wipes = true;
				x.V.bye().then(open => {
					x.wipes = false;
					say(`${x.id}: ${open ? "not deleted, " + open : "deleted"}`);
					if (open) return;
					for (const o of live()) o.dead = true;
					dev.box.clear();
					said.wiped = true;
					if (srv.on) bad.push(`1: the data are deleted, and the home is open (${T / 1e3})`);
				});
			})]
		],
		sum = ACTS.reduce((a, x) => a + x[0], 0),
		happen = () => {
			let r = R() * sum;
			moves++;
			for (const [w, f] of ACTS) if ((r -= w) < 0) return f();
		};
	/* once a second every tab that is seen looks (Presence.beat), and in between comes whatever is due */
	const go = async until => {
		while (T < until) {
			let i = -1;
			for (let j = 0; j < plan.length; j++) if (i < 0 || plan[j].t < plan[i].t || (plan[j].t === plan[i].t && plan[j].n < plan[i].n)) i = j;
			const tick = Math.floor(T / 1e3 + 1) * 1e3,
				next = Math.min(tick, until);
			if (i >= 0 && plan[i].t <= next) {
				const [e] = plan.splice(i, 1);
				T = Math.max(T, e.t);
				e.f();
				await settle();
				continue;
			}
			T = next;
			if (T === tick)
				for (const x of live()) {
					if (x.frozen) continue;
					if (x.hidden) x.store.awake();
					else x.V.due();
					await settle();
				}
		}
	};
	if (fixed) {
		const wait = async ms => {
			await settle();
			await go(T + ms);
		};
		const a = open("A");
		await wait(3e3);
		await fixed({a, srv, dev, line, legs, wait, open, live, press, lock, away, back, say, mem, knows, clock: ms => (wrong = ms), bad});
		await settle();
		if (open1()) bad.push(`the home is open at the end of the day (${T / 1e3})`);
		return {bad, log};
	}
	/* every second day is a wild one: a bad line, two or three tabs, and one thing follows close upon the other */
	const wild = chance(0.5);
	open("A");
	if (wild) {
		line.bad = 0.35;
		while (live().length < 3 && chance(0.7)) open("ABC"[tabs.length]);
	}
	await go(300 + R() * 4e3);
	for (let i = 3 + Math.floor(R() * 12); i && !said.wiped; i--) {
		happen();
		await settle();
		await go(T + (chance(wild ? 0.8 : 0.5) ? R() * (wild ? 1200 : 3e3) : chance(0.7) ? R() * 25e3 : R() * 700e3));
	}
	/* ---- the evening: a good line, and somebody looks at the app. After twelve minutes everything has to be as it was said (a "no" of the server is asked again after ten) ---- */
	/* what follows upon the last thing */
	await go(T + 600);
	line.up = true;
	line.bad = 0;
	say("--- evening: a good line");
	/* from here on rule 3 looks, and not rule 6 */
	moves++;
	if (said.wiped) {
		await go(T + 90e3);
		return {bad, log};
	}
	const eye = seen()[0] || live()[0] || open("Z");
	for (const x of live()) if (!x.hidden && x.frozen) after(Math.max(0, x.since + 6e3 - T), () => wakes(x));
	if (eye.hidden) back(eye);
	for (const x of live()) Object.assign(x, {uid: "me", online: true});
	const shut1 = () => !srv.on && !dev.lock && !!mem().on && !srv.late,
		t0 = T;
	let well = null,
		open9 = 0;
	while (T < t0 + 720e3) {
		await go(T + 1e3);
		if (open1()) open9 = T - t0;
		if (open1() || shut1()) well = null;
		else well ??= T;
		/* nothing is on its way any more, nothing has changed and nothing was said for three quarters of a minute */
		if (well !== null && T - Math.max(well, srv.heard) > 45e3 && !plan.length) break;
	}
	/* RULE 7: when all is well, it is not said again and again */
	if (well !== null && T - srv.heard < 45e3) bad.push(`7: all is well, and the server is still told (${srv.heard / 1e3})`);
	if (said.wiped) return {bad, log};
	/* RULE 3: the server has what the switch says; what has to be closed is closed within a minute */
	if (open9 > 60e3 && !open1()) bad.push(`3: the home stays open for ${open9 / 1e3} s in the evening`);
	if (open1()) bad.push(`3: in the end the home is open, the switch says ${mem().on}${dev.lock ? ", and it is locked" : ""}`);
	if (shut1()) bad.push("3: in the end the home is closed, and the switch says that it is open");
	/* RULE 4: 見せない was the last word */
	if (said.last?.v === false && (srv.on || mem().on !== false)) bad.push(`4: 見せない was the last word, the home is ${srv.on ? "open" : "closed"}, the switch says ${mem().on}`);
	/* RULE 5: 見せる was the last word, and it was said that it worked */
	if (said.last?.v && said.last.ok && !dev.lock && !srv.on && !srv.late) bad.push("5: 見せる was the last word and it worked, and the home is closed");
	return {bad, log, open9: open9 / 1e3, well: well === null ? null : (well - t0) / 1e3};
}

/* ---- [what happens, how]: always tried, before the days by chance ---- */
const frozen = (away, x) => (away(x), (x.frozen = true)),
	/* a phone that has the app for the first time */
	fresh = d => {
		d.a.dead = true;
		d.knows({});
		return d.open("B");
	},
	/* この端末のデータも消す in the first window: when nothing stays behind, every window begins anew */
	wipes = d => {
		const o = {};
		d.a.V.bye().then(x => {
			o.said = x;
			if (x !== "") return;
			for (const o of d.live()) o.dead = true;
			d.dev.box.clear();
		});
		return o;
	},
	/* … and the sheet around it: what it says, and whether everything is gone in the end */
	sheet = d => {
		const o = {said: [], line: "", gone: false, busy: false, shown: false},
			none = {setItem() {}, removeItem() {}},
			{Presence, navigator, setTimeout} = d.a.world,
			W = sheetOf(
				...[d.a.V, Presence, {get: () => null}, {busy: () => o.busy}, () => ({open: o.shown, querySelectorAll: () => [], querySelector: () => (o.shown ? {} : null)})],
				...[k => ((o.line = k), d.say(`a line says ${k}`)), k => k, "", () => "g", () => false, none, none],
				{
					replace() {
						o.gone = true;
						d.say(`everything is deleted, the home is ${d.srv.on ? "open" : "closed"}`);
						for (const x of d.live()) x.dead = true;
						d.dev.box.clear();
					}
				},
				...[{on: false}, {on: true}, navigator, setTimeout]
			);
		Object.assign(W, {draw() {}, err: k => (o.said.push(k), d.say(`the sheet says ${k}`))});
		o.open = () => ((o.shown = true), W.open());
		o.close = () => ((o.shown = false), W.halt?.());
		/* while a button is at work it cannot be pressed again */
		o.press = async ms => {
			if (!W.run) W.phone({});
			await d.wait(ms);
		};
		o.open();
		return o;
	},
	/* the home is open, there is no connection, and the sheet has said what that means */
	warned = async d => {
		d.press(d.a, true);
		await d.wait(3e3);
		d.line.up = d.a.online = false;
		const o = sheet(d);
		await o.press(5e3);
		if (o.gone || o.said.length !== 1) d.bad.push("without a connection it is not said that friends will still see the home");
		return o;
	},
	deleted = async d => {
		const o = wipes(d);
		for (let i = 0; o.said === undefined && i < 100; i++) await d.wait(100);
		if (o.said !== "") d.bad.push(`the data are not deleted (${o.said})`);
		await d.wait(10e3);
	},
	/* the page is closed while its 見せる hangs in the line for a quarter of a minute; then it is opened anew */
	hangs = clock => async d => {
		d.press(d.a, false);
		await d.wait(3e3);
		d.legs.push(100, 100, 15e3);
		d.press(d.a, true);
		await d.wait(300);
		d.a.dead = true;
		d.clock(clock);
		d.open("B");
		await d.wait(300e3);
	},
	FIXED = [
		["見せる, 見せない a quarter of a second later, and put away at once", async d => {
			d.press(d.a, false);
			await d.wait(3e3);
			d.press(d.a, true);
			await d.wait(250);
			d.press(d.a, false);
			await d.wait(20);
			frozen(d.away, d.a);
			await d.wait(600e3);
		}],
		["the page is closed while its 見せる hangs in the line", hangs(0)],
		["the same, and the clock of the device is set back an hour", hangs(-3600e3)],
		["the device believes that the home is closed, and it is open", async d => {
			d.a.dead = true;
			d.srv.on = true;
			d.knows({say: {n: "x", v: false}, on: false, srv: false});
			d.open("B");
			await d.wait(60e3);
			if (d.mem().on !== false) d.bad.push("a no has become a yes");
		}],
		["the same under the lock, and the device believes that nobody has ever answered", async d => {
			d.a.dead = d.srv.on = d.dev.lock = true;
			d.knows({on: null, srv: null});
			d.open("B");
			await d.wait(60e3);
		}],
		["a locked phone that knows nothing is put away before it could ask", async d => {
			d.a.dead = d.srv.on = d.dev.lock = true;
			d.knows({});
			const b = d.open("B");
			await d.wait(50);
			frozen(d.away, b);
			await d.wait(600e3);
		}],
		["見せない gets lost, and the phone is put away on a good line before it is tried again", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			d.line.bad = 1;
			d.press(d.a, false);
			await d.wait(9e3);
			d.line.bad = 0;
			frozen(d.away, d.a);
			await d.wait(600e3);
		}],
		["見せる without an answer: it was said that it did not work, so the home does not open later", async d => {
			d.legs.push(100, 100, 100, 30e3);
			d.press(d.a, true);
			await d.wait(120e3);
			if (d.srv.on) d.bad.push("it has opened");
		}],
		["the garden was sent, 見せない came in between, then 見せる: the late “off” for the garden counts no more", async d => {
			const b = d.open("B");
			d.press(d.a, true);
			await d.wait(3e3);
			d.legs.push(1500);
			d.a.V.send();
			await d.wait(100);
			d.press(b, false);
			await d.wait(1300);
			d.legs.push(3e3);
			await d.wait(600);
			d.press(b, true);
			await d.wait(60e3);
			if (!d.srv.on) d.bad.push("the last word was 見せる, and the home is closed");
		}],
		["見せる on a slow line, and a second page looks meanwhile: it does not take it back", async d => {
			d.open("B");
			await d.wait(3e3);
			d.legs.push(100, 100, 3e3, 3e3);
			d.press(d.a, true);
			await d.wait(60e3);
			if (!d.srv.on || d.srv.marks) d.bad.push("the home has been closed");
		}],
		["見せる, put away at once, and the answer takes too long: nobody would close what it has opened", async d => {
			d.press(d.a, false);
			await d.wait(3e3);
			d.legs.push(300, 300, 100, 15e3);
			d.press(d.a, true);
			await d.wait(200);
			frozen(d.away, d.a);
			d.a.frozen = false;
			await d.wait(600e3);
		}],
		["見せる in the first moment, before the server has said how the home is, and no answer: it does not open later", async d => {
			const b = fresh(d);
			d.legs.push(100, 100, 100, 30e3);
			d.press(b, true);
			await d.wait(120e3);
			if (d.srv.on) d.bad.push("it has opened");
		}],
		["the first 見せる is refused, because it was too much for today: then nobody has said anything", async d => {
			const b = fresh(d);
			d.srv.saves = 60;
			d.press(b, true);
			await d.wait(1200e3);
			if (d.srv.marks || d.srv.saves > 61) d.bad.push(`the server has heard ${d.srv.marks} × 見せない and ${d.srv.saves - 60} × 見せる`);
		}],
		["the lock goes, and the server says that it was too much for today: it is asked again every ten minutes, not all the time", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			d.lock(d.a);
			await d.wait(3e3);
			d.srv.saves = 60;
			d.lock(d.a);
			await d.wait(1210e3);
			const n = d.srv.saves - 60;
			if (n < 2 || n > 3) d.bad.push(`it was asked ${n} times in twenty minutes`);
			d.srv.saves = 0;
			await d.wait(600e3);
			if (!d.srv.on) d.bad.push("the switch says that friends can come, and the home stays closed");
		}],
		["the data of the device were not deleted, because the line was bad, and the student leaves it at that: all is as it was", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			d.line.bad = 1;
			const said = d.a.V.bye();
			await d.wait(9.5e3);
			d.line.bad = 0;
			if ((await said) !== "wp2Home") d.bad.push("it is not said that friends still see the home");
			d.press(d.a, false);
			await d.wait(1e3);
			d.press(d.a, true);
			await d.wait(2e3);
			if (!d.srv.on) d.bad.push("見せる does not work any more");
		}],
		["the home has been closed on the server without this device: a new garden does not open it, and the switch says how it is", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			d.srv.on = false;
			d.dev.items.push({t: "tree", x: 7, z: 9, r: 0});
			await d.wait(180e3);
			if (d.srv.on) d.bad.push("it is open again");
			if (d.mem().on !== false) d.bad.push("the switch still says that friends can come");
		}],
		["the same, and the app is opened anew", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			d.srv.on = false;
			d.a.dead = true;
			d.open("B");
			await d.wait(180e3);
			if (d.srv.on) d.bad.push("it is open again");
			if (d.mem().on !== false) d.bad.push("the switch still says that friends can come");
		}],
		["a tab that wants to open the home again sleeps, and 見せない is pressed in another one: when it wakes, that stands", async d => {
			const b = d.open("B");
			d.press(d.a, true);
			await d.wait(3e3);
			d.lock(b);
			await d.wait(3e3);
			d.line.bad = 1;
			d.lock(b);
			await d.wait(1.5e3);
			frozen(d.away, d.a);
			await d.wait(9e3);
			d.line.bad = 0;
			d.press(b, false);
			await d.wait(3e3);
			d.back(d.a);
			await d.wait(60e3);
			if (d.mem().on !== false) d.bad.push("the 見せない is forgotten");
		}],
		["the answer to a question from before the sleep comes when the tab wakes, and 見せない was pressed in another one that is closed now, without a connection", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			const b = d.open("B");
			await d.wait(1e3);
			d.a.V.queue(() => d.a.V.state());
			await d.wait(20);
			frozen(d.away, d.a);
			await d.wait(5e3);
			d.line.up = b.online = false;
			d.press(b, false);
			await d.wait(5e3);
			b.dead = true;
			d.line.up = true;
			d.back(d.a);
			await d.wait(60e3);
			if (d.mem().on !== false) d.bad.push("the 見せない is forgotten");
		}],
		["a window is put away right after 見せる and looked at again after less than three seconds, too short to be noticed as sleep: the 見せない of the other window stands", async d => {
			const b = d.open("B");
			await d.wait(5e3);
			d.legs.push(1200);
			d.press(b, true);
			await d.wait(100);
			frozen(d.away, b);
			await d.wait(500);
			d.press(d.a, false);
			await d.wait(2e3);
			d.back(b);
			await d.wait(60e3);
			if (d.mem().on !== false) d.bad.push("the 見せない is forgotten");
		}],
		["a word gets no answer at all, not even that it was lost: 見せない goes on all the same", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			d.line.mute = true;
			d.press(d.a, false);
			await d.wait(1e3);
			d.line.mute = false;
			await d.wait(60e3);
		}],
		["locked, and put away in the same moment", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			d.lock(d.a);
			frozen(d.away, d.a);
			await d.wait(600e3);
		}],
		["a page that was opened before the newest file was run on the server: its lock closes, and it knows what it leaves behind", async d => {
			const b = d.open("B");
			d.a.lv = 15;
			d.press(b, true);
			await d.wait(3e3);
			b.dead = true;
			d.line.up = d.a.online = false;
			const said = d.a.V.bye();
			await d.wait(1e3);
			if (!(await said)) d.bad.push("deleting the data says that nobody can see the home, and it is open");
			d.line.up = d.a.online = true;
			d.lock(d.a);
			await d.wait(60e3);
		}],
		["the data are deleted in the very moment in which another window has sent 見せる", async d => {
			const b = d.open("B");
			await d.wait(3e3);
			d.press(b, true);
			await d.wait(205);
			await deleted(d);
		}],
		["the data are deleted while the first answer to a 見せる of the same window is on its way: nothing more is sent", async d => {
			d.press(d.a, true);
			await d.wait(150);
			await deleted(d);
		}],
		["the data are to be deleted without a connection, the line comes back, and the page does not know it yet: that is said first, and the next press closes the home", async d => {
			const o = await warned(d);
			d.line.up = true;
			await o.press(20e3);
			if (o.gone || o.said[1] !== "wpBack") d.bad.push("it is not said that the data on the server can be deleted now");
			await o.press(20e3);
			if (!o.gone || d.srv.on) d.bad.push(`${o.gone ? "deleted" : "not deleted"}, and the home is ${d.srv.on ? "open" : "closed"}`);
		}],
		["… the line is back, but words get lost: it is said once more, and with a good line it works", async d => {
			const o = await warned(d);
			d.line.up = d.a.online = true;
			d.line.bad = 1;
			await o.press(60e3);
			if (o.gone || o.said.length !== 2) d.bad.push(`${o.gone ? "deleted" : "not deleted"}, said ${o.said.length} times, and the home is open`);
			d.line.bad = 0;
			await o.press(20e3);
			if (!o.gone || d.srv.on) d.bad.push(`${o.gone ? "deleted" : "not deleted"}, and the home is ${d.srv.on ? "open" : "closed"}`);
		}],
		["… there is no connection at all: whoever presses again gets what was said", async d => {
			const o = await warned(d);
			await o.press(20e3);
			if (!o.gone || o.said.length !== 1) d.bad.push("the student cannot delete the data of the device");
			d.srv.on = false;
		}],
		["… the server gives no answer, and the sheet is closed meanwhile: that calls it off. Opened again it takes one press for the sentence and one more", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			d.a.online = false;
			d.legs.push(...Array(8).fill(9e3));
			const o = sheet(d);
			await o.press(4e3);
			o.close();
			await d.wait(60e3);
			if (o.gone || o.said.length || o.line !== "wpStop") d.bad.push(`closed, and ${o.gone ? "deleted all the same" : "not said that it stays"}`);
			d.line.up = d.a.online = false;
			o.open();
			await o.press(20e3);
			if (o.gone || o.said.length !== 1) d.bad.push(`${o.gone ? "deleted" : "not deleted"}, said ${o.said.length} times`);
			await o.press(20e3);
			if (!o.gone) d.bad.push("the student cannot delete the data of the device");
			d.srv.on = false;
		}],
		["the data are being deleted, and the sheet is closed at once: nothing is deleted, and the home opens again within a few seconds (the phone may be put away then)", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			const o = sheet(d);
			await o.press(150);
			o.close();
			await d.wait(5e3);
			if (!d.srv.on) d.bad.push("the home does not open again at once");
			await d.wait(55e3);
			if (o.gone || o.line !== "wpStop") d.bad.push(`closed, and ${o.gone ? "deleted all the same" : "not said that it stays"}`);
			if (!d.srv.on) d.bad.push("the home does not open again");
		}],
		["… closed, opened again and pressed again while the first one is still under way: it is deleted once, and the home is closed", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			const o = sheet(d);
			await o.press(150);
			o.close();
			await d.wait(50);
			o.open();
			await o.press(20e3);
			if (!o.gone || o.said.length || d.srv.on) d.bad.push(`${o.gone ? "deleted" : "not deleted"}, said: ${o.said}, and the home is ${d.srv.on ? "open" : "closed"}`);
		}],
		["見せる, the data are deleted a moment later, and the phone sleeps for twenty seconds in that very moment: nothing opens the home", async d => {
			d.press(d.a, true);
			await d.wait(110);
			const o = wipes(d);
			await d.wait(20);
			frozen(d.away, d.a);
			await d.wait(19.5e3);
			d.back(d.a);
			await d.wait(60e3);
			if (o.said !== "") d.bad.push(`the data are not deleted (${o.said})`);
		}],
		["the data are being deleted, and a shared start begins a session: nothing is deleted", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			const o = sheet(d);
			await o.press(20);
			o.busy = true;
			await d.wait(60e3);
			if (o.gone || o.said[0] !== "wpBusy") d.bad.push(`${o.gone ? "deleted" : "not deleted"} in the middle of a session, said: ${o.said}`);
			if (!d.srv.on) d.bad.push("the home does not open again");
		}],
		["the data are being deleted, and the phone is put away a moment later: the home is closed all the same", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			d.a.V.bye();
			await d.wait(20);
			frozen(d.away, d.a);
			await d.wait(600e3);
			if (d.srv.on) d.bad.push("the home stays open");
		}],
		["…and it is looked at again minutes later, on a slow line: nothing opens the home while they are being deleted", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			const o = wipes(d);
			await d.wait(20);
			frozen(d.away, d.a);
			await d.wait(300e3);
			d.legs.push(100, 2500);
			d.back(d.a);
			await d.wait(60e3);
			if (o.said === undefined) d.bad.push("it never comes to an end");
		}],
		["見せる, put away before the answer is there, and looked at again: it is only said that friends can come when they can", async d => {
			d.press(d.a, true);
			await d.wait(350);
			frozen(d.away, d.a);
			await d.wait(5e3);
			d.back(d.a);
			await d.wait(3e3);
			if (!d.srv.on || !d.mem().on) d.bad.push(`the last word was 見せる, the home is ${d.srv.on ? "open" : "closed"}, the switch says ${d.mem().on}`);
		}],
		["another window writes in the very moment in which 見せない is pressed: it stands", async d => {
			d.press(d.a, true);
			await d.wait(3e3);
			const b = d.open("B");
			await d.wait(5e3);
			b.V.state();
			/* the answer to B comes five thousandths of a second after the press, before B has heard of it */
			await d.wait(195);
			d.press(d.a, false);
			await d.wait(60e3);
			if (d.mem().on !== false) d.bad.push(`the switch says ${d.mem().on}`);
		}],
		["another window writes in the very moment in which the server says yes to 見せる: it stands", async d => {
			const b = d.open("B");
			await d.wait(3e3);
			d.legs.push(100, 100, 100, 100, 155);
			d.press(d.a, true);
			await d.wait(150);
			b.V.state();
			await d.wait(60e3);
			if (!d.srv.on || d.mem().on !== true) d.bad.push(`the home is ${d.srv.on ? "open" : "closed"}, the switch says ${d.mem().on}`);
		}],
		["another window writes in the very moment in which 見せる is sent, and the first one is closed before the answer: the home does not stay open without anybody knowing it", async d => {
			const b = d.open("B");
			await d.wait(3e3);
			/* the answer to B comes five thousandths of a second after A has written down that its 見せる is on its way */
			d.legs.push(100, 100, 100, 90);
			d.press(d.a, true);
			await d.wait(15);
			b.V.state();
			await d.wait(235);
			d.a.dead = true;
			await d.wait(60e3);
		}],
		["the device has been somebody else before, and 見せない is pressed before the sign-in is done: it stands", async d => {
			d.a.dead = true;
			d.knows({askD: "2026-12-1", asks: 3}, "somebody");
			const b = d.open("B");
			d.press(b, true);
			await d.wait(3e3);
			b.dead = true;
			d.line.up = false;
			const c = d.open("C");
			c.uid = null;
			d.press(c, false);
			await d.wait(3e3);
			d.line.up = c.online = true;
			c.uid = "me";
			await d.wait(60e3);
			if (d.mem().on !== false) d.bad.push("the 見せない is forgotten");
		}],
		["a new phone without a connection does not say that nobody can see the home", async d => {
			d.a.dead = true;
			d.srv.on = true;
			d.knows({});
			d.line.up = false;
			const b = d.open("B");
			await d.wait(3e3);
			const said = b.V.bye();
			await d.wait(1e3);
			if (!(await said)) d.bad.push("it is said, and the home is open");
			d.line.up = b.online = true;
			d.press(b, false);
			await d.wait(3e3);
		}]
	];
const t0 = Date.now(),
	red = [],
	well = [];
for (const [what, f] of FIXED) {
	const r = await day(1, f);
	if (SHOW) console.log(`${what}\n${r.log.join("\n")}\n`);
	if (r.bad.length) red.push(console.log(`FAIL  ${what}: ${r.bad.join(" | ")}`));
}
if (red.length) {
	console.log(`${red.length} of the ${FIXED.length} fixed days end badly. Step by step: SHOW=1 node doortest.mjs 0`);
	process.exit(1);
}
let open9 = 0;
for (let s = SEED; s < SEED + DAYS; s++) {
	const r = await day(s);
	if (r.well != null) well.push(r.well);
	open9 = Math.max(open9, r.open9 || 0);
	if (r.bad.length) red.push([s, r]);
	if (SHOW) console.log(`day ${s}\n${r.log.join("\n")}\n`);
}
if (!DAYS) {
	console.log(`the ${FIXED.length} fixed days are well`);
	process.exit(0);
}
well.sort((a, b) => a - b);
for (const [s, r] of red.filter(Boolean).slice(0, LIST)) console.log(`FAIL  day ${s}: ${r.bad.join(" | ")}`);
if (red.length) console.log(`${red.length} of ${DAYS} days end badly. Step by step: SHOW=1 node doortest.mjs 1 ${red[0][0]}`);
else console.log(`${DAYS} days by chance: 見せない, the lock and a deleted phone always close the home. With a good line that takes ${open9} s at the most; everything is as the switch says after ${well[well.length >> 1] ?? 0} s, at the latest after ${well.at(-1) ?? 0} s (${Math.round((Date.now() - t0) / 1e3)} s)`);
process.exit(red.length ? 1 : 0);
