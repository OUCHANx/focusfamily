/* The older village. It stands in when the files of the town do not come, and is only loaded then. */
/* ---- links: written by tools/fmt.mjs ---- */
export {city};
/* ---- end of links ---- */
function city(site) {
	const {
		THREE,
		mergeGeometries,
		CG,
		HQ,
		scene,
		camera,
		controls,
		glowCol,
		box,
		brass,
		ptl,
		ctex,
		wordTex,
		tone,
		poolMat,
		pools,
		openAir,
		lightRow,
		garland,
		TOWN,
		CITY,
		plainM
	} = site;
	const M = plainM;
	openAir(TOWN.fog[0], TOWN.fog[1], 0.5, 24, 52, 130);
	controls.minDistance = 7;
	controls.maxDistance = 130;
	controls.maxPolarAngle = 1.25;
	camera.far = 420;
	camera.updateProjectionMatrix();
	const picks = [],
		spots = [],
		cols = [],
		o = new THREE.Object3D();
	let r = 21;
	const rr = () => (r = (r * 16807) % 2147483647) / 2147483647;
	/* every building is a tap target and a solid box you can walk into to enter */
	const hit = (w, h, d, x, y, z, act) => {
		const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({visible: false}));
		m.position.set(x, y, z);
		m.userData.act = act;
		scene.add(m);
		picks.push(m);
		cols.push({x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, act});
	};
	const solid = (w, d, x, z) => cols.push({x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2}),
		solidC = (x, z, r0, act) => cols.push({x, z, r: r0, act});
	const glowM = (c, k) => glowCol(new THREE.MeshBasicMaterial({color: c}), k);
	const winWarm = tone(glowM("#ffcf86", 1.7), "win"),
		winDim = M("#1d2438"),
		winBlue = tone(glowM("#9fc4ff", 1.1), "win");
	const bigFrames = [];
	const plane = (w, h, mat, x, y, z, ry = 0, parent = scene) => {
		const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
		m.position.set(x, y, z);
		m.rotation.y = ry;
		parent.add(m);
		if (CITY && CG?.frame && parent === scene && (mat === winWarm || mat === winDim) && w <= 2.4 && h <= 3.2)
			bigFrames.push([x + Math.sin(ry) * 0.012, y, z + Math.cos(ry) * 0.012, w, h, ry]);
		return m;
	};
	const flat = (w, d, mat, x, z, y = 0.01) => {
		const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
		m.rotation.x = -Math.PI / 2;
		m.position.set(x, y, z);
		scene.add(m);
		return m;
	};
	/* ground, the sea to the north, dirt roads and the village square */
	const grass = M("#ffffff", {
		map: ctex(
			128,
			128,
			(g, w, h) => {
				g.fillStyle = TOWN.ground;
				g.fillRect(0, 0, w, h);
				let q = 7;
				const qq = () => (q = (q * 16807) % 2147483647) / 2147483647;
				for (let k = 0; k < 700; k++) {
					g.fillStyle = qq() < 0.5 ? TOWN.ground2 : TOWN.ground3;
					g.fillRect(qq() * w, qq() * h, 2, 3);
				}
			},
			40,
			26
		),
		roughness: 1
	});
	flat(240, 130, grass, 0, 19, 0);
	const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 200), M(TOWN.sea));
	sea.rotation.x = -Math.PI / 2;
	sea.position.set(0, -0.25, -146);
	scene.add(sea);
	for (let k = 0; k < 80; k++)
		flat(2 + rr() * 6, 0.12, glowM("#ffd9a0", 0.7), -60 + rr() * 120, -48 - rr() * 40, -0.2);
	box(240, 0.5, 1.2, M("#8a8070", {roughness: 1}), 0, -0.05, -46.3);
	{
		const cape = new THREE.Mesh(new THREE.CircleGeometry(8, 32), grass);
		cape.rotation.x = -Math.PI / 2;
		cape.position.set(22, 0.005, -50);
		scene.add(cape);
		const rim = new THREE.Mesh(
			new THREE.CylinderGeometry(8, 8.6, 0.6, 32, 1, true),
			M("#8a8070", {side: THREE.DoubleSide})
		);
		rim.position.set(22, -0.2, -50);
		scene.add(rim);
	}
	const road = M(TOWN.road, {roughness: 1}),
		edge = M(TOWN.roadEdge, {roughness: 1});
	flat(110, 4.4, edge, 0, 4, 0.012);
	flat(110, 3.6, road, 0, 4, 0.02);
	flat(4.4, 72, edge, 0, -10, 0.012);
	flat(3.6, 72, road, 0, -10, 0.02);
	flat(3, 22, road, 20, -38, 0.02);
	{
		const pz = new THREE.Mesh(new THREE.CircleGeometry(8, 40), M("#9a8a6a", {roughness: 1}));
		pz.rotation.x = -Math.PI / 2;
		pz.position.set(0, 0.03, 4);
		scene.add(pz);
		const st = new THREE.Mesh(new THREE.RingGeometry(7.6, 8, 40), M("#7a6e58"));
		st.rotation.x = -Math.PI / 2;
		st.position.set(0, 0.04, 4);
		scene.add(st);
	}
	/* the old camphor tree in the square, with a straw rope and paper streamers */
	{
		const x = 0,
			z = 4;
		const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 5, 12), M("#5a4030", {roughness: 1}));
		tr.position.set(x, 2.5, z);
		scene.add(tr);
		for (const [dx, dy, dz, s] of [
			[0, 6.6, 0, 3.4],
			[-2.2, 5.6, 0.6, 2.4],
			[2.3, 5.8, -0.4, 2.5],
			[0.4, 5.4, 2.2, 2.2],
			[-0.4, 5.6, -2.2, 2.3],
			[0, 8.2, 0, 2.4]
		]) {
			const c = new THREE.Mesh(
				new THREE.SphereGeometry(s, 14, 10),
				M(TOWN.tree[((s * 10) | 0) % 3], {roughness: 0.9})
			);
			c.position.set(x + dx, dy, z + dz);
			scene.add(c);
		}
		const rope = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 6, 24), M("#d8c08a"));
		rope.rotation.x = Math.PI / 2;
		rope.position.set(x, 2.2, z);
		scene.add(rope);
		for (let k = 0; k < 6; k++) {
			const a = (k / 6) * Math.PI * 2;
			plane(
				0.14,
				0.35,
				M("#ffffff", {side: THREE.DoubleSide}),
				x + Math.cos(a) * 1,
				1.95,
				z + Math.sin(a) * 1,
				-a
			);
		}
		box(2.6, 0.4, 2.6, M("#8a8070"), x, 0.2, z);
		solidC(x, z, 1.9);
		const fl = [];
		for (let k = 0; k < 26; k++) {
			const a = rr() * Math.PI * 2,
				R = 3 + rr() * 4;
			fl.push([x + Math.cos(a) * R, 2 + rr() * 4, z + Math.sin(a) * R]);
		}
		lightRow(fl, "#d8ff8a", 2.6, 0.05);
	}
	/* a stone well and a notice board in the square */
	{
		const w = new THREE.Mesh(
			new THREE.CylinderGeometry(0.7, 0.75, 0.8, 16, 1, true),
			M("#8a8478", {side: THREE.DoubleSide})
		);
		w.position.set(5, 0.4, 7.5);
		scene.add(w);
		box(0.1, 1.6, 0.1, M("#5a4030"), 4.3, 1.2, 7.5);
		box(0.1, 1.6, 0.1, M("#5a4030"), 5.7, 1.2, 7.5);
		const rf = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.6, 4), M("#5a4a42"));
		rf.rotation.y = Math.PI / 4;
		rf.position.set(5, 2.2, 7.5);
		scene.add(rf);
		solidC(5, 7.5, 0.9);
	}
	/* the lighthouse out on the cape */
	{
		const x = 22,
			z = -51,
			stone = M("#e6dccb", {roughness: 0.8}),
			band = M("#a5453a");
		const add = (geo, mat, y) => {
			const m = new THREE.Mesh(geo, mat);
			m.position.set(x, y, z);
			scene.add(m);
			return m;
		};
		add(new THREE.CylinderGeometry(2.6, 2.9, 1.2, 28), M("#6b6474"), 0.6);
		add(new THREE.CylinderGeometry(1.1, 1.6, 15, 28), stone, 8.7);
		for (const y of [5.2, 10.4])
			add(new THREE.CylinderGeometry(1.42 - y * 0.026, 1.47 - y * 0.026, 0.9, 28), band, y);
		add(new THREE.CylinderGeometry(1.7, 1.7, 0.35, 28), M("#3a3442"), 16.3);
		const rail = add(new THREE.TorusGeometry(1.65, 0.04, 6, 32), brass, 16.9);
		rail.rotation.x = Math.PI / 2;
		add(new THREE.CylinderGeometry(0.9, 0.9, 1.7, 16), glowM("#ffd27a", 2.2), 17.3);
		add(new THREE.ConeGeometry(1.2, 1.5, 16), M("#3a2f3a"), 18.9);
		add(new THREE.SphereGeometry(0.18, 10, 8), brass, 19.75);
		const halo = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), poolMat({color: "#ffc46b"}));
		halo.position.set(x, 17.3, z + 1.2);
		scene.add(halo);
		ptl("#ffc27a", HQ ? 40 : 30, 0, 40, x, 17.3, z + 2);
		hit(4, 20, 4, x, 10, z, "m:light");
		solidC(x, z, 3, "m:light");
		spots.push({key: "m:light", map: "light", name: "mapLight", x, y: 21, z});
	}
	/* village houses: plaster walls, soft roofs, framed windows, rounded doors (kit from tools/blender/town.py) */
	const KIT = CG?.roof && CG.door ? CG : null,
		frames = [],
		trimM = M("#efe2cc", {roughness: 0.8}),
		doorM = M("#7a4a2e", {roughness: 0.7});
	const frameAt = (x, y, z, w, h, ry = 0) => {
		if (KIT) frames.push([x, y, z, w, h, ry]);
	};
	const kitRoof = (mat, x, y, z, w, h, d, parent = scene) => {
		const m = new THREE.Mesh(KIT.roof, mat);
		m.position.set(x, y, z);
		m.scale.set(w, h, d);
		parent.add(m);
		return m;
	};
	const tower = (x, z, w, d, h, wallC) => {
		const wl = M(
			wallC && wallC[0] === "#" && wallC.length === 7 && parseInt(wallC.slice(1, 3), 16) > 120
				? wallC
				: TOWN.walls[Math.floor(rr() * 3)],
			{roughness: 0.9}
		);
		const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wl);
		m.position.set(x, h / 2, z);
		scene.add(m);
		const sh = new THREE.Shape();
		sh.moveTo(-w / 2 - 0.4, 0);
		sh.lineTo(w / 2 + 0.4, 0);
		sh.lineTo(0, Math.min(2.2, w * 0.38));
		sh.closePath();
		const rm = M(TOWN.roofs[Math.floor(rr() * 4)], {roughness: 0.7});
		if (KIT) kitRoof(rm, x, h, z, w + 0.8, Math.min(2.2, w * 0.38), d + 0.6);
		else {
			const rf = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: d + 0.6, bevelEnabled: false}), rm);
			rf.position.set(x, h, z - d / 2 - 0.3);
			scene.add(rf);
		}
		const fl = Math.max(1, Math.floor(h / 2.6));
		for (let f = 0; f < fl; f++)
			for (let k = 0; k < Math.max(1, Math.floor(w / 1.8)); k++) {
				if (rr() < 0.35) continue;
				const wx = x - w / 2 + 0.9 + k * 1.8,
					wy = 1.4 + f * 2.6;
				plane(0.8, 0.9, rr() < 0.75 ? winWarm : winDim, wx, wy, z + d / 2 + 0.02);
				frameAt(wx, wy, z + d / 2 + 0.03, 0.8, 0.9);
			}
		solid(w, d, x, z);
		return m;
	};
	const house = (x, z, ry = 0) => {
		const g = new THREE.Group();
		g.position.set(x, 0, z);
		g.rotation.y = ry;
		scene.add(g);
		const w = 3.6 + rr() * 1.6,
			d = 3 + rr(),
			h = 2.4 + rr() * 0.6;
		box(w, h, d, M(TOWN.walls[Math.floor(rr() * 3)], {roughness: 0.9}), 0, h / 2, 0, g);
		const sh = new THREE.Shape();
		sh.moveTo(-w / 2 - 0.35, 0);
		sh.lineTo(w / 2 + 0.35, 0);
		sh.lineTo(0, 1.4);
		sh.closePath();
		const rm = M(TOWN.roofs[Math.floor(rr() * 4)], {roughness: 0.7});
		if (KIT) {
			kitRoof(rm, 0, h, 0, w + 0.7, 1.4, d + 0.5, g);
			if (rr() < 0.6) {
				const c = new THREE.Mesh(KIT.chimney, M("#b5a898", {roughness: 0.9}));
				c.position.set(w / 4, h + 0.35, -d / 5);
				c.scale.set(0.5, 1, 0.5);
				g.add(c);
			}
			const dr = new THREE.Mesh(KIT.door, doorM);
			dr.position.set(0, 0, d / 2 + 0.01);
			dr.scale.set(0.8, 0.8, 1);
			g.add(dr);
		} else {
			const rf = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: d + 0.5, bevelEnabled: false}), rm);
			rf.position.set(0, h, -d / 2 - 0.25);
			g.add(rf);
			box(0.8, 1.6, 0.05, M("#5a4030"), 0, 0.8, d / 2 + 0.03, g);
		}
		plane(0.9, 0.8, rr() < 0.8 ? winWarm : winDim, -w / 4, 1.4, d / 2 + 0.02, 0, g);
		plane(0.9, 0.8, rr() < 0.6 ? winWarm : winDim, w / 4, 1.4, d / 2 + 0.02, 0, g);
		for (const sx of [-1, 1]) {
			const v = new THREE.Vector3((sx * w) / 4, 1.4, d / 2 + 0.03).applyAxisAngle(
				new THREE.Vector3(0, 1, 0),
				ry
			);
			frameAt(x + v.x, v.y, z + v.z, 0.9, 0.8, ry);
		}
		const R = Math.max(w, d) / 2;
		solidC(x, z, R * 0.9);
	};
	const flushFrames = () => {
		if (!frames.length) return;
		const im = new THREE.InstancedMesh(KIT.window, trimM, frames.length),
			o2 = new THREE.Object3D();
		frames.forEach(([x, y, z, w, h, ry], i) => {
			o2.position.set(x, y, z);
			o2.rotation.set(0, ry, 0);
			o2.scale.set(w, h, 1);
			o2.updateMatrix();
			im.setMatrixAt(i, o2.matrix);
		});
		if (HQ) im.receiveShadow = true;
		scene.add(im);
		frames.length = 0;
	};
	for (const [x, z, ry] of [
		[-30, -6, 0],
		[-36, -14, 0.3],
		[-40, 10, 0],
		[-33, 22, -0.2],
		[-44, -2, 0.1],
		[34, 10, 0],
		[40, -4, -0.2],
		[31, 22, 0.3],
		[-22, 36, 0],
		[24, 32, 0.2],
		[-24, -38, 0],
		[36, -34, 0],
		[-38, -30, 0.2],
		[-4, 34, 0],
		[42, 28, -0.3]
	])
		house(x, z, ry);
	/* rice paddies with still water, and vegetable rows */
	const water = M("#4a6a8a", {roughness: 0.08, metalness: HQ ? 0.4 : 0}),
		rice = new THREE.InstancedMesh(new THREE.ConeGeometry(0.07, 0.45, 4), M("#7ab05a"), 1600);
	let ri = 0;
	for (const [px, pz] of [
		[-22, 26],
		[-46, 24],
		[46, 14],
		[-48, -20],
		[48, -20]
	])
		for (let a = 0; a < 2; a++)
			for (let b = 0; b < 2; b++) {
				const cx = px + (a - 0.5) * 7.4,
					cz = pz + (b - 0.5) * 5.4;
				flat(7, 5, water, cx, cz, 0.02);
				box(7.2, 0.15, 0.2, M("#6a5a40"), cx, 0.07, cz - 2.6);
				box(0.2, 0.15, 5.2, M("#6a5a40"), cx - 3.6, 0.07, cz);
				for (let i = 0; i < 10 && ri < 1600; i++)
					for (let j = 0; j < 7 && ri < 1600; j++) {
						o.rotation.set(0, 0, 0);
						o.scale.set(1, 1, 1);
						o.position.set(cx - 3 + i * 0.66, 0.22, cz - 2 + j * 0.66);
						o.updateMatrix();
						rice.setMatrixAt(ri++, o.matrix);
					}
			}
	rice.count = ri;
	scene.add(rice);
	{
		const soil = M("#5a4430", {roughness: 1}),
			veg = M("#5aa04a");
		for (const [px, pz] of [
			[-38, -4],
			[32, -14]
		])
			for (let k = 0; k < 6; k++) {
				box(6, 0.25, 0.6, soil, px, 0.12, pz + k * 1.1);
				for (let j = 0; j < 8; j++) {
					const c = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), veg);
					c.position.set(px - 2.6 + j * 0.75, 0.35, pz + k * 1.1);
					scene.add(c);
				}
			}
	}
	/* mountains all around and a forest at the foot of them */
	{
		let q = 5;
		const qq = () => (q = (q * 16807) % 2147483647) / 2147483647;
		for (let k = 0; k < 34; k++) {
			const a = (k / 34) * Math.PI * 2 + qq() * 0.1;
			if (Math.cos(a) < -0.55 && Math.abs(Math.sin(a)) < 0.6) continue;
			const R = 110 + qq() * 40,
				h = 22 + qq() * 34,
				rad = 26 + qq() * 20;
			const m = new THREE.Mesh(
				new THREE.ConeGeometry(rad, h, 7 + (k % 4)),
				M(TOWN.mount[k % 4], {roughness: 1})
			);
			m.position.set(Math.sin(a) * R, h / 2 - 2, Math.cos(a) * R * 0.75 + 12);
			m.rotation.y = qq() * 3;
			m.userData.noCast = 1;
			scene.add(m);
		}
	}
	/* utility poles with sagging wires along the main road */
	{
		const pole = M("#6a5440", {roughness: 1}),
			wire = new THREE.LineBasicMaterial({color: "#1a1a1a"});
		const ps = [];
		for (let x = -52; x <= 52; x += 13) {
			if (Math.abs(x) < 9) continue;
			ps.push([x, 1.6]);
			box(0.18, 6, 0.18, pole, x, 3, 1.6);
			box(1.4, 0.1, 0.1, pole, x, 5.6, 1.6);
			solidC(x, 1.6, 0.25);
		}
		for (let k = 0; k < ps.length - 1; k++) {
			const [a] = ps[k],
				[b] = ps[k + 1];
			if (b - a > 14) continue;
			for (const dz of [-0.6, 0.6]) {
				const pts = [];
				for (let i = 0; i <= 12; i++) {
					const t2 = i / 12;
					pts.push(new THREE.Vector3(a + (b - a) * t2, 5.62 - Math.sin(t2 * Math.PI) * 0.5, 1.6 + dz));
				}
				scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire));
			}
		}
	}
	/* Central Library: columns, pediment and a copper dome */
	{
		const x = -18,
			z = -10,
			cream = M("#d9cdb5", {roughness: 0.85}),
			fz = z + 4.2;
		box(15, 0.9, 10, M("#8d8478"), x, 0.45, z);
		for (let k = 0; k < 3; k++) box(15, 0.3, 0.6, M("#a39a8c"), x, 0.15 + k * 0.3, z + 5.3 - k * 0.6 + 1.2);
		box(13, 6, 7.2, cream, x, 3.9, z);
		for (let k = 0; k < 8; k++) {
			const c = new THREE.Mesh(CG?.column || new THREE.CylinderGeometry(0.33, 0.38, 5.4, 14), M("#efe6d4"));
			c.position.set(x - 5.6 + k * 1.6, 3.6, fz + 0.6);
			if (CG?.column) c.scale.set(0.95, 5.4, 0.95);
			scene.add(c);
		}
		box(13.6, 0.8, 1.8, cream, x, 6.7, fz + 0.3);
		{
			if (CG?.pediment) {
				const p = new THREE.Mesh(CG.pediment, cream);
				p.position.set(x, 7.1, fz + 0.2);
				p.scale.set(13.6, 2.2, 1.6);
				scene.add(p);
			} else {
				const sh = new THREE.Shape();
				sh.moveTo(-6.8, 0);
				sh.lineTo(6.8, 0);
				sh.lineTo(0, 2.2);
				sh.closePath();
				const p = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: 1.6, bevelEnabled: false}), cream);
				p.position.set(x, 7.1, fz - 0.6);
				scene.add(p);
			}
		}
		for (let k = 0; k < 7; k++) {
			plane(0.95, 2.8, winWarm, x - 5.1 + k * 1.7, 3.4, fz + 0.02);
			const a = new THREE.Mesh(new THREE.CircleGeometry(0.475, 12, 0, Math.PI), winWarm);
			a.position.set(x - 5.1 + k * 1.7, 4.8, fz + 0.02);
			scene.add(a);
		}
		for (const s of [-1, 1])
			for (let k = 0; k < 3; k++)
				plane(1, 2.2, winWarm, x + s * 6.52, 3.8, z - 2.2 + k * 2.2, (s * Math.PI) / 2);
		const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 1.6, 28), cream);
		drum.position.set(x, 8.2, z - 0.8);
		scene.add(drum);
		for (let k = 0; k < 10; k++) {
			const a = (k / 10) * Math.PI * 2;
			const w = plane(0.5, 0.9, winWarm, x + Math.sin(a) * 2.82, 8.2, z - 0.8 + Math.cos(a) * 2.82, a);
		}
		const dome = new THREE.Mesh(
			new THREE.SphereGeometry(2.8, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
			M("#4f8a7a", {roughness: 0.45, metalness: HQ ? 0.35 : 0})
		);
		dome.position.set(x, 9, z - 0.8);
		scene.add(dome);
		const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 12), glowM("#ffd27a", 1.8));
		lan.position.set(x, 12.1, z - 0.8);
		scene.add(lan);
		ptl("#ffbe7a", HQ ? 14 : 10, 0, 16, x, 3, fz + 3);
		hit(15, 12, 10, x, 5, z, "m:grand");
		spots.push({key: "m:grand", map: "grand", name: "cityLib", x, y: 13.6, z: z - 0.8});
	}
	/* school with a clock tower and a schoolyard */
	{
		const x = 18,
			z = -11,
			wall = M("#e7e2d6", {roughness: 0.85}),
			fz = z + 3.05;
		flat(20, 9, M("#6e6250", {roughness: 1}), x, z + 8, 0.015);
		for (let k = 0; k < 11; k++) box(0.08, 1.1, 0.08, M("#8a8f96"), x - 10 + k * 2, 0.55, z + 12.4);
		box(20, 0.06, 0.06, M("#8a8f96"), x, 1.05, z + 12.4);
		box(19, 7.6, 6, wall, x, 3.8, z);
		box(19.4, 0.5, 6.4, M("#b8b0a2"), x, 7.85, z);
		for (let fl = 0; fl < 3; fl++)
			for (let k = 0; k < 12; k++) {
				if (Math.abs(k - 5.5) < 1) continue;
				plane(
					1.05,
					1.25,
					(k * 7 + fl * 3) % 5 < 2 ? winWarm : winDim,
					x - 8.4 + k * 1.53,
					1.6 + fl * 2.3,
					fz + 0.02
				);
			}
		box(3.4, 12, 3.4, wall, x, 6, z + 0.4);
		box(3.8, 0.4, 3.8, M("#b8b0a2"), x, 12.2, z + 0.4);
		if (CG?.spire) {
			const roof = new THREE.Mesh(CG.spire, M("#3d4a6a", {roughness: 0.6}));
			roof.position.set(x, 12.4, z + 0.4);
			roof.scale.set(4, 2.6, 4);
			scene.add(roof);
		} else {
			const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 2.2, 4), M("#3d4a6a", {roughness: 0.6}));
			roof.position.set(x, 13.5, z + 0.4);
			roof.rotation.y = Math.PI / 4;
			scene.add(roof);
		}
		{
			const c = document.createElement("canvas");
			c.width = c.height = 128;
			const g = c.getContext("2d");
			g.fillStyle = "#fff8e8";
			g.beginPath();
			g.arc(64, 64, 60, 0, 7);
			g.fill();
			g.strokeStyle = "#3a2a20";
			g.lineWidth = 6;
			g.stroke();
			for (let k = 0; k < 12; k++) {
				const a = (k / 12) * Math.PI * 2;
				g.fillStyle = "#3a2a20";
				g.fillRect(64 + Math.sin(a) * 48 - 3, 64 - Math.cos(a) * 48 - 3, 6, 6);
			}
			g.lineWidth = 7;
			g.beginPath();
			g.moveTo(64, 64);
			g.lineTo(64 + Math.sin(-0.8) * 30, 64 - Math.cos(-0.8) * 30);
			g.moveTo(64, 64);
			g.lineTo(64, 22);
			g.stroke();
			const tx = new THREE.CanvasTexture(c);
			tx.colorSpace = THREE.SRGBColorSpace;
			const cl = new THREE.Mesh(
				new THREE.CircleGeometry(1.1, 24),
				glowCol(new THREE.MeshBasicMaterial({map: tx}), 1.3)
			);
			cl.position.set(x, 10.2, z + 2.12);
			scene.add(cl);
		}
		box(3, 0.2, 1.6, M("#b8b0a2"), x, 2.9, fz + 0.8);
		plane(1.6, 2.4, winWarm, x, 1.2, fz + 0.03);
		ptl("#ffcf9a", HQ ? 10 : 8, 0, 14, x, 3, fz + 4);
		hit(19, 13, 7, x, 6, z, "m:class");
		spots.push({key: "m:class", map: "class", name: "cityClass", x, y: 15, z: z + 0.4});
	}
	/* the little station and the night train */
	{
		const x = 0,
			z = -31,
			brick = M("#7a3f34", {roughness: 0.9});
		box(13, 5.5, 6, brick, x, 2.75, z);
		box(13.6, 0.5, 6.6, M("#3a2f3a"), x, 5.75, z);
		const ar = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24, 0, Math.PI), winWarm);
		ar.position.set(x, 3.6, z + 3.02);
		scene.add(ar);
		plane(4.4, 2.2, winWarm, x, 2.5, z + 3.02);
		for (const s of [-1, 1]) plane(1.4, 2, winWarm, x + s * 4.2, 2.6, z + 3.02);
		const rail = M("#9aa0a8", {metalness: HQ ? 0.6 : 0, roughness: 0.4});
		for (const dz of [-0.7, 0.7]) box(150, 0.12, 0.12, rail, 0, 0.18, z - 6 + dz);
		{
			const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.1, 2.2), M("#3a2a22"), 75);
			for (let k = 0; k < 75; k++) {
				o.position.set(-74 + k * 2, 0.07, z - 6);
				o.rotation.set(0, 0, 0);
				o.scale.set(1, 1, 1);
				o.updateMatrix();
				sl.setMatrixAt(k, o.matrix);
			}
			scene.add(sl);
		}
		box(30, 0.9, 3, M("#6b6474"), x, 0.45, z - 3);
		for (let k = 0; k < 4; k++) {
			const cx = x - 11 + k * 7.2;
			box(
				6.8,
				2.4,
				2.4,
				M(k ? "#1f2d63" : "#18224f", {roughness: 0.5, metalness: HQ ? 0.2 : 0}),
				cx,
				1.75,
				z - 6
			);
			const rf = new THREE.Mesh(
				new THREE.CylinderGeometry(1.2, 1.2, 6.8, 16, 1, false, 0, Math.PI),
				M("#26346f")
			);
			rf.rotation.z = Math.PI / 2;
			rf.rotation.y = 0;
			rf.position.set(cx, 2.95, z - 6);
			scene.add(rf);
			for (const s of [-1, 1]) plane(5.6, 0.7, winWarm, cx, 2.15, z - 6 + s * 1.21, s < 0 ? Math.PI : 0);
			for (let st = 0; st < 5; st++) {
				const sp = new THREE.Mesh(new THREE.CircleGeometry(0.08, 5), glowM("#fff2b0", 1.8));
				sp.position.set(cx - 2.5 + st * 1.2, 1.1, z - 4.79);
				scene.add(sp);
			}
		}
		{
			const hl = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), glowM("#fff4c8", 3));
			hl.position.set(x - 14.42, 1.6, z - 6);
			hl.rotation.y = -Math.PI / 2;
			scene.add(hl);
		}
		hit(30, 7, 12, x, 3, z - 3, "m:train");
		spots.push({key: "m:train", map: "train", name: "cityTrain", x: x - 10, y: 5.5, z: z - 3});
	}
	/* café on the corner (coming soon) */
	{
		const x = -16,
			z = 14;
		box(8, 4, 6, M("#c98a5a", {roughness: 0.85}), x, 2, z);
		box(8.4, 0.4, 6.4, M("#4a3028"), x, 4.2, z);
		for (let k = 0; k < 3; k++) plane(1.6, 1.8, winWarm, x - 2.6 + k * 2.6, 1.8, z + 3.02);
		{
			const c = document.createElement("canvas");
			c.width = 64;
			c.height = 16;
			const g = c.getContext("2d");
			for (let k = 0; k < 8; k++) {
				g.fillStyle = k % 2 ? "#f3e6cf" : "#b8443a";
				g.fillRect(k * 8, 0, 8, 16);
			}
			const tx = new THREE.CanvasTexture(c);
			tx.colorSpace = THREE.SRGBColorSpace;
			const aw = new THREE.Mesh(
				new THREE.PlaneGeometry(8, 1.6),
				M("#ffffff", {map: tx, side: THREE.DoubleSide})
			);
			aw.position.set(x, 3.1, z + 3.6);
			aw.rotation.x = -0.9;
			scene.add(aw);
		}
		for (const dx of [-2.4, 0, 2.4]) {
			const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 12), M("#e8e0d0"));
			tb.position.set(x + dx, 0.75, z + 5.6);
			scene.add(tb);
			box(0.06, 0.75, 0.06, M("#333"), x + dx, 0.37, z + 5.6);
			const um = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.4, 8), M("#2f5a4a"));
			um.position.set(x + dx, 2.1, z + 5.6);
			scene.add(um);
			box(0.04, 1.8, 0.04, M("#ddd"), x + dx, 1.1, z + 5.6);
		}
		ptl("#ffc07a", HQ ? 8 : 6, 0, 10, x, 2.5, z + 5);
		hit(8, 5, 8, x, 2.5, z + 1, "m:cafe");
		spots.push({key: "m:cafe", map: "cafe", name: "cityCafe", x, y: 6, z});
	}
	/* Cafe Bloom: the stylish one */
	{
		const x = 12.5,
			z = 12.8,
			wall = M("#f4ece2", {roughness: 0.85}),
			fz = z + 2.5;
		box(8, 4.6, 5, wall, x, 2.3, z);
		box(8.4, 0.35, 5.4, M("#8fa88a"), x, 4.75, z);
		for (let k = 0; k < 3; k++) {
			const sa = new THREE.Shape();
			sa.moveTo(-0.85, 0);
			sa.lineTo(0.85, 0);
			sa.lineTo(0.85, 1.6);
			sa.absarc(0, 1.6, 0.85, 0, Math.PI, false);
			sa.closePath();
			const w = new THREE.Mesh(new THREE.ShapeGeometry(sa, 16), winWarm);
			w.position.set(x - 2.6 + k * 2.6, 0.4, fz + 0.02);
			scene.add(w);
		}
		{
			const tx = wordTex(256, 80, ["Place", "bloom", "ブルーム"], (g, w, h, f) => {
				g.shadowColor = "#ff6ab0";
				g.shadowBlur = 14;
				g.fillStyle = "#ffe4f2";
				g.font = "800 56px " + f;
				g.textAlign = "center";
				g.fillText("ブルーム", 128, 58, 244);
			});
			plane(
				3.2,
				1,
				glowCol(new THREE.MeshBasicMaterial({map: tx, transparent: true, depthWrite: false}), 2.2),
				x,
				3.85,
				fz + 0.04
			);
		}
		for (const dx of [-2.6, 2.6]) {
			const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 14), M("#f4f1ec"));
			tb.position.set(x + dx, 0.75, fz + 1.6);
			scene.add(tb);
			box(0.05, 0.75, 0.05, brass, x + dx, 0.37, fz + 1.6);
		}
		for (const dx of [-3.7, 3.7]) {
			const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 12), M("#c97a5a"));
			pot.position.set(x + dx, 0.3, fz + 0.5);
			scene.add(pot);
			const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), M("#4f8a4a"));
			b.position.set(x + dx, 1.05, fz + 0.5);
			scene.add(b);
		}
		ptl("#ff9ad0", HQ ? 8 : 6, 0, 10, x, 3, fz + 2.5);
		hit(8, 5, 6, x, 2.5, z + 0.5, "m:bloom");
		spots.push({key: "m:bloom", map: "bloom", name: "mapBloom", x, y: 6, z});
	}
	/* five more study buildings */
	{
		const x = -27,
			z = -26;
		box(8, 3, 8, M("#d9d2c4", {roughness: 0.85}), x, 1.5, z);
		const dome = new THREE.Mesh(
			new THREE.SphereGeometry(3.4, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
			M("#c8ccd6", {roughness: 0.35, metalness: HQ ? 0.5 : 0})
		);
		dome.position.set(x, 3, z);
		scene.add(dome);
		box(0.9, 3.6, 7, glowM("#ffcf86", 1.4), x, 4.2, z, undefined);
		const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 3, 12), M("#3a3f52"));
		sc.position.set(x + 0.4, 5.6, z - 0.6);
		sc.rotation.x = -0.7;
		scene.add(sc);
		for (let k = 0; k < 4; k++) plane(1, 1.4, winWarm, x - 2.4 + k * 1.6, 1.4, z + 4.02);
		ptl("#bcd0ff", HQ ? 8 : 6, 0, 12, x, 2, z + 5);
		hit(8, 7, 8, x, 3.5, z, "m:obs");
		spots.push({key: "m:obs", map: "obs", name: "mapObs", x: x - 2, y: 6.5, z});
	}
	{
		const x = 27,
			z = -26,
			frame = M("#e8eef0", {roughness: 0.4}),
			glass = new THREE.MeshBasicMaterial({
				color: "#9fe0b0",
				transparent: true,
				opacity: 0.28,
				blending: THREE.AdditiveBlending,
				depthWrite: false,
				side: THREE.DoubleSide
			});
		box(9, 0.4, 6, M("#8a8f86"), x, 0.2, z);
		const body = new THREE.Mesh(new THREE.BoxGeometry(8.6, 3, 5.6), glass);
		body.position.set(x, 1.9, z);
		scene.add(body);
		const rf = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 8.6, 16, 1, true, 0, Math.PI), glass);
		rf.rotation.z = Math.PI / 2;
		rf.scale.set(1, 1, 1);
		rf.position.set(x, 3.4, z);
		scene.add(rf);
		for (let k = 0; k < 7; k++) box(0.08, 3, 0.08, frame, x - 4.3 + k * 1.43, 1.9, z + 2.8);
		for (let k = 0; k < 7; k++) box(0.08, 3, 0.08, frame, x - 4.3 + k * 1.43, 1.9, z - 2.8);
		box(8.7, 0.08, 0.08, frame, x, 3.4, z + 2.8);
		for (let k = 0; k < 9; k++) {
			const c = new THREE.Mesh(
				new THREE.SphereGeometry(0.55 + rr() * 0.3, 10, 8),
				glowM(["#4fae6a", "#6cc07a", "#3f9a5a"][k % 3], 1.05)
			);
			c.position.set(x - 3.5 + k * 0.9, 1.1 + rr() * 0.8, z + (rr() - 0.5) * 3);
			scene.add(c);
		}
		ptl("#c8ffd0", HQ ? 8 : 6, 0, 12, x, 2.5, z);
		hit(9, 6, 6, x, 2.8, z, "m:green");
		spots.push({key: "m:green", map: "green", name: "mapGreen", x, y: 6.6, z});
	}
	{
		const x = -28,
			z = 13,
			wall = M("#efe4cc", {roughness: 0.9}),
			woodW = M("#5a3a26");
		box(9, 0.6, 7, M("#7a7068"), x, 0.3, z);
		box(8, 3, 6, wall, x, 2.1, z);
		for (let k = 0; k < 9; k++) box(0.12, 3, 0.12, woodW, x - 4 + k, 2.1, z + 3.02);
		for (let k = 0; k < 4; k++) plane(1.7, 2.2, glowM("#ffe2b0", 1.3), x - 3 + k * 2, 2.1, z + 3.04);
		{
			const sh = new THREE.Shape();
			sh.moveTo(-5.4, 0);
			sh.lineTo(5.4, 0);
			sh.lineTo(3.4, 1.9);
			sh.lineTo(-3.4, 1.9);
			sh.closePath();
			const rf = new THREE.Mesh(
				new THREE.ExtrudeGeometry(sh, {
					depth: 7.4,
					bevelEnabled: true,
					bevelSize: 0.14,
					bevelThickness: 0.14,
					bevelSegments: 3,
					curveSegments: 4
				}),
				M("#3a3f4a", {roughness: 0.6})
			);
			rf.position.set(x, 3.6, z - 3.7);
			scene.add(rf);
		}
		{
			const lt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 10), glowM("#ffb070", 2));
			lt.position.set(x + 4.6, 1.4, z + 4.2);
			scene.add(lt);
		}
		ptl("#ffc890", HQ ? 8 : 6, 0, 12, x, 2.5, z + 5);
		hit(9, 6, 7, x, 3, z, "m:wa");
		spots.push({key: "m:wa", map: "wa", name: "mapWa", x, y: 6.6, z});
	}
	{
		const x = 10,
			z = -21,
			h = 7.5;
		const b = tower(x, z, 6, 6, h, "#e8dcc4");
		box(6.4, 0.3, 6.4, M("#8a7a62"), x, h + 2.3, z);
		box(6.4, 0.9, 0.12, M("#9aa0a8"), x, h + 2.85, z + 3.1);
		box(0.12, 0.9, 6.4, M("#9aa0a8"), x - 3.1, h + 2.85, z);
		box(0.12, 0.9, 6.4, M("#9aa0a8"), x + 3.1, h + 2.85, z);
		garland([x - 2.8, h + 3.8, z - 2.8], [x + 2.8, h + 3.8, z + 2.8], 9, 0.5, [
			"#ffd27a",
			"#ff9a7a",
			"#a8d8ff"
		]);
		for (const [a, c2] of [
			[-1.5, -1],
			[1.5, 1]
		]) {
			const um = new THREE.Mesh(new THREE.ConeGeometry(1, 0.4, 8), M("#c84a3a"));
			um.position.set(x + a, h + 3.4, z + c2);
			scene.add(um);
		}
		ptl("#ffcf8a", HQ ? 8 : 6, 0, 10, x, h + 1.5, z);
		hit(6, h + 5, 6, x, (h + 5) / 2, z, "m:roof");
		spots.push({key: "m:roof", map: "roof", name: "mapRoof", x, y: h + 5.4, z});
	}
	{
		const x = -10,
			z = -21;
		tower(x, z, 6, 5, 4.6, "#d8cbb0");
		box(6.4, 0.3, 1.6, M("#2a2a33"), x, 2.6, z + 3.2);
		{
			const tx = wordTex(256, 64, ["Place", "night", "24時間 自習室"], (g, w, h, f) => {
				g.fillStyle = "#141a30";
				g.fillRect(0, 0, w, h);
				g.fillStyle = "#9fd0ff";
				g.font = "700 38px " + f;
				g.textAlign = "center";
				g.fillText("24時間 自習室", 128, 46, 244);
			});
			plane(4, 1, glowCol(new THREE.MeshBasicMaterial({map: tx}), 1.6), x, 3.4, z + 2.53);
		}
		plane(2, 2.2, winBlue, x, 1.2, z + 2.53);
		ptl("#a8c8ff", HQ ? 8 : 6, 0, 10, x, 2, z + 4);
		hit(6, 8, 5, x, 4, z, "m:night");
		spots.push({key: "m:night", map: "night", name: "mapNight", x, y: 8.4, z});
	}
	/* the gate to My City: a wooden arch at the south end of the road */
	{
		const x = 0,
			z = 25,
			wood = M("#a8442e", {roughness: 0.7});
		box(0.4, 4.2, 0.4, wood, x - 2.4, 2.1, z);
		box(0.4, 4.2, 0.4, wood, x + 2.4, 2.1, z);
		box(6.4, 0.35, 0.6, M("#2a2420"), x, 4.3, z);
		box(5.6, 0.3, 0.4, wood, x, 3.6, z);
		for (const s of [-1, 1]) {
			const l = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.6, 10), glowM("#ffcf86", 2));
			l.position.set(x + s * 2.4, 4.9, z);
			scene.add(l);
		}
		const v = new THREE.Mesh(
			new THREE.PlaneGeometry(4.2, 4.2),
			poolMat({color: "#ffd9a0", side: THREE.DoubleSide})
		);
		v.position.set(x, 1.8, z);
		scene.add(v);
		hit(4.4, 4, 0.8, x, 2, z, "my");
		spots.push({key: "my", name: "mapMy", sub: "mapMySub", x, y: 5.6, z});
	}
	/* park with a pond, benches and trees */
	{
		const x = 17,
			z = 15;
		flat(20, 14, M("#1f3a2a", {roughness: 1}), x, z, 0.016);
		const pond = new THREE.Mesh(
			new THREE.CircleGeometry(3.4, 32),
			M("#1d3a5a", {roughness: 0.15, metalness: HQ ? 0.5 : 0})
		);
		pond.rotation.x = -Math.PI / 2;
		pond.position.set(x + 3, 0.03, z + 1);
		scene.add(pond);
		for (const [dx, dz] of [
			[-6, -3],
			[-6, 3]
		]) {
			const k = CG?.kk?.bench;
			if (k) {
				const b = k.geo.boundingBox,
					me = new THREE.Mesh(k.geo, k.mat);
				me.scale.setScalar(1.9 / (b.max.x - b.min.x));
				me.position.set(x + dx, 0, z + dz);
				scene.add(me);
			} else {
				box(1.8, 0.1, 0.5, M("#7a5232"), x + dx, 0.5, z + dz);
				box(1.8, 0.5, 0.08, M("#7a5232"), x + dx, 0.8, z + dz - 0.25);
			}
		}
	}
	/* trees and street lamps (instanced) */
	{
		const spotsT = [];
		for (let k = 0; k < 26; k++) spotsT.push([17 + (rr() - 0.5) * 18, 15 + (rr() - 0.5) * 12]);
		for (let k = 0; k < 170; k++) {
			const a = rr() * Math.PI * 2,
				R = 50 + rr() * 26;
			const x = Math.sin(a) * R,
				z = Math.cos(a) * R * 0.8 + 8;
			if (z > -44) spotsT.push([x, z]);
		}
		for (const [x, z] of [
			[-26, -2],
			[-20, 24],
			[26, -2],
			[28, 14],
			[-14, 28],
			[14, 28],
			[-26, -34],
			[30, -40]
		])
			spotsT.push([x, z]);
		for (let x = -24; x <= 24; x += 8)
			if (Math.abs(x) > 13) {
				spotsT.push([x, 8.3]);
				spotsT.push([x, -0.3]);
			}
		spotsT.splice(
			0,
			spotsT.length,
			...spotsT.filter(
				([x, z]) => Math.hypot(x - 20, z - 16) > 3.6 && !(x > 7.5 && x < 17.5 && z > 9.5 && z < 19.5)
			)
		);
		const trunk = new THREE.InstancedMesh(
				new THREE.CylinderGeometry(0.12, 0.16, 1.4, 6),
				M("#4a3428"),
				spotsT.length
			),
			crown = new THREE.InstancedMesh(
				mergeGeometries([
					new THREE.SphereGeometry(0.85, 14, 10),
					new THREE.SphereGeometry(0.6, 12, 8).translate(0.55, -0.15, 0.25),
					new THREE.SphereGeometry(0.62, 12, 8).translate(-0.5, -0.1, -0.2),
					new THREE.SphereGeometry(0.55, 12, 8).translate(0.05, 0.45, -0.1),
					new THREE.SphereGeometry(0.5, 12, 8).translate(-0.15, -0.2, 0.6)
				]),
				M("#2f6a40", {roughness: 0.8}),
				spotsT.length
			);
		spotsT.forEach(([x, z], k) => {
			o.rotation.set(0, 0, 0);
			o.position.set(x, 0.7, z);
			o.scale.set(1, 1, 1);
			o.updateMatrix();
			trunk.setMatrixAt(k, o.matrix);
			const s = 0.9 + rr() * 0.5;
			o.position.set(x, 1.9 + s * 0.4, z);
			o.scale.set(s, s * 1.15, s);
			o.updateMatrix();
			crown.setMatrixAt(k, o.matrix);
		});
		scene.add(trunk, crown);
		for (const [x, z] of spotsT) solidC(x, z, 0.45);
		const lamps = [];
		for (let x = -40; x <= 40; x += 13) if (Math.abs(x) > 9) for (const z of [1.2, 6.8]) lamps.push([x, z]);
		for (let z = -40; z <= 24; z += 10)
			if (Math.abs(z - 4) > 9) for (const x of [-2.8, 2.8]) lamps.push([x, z]);
		const pole = new THREE.InstancedMesh(
				mergeGeometries([
					new THREE.CylinderGeometry(0.07, 0.09, 3.1, 10),
					new THREE.CylinderGeometry(0.22, 0.26, 0.3, 14).translate(0, -1.55, 0),
					new THREE.CylinderGeometry(0.13, 0.13, 0.1, 12).translate(0, 0.2, 0),
					new THREE.CylinderGeometry(0.3, 0.12, 0.18, 14).translate(0, 1.62, 0)
				]),
				M("#2a2a33", {metalness: HQ ? 0.5 : 0, roughness: 0.5}),
				lamps.length
			),
			head = new THREE.InstancedMesh(
				new THREE.SphereGeometry(0.26, 10, 8),
				tone(glowM("#ffd9a0", 2.4), "lamp"),
				lamps.length
			);
		pools(
			lamps.map(([x, z]) => [x, z, 10.5, 10.5, 0, 0.75]),
			0.07
		);
		lamps.forEach(([x, z], k) => {
			o.rotation.set(0, 0, 0);
			o.scale.set(1, 1, 1);
			o.position.set(x, 1.7, z);
			o.updateMatrix();
			pole.setMatrixAt(k, o.matrix);
			o.position.set(x, 3.45, z);
			o.updateMatrix();
			head.setMatrixAt(k, o.matrix);
		});
		scene.add(pole, head);
	}
	flushFrames();
	if (bigFrames.length) {
		const im = new THREE.InstancedMesh(CG.frame, M("#efe2cc", {roughness: 0.8}), bigFrames.length),
			o2 = new THREE.Object3D();
		bigFrames.forEach(([x, y, z, w, h, ry], i) => {
			o2.position.set(x, y, z);
			o2.rotation.set(0, ry, 0);
			o2.scale.set(w, h, 1);
			o2.updateMatrix();
			im.setMatrixAt(i, o2.matrix);
		});
		scene.add(im);
	}
	return {
		home: () => {
			camera.position.set(4, 50, 44);
			controls.target.set(0, 0, -9);
			controls.update();
		},
		lim: [80, 70],
		walls: () => {},
		pts: [],
		picks,
		spots,
		cols
	};
}
