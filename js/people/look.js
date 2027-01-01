/* Focusfamily — what light does on people, and how a part moves with the bones. One program for my own figure and for everybody: a figure alone is a crowd of one (js/chibi.js).
   A part (assets/folk.glb, tools/pack-folk.mjs) is a shape with four bones a corner and one picture: red, green, blue = how much of three colours is there, alpha = the painted shade.
   Which colours these are says a word (WORDS); who wears it say two pictures of numbers with one line a person: `uBones` (new in every picture) and `uWords` (only when somebody else comes).
   The colours are mixed as the eye sees them (sRGB numbers) and become light only at the end. Light, sky and shade come from the lights of the scene (js/toon.js). */
import * as THREE from "three";
import {FACE, MOODS, FACE_GLSL, drawAtlas, cellAt, linesOf, EYES} from "./face.js";
import {NB, NO, REST} from "./bones.js";
export {EYES, MOODS, cellAt, linesOf};
const f4 = x => (+x).toFixed(4),
	v3 = a => `vec3(${a.map(f4).join(",")})`,
	RIGHT = v3,
	LEFT = a => v3([-a[0], a[1], a[2]]),
	rgb = c => {
		const n = parseInt(String(c).slice(1), 16);
		return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
	};

/* ---------- words for colours ---------- */
/* one place for each word in the line of a person; own, acc, acc2 of things that are put on follow after THINGS, three for each */
export const WORDS = ["skin", "rosy", "hair", "hairLight", "cloth", "arms", "acc", "acc2", "bottom", "bottomAcc", "bottomAcc2", "sock", "sockAcc", "shoe", "shoeAcc"],
	/* row of a person: 15 colours, then the lines of the face, the hem of the top, the hat, then things */
	IRIS = 15,
	INK = 16,
	BROW = 17,
	WHO = 18 /* [number of the hair in the picture of fringes, blush, 0, 0] */,
	HEM = 19 /* [height, half width, half depth, place in depth] */,
	HAT = 20 /* [slope to the side, slope to the back, height, size]; size 0 = no hat */,
	THINGS = 21,
	WIDE = 48,
	/* numbers from FIXED on: a colour that never changes (in the lines after the last person); from OWN on: a colour of the thing itself */
	FIXED = 100,
	OWN = 200,
	NONE = 255,
	/* line of the bones: the bones, the thing in the hand, a thing beside it, a band over the hair, bound hair, then one point with [cell of the face] */
	ROW = (NB + 4) * 3 + 1,
	HAND = NB,
	/* the thing beside it: a pin on the hair, goes with the head */
	CLIP = NB + 1,
	/* the band of headphones: goes with the head, as wide and as high as the hair under it */
	ARCH = NB + 2,
	/* bound hair that hangs free, with its tie: goes with the head, under a hat it hangs a little lower */
	TAIL = NB + 3;
/* what light does on a colour: 0 cloth, 1 skin, 2 hair */
const kindOf = w => (w < 2 ? 1 : w < 4 ? 2 : 0);

/* ---------- the file ---------- */
/* a loaded file -> {name: geometry, pics: {name: texture}, fixed: colours, fringe: {tex, no, n}}. Every shape: position (metres), normal, uv, skinIndex, skinWeight; userData: words, kinds, hem …
   The first file (folk.glb) names everything that can be worn: whose near shape is a file of its own stands there as {later: true, userData}, until that file has been read into the same table */
export function readParts(scene, P = {fixed: [], pics: {}, fringe: null, m: M}) {
	scene.traverse(o => {
		if (!o.isMesh) return;
		const u = o.userData,
			map = o.material?.map;
		if (map) {
			/* numbers, not colours: nothing may bend them or mix them with alpha */
			map.colorSpace = THREE.NoColorSpace;
			map.premultiplyAlpha = false;
			map.generateMipmaps = true;
			map.minFilter = THREE.LinearMipmapLinearFilter;
			map.anisotropy = 8;
			/* grey pictures: one channel is enough */
			map.format = THREE.RedFormat;
			map.needsUpdate = true;
		}
		if (o.name === "fringe") {
			P.fringe = {tex: map, no: u.no, n: u.n};
			return;
		}
		const g = o.geometry,
			p = g.getAttribute("position");
		g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from({length: p.count * 3}, (_, i) => p.getComponent((i / 3) | 0, i % 3) * o.scale.x), 3));
		o.scale.setScalar(1);
		g.boundingBox = g.boundingSphere = null;
		Object.assign(g.userData, u, {name: o.name});
		if (!o.name.startsWith("far_")) wayOf(g, CLOSE.test(o.name));
		if (map) P.pics[o.name] = map;
		P[o.name] = g;
	});
	for (const [k, g] of Object.entries(P)) {
		const name = k.slice(4);
		if (k.startsWith("far_") && !P[name]) P[name] = {later: true, userData: {...g.userData, name}};
	}
	for (const [k, g] of Object.entries(P)) if (g?.userData && !g.userData.words && !k.startsWith("far_")) wordsOf(P, k);
	return Object.keys(P).some(k => k.startsWith("top_")) ? P : null;
}
/* the way of the line round a part (aLine): one direction for all corners at one place, else the line gapes at a hard edge; and how wide it may be there (1 = as wide as it likes): a lock that ends in
   a point ends with a line that grows fine, and no line is thicker than the cloth. Less than 0: the part lies close on another one (a lock on the forehead, headphones on a hood), its line stands only just behind it */
const CLOSE = /^(hair|neck_|pin_|glasses_)/,
	THIN = 0.009;
function wayOf(g, close) {
	const p = g.attributes.position.array,
		q = g.attributes.normal,
		N = p.length / 3,
		places = new Map(),
		of = new Int32Array(N),
		at = [],
		way = [],
		cells = new Map(),
		cell = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512),
		cellOf = i => at[i].map(v => Math.floor(v / THIN));
	for (let i = 0; i < N; i++) {
		const v = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]],
			k = v.reduce((k, x) => k * 131072 + Math.round(x * 2e4) + 65536, 0);
		let o = places.get(k);
		if (o == null) {
			places.set(k, (o = at.push(v) - 1));
			way.push([]);
		}
		of[i] = o;
		const n = [q.getX(i), q.getY(i), q.getZ(i)];
		if (!way[o].some(m => m[0] * n[0] + m[1] * n[1] + m[2] * n[2] > 0.995)) way[o].push(n);
	}
	const dir = way.map(l => {
			const n = [0, 1, 2].map(k => l.reduce((a, m) => a + m[k], 0)),
				len = Math.hypot(...n);
			return len > 0.2 ? n.map(v => v / len) : l[0];
		}),
		wide = new Float32Array(at.length);
	at.forEach((_, i) => {
		const k = cell(...cellOf(i));
		if (!cells.has(k)) cells.set(k, []);
		cells.get(k).push(i);
	});
	at.forEach((a, i) => {
		const n = dir[i],
			[cx, cy, cz] = cellOf(i);
		let t = THIN;
		for (let x = -1; x < 2; x++)
			for (let y = -1; y < 2; y++)
				for (let z = -1; z < 2; z++)
					for (const j of cells.get(cell(cx + x, cy + y, cz + z)) || []) {
						const m = dir[j];
						if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > -0.2) continue;
						const b = at[j],
							d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
							len = Math.hypot(...d);
						if (len < t && -(d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) > 0.25 * len) t = len;
					}
		/* a small knot in a lock has no line at all */
		wide[i] = Math.max(0, Math.min(1, (0.68 * (t - 0.0022)) / 0.0042));
	});
	/* it grows and shrinks softly along an edge */
	const sum = new Float32Array(at.length),
		many = new Float32Array(at.length),
		ix = g.index.array;
	for (let i = 0; i < ix.length; i++) {
		const a = of[ix[i]],
			b = of[ix[i % 3 === 2 ? i - 2 : i + 1]];
		sum[a] += wide[b];
		sum[b] += wide[a];
		many[a]++;
		many[b]++;
	}
	const out = new Int8Array(N * 4);
	for (let i = 0; i < N; i++) {
		const o = of[i],
			w = many[o] ? (wide[o] + sum[o] / many[o]) / 2 : wide[o];
		for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(dir[o][k] * 127);
		out[i * 4 + 3] = Math.max(1, Math.round(w * 127)) * (close ? -1 : 1);
	}
	g.setAttribute("aLine", new THREE.BufferAttribute(out, 4, true));
}
/* the words of a part -> numbers */
export function wordsOf(P, name) {
	const u = P[name].userData,
		at = w => {
			if (!w) return NONE;
			if (w[0] === "#") {
				let i = P.fixed.indexOf(w);
				if (i < 0) i = P.fixed.push(w) - 1;
				return FIXED + i;
			}
			/* acc of something that is put on (a ribbon, a pencil) is its own accent, acc of a jacket the one of the outfit */
			const own = ["own", "acc", "acc2"].indexOf(w);
			if (own >= 0 && (own === 0 || THING.test(name))) return OWN + own;
			return WORDS.indexOf(w);
		};
	u.words = [...(u.col || []), null, null, null].slice(0, 3).map(at).concat(at(u.rest || "#fdfaf4"));
	u.kinds = u.words.map(kindOf);
	return u;
}
export const THING = /^(neck|hat|pin|back|hold|desk|glasses|bib|seat)_/;
/* does something of this shape hang on the skirt bones? */
export const hangs = g =>
	(g.userData.hangs ??= (() => {
		const {skinIndex: J, skinWeight: W} = g.attributes;
		for (let i = 0; i < J.count; i++) for (let k = 0; k < 4; k++) if (W.getComponent(i, k) > 0 && [NO.skirtR, NO.skirtL].includes(Math.round(J.getComponent(i, k)))) return true;
		return false;
	})());
