/* Focusfamily — people of simple balls and tubes, only for the day on which assets/chibi.glb does not arrive: the app starts, everybody sits and walks with the same measures, poses and colours. */
import * as THREE from "three";
import {M} from "./look.js";
/* list: [geometry, colour number, move] -> one shape with the numbers the materials read at every corner */
function join(list, hair = false) {
	const pos = [],
		nor = [],
		clay = [],
		ix = [];
	for (const [g, zone = 0, x = 0, y = 0, z = 0] of list) {
		const p = g.attributes.position,
			n = g.attributes.normal,
			from = pos.length / 3;
		for (let i = 0; i < p.count; i++) {
			pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
			nor.push(n.getX(i), n.getY(i), n.getZ(i));
			if (hair) clay.push(1, 0.5, Math.max(0, Math.min(1, 0.6 - p.getY(i) * 1.4)), 0.2);
			else clay.push(1, zone / 15, 0, 0);
		}
		for (let i = 0; i < g.index.count; i++) ix.push(from + g.index.getX(i));
	}
	const out = new THREE.BufferGeometry();
	out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
	out.setAttribute("clay", new THREE.Float32BufferAttribute(clay, 4));
	return out.setIndex(ix);
}
const ball = (x, y, z, n = 16) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(x, y, z),
	tube = (list, n = 14) => new THREE.LatheGeometry(list.map(q => new THREE.Vector2(...q)), n);
export function plainParts() {
	const P = {m: M, fringe: {list: [], no: {}}},
		add = (name, g, space, more = {}) => Object.assign((P[name] = g).userData, {name, ff_space: space, ...more});
	add("head", join([[ball(0.315, 0.31, 0.3, 28), 0, 0, -0.01, 0]]), "head");
	/* a cap that leaves the face free, a fringe above the brows, the back of the head */
	const cap = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
		p = cap.attributes.position;
	for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0.1 && p.getY(i) < 0.34) p.setY(i, 0.34 + (p.getY(i) - 0.34) * 0.1);
	cap.computeVertexNormals();
	add("hair0", join([[cap.scale(0.345, 0.36, 0.345), 0, 0, 0.015, 0.012], [ball(0.32, 0.22, 0.24), 0, 0, -0.06, 0.12]], true), "head");
	add("top_hoodie", join([[tube([[0.001, 0.545], [0.135, 0.55], [0.142, 0.62], [0.125, 0.78], [0.105, 0.9], [0.05, 0.95], [0.001, 0.955]])]]), "body");
	add("hips_pants", join([[tube([[0.001, 0.44], [0.1, 0.45], [0.112, 0.52], [0.108, 0.6]])]]), "body");
	add("arm_hoodie", join([[tube([[0.001, -0.27], [0.046, -0.265], [0.05, -0.15], [0.05, -0.02], [0.03, 0.035], [0.001, 0.045]], 10)]]), "limb");
	add("leg_pants", join([[tube([[0.001, -0.285], [0.05, -0.28], [0.054, -0.14], [0.056, 0.05], [0.001, 0.07]], 10)]]), "limb");
	add("shoe_sneaker", join([[ball(0.055, 0.045, 0.1, 12), 0, 0, 0.05, -0.035], [ball(0.058, 0.018, 0.105, 12), 1, 0, 0.018, -0.035]]), "limb");
	add("hand", join([[ball(0.034, 0.04, 0.026, 10), 0, 0, -0.015, 0]]), "limb");
	add("desk_book", join([[new THREE.BoxGeometry(0.29, 0.016, 0.19), 0, 0, 0.012, 0], [new THREE.BoxGeometry(0.265, 0.014, 0.17), 1, 0, 0.018, 0]]), "limb");
	add("seat_footrest", join([[new THREE.BoxGeometry(0.32, 0.03, 0.1), 0, 0, 0.289, -0.27]]), "limb");
	return P;
}
