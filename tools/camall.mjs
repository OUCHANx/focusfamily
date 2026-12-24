/* The view from every seat of every room.
   node camall.mjs [rooms]          every seat × 4 cameras: is the lens blocked?
   node camall.mjs shots [rooms]    what 自動 chooses for every seat while a session runs: another person or a window in view, wall or the back of the own head at most 40 % of the picture, the back of the own head alone at most 15 %, the end of the built world at most 10 %. Exits 1 when a seat fails
   (PHONE=1 for a phone screen, CHROME=/path, ROOT=/other/checkout) */
import {serve, launch, visitor, wait} from "./tap.mjs";
const args = process.argv.slice(2),
	shots = args[0] === "shots" && !!args.shift(),
	ROOMS = (args[0] || "grand,class,bloom,train,cafe,light,obs,green,wa,roof,night").split(","),
	[w, h] = process.env.PHONE ? [390, 844] : [1280, 800],
	srv = serve(),
	b = await launch();
let bad = 0,
	all = 0;
for (const m of ROOMS) {
	const v = await visitor(b, w, h, {
		sw: "block",
		arg: [m, shots],
		init: ([m, run]) => {
			if (!/^http/.test(location.protocol)) return;
			window.__ffTest = 1;
			const n = Date.now(),
				L = (k, v) => localStorage.setItem("focusfamily.v1." + k, JSON.stringify(v));
			L("prefs", {nick: "テスト", onboarded: true, helloD: "2999-12-31", hintN: 9, avatar: {hair: 0, hc: 1, skin: 0}, city: false, map: m, seat: 0, q: "low", dim: false, calmN: 3});
			if (run) L("timer", {phase: "focus", mode: 50, custom: 50, subj: "", subjName: "英語", cat: "lang", memo: "", start: n, acc: 0, seg: n, pauses: 0, pausedMs: 0, leaves: 0, hb: n});
		}
	});
	v.p.on("pageerror", e => console.log("ERR", e.message));
	await v.p.goto(srv.url + "?ff-test");
	await v.until(() => window.__ffCam && !document.querySelector("#loading"), null, 90000, "the room");
	await wait(1500);
	if (shots) {
		/* [seat, zone, kind of shot, people, faces, wall, window, how many good shots, giant face, points of my body behind something, my head seen from behind, nothing built there] */
		const r = await v.p.evaluate(() => window.__ff.Map3D.shots()),
			k = {},
			no = r.filter(x => x[2] === "none" || x[5] > 0.4 || x[10] > 0.15 || x[11] > 0.1),
			/* nobody and no window in view, only my own figure. A booth has nobody beside it: that is what it is chosen for (the app never picks one by itself, freeSeat). In an empty room at most
			   three sample people sit, and apart from one another: from a few seats none of them can be seen. More than one seat in ten is a fault */
			alone = r.filter(x => !no.includes(x) && x[1] !== "booth" && x[3] < 1 && x[6] < 0.08),
			few = r.filter(x => x[3] < 2 && !(x[6] >= 0.08)).length; /* one other person beside me, no window: the samples fill only a part of a room */
		for (const x of r) k[x[2]] = (k[x[2]] || 0) + 1;
		if (alone.length > r.length / 10) no.push(...alone);
		all += r.length;
		bad += no.length;
		console.log(m, r.length, "seats", JSON.stringify(k), "from behind", r.filter(x => x[10]).length, "people in view", (r.reduce((a, x) => a + (x[3] || 0), 0) / r.length).toFixed(1), "only one:", few, "alone:", alone.length, no.length ? "FAIL " + no.map(x => x.join(":")).join(" ") : "ok");
	} else {
		const r = await v.p.evaluate(() => window.__ffCam()),
			no = r.filter(x => x[2] >= 0.35);
		all += r.length;
		bad += no.length;
		console.log(m, r.length / 4, "seats; blocked:", no.length ? no.map(x => `${x[0]}:${x[1]}=${x[2]}`).join(" ") : "none", "; raised fallback:", r.filter(x => x[3]).length);
	}
	await v.ctx.close();
}
console.log(shots ? `total ${all} seats, ${bad} without a good shot` : `total ${all} views, ${bad} blocked`);
await b.close();
srv.close();
process.exit(shots && bad ? 1 : 0);
