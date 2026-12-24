/* Small pictures of people and of what can be worn, made on the device from the real 3D character (js/chibi.js): the faces of friends, the strips of the creator, the grid of the closet.
   One small stage draws them one after the other, each only while something on the page waits for it; then the picture stays (as an <img>) until the page is closed, and the stage is given back.
   Where there is no 3D, and until a picture is ready, a drawn face stands in its place (faceSVG). index.html gives in what it knows: three.js, the parts of the characters, whether 3D works. */

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/* what somebody looks like whose clothes only are known: the same rule as for the people in the rooms (index.html, `hs`, `skin`, `hairC`), so that a card shows the figure that sits there */
const SKIN = ["#f3c9a6", "#e8b48c", "#d79f74", "#b4785a", "#f6d2b2"],
	HAIR = ["#3a2a22", "#4a3428", "#2e2a34", "#6a4630", "#7a5434", "#c9a25a", "#9a5a34", "#2e2c40"],
	CLOTH = ["#3b4a7a", "#7a2f3a", "#2f5a4a", "#e8e0d0", "#4a4a52", "#8a6a3a", "#5a3f7a", "#c8783a"];
export const lookOf = (h, color) => ({hair: (h >>> 3) % 4, skin: SKIN[(h >>> 5) % 5], hairC: HAIR[(h >>> 8) % 8], cloth: color || CLOTH[h % 8]});

/* the drawn face: four forms of hair, everything else by colour */
const BACK = ["", "M9.500 24c0-11 5.500-17 14.500-17s14.500 6 14.500 17c0 5-.5 8-2 10.500h-25c-1.500-2.500-2-5.500-2-10.500z", "M9 24c0-11 6-17 15-17s15 6 15 17c0 7 1 13 1.500 18h-33c.5-5 1.500-11 1.500-18z", ""],
	TOP = "M10.500 25C9 13.500 14.500 7 24 7s15 6.500 13.500 18c-1.500-4.500-3.500-7-6-8.500-5 1.700-11 1.700-15 0-2.500 1.500-4.500 4-6 8.500z";
