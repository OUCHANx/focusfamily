/* where nobody can walk. The floor as a grid of squares of GR metres: 1 = something stands there between the knee and the breast (every triangle of the furniture is laid on it, so a table that stands aslant
   takes only its own place and a long one is not left out), or a chair: whoever sits down comes to it, nobody walks through somebody who sits there. lim: half the room; chairs: [x, z]; skip: what is no furniture */
export const walkPlan = ({THREE, scene, GR, lim, chairs, skip}) => {
	const nx = Math.ceil((lim[0] + 0.5) / GR),
		nz = Math.ceil((lim[1] + 0.5) / GR),
		w = 2 * nx + 1,
		hard = new Uint8Array(w * (2 * nz + 1)),
		LOW = 0.38,
		HIGH = 1.15,
		v = new THREE.Vector3(),
		T = new Float32Array(9),
		im = new THREE.Matrix4(),
		bb = new THREE.Box3(),
		mark = (i, k) => {
			if (Math.abs(i) <= nx && Math.abs(k) <= nz) hard[(k + nz) * w + i + nx] = 1;
		},
		/* one triangle seen from above: along its three sides, and the squares inside of it */
		lay = () => {
			const ya = Math.min(T[1], T[4], T[7]),
				yb = Math.max(T[1], T[4], T[7]);
			if (yb < LOW || ya > HIGH) return;
			/* of a steep or tall piece only what lies between the two heights */
			const P = [];
			for (let a = 0; a < 3; a++) {
				const p = a * 3,
					q = ((a + 1) % 3) * 3,
					dy = T[q + 1] - T[p + 1],
					at = y => (y - T[p + 1]) / dy,
					cut = Math.abs(dy) < 1e-6 ? null : [at(LOW), at(HIGH)].sort((a, b) => a - b),
					from = cut ? Math.max(0, cut[0]) : 0,
					to = cut ? Math.min(1, cut[1]) : 1;
				if (from > to) continue;
				for (const t of [from, to])
					P.push([(T[p] + (T[q] - T[p]) * t) / GR, (T[p + 2] + (T[q + 2] - T[p + 2]) * t) / GR]);
			}
			const n = P.length;
			if (!n) return;
			for (let a = 0; a < n; a++) {
				const [x, z] = P[a],
					[x1, z1] = P[(a + 1) % n],
					steps = Math.ceil(Math.hypot(x1 - x, z1 - z) / 0.7);
				if (steps > 900) return;
				for (let s = 0; s <= steps; s++)
					mark(
						Math.round(x + ((x1 - x) * s) / (steps || 1)),
						Math.round(z + ((z1 - z) * s) / (steps || 1))
					);
			}
			const xs = P.map(q => q[0]),
				zs = P.map(q => q[1]),
				z0 = Math.max(-nz, Math.ceil(Math.min(...zs))),
				z1 = Math.min(nz, Math.floor(Math.max(...zs)));
			if (Math.max(...xs) - Math.min(...xs) < 1) return;
			for (let k = z0; k <= z1; k++) {
				let l = Infinity,
					r = -Infinity;
				for (let a = 0; a < n; a++) {
					const [x, z] = P[a],
						[x1, z1] = P[(a + 1) % n];
					if (z > k === z1 > k) continue;
					const c = x + ((x1 - x) * (k - z)) / (z1 - z);
					l = Math.min(l, c);
					r = Math.max(r, c);
				}
				for (let i = Math.max(-nx, Math.ceil(l)); i <= Math.min(nx, r); i++) mark(i, k);
			}
		},
		take = (g, m) => {
			if (!g.boundingBox) g.computeBoundingBox();
			bb.copy(g.boundingBox).applyMatrix4(m);
			if (
				bb.max.y < 0.5 ||
				bb.min.y > HIGH ||
				bb.min.x > lim[0] + 0.5 ||
				bb.max.x < -lim[0] - 0.5 ||
				bb.min.z > lim[1] + 0.5 ||
				bb.max.z < -lim[1] - 0.5
			)
				return;
			const p = g.attributes.position,
				ix = g.index,
				n = ix ? ix.count : p.count;
			for (let i = 0; i < n; i += 3) {
				for (let k = 0; k < 3; k++)
					v.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k)
						.applyMatrix4(m)
						.toArray(T, k * 3);
				lay();
			}
		};
	scene.updateMatrixWorld(true);
	scene.traverse(o => {
		/* light that falls through a window, and leaves, give way. What just now steps aside for the lens (a wall, a cart) stands there all the same */
		if (!o.isMesh || o.isSkinnedMesh || o.material?.transparent || o.userData.leaves) return;
		if (!o.geometry?.attributes?.position) return;
		for (let p = o; p; p = p.parent) if (skip(p)) return;
		if (!o.isInstancedMesh) return take(o.geometry, o.matrixWorld);
		for (let i = 0; i < o.count; i++) {
			o.getMatrixAt(i, im);
			take(o.geometry, im.premultiply(o.matrixWorld));
		}
	});
	for (const [x, z] of chairs) {
		const x0 = x / GR,
			z0 = z / GR,
			r = 0.13 / GR;
		for (let i = Math.ceil(x0 - r); i <= x0 + r; i++)
			for (let k = Math.ceil(z0 - r); k <= z0 + r; k++) if (Math.hypot(i - x0, k - z0) <= r) mark(i, k);
	}
	/* whoever walks is as wide as this */
	const body = 0.22 / GR,
		full = hard.slice();
	for (let k = -nz; k <= nz; k++)
		for (let i = -nx; i <= nx; i++)
			if (hard[(k + nz) * w + i + nx])
				for (let b = -2; b <= 2; b++)
					for (let a = -2; a <= 2; a++) {
						if (Math.hypot(a, b) > body || Math.abs(i + a) > nx || Math.abs(k + b) > nz) continue;
						full[(k + b + nz) * w + i + a + nx] = 1;
					}
	/* beyond half the room nobody walks: a piece that is joined to the rest only out there is no way out */
	for (let k = -nz; k <= nz; k++)
		for (let i = -nx; i <= nx; i++)
			if (Math.abs(i) * GR > lim[0] + GR / 2 + 1e-6 || Math.abs(k) * GR > lim[1] + GR / 2 + 1e-6)
				full[(k + nz) * w + i + nx] = 1;
	/* only one piece of floor counts, the largest: nobody stands in a corner between tables from which no way leads out */
	const no = new Int32Array(full.length);
	let best = 0,
		most = 0,
		n = 0;
	for (let c = 0; c < full.length; c++) {
		if (full[c] || no[c]) continue;
		const way = [c];
		let many = 0;
		no[c] = ++n;
		while (way.length) {
			const q = way.pop(),
				i = q % w;
			many++;
			for (const t of [i > 0 && q - 1, i < w - 1 && q + 1, q - w, q + w])
				if (t !== false && t >= 0 && t < full.length && !full[t] && !no[t]) {
					no[t] = n;
					way.push(t);
				}
		}
		if (many > most) [best, most] = [n, many];
	}
	for (let c = 0; c < full.length; c++) if (no[c] !== best) full[c] = 1;
	return {nx, nz, w, hard, full};
};