/* measures, for whoever asks: height of the seat, place of the head */
export const M = {ff_seat: 0.505, ff_head: [0, 1.345, 0.0], ff_k: 1, ff_kh: 1};
/* the middle of the head, for the calm light on the face and for the light that goes round the hair */
export const BALL = [0, 1.33, 0.02];
/* the egg of a head with its hair round that point, half axes; a hat (extras.hat [slope to the side, slope to the back, height above the middle, size]) presses all hair above its edge into this egg x size.
   underHat: ffHat below as numbers, for the simple shapes of js/chibi.js.
   A crown, into which one can look from above, says its size + 2: then no hair stands higher than FLAT over the edge, under the lining.
   Headphones say [z of the band, size on top sideways, size at the ears, - size on top upwards]: only a strip of hair under them is pressed, with a soft ramp of 3.5 cm */
const HEAD_EGG = [0.178, 0.2, 0.19],
	FLAT = 0.024;
export function underHat(p, [sx, sz, high, tall]) {
	const size = tall > 1.5 ? tall - 2 : tall,
		d = p.map((v, i) => v - BALL[i]),
		st = (a, b, x) => ((x = Math.max(0, Math.min(1, (x - a) / (b - a)))), x * x * (3 - 2 * x)),
		mix = (a, b, t) => a + (b - a) * t,
		strip = size < 0,
		w = mix(0.05, 0.012, st(0, 0.1, d[1])),
		t = strip ? (1 - st(w, w + 0.035, Math.abs(p[2] - sx))) * st(-0.125, -0.065, d[1]) : st(-mix(0.045, 0.09, st(0.11, 0.135, high)), 0, (d[0] * sx + d[1] + d[2] * sz) / Math.hypot(sx, 1, sz) - high),
		up = st(-0.03, 0.12, d[1]),
		wide = strip ? mix(high, sz, up) : size,
		far = Math.hypot(...d.map((v, i) => v / HEAD_EGG[i] / (strip && i === 1 ? mix(high, -size, up) : wide))),
		/* pressed softly: what lies outside stays outside, so locks that cover each other do not end up in one and the same surface */
		q = mix(1, far < 0.8 ? 1 : (1 - 0.2 * Math.exp((0.8 - far) * 5)) / far, t),
		l = Math.hypot(sx, 1, sz),
		n = [sx / l, 1 / l, sz / l],
		over = tall > 1.5 ? Math.max(0, q * (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) - high - FLAT) : 0;
	return d.map((v, i) => BALL[i] + v * q - n[i] * over);
}

/* the same as ffEars */
export const laidEars = ([x, y, z]) => [y > 1.19 && y < 1.34 && Math.abs(z - 0.02) < 0.07 ? Math.max(-0.108, Math.min(0.108, x)) : x, y, z];
/* the same as ffFlat -> [x, y, z, how much of the first colour] */
export function flatHood([x, y, z]) {
	if (y < 0.93 || Math.abs(x) > 0.2) return [x, y, z, 0];
	const st = (a, b, v) => ((v = Math.max(0, Math.min(1, (v - a) / (b - a)))), v * v * (3 - 2 * v)),
		inn = 1 - st(0.15, 0.168, Math.abs(x)),
		side = st(0.066, 0.084, Math.abs(x)) * inn,
		b = (0.102 - 0.25 * Math.max(0, y - 1.05)) * Math.sqrt(Math.max(0.2, 1 - (x * x) / 0.0576)),
		k = st(1.09, 1.12, y) * Math.max(st(-0.03, 0, z) * inn, side),
		/* sleeves of another colour and a star on the back keep theirs: a hood never hangs so low there */
		bag = Math.max(st(0, 0.008, z - b) * inn * st(0.965, 0.985, y) * Math.max(st(1.02, 1.05, y), 1 - st(0.1, 0.125, Math.abs(x))), k * Math.max(side * st(-0.045, -0.02, z), st(0.02, 0.04, z))),
		d = Math.max(z + (Math.min(z, b) - z) * inn, -0.2 + 0.148 * st(1.045, 1.085, y) * side) - 0.015,
		q = 1 + (Math.min(1, 1 / Math.max(0.01, Math.hypot(x / 0.12, d / 0.066))) - 1) * k;
	return [x * q, y + (Math.min(y, 1.112) - y) * k, d * q + 0.015, bag];
}

/* Bound hair moves as one piece under a hat (extras.tail of the hair = the place of its tie and how high the tail rises above it): so many metres down that the tie lies below the edge, and so many more for every metre behind the tie,
   so that the bend of a high tail lies flat under the brim (a hat with a wide one says as its fifth number how much lower it must be): [down, down for each metre behind z, z]. Headphones leave it where it is; what covers the whole head (hoods, the helmet) takes it in: down = -1 */
export function lower([x, y, z, rise = 0, back = 0], [sx, sz, high, size, brim = 0]) {
	const d = [x, y, z].map((v, i) => v - BALL[i]),
		s = size < 0 ? 0 : Math.max(0, d[0] * sx + d[1] + d[2] * sz - (high - 0.04 - rise * 0.4 - brim) * Math.hypot(sx, 1, sz));
	/* back: a bun high on the head slides down its back and so many metres outwards, that it lies there as a low one */
	return s > (back ? 0.3 : 0.2) ? [-1, 0, 0] : [s, s && rise * 11, z, Math.min(back, s * 0.75)];
}

/* ---------- light ---------- */
/* light from behind (windows, lamps): direction as the camera sees it (x right, y up, z to the viewer) and colour; black = none. One pair for everybody, the scene sets it */
export const BACK = {dir: {value: new THREE.Vector3(0.75, 0.3, -0.6).normalize()}, col: {value: new THREE.Color(0, 0, 0)}};
/* warm light of the street lamps at night, the same for everybody (the scene sets it): faces and clothes keep their colours in the dark */
export const LAMP = {value: new THREE.Vector3()};

/* ---------- corners ---------- */
/* where a lock ends that a hood cuts */
const POINT = [0.103, 1.232, -0.036],
	BONES = `
uniform highp sampler2D uBones;
attribute vec4 skinIndex,skinWeight;
attribute vec2 aWho;
vec4 ffq0,ffq1,ffq2;
void ffLoad(){int r=int(aWho.x+.5);ffq0=ffq1=ffq2=vec4(0.);
/* a tail that a hood takes in goes as a whole, also what hangs on the chest or the back */
bool gone=any(greaterThan(skinIndex,vec4(${f4(TAIL - 0.5)})))&&dot(abs(texelFetch(uBones,ivec2(${TAIL * 3},r),0).xyz),vec3(1.))<.01;
for(int i=0;i<4;i++){float w=skinWeight[i];if(gone)w=skinIndex[i]>${f4(TAIL - 0.5)}?1.:0.;if(w<=0.)continue;int b=int(skinIndex[i]+.5)*3;ffq0+=w*texelFetch(uBones,ivec2(b,r),0);ffq1+=w*texelFetch(uBones,ivec2(b+1,r),0);ffq2+=w*texelFetch(uBones,ivec2(b+2,r),0);}
/* a lock beside the face, whose end goes away so, runs out in a point before the ear: all its corners that are gone meet there */
if(gone&&position.z<0.&&abs(position.x)>.05){vec4 g=vec4(sign(position.x)*${f4(POINT[0])},${f4(POINT[1])},${f4(POINT[2])},1.);int b=${NO.head * 3};
ffq0.w=dot(texelFetch(uBones,ivec2(b,r),0),g)-dot(ffq0.xyz,position);ffq1.w=dot(texelFetch(uBones,ivec2(b+1,r),0),g)-dot(ffq1.xyz,position);ffq2.w=dot(texelFetch(uBones,ivec2(b+2,r),0),g)-dot(ffq2.xyz,position);}}
vec3 ffPut(vec3 p){vec4 q=vec4(p,1.);return vec3(dot(ffq0,q),dot(ffq1,q),dot(ffq2,q));}
/* bones may be thicker one way than the other: normals go with the matrix of the areas */
vec3 ffTurn(vec3 n){return vec3(dot(cross(ffq1.xyz,ffq2.xyz),n),dot(cross(ffq2.xyz,ffq0.xyz),n),dot(cross(ffq0.xyz,ffq1.xyz),n));}
vec3 ffAt(int b,vec3 p){int r=int(aWho.x+.5);vec4 q=vec4(p,1.);b*=3;return vec3(dot(texelFetch(uBones,ivec2(b,r),0),q),dot(texelFetch(uBones,ivec2(b+1,r),0),q),dot(texelFetch(uBones,ivec2(b+2,r),0),q));}
`,
	WORD = `
uniform highp sampler2D uWords;
vec3 ffWord(float w,vec2 who){int i=int(w+.5),r=int(who.x+.5);if(i==${NONE})return vec3(0.);if(i>=${OWN})i=int(who.y+.5)+i-${OWN};else if(i>=${FIXED}){i-=${FIXED};r=textureSize(uWords,0).y-1-i/${WIDE};i=i%${WIDE};}return texelFetch(uWords,ivec2(i,r),0).rgb;}
`,
	/* skirt and trousers go under the hem of whatever is worn above them; hair goes under a hat (round the middle of the head) */
	PRESS = `
vec3 ffHem(vec3 p){vec4 h=texelFetch(uWords,ivec2(${HEM},int(aWho.x+.5)),0);if(h.y<.01)return p;float k=smoothstep(h.x-.045,h.x-.002,p.y),far=length(vec2(p.x/h.y,(p.z-h.w)/h.z));vec2 q=vec2(p.x,p.z-h.w)*mix(1.,min(1.,.955/max(far,.01)),k);return vec3(q.x,p.y,q.y+h.w);}
/* a hood that lies on the back of a top while another hood is on the head (uHem = 2; flatHood below does the same for far shapes): pressed flat to the jacket and in its first colour */
float ffBag=0.;
vec3 ffFlat(vec3 p){if(p.y<.93||abs(p.x)>.2)return p;float in_=1.-smoothstep(.150,.168,abs(p.x)),side=smoothstep(.066,.084,abs(p.x))*in_,back=smoothstep(-.03,.0,p.z)*in_,b=(.102-.25*max(0.,p.y-1.05))*sqrt(max(.2,1.-p.x*p.x/.0576)),k=smoothstep(1.09,1.12,p.y)*max(back,side);ffBag=max(smoothstep(0.,.008,p.z-b)*in_*smoothstep(.965,.985,p.y)*max(smoothstep(1.02,1.05,p.y),1.-smoothstep(.1,.125,abs(p.x))),k*max(side*smoothstep(-.045,-.02,p.z),smoothstep(.02,.04,p.z)));p.z=max(mix(p.z,min(p.z,b),in_),mix(-.2,-.052,smoothstep(1.045,1.085,p.y)*side));p.y=mix(p.y,min(p.y,1.112),k);vec2 d=vec2(p.x,p.z-.015);d*=mix(1.,min(1.,1./max(length(d/vec2(.120,.066)),.01)),k);return vec3(d.x,p.y,d.y+.015);}
/* under a hood that is up the ears lie flat to the head (laidEars does the same for far shapes) */
vec3 ffEars(vec3 p){if(texelFetch(uWords,ivec2(${HAT},int(aWho.x+.5)),0).y>4.&&p.y>1.19&&p.y<1.34&&abs(p.z-.02)<.07)p.x=clamp(p.x,-.108,.108);return p;}
#ifdef FF_HAIR
uniform sampler2D uPic;
#endif
float ffPressed=0.;
vec3 ffHat(vec3 p){if(any(greaterThan(skinIndex,vec4(${f4(TAIL - 0.5)}))))return p;vec4 h=texelFetch(uWords,ivec2(${HAT},int(aWho.x+.5)),0);if(abs(h.w)<.01)return p;const vec3 c=${v3(BALL)};vec3 r=${v3(HEAD_EGG)},d=p-c,n=normalize(vec3(h.x,1.,h.y));bool open=h.w>1.5;if(open)h.w-=2.;
/* what other locks cover (its painted shade says so: ffPic) and the under side of a lock (its normals look inwards) go deeper than all that lies on top, and begin to do so earlier */
float under=dot(normal,d)<0.?.6:0.,k;
#ifdef FF_HAIR
under=max(under,1.-smoothstep(.55,.88,texture2D(uPic,uv*${f4(0.5 / (1 + 1 / 32))}+${f4(0.5 / 64 / (1 + 1 / 32))}).r*1.25));
#endif
if(h.w<0.){float w=mix(.05,.012,smoothstep(0.,.1,d.y)),t=smoothstep(-.03,.12,d.y),a=mix(h.z,h.y,t);k=(1.-smoothstep(w,w+.035,abs(p.z-h.x)))*smoothstep(-.125,-.065,d.y);r*=vec3(a,mix(h.z,-h.w,t),a);}
/* the hair bends inwards over 4 cm below the edge; under a small crown high on the head over 9 cm, else it stands there like a shelf */
else{k=smoothstep(-mix(.045,.09,smoothstep(.11,.135,h.z))-.045*under,-.018*under,dot(d,n)-h.z);r*=h.w;ffPressed=k;}
/* under the band of headphones the locks lie closest: what is below goes deeper still, or it looks out as a dark scrap */
r*=1.-(h.w<0.?.26:.10)*under;
#ifdef FF_LINE
r*=.965;
#endif
float far=length(d/r);d*=mix(1.,far<.8?1.:(1.-.2*exp((.8-far)*5.))/far,k);if(open)d-=n*max(0.,dot(d,n)-h.z-${FLAT});return c+d;}
`;
/* ---------- skirts on a chair or a cushion (part of the clothes) ---------- */
/* With both thighs lifted, what hangs on the two skirt bones is one cloth over the whole lap: from under the hem of the jacket over both thighs, round the knees and down before them,
   at the sides and behind it falls to the seat and lies there a little wider than the hips. A pleat (w = direction round the body: 0 front, pi behind) is a curve through three places: on a ring at the waist, on one a little outside the lap, on the hem.
   Rings: x, z of a line round the lap, everywhere equally fast; X half width, F how far to the front, r round corners there, B how far to the back.
   What looks inwards in the rest pose is the lining: it closes the skirt from below, so that from no side anybody looks in. y = height in the rest pose, d = how far a fold stands out */
