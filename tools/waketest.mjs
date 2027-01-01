/* The first moment after a page stood still, in the real browser (store.awake() in js/app/store.js, Tabs in js/app/clock.js). By hand, after a change of one of them, about two minutes; only on Linux.
     node waketest.mjs [part of a name]
   A phone stops the process of an app that nobody looks at, and a machine that has too much to do lets a page stand still although it is seen. When it runs on, it reads for some milliseconds what stood in the storage before
   (measured here with SIGSTOP and SIGCONT: up to 26), and what another tab has done with the session meanwhile comes only then. tabstest.mjs makes that up and tries thousands of days; here is the proof that the browser still does so
   and that the program waits long enough: one session, one record, and あかり are paid once. “press” and “key”: what is pressed in that moment is not lost, and it is done once. “deleted”: when the data of the device
   were deleted in another page meanwhile, the page that slept does not bring them back.
   A browser in which the pages of one site share a process cannot be tried like this: the check says so. */
import {execFileSync} from "child_process";
import fs from "fs";
import {launch, site} from "./lib/app.mjs";
import {BASE, CITY, PRE} from "./applab.mjs";
const ONLY = process.argv[2] || "",
	srv = site({glb: false, inside: true}),
	HOME = `http://127.0.0.1:${srv.port}/index.html#room`,
	b = await launch(),
	wait = ms => new Promise(r => setTimeout(r, ms)),
	until = async (f, ms = 15e3) => {
		for (const t = Date.now(); Date.now() - t < ms; await wait(50)) if (await f().catch(() => false)) return true;
		return false;
	};
let bad = 0;
const ok = (what, good, more = "") => {
		if (!good) bad++;
		console.log(good ? "ok  " : "FAIL", what, good ? "" : typeof more === "string" ? more : JSON.stringify(more));
	},
	/* f runs inside the program */
	js = (p, f, x) => p.evaluate(([c, x]) => window.__in(`(${c})(${JSON.stringify(x ?? null)})`), [String(f), x]),
	get = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem(k) || "null"), PRE + k),
	open = async ctx => {
		const p = await ctx.newPage();
		p.on("pageerror", e => ok("no fault in the program", false, e.message));
		await p.goto(HOME);
		await p.waitForFunction(() => window.__in && document.getElementById("wallet")?.dataset.ok, null, {timeout: 60e3});
		await wait(900);
		return p;
	};

/* ---- the process of a page: the one that works while the page counts ---- */
const kids = () => {
		const l = execFileSync("ps", ["-eo", "pid=,ppid=,args="], {encoding: "utf8"})
				.split("\n")
				.map(x => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(x))
				.filter(Boolean),
			mine = new Set([String(process.pid)]);
		for (let i = 0; i < 8; i++) for (const [, pid, parent] of l) if (mine.has(parent)) mine.add(pid);
		return l.filter(([, pid, , args]) => mine.has(pid) && args.includes("--type=renderer")).map(x => x[1]);
	},
	worked = () =>
		Object.fromEntries(
			kids().map(pid => {
				try {
					const f = fs.readFileSync(`/proc/${pid}/stat`, "utf8").split(") ")[1].split(" ");
					return [pid, +f[11] + +f[12]];
				} catch (e) {
					return [pid, 0];
				}
			})
		),
	busy = (p, ms) =>
		p.evaluate(ms => {
			const end = performance.now() + ms;
			console.log("busy");
			while (performance.now() < end);
			return performance.now();
		}, ms),
	pidOf = async p => {
		const was = worked();
		await busy(p, 900);
		const is = worked();
		return Object.keys(is).sort((x, y) => is[y] - (was[y] || 0) - (is[x] - (was[x] || 0)))[0];
	},
	/* the first page draws its picture meanwhile, and that can be more work than to count: then once more */
	two = async (a, c) => {
		for (let i = 0; i < 5; i++) {
			const l = [await pidOf(a), await pidOf(c)];
			if (l[0] !== l[1]) return l;
		}
		return null;
	};