/* The floor of a study room for whoever walks in it: the furniture (walkPlan) and everybody who sits there now.
   seats: [{x, z, ry}], the place of the chair and where it looks (a person looks along -z of ry); taken(i): whether somebody else sits on seat i */
/* so far from the middle of somebody who sits nobody comes: to the side (elbows, hair, a hat), behind (the back of the chair, a bag) and in front (knees, arms). My own half is in it */
const SIDE = 0.64,
	BACK = 0.58,
	FRONT = 0.68,
	/* a square that is furniture, not only too near to somebody */
	THING = 1e4;
export const roomFloor = ({walk, GR, lim, seats, taken}) => {
	let plan = null,
		cols = null,
		who = [],
		/* for each square: 0 = free, else how many squares it is to a free one */
		deep = null;
	const planOf = () => (plan ||= walk()),
		look = () => {
			let same = !!deep;
			for (let i = 0; i < seats.length; i++) {
				const t = !!taken(i);
				if (who[i] !== t) same = false;
				who[i] = t;
			}
			if (same) return deep;
			const {nx, nz, w, full} = planOf(),
				step = [-1, 1, -w, w];
			deep = new Uint16Array(full.length);
			for (let c = 0; c < full.length; c++) if (full[c]) deep[c] = THING;
			const near = [];
			seats.forEach((s, n) => {
				if (!who[n]) return;
				const sn = Math.sin(s.ry),
					cs = Math.cos(s.ry),
					i0 = Math.round(s.x / GR),
					k0 = Math.round(s.z / GR);
				for (let k = Math.max(-nz, k0 - 8); k <= Math.min(nz, k0 + 8); k++)
					for (let i = Math.max(-nx, i0 - 8); i <= Math.min(nx, i0 + 8); i++) {
						const dx = i * GR - s.x,
							dz = k * GR - s.z,
							a = dx * cs - dz * sn,
							b = dx * sn + dz * cs,
							c = (k + nz) * w + i + nx;
						if (deep[c] || Math.hypot(a / SIDE, b / (b > 0 ? BACK : FRONT)) >= 1) continue;
						deep[c] = 1;
						near.push(c);
					}
			});
			if (!near.length) return deep;
			/* who is shut in between people who sit has to get out past them: only the largest free piece counts here too */
			const no = new Int32Array(deep.length);
			let best = 0,
				most = 0,
				n = 0;
			for (let c = 0; c < deep.length; c++) {
				if (deep[c] || no[c]) continue;
				const way = [c];
				no[c] = ++n;
				for (const q of way)
					for (const s of step) {
						const t = q + s;
						if (deep[t] !== 0 || no[t] || (s === -1 && !(q % w)) || (s === 1 && !(t % w))) continue;
						no[t] = n;
						way.push(t);
					}
				if (way.length > most) [best, most] = [n, way.length];
			}
			/* and how far it is from everywhere to there: first over the floor, then out of the furniture */
			const way = [];
			const all = deep.slice();
			for (let c = 0; c < all.length; c++) {
				deep[c] = no[c] === best ? 0 : 65535;
				if (!deep[c]) way.push(c);
			}
			for (const q of way)
				for (const s of step) {
					const t = q + s;
					if (deep[t] !== 65535 || all[t] >= THING || (s === -1 && !(q % w)) || (s === 1 && !(t % w))) continue;
					deep[t] = deep[q] + 1;
					way.push(t);
				}
			for (let c = 0; c < all.length; c++) if (deep[c] === 65535) deep[c] = THING;
			return deep;
		},
		/* after look() */
		deepAt = (x, z) => {
			if (Math.abs(x) > lim[0] + 1e-6 || Math.abs(z) > lim[1] + 1e-6) return THING;
			const {nx, nz, w} = plan;
			return deep[(Math.round(z / GR) + nz) * w + Math.round(x / GR) + nx];
		},
		at = (x, z) => (look(), deepAt(x, z)),
		/* the free square next to a place, as [x, z] */
		next = (x, z) => {
			const d = look(),
				{nx, nz, w} = plan;
			let to = null,
				min = Infinity;
			for (let c = 0; c < d.length; c++) {
				if (d[c]) continue;
				const X = ((c % w) - nx) * GR,
					Z = (Math.floor(c / w) - nz) * GR,
					m = Math.hypot(X - x, Z - z);
				if (m < min && !deepAt(X, Z)) [min, to] = [m, [X, Z]];
			}
			return to || [x, z];
		},
		/* nothing in the way on the straight line */
		clear = (a, b) => {
			const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (GR / 3));
			for (let i = 0; i <= n; i++)
				if (deepAt(a[0] + ((b[0] - a[0]) * i) / (n || 1), a[1] + ((b[1] - a[1]) * i) / (n || 1))) return false;
			return true;
		};
	return {
		plan: planOf,
		at,
		next,
		/* may I go on from a to b? Out of a place that is no longer free, because somebody has sat down there, every step that does not lead deeper in. led: on the way that `way` has found */
		pass(a, b, led) {
			const to = at(...b);
			if (!to) return true;
			const from = at(...a);
			return !!from && (led ? to < THING || from >= THING : to <= from);
		},
		/* the corners of the way round tables and people from a to b; when b is not free, to the free place next to it */
		way(a, b) {
			const end = at(...b) ? next(...b) : b,
				from = at(...a) ? next(...a) : a,
				head = from === a ? [] : [from];
			if (clear(from, end)) return [...head, end];
			const d = look(),
				{nx, nz, w} = plan,
				sq = p => (Math.round(p[1] / GR) + nz) * w + Math.round(p[0] / GR) + nx,
				mid = c => [((c % w) - nx) * GR, (Math.floor(c / w) - nz) * GR],
				/* from the end back to me: then every square knows the next one */
				far = new Float32Array(d.length).fill(Infinity),
				on = new Int32Array(d.length).fill(-1),
				rows = [[sq(end)]],
				goal = sq(from);
			far[sq(end)] = 0;
			/* in order of the distance, in tenths of a square */
			for (let r = 0; r < rows.length && far[goal] === Infinity; r++)
				for (const q of rows[r] || []) {
					if (Math.round(far[q] * 10) !== r) continue;
					for (const [t, l] of round(q, w, d)) {
						const m = far[q] + l;
						if (m >= far[t] - 1e-4) continue;
						far[t] = m;
						on[t] = q;
						(rows[Math.round(m * 10)] ||= []).push(t);
					}
				}
			if (far[goal] === Infinity) return [...head, end];
			const line = [from];
			for (let c = on[goal]; c >= 0; c = on[c]) line.push(mid(c));
			line.push(end);
			/* only the corners: as far ahead as the straight line is free */
			const out = head;
			for (let i = 0; i < line.length - 1; ) {
				let j = i + 1;
				while (j + 1 < line.length && clear(line[i], line[j + 1])) j++;
				out.push(line[j]);
				i = j;
			}
			return out;
		},
		/* how long that way is */
		long: (a, way) => way.reduce((l, b, i) => l + Math.hypot(b[0] - (way[i - 1] || a)[0], b[1] - (way[i - 1] || a)[1]), 0),
		/* the furniture as boxes, a row of squares each */
		furn() {
			if (cols) return cols;
			const {nx, nz, w, hard} = planOf();
			cols = [];
			for (let k = -nz; k <= nz; k++)
				for (let i = -nx, from = null; i <= nx + 1; i++) {
					const on = i <= nx && hard[(k + nz) * w + i + nx];
					if (on && from == null) from = i;
					if (on || from == null) continue;
					cols.push({x0: (from - 0.5) * GR, x1: (i - 0.5) * GR, z0: (k - 0.5) * GR, z1: (k + 0.5) * GR});
					from = null;
				}
			return cols;
		}
	};
};
/* the free squares around one with how far they are; aslant only where both beside it are free */
function round(q, w, d) {
	const out = [],
		i = q % w,
		ok = (a, b) => i + a >= 0 && i + a < w && q + b * w >= 0 && q + b * w < d.length && !d[q + b * w + a];
	for (let b = -1; b <= 1; b++)
		for (let a = -1; a <= 1; a++)
			if ((a || b) && ok(a, b) && (!a || !b || (ok(a, 0) && ok(0, b)))) out.push([q + b * w + a, a && b ? 1.4 : 1]);
	return out;
}
