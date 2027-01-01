/* Where the camera goes when something hides my own figure: in a room over the shelves (the town has js/sight.js). Which seat a finger means. And the list of the pictures of a seat. Only reckoning: js/app/scene3d.js moves the camera. */
/* In a room the camera keeps its side: where a partition or a shelf hides me from it, it looks down from higher up, and comes back when I can be seen again.
   ray: a Raycaster, solids(): what can hide me, W: me. The answer is called before every picture with the seconds since the last one */
export const overTop = (THREE, {camera, controls, ray, solids, W}) => {
	let high = 0,
		highTo = 0,
		lookT = 0,
		freeT = 0;
	return dt => {
		const q = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)),
			low = q.phi + high,
			from = h => new THREE.Vector3().setFromSpherical(q.clone().set(q.radius, low - h, q.theta)).add(controls.target),
			seen = h => {
				const at = from(h),
					wx = Math.cos(q.theta),
					wz = -Math.sin(q.theta);
				/* most of me, not one point that looks through a gap between two rows of books */
				return (
					[
						[0, 1.3],
						[-0.2, 1.25],
						[0.2, 1.25],
						[0, 0.85]
					].filter(([dx, y]) => {
						const v = new THREE.Vector3(W.x + wx * dx, y, W.z + wz * dx).sub(at);
						ray.near = 0;
						ray.far = v.length() - 0.3;
						ray.set(at, v.normalize());
						return !ray.intersectObjects(solids(), false).some(({object: p}) => {
							while (p?.visible) p = p.parent;
							return !p;
						});
					}).length > 2
				);
			};
		lookT -= dt;
		if (lookT <= 0) {
			lookT = 0.2;
			const most = low - controls.minPolarAngle - 0.02;
			let want = 0;
			while (want < most && !seen(want)) want = Math.min(most, want + 0.1);
			/* up at once, down only when it has been free for a moment: between two shelves it would nod */
			freeT = want < highTo ? freeT + 0.2 : 0;
			if (want > highTo || freeT > 0.9) {
				highTo = Math.max(0, want);
				freeT = 0;
			}
		}
		if (high === highTo) return;
		high = Math.abs(highTo - high) < 0.01 ? highTo : high + (highTo - high) * Math.min(1, dt * 5);
		camera.position.copy(from(high));
	};
};
/* Which seat of a room a finger means. kind(i): "free" a chair one can take, "person" somebody who can be seen there, "" neither; sink: how much lower everything is;
   chairs: the meshes of all chairs, userData.seat[k] = whose chair number k is */