const SKIRT = `
vec3 ffLapP=vec3(0.),ffLapN=vec3(0.);float ffLapW=0.;
vec2 ffRing(float w,float X,float F,float r,float B){float l=X-r,c=1.5708*r,m=F-r,t=w*.31831*(l+c+m+.7854*(X+B));if(t<l)return vec2(t,-F);t-=l;if(t<c){t/=r;return vec2(l+r*sin(t),-m-r*cos(t));}t-=c;if(t<m)return vec2(X,t-m);t=(t-m)*2./(X+B);return vec2(X*cos(t),B*sin(t));}
/* top: the hem of whatever is worn above, as in ffHem */
struct FfLap{vec3 c,kR,kL;vec4 top;float kneel;};
vec3 ffLap(FfLap g,float th,float v){float w=abs(th),s=th<0.?-1.:1.,o=min(1.,w*1.4);vec3 k=mix(.5*(g.kR+vec3(-1.,1.,1.)*g.kL),th<0.?vec3(-1.,1.,1.)*g.kL:g.kR,o);
float X=max(k.x,.075)+.100,F=-k.z,f=smoothstep(.55,2.3,w),q=clamp(v,0.,1.),S=${f4(0.505)};
vec3 a=ffAt(${NO.hips},vec3(g.top.y*sin(th),g.top.x,g.top.w-g.top.z*cos(w)))-g.c;a.y+=.018*(1.-f);
vec2 b=ffRing(w,X,F+.095,.09,.150),e=ffRing(w,X+.010,F+.070,.085,.163);
vec3 B=vec3(s*b.x,mix(k.y+.135,S-g.c.y+.050+.07*g.kneel,f),b.y),E=vec3(s*e.x,S-g.c.y-.035,e.y),p=mix(mix(a,B,q),mix(B,E,q),q);p.y+=min(v,0.)*-.25;p+=g.c;
/* the seat carries it (a cushion is .006 higher in its middle); before its front edge it hangs */
p.y=max(p.y,S+.0105-.05*smoothstep(-.21,-.27,p.z));return p;}
void ffSkirt(vec3 p,vec3 n,vec4 top){float s=0.;for(int i=0;i<4;i++)if(skinIndex[i]>${NO.skirtR - 0.5}&&skinIndex[i]<${NO.skirtL + 0.5})s+=skinWeight[i];if(s<.01)return;
FfLap g;vec3 hR=ffAt(${NO.legR},${RIGHT(REST.leg)}),hL=ffAt(${NO.legL},${LEFT(REST.leg)}),kR=ffAt(${NO.shinR},${RIGHT(REST.shin)}),kL=ffAt(${NO.shinL},${LEFT(REST.shin)});
if(top.y<.01)top=vec4(.74,.15,.125,.004);else top=vec4(top.x+.012,top.yz*.955,top.w);
ffLapW=smoothstep(.62,.86,min(hR.z-kR.z,hL.z-kL.z)/${f4(Math.hypot(...REST.shin.map((v, i) => v - REST.leg[i])))})*smoothstep(top.x+.05,top.x,p.y);if(ffLapW<=0.)return;
g.c=.5*(hR+hL);g.kR=kR-g.c;g.kL=kL-g.c;g.top=top;g.kneel=smoothstep(.5,.9,(ffAt(${NO.shinR},${RIGHT(REST.foot)})-kR).z*3.);
/* the round form without folds, as all skirts have it */
float u=.715-p.y,a=.1725+u*(u<0.?1.:.229);vec2 q=vec2(p.x,p.z-.0103-.064*max(u,0.)),m=q/vec2(a,a*.815);float e=max(length(m),.01),th=atan(m.x,-m.y),d=clamp(length(q)*(1.-1./e),-.013,.010)*.9,v=(top.x-p.y)/(top.x-.452);
vec3 r=normalize(vec3(p.x,0.,q.y)),o=ffLap(g,th,v),tu=normalize(ffLap(g,th+.03,v)-o),tv=normalize(ffLap(g,th,v+.02)-ffLap(g,th,v-.02)),N=normalize(cross(tu,tv));
if(dot(n,r)<-.2){vec3 h=ffLap(g,th,1.);ffLapP=vec3(mix(g.c.xz,h.xz,.3),.5065).xzy;ffLapN=vec3(0.,-1.,0.);return;}
/* what lies on the seat lies flat */
d*=1.-.9*smoothstep(.536,.517,o.y)*smoothstep(-.27,-.20,o.z);ffLapP=o+N*d;ffLapP.y=max(ffLapP.y,.5145-.05*smoothstep(-.21,-.27,o.z));ffLapN=normalize(N*dot(n,normalize(r+vec3(0.,.229,0.)))+tu*dot(n,vec3(-r.z,0.,r.x))-tv*dot(n,normalize(vec3(0.,1.,0.)-.229*r)));}
`;
/* A shirt over trousers on a chair: its hem lies on the lap, straight across. Over a skirt it turns up instead (CLOTH.coat in bones.js) */
const LAP = `
vec3 ffLie=vec3(0.);
float ffThigh(vec3 p,vec3 hR,vec3 hL,vec3 kR,vec3 kL){float a=clamp((hR.z-p.z)/(hR.z-kR.z),0.,1.),R=.080+.016*smoothstep(.5,.25,a);vec3 r=mix(hR,kR,a),l=mix(hL,kL,a);
float d=max(max(p.x-r.x,l.x-p.x),0.)/.066;return mix(l.y,r.y,clamp((p.x-l.x)/(r.x-l.x),0.,1.))+R*sqrt(max(0.,1.-d*d))-.3*smoothstep(.9,1.2,d);}
float ffSoft(float d){return d<-.012?0.:d>.012?d:(d+.012)*(d+.012)/.048;}
/* a top with a knitted band (uLap): the whole band rides up over the thighs and goes down again at the sides, the body above it gives way */
void ffBand(vec3 q,vec4 h){if(abs(q.x)>.18||q.z>.05||q.y>h.x+.29)return;
vec3 hR=ffAt(${NO.legR},${RIGHT(REST.leg)}),hL=ffAt(${NO.legL},${LEFT(REST.leg)}),kR=ffAt(${NO.shinR},${RIGHT(REST.shin)}),kL=ffAt(${NO.shinL},${LEFT(REST.shin)});
float up=smoothstep(.5,.8,min(hR.z-kR.z,hL.z-kL.z)/${f4(Math.hypot(...REST.shin.map((v, i) => v - REST.leg[i])))});if(up<=0.)return;
vec3 p=ffPut(q);float y=q.y-h.x,low=p.y-y;p.x*=.88;
/* over a skirt (then the bone of a coat's front is turned up) a little higher */
int row=int(aWho.x+.5);low-=.016*step(.1,abs(texelFetch(uBones,ivec2(${NO.coat * 3 + 1},row),0).y-texelFetch(uBones,ivec2(${NO.hips * 3 + 1},row),0).y));
float g=ffSoft(ffThigh(p,hR,hL,kR,kL)+.008-low)*smoothstep(.06,-.07,q.z)*up;ffLie=vec3(0.,g*(1.-clamp((y-.045)/.24,0.,1.)),0.);}
void ffOnLap(vec3 q,inout vec3 n){vec4 h=texelFetch(uWords,ivec2(${HEM},int(aWho.x+.5)),0);if(uLap>.5){ffBand(q,h);return;}if(uHem>.5||h.y<.01||abs(q.y-h.x-.05)>.1||q.z>.02)return;
float b=0.;for(int i=0;i<4;i++)if(skinIndex[i]<${NO.spine + 0.5}||skinIndex[i]>${NO.coat - 0.5})b+=skinWeight[i];if(b<.5)return;
int row=int(aWho.x+.5);if(abs(texelFetch(uBones,ivec2(${NO.coat * 3 + 1},row),0).y-texelFetch(uBones,ivec2(${NO.hips * 3 + 1},row),0).y)>.1)return;
vec3 hR=ffAt(${NO.legR},${RIGHT(REST.leg)}),hL=ffAt(${NO.legL},${LEFT(REST.leg)}),kR=ffAt(${NO.shinR},${RIGHT(REST.shin)}),kL=ffAt(${NO.shinL},${LEFT(REST.shin)});
float up=smoothstep(.5,.8,min(hR.z-kR.z,hL.z-kL.z)/${f4(Math.hypot(...REST.shin.map((v, i) => v - REST.leg[i])))});if(up<=0.)return;
/* only the shirt in the middle: the open jacket goes down at both sides of it and ends where it meets the thighs */
float e=length(vec2(q.x/h.y,(q.z-h.w)/h.z)),k=.85-.85*smoothstep(.038,.062,abs(q.x));up*=1.-smoothstep(1.06,1.16,e);if(up<=0.)return;
/* its inner side lies below the outer one; under the jacket it is only lifted */
vec3 p=ffPut(q);float s=-.006+.019*smoothstep(.86,1.,e)-p.y,g=ffSoft(ffThigh(p,hR,hL,kR,kL)+s)*k;p.z-=g;
ffLie=vec3(0.,ffSoft(ffThigh(p,hR,hL,kR,kL)+s),-g)*up;n=mix(n,vec3(n.x,-n.z,n.y),smoothstep(0.,.024,g)*up);}
`;
/* "centroid": a point that a triangle covers in part takes its picture from inside it: else dots stand along every seam and lock */
const NORMAL = "centroid varying vec3 vNormal;";
const VERT = `
${BONES}${WORD}${PRESS}
#ifdef FF_SKIRT
${SKIRT}
#endif
#if !defined(FF_HEAD)&&!defined(FF_HAIR)
uniform float uHem,uLap;
${LAP}
#endif
centroid varying vec3 vRest,vRestN;
flat varying vec4 vC0,vC1;
#ifndef FF_HEAD
flat varying vec4 vC2,vC3;
#endif
#if defined(FF_HEAD)||defined(FF_HAIR)||defined(FF_FAR)
flat varying vec4 vWho;centroid varying vec3 vBall;flat varying vec3 vFront;
#endif
#ifdef FF_HAIR
varying vec3 vSee;uniform float uLined;flat varying float vLined;
/* hair stands a breath nearer to the viewer than it is, on the forehead a little more (metres): no skin comes through a lock */
float ffNear(){return mix(.0016,.0034,smoothstep(-.02,-.06,vRest.z)*(1.-smoothstep(1.395,1.425,vRest.y)));}
#endif
#ifdef FF_FAR
attribute vec4 aAmount,aWords;centroid varying vec4 vAmount;
#else
centroid varying vec2 vPic;uniform vec4 uSlots;
#endif
float ffKind(float w){return w<1.5?1.:w<3.5?2.:0.;}
`;
/* the figure is lit at one point for the whole head, a little before it: no hair throws noise on a face, a wall still puts it into the shade. Clothes ask a little before themselves */
const SHADOW = `
#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
{vec3 g=vec3(directionalShadowMatrix[0][0].z,directionalShadowMatrix[0][1].z,directionalShadowMatrix[0][2].z);float a=.05;
#if defined(FF_HEAD)||defined(FF_HAIR)
vec4 b=vec4(ffBallAt,1.);
#ifdef USE_INSTANCING
b=instanceMatrix*b;
#endif
vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*(modelMatrix*b);a=.42;
#endif
vDirectionalShadowCoord[0].z-=a*length(g);}
#endif
`;
/* the way from the camera to a point of the hair, as the head at rest sees it */
const SEE = `
#ifdef FF_HAIR
{vec3 w=mvPosition.xyz*mat3(modelViewMatrix);
#ifdef USE_INSTANCING
w=w*mat3(instanceMatrix);
#endif
vSee=ffq0.xyz*w.x+ffq1.xyz*w.y+ffq2.xyz*w.z;
gl_Position=projectionMatrix*(mvPosition+vec4(0.,0.,ffNear(),0.));vLined=float(gl_InstanceID)<uLined-.5?1.:0.;}
#endif
`;
/* uLine = [height of the picture in points of the screen, width of the line in them] */
const LINE = `
#ifdef FF_LINE
{vec3 n=normalize(transformedNormal);
#ifdef FLIP_SIDED
n=-n;
#endif
/* never towards the viewer: at a thin fold the line of the side behind would come through the side before it. What looks straight at the viewer is no edge at all (a small piece of cloth or hair that is turned over): it goes behind the surface */
{vec3 v=normalize(mvPosition.xyz);float f=dot(n,v);n-=v*min(f,0.);mvPosition.xyz+=v*.02*smoothstep(.55,.85,-f);
/* the side that looks away comes forward, nearly as far as the part is thick there: else the line sinks into what lies under it and leaves crumbs */
#ifdef FF_HAIR
mvPosition.xyz-=v*abs(aLine.w)*.0048*smoothstep(.04,.45,f);
#else
mvPosition.xyz-=v*aLine.w*aLine.w*.0052*smoothstep(.04,.45,f);
#endif
#if !defined(FF_HEAD)&&!defined(FF_HAIR)
/* inside the elbow (in the rest pose the front of the sleeve round the joint) the cloth lies in small folds: a line of its own there looks like a scratch, so only the edge of the arm keeps one */
#define FF_ON(n) (step(abs(skinIndex-vec4(n)),vec4(.5)))
vec3 e=vec3(abs(vRest.x),vRest.yz)-${v3(REST.fore)};
mvPosition.xyz+=v*.03*dot(skinWeight,FF_ON(${f4(NO.armR)})+FF_ON(${f4(NO.armL)})+FF_ON(${f4(NO.foreR)})+FF_ON(${f4(NO.foreL)}))*(1.-smoothstep(.06,.11,length(e)))*smoothstep(.005,.025,-e.z);
#endif
}
/* a: metres of one point of the screen there. A small figure has a finer line than a large one */
float a=-mvPosition.z*2./(projectionMatrix[1][1]*uLine.x);vFine=smoothstep(.0032,.0075,a);mvPosition.xyz+=n*min(a*uLine.y*mix(1.,.68,vFine),.0042*abs(aLine.w));
#ifdef FF_HAIR
mvPosition.z+=ffNear()*2.2-.0054;
#elif defined(FF_HEAD)
mvPosition.z-=.0055;
#else
mvPosition.z-=aLine.w<0.?mix(.0012,-.0032,-aLine.w):.0035;
#endif
gl_Position=projectionMatrix*mvPosition;}
#endif
`;

