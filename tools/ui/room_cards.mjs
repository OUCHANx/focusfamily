/* The pictures of the rooms on their cards (places/<room>.webp, 960 x 600, and the small ones for lists in places/s/, 480 x 300): photographs of the real 3D rooms, each at the hour
   that suits it. Take them again after a change of a room, then node tools/fmt.mjs (new fingerprints).
     node tools/ui/room_cards.mjs [room ...]     CHROME=<path> when Chrome is not installed   OUT=<folder> to look at them first   ROOT=<other copy of the app> */
import fs from "fs";
import path from "path";
import {fileURLToPath} from "url";
import sharp from "sharp";
import {serve, launch, freezeInit, LOOKS, ROOMS} from "../scenes.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)),
	ROOT = path.resolve(process.env.ROOT || path.join(HERE, "../..")),
	OUT = path.resolve(process.env.OUT || path.join(ROOT, "places"));
/* room: [hour, from which side (0 = straight from the front), how steep (0 = from above), how close (1 = the whole room), moved to the right and up (metres)] */
const CARD = {
	grand: [12, 0.42, 0.84, 1.42, -1.6, 0.9],
	class: [17, 0.4, 0.96, 1.3, 0, 0.45],
	bloom: [12, 0.42, 0.9, 1.38, -0.6, 0.5],
	train: [19, 0.5, 1.0, 2.35, -3.2, 1.7],
	cafe: [8, 0.42, 0.94, 1.36, -0.4, 0.4],
	light: [12, 0, 1.0, 1.2, 0, 0.7],
	obs: [19, 0, 1.04, 1.3, 0, 1.0],
	green: [12, 0.4, 0.95, 1.4, -0.5, 0.9],
	wa: [12, 0.4, 0.98, 1.42, -0.5, 0.75],
	roof: [17, 0.42, 1.12, 1.75, 0.2, 2.5],
	night: [19, 0.4, 0.95, 1.42, -0.3, 0.6]
};
const HOOK = "Map3D.look = () => {",
	card = `Map3D.card = ([, az, pol, near, dx, dy]) => {
		const v = frameOn(roomPoints(false), az, pol, [10, 10, 10, 10]);
		camera.fov = lens();
		controls.minAzimuthAngle = -9;
		controls.maxAzimuthAngle = 9;
		controls.minDistance = 1;
		controls.maxPolarAngle = 1.5;
		const to = v.pos.clone().sub(v.tg).divideScalar(near),
			r = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)).multiplyScalar(dx);
		controls.target.copy(v.tg).add(r).setY(v.tg.y + dy);
		camera.position.copy(controls.target).add(to);
		camera.lookAt(controls.target);
		camera.updateProjectionMatrix();
		freeRing.userData.off = 1;
		/* four different students, others in every room */
		if (!Map3D.cast) {
			Map3D.cast = 1;
			const had = new Set(),
				four = [];
			for (let k = 0; four.length < 4 && k < 200; k++) {
				const p = Ambient.make("card:" + P.map + k),
					l = AVM.crowdOne(hash(p.id), p.color);
				if (p.phase !== "focus" || had.has(l.hair.id) || had.has("colour" + l.hair.color)) continue;
				had.add(l.hair.id).add("colour" + l.hair.color);
				p.pref = Math.floor(((four.length + 0.4) / 4) * SEATS.length);
				four.push(p);
			}
			Ambient.people = four;
			Ambient.target = () => 4;
			seating();
		}
		/* nobody walks about in the picture, and no shadow of me lies on the floor */
		if (me3) {
			me3.scale.setScalar(1e-4);
			for (const o of scene.children) if (o.geometry?.type === "CircleGeometry" && o.material?.opacity === 0.28) o.scale.setScalar(1e-4);
		}
		request();
	};
	` + HOOK;
/* the scene does not know by itself who sits there as an example */
const TOP = "/* lets the browser handle taps and paint in between */";
const srv = serve(ROOT, {change: [[HOOK, card], [TOP, 'import {Ambient} from "./seating.js";\n' + TOP]]}),
	b = await launch(),
	wait = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(path.join(OUT, "s"), {recursive: true});
let bad = 0;
for (const room of process.argv.slice(2).length ? process.argv.slice(2) : ROOMS) {
	const c = CARD[room],
		ctx = await b.newContext({viewport: {width: 960, height: 600}, deviceScaleFactor: 2, locale: "ja-JP", timezoneId: "Asia/Tokyo", serviceWorkers: "block", bypassCSP: true});
	await ctx.addInitScript(freezeInit, {scene: room, look: LOOKS[0], sessions: true, at: c[0]});
	const p = await ctx.newPage(),
		errs = [];
	p.on("pageerror", e => errs.push(e.message));
	await p.goto(`http://127.0.0.1:${srv.port}/index.html#room`);
	await p.waitForFunction(() => window.__app?.ready() && (window.__still(), true), null, {timeout: 90000, polling: 50}).catch(() => errs.push("scene not ready"));
	await wait(700);
	await p.evaluate(c => {
		document.querySelectorAll("dialog[open]").forEach(d => d.close());
		window.__jump();
		window.__app.Map3D.card(c);
		window.__app.Map3D.shade?.();
		window.__app.Map3D.update?.();
	}, c);
	/* the four students come in one after the other and sit down, and some of their clothes come from the second file: the clock runs three seconds a step */
	for (let k = 1; k < 13; k++) {
		await wait(500);
		await p.evaluate(([c, k]) => {
			performance.now = () => 1e6 + k * 3000;
			window.__app.Map3D.update?.();
			window.__app.Map3D.card(c);
		}, [c, k]);
	}
	await p.addStyleTag({content: "body *{visibility:hidden!important}#stage canvas{visibility:visible!important}"});
	await wait(900);
	const png = await p.screenshot();
	for (const [f, w, h, quality] of [[room, 960, 600, 60], ["s/" + room, 480, 300, 54]]) await sharp(png).resize(w, h, {kernel: "lanczos3"}).webp({quality, effort: 6, smartSubsample: true}).toFile(path.join(OUT, f + ".webp"));
	console.log(room, fs.statSync(path.join(OUT, room + ".webp")).size, fs.statSync(path.join(OUT, "s", room + ".webp")).size, errs.join(" | "));
	bad += errs.length;
	await ctx.close();
}
await b.close();
srv.close();
process.exit(bad ? 1 : 0);