/* a page with a session that has been running for so many ms */
const running = async (ctx, ms) => {
	const p = await open(ctx);
	await p.click("#b-sess");
	await p.click("#b-start");
	await wait(600);
	await js(
		p,
		ms => {
			S.seg = S.start = now() - ms;
			saveS();
		},
		ms
	);
	return p;
};
const world = (more = {}) =>
	b.newContext({viewport: {width: 1000, height: 720}, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", bypassCSP: true}).then(async ctx => {
		await ctx.addInitScript(
			([l, pre]) => {
				if (localStorage.getItem("test.set")) return;
				localStorage.setItem("test.set", "1");
				for (const k in l) localStorage.setItem(pre + k, JSON.stringify(l[k]));
			},
			[{prefs: BASE, mycity: CITY, ...more}, PRE]
		);
		return ctx;
	});

/* ---- the page stands still, its session is ended in another one, then it runs on ---- */
const MIN = 60e3;
async function ended(how, end) {
	const ctx = await world(),
		/* 25 minutes: 14 s before the end, or in the middle */
		a = await running(ctx, end === "planned" ? 25 * MIN - 14e3 : 12 * MIN + 2e3),
		c = await ctx.newPage(),
		pid = (await two(a, c))?.[0];
	if (!pid) return ok(`${how}, ${end}: the two pages have a process each`, false);
	const t = Date.now();
	let runs;
	if (how === "stopped") process.kill(+pid, "SIGSTOP");
	else runs = busy(a, 19e3).catch(() => {});
	try {
		await c.goto(HOME);
		await c.waitForFunction(() => window.__in && document.getElementById("twin")?.open, null, {timeout: 12e3});
		await c.click("#twinGo");
		await wait(300);
		await until(() => js(c, () => S.phase === "focus" && !Tabs.other && !Tabs.boot && store.awake()));
		if (end === "planned") await until(() => js(c, () => S.phase === "break"));
		else await js(c, () => void finish(false));
		/* and one more thing is written there: whoever has slept must not write its old list over that */
		await js(c, () => {
			record({id: "by hand", start: now() - 3 * 3600e3, end: now() - 2 * 3600e3, min: 60, manual: true});
			MC.akari += 7;
			saveMC();
		});
		const once = [(await get(c, "sessions")).length, (await get(c, "mycity")).akari];
		await wait(Math.max(0, 11e3 - (Date.now() - t)));
		if (how === "stopped") process.kill(+pid, "SIGCONT");
		else await runs;
		/* It looks first and decides later (store.wait): a third of a second on a free machine, but eleven seconds and more where eight programs share four processors. So not after so many seconds, but as soon as
		   that moment is over; a page that keeps the session keeps it for the whole minute, too. Then some more seconds, in which it could still write something */
		await until(() => js(a, () => !store.rouse && S.phase !== "focus"), 60e3);
		await wait(2e3);
		const then = [(await get(c, "sessions")).length, (await get(c, "mycity")).akari],
			self = await js(a, () => [S.phase, $("twin").open]);
		ok(`${how}, ${end}: the session is recorded once, あかり are paid once, and what was written meanwhile stays`, once[0] === 2 && String(then) === String(once), {once, then});
		ok(`${how}, ${end}: the page that stood still has no session any more`, self[0] !== "focus", self);
	} finally {
		if (how === "stopped") process.kill(+pid, "SIGCONT");
		await ctx.close();
	}
}