/* ---------- points ---------- */
const SETUP = `
vec3 ffSun=vec3(0.),ffDir=normalize(vec3(-.3,.8,.5));float ffSh=1.;
#if NUM_DIR_LIGHTS > 0
 ffSun=directionalLights[0].color;ffDir=directionalLights[0].direction;
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
 if(receiveShadow){DirectionalLightShadow ds=directionalLightShadows[0];ffSh=getShadow(directionalShadowMap[0],ds.shadowMapSize,ds.shadowIntensity,ds.shadowBias,ds.shadowRadius,vDirectionalShadowCoord[0]);
/* what the hair throws on a collar at the nape is soft: the shadow picture is coarse there, a sharp edge ran in stairs */
float ffN=0.;
 #if !defined(FF_HEAD)&&!defined(FF_HAIR)
 ffN=smoothstep(1.085,1.115,vRest.y)*smoothstep(.0,.03,vRest.z)*(1.-smoothstep(.10,.125,abs(vRest.x)));
 #endif
 ffSh=smoothstep(.25-.25*ffN,.70+.30*ffN,ffSh);}
 #endif
#endif
vec3 ffSky=ambientLightColor,ffGr=ambientLightColor;
#if NUM_HEMI_LIGHTS > 0
 ffSky+=hemisphereLights[0].skyColor;ffGr+=hemisphereLights[0].groundColor;
#endif
vec3 ffAmb=ffSky*.6+ffGr*.25,ffLi=ffSun*.42+ffAmb;float ffY=dot(ffLi,ffW),ffYa=dot(ffAmb,ffW);
/* the colour of the light, a little of it; how much light there is: by day everything as it was painted */
vec3 ffT=mix(vec3(1.),ffLi/max(ffY,1e-3),FFTINT),ffTa=mix(vec3(1.),ffAmb/max(ffYa,1e-3),FFTINT*1.15);float ffE=min(1.,1.05*(1.-exp(-3.*ffY)));
`;
/* a colour as the eye sees it -> light that arrives on the screen as this colour (js/toon.js bends what is lighter than .82; nothing may shine by itself) */
const OUT = `
vec3 ffLight(vec3 c){c=clamp(c,0.,1.);return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 ffArrive(vec3 c){float q=max(c.r,max(c.g,c.b));return q<.82?c:c*min(.64+.0324/max(1.-q,.03),1.09)/q;}
`;
/* the locks run from the crown down round the head: u goes once round it (0 = front, -.5 and .5 = behind), all of it closes behind without a seam */
const LOCKS = `
float ffTri(float x){return abs(fract(x)-.5)*2.;}
float ffDice(float k){return fract(sin(k*12.9898+4.1)*43758.5453);}
/* the light on the hair: a band round the head at the height e0, soft above, with a tooth for every strand below. No two strands are alike and the light comes and goes along it (g), or it looks like a printed ring */
float ffBand(float u,float e,float seed,float e0){float x=u*23.+.55*sin(u*31.416+seed)+.30*sin(u*75.398+seed*1.7),k=mod(floor(x),23.)+seed,a=ffDice(k),b=ffDice(k+31.7),t=.3+.4*b,w=.008+fwidth(e)*.7;x=fract(x);
float g=.5+.3*sin(u*18.85+seed)+.2*sin(u*43.98+seed*2.3),lo=e0-.01+.05*(g-.5)-(.02+.22*a*a)*min(x/t,(1.-x)/(1.-t))-.05*ffDice(mod(floor(u*61.+.3),61.)+seed)*(1.-ffTri(u*61.+.3));return smoothstep(lo-w,lo+w,e)*(1.-smoothstep(e0-.02,e0+.05+.09*b,e))*mix(.35,1.,smoothstep(.15,.60,g));}
`;
const FRAG = `
#define ffW vec3(.2126,.7152,.0722)
/* hair in the shade (ao = the painted shade, comes back as it is used): warm in the depth, a dark place of brown hair is a red brown, never a green one */
vec3 ffDeep(vec3 b,inout float ao){float m=max(b.r,max(b.g,b.b));ao=pow(ao,mix(1.35,.85,smoothstep(.45,.85,m)));vec3 q=clamp(b/max(m,.05),.35,1.);return b*pow(q,vec3(.9*max(0.,1.-ao)))*pow(vec3(min(ao,1.)),vec3(-.12,.06,.0));}
centroid varying vec3 vRest,vRestN;
flat varying vec4 vC0,vC1;
uniform vec3 uBackD,uBackC,uLamp;
#ifdef FF_UNDER
uniform float uUnder;
#endif
#ifndef FF_HEAD
flat varying vec4 vC2,vC3;
#endif
#if defined(FF_HEAD)||defined(FF_HAIR)||defined(FF_FAR)
centroid varying vec3 vBall;flat varying vec3 vFront;
#endif
#ifdef FF_FAR
centroid varying vec4 vAmount;
#else
centroid varying vec2 vPic;uniform sampler2D uPic;
/* the four grey pictures of a part (tools/pack-folk.mjs) -> amounts of three colours, shade */
vec4 ffPic(vec2 u){u=u*${f4(0.5 / (1 + 1 / 32))}+${f4(0.5 / 64 / (1 + 1 / 32))};return vec4(texture2D(uPic,u+vec2(.5,0.)).r,texture2D(uPic,u+vec2(0.,.5)).r,texture2D(uPic,u+.5).r,texture2D(uPic,u).r);}
#endif
#ifdef FF_HAIR
varying vec3 vSee;flat varying float vLined;
#endif
#if defined(FF_HEAD)||defined(FF_HAIR)||defined(FF_FAR)
/* line of the person in the pictures of numbers, first own colour, cell of the face, 1 = belongs to the head */
flat varying vec4 vWho;
uniform highp sampler2D uWords;
#ifndef FF_LINE
uniform sampler2D uFace,uFringe;uniform vec4 uCells;uniform float uFringes;
${FACE_GLSL}
/* the drawing of the face at a place of the head: x, y in metres of the rest pose */
vec4 ffDrawn(vec2 p){vec2 u=vec2(${f4(FACE.x0 + FACE.w)}-p.x,p.y-(${f4(FACE.y0)}))/vec2(${f4(FACE.w)},${f4(FACE.h)}),c=vec2(mod(vWho.z,uCells.x),floor(vWho.z/uCells.x));return texture2D(uFace,(vec2(c.x,uCells.y-1.-c.y)+clamp(u,.004,.996))/uCells.xy)*step(max(abs(u.x-.5),abs(u.y-.5)),.495);}
/* the drawing in its colours on a ground (skin, or a lock that hangs before the eye), as the eye sees them; a: how much shade it takes */
vec4 ffInk(vec4 t,vec3 on,float blush){int r=int(vWho.x+.5);const vec3 G=vec3(2.2);vec4 f=ffFace(t,pow(on,G),pow(texelFetch(uWords,ivec2(${IRIS},r),0).rgb,G),pow(texelFetch(uWords,ivec2(${INK},r),0).rgb,G),pow(texelFetch(uWords,ivec2(${BROW},r),0).rgb,G),blush);return vec4(pow(f.rgb,vec3(.4545)),f.a);}
#endif
#endif
${OUT}${LOCKS}
`;
const BASE = `
#ifdef FF_UNDER
if(uUnder>0.?vRest.y>uUnder:vRest.y<-uUnder&&abs(vRest.x)<.2)discard;
#endif
#if defined(FF_HAIR)&&!defined(FF_LINE)
/* the first uLined people have a line, and it shows the inside of the hair already. Drawn twice it is a row of dark dots */
if(!gl_FrontFacing&&vLined>.5)discard;
#endif
vec3 b;float skin=0.,hair=0.,ffK=1.,ffAo=1.,ffFold=1.,ffHang=1.,ffComb=0.,ffOwn=0.;
#ifdef FF_FAR
/* between the few corners of a simple shape the colours do not run into each other: they meet at a line */
vec4 a=vec4(vAmount.rgb,max(0.,1.-vAmount.r-vAmount.g-vAmount.b));a*=a;a*=a;a/=max(1e-4,a.r+a.g+a.b+a.a);a.a=vAmount.a;
#else
vec4 a=ffPic(vPic);
#if !defined(FF_HEAD)&&!defined(FF_HAIR)
/* close by, one point of the picture is many points of the screen: two colours still meet at a clean edge */
{vec4 q=vec4(a.rgb,max(0.,1.-a.r-a.g-a.b));q=pow(max(q,0.),vec4(2.6));a.rgb=q.rgb/max(1e-4,q.r+q.g+q.b+q.a);}
#endif
#endif
/* the light on the hair is worked out in SHINE, for every hair the same way */
if(min(vC0.a,vC1.a)>1.5){ffOwn=a.g;a.r=max(0.,1.-a.b);a.g=0.;}
float rest=max(0.,1.-a.r-a.g-a.b),sum=1./max(1.,a.r+a.g+a.b);a.rgb*=sum;
b=vC0.rgb*a.r+vC1.rgb*a.g;skin=a.r*step(.5,vC0.a)*step(vC0.a,1.5)+a.g*step(.5,vC1.a)*step(vC1.a,1.5);hair=a.r*step(1.5,vC0.a)+a.g*step(1.5,vC1.a);
#ifndef FF_HEAD
b+=vC2.rgb*a.b+vC3.rgb*rest;skin+=a.b*step(.5,vC2.a)*step(vC2.a,1.5);hair+=a.b*step(1.5,vC2.a);
/* hair that is combed back or bound (its third colour is the word hair again): its strands are painted along the locks, none run down from the crown */
ffComb=a.b*step(1.5,vC2.a);
#else
b+=vC0.rgb*(rest+a.b);skin+=(rest+a.b)*step(.5,vC0.a)*step(vC0.a,1.5);
#endif
ffAo=a.a*1.25;
/* folds are soft: the deepest are not black, and white cloth stays calm */
{float cl=1.-min(1.,skin+hair),ao=ffAo<.78?.78-(.78-ffAo)*.55:ffAo;ffFold=ao;ffAo=mix(ffAo,mix(ao,min(ao,1.),smoothstep(.70,.92,dot(b,ffW))),cl);}
/* the painted strands are a little deeper than the folds */
{float d=ffAo;vec3 q=ffDeep(b,d);b=mix(b,q,hair);ffAo=mix(ffAo,d,hair);}
#ifdef FF_CLEAR
/* the painting of glass says how much of it one sees (90 of 255 = nothing, the packer keeps every shade above that); to the edge of a round glass it is more */
if(a.FF_CLEAR>.5){
#ifdef FF_LINE
discard;
#else
float g=max(0.,a.a*1.5455-.5455);diffuseColor.a=g+(1.-g)*.5*pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);ffAo=1.;
#endif
}
#endif
`;
/* the skull under the hair has the colour of the hair, so that no point of skin ever shines through between two locks; then the drawing of the face lies on the skin before the ears */
const FACEON = `
#if defined(FF_HEAD)||defined(FF_FAR)
vec4 ffW0=texelFetch(uWords,ivec2(${WHO},int(vWho.x+.5)),0);
#ifndef FF_LINE
vec2 ffF0=clamp(vec2(${f4(FACE.x0 + FACE.w)}-vRest.x,vRest.y-(${f4(FACE.y0)}))/vec2(${f4(FACE.w)},${f4(FACE.h)}),.01,.99);bool ffOver=ffW0.x>-.5&&uFringes>.5;
#define ffUnder(d) texture2D(uFringe,vec2((ffW0.x+ffF0.x)/uFringes,1.-max(ffF0.y-(d)/${f4(FACE.h)},.01))).r
#endif
/* the temples before the ears: where the hair has a picture of its fringe, only what lies under it */
float ffSide=0.;
#ifndef FF_LINE
if(ffOver)ffSide=.016*(1.-smoothstep(.95,1.,ffUnder(0.)))*smoothstep(1.415,1.395,vRest.y);
#endif
if(vWho.w>.5){float s=max(smoothstep(1.432,1.444,vRest.y),max(max(smoothstep(.055,.068,vRest.z)*smoothstep(1.245,1.262,vRest.y),smoothstep(.029,.036,vRest.z)*smoothstep(1.262,1.284,vRest.y)),max(smoothstep(-.044,-.034,vRest.z),smoothstep(.086,.093,abs(vRest.x)-ffSide))*smoothstep(1.354,1.362,vRest.y)));
/* ears under long hair: no torn piece of skin between two locks */
float ear=0.;if(ffW0.z>.5){float low=1.-smoothstep(1.262,1.300,vRest.y);/* the lobe hangs nearer to the cheek */ear=smoothstep(.1025,.1035,abs(vRest.x)+.0105*low)*smoothstep(-.036,-.030,vRest.z-.010*low)*step(1.2,vRest.y);s=max(s,ear);}
#ifndef FF_LINE
if(ffOver)s=max(s,smoothstep(.95,1.,ffUnder(.012))*smoothstep(-.03,-.05,vRest.z)*step(1.34,vRest.y));
/* a hat presses the locks and may open a slit between two of them: at the temples, close under its edge, all is hair in the shade. Helmet and hoods go round the whole face: there the edge of a beret counts */
if(ffOver){vec4 h=texelFetch(uWords,ivec2(${HAT},int(vWho.x+.5)),0);if(h.z<.02||h.y>4.)h.xyz=vec3(0.,.17,.085);if(h.w>.01)s=max(s,smoothstep(-.052,-.046,dot(vRest-${v3(BALL)},normalize(vec3(h.x,1.,h.y)))-h.z+1.2*min(0.,abs(vRest.x)-.088)));}
#endif
vec3 q=texelFetch(uWords,ivec2(2,int(vWho.x+.5)),0).rgb;/* skin under hair is hair in the shade, a covered ear lies as deep as the hair behind it */
float d=mix(.74,.52,ear);vec3 e=ffDeep(q,d);b=mix(b,e,s*skin);ffAo=mix(ffAo,d,s*skin);hair=max(hair,s*skin);skin*=1.-s;}
#ifdef FF_LINE
/* no drawing of the face in a line */
if(vWho.w>.5&&skin>.5)b*=min(ffAo,1.06);
#else
if(vWho.w>.5&&skin>.5){vec4 t=ffDrawn(vRest.xy)*smoothstep(-.005,-.03,vRest.z)*smoothstep(.0,-.12,vRestN.z),f=ffInk(t,b*min(ffAo,1.06),ffW0.y);
b=f.rgb;ffK=f.a;ffAo=1.;
#ifdef FF_HEAD
/* the ear as one draws it: a hollow with a line under the rim, the lobe stays plain */
if(abs(vRest.z-.0055)<.024&&abs(vRest.y-1.28)<.038&&abs(vRest.x)>.0985&&vRestN.x*vRest.x>.0){vec2 e=vec2(vRest.z-.0055,vRest.y-1.28),h=(vec2(dot(e,vec2(.978,-.21))/.0205,dot(e,vec2(.21,.978))/.036)-vec2(-.10,.12))/vec2(.60,.64);
float r=length(h),w=fwidth(r)+.02,a=atan(h.y,h.x),t=smoothstep(-1.05,-.2,a)*(1.-smoothstep(1.9,2.75,a)),k=.085*t;
b*=mix(vec3(1.),vec3(.94,.78,.75),(1.-smoothstep(1.-w,1.,r))*smoothstep(-1.,.7,h.y+.5*h.x));b*=mix(vec3(1.),vec3(.74,.48,.46),t*min(1.,k/w*1.6)*(1.-smoothstep(k,k+w,abs(r-1.))));}
#endif
/* one soft band of shade under the edge of the fringe */
if(ffW0.x>-.5&&uFringes>.5){vec2 c=clamp(vec2(${f4(FACE.x0 + FACE.w)}-vRest.x,vRest.y-(${f4(FACE.y0)}))/vec2(${f4(FACE.w)},${f4(FACE.h)}),.01,.99);ffHang=1.-.62*texture2D(uFringe,vec2((ffW0.x+c.x)/uFringes,1.-c.y)).r*smoothstep(.05,-.03,vRest.z);}}
#endif
#endif
#if defined(FF_HAIR)&&!defined(FF_LINE)
/* eyes and brows show softly through the locks that hang before them, as in drawings. Only seen from the front, and only through a lock near the face (the face there: a flat bowl) */
float ffCut=0.;
{vec4 h=texelFetch(uWords,ivec2(${HAT},int(vWho.x+.5)),0);if(h.w>.01)ffCut=smoothstep(-.045,0.,dot(vRest-${v3(BALL)},normalize(vec3(h.x,1.,h.y)))-h.z);}
{vec3 d=normalize(vSee),q=vRest;float f=smoothstep(.70,.88,d.z)*(1.-smoothstep(0.,.35,ffCut));
for(int i=0;i<3;i++)q+=d*((-.106+3.*q.x*q.x+1.5*(q.y-1.33)*(q.y-1.33)-q.z)/max(d.z,.4));
float far=dot(q-vRest,d);f*=smoothstep(.0,.003,far)*(1.-smoothstep(.055,.07,far))*smoothstep(1.262,1.272,q.y)*(1.-smoothstep(1.385,1.395,q.y))*(gl_FrontFacing?1.:0.);
vec4 t=ffDrawn(q.xy)*f;vec3 e=ffInk(t,b,0.).rgb;b=mix(b,e,.40+.10*min(1.,2.*min(t.g,t.b))-.16*t.r*(1.-smoothstep(.25,.6,dot(b,ffW))));}
#endif
`;
const SHINE = `
vec3 N=normalize(normal),V=normalize(vViewPosition),Ld=normalize(ffDir*vec3(1.,.72,.8)+vec3(0.,.10,.30)),Nf=N;
#if defined(FF_HEAD)||defined(FF_HAIR)||defined(FF_FAR)
{float on=skin;
#ifdef FF_FAR
on*=vWho.w;
#endif
vec3 S=normalize(vBall);Nf=normalize(mix(N,S,.75*on));Nf=normalize(mix(Nf,vFront,.35*on));
/* hair is a little rounder than its locks */
#ifdef FF_HAIR
Nf=normalize(mix(Nf,S,.50*hair));
#endif
Ld=normalize(mix(Ld,normalize(ffDir*vec3(1.,.34,.8)+vec3(0.,.16,.42)),on));}
#endif
float ffU=0.,ffRing=0.,ffLock=0.;
#if defined(FF_HAIR)||defined(FF_FAR)
if(hair>.5){vec3 p=vRest-${v3(BALL)},s=normalize(p);float side=length(s.xz),fine=smoothstep(.10,.42,side),aa=length(fwidth(s))/max(side,.12)*.16;ffU=atan(s.x,-s.z)*.159155;
ffLock=((ffTri(ffU*17.)-.5)*.6*(1.-smoothstep(.02,.05,aa))+(ffTri(ffU*43.+.2)-.5)*.4*(1.-smoothstep(.008,.02,aa)))*fine*(1.-ffComb);
/* fades towards the sides; half as strong on the back of the head */
float up=.12,seed=texelFetch(uWords,ivec2(${WHO},int(vWho.x+.5)),0).w*61.;
#ifdef FF_HAIR
up=-normalize(vSee).y;
#endif
float e=asin(clamp(normalize(mix(s,normalize(vRestN),.30)).y,-1.,1.))*.6366;
ffRing=ffBand(ffU,e,seed,.47+.22*clamp(up,-.2,.9))*smoothstep(.50,.78,ffAo)*fine*smoothstep(.30,.80,dot(normalize(vBall),V))*(1.-.5*smoothstep(.22,.36,abs(ffU)));
/* curls (the second amount of their picture says so): no joined band, on every curl at that height the light lies by itself, where it looks a little upwards */
if(ffOwn>.5){vec3 u=normalize(vec3(0.,1.,0.)-s*s.y),n=normalize(vRestN);
ffRing=max(.28*smoothstep(.945,.965,dot(n,normalize(s+.50*u))),.55*smoothstep(.945,.985,dot(n,normalize(s+.12*u)))*smoothstep(.30,.36,e+.05*sin(ffU*50.+seed))*(1.-smoothstep(.42,.56,e)))*smoothstep(.10,.22,e)*(1.-smoothstep(.60,.74,e))*smoothstep(.50,.78,ffAo)*fine;}}
#endif
/* a collar at the nape bends in small steps: a hard border of light ran there in stairs and left bright chips, so it is a soft one */
float ffNape=(1.-skin)*(1.-hair)*smoothstep(.985,1.035,vRest.y)*smoothstep(.0,.04,vRest.z);
float h=dot(Nf,Ld)*.5+.5+(min(ffAo,1.)-1.)*mix(.30,.62,hair)+ffLock*.13,th=mix(mix(.50,.42,skin),.44,hair),ew=mix(.02,.06,hair)+.13*ffNape+fwidth(h)*.6,lit=smoothstep(th-ew,th+ew,h);
lit=min(lit,ffSh);
#if defined(FF_HEAD)||defined(FF_FAR)
/* a window behind somebody: the border between light and shade would run slantwise over the nose and the mouth, and it is red on skin. Then the whole face lies evenly between the two, as it is drawn */
{float on=skin*smoothstep(.035,-.015,vRest.z)*smoothstep(1.165,1.195,vRest.y);
#ifdef FF_FAR
on*=vWho.w;
#endif
lit=mix(lit,.68,on*(1.-smoothstep(.30,.62,dot(normalize(vFront),Ld))));}
#endif
lit*=mix(1.,ffHang,skin);
/* the inside of a lock or a sleeve lies in the shade; at an edge it is as dark as the line there */
float in_=gl_FrontFacing?0.:1.;
#if defined(FF_HAIR)&&!defined(FF_LINE)
/* a lock that the edge of a hat cuts through shows its inside: there it is hair like the rest and no dark scrap */
in_*=1.-smoothstep(.02,.25,ffCut);
#endif
lit*=1.-in_;
/* moonlight must not turn skin grey */
float cold=smoothstep(.02,.22,ffT.b-ffT.r);ffT*=mix(vec3(1.),vec3(1.13,.975,.92),cold*skin);ffE*=1.+.24*cold*skin;
/* brown leather and dark skin are only darker in the shade: no violet, no peach */
vec3 t=mix(mix(mix(vec3(.76,.775,.86),vec3(.84,.775,.795),smoothstep(.05,.18,b.r-b.b)),mix(vec3(.80,.73,.85),vec3(.835,.80,.885),smoothstep(.78,.90,dot(b,ffW))),hair),mix(vec3(.77,.70,.72),vec3(.955,.78,.765),smoothstep(.42,.67,dot(b,ffW))),skin);
/* white cloth: its shade is a light blue grey, warmer near neck and wrists; its folds stay */
float white=(1.-skin)*(1.-hair)*smoothstep(.74,.90,dot(b,ffW))*(1.-smoothstep(.10,.24,max(b.r,max(b.g,b.b))-min(b.r,min(b.g,b.b))));
{vec3 q=vec3(abs(vRest.x),vRest.yz);float near=max(1.-smoothstep(.045,.12,length((q-${v3([0, REST.head[1], REST.head[2]])})*vec3(1.,.8,1.))),1.-smoothstep(.02,.07,length(q-${v3(REST.hand)})));t=mix(t,mix(vec3(.855,.880,.925),vec3(.930,.885,.875),near),white);}
t=mix(vec3(1.),t,ffK);
/* yellow and gold turn to a warm brown in the shade and in folds; with the blue of the other shades they would be olive */
float gold=smoothstep(.14,.40,min(b.r,b.g)-b.b)*(1.-skin)*(1.-hair)*ffK;t=mix(t,vec3(.92,.81,.69),gold);b*=mix(vec3(1.),vec3(1.05,.93,.84),gold*smoothstep(.96,.68,ffAo));
/* dark cloth and dark hair keep a breath of blue in the shade */
float dark=1.-smoothstep(.12,.42,dot(b,ffW));
b*=mix(min(ffAo,1.1),mix(.74,1.06,smoothstep(.68,1.14,ffFold))*mix(.935,.985,smoothstep(th,th+.42,h)),white);
/* towards the tips hair is a breath deeper; strands that can just be seen */
b*=mix(vec3(1.),mix(vec3(.86,.81,.86),vec3(1.),smoothstep(1.13,1.36,vRest.y))*(1.+ffLock*.10),hair);
vec3 c=b*mix(t,vec3(1.),lit)+vec3(.012,.018,.045)*dark*(1.-skin)*(1.-lit)*(1.-.55*hair);
/* a coloured cloth stays its own colour in the shade, a little deeper (mint may not turn blue, pink not violet): at the desk everybody sees themselves from behind, where all of it lies in the shade. Yellow goes to gold as before, or it would be olive */
float ffTop=max(b.r,max(b.g,b.b)),ffHue=(1.-skin)*(1.-hair)*(1.-.85*gold)*smoothstep(.08,.26,(ffTop-min(b.r,min(b.g,b.b)))/max(ffTop,.05));
{vec3 q=b*pow(max(b/max(ffTop,.05),.05),vec3(.30));c=mix(c,q*min(.85,dot(c,ffW)*1.02/max(dot(q,ffW),.02)),(1.-lit)*.8*ffHue);}
float fr=1.-max(dot(N,V),0.),rim=smoothstep(.60,.74,fr)*smoothstep(-.1,.35,dot(N,normalize(ffDir*vec3(1.,.4,1.)+vec3(0.,.15,-.2))))*(1.-.6*skin);
#ifdef FF_FAR
rim*=.5;
#endif
c+=rim*.22*(b*.8+.2)*mix(.35,1.,lit)*ffE*(1.-in_);
/* where a surface turns away it is a little darker: people who are too small for a line still have an edge */
c*=1.-.30*smoothstep(.70,.96,fr)*(1.-min(1.,rim*1.6))*(1.-.75*skin)*(1.-in_);
c=mix(c,c*vec3(1.36,1.42,1.44)+vec3(.05,.05,.055),ffRing*mix(.45,.95,lit)*(1.-in_));
c=mix(c,b*.42+vec3(.02,.01,.05),in_*hair);
/* skin: a warm shade where the cheek turns away, and never a grey or a violet one */
#if defined(FF_HEAD)||defined(FF_FAR)
{float on=skin*smoothstep(.85,1.,ffK);
#ifdef FF_FAR
on*=vWho.w;
#endif
c*=mix(vec3(1.),mix(vec3(.84,.78,.77),vec3(.965,.80,.745),smoothstep(.42,.67,dot(b,ffW))),on*smoothstep(.52,.97,fr)*.62);c.b=min(c.b,mix(1.,c.r*.86,on));}
#endif
`;
const TONE = `
vec3 c=mix(b*(mix(.56,.46,smoothstep(.10,.45,dot(b,ffW)))+.14*vFine)+vec3(.016,.010,.032),vec3(.60,.33,.29)*mix(.5,1.,smoothstep(.35,.85,dot(b,ffW))),skin);float lit=1.;
`;
const END = `
vec3 col=ffLight(c);
/* what belongs to the light of the scene: its colour, its strength, the lamps of the street, windows behind */
#ifndef FF_LINE
ffTa=mix(ffTa,vec3(1.),.6*ffHue);
#endif
col*=mix(ffTa,ffT,lit)*ffE;
#ifndef FF_LINE
{vec3 l=ffLight(b);col+=l*uLamp*(.55+.45*lit);col+=(l*.75+.10)*uBackC*(1.-in_)*smoothstep(.40,.56,fr)*smoothstep(.10,.42,dot(N,uBackD));}
#else
col+=ffLight(c)*uLamp;
#endif
reflectedLight.directDiffuse=ffArrive(col);
`;

