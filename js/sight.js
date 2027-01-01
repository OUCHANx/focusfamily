/* Who stands between the lens and my figure in the town, and where the lens goes then. Only reckoning: js/app/scene3d.js moves the camera.
     blocks(THREE)            the town as small cubes, 25 cm wide, taken once from the real roofs and walls: {add(mesh), at(x, y, z), free(x, y, z), open(...), line(...)}. One bit a cube, 1.2 MB;
                              a look along a line of 17 m takes some 150 steps, so no picture has to ask the thousands of triangles of a house
     learn(THREE, meshes, {slope, reduced, cars}, slice)   takes the cubes of these meshes, a house at a time, and gives sight(...)
     sight({solid, slope, reduced, cars})   the camera behind a house: it goes round me and a little up, so that my side and my face are seen, and looks down on my hair only where nothing else is left.
                              While it is on its way, or a train stands before me, veil() says how strongly my outline shows through (makeAvatar({ghost: true})) */
const CUBE = 0.25,
	WIDE = 48,
	N = (WIDE * 2) / CUBE,
	/* as high as the bits of two numbers: no house of the town is higher than 11 m */
	TOP = 64 * CUBE,
	RAD = Math.PI / 180;
export const blocks = THREE => {
	const low = new Uint32Array(N * N),
		high = new Uint32Array(N * N),
		place = (x, z) => {
			const i = Math.floor((x + WIDE) / CUBE),
				k = Math.floor((z + WIDE) / CUBE);
			return i < 0 || k < 0 || i >= N || k >= N ? -1 : k * N + i;
		},
		at = (x, y, z) => {
			if (y < 0 || y >= TOP) return false;
			const p = place(x, z),
				h = (y / CUBE) | 0;
			return p >= 0 && ((h < 32 ? low[p] >>> h : high[p] >>> (h - 32)) & 1) === 1;
		},
		/* something hangs above: an eave, a roof, or the lens is inside a house */
		under = (x, y, z) => {
			const p = place(x, z),
				h = Math.max(0, (y / CUBE) | 0);
			return p >= 0 && h < 64 && (h < 32 ? low[p] >>> h || high[p] : high[p] >>> (h - 32)) !== 0;
		};
	/* every triangle is strewn with points that lie closer together than the cubes are wide; a large one is cut in four first, and what lies outside is left out */
	const strew = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
		if (Math.max(ay, by, cy) < 0.4 || Math.min(ay, by, cy) > TOP || Math.max(ax, bx, cx) < -WIDE || Math.min(ax, bx, cx) > WIDE || Math.max(az, bz, cz) < -WIDE || Math.min(az, bz, cz) > WIDE) return;
		const long = Math.sqrt(Math.max((ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2, (bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2, (cx - ax) ** 2 + (cy - ay) ** 2 + (cz - az) ** 2));
		if (long > 4) {
			const px = (ax + bx) / 2,
				py = (ay + by) / 2,
				pz = (az + bz) / 2,
				qx = (bx + cx) / 2,
				qy = (by + cy) / 2,
				qz = (bz + cz) / 2,
				rx = (cx + ax) / 2,
				ry = (cy + ay) / 2,
				rz = (cz + az) / 2;
			strew(ax, ay, az, px, py, pz, rx, ry, rz);
			strew(px, py, pz, bx, by, bz, qx, qy, qz);
			strew(rx, ry, rz, qx, qy, qz, cx, cy, cz);
			strew(px, py, pz, qx, qy, qz, rx, ry, rz);
			return;
		}
		const m = Math.ceil(long / (CUBE * 0.5)) || 1;
		for (let i = 0; i <= m; i++)
			for (let k = 0; k <= m - i; k++) {
				const b = i / m,
					c = k / m,
					a = 1 - b - c,
					h = Math.floor((ay * a + by * b + cy * c) / CUBE),
					o = place(ax * a + bx * b + cx * c, az * a + bz * b + cz * c);
				if (o < 0 || h < 0) continue;
				if (h < 32) low[o] |= 1 << h;
				else if (h < 64) high[o] |= 1 << (h - 32);
			}
	};
	return {
		add(mesh) {
			const {position: a} = mesh.geometry.attributes,
				ix = mesh.geometry.index,
				n = ix ? ix.count : a.count,
				v = new THREE.Vector3(),
				p = new Float32Array(a.count * 3);
			mesh.updateWorldMatrix(true, false);
			for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld).toArray(p, i * 3);
			for (let t = 0; t + 2 < n; t += 3) {
				const [i, j, k] = ix ? [ix.getX(t) * 3, ix.getX(t + 1) * 3, ix.getX(t + 2) * 3] : [t * 3, t * 3 + 3, t * 3 + 6];
				strew(p[i], p[i + 1], p[i + 2], p[j], p[j + 1], p[j + 2], p[k], p[k + 1], p[k + 2]);
			}
		},
		at,
		/* is there room for the lens: the sky above it, and half a metre of air around it */
		free(x, y, z) {
			if (y < 0.4 || under(x, y, z)) return false;
			for (const i of [-0.45, 0, 0.45]) for (const j of [-0.45, 0, 0.45]) for (const k of [-0.45, 0, 0.45]) if (at(x + i, y + j, z + k)) return false;
			return true;
		},
		/* less than that: no wall at the lens itself, and it is not inside a house. Good enough on the way */
		open(x, y, z, me) {
			for (const i of [-0.25, 0, 0.25]) for (const j of [-0.25, 0, 0.25]) for (const k of [-0.25, 0, 0.25]) if (at(x + i, y + j, z + k)) return false;
			return !under(x, y, z) || this.line(me.x, 1.5, me.z, x, y, z);
		},
		/* nothing between two points. The first 30 cm do not count: I may lean against a wall */
		line(x, y, z, a, b, c) {
			const l = Math.hypot(a - x, b - y, c - z),
				s = (CUBE * 0.45) / l;
			for (let t = 0.3 / l; t < 1; t += s) if (at(x + (a - x) * t, y + (b - y) * t, z + (c - z) * t)) return false;
			return true;
		}
	};
};
/* the town is looked at once, a house at a time, so that the page can breathe in between (slice) */
export async function learn(THREE, meshes, how, slice) {
	const solid = blocks(THREE);
	for (const m of meshes) {
		solid.add(m);
		await slice();
	}
	return sight({...how, solid});
}
/* what has to be seen of me: [to the side, height, how much it counts]. I am two and a half metres tall in the town */
const ME = [
	[0, 2.1, 0.25],
	[-0.3, 2.1, 0.12],
	[0.3, 2.1, 0.12],
	[-0.25, 1.5, 0.13],
	[0.25, 1.5, 0.13],
	[0, 1, 0.15],
	[0, 0.55, 0.1]
];
/* the spring that moves the lens: the highest speed round me, up, and nearer or further, and how close is there. Round and up in degrees a second; nearer by parts: in a tenth of a second my figure
   grows or shrinks by a tenth at most */
