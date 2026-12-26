/* Does the 3D come in the full quality that most devices use? The other browser checks run in the light quality (LIGHT=1, tools/ci.mjs), which skips
   everything the app builds only for good devices: the sky, soft light, finer models. A fault there leaves the student in front of an empty screen.
   Opens the town with the quality 「きれい」 and walks into the library and the café. Each must be built without a fault and show a real picture.
     node hqtest.mjs                 (CHROME=/path for another Chrome, SHOTS=folder keeps the pictures, ONLY=town,grand,bloom) */
import path from "path";
import {serve, launch, visitor} from "./tap.mjs";
delete process.env.LIGHT;
const NAMES = {town: "町", grand: "中央図書館", bloom: "カフェ・ブルーム"},
	only = (process.env.ONLY || "town,grand,bloom").split(","),
	srv = serve(),
	b = await launch(),
	/* a phone held upright: fewer points to draw than on a PC, the same program */
	v = await visitor(b, 390, 664, {
		init: () => {
			if (localStorage.getItem("focusfamily.v1.prefs")) return;
			const put = (k, x) => localStorage.setItem("focusfamily.v1." + k, JSON.stringify(x)),
				t = Date.now() - 9e8;
			put("prefs", {nick: "テスト", onboarded: true, avatar: {hair: 1, hc: 0, skin: 0, hat: "", glasses: ""}, color: "#3b4a7a", q: "high", city: true, map: "grand", seat: -1, read: {1: true}, exams: []});
			/* enough study time for every place */
			put("sessions", [{id: "o", start: t, end: t + 6e4, min: 2000, subj: "", subjName: "", cat: "other", memo: "", mode: 0, pauses: 0, pausedMin: 0, leaves: 0, seat: -1, map: "grand"}]);
		}
	}),
	faults = [];
let bad = 0;
/* the app catches a fault of the 3D itself and says so with a line (#errline); three.js writes shaders that do not work to the console */
v.p.on("console", m => {
	const s = m.text().replace(/\s+/g, " ");
	if (/^3d\b/.test(s) || (m.type() === "error" && !/Failed to load resource/.test(s))) faults.push(s.slice(0, 300));
});
for (const place of only) {
	const t0 = Date.now();
	faults.length = v.errs.length = 0;
	try {
		if (place === only[0]) await v.p.goto(srv.url + "?ff-test#room");
		await v.until(() => window.__ff || document.querySelector("#errline"), null, 60000, "the program starts");
		if (place !== "town") await v.p.evaluate(id => void window.__ff.switchMap(id), place);
		await v.until(
			name => document.querySelector("#errline") || (document.querySelector("#placeChip").textContent.includes(name) && !document.querySelector("#loading") && document.querySelector("#travel").hidden && document.querySelector("#stage canvas")),
			NAMES[place],
			150000,
			"the place is there"
		);
		if (!(await v.p.$("#errline"))) await v.ready(place === "town" ? place : "room:" + place, 150e3);
		if (process.env.SHOTS) await v.p.screenshot({path: path.join(process.env.SHOTS, `hq-${place}.png`)});
		const r = await v.p.evaluate(() => ({low: window.__ff?.Quality.low(), line: document.querySelector("#errline")?.innerText || ""}));
		if (r.line) faults.push("the app says: " + r.line.replace(/\s+/g, " "));
		if (r.low) faults.push("this was the light quality, not the full one");
		/* how many different colours the 3D picture has, without buttons and cards: an empty scene has hardly any */
		const css = await v.p.addStyleTag({content: "body * { visibility: hidden !important } #stage canvas { visibility: visible !important }"}),
			shot = await v.p.screenshot();
		await css.evaluate(e => e.remove());
		const colours = await v.p.evaluate(async src => {
			const i = new Image();
			i.src = src;
			await i.decode();
			const c = Object.assign(document.createElement("canvas"), {width: 60, height: 100}),
				g = c.getContext("2d");
			g.drawImage(i, 0, 0, 60, 100);
			const d = g.getImageData(0, 0, 60, 100).data,
				s = new Set();
			for (let k = 0; k < d.length; k += 4) s.add(((d[k] >> 4) << 8) | ((d[k + 1] >> 4) << 4) | (d[k + 2] >> 4));
			return s.size;
		}, "data:image/png;base64," + shot.toString("base64"));
		if (colours < 40) faults.push(`the picture is nearly empty (${colours} colours)`);
		faults.push(...v.errs);
		if (faults.length) throw new Error("see below");
		console.log(`ok   ${place}: ${colours} colours, ${Math.round((Date.now() - t0) / 1000)} s`);
	} catch (e) {
		bad++;
		console.log(`FAIL ${place}: ${[...new Set([e.message === "see below" ? "" : e.message, ...faults].filter(Boolean))].join(" | ")}`);
	}
}
await b.close();
srv.close();
process.exit(bad ? 1 : 0);