/* ---------- the materials ---------- */
/* what: "head" | "hair" | "cloth" | "far"; u: {uBones, uWords} of the crowd and what the part needs {uPic, uSlots, uFace, uCells, uFringe, uFringes}; line: the line round it; hem: goes under the top;
   under: legs under a skirt, u.uUnder = the height from which nothing of them is ever drawn, whatever the skirt does (less than 0: a top tucked into an overall, below that height nothing of its trunk is drawn);
   lap: a top whose knitted band lies on the thighs of whoever sits (extras.lap), or what is worn over it: straps move with the cloth;
   skirt: a part that hangs on the skirt bones (hangs). Only its program knows how cloth lies over the thighs: that is the longest piece of all of this, and a phone has to make it for every program anew */
export function partMat(what, u, {line = false, hem = false, under = false, skirt = false, lap = 0, two = true, clear} = {}) {
	const m = new THREE.MeshLambertMaterial({color: "#ffffff", side: line ? THREE.BackSide : two ? THREE.DoubleSide : THREE.FrontSide}),
		D = (m.defines = {});
	if (what === "head") D.FF_HEAD = 1;
	if (what === "hair") D.FF_HAIR = 1;
	if (what === "far") D.FF_FAR = 1;
	if (line) D.FF_LINE = 1;
	if (under) D.FF_UNDER = 1;
	if (skirt) D.FF_SKIRT = 1;
	/* glass (extras.clear: which of the three colours it is): one can see through it, and it has no line */
	if (clear != null) {
		D.FF_CLEAR = "rgb"[clear];
		m.transparent = m.forceSinglePass = !line;
	}
	/* byLamp: the light of the lamps is already in here; person: nothing of the furniture (js/app/scene3d.js) */
	m.userData = {uniforms: u, byLamp: true, person: true};
	/* so that the scene can send the pictures to the graphics chip before the first frame */
	m.faceMap = u.uFace?.value || u.uPic?.value || null;
	m.onBeforeCompile = s => {
		Object.assign(s.uniforms, u, {uBackD: BACK.dir, uBackC: BACK.col, uLamp: LAMP, uHem: {value: +hem}, uLap: {value: +lap}});
		if (line) s.uniforms.uLine = u.uLine;
		s.vertexShader =
			(line ? "uniform vec2 uLine;attribute vec4 aLine;varying float vFine;\n" : "") +
			VERT +
			s.vertexShader
				.replace("#include <beginnormal_vertex>", `ffLoad();vec3 objectNormal=ffTurn(normal);vRestN=normal;
#ifdef FF_LINE
if(dot(aLine.xyz,aLine.xyz)>.1)objectNormal=ffTurn(aLine.xyz);
#endif
#if !defined(FF_HEAD)&&!defined(FF_HAIR)
ffOnLap(position,objectNormal);
#endif
#ifdef FF_SKIRT
ffSkirt(position,normal,texelFetch(uWords,ivec2(${HEM},int(aWho.x+.5)),0));objectNormal=mix(objectNormal,ffLapN,ffLapW);
#endif`)
				.replace(
					"#include <begin_vertex>",
					`vec3 transformed=position;
#if !defined(FF_HEAD)&&!defined(FF_HAIR)
if(uHem>1.5)transformed=ffFlat(transformed);else if(uHem>.5)transformed=ffHem(transformed);
#endif
#ifdef FF_HAIR
transformed=ffHat(transformed);
#endif
#ifdef FF_HEAD
transformed=ffEars(transformed);
#endif
vRest=transformed;transformed=ffPut(transformed);
#if !defined(FF_HEAD)&&!defined(FF_HAIR)
transformed+=ffLie;
#endif
#ifdef FF_SKIRT
transformed=mix(transformed,ffLapP,ffLapW);
#endif
vec4 ffw_=
#ifdef FF_FAR
aWords;vAmount=aAmount;
#else
uSlots;vPic=uv;
#endif
vC0=vec4(ffWord(ffw_.x,aWho),ffKind(ffw_.x));vC1=vec4(ffWord(ffw_.y,aWho),ffKind(ffw_.y));
#ifndef FF_HEAD
vC2=vec4(ffWord(ffw_.z,aWho),ffKind(ffw_.z));vC3=vec4(ffWord(ffw_.w,aWho),ffKind(ffw_.w));
#if !defined(FF_HAIR)&&!defined(FF_FAR)
if(ffBag>0.){vC1=mix(vC1,vC0,ffBag);vC2=mix(vC2,vC0,ffBag);vC3=mix(vC3,vC0,ffBag);}
#endif
#endif
#if defined(FF_HEAD)||defined(FF_HAIR)||defined(FF_FAR)
vWho=vec4(aWho,texelFetch(uBones,ivec2(${ROW - 1},int(aWho.x+.5)),0).x,step(${f4(NO.neck + 0.5)},skinIndex.x)*step(skinIndex.x,${f4(NO.head + 0.5)}));
#ifdef FF_HEAD
vWho.w=1.;
#endif
#endif
#if defined(FF_HEAD)||defined(FF_HAIR)||defined(FF_FAR)
vec3 ffBallAt=ffAt(${NO.head},${v3(BALL)});
{vec4 q=vec4(ffBallAt,1.);vec3 f=ffAt(${NO.head},${v3([BALL[0], BALL[1], BALL[2] - 1])})-ffBallAt;
#ifdef USE_INSTANCING
q=instanceMatrix*q;f=mat3(instanceMatrix)*f;
#endif
vec4 w=vec4(transformed,1.);
#ifdef USE_INSTANCING
w=instanceMatrix*w;
#endif
vBall=mat3(modelViewMatrix)*(w.xyz-q.xyz);vFront=normalize(normalMatrix*f);}
#endif
`
				)
				.replace("#include <project_vertex>", "#include <project_vertex>\n" + SEE + LINE)
				.replace("#include <shadowmap_vertex>", "#include <shadowmap_vertex>\n" + SHADOW)
				.replace("#include <normal_pars_vertex>", NORMAL);
		const f = (line ? "varying float vFine;\n" : "") + FRAG + s.fragmentShader.replace("#include <normal_pars_fragment>", NORMAL);
		const a = f.indexOf("#include <lights_lambert_fragment>"),
			e = "#include <lights_fragment_end>",
			z = f.indexOf(e) + e.length;
		s.fragmentShader = f.slice(0, a) + SETUP.replaceAll("FFTINT", ".30") + BASE + FACEON + (line ? TONE : SHINE) + END + f.slice(z);
	};
	m.customProgramCacheKey = () => "folk" + Object.keys(D).join();
	return m;
}
/* the shadow of everybody: a little thinner than the person, so that nobody throws one on their own cheek */
export function shadowMat(u) {
	const d = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide});
	d.onBeforeCompile = s => {
		Object.assign(s.uniforms, u);
		s.vertexShader = BONES + SKIRT + s.vertexShader.replace("#include <begin_vertex>", "ffLoad();ffSkirt(position,normal,vec4(0.));vec3 transformed=mix(ffPut(position-normal*.006),ffLapP-ffLapN*.006,ffLapW);");
	};
	d.customProgramCacheKey = () => "folkshade";
	return d;
}
/* my figure where a house or a train stands before it: only there (GreaterDepth), a dark shape with a pale edge in a fine net, as what melts away in the town (js/world.js).
   k: 0 nothing to 1 all of it */
