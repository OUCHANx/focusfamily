/* The two people of a visit: the friend waits in front of the house and waves, the student comes up the path from the gate. */
/* ---- links: written by tools/fmt.mjs ---- */
import {P, myLook, t} from "./prefs.js";
import {REDUCED} from "./shop.js";
import {Visit} from "./visit.js";
import {Map3D, Quality} from "./map3d.js";
import * as AVM from "../avatar.js";
export {guests};
/* ---- end of links ---- */
/* ---------- a visit: who stands in the garden (loaded only for one) ----------
   The strip in front of the house always stays free of things, so the two always have room there. */
function guests(site, my) {
	const {bin, THREE, CG, HQ, stage, scene, camera, controls, frameOn} = site,
		{CH, v2} = CG,
		host = Visit.of,
		/* like the people in the rooms: with less motion, or on a slow phone, they stand still */
		alive = HQ && !REDUCED && Quality.down < 4,
		SPEED = 3.7,
		shade = new THREE.MeshBasicMaterial({
			color: "#1d2b4a",
			transparent: true,
			opacity: 0.2,
			depthWrite: false
		}),
		round = new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2),
		turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k,
		person = (look, id, x, z) => {
			const A = CH.makeAvatar(v2, {}, {hq: HQ, look, id}),
				g = new THREE.Group(),
				foot = new THREE.Mesh(round, shade);
			foot.position.y = 0.045;
			g.add(A.root, foot);
			bin.push(() => A.dispose());
			scene.add(g);
			return {A, g, x, z, ry: 0, to: 0, busy: 0, top: 1.74};
		},
		you = person(AVM.lookOf(CH, host.look), 3, -6.95, -4.75),
		me = person(myLook(CH), 7, -5.45, -4.55),
		both = [you, me],
		stand = {x: me.x, z: me.z};
	/* ---- the way from the gate around everything that stands there: the shortest one over free cells, then straight where one can go straight ---- */
	const route = () => {
		const G = 20,
			full = my.full(),
			free = (x, z) => x >= 0 && z >= 0 && x < G && z < G && !full.has(x + "," + z) && !(x < 5 && z < 4),
			cell = v => Math.min(G - 1, Math.max(0, Math.floor(v + G / 2))),
			from = [cell(0), G - 1],
			to = [cell(stand.x), cell(stand.z)],
			came = new Map([[from.join(), null]]),
			todo = [from];
		if (!free(...from)) return null;
		for (const c of todo) {
			if (c[0] === to[0] && c[1] === to[1]) break;
			for (const [a, b] of [
				[0, -1],
				[-1, 0],
				[1, 0],
				[0, 1],
				[-1, -1],
				[1, -1],
				[-1, 1],
				[1, 1]
			]) {
				const n = [c[0] + a, c[1] + b];
				if (came.has(n.join()) || !free(...n)) continue;
				if (a && b && !(free(c[0] + a, c[1]) && free(c[0], c[1] + b))) continue;
				came.set(n.join(), c);
				todo.push(n);
			}
		}
		if (!came.has(to.join())) return null;
		const cells = [];
		for (let c = to; c; c = came.get(c.join())) cells.unshift([c[0] + 0.5 - G / 2, c[1] + 0.5 - G / 2]);
		cells[0] = [0, 9.7];
		cells[cells.length - 1] = [stand.x, stand.z];
		const clear = ([ax, az], [bx, bz]) => {
			const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2);
			for (let i = 0; i <= n; i++) {
				const x = ax + ((bx - ax) * i) / n,
					z = az + ((bz - az) * i) / n;
				for (const [a, b] of [
					[0.3, 0.3],
					[-0.3, 0.3],
					[0.3, -0.3],
					[-0.3, -0.3]
				])
					if (!free(cell(x + a), cell(z + b))) return false;
			}
			return true;
		};
		const out = [cells[0]];
		for (let i = 0; i < cells.length - 1;) {
			let k = cells.length - 1;
			while (k > i + 1 && !clear(cells[i], cells[k])) k--;
			out.push(cells[(i = k)]);
		}
		return out;
	};
	/* ---- the picture of the two: near enough to see the faces, the house behind them ---- */
	let az = 0.3;
	/* the chips above, the buttons and the bar below; on a phone on its side the buttons stand beside the picture */
	const margins = () => {
			const w = stage.clientWidth,
				h = stage.clientHeight;
			return h < 480 ? [14, 14, 14, 96] : h > w * 1.1 ? [14, 14, 110, 200] : [30, 30, 70, 190];
		},
		shot = () => {
			const w = stage.clientWidth || 1,
				h = stage.clientHeight || 1,
				up = h > w * 1.1,
				low = h < 480,
				/* on a wide screen the house and a piece of the garden stand beside them */
				[l, r, top] = up ? [-8.1, -4.3, 2.6] : low ? [-8.4, -4, 2.2] : [-8.8, -3.4, 2.55],
				pts = [l, r].flatMap(x => [0, top].map(y => new THREE.Vector3(x, y, -4.65)));
			return frameOn(pts, az, up ? 1.2 : 1.22, margins(), 0.72);
		},
		/* what has given way (below): how far it has sunk into the ground, 0 to 1 */
		low = new Map(),
		size = (g, k) => {
			const s = 1 - k * k * (3 - 2 * k);
			g.visible = s > 0.03;
			g.scale.setScalar(Math.max(0.03, s));
			g.updateMatrix();
			g.updateMatrixWorld(true);
		},
		/* what stands between a camera there and the two, or right before the camera: a thing that covers more than a corner of one of them. Measured at its full size, also while it is away */
		ray = new THREE.Raycaster(),
		/* the places on a person that are looked at: height, then from left to right. The head is wide, the body narrow */
		BODY = [
			[1.5, -0.24, -0.08, 0.08, 0.24],
			[1.25, -0.3, -0.15, 0, 0.15, 0.3],
			[1, -0.24, -0.08, 0.08, 0.24],
			[0.7, -0.15, 0, 0.15],
			[0.35, -0.1, 0.1]
		],
		AIR = [0.5, 1, 1.5].map(y => [y, -0.36, -0.18, 0, 0.18, 0.36]),
		inWay = pos => {
			const out = new Set(),
				side = new THREE.Vector3(you.z - pos.z, 0, pos.x - you.x).normalize();
			for (const [g, k] of low) if (k) size(g, 0);
			for (const [g, b] of room) if (b.distanceToPoint(pos) < 0.7) out.add(g);
			const mid = {x: (you.x + stand.x) / 2, z: (you.z + stand.z) / 2};
			/* each of them, and the air between the two: a post there would cut the picture in two */
			for (const [p, l, most] of [
				[you, BODY, 2],
				[stand, BODY, 2],
				[mid, AIR, 1]
			]) {
				const hits = new Map();
				for (const [y, ...at] of l)
					for (const k of at) {
						const d = new THREE.Vector3(p.x, y, p.z).addScaledVector(side, k).sub(pos);
						ray.far = d.length();
						ray.set(pos, d.normalize());
						for (const [g, b] of room)
							if (!out.has(g) && ray.ray.intersectsBox(b) && ray.intersectObject(g, true).length)
								hits.set(g, (hits.get(g) || 0) + 1);
					}
				for (const [g, n] of hits) if (n > most) out.add(g);
			}
			for (const [g, k] of low) if (k) size(g, k);
			return out;
		},
		/* the direction from which the fewest things stand before them. Further to the right the post of the terrace stands before the student */
		choose = () => {
			let best = 1e9;
			for (const [i, a] of [0.3, 0.12, 0.48, -0.08, -0.28, -0.5].entries()) {
				az = a;
				const n = inWay(shot().pos).size + i * 0.15;
				if (n < best) [best, my.az] = [n, a];
				if (n < 1) break;
			}
			az = my.az;
		};
	scene.updateMatrixWorld();
	const room = my.itemsG.children.map(g => [g, new THREE.Box3().setFromObject(g)]);
	choose();
	/* ---- a thing that would hide the two gives way: it sinks into the ground as long as it stands in the way and comes back when the picture is turned. The garden itself stays as the friend has made it ---- */
	for (const [g] of room) low.set(g, 0);
	const at0 = new THREE.Vector3(1e9, 0, 0);
	let away = new Set(),
		sunk = "",
		sinking = false,
		lookAt = 0;
	const giveWay = (n, dt) => {
		/* on the way to the house the place counts where the picture will end */
		const there = step === 2 && camAt >= 1;
		if (there ? (!alive || n - lookAt > 120) && at0.distanceToSquared(camera.position) > 0.01 : !lookAt) {
			lookAt = n;
			at0.copy(camera.position);
			away = inWay(there ? camera.position : shot().pos);
		}
		sinking = false;
		const down = camAt > 0.45 ? away : new Set(),
			key = [...down].map(g => g.id).join();
		/* the light of a lamp and the rim at its foot go and come with it, measured at its full size */
		if (key !== sunk) {
			sunk = key;
			for (const [g, k] of low) if (k) size(g, 0);
			my.around(down);
			for (const [g, k] of low) if (k) size(g, k);
		}
		for (const [g, k] of low) {
			const to = down.has(g) ? 1 : 0;
			if (k === to) continue;
			const v = alive ? Math.min(1, Math.max(0, k + Math.sign(to - k) * dt * 4)) : to;
			low.set(g, v);
			size(g, v);
			sinking = true;
		}
		if (sinking && !alive) site.request("step");
	};
	/* ---- where everybody stands and looks ---- */
	const place = p => {
		p.g.position.set(p.x, 0, p.z);
		p.g.rotation.y = p.ry;
	};
	/* half to the other one, half to the student who looks at the picture */
	const settle = () => {
		you.to = Math.PI + az + 0.42;
		me.to = Math.PI + az - 0.42;
	};
	settle();
	for (const p of both) p.ry = p.to;
	/* 0 waits at the gate, 1 walks, 2 is there */
	let step = 2,
		way = null,
		leg = 0,
		gone = 0,
		last = performance.now(),
		t0 = 0,
		nod = null;
	/* the whole way: from the gate, where one comes in, to the friend and the roof */
	const wide = () =>
		frameOn(
			[
				[0, 0, 9.9],
				[0, 1.9, 9.9],
				[-0.7, 1, 9.7],
				[0.7, 1, 9.7],
				[you.x - 0.8, 0, you.z],
				[-7.5, 4.6, -8]
			].map(p => new THREE.Vector3(...p)),
			0.2,
			1.16,
			margins(),
			1
		);
	if (alive && !host.met && (way = route())) {
		step = 0;
		[me.x, me.z] = way[0];
		me.ry = me.to = Math.atan2(way[0][0] - way[1][0], way[0][1] - way[1][1]);
	}
	if (!alive) {
		you.A.pose("wave").mood("happy");
		me.A.pose(CH.poseOf("stand")).mood("open");
	}
	for (const p of both) place(p);
	const len = way
			? way.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - way[i][0], b[1] - way[i][1]), 0)
			: 0,
		hello = (p, s = 2) => {
			p.busy = performance.now() + s * 1000 + 300;
			if (alive) p.A.wave(s);
			site.request("life");
		},
		/* the camera goes along with the walk and ends in front of the two; a finger on the garden takes it over at once */
		camGo = k => {
			const e = k * k * (3 - 2 * k),
				to = shot(),
				from = wide();
			camera.position.lerpVectors(from.pos, to.pos, e);
			controls.target.lerpVectors(from.tg, to.tg, e);
			controls.update();
		};
	let free = true;
	controls.addEventListener("start", () => (free = false));
	const home = () => {
		controls.minAzimuthAngle = -1;
		controls.maxAzimuthAngle = 1;
		if (step === 0) {
			const {pos, tg} = wide();
			camera.position.copy(pos);
			controls.target.copy(tg);
			controls.update();
		} else if (step === 1) free = true;
		else {
			const {pos, tg} = shot();
			camera.position.copy(pos);
			controls.target.copy(tg);
			controls.update();
		}
	};
	const walkOn = dt => {
		let go = SPEED * dt;
		while (go > 0 && leg < way.length - 1) {
			const [x, z] = way[leg + 1],
				d = Math.hypot(x - me.x, z - me.z);
			if (d > 1e-3) me.to = Math.atan2(me.x - x, me.z - z);
			gone += Math.min(d, go);
			if (d <= go) {
				[me.x, me.z] = [x, z];
				leg++;
				go -= d;
			} else {
				me.x += ((x - me.x) / d) * go;
				me.z += ((z - me.z) / d) * go;
				go = 0;
			}
		}
		/* the friend looks at who is coming */
		you.to = Math.atan2(you.x - me.x, you.z - me.z);
		if (leg < way.length - 1) return;
		step = 2;
		host.met = true;
		settle();
		hello(you, 2.4);
		setTimeout(() => site.dead || hello(me, 1.8), 350);
	};
	Map3D.meTick = () => {
		const n = performance.now(),
			dt = Math.min(0.1, (n - last) / 1000);
		last = n;
		if (nod) {
			const k = Math.min(1, (n - nod.at) / 460);
			nod.g.scale.y = 1 - Math.sin(k * Math.PI * 2) * 0.09 * (1 - k);
			nod.g.updateMatrix();
			nod.g.updateMatrixWorld(true);
			if (k >= 1) nod = null;
		}
		giveWay(n, dt);
		if (!alive) return;
		/* the camera goes as fast as the student: on a slow device both take longer */
		if (step === 1) {
			walkOn(dt);
			camAt = Math.min(0.95, (gone / len) * 0.95);
			if (free) camGo(camAt);
		} else if (camAt < 1 && t0) {
			camAt = Math.min(1, camAt + dt * 0.2);
			if (free) camGo(camAt);
		}
		for (const p of both) {
			p.ry = turnTo(p.ry, p.to, Math.min(1, dt * (step === 1 ? 9 : 5)));
			place(p);
			p.A.tick(dt, {
				moving: p === me && step === 1 ? 1 : 0,
				mood: p.busy > n || (p === you && step < 2) ? "happy" : null
			});
		}
	};
	let camAt = way ? 0 : 1;
	/* the way ends: everybody can be seen */
	Map3D.arrive = () => {
		if (step !== 0) {
			host.met = true;
			return void (alive && hello(you, 2.4));
		}
		step = 1;
		last = t0 = performance.now();
		hello(you, Math.max(2.4, len / SPEED - 0.4));
	};
	/* thanks for the cheer: both are glad. Gives back where the friend's head is on the screen */
	Map3D.greet = () => {
		hello(you, 2.2);
		hello(me, 1.6);
		if (!alive) {
			me.A.mood("happy");
			site.request();
		}
		const s = stage.getBoundingClientRect(),
			p = new THREE.Vector3(you.x, you.top, you.z);
		camera.updateMatrixWorld();
		p.project(camera);
		return p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1
			? [s.left + ((p.x + 1) / 2) * s.width, s.top + ((1 - p.y) / 2) * s.height]
			: null;
	};
	my.click = ray => {
		const at = new THREE.Vector3(),
			who = both.find(p => {
				const b = new THREE.Box3(
					new THREE.Vector3(p.x - 0.42, 0, p.z - 0.42),
					new THREE.Vector3(p.x + 0.42, 1.75, p.z + 0.42)
				);
				return ray.ray.intersectBox(b, at);
			}),
			hit = ray.intersectObject(my.itemsG, true)[0];
		if (who && !(hit && hit.distance < at.distanceTo(ray.ray.origin))) return step === 2 && hello(who);
		if (!hit || !alive || nod) return;
		let g = hit.object;
		while (g && g.parent !== my.itemsG) g = g.parent;
		if (!g) return;
		nod = {g, at: performance.now()};
		site.request("life");
	};
	/* where the two names stand, as plain text: scene3d.js makes them safe for the page */
	my.tags = () => [
		{key: "v:you", x: you.x, y: you.top, z: you.z, cls: "friend sign", name: Visit.name(host)},
		{key: "v:me", x: me.x, y: me.top, z: me.z, cls: "me sign", name: P.nick || t("defName")}
	];
	/* ms until the next picture and its reason ("step": somebody moves over the ground, the shadows with them) */
	my.beat = quiet => {
		if (!alive) return null;
		const n = performance.now();
		if (step === 1 || camAt < 1 || sinking) return step ? [30, "step"] : [250, "life"];
		if (nod || both.some(p => p.busy > n)) return [30, "life"];
		return [quiet < 60e3 ? 80 : 250, "life"];
	};
	/* for the tests (tools/visittest.mjs) */
	Map3D.inside = () => ({camera, both: both.map(p => p.g), room: room.map(([g]) => g)});
	Map3D.pair = () => ({
		alive,
		step,
		you: [you.x, you.z],
		me: [me.x, me.z],
		az,
		way: way?.length || 0,
		seen: both.map(p => p.g.visible),
		/* what has given way, and what still covers one of the two */
		away: room.filter(([g]) => !g.visible).length,
		hid: [...inWay(camera.position)].filter(g => g.visible).length
	});
	return home;
}
