/* One running focus session, several pages of one browser: it is recorded exactly once, whatever happens (Tabs in js/app/clock.js, the start in js/app/boot.js). No browser, about a quarter of a minute.
     node tabstest.mjs [days] [first seed]     first the days of the list FIXED, then 1500 days by chance (0: none); always the same ones for the same seed
     SHOW=1 node tabstest.mjs 1 208            one day, step by step
     ROOT=<another checkout>                   the same days with another version of the program
     LIST=20                                   how many bad days are named (5)
     ALL=1                                     harder days: a device so busy that the browser answers up to two seconds late, and things that happen in the same moment
   The program is taken as it is (the list PARTS); the browser around it is made up: one storage for all pages, the lock (navigator.locks), the clock, and pages that are seen, hidden, frozen, killed, loaded anew,
   put away as a whole and brought back (a link, and Back), or opened before they are shown. Every third day the browser has no locks, every fifth day it lets every timer of a page that nobody has seen for five minutes
   run only once a minute (others do that only with timers that set each other), and every seventh day the student has chosen the strict mode.
   A page reads what another one has written only when the message about it arrives; one that was frozen still reads old things when it wakes up. So it is in Chromium (measured), and it is why store.awake() is there.
   Why like this: whoever thinks up such days one by one never thinks of all of them, and what gets lost here is an hour of somebody's work. The rules (1 to 10) stand where they are looked at.
   Rule 1 is stricter than what the student would see: of two records with the same number the list keeps one, but あかり were paid twice for it, and the minutes can be the wrong ones.
   FIXED: days in which several things have to meet, so chance finds them rarely. Each one was a fault once, or ends badly when one certain protection is taken out.
   Left out: the shared start (togethertest.mjs), records that are corrected or deleted in two pages (savetest.mjs), a clock of the device that is set to another time. */
import fs from "fs";
import path from "path";
import {fileURLToPath, pathToFileURL} from "url";
const DAYS = +(process.argv[2] ?? 1500),
	SEED = +process.argv[3] || 1,
	SHOW = !!process.env.SHOW,
	ALL = !!process.env.ALL,
	ROOT = process.env.ROOT || fileURLToPath(new URL("..", import.meta.url)),
	SEC = 1e3,
	MIN = 60e3,
	HOUR = 3600e3;

/* ================= the program ================= */
const stop = x => {
	console.log(`FAIL  ${x}`);
	process.exit(1);
};
const read = f => {
		const at = path.join(ROOT, "js/app", f);
		if (!fs.existsSync(at)) stop(`js/app/${f} is not there any more: tools/tabstest.mjs has to learn where its part of the timer is now`);
		return fs.readFileSync(at, "utf8");
	},
	FILES = Object.fromEntries(["base", "store", "clock", "records", "timer", "boot", "timerview", "todo"].map(k => [k, read(k + ".js")]));
/* a piece of a file, from its first words to its last ones */
const cut = (file, from, to) => {
		const src = FILES[file],
			a = src.indexOf("\n" + from) + 1,
			b = a ? src.indexOf(to, a) : -1;
		if (b < 0) stop(`js/app/${file}.js has no part “${from} …” any more: tools/tabstest.mjs has to learn where it is now`);
		return src.slice(a, b + to.length);
	},
	fn = (file, name) => cut(file, (FILES[file].includes(`\nasync function ${name}(`) ? "async " : "") + `function ${name}(`, "\n}\n"),
	/* a whole file without its links to the others */
	whole = file => FILES[file].replace(/^import [\s\S]*?;$/gm, "").replace(/^export \{[\s\S]*?\};$/m, "");
const TIMER = ["start", "pause", "resume", "pauseOver", "finish", "strictEnd", "skipBreak", "startExam", "examCard", "recordBlock", "stopExam", "check"],
	BOOT = ["recoverAt", "askAway", "pickUp"];
/* in the order in which the browser meets them */
const PARTS = [
	cut("base", "const must = ", "\n};\n"),
	whole("store"),
	whole("clock"),
	/* the list of records as it is kept on the device */
	cut("records", "let sessions, timed;", "return store.set(\"sessions\", sessions);\n};\n"),
	cut("records", "const record = o => {", "\n};\n").replace("record", "keep"),
	...TIMER.map(k => fn("timer", k)),
	cut("todo", "const Away = {", "\n};\n"),
	cut("todo", "const myPhase = ", ";\n"),
	"const renderTimer = () => check();\n",
	/* with edgeIn and loop */
	cut("timerview", "let tick = 0;", "\n};\n"),
	cut("timerview", 'addEventListener("pageshow"', "\n});\n"),
	cut("timerview", "setInterval(() => {\n\tif (RUN(S.phase)) saveS();", ";\n}, 30e3);\n"),
	cut("timerview", 'document.addEventListener("visibilitychange"', "\n});\n"),
	cut("boot", "const ASK_MAX", ";\n"),
	...BOOT.map(k => fn("boot", k)),
	cut("boot", "if (RUN(S.phase)) {", "\n}\n"),
	"changed();\nloop();\n"
];
/* every name that these parts take from outside: what the files take from each other, and what stands beside the parts in the same file. What a day does not need is an empty thing */
const names = (src, re) => [...src.matchAll(re)].flatMap(m => m[1].split(",").map(x => x.trim().split(" as ").pop())).filter(Boolean),
	MADE = new Set([
		...["store", "clock"].flatMap(k => names(FILES[k], /^export \{([\s\S]*?)\};$/gm)),
		...[...TIMER, ...BOOT, "Away", "must", "myPhase", "renderTimer", "tick", "edgeIn", "loop", "ASK_MAX", "sessions", "timed", "setRows", "gone", "joinSessions", "saveSessions", "keep"]
	]),
	BROWSER = "window addEventListener document navigator localStorage location performance setTimeout clearTimeout setInterval Date Oops".split(" "),
	NAMES = [
		...new Set([
			...BROWSER,
			...Object.values(FILES).flatMap(src => [...names(src, /^import \{([\s\S]*?)\} from/gm), ...names(src, /^import (\* as \w+) from/gm)]),
			...["records", "timer", "boot", "timerview", "todo"].flatMap(k => names(FILES[k], /^(?:async function|function|const|let) (\w+)/gm))
		])
	].filter(k => !MADE.has(k));
let make;
try {
	make = new Function(
		...NAMES,
		`"use strict";\n${PARTS.join("\n")}
return {Tabs, store, keep, start, startExam, pause, resume, finish, stopExam, skipBreak, loop, saveS, get S() { return S; }, get hold() { return askHold; }};`
	);
} catch (e) {
	stop(`the parts of the timer do not fit together any more (${e.message}): tools/tabstest.mjs has to learn what has moved`);
}

/* ================= chance ================= */
/* always the same for the same seed */
const dice = seed => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
	return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
/* until every promise that can go on has gone on */
const settle = async () => {
	for (let i = 0; i < 12; i++) await null;
};
const none = new Proxy(() => none, {get: (_, k) => (k === Symbol.toPrimitive ? () => "" : none)}),
	runs = p => p === "focus" || p === "paused" || p === "exam",
	/* 本番モード with two papers and a break between them */
	PAPERS = [
		{k: "a", min: 20},
		{k: "brk", min: 5, brk: 1},
		{k: "b", min: 20}
	],
	LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
	/* a day begins at nine o'clock in the morning */
	NINE = Date.UTC(2026, 11, 1),
	KEY = "focusfamily.v1.",
	LOG = await import(pathToFileURL(path.join(ROOT, "js/log.js"))),
	/* no student opens so many pages on one day */
	MANY = 150;
/* a promise that fails and that nobody catches: see rule 7 */
let fell = null;
process.on("unhandledRejection", e => (fell ??= e));

