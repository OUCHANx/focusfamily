/* Shared helpers for browser tests that behave like a student: a local server without the live database, and taps that only count when the thing under the finger really is the thing that should be tapped. */
import {ROOT, launch, ready, site, still, up} from "./lib/app.mjs";
export {ROOT, launch, ready, still, up};
export const wait = ms => new Promise(r => setTimeout(r, ms));
export function serve(config) {
	const srv = site({config});
	return {url: `http://127.0.0.1:${srv.port}/`, close: () => srv.close()};
}
/* LIGHT=1 (tools/ci.mjs): the app remembers that this machine was slow with 3D and starts in its light quality, as it does by itself on a weak phone.
   For machines that draw 3D without a graphics chip; words, buttons and steps are the same. */
export const light = ctx =>
	process.env.LIGHT
		? ctx.addInitScript(() => {
				if (/^http/.test(location.protocol)) localStorage.setItem("focusfamily.v1.slow3d", String(Date.now()));
			})
		: null;
/* a clean visitor: phones get touch, wide screens a mouse */
export async function visitor(browser, w, h, o = {}) {
	const touch = o.touch ?? w < 1000,
		ctx = await browser.newContext({
			viewport: {width: w, height: h},
			locale: "ja-JP",
			timezoneId: "Asia/Tokyo",
			hasTouch: touch,
			isMobile: touch,
			...(o.sw ? {serviceWorkers: o.sw} : {}),
			...(o.ua ? {userAgent: o.ua} : {}),
			...(o.reduced ? {reducedMotion: "reduce"} : {}),
			...(o.ctx || {})
		});
	await light(ctx);
	if (o.init) await ctx.addInitScript(o.init, o.arg);
	const p = await ctx.newPage(),
		errs = [];
	/* a picture of the 3D may take long on a machine without a graphics chip */
	p.setDefaultTimeout(90e3);
	p.on("pageerror", e => errs.push(e.message));
	return Object.assign(new Tapper(p, touch), {ctx, errs});
}
class Tapper {
	constructor(page, touch) {
		this.p = page;
		this.touch = touch;
		this.taps = 0;
	}
	/* where a finger would go for this element, and what is really there */
	aim(sel) {
		return this.p.evaluate(s => {
			/* letters that arrive late move everything under the finger. Each file is asked: the word for all of them (document.fonts.status) stays "loading" as long as a slow computer has a picture to draw */
			if ([...document.fonts].some(f => f.status === "loading")) return {why: "waits for the letters"};
			const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length),
				r = e?.getBoundingClientRect();
			if (!e || !r.width || getComputedStyle(e).visibility === "hidden") return {why: "is not on screen"};
			const x = r.left + r.width / 2,
				y = r.top + r.height / 2;
			if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return {why: `is outside the screen (${x | 0},${y | 0})`};
			const h = document.elementFromPoint(x, y);
			if (h !== e && !e.contains(h))
				return {why: `is covered at ${x | 0},${y | 0} by ${h?.id || h?.className || h?.tagName}`};
			if (r.left < 0 || r.right > innerWidth + 0.5) return {why: `is cut off at the side (${r.left | 0}..${r.right | 0})`};
			return {x, y, r: {x: r.left, y: r.top, w: r.width, h: r.height}};
		}, sel);
	}
	/* waits until the thing can be tapped and stands still, then taps the screen at that point; throws with the reason otherwise */
	async tap(sel, ms = 25000) {
		const t0 = Date.now();
		let a,
			last = "";
		for (;;) {
			a = await this.aim(sel);
			const k = a.why || `${a.x.toFixed(0)},${a.y.toFixed(0)}`;
			if (!a.why && k === last) break;
			last = k;
			if (Date.now() - t0 > ms) throw new Error(`"${sel}" ${a.why || "never stands still"}`);
			await wait(250);
		}
		if (!this.touch) await this.p.mouse.click(a.x, a.y);
		/* On a busy computer the finger stays down until the page has answered, and from half a second on the browser takes that for a long press: nothing is clicked. A finger that was quick enough is never helped */
		else
			for (let i = 0; i < 4; i++) {
				await this.p.evaluate(() => {
					window.__click = 0;
					addEventListener("click", () => window.__click++, {capture: true, once: true});
				});
				const down = Date.now();
				await this.p.touchscreen.tap(a.x, a.y);
				if (Date.now() - down < 400) break;
				await wait(400);
				if (await this.p.evaluate(() => window.__click !== 0).catch(() => true)) break;
			}
		this.taps++;
		return a;
	}
	async until(fn, arg, ms = 30000, what = "") {
		try {
			await this.p.waitForFunction(fn, arg, {timeout: ms, polling: 200});
		} catch (e) {
			throw new Error("never happened: " + (what || String(fn).slice(0, 90)));
		}
	}
	/* the 3D picture stands: "town", "home", "room:cafe" (lib/app.mjs) */
	ready(what, ms) {
		return ready(this.p, what, ms);
	}
	box(sel) {
		return this.p.evaluate(s => {
			const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length);
			if (!e) return null;
			const r = e.getBoundingClientRect();
			return {x: r.left, y: r.top, w: r.width, h: r.height};
		}, sel);
	}
	text(sel) {
		return this.p.evaluate(s => {
			const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length);
			return e ? e.innerText.replace(/\s+/g, " ").trim() : "";
		}, sel);
	}
	timer() {
		return this.p.evaluate(() => JSON.parse(localStorage.getItem("focusfamily.v1.timer") || "{}").phase || "idle");
	}
}
export const meet = (a, b) =>
	!!a && !!b && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;