export function ghostMat(u) {
	const m = new THREE.MeshBasicMaterial({color: "#2b3a78", depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false, fog: false});
	m.userData.k = {value: 0};
	m.onBeforeCompile = s => {
		Object.assign(s.uniforms, u, {uK: m.userData.k});
		s.vertexShader = BONES + SKIRT + "varying vec3 vN,vV;\n" + s.vertexShader.replace("#include <begin_vertex>", "ffLoad();ffSkirt(position,normal,vec4(0.));vec3 transformed=mix(ffPut(position),ffLapP,ffLapW);vN=normalMatrix*ffTurn(normal);vV=(modelViewMatrix*vec4(transformed,1.)).xyz;");
		s.fragmentShader = "varying vec3 vN,vV;uniform float uK;\n" + s.fragmentShader.replace("#include <color_fragment>", `float rim=smoothstep(.62,.42,abs(dot(normalize(vN),normalize(vV))));ivec2 q=ivec2(mod(gl_FragCoord.xy,4.));
float net[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);if((net[q.x+q.y*4]+.5)/16.>uK*mix(.72,1.,rim))discard;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),rim);`);
	};
	m.customProgramCacheKey = () => "folkghost";
	return m;
}

/* ---------- colours of a person ---------- */
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k),
	sat = c => c.map(v => Math.max(0, Math.min(1, v))),
	/* light, red and yellow as the eye measures them */
	lab = c => {
		const [r, g, b] = c.map(v => v ** 2.2),
			y = Math.cbrt(0.2126 * r + 0.7152 * g + 0.0722 * b);
		return [116 * y, 500 * (Math.cbrt(0.4339 * r + 0.3762 * g + 0.1899 * b) - y), 200 * (y - Math.cbrt(0.0177 * r + 0.1095 * g + 0.8727 * b))];
	};
