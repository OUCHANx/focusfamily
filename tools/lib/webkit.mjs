/* The engine of Safari for the checks, on Linux: ENGINE=webkit node check.mjs. An iPhone draws with WebKit, whatever browser is installed on it, and not with Chrome.
   Ubuntu has the same engine as packages of the system:
     sudo apt-get install -y --no-install-recommends xvfb webkit2gtk-driver gir1.2-webkit2-4.1 python3-gi

   launch() speaks as much of Playwright's language as check.mjs uses (contexts with a size, a script before every page, evaluate, waitForFunction, click, pictures,
   faults of the page). Another tool may need a word more: it goes into the lists below.
   It is not an iPhone. The rim of the screen, the app on the home screen, the page that gives way under the finger, and when a sound may begin: only a real one shows these.

   OLD=<folder of an older system> takes the engine that lies there, for example that of April 2022 (WebKitGTK 2.36, Safari 15.4). It draws no 3D here, everything else has to work. */
import fs from "fs";
import os from "os";
import path from "path";
import {spawn, spawnSync} from "child_process";

const HERE = path.dirname(new URL(import.meta.url).pathname),
	OLD = process.env.OLD || "",
	LIB = OLD + "/usr/lib/x86_64-linux-gnu",
	DRIVER = OLD ? OLD + "/usr/bin/WebKitWebDriver" : "WebKitWebDriver",
	KEYS = {Escape: "\uE00C", Tab: "\uE004", Enter: "\uE007", Space: " "},
	wait = ms => new Promise(r => setTimeout(r, ms));

/* the Python that knows the windows of the system: not always the first one in the path */
const python = () => ["/usr/bin/python3", "/usr/bin/python3.12", "python3"].find(p => spawnSync(p, ["-c", "import gi"]).status === 0);
/* what is missing on this machine, or nothing */
export const missing = () => (!python() ? "python3-gi" : spawnSync("which", ["Xvfb"]).status ? "xvfb" : spawnSync("which", [DRIVER]).status ? "webkit2gtk-driver" : "");

/* runs in the page before everything else: the faults are kept until the check asks for them */
const HEAR = `(() => {
	const list = [];
	Object.defineProperty(window, "__faults", {value: list});
	addEventListener("error", e => (e.target === window || !e.target) && list.push(String(e.message || e.error)), true);
	addEventListener("unhandledrejection", e => list.push("promise: " + String(e.reason?.message || e.reason)));
})();`;
/* the checks themselves use it, the app does not */
const SEEN = `Element.prototype.checkVisibility ||= function () {
	for (let e = this; e; e = e.parentElement) {
		const c = getComputedStyle(e);
		if (c.display === "none" || +c.opacity === 0) return false;
	}
	return getComputedStyle(this).visibility !== "hidden" && this.getClientRects().length > 0;
};`;

