/* Small pictures of people and of what can be worn, made on the device from the real 3D character (js/chibi.js): the faces of friends, the strips of the creator, the grid of the closet.
   One small stage draws them one after the other, each only while something on the page waits for it; then the picture stays (as an <img>) until the page is closed, and the stage is given back.
   Where there is no 3D, and until a picture is ready, a drawn face stands in its place (faceSVG). index.html gives in what it knows: three.js, the parts of the characters, whether 3D works. */

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/* the drawn face: four forms of hair (short, bob, long, bun), everything else by colour. FORM: which of them stands for the hair of js/avatar.js */
const FORM = [0, 1, 2, 3, 0, 2, 2, 2, 1, 0, 3, 3, 0, 0, 1, 2];
const BACK = ["", "M9.500 24c0-11 5.500-17 14.500-17s14.500 6 14.500 17c0 5-.5 8-2 10.500h-25c-1.500-2.500-2-5.500-2-10.500z", "M9 24c0-11 6-17 15-17s15 6 15 17c0 7 1 13 1.500 18h-33c.5-5 1.500-11 1.500-18z", ""],
	TOP = "M10.500 25C9 13.500 14.500 7 24 7s15 6.500 13.500 18c-1.500-4.500-3.500-7-6-8.500-5 1.700-11 1.700-15 0-2.500 1.500-4.500 4-6 8.500z";
export function faceSVG({hair = 0, skin = "#f9d3b4", hairC = "#3d2a28", cloth = "#c3b0f0"} = {}) {
	const k = FORM[hair] ?? 0,
		c = x => (/^#[\da-f]{3,8}$/i.test(x) ? x : "#888888"),
		eye = x => `<ellipse cx="${x}" cy="25" rx="1.900" ry="2.600" fill="#43302f"/><circle cx="${x - 0.6}" cy="24" r=".8" fill="#fff"/>`,
		blush = x => `<ellipse cx="${x}" cy="29" rx="2.300" ry="1.400" fill="#ff8f7a" opacity=".5"/>`;
	return `<svg viewBox="0 0 48 48" aria-hidden="true">${k === 3 ? `<circle cx="24" cy="7" r="5.500" fill="${c(hairC)}"/>` : ""}${BACK[k] ? `<path d="${BACK[k]}" fill="${c(hairC)}"/><path d="${BACK[k]}" fill="#2b1d3a" opacity=".16"/>` : ""}<path d="M7 48c0-8.500 7-12.500 17-12.500S41 39.500 41 48z" fill="${c(cloth)}"/><path d="M20 32h8v3.500a4 4 0 0 1-8 0z" fill="${c(skin)}"/><ellipse cx="24" cy="23.500" rx="12.700" ry="11.700" fill="${c(skin)}"/>${eye(18.6)}${eye(29.4)}${blush(15.5)}${blush(32.5)}<path d="M22 29.500q2 1.700 4 0" fill="none" stroke="#a24a4a" stroke-width="1.300" stroke-linecap="round"/><path d="${TOP}" fill="${c(hairC)}"/></svg>`;
}

/* where the stage stands: the height that is in the middle, how many metres are to be seen, how far the figure is turned, and what is in the middle from left to right */
const VIEW = {
	bust: [1.13, 1.0, 0.28],
	head: [1.15, 1.06, 0.32],
	face: [1.1, 0.72, 0],
	body: [0.68, 0.72, 0.32],
	legs: [0.35, 0.7, 0.32],
	feet: [0.11, 0.42, 0.62],
	back: [0.74, 1.02, 2.6],
	hand: [0.65, 0.72, 0.32, -0.07],
	full: [0.8, 1.72, 0.28]
};
const SIZE = 176,
	FOV = 24;

/* the light on a figure in a picture or on a stage: soft from the front, a warm key a little from above, the shade is lilac (the materials of js/toon.js) */
export const lightUp = (T, sc) => {
	const sun = new T.DirectionalLight("#ffeed8", 1.25);
	sun.position.set(-1.3, 2.1, -4.4);
	sc.add(new T.HemisphereLight("#f3edff", "#ffdcd6", 2.5), sun);
};

/* three: () => three.js, parts: all => {CH, v2} (all: with the wardrobe), off: () => true where 3D does not work */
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
	/* look: (CH) => what makeAvatar of js/chibi.js wants */
	async function shoot({look, view = "bust"}) {
		const {T, C, r, sc, cam} = stage,
			o = look(C.CH),
			[mid, high, turn, x = 0] = VIEW[view];
		/* something from the wardrobe */
		if (C.CH.lacks(C.v2, o)) await parts(true);
		const a = C.CH.makeAvatar(C.v2, {}, {look: {...o, tall: view === "full" ? o.tall : 1}}),
			d = high / 2 / Math.tan((FOV * Math.PI) / 360);
		sc.add(a.root);
		a.tick(0, {reduced: true});
		a.root.rotation.y = turn;
		cam.position.set(x, mid + d * 0.05, -d);
		cam.lookAt(new T.Vector3(x, mid, 0));
		r.render(sc, cam);
		const url = r.domElement.toDataURL("image/webp", 0.9);
		a.dispose();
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
				done.set(key, await shoot(job()));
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
		/* one large picture with nothing behind it, as a canvas (js/share.js): the figure stands, happy, with a hand up. look: as for shoot */
		async large({look}, w, h) {
			while (busy) await new Promise(z => setTimeout(z, 60));
			busy = true;
			clearTimeout(bin);
			try {
				const {T, C, r, sc} = stage || (await open()),
					o = look(C.CH);
				if (C.CH.lacks(C.v2, o)) await parts(true);
				const a = C.CH.makeAvatar(C.v2, {}, {look: o}),
					cam = new T.PerspectiveCamera(FOV, w / h, 0.1, 20),
					d = 0.97 / Math.tan((FOV * Math.PI) / 360),
					out = document.createElement("canvas");
				sc.add(a.root);
				a.pose("waveR").mood("happy").mark(null);
				a.root.rotation.y = 0.2;
				cam.position.set(0, 0.95, -d);
				cam.lookAt(new T.Vector3(0, 0.85, 0));
				r.setSize(w, h, false);
				r.render(sc, cam);
				out.width = w;
				out.height = h;
				out.getContext("2d").drawImage(r.domElement, 0, 0);
				r.setSize(SIZE, SIZE, false);
				a.dispose();
				return out;
			} finally {
				busy = false;
				bin = setTimeout(drop, 6000);
				if (jobs.size) run();
			}
		},
		/* the picture as text for innerHTML. key: the same look, the same key; job: () => {look, view} for shoot; draft: what stands there until it is ready */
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