export function faceSVG({hair = 0, skin = SKIN[0], hairC = HAIR[0], cloth = CLOTH[0]} = {}) {
	const k = hair % 4,
		c = x => (/^#[\da-f]{3,8}$/i.test(x) ? x : "#888888"),
		eye = x => `<ellipse cx="${x}" cy="25" rx="1.900" ry="2.600" fill="#43302f"/><circle cx="${x - 0.6}" cy="24" r=".8" fill="#fff"/>`,
		blush = x => `<ellipse cx="${x}" cy="29" rx="2.300" ry="1.400" fill="#ff8f7a" opacity=".5"/>`;
	return `<svg viewBox="0 0 48 48" aria-hidden="true">${k === 3 ? `<circle cx="24" cy="7" r="5.500" fill="${c(hairC)}"/>` : ""}${BACK[k] ? `<path d="${BACK[k]}" fill="${c(hairC)}"/><path d="${BACK[k]}" fill="#2b1d3a" opacity=".16"/>` : ""}<path d="M7 48c0-8.500 7-12.500 17-12.500S41 39.500 41 48z" fill="${c(cloth)}"/><path d="M20 32h8v3.500a4 4 0 0 1-8 0z" fill="${c(skin)}"/><ellipse cx="24" cy="23.500" rx="12.700" ry="11.700" fill="${c(skin)}"/>${eye(18.6)}${eye(29.4)}${blush(15.5)}${blush(32.5)}<path d="M22 29.500q2 1.700 4 0" fill="none" stroke="#a24a4a" stroke-width="1.300" stroke-linecap="round"/><path d="${TOP}" fill="${c(hairC)}"/></svg>`;
}

/* where the stage stands: what must be in the picture, how much air around it, how far the figure is turned, and the lowest part of it that may be cut off (0 to 1) */
const VIEW = {
	bust: {of: "face", air: 1.5, turn: 0.28, down: 0.06},
	head: {of: "head", air: 1.06, turn: 0.32},
	face: {of: "face", air: 0.94, turn: 0},
	body: {of: "body", air: 1.12, turn: 0.32},
	legs: {of: "legs", air: 1.25, turn: 0.4},
	feet: {of: "feet", air: 1.7, turn: 0.7},
	back: {of: "body", air: 1.35, turn: 2.6},
	hand: {of: "body", air: 1.3, turn: 0.32},
	full: {of: "all", air: 1.06, turn: 0.28}
};
const SIZE = 176,
	FOV = 24;

/* the light on a figure in a picture or on a stage: soft from the front, a warm key a little from above, the shade is lilac (the materials of js/toon.js) */
export const lightUp = (T, sc) => {
	const sun = new T.DirectionalLight("#ffeed8", 1.25);
	sun.position.set(-1.3, 2.1, -4.4);
	sc.add(new T.HemisphereLight("#f3edff", "#ffdcd6", 2.5), sun);
};

/* three: () => three.js, parts: () => {CH, v2}, off: () => true where 3D does not work */
export function studio({three, parts, off}) {
	const done = new Map(),
		jobs = new Map();
	let stage = null,
		busy = false,
		bin = 0;
	const at = key => document.querySelectorAll(`[data-fp="${CSS.escape(key)}"]`),
		img = url => `<img class="fp" src="${url}" alt="">`,
		drop = () => {
			if (!stage) return;
			stage.r.dispose();
			stage.r.forceContextLoss();
			stage = null;
		};
	const free = o => {
		o.removeFromParent();
		o.traverse(x => {
			if (x.isSprite) x.material.map?.dispose();
			x.material?.dispose?.();
		});
	};
	async function open() {
		const [T, C] = [await three(), await parts()];
		if (!C?.v2) throw new Error("no figures");
		if (stage) return stage;
		const r = new T.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true});
		r.setPixelRatio(1);
		r.setSize(SIZE, SIZE, false);
		r.toneMapping = T.ACESFilmicToneMapping;
		const sc = new T.Scene();
		lightUp(T, sc);
		return (stage = {T, C, r, sc, cam: new T.PerspectiveCamera(FOV, 1, 0.1, 20)});
	}
	/* the box around what the view shows; the numbers behind it stand in when a figure is built in another way */
	function box(T, a, of) {
		const b = new T.Box3(),
			add = o => o?.isMesh && b.expandByObject(o);
		if (of === "head") a.headG?.children.forEach(add);
		else if (of === "face") add(a.head);
		else if (of === "body") a.torso?.traverse(o => o.isMesh && !a.headG?.getObjectById(o.id) && b.expandByObject(o));
		else if (of === "legs" || of === "feet") a.legs?.forEach(l => l.traverse(add));
		else a.root.traverse(add);
		if (b.isEmpty()) b.set(new T.Vector3(-0.5, 0, -0.5), new T.Vector3(0.5, 1.7, 0.5));
		if (of === "feet") b.max.y = b.min.y + (b.max.y - b.min.y) * 0.45;
		return b;
	}
	function shoot({av, opts, view = "bust", eyes}) {
		const {T, C, r, sc, cam} = stage,
			v = VIEW[view],
			a = C.CH.makeAvatar(C.v2, av, {hq: true, ...opts});
		sc.add(a.root);
		a.tick(0, {reduced: true, mood: eyes || null});
		a.root.updateMatrixWorld(true);
		const b = box(T, a, v.of),
			m = b.getCenter(new T.Vector3()),
			s = b.getSize(new T.Vector3()),
			d = ((Math.max(s.x, s.y) * v.air) / 2 / Math.tan((FOV * Math.PI) / 360)) + s.z / 2;
		m.y -= s.y * (v.down || 0);
		a.root.rotation.y = v.turn;
		cam.position.set(m.x, m.y + d * 0.03, m.z - d);
		cam.lookAt(m);
		r.render(sc, cam);
		const url = r.domElement.toDataURL("image/webp", 0.9);
		free(a.root);
		return url;
	}
	async function run() {
		if (busy) return;
		busy = true;
		clearTimeout(bin);
		try {
			/* the words of the page come first */
			await new Promise(z => requestAnimationFrame(() => setTimeout(z)));
			while (jobs.size && !off()) {
				const [key, job] = jobs.entries().next().value;
				jobs.delete(key);
				if (done.has(key) || !at(key).length) continue;
				if (!stage) await open();
				done.set(key, shoot(job()));
				/* pictures of clothes tried on long ago make room */
				if (done.size > 260) done.delete(done.keys().next().value);
				for (const e of at(key)) e.outerHTML = img(done.get(key));
				await new Promise(z => setTimeout(z));
			}
		} catch (e) {
			console.warn("faces", e);
			jobs.clear();
		}
		busy = false;
		bin = setTimeout(drop, 6000);
	}
	return {
		/* the picture as text for innerHTML. key: the same look, the same key; job: () => {av, opts, view} for makeAvatar; draft: what stands there until it is ready */
		pic(key, job, draft = "") {
			const url = done.get(key);
			if (url) return img(url);
			if (!off()) {
				jobs.set(key, job);
				run();
			}
			return `<span class="fp" data-fp="${esc(key)}">${draft}</span>`;
		}
	};
}