export async function launch() {
	const gap = missing();
	if (gap) throw new Error(`Safari's engine is not on this machine (${gap} is missing), see tools/lib/webkit.mjs`);
	const py = python(),
		first = 20 + (process.pid % 60) * 10,
		open = new Set();

	async function newContext(o = {}) {
		const size = o.viewport || {width: 390, height: 844},
			no = first + open.size,
			port = 14000 + no,
			data = fs.mkdtempSync(path.join(os.tmpdir(), "webkit-")),
			before = [],
			log = [],
			running = [],
			ears = new Set();
		/* on the way out LD_LIBRARY_PATH is only for the old engine: the tools of this system want their own files */
		const env = {
			...process.env,
			DISPLAY: ":" + (100 + no),
			LIBGL_ALWAYS_SOFTWARE: "1",
			NO_AT_BRIDGE: "1",
			LANG: "C.UTF-8",
			LC_ALL: "C.UTF-8",
			TZ: o.timezoneId || "Asia/Tokyo",
			SIZE: `${size.width}x${size.height}`,
			DATA: data,
			FIRST: data + "/first.js",
			...(o.userAgent ? {AGENT: o.userAgent} : {}),
			...(OLD ? {WK: "4.0", LD_LIBRARY_PATH: LIB, GI_TYPELIB_PATH: LIB + "/girepository-1.0"} : {})
		};
		function start(what, args) {
			const p = spawn(what, args, {env, stdio: ["ignore", "pipe", "pipe"], detached: true});
			let rest = "";
			const hear = d => {
				const lines = (rest + d).split("\n");
				rest = lines.pop();
				for (const l of lines)
					if (l.trim()) {
						log.push(l);
						ears.forEach(f => f(l));
					}
			};
			p.stdout.on("data", hear);
			p.stderr.on("data", hear);
			running.push(p);
		}
		start("Xvfb", [env.DISPLAY, "-screen", "0", `${size.width}x${size.height}x24`, "+extension", "GLX", "-nolisten", "tcp"]);
		await wait(900);
		start(DRIVER, ["--port=" + port]);

		/* the driver of the browser is spoken to in the way every browser has in common (W3C WebDriver) */
		async function call(how, where, body) {
			const r = await fetch(`http://127.0.0.1:${port}${where}`, {method: how, body: how === "POST" ? JSON.stringify(body || {}) : undefined, headers: {"content-type": "application/json"}}),
				{value} = await r.json();
			if (value?.error) throw new Error(value.error + ": " + String(value.message).slice(0, 600));
			return value;
		}
		for (let i = 0; i < 40 && !(await call("GET", "/status").catch(() => null)); i++) await wait(250);

		const ctx = {
			log,
			addInitScript: async (f, arg) => void before.push(typeof f === "string" ? f : `(${f})(${arg === undefined ? "" : JSON.stringify(arg)});`),
			newPage: () => newPage(ctx),
			async close() {
				open.delete(ctx);
				/* a window that does not answer any more is ended all the same */
				await Promise.race([ctx.end?.().catch(() => {}), wait(1200)]);
				for (const p of running.reverse())
					try {
						process.kill(-p.pid, "SIGKILL");
					} catch {}
				await wait(200);
				fs.rmSync(data, {recursive: true, force: true, maxRetries: 5});
			}
		};
		open.add(ctx);

		async function newPage() {
			fs.writeFileSync(env.FIRST, `${HEAR}\n${SEEN}\ntry {\n${before.join("\n")}\n} catch (e) {}`);
			const {sessionId} = await call("POST", "/session", {capabilities: {alwaysMatch: {"webkitgtk:browserOptions": {binary: py, args: [path.join(HERE, "webkit.py")]}}}}),
				id = "/session/" + sessionId,
				on = {pageerror: new Set(), console: new Set()},
				code = f => (typeof f === "string" ? `() => (${f})` : f.toString()),
				find = async q => Object.values(await call("POST", id + "/element", {using: "css selector", value: q}))[0],
				act = (type, more, actions) => call("POST", id + "/actions", {actions: [{type, id: type, ...more, actions}]});
			let limit = 90e3;
			ctx.end = () => call("DELETE", id);
			ears.add(l => on.console.forEach(f => f(l)));
			await call("POST", id + "/timeouts", {script: 120e3, pageLoad: 90e3});

			const page = {
				context: () => ctx,
				viewportSize: () => size,
				setDefaultTimeout: ms => (limit = ms),
				on: (what, f) => on[what]?.add(f),
				off: (what, f) => on[what]?.delete(f),
				goto: url => call("POST", id + "/url", {url}),
				reload: () => call("POST", id + "/refresh"),
				/* tells the faults that came since it was asked last */
				async faults() {
					for (const m of await call("POST", id + "/execute/sync", {script: "return (window.__faults || []).splice(0);", args: []}).catch(() => [])) on.pageerror.forEach(f => f(new Error(m)));
				},
				async evaluate(f, arg = null) {
					const script = `const cb = arguments[arguments.length - 1]; (async () => (${code(f)})(arguments[0]))().then(v => cb({v}), e => cb({e: String(e?.stack || e)}));`,
						r = await call("POST", id + "/execute/async", {script, args: [arg]});
					await page.faults();
					if (r?.e) throw new Error(r.e.slice(0, 700));
					return r?.v;
				},
				async waitForFunction(f, arg = null, {timeout = limit, polling = 100} = {}) {
					const script = `try { return !!(${code(f)})(arguments[0]); } catch (e) { return false; }`;
					for (const end = Date.now() + timeout; ; await wait(polling)) {
						if (await call("POST", id + "/execute/sync", {script, args: [arg]}).catch(() => false)) return true;
						if (Date.now() > end) throw new Error(`Timeout ${timeout}ms exceeded.`);
					}
				},
				waitForSelector: (q, o) => page.waitForFunction(q => !!document.querySelector(q)?.getClientRects().length, q, o),
				waitForTimeout: wait,
				async screenshot({path: file} = {}) {
					const picture = Buffer.from(await call("GET", id + "/screenshot"), "base64");
					if (file) fs.writeFileSync(file, picture);
					return picture;
				},
				click: async q => call("POST", `${id}/element/${await find(q)}/click`),
				type: async (q, text) => call("POST", `${id}/element/${await find(q)}/value`, {text}),
				locator: q => ({first: () => ({click: () => page.click(q)})}),
				tap: (x, y) =>
					act("pointer", {parameters: {pointerType: "mouse"}}, [
						{type: "pointerMove", duration: 0, x: Math.round(x), y: Math.round(y), origin: "viewport"},
						{type: "pointerDown", button: 0},
						{type: "pause", duration: 60},
						{type: "pointerUp", button: 0}
					]),
				keyboard: {press: k => act("key", {}, [{type: "keyDown", value: KEYS[k] || k}, {type: "keyUp", value: KEYS[k] || k}])},
				close: () => ctx.close()
			};
			return page;
		}
		return ctx;
	}
	return {
		newContext,
		newPage: async o => (await newContext(o)).newPage(),
		version: () => (OLD ? "WebKit, older" : "WebKit"),
		close: async () => {
			for (const c of [...open]) await c.close();
		}
	};
}
