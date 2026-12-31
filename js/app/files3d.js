/* Loading of the 3D files, and what stands in when one does not come. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./profile.js";
import {asset} from "./base.js";
import {P, myLook} from "./prefs.js";
import {track1} from "./records.js";
export {three, peopleParts, placeParts, fetchRoomsAhead};
/* ---- end of links ---- */
/* ---------- the 3D files ----------
   All assets/*.glb are packed (tools/pack-glb.mjs: EXT_meshopt_compression, pictures in WebP) and loaded in groups, each in parallel and only when a scene needs it:
     people  folk.glb (tools/pack-folk.mjs)          every scene: heads, hands and everybody as seen from afar
             folk/<name>.glb                         the near shape of one thing that can be worn: for my own figure, for others when they come near
     town    plaza.glb + plaza.json, houses.glb, bld/library.glb
     rooms   props.glb, kaykit.glb, kit.glb         rooms and My Home; fetched quietly once the town stands still
   When a file fails: people of simple shapes (js/people/plain.js), town.glb (the older village city()). A group that failed is asked for again with the next scene.
   Chrome before 97 does not know 'wasm-unsafe-eval' of the policy line, runs no WebAssembly here and cannot open a packed file: none is loaded, the shapes built in code stand there.
   Size limits: docs/design/3d-budget.md. */
const unpacks = () => {
	try {
		/* the smallest program there is */
		return !!new WebAssembly.Module(Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0));
	} catch (e) {
		return false;
	}
};
let glbP = null;
const glbLoader = () =>
	(glbP ||= Promise.all([
		import("three/addons/loaders/GLTFLoader.js"),
		unpacks()
			? import("three/addons/libs/meshopt_decoder.module.js")
			: Promise.reject(Error("no WebAssembly"))
	])
		.then(([{GLTFLoader}, {MeshoptDecoder}]) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder))
		.catch(e => {
			glbP = null;
			throw e;
		}));
/* packed attributes back to plain float arrays, so that a loaded shape can be merged, scaled and instanced like one built in code */
async function plainGeo(geo) {
	const {BufferAttribute} = await import("three");
	for (const k in geo.attributes) {
		const a = geo.attributes[k];
		if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute) continue;
		const n = a.itemSize,
			f = new Float32Array(a.count * n);
		for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) f[i * n + j] = a.getComponent(i, j);
		geo.setAttribute(k, new BufferAttribute(f, n));
	}
	return geo;
}
/* soft shade baked in Blender (tools/blender/common.py): the furniture carries it in the red channel only, which packs three times smaller */
const SHADE_FILES = /^kaykit\.glb$/;
/* the shapes of the new town (tools/pack-clay.mjs): four whole numbers at every corner instead of a colour, read by the material in js/world.js */
const CLAY_FILES = /^(plaza|houses|home)\.glb$/;
function clayGeo(o, Attribute) {
	const g = o.geometry,
		p = g.attributes.position,
		f = new Float32Array(p.count * 3),
		k = o.scale.x;
	for (let i = 0; i < p.count; i++) for (let j = 0; j < 3; j++) f[i * 3 + j] = p.getComponent(i, j) * k;
	g.setAttribute("position", new Attribute(f, 3));
	g.setAttribute("clay", g.attributes.color).deleteAttribute("color");
	g.boundingBox = g.boundingSphere = null;
	o.scale.setScalar(1);
}
function greyShade(geo) {
	const a = geo.attributes.color;
	if (!a) return;
	const c = new Float32Array(a.count * 3);
	for (let i = 0; i < a.count; i++) c.fill(a.getX(i), i * 3, i * 3 + 3);
	geo.setAttribute("color", new a.constructor(c, 3));
}
/* a whole file, however slow the line is; only when nothing at all arrives for 20 seconds it is given up, and the fallback of the caller takes over */
async function fetchAll(url) {
	const stop = new AbortController(),
		parts = [];
	let t = 0;
	const wait = () => {
		clearTimeout(t);
		t = setTimeout(() => stop.abort(), 20e3);
	};
	wait();
	try {
		const r = await fetch(url, {signal: stop.signal});
		if (!r.ok) throw Error(url + ": " + r.status);
		for (const from = r.body.getReader(); ; wait()) {
			const {done, value} = await from.read();
			if (done) break;
			parts.push(value);
		}
	} finally {
		clearTimeout(t);
	}
	return new Blob(parts).arrayBuffer();
}
/* most files have their numbers packed a second time (squeeze in tools/pack-glb.mjs): the second part is called GZIP and is opened here. GitHub Pages does not
   compress .glb files on their way */