/* the shade on skin, the same numbers as in SHINE: light skin turns to peach, dark skin only darker */
const shadeOf = (s, light = [0.955, 0.78, 0.765]) => {
	const k = Math.max(0, Math.min(1, (s[0] * 0.3 + s[1] * 0.59 + s[2] * 0.11 - 0.42) / 0.25));
	return s.map((v, i) => v * mix([0.77, 0.7, 0.72], light, k)[i]);
};
/* where cloth goes that is too near to skin: khaki, pink, orange, yellow, brown, white */
const COVERS = [[0.61, 0.61, 0.35], [0.93, 0.47, 0.64], [0.98, 0.57, 0.25], [0.99, 0.8, 0.24], [0.42, 0.28, 0.2], [0.99, 0.975, 0.94]];
/* the colours a student picks were made for another light. Skin becomes a little clearer; the light on the hair is a paler, clearer tone of it */
export const tones = {
	/* light skin is a breath of peach and no more; dark skin keeps its depth */
	skin: c => {
		const h = rgb(c),
			t = Math.max(0, Math.min(1, (h[1] - 0.6) / 0.25));
		return sat(h.map((v, i) => 1 - (1 - v) * ([0.872, 0.875, 0.915][i] - [0.072, 0.135, 0.275][i] * t)));
	},
	rosy: c => sat(shadeOf(tones.skin(c), [1, 0.78, 0.76])),
	/* brown is a quiet brown and not an orange, black a soft charcoal in which the strands can be seen; light and coloured hair stays as it is */
	hair: c => {
		const h = rgb(c),
			y = h[0] * 0.3 + h[1] * 0.59 + h[2] * 0.11,
			warm = h[0] > h[1] && h[1] > h[2] ? Math.max(0, Math.min(1, (0.8 - h[0]) / 0.15)) : 0,
			dark = Math.max(0, Math.min(1, (0.35 - y) / 0.2));
		return sat(h.map((v, i) => v + ((y - v) * 0.3 - v * 0.04) * warm + [0.045, 0.045, 0.04][i] * dark));
	},
	light: c => {
		const h = tones.hair(c),
			hi = Math.max(...h);
		return sat(mix(h, [1, 0.96, 0.93], hi > 0.75 ? 0.45 : 0.3).map(v => v * 1.06 + 0.02));
	},
	/* dark cloth is a little lighter than its name, or folds and seams drown in it */
	cloth: c => {
		const h = rgb(c),
			y = h[0] * 0.3 + h[1] * 0.59 + h[2] * 0.11,
			t = Math.max(0, Math.min(1, (0.6 - y) / 0.4)),
			k = t * t * (3 - 2 * t);
		return sat(h.map((v, i) => v + [0.07, 0.062, 0.085][i] * k));
	},
	/* Cloth must never look like bare skin: what is nearer than 27 to the skin beside it or its shade goes the shortest way out: to a clear pink, orange, yellow or brown, or to white, so that cream stays cream and mustard mustard. Khaki, which makes a light colour green, and a dark brown only when all others are much farther. White, grey and cool colours stay. Test: tools/clothcheck.mjs */
	cover: (c, skin) => {
		const x = tones.cloth(c),
			[r, g, b] = x;
		if (!(r > g && r > b && (g - b) / (r - Math.min(g, b)) > -0.28)) return x;
		const from = lab(x),
			own = [skin, shadeOf(skin)].map(lab),
			far = (a, b) => a.reduce((n, v, i) => n + (v - b[i]) ** 2, 0),
			free = l => Math.hypot(l[1], l[2]) <= 10 || own.every(s => far(s, l) >= 740);
		if (free(from)) return x;
		let best = x,
			least = 1e9;
		for (const [i, to] of COVERS.entries())
			for (let k = 1; k < 21; k++) {
				const y = mix(x, to, k / 20),
					l = lab(y),
					d = far(from, l) * [r < 0.8 ? 1 : 5, 1, 1, 1, 3, 1][i];
				if (d >= least) break;
				if (free(l)) [best, least] = [y, d];
			}
		return best;
	},
	plain: rgb
};