export const finger = (THREE, {camera, ray, seats, sink, chairZ, hips, chairs, kind}) => {
	const p = new THREE.Vector3(),
		/* a place of the seat in the room: so far behind its middle, so high */
		spot = (s, z, y) => [s.x + z * Math.sin(s.ry), y - sink, s.z + z * Math.cos(s.ry)],
		ball = new THREE.Sphere(),
		/* where something lies on the glass, in points; null: behind the lens */
		glass = (s, z, y, w, h) => {
			p.set(...spot(s, z, y)).project(camera);
			return p.z > 1 ? null : [((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h];
		},
		/* from a point to the line a-b */
		off = (x, y, a, b) => {
			if (!a || !b) return Infinity;
			const dx = b[0] - a[0],
				dy = b[1] - a[1],
				t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
			return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
		};
	return {
		/* first what lies under the finger, the nearest to the lens: a chair by its shape, somebody by head and body as large as they are. A ball with room to spare would take the taps meant for the chair next to it.
		   Then, because a finger is wider than a chair seen from above, what lies nearest to it on the glass, up to `reach` points away. v: the place on the glass (-1 to 1), width and height of the picture,
		   choosing: whether I look for a chair now. Last the names (children of `names`), which are only 30 points high: 7 points above and below count too. The answer is the number of the seat, or -1 */
		at(v, {left, top: up, width: w, height: h}, reach, choosing, names) {
			const hit = ray.intersectObjects(chairs, false)[0];
			let to = hit ? (hit.object.userData.seat[hit.instanceId] ?? -1) : -1,
				way = hit?.distance ?? Infinity,
				body = false;
			seats.forEach((s, i) => {
				if (kind(i) !== "person") return;
				for (const [y, r] of [
					[1.25, 0.25],
					[0.8, 0.21]
				]) {
					ball.center.set(...spot(s, hips(s) - 0.12, y));
					ball.radius = r;
					const d = ray.ray.intersectSphere(ball, p) ? p.distanceTo(ray.ray.origin) : Infinity;
					if (d < way) [way, to, body] = [d, i, true];
				}
			});
			/* the chair under somebody is not yet somebody: where two stand back to back, the free one may be nearer */
			if (!reach || (to >= 0 && (body || kind(to) !== "person"))) return to;
			const x = ((v.x + 1) / 2) * w,
				y = ((1 - v.y) / 2) * h;
			seats.forEach((s, i) => {
				const k = kind(i);
				if (!k || (k === "free" && !choosing)) return;
				const z = k === "free" ? chairZ(s) : hips(s) - 0.12,
					[low, top] = k === "free" ? [0.45, 0.8] : [0.6, 1.3],
					d = off(x, y, glass(s, z, low, w, h), glass(s, z, top, w, h));
				if (d < reach) [reach, to] = [d, i];
			});
			if (to >= 0) return to;
			const b = [...names.children].find(b => {
				const r = b.getBoundingClientRect(),
					dx = x + left - r.left,
					dy = y + up - r.top;
				return r.width && b.style.visibility !== "hidden" && /^s:/.test(b.dataset.act) && dx > -7 && dx < r.width + 7 && dy > -7 && dy < r.height + 7;
			});
			return b ? +b.dataset.act.slice(2) : -1;
		},
		/* where the free chairs lie on a picture of w by h points, for the names: they keep off */
		boxes: (w, h) =>
			seats.flatMap((s, i) => {
				const q = kind(i) === "free" && glass(s, chairZ(s), 0.55, w, h);
				if (!q) return [];
				const r = Math.max(9, (0.36 * h) / (2 * camera.position.distanceTo(p.set(...spot(s, 0, 0.55))) * Math.tan((camera.fov * Math.PI) / 360)));
				return [{l: q[0] - r, r: q[0] + r, t: q[1] - r, b: q[1] + r}];
			})
	};
};
/* the single ones of a shape that is drawn many times (partitions, lamps of a string), as far as they are small: [mesh, number, its box, how near to the lens it may come].
   o.userData.lens: true, or that distance */
export const ones = (THREE, o, near) => {
	const list = [],
		at = new THREE.Matrix4(),
		size = new THREE.Vector3();
	if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
	for (let i = 0; i < o.count; i++) {
		o.getMatrixAt(i, at);
		const b = o.geometry.boundingBox.clone().applyMatrix4(at).applyMatrix4(o.matrixWorld);
		if (Math.max(...b.getSize(size).toArray()) <= 2.6) list.push([o, i, b, o.userData.lens === true ? near : o.userData.lens]);
	}
	return list;
};
/* the small set 自動 chooses from: [kind, how much I like it, lens, aim] in seat space, each also mirrored. The picture of the app is my face from the front, a little from
   my left and hardly from above, so that both eyes, the pencil and both hands can be seen, bent over the book: it wins wherever the sight across the table is free, also
   over a place with more people behind me. Then a third to the side, then from the side; from behind only where nothing else is left */
export const LOOKS = [
	["front", 17.5, [0.45, 1.5, -1.93], [0, 1.03, -0.12]],
	["front", 14, [0.88, 1.53, -1.78], [0, 1.03, -0.12]],
	["front", 13.7, [1.12, 1.55, -1.62], [0, 1.03, -0.12]],
	["front", 13.5, [0.58, 1.52, -1.88], [0, 1.03, -0.12]],
	["front", 13, [0.95, 1.72, -1.72], [0, 1.02, -0.12]],
	["front", 12.6, [1.4, 1.55, -1.36], [0, 1.03, -0.12]],
	["front", 12, [0.6, 1.85, -1.75], [0, 1.02, -0.12]],
	["front", 11.5, [1.1, 1.95, -1.5], [0, 1.02, -0.12]],
	["front", 11.2, [1.68, 1.58, -0.95], [0, 1.03, -0.14]],
	["front", 9.5, [0.55, 2.2, -1.5], [0, 1, -0.12]],
	["front", 9, [1.3, 2.1, -0.95], [0, 1, -0.16]],
	/* before a window there is no room for more: near, over the corner of the table */
	["front", 8.6, [1, 1.8, -0.85], [0, 1.02, -0.06]],
	["front", 8, [1.78, 1.65, -0.45], [0, 1, -0.2]],
	["front", 7.6, [1.75, 1.7, 0.05], [0, 1, -0.2]],
	["front", 6, [1.3, 2.15, 0], [0, 0.98, -0.24]],
	["shoulder", 5, [1.6, 1.95, 0.75], [-0.05, 0.98, -0.25]],
	["shoulder", 4, [1.15, 2.45, 0.7], [-0.05, 0.95, -0.3]],
	["wide", 2, [2.3, 1.9, -2.6], [-0.2, 0.95, 0.2]],
	["wide", 0, [2.5, 2.6, 3.1], [-0.15, 0.95, -0.45]],
	["shoulder", 0, [1.6, 2.75, 1.7], [-0.12, 0.85, -0.6]],
	/* a table for two: over my head to the person across, who is not as near as from my own eyes */
	["shoulder", 0, [0.95, 2.6, 1.05], [-0.1, 0.9, -0.95]],
	["shoulder", 0, [0.9, 3.5, 0.5], [-0.05, 0.95, -0.7]],
	["shoulder", 0, [0.4, 3.1, 1.05], [-0.05, 0.9, -0.9]]
].flatMap(([k, like, c, t]) => [
	{k, like, c, t},
	/* from my left thumb and pencil can be seen, from my right only the back of the hand that writes */
	{k, like: like + (k === "front" ? 0.6 : 0), c: [-c[0], c[1], c[2]], t: [-t[0], t[1], t[2]]}
]);
/* other angles once seated, framed like a thumbnail: [camera, look-at] in seat space (x right, z back) */
export const SHOTS = {
	shoulder: [
		[1.6, 2.75, 1.7],
		[-0.12, 0.85, -0.6]
	],
	front: [
		[0.62, 1.55, -1.9],
		[0, 1.03, -0.12]
	],
	wide: [
		[-2.5, 2.6, 3.1],
		[0.15, 0.95, -0.45]
	]
};
/* per-room tweaks where the default shots clip walls, catch a neighbour's head or look at bright floor */
export const ROOM_SHOTS = {
	bloom: {
		wide: [
			[-1.7, 1.75, 2.1],
			[0.1, 1, -0.6]
		]
	}
};