async function openGLB(url) {
	const b = await fetchAll(url),
		v = new DataView(b),
		open = part =>
			new Response(new Blob([part]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
	/* people: names and all are in one piece */
	if (v.getUint16(0) === 0x1f8b) return open(b);
	const n = 20 + v.getUint32(12, true);
	if (n + 8 > b.byteLength || v.getUint32(n + 4, true) !== 0x50495a47) return b;
	const all = await open(new Uint8Array(b, n + 8)),
		o = new Uint8Array(n + 8 + all.byteLength),
		w = new DataView(o.buffer);
	o.set(new Uint8Array(b, 0, n));
	o.set(new Uint8Array(all), n + 8);
	w.setUint32(8, o.length, true);
	w.setUint32(n, all.byteLength, true);
	w.setUint32(n + 4, 0x004e4942, true);
	return o.buffer;
}
async function loadGLB(file) {
	const ld = await glbLoader(),
		get = async () => ld.parseAsync(await openGLB(asset("assets/" + file)), ""),
		/* one more try after a second: a short gap in the connection must not bring the fallback world */
		g = await get().catch(() => new Promise(r => setTimeout(r, 1000)).then(get)),
		all = [];
	if (CLAY_FILES.test(file)) {
		const {BufferAttribute} = await import("three");
		g.scene.traverse(o => o.isMesh && clayGeo(o, BufferAttribute));
		return g.scene;
	}
	/* people keep their small numbers: the materials of js/people/look.js read them as they are */
	if (/^folk\w*\.glb$/.test(file)) return g.scene;
	g.scene.traverse(o => {
		if (o.isMesh) all.push(plainGeo(o.geometry));
	});
	await Promise.all(all);
	if (SHADE_FILES.test(file)) {
		g.scene.traverse(o => o.isMesh && greyShade(o.geometry));
	}
	return g.scene;
}
/* every mesh of a file by name, with its place in the file baked into the shape */
const bakedParts = (scene, each) =>
	scene.traverse(o => {
		if (!o.isMesh) return;
		o.updateWorldMatrix(true, false);
		each(o.name, o.geometry.clone().applyMatrix4(o.matrixWorld), o.material);
	});
/* keeps the promise of a group; forgets it when files are missing, so that the next scene asks again */
const partGroup = load => {
	let p = null;
	return () =>
		(p ||= load().then(
			r => {
				if (!r || r.whole === false) p = null;
				return r;
			},
			e => {
				console.warn("3d", e);
				if (navigator.onLine) track1("asset_fail", {why: "3d"});
				p = null;
				return null;
			}
		));
};
/* people: {v2: the parts, CH: js/chibi.js}. Without the file simple shapes stand in, and the next scene asks for it again */
const newPeople = partGroup(async () => {
	const CH = await import("../chibi.js");
	try {
		const v2 = CH.readParts(await loadGLB("folk.glb"));
		if (v2) {
			v2.want = name => nearWant({v2, CH}, name);
			return {v2, CH};
		}
	} catch (e) {
		console.warn("3d", e);
		if (navigator.onLine) track1("asset_fail", {why: "3d"});
	}
	return {v2: await CH.plainParts(), CH, whole: false};
});
/* three.js with the light of this app (js/toon.js): a short edge between light and shade, colours as they were picked */
const three = () => import("../toon.js").then(m => m.three());
/* one thing that can be worn, from near: name -> the promise of its shape */
const nearP = new Map(),
	nearShape = name => {
		if (!nearP.has(name))
			nearP.set(
				name,
				loadGLB(`folk/${name}.glb`).catch(e => {
					nearP.delete(name);
					console.warn("3d", e);
					if (navigator.onLine) track1("asset_fail", {why: "3d"});
					throw e;
				})
			);
		return nearP.get(name);
	},
	nearPut = async (C, name) => {
		const shape = await nearShape(name);
		if (C.v2[name].later) C.CH.readParts(shape, C.v2);
	};
/* somebody near wears this (Crowd.ready in js/chibi.js asks in every picture). When it does not come, it is asked for again after half a minute */
const nearAsked = new Set();
function nearWant(C, name) {
	if (nearAsked.has(name)) return;
	nearAsked.add(name);
	nearPut(C, name).then(
		() => C.v2.came?.(),
		() => setTimeout(() => nearAsked.delete(name), 30e3)
	);
}
/* people for a picture of somebody who looks like this (without look: like me). Their clothes start on their way together with the first file: the names of the files say what there is.
   What does not come is left out here: until it is there they are drawn as from afar */
const NEAR_FILES = Object.fromEntries(
	Object.keys(FILES)
		.map(f => /^assets\/folk\/(\w+)\.glb$/.exec(f)?.[1])
		.filter(Boolean)
		.map(name => [name, {later: true, userData: {}}])
);
const peopleParts = async look => {
	const wears = CH => (look || myLook)(CH),
		all = newPeople();
	import("../chibi.js")
		.then(CH => Promise.allSettled(CH.lacks(NEAR_FILES, wears(CH)).map(nearShape)))
		.catch(() => {});
	const C = (await all) || {};
	if (C.v2 && C.whole !== false)
		await Promise.allSettled(C.CH.lacks(C.v2, wears(C.CH)).map(n => nearPut(C, n)));
	return C;
};
/* things in rooms and in My Home: desk props (tools/blender/props.py), KayKit furniture, roof / window / spire (tools/blender/town.py) */
const kitParts = partGroup(async () => {
	const out = {};
	bakedParts(await loadGLB("kit.glb"), (name, geo) => {
		if (name === "window") geo.rotateY(Math.PI);
		out[name] = geo;
	});
	return out;
});
const propParts = partGroup(async () => {
	const out = {};
	bakedParts(await loadGLB("props.glb"), (name, geo) => (out[name] = geo));
	return out;
});
const kaykitParts = partGroup(async () => {
	const kk = {};
	bakedParts(await loadGLB("kaykit.glb"), (name, geo, mat) => {
		geo.computeBoundingBox();
		const b = geo.boundingBox;
		geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
		/* the dark browns of these models grow lighter and warmer, like the wood of the rooms */
		if (!/^book/.test(name)) mat.color.setRGB(1.5, 1.28, 1.24);
		kk[name] = {geo, mat};
	});
	return {kk};
});
const roomParts = async () =>
	Object.assign({}, ...(await Promise.all([propParts(), kaykitParts(), kitParts()])));
/* town: one house per slot (assets/houses.glb, tools/blender/town/houses/), the library in its first look (tools/blender/library.py) */
const buildingParts = partGroup(async () => {
	const [all, lib] = await Promise.all([loadGLB("houses.glb"), loadGLB("bld/library.glb")]),
		bld = {library: lib.children[0]},
		moving = [];
	for (const c of all.children) c.name.includes("__") ? moving.push(c) : (bld[c.name] = c);
	return {bld, moving};
});
/* everything else of the town (tools/blender/town/houses/plaza.py), its layout, and the scripts that draw it */
const plazaParts = partGroup(async () => {
	const [sc, lay, world, ground, nature] = await Promise.all([
			loadGLB("plaza.glb"),
			fetch(asset("assets/plaza.json")).then(r => (r.ok ? r.json() : Promise.reject(r.status))),
			import("../world.js"),
			import("../ground.js"),
			import("../nature.js")
		]),
		parts = Object.fromEntries(sc.children.map(c => [c.name, c]));
	/* the people who walk there; without them the town is only quieter */
	const folk = await import("../folk.js").catch(e => console.warn("folk", e));
	return parts.train_loco && parts.train_car && lay.slots?.length
		? {plaza: {parts, lay, folk, world, ground, nature}}
		: null;
});
/* the older village: its houses use the same kit as the rooms, plus town.glb */
const villageParts = partGroup(async () => {
	const out = {};
	bakedParts(await loadGLB("town.glb"), (name, geo) => {
		if (name === "door" || name === "frame") geo.rotateY(Math.PI);
		out[name] = geo;
	});
	return out;
});
/* the country outside the town, for My Home, the greenhouse and the roof terrace (tools/blender/town/houses/home.py, js/meadow.js). Without it the older shapes stand there */
const landParts = partGroup(async () => {
	const [sc, world, nature, meadow] = await Promise.all([
		loadGLB("home.glb"),
		import("../world.js"),
		import("../nature.js"),
		import("../meadow.js")
	]);
	return {land: {parts: Object.fromEntries(sc.children.map(c => [c.name, c])), world, nature, meadow}};
});
/* what a place needs beside its people: the terrace also looks down on the real houses of the town */
const placeParts = async () =>
	P.city
		? townParts()
		: Object.assign(
				{},
				...(await Promise.all([
					roomParts(),
					(P.mine || P.map === "green" || P.map === "roof") && landParts(),
					!P.mine && P.map === "roof" && buildingParts()
				]))
			);
async function townParts() {
	const [p, b] = await Promise.all([plazaParts(), buildingParts()]);
	if (p && b && p.plaza.lay.slots.every(s => b.bld[s.name])) return {...p, ...b};
	/* something is missing: the older village */
	return Object.assign({}, ...(await Promise.all([roomParts(), villageParts()])));
}
/* the rooms' files are fetched while the student looks around the town, so the first room opens at once, and also when the line is gone by then; never on a data-saving connection.
   code: asks for the program of the places that are open */
let roomsAhead = 0;
function fetchRoomsAhead(code) {
	if (roomsAhead || navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || ""))
		return;
	roomsAhead = setTimeout(() => {
		if (document.hidden) {
			roomsAhead = 0;
			addEventListener("visibilitychange", () => fetchRoomsAhead(code), {once: true});
		} else {
			code();
			roomParts();
		}
	}, 4000);
}