/* ---------- the pictures of the faces ---------- */
/* the last ones stay; an older one leaves the graphics chip (a figure that still wears it brings it back by itself) */
const atlases = new Map();
export function atlas(o) {
	const k = JSON.stringify(o);
	if (!atlases.has(k)) {
		for (const [old, a] of atlases) {
			if (atlases.size < 5) break;
			if (a.keep) continue;
			a.tex.dispose();
			atlases.delete(old);
		}
		const a = drawAtlas(o),
			t = new THREE.CanvasTexture(a.canvas);
		/* the smaller drawings, one for each size */
		t.mipmaps = a.levels;
		t.generateMipmaps = false;
		t.premultiplyAlpha = true;
		t.colorSpace = THREE.NoColorSpace;
		t.anisotropy = 8;
		a.tex = t;
		a.keep = a.rows > 1;
		const [, , w, h] = cellAt(0, 0, a.rows);
		a.cells = [Math.round(1 / w), Math.round(1 / h)];
		atlases.set(k, a);
	}
	return atlases.get(k);
}
/* number of a cell, from the upper left */
export const cellNo = (a, row, mood) => {
	const [x, y, w, h] = cellAt(row, Math.max(0, MOODS.indexOf(mood)), a.rows);
	return Math.round((1 - y - h) / h) * a.cells[0] + Math.round(x / w);
};
export {REST, NB, NO};