/* ---- the page stands still, and everything is deleted in another one ---- */
async function deleted() {
	const ctx = await world({
			sessions: [1, 2, 3].map(i => ({id: "old" + i, start: Date.now() - i * 9e7, end: Date.now() - i * 9e7 + 15e5, min: 25, subjName: "英語", cat: "lang", mode: 25, seat: 1, memo: "ひみつ"}))
		}),
		a = await open(ctx),
		c = await ctx.newPage(),
		pid = (await two(a, c))?.[0],
		there = () => c.waitForFunction(() => window.__in && document.getElementById("wallet")?.dataset.ok, null, {timeout: 60e3});
	if (!pid) return ok("deleted: the two pages have a process each", false);
	await c.goto(HOME);
	await there();
	await wait(1500);
	const was = (await get(c, "sessions")).length;
	process.kill(+pid, "SIGSTOP");
	try {
		/* この端末のデータも消す */
		await js(c, () => void Wipe.open());
		await c.click("#askB [data-w=phone]");
		/* the second press comes from somebody who has read what the button says now */
		await c.waitForSelector("#askB .armed");
		await wait(500);
		await c.click("#askB [data-w=phone]");
		const what = async () => [(await get(c, "sessions"))?.length || 0, (await get(c, "prefs"))?.nick || ""];
		await until(async () => String(await what()) === "0,");
		await wait(3e3);
		const gone = await what();
		process.kill(+pid, "SIGCONT");
		await wait(4e3);
		await there();
		await wait(1e3);
		const then = [...(await what()), ...(await js(c, () => [sessions.length, P.nick]))];
		ok("deleted: the page that slept brings nothing back", was === 3 && String(gone) === "0," && String(then) === "0,,0,", {was, gone, then});
	} finally {
		process.kill(+pid, "SIGCONT");
		await ctx.close();
	}
}

/* ---- a press while the page stands still, with the mouse or with the space bar: it is done when everything has come, and only once ---- */
async function press(key) {
	const ctx = await world(),
		p = await running(ctx, 3 * MIN),
		middle = async id => {
			const r = await p.locator(id).boundingBox();
			return [r.x + r.width / 2, r.y + r.height / 2];
		},
		at = await middle("#b-pause");
	await js(p, () => {
		/* the program holds a press back before it comes here, so only what it does later is counted */
		window.__t = [];
		addEventListener("click", e => __t.push(e.isTrusted), true);
		/* when that moment was over: on a machine with much to do it lasts some seconds, and the press waits as long */
		const woke = store.woke;
		store.woke = () => ((__t.free = performance.now()), woke());
		const f = () => {
			if (S.phase === "paused" && !__t.paused) __t.paused = performance.now();
			requestAnimationFrame(f);
		};
		f();
	});
	/* the buttons of a running session go after four seconds, and come back when the mouse moves */
	const there = async (id, at) => {
		await p.mouse.move(at[0] + 9, at[1]);
		await p.mouse.move(...at);
		return until(() => p.evaluate(([id, x, y]) => !!document.elementFromPoint(x, y)?.closest(id), [id, ...at]));
	};
	ok("the button for the pause is there", await there("#b-pause", at));
	const began = p.waitForEvent("console", {predicate: m => m.text() === "busy"}),
		still = busy(p, 10.7e3);
	await began;
	await wait(500);
	if (key) await p.keyboard.press("Space");
	else await p.mouse.click(...at);
	const runs = await still;
	await until(() => js(p, () => __t.paused > 0), 60e3);
	await wait(500);
	const x = await js(p, runs => ({phase: S.phase, n: S.pauses, wait: Math.round(__t.paused - runs), held: Math.round(__t.free - runs), presses: String(__t)}), runs);
	ok(`${key ? "the space bar" : "a press"} while the page stands still: the pause begins, once, a third of a second later`, x.phase === "paused" && x.n === 1 && x.presses === "false" && x.wait > 250 && x.held > 250 && x.wait - x.held < 900, x);
	await js(p, () => {
		__t.length = 0;
		__t.paused = 0;
	});
	/* 再開する, in the middle of the bar */
	await p.mouse.click(...(await middle("#m-go")));
	await until(() => js(p, () => S.phase === "focus"));
	const y = await js(p, () => ({phase: S.phase, n: S.pauses, presses: String(__t)}));
	ok("the next press is done at once", y.phase === "focus" && y.n === 1 && y.presses.startsWith("true"), y);
	await ctx.close();
}

const PARTS = [
	["stopped by hand", () => ended("stopped", "by hand")],
	["stopped planned", () => ended("stopped", "planned")],
	["busy by hand", () => ended("busy", "by hand")],
	["busy planned", () => ended("busy", "planned")],
	["press", () => press()],
	["key", () => press(true)],
	["deleted", deleted]
];
for (const [name, f] of PARTS) if (name.includes(ONLY)) await f().catch(e => ok(name, false, String(e.message).slice(0, 300)));
await b.close();
console.log(bad ? `FAIL (${bad})` : "PASS");
process.exit(bad ? 1 : 0);