const SPRING = [
	["turn", 110, 0.15],
	["up", 40, 0.1],
	["near", 1.1, 0.002]
];
/* the longest way round (metres a second; faster while I am hidden: then only a roof fills the picture), and how fast it sinks again after a roof while I stand and while I walk (degrees a second): slowly, or it would nod at every corner */
const SWEEP = [22, 27],
	SINK = [12, 3],
	/* a metre nearer counts as so many round me: it goes round a corner before it comes near */
	CLOSE = 2.5,
	/* what a place costs from which the train hides me, and how much of me counts that I shall see from where the lens will have no room */
	BEHIND = 0.6,
	ROOM = 0.1,
	/* so far ahead it looks for a place (s). With more of it, it takes me to be past the corner at which I stop */
	SOON = 0.6,
	/* what 15 degrees of the way round me cost on which I am hidden, and how many metres one metre of it counts */
	DARK = 0.7,
	HIDDEN = 3,
	/* so many metres ahead of it the lens has its aim as long as more of the way follows */
	CARRY = 8,
	/* plan() looks so many steps of so many seconds ahead, and tries so many turns, heights (degrees) and parts of the distance */
	STEP = 0.1,
	FORE = 12,
	TURNS = [0, 15, -15, 30, -30, 50, -50, 75, -75, 105, -105],
	RISES = [0, 8, 16],
	PARTS = [1, 0.8, 0.62, 0.48, 0.36];