async function day(seed, fixed) {
	const R = dice(seed),
		chance = p => R() < p,
		pick = l => l[Math.floor(R() * l.length)],
		log = [],
		bad = [],
		pages = [],
		opt = {locks: fixed ? !fixed.nolocks : seed % 3 !== 0, lazy: fixed ? !!fixed.lazy : seed % 5 === 0, strict: fixed ? !!fixed.strict : seed % 7 === 0};
	let T = NINE,
		n = 0,
		/* until then every second counts, see “when” */
		quick = 0,
		/* how many timers have set each other in a row */
		deep = 0,
		/* how long the browser needs for an answer on a fixed day */
		slow = 5;
	const clock = t => {
			const s = (t - NINE) / 1e3;
			return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${(s % 60).toFixed(2).padStart(5, "0")}`;
		},
		say = x => SHOW && log.push(`${clock(T).padStart(11)}  ${x}`),
		wrong = x => bad.length < 4 && !bad.includes(x) && (bad.push(x), say(`!!! ${x}`)),
		stir = () => (quick = T + 12 * SEC);

	/* ---- what comes next: timers of the pages {p, want, f}, and what is on its way inside the browser {t, f} ---- */
	let plan = [];
	const after = (ms, f) => {
			const e = {t: T + ms, n: ++n, f};
			plan.push(e);
			return e;
		},
		/* A page that is seen: at its time, but only for twelve seconds after something has happened; then the program looks at the clock twice a minute instead of every second (a day would take too long, and in between nothing
		   changes: the program reckons with the time of day, not with the number of its looks). A hidden page: at the next full second, and after five minutes only once a minute when timers set each other (opt.lazy: all of them).
		   A frozen one, and one that is put away: not at all */
		when = e => {
			if (!e.p) return e.t;
			const {look, beat, dim} = e.p,
				from = quick - 12 * SEC,
				soon = () => (e.want <= quick ? e.want : Math.max(quick, Math.ceil(e.want / 30e3) * 30e3));
			if (look === "seen" && !e.p.stuck) return e.want < from ? from + (beat % SEC) : soon();
			if ((look === "hidden" || look === "early") && !e.p.stuck) {
				const long = e.want >= dim + 5 * MIN,
					step = long && (opt.lazy || e.every || e.deep > 4) ? MIN : SEC;
				return Math.ceil(((long || e.want < from ? e.want : soon()) - beat) / step) * step + beat;
			}
			return Infinity;
		},
		/* performance.now of a page. The twelve seconds above are an idea of this check: the page must not take the time that is left out for a time in which it stood still */
		ran = p => {
			p.ran += (p.look === "seen" || (p.look !== "frozen" && T < p.dim + 5 * MIN)) && !p.slept && !p.stuck ? Math.min(T - p.last, SEC) : T - p.last;
			p.last = T;
			p.slept = false;
			return p.ran;
		};

	/* ---- the browser: one storage and one lock for all pages ---- */
	const box = new Map([[KEY + "prefs", '{"id":"me"}']]),
		live = () => pages.filter(p => !p.dead),
		awake = p => p.look === "seen" || p.look === "hidden" || p.look === "early",
		seen = () => pages.filter(p => !p.dead && p.look === "seen" && !p.stuck),
		has = p => runs(p.app.S.phase) && !p.app.Tabs.other,
		sheet = p => !!p.els.twin?.open,
		asks = p => !!p.els.away?.open,
		/* RULE 6, first half: the pages do not take the session from each other for ever.
		   Exception: in a browser without locks a page in which the question about an absence stands gives no sign of life, so two windows side by side take the question from each other every five seconds
		   until it is answered. Harmless for the record: nothing is counted meanwhile, and the answer counts in every one of them */
		endless = () => pages.length > MANY && opt.locks;
	/* RULE 7, first half: never a fault in the program, also not “Maximum call stack size exceeded” */
	const fault = (p, e) => {
			if (e instanceof ReferenceError) stop(`the timer asks for something new (${e.message}): tools/tabstest.mjs has to learn it`);
			wrong(`7: page ${p.id}: ${String(e?.message || e)}`);
		},
		run = (p, f) => {
			try {
				return f();
			} catch (e) {
				fault(p, e);
			}
		},
		/* what comes from outside into a page: a frozen one keeps it until it wakes, one that is put away or gone never hears of it */
		into = (p, f) => {
			if (p.dead || p.look === "away") return;
			if (p.look === "frozen" || p.stuck) p.kept.push(f);
			else return f();
		},
		/* visibilitychange: the listeners with “true” first, then those of the document, then those of the window. Between two listeners promises go on */
		fire = async (p, type, ev = {}) => {
			for (const l of p.on.filter(l => l.type === type).sort((a, b) => a.turn - b.turn)) {
				run(p, () => l.f(ev));
				await settle();
			}
		};
	let held = null;
	const lose = p => {
			if (held?.p !== p) return;
			say(`              the lock is free (${p.id})`);
			held = null;
			stir();
		},
		/* the browser answers after some milliseconds, with ALL=1 now and then after two seconds. A page that is not shown yet gets no answer until it is */
		asked = (p, f) => {
			p.open++;
			const go = () => {
				p.open--;
				f();
			};
			if (p.look === "early") p.wait.push(go);
			else after(fixed ? slow : ALL && chance(0.02) ? 2e3 * R() : 1 + 20 * R(), () => p.dead || go());
		},
		locksOf = p => ({
			request: (name, o, cb) =>
				new Promise((done, fail) =>
					asked(p, () => {
						if (held && !o.steal) {
							if (!o.ifAvailable) wrong("a request that waits for the lock: tools/tabstest.mjs has to learn it");
							return into(p, () => void Promise.resolve(run(p, () => cb(null))).then(done, fail));
						}
						const old = held,
							me = (held = {p, fail});
						stir();
						say(`              ${p.id} has the lock${old ? `, taken from ${old.p.id}` : ""}`);
						if (old) into(old.p, () => old.fail(new Error("AbortError")));
						into(p, () => {
							Promise.resolve(run(p, () => cb({name}))).then(v => {
								if (held === me) lose(p);
								done(v);
							}, fail);
						});
					})
				),
			query: () => new Promise(done => asked(p, () => into(p, () => done({held: held ? [{name: "focusfamily-timer"}] : [], pending: []}))))
		}),
		write = (p, k, v) => {
			if (fixed?.full) throw new Error("QuotaExceededError");
			const was = box.get(k) ?? null,
				at = ++n,
				/* what this page or another one reads from now on; a later word stands, its own or that of a third page */
				reads = o => {
					if ((o.upto.get(k) || 0) > at) return;
					o.upto.set(k, at);
					if (v === null) o.view.delete(k);
					else o.view.set(k, v);
				};
			reads(p);
			if (was === v) return;
			if (v === null) box.delete(k);
			else box.set(k, v);
			if (k === KEY + "tab") stir();
			if (k === KEY + "timer") saved(p, was, v);
			for (const o of pages) {
				if (o === p || o.dead) continue;
				if (o.look === "away") {
					reads(o);
					o.kept.push(() => fire(o, "storage", {key: k}));
					continue;
				}
				/* a moment later the page reads it, and a moment after that it is told; one after the other */
				const lag = () => R() * (ALL && chance(0.05) ? 250 : 60);
				o.reads = Math.max(o.reads, T + (fixed ? 10 : 1 + lag()));
				o.hears = Math.max(o.hears, o.reads + (fixed ? fixed.late || 0 : lag()));
				/* put away meanwhile: see above */
				after(o.reads - T, () => (o.look === "away" ? reads(o) : into(o, () => reads(o))));
				after(o.hears - T, () => (o.look === "away" ? o.kept.push(() => fire(o, "storage", {key: k})) : into(o, () => fire(o, "storage", {key: k}))));
			}
		};

	/* ---- what the student has really done: by the start of the session ---- */
	/* who has saved a running session last, and when */
	let sign = {};
	const truth = new Map(),
		records = [],
		of = p => truth.get(p.app?.S.start),
		/* time studied up to t, without the pauses */
		upTo = (o, t) => o.acc + (o.pausedAt ? 0 : Math.max(0, t - o.seg)),
		/* The page has saved the session (hb is its sign of life), or it is over.
		   When nobody has saved it for a long time, 本番モード and the strict mode end at the last sign of life after ten minutes, everything after twelve hours. That is said on the screen (m_recover) and meant like that */
		saved = (p, was, v) => {
			const S = JSON.parse(v || "{}"),
				old = JSON.parse(was || "{}"),
				o = truth.get(runs(S.phase) ? S.start : old.start);
			if (runs(S.phase) && S.hb !== old.hb) sign = {p, t: T};
			if (!o) return;
			if (runs(S.phase)) o.hb = Math.max(o.hb, S.hb || 0);
			else if (runs(old.phase) && T - o.hb > (o.kind === "exam" || opt.strict ? 10 * MIN : 12 * HOUR)) o.end ??= o.hb;
		},
		begins = (p, kind, plan) => {
			const S = p.app.S;
			/* harder days: two pages start something within the same quarter of a second. The later one counts */
			for (const o of truth.values()) if (T - o.start < 250) o.end ??= T;
			truth.set(S.start, {start: S.start, kind, plan, acc: 0, seg: S.start, pausedAt: 0, hb: T, end: null, left: null});
		},
		/* Strict mode: whoever leaves the screen for more than a quarter of a minute ends the session. From then on nothing is owed */
		leaves = p => {
			const o = p.app && has(p) && of(p);
			if (o) o.left ??= upTo(o, T);
		},
		record = (p, r) => {
			say(`              recorded by ${p.id}: from ${clock(r.start)} to ${clock(r.end)}, ${r.min} minutes`);
			/* RULE 1: a session is never recorded twice (a paper of 本番モード counts as one) */
			if (records.some(x => x.id === r.id)) wrong(`1: the session of ${clock(r.start)} is recorded twice`);
			const o = of(p);
			records.push({...r, of: o});
			p.app.keep(r);
			if (!o) return wrong(`1: something is recorded that nobody has started (${clock(r.start)})`);
			/* RULE 3, second half: never more than was studied. A pause does not count, nor what comes after 終わる or 「やめていた」 */
			const most = o.kind === "exam" ? (o.end ?? T) - r.start : upTo(o, o.end ?? T);
			if (r.min * MIN > most + 2 * SEC) wrong(`3: ${r.min} minutes are recorded, and it was ${(most / MIN).toFixed(1)}`);
		};

	/* ---- a page ---- */
	const open = async look => {
		const id = LETTERS[pages.length % 26] + (pages.length > 25 ? Math.floor(pages.length / 26) : ""),
			p = {id, look, dead: false, on: [], els: {}, kept: [], wait: [], open: 0, reads: 0, hears: 0, beat: R() * MIN, since: {}, view: new Map(box), upto: new Map(), ran: 0, last: T, slept: false, /* since when it is hidden */ dim: look === "seen" ? 0 : T},
			listen = turn => (type, f, first) => void p.on.push({type, f, turn: first ? 0 : turn}),
			timer = (f, ms, every) => {
				const e = {p, want: T + Math.max(0, +ms || 0), n: ++n, f, every, deep: deep + 1};
				plan.push(e);
				return e;
			};
		let NOW = null;
		const world = {
			window: {},
			addEventListener: listen(2),
			document: {
				get hidden() {
					return p.look !== "seen";
				},
				addEventListener: listen(1)
			},
			navigator: opt.locks ? {onLine: true, locks: locksOf(p)} : {onLine: true},
			localStorage: {
				getItem: k => p.view.get(k) ?? null,
				setItem: (k, v) => write(p, k, String(v)),
				removeItem: k => write(p, k, null)
			},
			location: {
				reload() {
					if (!p.leaving) after(20, () => into(p, () => anew(p)));
					p.leaving = true;
				}
			},
			performance: {now: () => ran(p)},
			setTimeout: (f, ms) => timer(f, ms),
			clearTimeout: e => e && (plan = plan.filter(x => x !== e)),
			setInterval: (f, ms) => timer(f, ms, ms),
			Date: {now: () => T},
			Oops: {},
			now: () => NOW ?? T,
			setNOW: v => (NOW = v),
			$: k =>
				(p.els[k] ??= {
					hidden: true,
					open: false,
					value: "",
					options: [],
					gone: [],
					addEventListener(k, f) {
						if (k === "close") this.gone.push(f);
					},
					/* the page hears of it a moment later */
					close() {
						this.open = false;
						after(2, () => into(p, () => this.gone.forEach(f => run(p, f))));
					},
					/* an older Safari refuses to open what is open */
					showModal() {
						if (this.open) throw new Error(`the sheet “${k}” is opened a second time`);
						this.open = true;
					}
				}),
			I18N: {ja: {}, en: {}},
			t: () => "",
			LOG,
			P: {id: "me", strict: opt.strict, subjects: [], lang: "ja", seat: 3, map: "grand", city: false, mine: false, fin1: true, react: true, closetOpen: true},
			uid: () => "p" + ++n,
			isObj: x => !!x && typeof x === "object" && !Array.isArray(x),
			placeNow: () => ["grand", 3],
			record: r => record(p, r),
			MC: {akari: 0},
			DAY: {bonusOf: () => 5, breakOf: () => 5},
			Day: {card: () => ({care: ""}), note() {}},
			dayKey: () => "",
			todoList: () => [],
			picked: () => null,
			curSubj: () => ({id: "m", name: "", cat: "math"}),
			besideMe: () => false,
			inRoom: () => true,
			atDesk: () => false,
			seatFirst: async () => true,
			examBlocks: () => PAPERS.map(b => ({...b})),
			Clock: {hold: () => false},
			Awake: {held: () => p.look === "seen"},
			pipOpen: () => false,
			curView: "room"
		};
		pages.push(p);
		if (endless()) wrong("6: the pages are loaded anew again and again");
		p.app = run(p, () => make(...NAMES.map(k => (k in world ? world[k] : none))));
		await settle();
		stir();
		return p;
	};
	/* the page is gone. Its lock is free a moment later */
	const gone = p => {
			p.dead = true;
			plan = plan.filter(e => e.p !== p);
			if (held?.p === p) after(fixed ? 50 : R() * 600, () => lose(p));
			stir();
		},
		turn = async (p, look) => {
			const was = p.look;
			if (look !== "seen" && was === "seen") leaves(p);
			ran(p);
			if (look !== "seen" && was === "seen") p.dim = T;
			p.look = look;
			p.since = {};
			/* a page that stands still hears of it when it goes on */
			if ((was === "seen") !== (look === "seen")) await into(p, () => fire(p, "visibilitychange"));
			stir();
		},
		/* closed, or left for good: pagehide comes first, then visibilitychange */
		close = async p => {
			leaves(p);
			await fire(p, "pagehide", {persisted: false});
			await turn(p, "hidden");
			gone(p);
		},
		anew = async p => {
			const {look} = p;
			await close(p);
			const o = await open(look);
			say(`${p.id}: is loaded anew, now it is ${o.id}`);
			return o;
		},
		/* no event at all: the phone needed the memory, or the browser fell over */
		kill = p => {
			leaves(p);
			gone(p);
		},
		/* a link: the browser puts the page away as it is. The lock is lost. With a question to the browser still open it does not keep the page */
		link = async p => {
			leaves(p);
			await fire(p, "pagehide", {persisted: true});
			ran(p);
			p.leaving = false;
			p.look = "hidden";
			await fire(p, "visibilitychange");
			if (p.open) return gone(p);
			p.look = "away";
			lose(p);
			stir();
		},
		/* Back: Chromium says visibilitychange before pageshow, other browsers after it */
		back = async (p, late) => {
			if (p.dead) return wrong("the browser has not kept the page: this day shows nothing");
			const steps = [() => fire(p, "visibilitychange"), () => fire(p, "pageshow", {persisted: true})];
			p.slept = true;
			p.look = "seen";
			p.since = {};
			stir();
			for (const f of late ? steps.reverse() : steps) await f();
			/* What was written meanwhile: by the rules of the web the page never hears of it. The Chromium of the tests hands it over now. A fixed day keeps to the rules */
			const rest = p.kept.splice(0);
			if (!fixed && chance(0.5))
				for (const f of rest) {
					await f();
					await settle();
				}
		},
		/* What a frozen page has missed. With “late” it runs for some milliseconds before that (measured: up to 26), its timers and its listeners too */
		hear = async (p, late) => {
			const rest = p.kept.splice(0),
				all = async () => {
					for (const f of rest) {
						await into(p, f);
						await settle();
					}
				};
			if (late) after(fixed ? 20 : 1 + 25 * R(), all);
			else await all();
		},
		/* a page that is seen is so busy that it stands still; and it runs again */
		busy = p => {
			ran(p);
			p.stuck = true;
		},
		goesOn = async (p, late) => {
			p.stuck = false;
			p.slept = true;
			p.since = {};
			await hear(p, late);
			stir();
		},
		/* the page is looked at */
		show = async (p, late) => {
			if (p.dead) return wrong("the page is gone: this day shows nothing");
			if (p.look === "frozen") {
				ran(p);
				p.look = "hidden";
				p.slept = true;
				await hear(p, late);
			}
			await turn(p, "seen");
			/* opened before it was shown: now the lock is given */
			for (const f of p.wait.splice(0)) f();
			await settle();
		},
		/* the others of the same window are hidden */
		alone = async p => {
			for (const o of live()) if (o !== p && o.look === "seen") await turn(o, "hidden");
		},
		sleep = ms => {
			for (const p of seen()) leaves(p);
			T += ms;
			/* on some devices the timers have not run on while it slept */
			if (!fixed && chance(0.5)) for (const e of plan) if (e.p) e.want += ms;
			for (const p of pages) {
				p.since = {};
				p.slept = true;
			}
			stir();
		};

	/* ---- the buttons ---- */
	/* a press in the first moment after sleep is done when everything has come (clock.js, the listener for “click”) */
	const come = async p => {
			for (let i = 0; !p.dead && p.look === "seen" && !(run(p, () => p.app.store.awake?.()) ?? true); i++) {
				if (i > (ALL ? 120 : 60)) return wrong(`7: page ${p.id} never trusts the storage again`);
				await wait(100);
			}
		},
		START = async (p, len) => {
			const {app} = p;
			if (app.S.phase === "break") run(p, app.skipBreak);
			if (app.S.phase === "idle") Object.assign(app.S, {mode: len, custom: len});
			run(p, () => app.start());
			const ok = app.S.phase === "focus" && !app.Tabs.other;
			if (ok) begins(p, "focus", len || 240);
			run(p, app.loop);
			await settle();
			return ok;
		},
		EXAM = async p => {
			const {app} = p;
			if (app.S.phase === "break") run(p, app.skipBreak);
			await app.startExam("day1", false, false).catch(e => fault(p, e));
			if (app.S.phase === "exam" && !app.Tabs.other) begins(p, "exam", 45);
			await settle();
		},
		PAUSE = async p => {
			const {app} = p,
				o = of(p);
			run(p, app.pause);
			if (app.S.phase === "paused" && !o.pausedAt) Object.assign(o, {acc: upTo(o, T), pausedAt: T});
			run(p, app.loop);
			await settle();
		},
		RESUME = async p => {
			const {app} = p,
				o = of(p);
			run(p, app.resume);
			if (app.S.phase === "focus" && o.pausedAt) Object.assign(o, {seg: T, pausedAt: 0});
			run(p, app.loop);
			await settle();
		},
		END = async p => {
			const {app} = p,
				o = of(p);
			run(p, app.S.phase === "exam" ? app.stopExam : () => app.finish(false));
			if (!runs(app.S.phase)) o.end = T;
			run(p, app.loop);
			await settle();
		},
		/* 「やめていた」: the session ends at the last sign of life */
		ANSWER = async (p, yes) => {
			if (!asks(p)) return wrong("the question about the absence does not stand there");
			const o = of(p);
			if (!yes) o.end = p.app.S.hb;
			run(p, p.els[yes ? "awayYes" : "awayNo"].onclick);
			/* another page was quicker */
			if (!yes && runs(phase())) o.end = null;
			await settle();
		},
		HERE = async p => {
			run(p, p.els.twinGo.onclick);
			await settle();
		};

	/* ---- rules that are looked at all the time ---- */
	const lasts = (p, k, is, ms, what) => {
			if (!is) p.since[k] = 0;
			else if (!p.since[k]) p.since[k] = T;
			else if (T - p.since[k] > ms) wrong(what());
		},
		phase = () => /"phase":"(\w*)"/.exec(box.get(KEY + "timer") || "")?.[1],
		look = () => {
			const l = seen(),
				count = l.filter(p => has(p) && !p.app.hold);
			for (const p of l) {
				/* RULE 9: the sheet and the question about an absence never stand there together */
				if (sheet(p) && asks(p)) wrong(`9: page ${p.id} says that another page has the session, and asks about the absence`);
				/* RULE 10: a page that counts nothing says why: the sheet or the question stands there. Without it 一時停止 and 終わる do nothing, and nobody knows it.
				   At its start it waits a few seconds for the lock and says nothing: mostly it gets it */
				if (p.app.hold || p.since.mute)
					lasts(p, "mute", p.app.hold && runs(p.app.S.phase) && !sheet(p) && !asks(p), (ALL ? 12 : 5) * SEC, () => `10: page ${p.id} counts nothing, and does not say why`);
				/* RULE 4: the sheet 「べつの画面で集中中です」 never stands on a page when no other page has the session. It takes over by itself: four seconds, and the time in which the browser opens it anew.
				   Without locks nobody knows that a page was killed, only that nobody has saved for a minute and a half */
				if (sheet(p) || p.since.sheet)
					lasts(
						p,
						"sheet",
						sheet(p) && !(runs(phase()) && (opt.locks ? held && held.p !== p : sign.p !== p && T - sign.t < 90 * SEC)),
						opt.locks ? (ALL ? 16 : 9) * SEC : 160 * SEC,
						() => `4: page ${p.id} says that another page has the session, and there is none`
					);
				/* RULE 5: two pages that are seen never both count for longer than a few seconds */
				if (count.length > 1 || p.since.two) lasts(p, "two", count.length > 1 && count.includes(p), 5 * SEC, () => `5: ${count.map(p => p.id).join(" and ")} both count`);
			}
		};
	let told = "";
	const tell = () => {
			const x = live()
				.map(p => {
					const S = p.app.S;
					return `${p.id} ${p.look}: ${S.phase}${p.app.Tabs.other ? ", sheet" : ""}${asks(p) ? ", question" : ""}${p.app.hold && !p.app.Tabs.other && !asks(p) ? ", waits" : ""}`;
				})
				.join(" | ");
			if (x !== told) say(`              [${(told = x)}]`);
		},
		go = async until => {
			for (;;) {
				let e = null,
					at = Infinity;
				for (const x of plan) {
					const t = when(x);
					if (t < at || (e && t === at && x.n < e.n)) {
						e = x;
						at = t;
					}
				}
				if (!e || at > until || endless()) break;
				T = Math.max(T, at);
				look();
				if (e.every) e.want = T + e.every;
				else plan.splice(plan.indexOf(e), 1);
				if (e.p) {
					ran(e.p);
					deep = e.deep;
					run(e.p, e.f);
				} else await e.f();
				await settle();
				deep = 0;
				if (SHOW) tell();
			}
			T = Math.max(T, until);
			look();
			if (SHOW) tell();
		},
		wait = ms => go(T + ms);

	/* ---- the evening: the student looks at every page that is still there, answers, and lets the timer run to its end. Then every page is free, and a new session can be started ---- */
	const evening = async () => {
		say("--- evening");
		const rest = async p => {
			for (let i = 0; i < 60; i++) {
				p = seen()[0] || (await open("seen"));
				await come(p);
				if (sheet(p)) {
					await wait(100 * SEC);
					if (!p.dead && sheet(p)) await HERE(p);
				} else if (asks(p)) await ANSWER(p, true);
				else if (p.app.S.phase === "paused") await RESUME(p);
				else if (!runs(p.app.S.phase) && !p.app.hold) return p;
				await wait(i ? 10 * MIN : 5 * SEC);
			}
			wrong(`6: page ${p.id} never gets free: ${p.app.S.phase}${sheet(p) ? ", the sheet" : ""}${asks(p) ? ", the question" : ""}${p.app.hold ? ", it waits" : ""}`);
			return p;
		};
		for (const p of live()) if (p.stuck) await goesOn(p);
		/* RULE 6, second half: in the end the student can always start again: no sheet, no question, nothing that waits */
		for (const p of [...live(), null]) {
			if (p?.dead) continue;
			if (p) {
				/* no hand is quicker at another page */
				await wait(SEC / 2);
				if (p.dead) continue;
				await alone(p);
				if (p.look === "away") await back(p, chance(0.5));
				else await show(p, chance(0.5));
				await wait(2 * SEC);
			}
			await rest(p);
		}
		const p = await rest();
		if (!(await START(p, 25))) wrong(`6: page ${p.id} does not start any more`);
		await wait(26 * MIN);
	};
	/* RULE 2: a session that the student has not ended is never lost and never shorter than planned; one that was ended has the time up to there */
	const reckon = () => {
		for (const o of truth.values()) {
			const mine = records.filter(r => r.of === o),
				end = o.end ?? T,
				owes = (from, ms) => {
					const least = Math.floor((ms - 2 * SEC) / MIN),
						r = mine.find(r => r.start === from);
					if (least >= 1 && !(r?.min >= least)) wrong(`2: the session of ${clock(from)} has ${least} minutes, ${r ? r.min + " are" : "nothing is"} recorded`);
				};
			if (o.kind === "exam") {
				let at = o.start;
				for (const b of PAPERS) {
					if (!b.brk) owes(at, Math.min(end - at, b.min * MIN, o.left !== null && opt.strict ? o.start + o.left - at : Infinity));
					at += b.min * MIN;
				}
			} else owes(o.start, Math.min(upTo(o, end), o.plan * MIN, o.left !== null && opt.strict ? o.left : Infinity));
		}
		/* RULE 8: every record stands in the list on the device, once and with its minutes. Two pages keep one list, and the older one must not go over the newer one */
		if (!fixed?.full) {
			const kept = JSON.parse(box.get(KEY + "sessions") || "[]");
			for (const r of records) {
				const n = kept.filter(x => x.id === r.id && x.min === r.min).length;
				if (n !== 1) wrong(`8: the record of ${clock(r.start)} (${r.min} minutes) stands ${n} times in the list on the device`);
			}
		}
		/* RULE 3: two records never lie over each other in time */
		const l = [...records].sort((a, b) => a.start - b.start);
		for (let i = 1; i < l.length; i++) if (l[i].start < l[i - 1].end - 1.5 * SEC) wrong(`3: the records of ${clock(l[i - 1].start)} and ${clock(l[i].start)} lie over each other`);
	};
	const over = async () => {
		if (!bad.length || SHOW) await evening();
		reckon();
		/* RULE 7, second half: a promise that failed */
		await new Promise(setImmediate);
		if (fell) fault({id: "?"}, fell);
		fell = null;
		return {bad, log, records: records.length};
	};

	if (fixed) {
		const a = await open("seen"),
			d = {a, pages, records, nolocks: fixed.nolocks, lock: () => held?.p, late: ms => (slow = ms), wait, open, START, EXAM, PAUSE, RESUME, END, ANSWER, HERE, close, kill, link, back, show, turn, alone, anew, sleep, busy, goesOn, sheet, asks, wrong, runs};
		await wait(2 * SEC);
		await fixed.f(d);
		return over();
	}

	/* ---- what can happen by chance: [how often, which pages, what it is called, what it does] ---- */
	let pressed = 0;
	const free = p => !sheet(p) && !asks(p) && !p.leaving,
		/* a button on a page that is seen. Meanwhile it can have gone */
		press = (often, is, what, f) => [often, () => seen().filter(is), what, async p => {
			/* no hand presses twice within a tenth of a second */
			await wait(Math.max(0, pressed + 100 - T));
			await come(p);
			pressed = T;
			if (!p.dead && p.look === "seen" && is(p)) await f(p);
		}],
		ACTS = [
			press(5, p => free(p) && !runs(p.app.S.phase), "starts", async p => {
				const len = pick([25, 25, 50, 0]);
				say(`${p.id}: ${len} minutes`);
				await START(p, len);
			}),
			press(1, p => free(p) && !runs(p.app.S.phase), "starts 本番モード", EXAM),
			press(3, p => free(p) && has(p) && p.app.S.phase === "focus", "pauses", PAUSE),
			press(4, p => free(p) && has(p) && p.app.S.phase === "paused", "goes on after the pause", RESUME),
			press(1.5, p => free(p) && has(p), "終わる", END),
			press(3, sheet, "こちらで続ける", HERE),
			press(3, asks, "「勉強していた」", p => ANSWER(p, true)),
			press(2, asks, "「やめていた」", p => ANSWER(p, false)),
			/* Chromium before 134 lets a page refuse Esc and Back only once */
			press(1, p => sheet(p) || asks(p), "Esc, although it has to be answered", async p => {
				for (const k of ["twin", "away"]) if (p.els[k]?.open) p.els[k].close();
				await settle();
			}),
			[2, live, "is closed", async p => (p.look === "away" || p.look === "frozen" || p.stuck ? kill(p) : close(p))],
			[1.5, live, "is killed", kill],
			[2, seen, "is loaded anew", anew],
			[3, seen, "a link: the page is put away as a whole", link],
			[4, () => live().filter(p => p.look === "away"), "Back: it is there again", async p => {
				/* no hand is quicker at another page */
				await wait(SEC / 2);
				if (p.dead) return;
				await alone(p);
				await back(p, chance(0.5));
			}],
			[2.5, () => (live().length < 4 ? [null] : []), "a new page", async () => {
				if (chance(0.8)) await alone();
				await open("seen");
			}],
			[1, () => (live().length < 4 ? [null] : []), "a page is opened behind the others", () => open("hidden")],
			[1.5, () => (live().length < 4 ? [null] : []), "a page is opened before it is shown", () => open("early")],
			[4, () => live().filter(p => p.look !== "seen" && p.look !== "away"), "is looked at", async p => {
				if (chance(0.8)) await alone(p);
				await show(p, chance(0.5));
			}],
			[3, seen, "is hidden", async p => {
				await turn(p, "hidden");
				if (chance(0.5)) after(R() * 5 * SEC, () => void (!p.dead && p.look === "hidden" && ((p.look = "frozen"), say(`${p.id}: is frozen`))));
			}],
			[0.7, () => (seen().length > 1 ? seen() : []), "is so busy that it stands still, beside another window", async p => {
				busy(p);
				after((6 + R() * 45) * SEC, () => p.dead || !p.stuck || (say(`${p.id}: runs again`), goesOn(p, chance(0.7))));
			}],
			[1, () => [null], "the device sleeps", () => sleep(chance(0.8) ? R() * 2 * HOUR : R() * 15 * HOUR)]
		],
		happen = async () => {
			const l = ACTS.map(a => [a[0], a[1](), a[2], a[3]]).filter(a => a[1].length);
			let r = R() * l.reduce((s, a) => s + a[0], 0);
			const act = l.find(a => (r -= a[0]) < 0) || l[0],
				p = pick(act[1]);
			say(p ? `${p.id}: ${act[2]}` : `--- ${act[2]}`);
			stir();
			await act[3](p);
			await settle();
			if (SHOW) tell();
		};
	await START(await open("seen"), pick([25, 25, 50, 0]));
	for (let i = 6 + Math.floor(R() * 16); i && !bad.length; i--) {
		const r = R(),
			S = seen()[0]?.app.S;
		/* one thing follows close upon the other, or a little later, or at the very end of the session, or much later */
		if (r < 0.4) await wait(R() * 3 * SEC);
		else if (r < 0.65) await wait(R() * MIN);
		else if (r < 0.75 && S?.phase === "focus" && S.mode) {
			await wait(Math.max(0, S.seg + S.mode * MIN - S.acc - T - 3 * SEC));
			stir();
			await wait(R() * 5 * SEC);
		} else await wait(R() * (r < 0.93 ? 12 : 45) * MIN);
		/* nobody does two things within a tenth of a second */
		if (!ALL) await wait(100);
		await happen();
	}
	if (!ALL) await wait(100);
	return over();
}

/* ---- [what happens, how]: always tried, before the days by chance ---- */
const running = (d, p) => !!p && d.runs(p.app.S.phase) && !p.app.Tabs.other && !p.app.hold,
	/* the page that is seen beside this one */
	seenBeside = (d, p) => d.pages.find(x => x !== p && !x.dead && x.look === "seen"),
	/* the phone freezes the first page, and two minutes later the session is brought over to a second one (without locks nobody knows of the first page: it comes by itself) */
	over = async d => {
		await d.turn(d.a, "hidden");
		d.a.look = "frozen";
		await d.wait(2 * MIN);
		const b = await d.open("seen");
		await d.wait(3 * SEC);
		if (d.sheet(b)) await d.HERE(b);
		else if (!d.nolocks) d.wrong("the frozen page has the session, and the new one does not say so");
		await d.wait(5 * SEC);
		return seenBeside(d, d.a);
	},
	minutes = (d, m) => {
		if (d.records.length !== 1 || d.records[0].min !== m) d.wrong(`one record of ${m} minutes is expected, and there is: ${d.records.map(r => r.min).join(", ") || "none"}`);
	};
const FIXED = [
	["the page is loaded anew in the middle of a session: it goes on, and nothing is asked", async d => {
		await d.START(d.a, 25);
		await d.wait(10 * MIN);
		const b = await d.anew(d.a);
		await d.wait(3 * SEC);
		if (!running(d, b)) d.wrong("the session does not go on");
		await d.wait(16 * MIN);
		minutes(d, 25);
	}],
	["a second page: the sheet stands there, 「こちらで続ける」 brings the session over, and the first page says so", async d => {
		await d.START(d.a, 25);
		const b = await d.open("seen");
		await d.wait(3 * SEC);
		if (!d.sheet(b) || !running(d, d.a)) d.wrong("the sheet does not stand on the second page, or the first one has stopped");
		await d.HERE(b);
		await d.wait(5 * SEC);
		const c = seenBeside(d, d.a);
		if (!running(d, c) || !d.sheet(d.a)) d.wrong("the session was not brought over");
		await d.wait(26 * MIN);
		minutes(d, 25);
		if (d.sheet(d.a)) d.wrong("the sheet stays on the first page");
	}],
	["the page with the session is killed: the second one goes on by itself after a few seconds", async d => {
		await d.START(d.a, 25);
		const b = await d.open("seen");
		await d.wait(3 * SEC);
		d.kill(d.a);
		await d.wait(8 * SEC);
		if (!running(d, seenBeside(d, d.a))) d.wrong("the session does not go on");
		if (!b.dead) d.wrong("the page was not opened anew at the place of the session");
	}, {nolocks: false}],
	["the same, and nobody looks at the second page: it waits, and goes on as soon as it is looked at", async d => {
		await d.START(d.a, 25);
		const b = await d.open("seen");
		await d.wait(3 * SEC);
		await d.turn(b, "hidden");
		d.kill(d.a);
		await d.wait(5 * MIN);
		if (b.dead) d.wrong("a page that nobody sees takes the session");
		await d.show(b);
		await d.wait(8 * SEC);
		if (!d.pages.some(p => running(d, p))) d.wrong("the session does not go on");
	}, {nolocks: false}],
	["a killed page has left its name behind: the next page asks no more than usual and goes on", async d => {
		await d.START(d.a, 25);
		await d.wait(5 * MIN);
		d.kill(d.a);
		await d.wait(2 * MIN);
		const b = await d.open("seen");
		await d.wait(2 * SEC);
		if (!running(d, b)) d.wrong("the session does not go on");
	}],
	["opened before it is shown, and it is shown after the session was ended elsewhere: nothing runs there", async d => {
		await d.START(d.a, 50);
		await d.wait(5 * MIN);
		const b = await d.open("early");
		await d.wait(5 * MIN);
		await d.END(d.a);
		await d.wait(MIN);
		await d.show(b);
		await d.wait(3 * SEC);
		if (d.runs(b.app.S.phase) || b.app.hold) d.wrong("the page that is shown has the old session");
		if (d.lock()) d.wrong("nothing runs, and the page that is shown keeps the lock");
		minutes(d, 10);
		/* the first page can start again, and the other one gives way */
		await d.wait(MIN);
		if (!(await d.START(d.a, 25))) d.wrong("the first page does not start");
		await d.wait(3 * SEC);
		if (!d.sheet(b)) d.wrong("the other page does not know of the new session");
	}, {nolocks: false}],
	/* once the page that waited saved in between and put up the sheet; then it got the lock, and the program called itself without end */
	["opened before it is shown; elsewhere the session had a pause meanwhile, and that page is closed: the pause counts", async d => {
		await d.START(d.a, 25);
		await d.wait(5 * MIN);
		const b = await d.open("early");
		await d.PAUSE(d.a);
		await d.wait(4 * MIN);
		await d.RESUME(d.a);
		await d.wait(SEC);
		await d.close(d.a);
		await d.wait(MIN);
		await d.show(b);
		await d.wait(3 * SEC);
		if (!running(d, b) || b.app.S.pausedMs < 4 * MIN) d.wrong("the pause is forgotten");
		await d.wait(20 * MIN);
		minutes(d, 25);
	}, {nolocks: false}],
	["opened before it is shown, and shown while the other page still has the session: the sheet, and nothing was saved there meanwhile", async d => {
		await d.START(d.a, 25);
		const b = await d.open("early");
		await d.wait(3 * MIN);
		await d.show(b);
		await d.wait(3 * SEC);
		if (!d.sheet(b) || !running(d, d.a)) d.wrong("the page that is shown takes the session away");
	}, {nolocks: false}],
	["a killed page has left its name behind, and a page that was opened before is shown: it puts up no sheet while it waits", async d => {
		await d.START(d.a, 25);
		await d.wait(2 * MIN);
		d.kill(d.a);
		await d.wait(MIN);
		const b = await d.open("early");
		await d.wait(MIN);
		await d.turn(b, "seen");
		await d.wait(3 * SEC);
		if (d.sheet(b)) d.wrong("a sheet about another page, and there is none");
		await d.show(b);
		await d.wait(3 * SEC);
		if (!running(d, b)) d.wrong("the session does not go on");
	}, {nolocks: false}],
	...[false, true].flatMap(late => {
		const how = late ? " (pageshow first)" : "";
		return [
			[`a link, the session is ended in another page, Back: nothing runs any more${how}`, async d => {
				await d.START(d.a, 50);
				await d.wait(5 * MIN);
				await d.link(d.a);
				await d.wait(3 * SEC);
				const b = await d.open("seen");
				await d.wait(5 * MIN);
				if (!running(d, b)) d.wrong("the session does not go on in the other page");
				await d.END(b);
				await d.wait(MIN);
				await d.turn(b, "hidden");
				await d.back(d.a, late);
				await d.wait(3 * SEC);
				if (d.runs(d.a.app.S.phase) || d.a.app.hold) d.wrong("the page that comes back has the old session");
				await d.wait(HOUR);
				minutes(d, 10);
			}],
			[`a link, a pause in another page that is closed then, Back: the pause counts${how}`, async d => {
				await d.START(d.a, 25);
				await d.wait(SEC);
				await d.link(d.a);
				const b = await d.open("seen");
				await d.wait(5 * SEC);
				await d.PAUSE(b);
				await d.wait(3 * MIN);
				await d.RESUME(b);
				await d.wait(5 * SEC);
				await d.close(b);
				await d.wait(2 * SEC);
				await d.back(d.a, late);
				await d.wait(5 * SEC);
				if (!running(d, d.a) || d.a.app.S.pausedMs < 3 * MIN) d.wrong("the pause is forgotten");
				await d.wait(26 * MIN);
				minutes(d, 25);
			}],
			[`a link, and the other page still has the session when the first one comes back: the sheet${how}`, async d => {
				await d.START(d.a, 25);
				await d.wait(SEC);
				await d.link(d.a);
				const b = await d.open("seen");
				await d.wait(5 * SEC);
				await d.back(d.a, late);
				await d.wait(5 * SEC);
				if (!d.sheet(d.a) || !running(d, b)) d.wrong("the page that comes back does not say that another one has the session");
			}],
			/* the old question would stop the new session, or end it at the wrong time */
			[`the question about an absence, a link, answered elsewhere, a newer session there, Back: the newer one goes on${how}`, async d => {
				await d.START(d.a, 25);
				await d.wait(5 * MIN);
				d.kill(d.a);
				await d.wait(20 * MIN);
				const b = await d.open("seen");
				await d.wait(2 * SEC);
				if (!d.asks(b)) d.wrong("nothing is asked after twenty minutes");
				await d.link(b);
				await d.wait(5 * SEC);
				const c = await d.open("seen");
				await d.wait(2 * SEC);
				await d.ANSWER(c, false);
				await d.wait(5 * SEC);
				await d.START(c, 50);
				await d.wait(30 * MIN);
				await d.close(c);
				await d.wait(5 * SEC);
				await d.back(b, late);
				await d.wait(5 * SEC);
				if (!running(d, b) || d.asks(b)) d.wrong("the newer session does not go on");
				await d.wait(21 * MIN);
				if (d.records.length !== 2 || d.records[1].min !== 50) d.wrong(`recorded: ${d.records.map(r => r.min)}`);
			}],
			[`the same, and the page of the newer session was killed long ago: now the question is about the newer one${how}`, async d => {
				await d.START(d.a, 25);
				await d.wait(5 * MIN);
				d.kill(d.a);
				await d.wait(20 * MIN);
				const b = await d.open("seen");
				await d.wait(2 * SEC);
				await d.link(b);
				await d.wait(5 * SEC);
				const c = await d.open("seen");
				await d.wait(2 * SEC);
				await d.ANSWER(c, false);
				await d.wait(5 * SEC);
				await d.START(c, 50);
				await d.wait(10 * MIN);
				await d.close(c);
				await d.wait(30 * MIN);
				await d.back(b, late);
				await d.wait(5 * SEC);
				if (!d.asks(b)) d.wrong("nothing is asked about the newer session");
				else await d.ANSWER(b, false);
				if (d.records.length !== 2 || d.records[1].min !== 10) d.wrong(`recorded: ${d.records.map(r => r.min)}`);
			}],
			[`the question stands on a page that was put away, and the session was answered and ended elsewhere: no question any more${how}`, async d => {
				await d.START(d.a, 25);
				await d.wait(5 * MIN);
				d.kill(d.a);
				await d.wait(20 * MIN);
				const b = await d.open("seen");
				await d.wait(2 * SEC);
				await d.link(b);
				await d.wait(5 * SEC);
				const c = await d.open("seen");
				await d.wait(2 * SEC);
				await d.ANSWER(c, true);
				await d.wait(MIN);
				await d.close(c);
				await d.back(b, late);
				await d.wait(3 * SEC);
				if (d.asks(b) || b.app.hold) d.wrong("the old question still stands there");
				minutes(d, 25);
				if (d.records[0]?.end - d.records[0]?.start > 25 * MIN + SEC) d.wrong("the session ends later than planned");
			}]
		];
	}),
	["the phone froze the page; the session was brought over and ended meanwhile, then the page is seen again", async d => {
		await d.START(d.a, 50);
		await d.wait(5 * MIN);
		const c = await over(d);
		await d.wait(5 * MIN);
		await d.END(c);
		await d.wait(MIN);
		await d.show(d.a, true);
		await d.wait(3 * SEC);
		if (d.runs(d.a.app.S.phase)) d.wrong("the frozen page goes on with it");
		minutes(d, 12);
	}],
	["the question is answered with 「勉強していた」, and the phone kills the page at once: it is not asked a second time", async d => {
		await d.START(d.a, 50);
		await d.wait(5 * MIN);
		d.kill(d.a);
		await d.wait(20 * MIN);
		const b = await d.open("seen");
		await d.wait(2 * SEC);
		await d.ANSWER(b, true);
		await d.wait(2 * SEC);
		d.kill(b);
		await d.wait(2 * MIN);
		const c = await d.open("seen");
		await d.wait(2 * SEC);
		if (!running(d, c)) d.wrong("the session does not go on");
	}],
	["opened again three minutes after the phone had killed it, and at once a second page: only the first one has the session", async d => {
		await d.START(d.a, 25);
		await d.wait(5 * MIN);
		d.kill(d.a);
		await d.wait(3 * MIN);
		const b = await d.open("seen");
		await d.wait(3 * SEC);
		const c = await d.open("seen");
		await d.wait(3 * SEC);
		if (!running(d, b) || !d.sheet(c)) d.wrong("the second page takes the session away");
	}],
	["a link and Back, then a second page: the first one has the session again, and the second one says so", async d => {
		await d.START(d.a, 25);
		await d.wait(MIN);
		await d.link(d.a);
		await d.wait(10 * SEC);
		await d.back(d.a);
		await d.wait(3 * SEC);
		const b = await d.open("seen");
		await d.wait(3 * SEC);
		if (!running(d, d.a) || !d.sheet(b)) d.wrong("the page that came back has lost the session");
	}],
	["a page that slept without a session is looked at while the page with the session is put away; then that one comes back: only one of them counts", async d => {
		const b = await d.open("hidden");
		b.look = "frozen";
		await d.START(d.a, 50);
		await d.wait(5 * SEC);
		await d.link(d.a);
		await d.wait(5 * SEC);
		await d.show(b, true);
		await d.wait(2 * MIN);
		const c = d.pages.find(p => running(d, p) && p !== d.a);
		if (!c) d.wrong("the session does not go on");
		await d.back(d.a);
		await d.wait(3 * SEC);
		if (!d.sheet(d.a) || !running(d, c)) d.wrong("the page that comes back does not say that another one has the session");
	}],
	/* a busy phone: what one page writes is heard in the other one three seconds later */
	["ended in another page, and the first one is asked for a pause before it has heard of that", async d => {
		await d.START(d.a, 25);
		await d.wait(3 * MIN);
		await d.link(d.a);
		await d.wait(SEC);
		const b = await d.open("seen");
		await d.wait(5 * SEC);
		await d.back(d.a);
		await d.wait(5 * SEC);
		await d.HERE(d.a);
		await d.wait(5 * SEC);
		const c = d.pages.find(p => running(d, p) && p !== b);
		if (!c) return d.wrong("the session was not brought over");
		await d.HERE(b);
		await d.wait(500);
		if (!d.nolocks && !d.sheet(c)) d.wrong("the lock was taken from the first page, and it goes on");
		const e = d.pages.at(-1);
		await d.wait(300);
		await d.END(e);
		await d.wait(20);
		await d.PAUSE(c);
		await d.wait(5 * SEC);
		if (c.app.S.phase !== "idle") d.wrong(`the first page stands at “${c.app.S.phase}”`);
	}, {late: 3 * SEC}],
	["a page without a session is asked to start one before it has heard that another page has just started: it shows the sheet", async d => {
		const b = await d.open("seen");
		await d.wait(5 * SEC);
		await d.START(d.a, 25);
		await d.wait(SEC);
		if (await d.START(b, 50)) d.wrong("two sessions at the same time");
		await d.wait(5 * SEC);
		if (!d.sheet(b) || !running(d, d.a)) d.wrong("the second page does not say that the first one has the session");
	}, {late: 3 * SEC}],
	["the browser keeps nothing (its memory is full, or saving is forbidden): the session starts all the same and is recorded once", async d => {
		if (!(await d.START(d.a, 25))) d.wrong("it does not start");
		await d.wait(26 * MIN);
		minutes(d, 25);
	}, {full: true}],
	["the first page paused for too long while it was put away: the session ends at the pause", async d => {
		await d.START(d.a, 25);
		await d.wait(12 * MIN);
		await d.PAUSE(d.a);
		await d.link(d.a);
		await d.wait(8 * MIN);
		await d.back(d.a);
		await d.wait(3 * SEC);
		if (d.runs(d.a.app.S.phase)) d.wrong("it is still paused");
		minutes(d, 12);
	}],
	["strict mode: the page is closed, and opened again a minute later: the session ends at the moment of leaving", async d => {
		await d.START(d.a, 25);
		await d.wait(10 * MIN);
		await d.close(d.a);
		await d.wait(MIN);
		const b = await d.open("seen");
		await d.wait(3 * SEC);
		if (d.runs(b.app.S.phase)) d.wrong("it still runs");
		minutes(d, 10);
	}, {strict: true}],
	["strict mode: the page is loaded anew, that is no leaving: the session goes on to its end", async d => {
		await d.START(d.a, 25);
		await d.wait(5 * MIN);
		await d.anew(d.a);
		await d.wait(21 * MIN);
		minutes(d, 25);
	}, {strict: true}],
	["本番モード: the page is loaded anew in the break between two papers", async d => {
		await d.EXAM(d.a);
		await d.wait(22 * MIN);
		await d.anew(d.a);
		await d.wait(24 * MIN);
		if (d.records.length !== 2) d.wrong(`${d.records.length} papers are recorded`);
	}],
	/* a page that wakes up reads old things for some milliseconds (store.awake) */
	["the phone froze the page; the session was brought over and ran to its end there; then the page is seen again: it is recorded once", async d => {
		await d.START(d.a, 25);
		await d.wait(5 * MIN);
		const c = await over(d);
		await d.wait(20 * MIN);
		if (!c || d.records.length !== 1) d.wrong("the session did not come to its end in the second page");
		await d.show(d.a, true);
		await d.wait(3 * SEC);
		if (d.runs(d.a.app.S.phase)) d.wrong("the frozen page goes on with it");
		minutes(d, 25);
	}],
	["the same with two sessions: the list keeps both", async d => {
		await d.START(d.a, 50);
		await d.wait(5 * MIN);
		const c = await over(d);
		await d.wait(3 * MIN);
		await d.END(c);
		await d.wait(MIN);
		await d.START(c, 25);
		await d.wait(45 * MIN);
		await d.show(d.a, true);
		await d.wait(3 * SEC);
		if (d.records.length !== 2) d.wrong(`${d.records.length} sessions are recorded`);
	}],
	["a page that slept without a session is seen again, and はじめる is asked for in its first moment: another page has a session, so nothing starts", async d => {
		await d.turn(d.a, "hidden");
		d.a.look = "frozen";
		const b = await d.open("seen");
		await d.START(b, 50);
		await d.wait(5 * MIN);
		await d.turn(b, "hidden");
		await d.show(d.a, true);
		if (await d.START(d.a, 25)) d.wrong("two sessions at the same time");
		await d.wait(3 * SEC);
		if (!d.sheet(d.a) || !running(d, b)) d.wrong("the page does not say that another one has the session");
	}],
	["a page was frozen in its break; the next session was started elsewhere, and that page is put away: the old break never goes over it", async d => {
		await d.START(d.a, 25);
		await d.wait(26 * MIN);
		if (d.a.app.S.phase !== "break") d.wrong("no break");
		await d.turn(d.a, "hidden");
		d.a.look = "frozen";
		const b = await d.open("seen");
		await d.wait(SEC);
		await d.START(b, 50);
		await d.wait(5 * MIN);
		await d.link(b);
		await d.wait(5 * MIN);
		await d.show(d.a, true);
		d.a.app.saveS();
		await d.wait(50);
		if (!d.runs(d.a.app.store.get("timer", {}).phase)) d.wrong("the old break has gone over the session");
		await d.wait(10 * SEC);
		if (!d.pages.some(p => !p.dead && p.look === "seen" && running(d, p))) d.wrong("the session does not go on");
	}],
	["the page is in its break; in another one the next session is started, and in the same second the break is saved: the session stays", async d => {
		await d.START(d.a, 25);
		await d.wait(26 * MIN);
		await d.turn(d.a, "hidden");
		const b = await d.open("seen");
		await d.wait(SEC);
		await d.START(b, 50);
		for (let i = 0; i < 6; i++) d.a.app.saveS();
		await d.wait(5 * MIN);
		if (!running(d, b)) d.wrong("the session is gone");
	}, {late: 20}],
	["the same a moment later: the page can read it already, and has not been told yet", async d => {
		await d.START(d.a, 25);
		await d.wait(26 * MIN);
		await d.turn(d.a, "hidden");
		const b = await d.open("seen");
		await d.wait(SEC);
		await d.START(b, 50);
		await d.wait(15);
		d.a.app.saveS();
		await d.wait(50);
		if (!d.runs(b.app.store.get("timer", {}).phase)) d.wrong("the old break has gone over the session");
	}, {late: 20}],
	["the break ends in the hidden page in the very moment in which the next session starts in another one, and that one is loaded anew: the session goes on", async d => {
		await d.START(d.a, 25);
		await d.wait(26 * MIN);
		await d.turn(d.a, "hidden");
		const b = await d.open("seen");
		await d.wait(SEC);
		await d.START(b, 50);
		d.a.app.skipBreak();
		await d.wait(3 * SEC);
		const c = await d.anew(b);
		await d.wait(3 * SEC);
		if (!running(d, c)) d.wrong("the end of the break has gone over the session");
		await d.wait(51 * MIN);
		if (d.records.map(r => r.min).join() !== "25,50") d.wrong(`recorded: ${d.records.map(r => r.min).join(", ")}`);
	}],
	["the page is in its break; five thousandths of a second before it looks at the clock (twice a minute) a session starts in another one, and that page is killed: the first one goes on with it", async d => {
		await d.START(d.a, 25);
		await d.wait(26 * MIN);
		const b = await d.open("seen");
		await d.wait(28 * SEC - 5);
		await d.START(b, 50);
		await d.wait(SEC);
		d.kill(b);
		await d.wait(2 * MIN);
		if (!d.pages.some(p => !p.dead && running(d, p))) d.wrong("the old break has gone over the session");
	}],
	["a page that slept without a session is seen again, and the page with the session was closed meanwhile: it goes on with it, and has the lock", async d => {
		await d.turn(d.a, "hidden");
		d.a.look = "frozen";
		const b = await d.open("seen");
		await d.START(b, 50);
		await d.wait(5 * MIN);
		await d.close(b);
		await d.wait(2 * SEC);
		await d.show(d.a, true);
		await d.wait(10 * SEC);
		const c = d.pages.find(p => !p.dead && running(d, p));
		if (!c) d.wrong("the session does not go on");
		else if (!d.nolocks && d.lock() !== c) d.wrong("the page has the session without the lock");
	}],
	["a session is started in another window, and that window is closed at once: the page that is seen goes on with it", async d => {
		const b = await d.open("seen");
		await d.wait(SEC);
		await d.START(b, 25);
		await d.close(b);
		await d.wait(10 * SEC);
		if (!d.pages.some(p => !p.dead && running(d, p))) d.wrong("nobody goes on with the session");
	}, {late: 20}],
	["a hidden page slept only for some seconds, and the session came to its end elsewhere meanwhile: it is recorded once", async d => {
		await d.START(d.a, 25);
		await d.wait(25 * MIN - 8 * SEC);
		await d.turn(d.a, "hidden");
		d.a.look = "frozen";
		await d.wait(500);
		const b = await d.open("seen");
		await d.wait(SEC);
		await d.HERE(b);
		await d.wait(7 * SEC);
		if (d.records.length !== 1) d.wrong("the session did not come to its end in the second page");
		await d.show(d.a, true);
		await d.wait(3 * SEC);
		minutes(d, 25);
	}],
	...[false, true].map(again => [
		`a page that slept writes its list in the first moment: what was recorded elsewhere meanwhile stays${again ? " (and it falls asleep once more in that moment)" : ""}`,
		async d => {
			await d.START(d.a, 25);
			await d.wait(26 * MIN);
			await d.turn(d.a, "hidden");
			d.a.look = "frozen";
			const b = await d.open("seen"),
				more = async () => {
					await d.START(b, 25);
					await d.wait(26 * MIN);
				};
			await more();
			await d.turn(b, "hidden");
			await d.show(d.a, true);
			d.a.app.keep({id: "by hand", start: NINE - HOUR, end: NINE, min: 60});
			if (again) {
				/* what was due while it slept is done before any message arrives */
				d.a.beat = 0;
				await d.wait(100);
				await d.turn(d.a, "hidden");
				d.a.look = "frozen";
				await d.turn(b, "seen");
				await more();
				await d.show(d.a, true);
			}
			await d.wait(2 * SEC);
			const l = d.a.app.store.get("sessions", []).map(x => x.min);
			if (l.length !== (again ? 4 : 3) || !l.includes(60)) d.wrong(`in the list stand: ${l.join(", ")}`);
		}
	]),
	["what the student sets in the first moment after sleep is kept", async d => {
		await d.turn(d.a, "hidden");
		d.a.look = "frozen";
		await d.wait(5 * MIN);
		await d.show(d.a, true);
		d.a.app.S.mode = 50;
		d.a.app.saveS();
		await d.wait(SEC);
		if (d.a.app.store.get("timer", {}).mode !== 50) d.wrong(`the timer is set to ${d.a.app.store.get("timer", {}).mode}`);
	}],
	["the page stands there, and for a while nothing happens: はじめる starts at once", async d => {
		await d.wait(20 * SEC);
		if (!(await d.START(d.a, 25))) d.wrong("it does not start");
	}],
	["「こちらで続ける」 in the moment in which the session ends in the other page: this one is free, and nobody keeps the lock", async d => {
		await d.START(d.a, 25);
		await d.wait(10 * MIN);
		const b = await d.open("seen");
		await d.wait(3 * SEC);
		d.late(30);
		await d.HERE(b);
		await d.END(d.a);
		await d.wait(SEC);
		if (b.dead || d.sheet(b)) d.wrong("the page is loaded anew for nothing, or the sheet stays");
		if (d.lock()) d.wrong("nothing runs, and a page keeps the lock");
		minutes(d, 10);
	}, {nolocks: false}],
	/* without locks a page hears only by the message that the session has gone to another one. Here it comes three seconds later */
	...[false, true].map(exam => [
		`the session was brought over, and the first page has not been told: 終わる ends nothing there, and the sheet stands at once${exam ? " (本番モード)" : ""}`,
		async d => {
			await (exam ? d.EXAM(d.a) : d.START(d.a, 25));
			await d.wait(5 * MIN);
			const b = await d.open("seen");
			await d.wait(5 * SEC);
			await d.HERE(b);
			await d.wait(SEC);
			d.a.app[exam ? "stopExam" : "finish"](false);
			if (!d.sheet(d.a)) d.wrong("nothing is said");
			await d.wait(45 * MIN);
			if (d.records.map(r => r.min).join() !== (exam ? "20,20" : "25")) d.wrong(`recorded: ${d.records.map(r => r.min).join(", ")}`);
		},
		{nolocks: true, late: 3 * SEC}
	]),
	["the question about an absence was answered with 「勉強していた」 in another page, and this one has not been told: 「やめていた」 ends nothing any more", async d => {
		await d.START(d.a, 50);
		await d.wait(5 * MIN);
		d.kill(d.a);
		await d.wait(20 * MIN);
		const b = await d.open("seen");
		await d.wait(5 * SEC);
		const c = await d.open("seen");
		await d.wait(SEC);
		await d.ANSWER(c, true);
		await d.wait(20);
		await d.ANSWER(b, false);
		await d.wait(30 * MIN);
		minutes(d, 50);
	}, {nolocks: true, late: 3 * SEC}],
	/* the browser hands the lock over more quickly than the words that were written last */
	["the second page asks for the session in the moment in which the first one ends it: it is over there, too", async d => {
		await d.START(d.a, 25);
		await d.wait(10 * MIN);
		const b = await d.open("seen");
		await d.wait(403);
		await d.END(d.a);
		await d.wait(3 * SEC);
		if (d.runs(b.app.S.phase)) d.wrong("the second page goes on with it");
		if (d.lock()) d.wrong("nothing runs, and a page keeps the lock");
		minutes(d, 10);
	}, {nolocks: false}],
	["opened with the session, and put away in the same second; Back: it has the session, and the lock, too", async d => {
		await d.START(d.a, 25);
		await d.wait(5 * MIN);
		await d.close(d.a);
		const b = await d.open("seen");
		await d.wait(100);
		await d.link(b);
		await d.wait(10 * SEC);
		await d.back(b);
		await d.wait(3 * SEC);
		if (!running(d, b) || d.lock() !== b) d.wrong("the page has the session without the lock, or not at all");
	}, {nolocks: false}],
	["opened before it is shown, and looked at in the very moment in which the other page ends the session: what is written there last counts", async d => {
		await d.START(d.a, 25);
		await d.wait(5 * MIN);
		const b = await d.open("early");
		await d.wait(5 * MIN);
		/* its first moment ends just after it has got the lock, and just before it can read of the end */
		d.late(107);
		await d.show(b);
		d.late(5);
		await d.wait(400);
		await d.END(d.a);
		await d.wait(3 * SEC);
		if (d.runs(b.app.S.phase)) d.wrong("it goes on with the session that is over");
		if (d.lock()) d.wrong("nothing runs, and a page keeps the lock");
		minutes(d, 10);
	}, {nolocks: false}],
	["Back after the end of the session, and はじめる before the browser has answered the first question: the page does not take itself for another one", async d => {
		await d.START(d.a, 25);
		await d.wait(20 * MIN);
		await d.link(d.a);
		await d.wait(7 * MIN);
		d.late(2 * SEC);
		await d.back(d.a);
		await d.wait(1.6 * SEC);
		if (d.a.app.S.phase !== "break") d.wrong(`the page stands at “${d.a.app.S.phase}”`);
		await d.START(d.a, 25);
		await d.wait(10 * SEC);
		if (!running(d, d.a) || d.lock() !== d.a) d.wrong("the session does not go on, or the page has lost the lock");
		await d.wait(26 * MIN);
		if (d.records.length !== 2) d.wrong(`${d.records.length} of 2 sessions are recorded`);
	}, {nolocks: false}],
	["beside another window, and for eight seconds so busy that it stands still, also when it wants to save (twice a minute); the session is brought over, paused and put away there meanwhile: the pause stays", async d => {
		await d.START(d.a, 25);
		const b = await d.open("seen");
		await d.wait(5 * MIN + 22 * SEC);
		d.a.beat = 0;
		d.busy(d.a);
		await d.wait(3 * SEC);
		await d.HERE(b);
		await d.wait(1.5 * SEC);
		const c = seenBeside(d, d.a);
		if (!running(d, c)) d.wrong("the session was not brought over");
		await d.PAUSE(c);
		await d.wait(SEC);
		await d.link(c);
		await d.wait(2.5 * SEC);
		await d.goesOn(d.a, true);
		await d.wait(20 * SEC);
		if (d.a.app.S.phase === "focus") d.wrong("the pause is forgotten");
	}],
	["frozen in the very moment of the start, before the browser has given it the lock; the session goes on in another page and ends there; then the first page is seen again: it is recorded once", async d => {
		d.late(SEC);
		await d.START(d.a, 25);
		await d.wait(500);
		await d.turn(d.a, "hidden");
		d.a.look = "frozen";
		await d.wait(SEC);
		d.late(5);
		const b = await d.open("seen");
		await d.wait(3 * SEC);
		if (!d.sheet(b)) d.wrong("the second page does not say that the first one has the session");
		await d.HERE(b);
		await d.wait(26 * MIN);
		await d.show(d.a, true);
		await d.wait(3 * SEC);
		if (d.runs(d.a.app.S.phase)) d.wrong("the old session goes on");
		minutes(d, 25);
	}, {nolocks: false}],
	["nobody looks at the page, and the browser lets its timers run only once a minute: the session is recorded soon after its end", async d => {
		await d.START(d.a, 25);
		await d.wait(MIN);
		await d.turn(d.a, "hidden");
		await d.wait(27.5 * MIN);
		minutes(d, 25);
	}, {lazy: true}],
	["the browser answers the page that starts only after seconds, and meanwhile another one has the session: one of them goes on", async d => {
		d.late(4 * SEC);
		await d.START(d.a, 25);
		d.late(5);
		await d.open("seen");
		await d.wait(20 * SEC);
		if (!d.pages.some(p => running(d, p))) d.wrong("both pages say that the other one has the session");
		await d.wait(26 * MIN);
		minutes(d, 25);
	}, {nolocks: false}],
	["the session came to its end while the page was put away: Back, it is recorded, and the break begins and stays", async d => {
		await d.START(d.a, 25);
		await d.wait(20 * MIN);
		await d.link(d.a);
		await d.wait(7 * MIN);
		await d.back(d.a);
		await d.wait(5 * SEC);
		if (d.a.app.S.phase !== "break") d.wrong(`the page stands at “${d.a.app.S.phase}”`);
		if (d.lock()) d.wrong("nothing runs, and the page keeps the lock");
		minutes(d, 25);
	}],
	["the page with the sheet was put away, and the session has ended: Back, the sheet is gone at once", async d => {
		await d.START(d.a, 25);
		const b = await d.open("seen");
		await d.wait(3.3 * SEC);
		await d.link(b);
		await d.wait(5 * MIN);
		await d.END(d.a);
		await d.wait(5 * MIN);
		await d.back(b);
		await d.wait(SEC);
		if (d.sheet(b)) d.wrong("the sheet still stands there");
	}],
	["the question about the absence stands on the page that comes back, and the frozen old page wakes in the same moment: recorded once", async d => {
		await d.START(d.a, 25);
		await d.wait(5 * MIN);
		await d.turn(d.a, "hidden");
		d.a.look = "frozen";
		await d.wait(12 * MIN);
		const b = await d.open("seen");
		await d.wait(2 * SEC);
		await d.HERE(b);
		await d.wait(3 * SEC);
		const c = seenBeside(d, d.a);
		if (!d.asks(c)) d.wrong("it is not asked about the absence");
		await d.link(c);
		await d.wait(12 * MIN);
		await d.back(c);
		await d.show(d.a, true);
		await d.wait(3 * SEC);
		for (const p of [c, d.a]) if (!p.dead && d.asks(p)) await d.ANSWER(p, true);
		await d.wait(MIN);
		minutes(d, 25);
	}, {nolocks: false}],
	/* a page that waits for the shared start has the name and the lock, but no session runs (join() in together.js) */
	["another page waits for the shared start: this one has no session and shows no sheet, and what it saves leaves the waiting as it is", async d => {
		const b = await d.open("hidden"),
			{S, Tabs, saveS} = d.a.app;
		Object.assign(S, {due: NINE + HOUR, off: 7});
		Tabs.name(Tabs.id);
		Tabs.claim(true);
		saveS();
		await d.wait(SEC);
		if (b.app.Tabs.mine()) d.wrong("the page believes that the session is its own");
		if (d.sheet(b)) d.wrong("the sheet stands there, and no session runs");
		b.app.S.mode = 50;
		b.app.saveS();
		await d.wait(SEC);
		const T = d.a.app.store.get("timer", {});
		if (T.due !== NINE + HOUR || T.off !== 7 || T.mode !== 50) d.wrong(`saved is ${JSON.stringify(T)}`);
		if (d.lock() && d.lock() !== d.a) d.wrong("the page that waits has lost the lock");
		S.due = 0;
		saveS();
		await d.wait(SEC);
	}]
];
const t0 = Date.now(),
	red = [];
for (const [what, f, o] of FIXED)
	for (const nolocks of o?.nolocks === undefined ? [false, true] : [o.nolocks]) {
		const r = await day(1, {...o, f, nolocks}),
			name = what + (nolocks ? " (a browser without locks)" : "");
		if (SHOW) console.log(`${name}\n${r.log.join("\n")}\n`);
		if (r.bad.length) red.push(console.log(`FAIL  ${name}: ${r.bad.join(" | ")}`));
	}
if (red.length) {
	console.log(`${red.length} of the fixed days end badly. Step by step: SHOW=1 node tabstest.mjs 0`);
	process.exit(1);
}
let sum = 0;
for (let s = SEED; s < SEED + DAYS; s++) {
	const r = await day(s);
	sum += r.records;
	if (r.bad.length) red.push([s, r]);
	if (SHOW) console.log(`day ${s}\n${r.log.join("\n")}\n`);
}
if (!DAYS) {
	console.log(`the ${FIXED.length} fixed days are well`);
	process.exit(0);
}
for (const [s, r] of red.slice(0, +process.env.LIST || 5)) console.log(`FAIL  day ${s}: ${r.bad.join(" | ")}`);
if (red.length) console.log(`${red.length} of ${DAYS} days end badly. Step by step: SHOW=1 node tabstest.mjs 1 ${red[0][0]}`);
else console.log(`${DAYS} days by chance with several pages: ${sum} sessions, each of them recorded once and with all its minutes (${Math.round((Date.now() - t0) / 1e3)} s)`);
process.exit(red.length ? 1 : 0);