/* is this point in a car of the train, 6.7 m long, 2.6 m wide and 3.5 m high, or so near to it */
const inside = (p, turn, [x, y, z], more = 0) => {
	const u = x - p.x,
		v = z - p.z,
		s = Math.sin(turn),
		o = Math.cos(turn);
	return y < 3.5 + more && Math.abs(u * o - v * s) < 3.35 + more && Math.abs(u * s + v * o) < 1.3 + more;
};
/* the heights (degrees over the slope of the distance) and the parts of the distance at which choose() and find() try the lens; and the steps of find() from one of these places to the next */
const UPS = [0, 4, 12, 18, 25, 33],
	NEARS = [1, 0.8, 0.62, 0.48, 0.36, 0.23, 0.15],
	STEPS = [-1, 0, 1].flatMap(a => [-1, 0, 1].flatMap(b => [-1, 0, 1].map(c => [a, b, c]))).filter(s => s.some(Boolean));
/* where it always stands */
const HOME = {turn: 0, up: 0, near: 1};
const turnTo = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;
/* turn: degrees round me (0: from the south, as always), up: degrees more than the slope of its distance, near: part of the distance */
export const sight = ({solid, slope, reduced, cars}) => {
	const now = {turn: 0, up: 0, near: 1},
		speed = {turn: 0, up: 0, near: 0};
	let want = HOME,
		key = "",
		wait = 0,
		/* for how long the place where it always stands has been good (s) */
		clearFor = 0,
		look = 0,
		/* so long until plan() is asked again (s) */
		ponder = 0,
		fresh = true,
		rest = true,
		through = 0,
		held = null,
		/* is all of me hidden just now */
		blind = false,
		rings = null,
		/* the circle on which the train goes (its radius, 0: no train) */
		rail = 0,
		/* where the spring draws it now; while I stand: the corners of its way to its place */
		aim = want,
		route = null;
	const was = {x: 0, z: 0};
	const lens = (tg, d, {turn, up, near}) => {
			const e = Math.min(84, slope(d) + up) * RAD,
				r = d * near;
			return [tg.x + Math.sin(turn * RAD) * Math.cos(e) * r, tg.y + Math.sin(e) * r, tg.z + Math.cos(turn * RAD) * Math.cos(e) * r];
		},
		/* room for the lens, and not where the train drives: it is 2.6 m wide and 3.5 m high */
		clear = ([x, y, z], wide) => !rail || y > 4 || Math.abs(Math.hypot(x, z) - rail) > wide,
		free = at => clear(at, 2.8) && solid.free(...at),
		open = (at, me) => clear(at, 1.9) && solid.open(...at, me),
		/* no wall at the lens, and no car of the train near it */
		safe = (at, me) => solid.open(...at, me) && (clear(at, 1.9) || !cars().some(([m]) => inside(m.position, m.rotation.y, at, 2.5))),
		/* from behind the track every train would hide me for ten seconds, unless the lens looks over it */
		behind = (me, [x, y, z]) => {
			const r = Math.hypot(me.x, me.z),
				far = Math.hypot(x, z);
			return !rail || far < rail || r > rail || 1 + ((y - 1) * (rail - 1.3 - r)) / (far - r) > 3.6 ? 0 : BEHIND;
		},
		/* how much of me is seen from there, 0 to 1; least: as soon as it must be less, never mind how much */
		seen = (me, [x, y, z], least = 0) => {
			const l = Math.hypot(x - me.x, z - me.z) || 1,
				u = (z - me.z) / l,
				w = (me.x - x) / l;
			let s = 1;
			for (const [side, h, much] of ME) {
				if (!solid.line(me.x + u * side, h, me.z + w * side, x, y, z)) s -= much;
				if (s < least) return 0;
			}
			return s;
		},
		/* what a place of the lens costs: looking down steeply most, then a wide turn, then to be near */
		price = (d, {turn, up, near}) => {
			const steep = Math.max(0, slope(d) + up - 34) / 18;
			/* beside a house a little from above: there flowers, signs and fences stand low before the lens */
			return Math.abs(up - (turn ? Math.max(0, 20.5 - slope(d)) : 0)) / 18 + steep * steep * 0.9 + Math.abs(turnTo(0, turn)) / 75 + (1 - near) * 5;
		},
		/* and a place from which I am hidden most of all: whatever the way costs, it does not stay there */
		hides = s => Math.max(0, 0.9 - s) * 11 + (s < 0.5 ? 6 : 0),
		/* how I walk, and where I am in half a second, if I go on like this: the lens sets out before the corner hides me */
		soon = {x: 0, z: 0, dx: 0, dz: 0},
		ahead = {x: 0, y: 0, z: 0},
		/* is my head or my chest seen from there */
		shown = (me, at) => solid.line(me.x, 2, me.z, ...at) || solid.line(me.x, 1.4, me.z, ...at),
		sees = (me, tg, d, q, at, least) => {
			const s = seen(me, at, least);
			if (!s || Math.hypot(soon.dx, soon.dz) < 0.3) return s;
			ahead.x = tg.x + soon.dx * SOON;
			ahead.y = tg.y;
			ahead.z = tg.z + soon.dz * SOON;
			soon.x = me.x + soon.dx * SOON;
			soon.z = me.z + soon.dz * SOON;
			const to = lens(ahead, d, q);
			/* and is there room for it */
			return Math.min(s, 0.3 + (free(to) ? 0.7 : ROOM) * seen(soon, to));
		},
		total = (me, tg, d, q) => {
			const at = lens(tg, d, q);
			return free(at) ? price(d, q) + behind(me, at) + hides(sees(me, tg, d, q, at, 0)) : 99;
		},
		/* so many degrees round me and up, and so much nearer: how many metres that is for the lens */
		metres = (d, {up, near}, turn, rise, closer) => [turn * RAD * Math.cos((slope(d) + up) * RAD) * near * d, rise * Math.max(0.35, RAD * near * d), closer * d],
		/* out of a wall by the shortest way: to the side, up, or nearer. False: none within 6 m */
		slide = (me, tg, d, q) => {
			const {turn, up, near} = q,
				a = metres(d, q, 1, 0, 0);
			for (const l of [0, 0.1, 0.2, 0.3, 0.45, 0.6, 0.8, 1, 1.3, 1.7, 2.2, 3, 4, 5, 6])
				for (const [x, y, z] of STEPS) {
					if (y < 0) continue;
					const s = l / Math.hypot(x, y, z);
					Object.assign(q, {turn: turn + (x * s) / a[0], up: up + (y * s) / (near * d * RAD), near: near + (z * s) / d});
					if (q.near <= 1 && q.near * d >= 1.5 && slope(d) + q.up <= 45 && open(lens(tg, d, q), me)) return true;
				}
			Object.assign(q, {turn, up, near});
			return false;
		},
		/* once round me, to the one side and to the other, 15 degrees at a time: what the walls and the places from which I am hidden cost on the way there */
		survey = (me, tg, d) => {
			const up = Math.max(4, now.up);
			return [1, -1].map(side => {
				const sum = [0, 0];
				for (let i = 1; i < 24; i++) {
					const turn = now.turn + side * i * 15,
						at = lens(tg, d, {turn, up, near: 1});
					sum.push(sum[i] + (open(at, me) || open(lens(tg, d, {turn, up, near: now.near}), me) ? 0 : 0.4) + (shown(me, at) ? 0 : DARK));
				}
				return sum;
			});
		},
		/* from here to there by the better side */
		way = q => {
			if (!rings) return 0;
			const a = turnTo(now.turn, q.turn),
				side = a < 0 ? 1 : 0,
				l = Math.abs(a),
				one = (l, sum) => (was.still ? l / 40 : Math.min(2.5, l / 75)) + sum[Math.min(24, Math.ceil(l / 15 - 0.01))];
			return Math.min(one(l, rings[side]), one(360 - l, rings[1 - side]));
		},
		choose = (me, tg, d) => {
			let best = want,
				least = Infinity;
			for (let i = 0; i < 24; i++) {
				const turn = (i % 2 ? 1 : -1) * ((i + 1) >> 1) * 15;
				for (const up of UPS)
					for (const near of NEARS) {
						if (d * near < 4 || slope(d) + up > 45) continue;
						const q = {turn, up, near};
						/* the way there counts too, and more when I stand: of two good places the one close by, and not through a house or behind it */
						let cost = price(d, q) + (fresh ? 0 : way(q) + Math.abs(up - now.up) / 30 + Math.abs(near - now.near) * 0.6);
						if (cost >= least) continue;
						const at = lens(tg, d, q);
						if (!free(at) || (cost += behind(me, at)) >= least) continue;
						cost += hides(sees(me, tg, d, q, at, 0.9 - (least - cost) / 11));
						if (cost >= least) continue;
						least = cost;
						best = q;
					}
			}
			return best;
		};
	/* how far it is from one place of the lens to another (m, rather too much than too little), and the place a part of the way between them */
	const far = (d, a, b) => Math.hypot(...metres(d, a.near > b.near ? a : b, turnTo(a.turn, b.turn), b.up - a.up, (b.near - a.near) * CLOSE)),
		mix = (a, b, t) => ({turn: a.turn + turnTo(a.turn, b.turn) * t, up: a.up + (b.up - a.up) * t, near: a.near + (b.near - a.near) * t}),
		/* so much of the straight way from a to b I am hidden, and of a way with corners (m) */
		dark = (me, tg, d, a, b) => {
			const l = far(d, a, b),
				n = Math.ceil(l / 2);
			let s = 0;
			for (let i = 1; i <= n; i++) if (!shown(me, lens(tg, d, mix(a, b, i / n)))) s += l / n;
			return s;
		},
		along = (me, tg, d, l) => l.reduce((s, q, i) => (i ? s + dark(me, tg, d, l[i - 1], q) : 0), 0),
		/* can the lens leave out the corners of this way, without hiding me for longer */
		cuts = (me, tg, d, l) => passes(me, tg, d, l[0], l.at(-1)) && dark(me, tg, d, l[0], l.at(-1)) <= along(me, tg, d, l) + 1,
		/* is there room for the lens all the way straight from a to b. If it stands on the track just now, it may leave it */
		passes = (me, tg, d, a, b) => {
			const l = far(d, a, b),
				n = Math.ceil(l / 0.35);
			for (let i = 1; i <= n; i++) {
				const at = lens(tg, d, mix(a, b, i / n));
				if (!(a === now && (i / n) * l < 4 ? safe : open)(at, me)) return false;
			}
			return true;
		},
		/* the shortest way for the lens from where it is to a place: straight on, or round whatever stands between, from place to place as choose() knows them, and rather where I am seen. null: there is none */
		find = (me, tg, d, to) => {
			if (passes(me, tg, d, now, to) && !dark(me, tg, d, now, to)) return [now, to];
			let row = 0;
			const near = NEARS.filter(n => n * d > 1.5),
				ups = UPS.filter(u => slope(d) + u <= 45),
				T = 24,
				U = ups.length,
				R = near.length,
				id = (t, u, r) => (((t + T) % T) * U + u) * R + r,
				place = i => ({turn: turnTo(0, Math.floor(i / U / R) * 15), up: ups[Math.floor(i / R) % U], near: near[i % R]}),
				cost = new Float32Array(T * U * R).fill(Infinity),
				from = new Int16Array(T * U * R).fill(-1),
				/* what waits, in steps of 25 cm: the way so far and the straight line from there to the end */
				queue = [],
				end = lens(tg, d, want),
				put = (i, c, f) => {
					if (c >= cost[i]) return;
					cost[i] = c;
					from[i] = f;
					(queue[Math.max(row, Math.floor((c + Math.hypot(...lens(tg, d, place(i)).map((v, k) => v - end[k]))) * 4))] ??= []).push(i);
				},
				goal = id(Math.round(want.turn / 15), ups.indexOf(want.up), near.indexOf(want.near)),
				done = new Uint8Array(T * U * R),
				/* a metre on which I am hidden counts more: 0 not asked yet */
				long = new Uint8Array(T * U * R),
				hard = (i, q) => (long[i] ||= shown(me, lens(tg, d, q)) ? 1 : HIDDEN),
				t0 = Math.round(now.turn / 15),
				/* between two houses it first comes straight nearer */
				doors = [now, ...near.filter(n => n < now.near).map(n => ({...now, near: n}))].filter((q, i) => !i || passes(me, tg, d, now, q));
			for (let t = t0 - 2; t <= t0 + 2; t++)
				for (let u = 0; u < U; u++)
					for (let r = 0; r < R; r++) {
						const i = id(t, u, r),
							q = place(i);
						doors.forEach((a, n) => {
							const l = far(d, a, q);
							if (l < 5 && passes(me, tg, d, a, q)) put(i, l * hard(i, q) + far(d, now, a), -1 - n);
						});
					}
			for (; row < queue.length && !done[goal]; row++)
				for (const i of queue[row] || []) {
					if (done[i]) continue;
					done[i] = 1;
					const t = Math.floor(i / U / R),
						u = Math.floor(i / R) % U,
						r = i % R,
						q = place(i);
					for (const [a, b, e] of STEPS) {
						if (u + b < 0 || u + b >= U || r + e < 0 || r + e >= R) continue;
						const k = id(t + a, u + b, r + e),
							p = place(k),
							l = cost[i] + far(d, q, p) * hard(k, p);
						if (!done[k] && l < cost[k] && passes(me, tg, d, q, p)) put(k, l, i);
					}
				}
			if (!done[goal]) return null;
			const way = [];
			let i = goal;
			for (; i >= 0; i = from[i]) way.unshift(place(i));
			if (i < -1) way.unshift(doors[-1 - i]);
			way.unshift(now);
			if (to !== want) way.push(to);
			/* without the corners it does not need */
			const out = [now];
			for (let i = 0; i < way.length - 1; ) {
				let k = way.length - 1;
				while (k > i + 1 && !cuts(me, tg, d, way.slice(i, k + 1))) k--;
				out.push(way[(i = k)]);
			}
			return out;
		};
	/* a spring that never swings over, with a highest speed; true while it is on its way */
	const glide = (p, v, dt, d, to) => {
		let moves = false;
		for (const [w, top, rest] of SPRING) {
			const near = w === "near",
				/* from far away the same turn is a longer way: never more than so many metres a second. Nearer and further go by parts of the distance */
				most = w === "turn" ? Math.min(top, SWEEP[blind ? 1 : 0] / RAD / (d * p.near)) : w === "up" && v.up < 0 ? SINK[was.still ? 0 : 1] : top,
				way = w === "turn" ? turnTo(p.turn, to.turn) : near ? Math.log(to.near / p.near) : to[w] - p[w];
			if (Math.abs(way) < rest && Math.abs(v[w]) < rest * 4) {
				p[w] = to[w];
				v[w] = 0;
				continue;
			}
			v[w] = Math.max(-most, Math.min(most, v[w] + (30 * way - 11 * v[w]) * dt));
			if (near) p.near = Math.min(1, p.near * Math.exp(v.near * dt));
			else p[w] += v[w] * dt;
			moves = true;
		}
		return moves;
	};
	/* where the spring should draw the lens while I walk: of all the places round it the one that brings it best through the next second. No wall comes near it, I am seen, it comes no nearer than
	   it must, and it goes towards the place it should have */
	const plan = (me, tg, d) => {
		const mes = [],
			tgs = [],
			fast = Math.hypot(soon.dx, soon.dz) > 0.3;
		for (let i = 1; i <= FORE; i++) {
			const t = i * STEP,
				l = mes.at(-1) || me,
				/* as far as I can go: not into a wall */
				go = fast && solid.line(me.x, 1, me.z, me.x + soon.dx * (t + 0.05), 1, me.z + soon.dz * (t + 0.05));
			mes.push(go ? {x: me.x + soon.dx * t, z: me.z + soon.dz * t} : l);
			tgs.push({x: tg.x + mes[i - 1].x - me.x, y: tg.y, z: tg.z + mes[i - 1].z - me.z});
		}
		const base = now.turn + speed.turn * 0.12;
		let best = aim,
			least = Infinity;
		const cost = to => {
			let c = Math.abs(turnTo(to.turn, want.turn)) / 60 + Math.abs(to.up - want.up) / 30 + Math.abs(Math.log(to.near / want.near)) * 1.5;
			if (to !== aim) c += 0.15;
			if (c >= least) return c;
			const p = {...now},
				v = {...speed};
			let low = now.near,
				high = now.up;
			for (let i = 0; i < FORE && c < least; i++) {
				glide(p, v, STEP, d, to);
				const at = lens(tgs[i], d, p);
				if (!open(at, mes[i])) c += 3 * (1.6 - i / FORE);
				else if (i % 2) {
					const m = mes[i];
					if (!solid.line(m.x, 2, m.z, ...at)) c += 0.15;
					if (!solid.line(m.x, 1.1, m.z, ...at)) c += 0.12;
				}
				if (p.near < low) low = p.near;
				if (p.up > high) high = p.up;
			}
			return c + Math.log(now.near / low) * 2 + (high - now.up) / 4;
		};
		const ask = to => {
			const c = cost(to);
			if (c < least) {
				least = c;
				best = to;
			}
		};
		ask(aim);
		ask(want);
		for (const up of RISES)
			for (const near of PARTS)
				for (const turn of TURNS) {
					const q = {turn: turnTo(0, base + turn), up: want.up + up, near};
					if (slope(d) + q.up <= 45 && near * d > 2.2) ask(q);
				}
		return best;
	};
	return {
		now,
		/* to the place it should have, without a way */
		jump: () => (fresh = true),
		/* before every picture: me {x, z}, the point it looks at, the distance it would have; on: may it move. True while it is on its way */
		step(dt, me, tg, d, on) {
			const k = on ? [me.x.toFixed(1), me.z.toFixed(1), tg.x.toFixed(1), tg.z.toFixed(1), d.toFixed(1)].join() : "";
			look -= dt;
			/* how I walk, smoothed: a corner taken on the way is not a new direction. To stand still is noticed sooner */
			if (fresh || dt <= 0) soon.dx = soon.dz = 0;
			else {
				const a = Math.min(1, dt * (me.x === was.x && me.z === was.z ? 20 : 7));
				soon.dx += (((me.x - was.x) / dt) - soon.dx) * a;
				soon.dz += (((me.z - was.z) / dt) - soon.dz) * a;
				if (Math.hypot(soon.dx, soon.dz) > 7) soon.dx = soon.dz = 0;
			}
			was.x = me.x;
			was.z = me.z;
			const line = cars?.(),
				c = line?.[0]?.[0].position;
			rail = c ? Math.hypot(c.x, c.z) : 0;
			blind = on && !fresh && !shown(me, lens(tg, d, now));
			if (!on) {
				want = HOME;
				wait = 0;
			} else if (fresh || ((k !== key || wait > 0) && look <= 0)) {
				look = 0.1;
				key = k;
				rings = fresh ? null : survey(me, tg, d);
				const had = total(me, tg, d, want) + way(want),
					/* as it always stands, and all of me is seen: nothing to look for */
					next = had < 0.05 ? want : choose(me, tg, d),
					gain = had - total(me, tg, d, next) - way(next);
				/* at once when I am hidden; otherwise when it has been better for a moment, a shorter one while I stand: between two houses it would nod */
				if (gain > 0.3 && !fresh && gain < 4) wait += 0.1;
				else wait = 0;
				if (fresh || gain >= 4 || (blind && gain > 0.3) || wait > (was.still ? 0.15 : 0.65)) {
					want = next;
					wait = 0;
				}
				/* and while I walk in the open it comes back to where it always stands */
				clearFor = total(me, tg, d, HOME) < 0.05 && way(HOME) < 2.6 ? clearFor + 0.1 : 0;
				if (clearFor > 1.5) want = HOME;
			}
			const cut = fresh || reduced,
				/* at rest no picture is drawn, so the first one after it would count as a long time and the lens would jump */
				h = Math.min(dt, rest ? 0.02 : 0.1);
			fresh = false;
			const still = on && !cut && k === was.k && Math.hypot(soon.dx, soon.dz) < 0.3;
			was.k = k;
			/* and one more look for the best place, now that I go nowhere */
			if (still && !was.still) key = "";
			was.still = still;
			/* no picture is asked for while nothing moves: until it knows that I stand, and has looked for the best place from here, it is not at rest */
			let moves = on && (wait > 0 || k !== key || !(still || cut));
			if (cut || !on) {
				aim = want;
				route = null;
			} else if (still) {
				/* while I stand: to its place by the shortest way on which I am seen. It looks for that once, and then always goes for the furthest corner it can reach straight on */
				if (route?.to !== want) {
					route = find(me, tg, d, want);
					/* there is none at all: a cut */
					if (!route) {
						route = [want];
						Object.assign(now, want);
						Object.assign(speed, {turn: 0, up: 0, near: 0});
					}
					route.to = want;
				}
				while (route.length > 1 && cuts(me, tg, d, [now, route[0], route[1]])) route.shift();
				const [corner, more] = route,
					l = far(d, now, corner);
				/* a corner is no place to slow down at: it goes as if its aim lay further on */
				aim = more && l > 1 && l < CARRY ? mix(now, corner, CARRY / l) : corner;
			} else {
				route = null;
				if ((ponder -= dt) <= 0) {
					ponder = STEP / 2;
					aim = plan(me, tg, d);
				}
			}
			if (cut) {
				Object.assign(now, want);
				Object.assign(speed, {turn: 0, up: 0, near: 0});
			} else moves = glide(now, speed, h, d, aim) || moves || route?.length > 1;
			if (on && !safe(lens(tg, d, now), me)) {
				/* a wall all the same: it slides along it. No room on this side at all: a cut to the best place */
				if (!slide(me, tg, d, now)) {
					Object.assign(now, (want = aim = choose(me, tg, d)));
					Object.assign(speed, {turn: 0, up: 0, near: 0});
				}
				moves = true;
			}
			/* if the lens has to stand on the track after all: a car that touches it steps aside */
			if (rail) for (const [m] of line) m.visible = !inside(m.position, m.rotation.y, lens(tg, d, now), 0.5);
			rest = !moves;
			return moves;
		},
		at: (tg, d) => lens(tg, d, now),
		/* how far I have to turn to look into the lens */
		facing: ry => turnTo(ry / RAD, 180 + now.turn) * RAD,
		/* the side from which the lens looks while a key or the stick points to [x, z]. It may go round me while I walk: whoever goes on holding goes on in the same direction; a new press, or another
		   direction, is meant as the screen shows it. When the lens has come to rest the way bends softly until up is up again */
		hold(x, z) {
			const to = Math.atan2(x, z),
				n = performance.now(),
				dt = held ? (n - held.n) / 1000 : 9;
			if (dt > 0.4 || Math.abs(Math.sin((to - held.to) / 2)) > 0.3) held = {to, turn: now.turn, rest: 0};
			else {
				held.rest = speed.turn ? 0 : held.rest + dt;
				if (held.rest > 0.6) held.turn += Math.max(-50 * dt, Math.min(50 * dt, turnTo(held.turn, now.turn)));
			}
			held.n = n;
			return held.turn * RAD;
		},
		/* how strongly my outline shows through what stands between the lens and me [0 to 1, it is still changing]: a house or the train */
		veil(dt, me, at) {
			const car = ([m]) => {
					if (!m.visible || Math.hypot(m.position.x - me.x, m.position.z - me.z) > 24) return false;
					for (let t = 0.02; t < 1; t += 0.03) if (inside(m.position, m.rotation.y, [me.x + (at.x - me.x) * t, 1.5 + (at.y - 1.5) * t, me.z + (at.z - me.z) * t])) return true;
					return false;
				},
				to = seen(me, [at.x, at.y, at.z]) < 0.5 || cars?.()?.some(car) ? 1 : 0;
			through = reduced ? to : Math.max(0, Math.min(1, through + Math.sign(to - through) * dt * 5));
			this.fades = through !== to;
			return through;
		}
	};
};
