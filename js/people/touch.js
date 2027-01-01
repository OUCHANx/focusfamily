/* Focusfamily — where things touch: the soft warm shade on the table, on the pages of the open book, on the keys and on the seat. Dark and narrow where a thing stands, wide and faint further away; under a hand that is lifted it
   grows soft, under the pencil it follows the tip. No shadow map, no picture: every place asks how far the next thing is (boxes, rounds, limbs); one draw call for all desks that are near.
   Everything in metres as the person sees it (js/people/desk.js): 0 between the hips, x to the right, z back. The table is multiplied with the shade: right for every colour and every hour. */
import * as THREE from "three";
import {BOOK, TOP} from "./desk.js";
/* one line of numbers a desk: hand and arm of both sides (wrist, tip of the fingers, elbow), pencil (tip, way), cup, companion, pile of books */
const WIDE = 11,
	f = x => (+x).toFixed(4),
	AWAY = [0, 9, 0];
/* the open book lies there: half its width and depth. A laptop: middle, half its size, height of its keys */
const HALF = [0.155, 0.1],
	LAP = {z: -0.545, x: 0.18, d: 0.125, y: 0.0235};
const VERT = `
attribute float aOn;
uniform highp sampler2D uDesks;uniform vec2 uAway;
varying vec3 vP;flat varying vec4 vD[${WIDE}];flat varying float vOn;flat varying vec2 vWay;
void main(){
int r=gl_InstanceID;for(int i=0;i<${WIDE};i++)vD[i]=texelFetch(uDesks,ivec2(i,r),0);
vec3 p=position;float what=vD[0].w,top=vD[1].w;vOn=aOn;bool none=false;
if(aOn<.5)p.y+=top;
else if(aOn<1.5){none=what>1.5;p=what>.5?vec3(p.x*${f(LAP.x / HALF[0])},top+${f(LAP.y)},p.z*${f(LAP.d / HALF[1])}+${f(LAP.z)}):p+vec3(${f(BOOK[0])},top,${f(BOOK[1])});}
else none=vD[2].w<.5;
vP=p;vWay=uAway*mat2(instanceMatrix[0].xz,instanceMatrix[2].xz);
gl_Position=none?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}
`;
const FRAG = `
varying vec3 vP;flat varying vec4 vD[${WIDE}];flat varying float vOn;flat varying vec2 vWay;
uniform vec3 uPile;uniform vec2 uPileM;
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
/* d: how far beside the foot of a thing, h: how high its underside hangs over this place, tall: how high the thing is */
float soft(float d,float h,float tall){float s=length(vec2(max(d,0.),h));return .42*exp(-s/.0055)+.44*exp(-s/.021)+(.22+.9*tall)*exp(-s/(.046+.26*tall));}
/* something that stands there: its foot, and its shade a little to the side away from the light */
#define STANDS(D,P,T) max(soft(D(P),0.,T),(.30+.9*T)*(1.-smoothstep(-.006,.012+.12*T,D((P)-vWay*T*1.2))))
/* the same for a small round thing (D: how far beside it, O: its middle): its shade begins at the foot and reaches as far as the light says. Were it only moved, it would lie apart from a foot that is smaller than that way, and the thing would seem to hover */
#define ROUND(D,P,T,O) max(soft(D(P),0.,T),(.30+.9*T)*(1.-smoothstep(-.006,.012+.12*T,D((P)-trail((P)-(O),vWay*T*.9)))))
vec2 trail(vec2 p,vec2 w){return w*clamp(dot(p,w)/max(dot(w,w),1e-6),0.,1.);}
/* a hand or an arm: from a to b, y = its underside, ra and rb = half its width there */
float limb(vec3 p,vec3 a,vec3 b,float ra,float rb){vec2 q=b.xz-a.xz,w=p.xz-a.xz;float t=clamp(dot(w,q)/max(dot(q,q),1e-6),0.,1.),r=mix(ra,rb,t),h=mix(a.y,b.y,t)-p.y,u=max(h,0.);
vec2 v=w-vWay*(u*.4+.008);float k=clamp(dot(v,q)/max(dot(q,q),1e-6),0.,1.);
return max(soft(length(w-q*t)-r,u,.05),.22*exp(-u/.05)*(1.-smoothstep(-.012,.020+.5*u,length(v-q*k)-mix(ra,rb,k))))*smoothstep(-.024,-.009,h);}
float dBook(vec2 p){return box(p-vec2(${f(BOOK[0])},${f(BOOK[1])}),vec2(${HALF.map(f).join()}),.006);}
float dLap(vec2 p){return box(p-vec2(0.,${f(LAP.z)}),vec2(${f(LAP.x)},${f(LAP.d)}),.006);}
float dPile(vec2 p){return box(p-vD[10].xy-uPileM*vD[10].z,uPile.xy*vD[10].z,.006);}
float dCase(vec2 p){vec2 q=turn(p-vec2(.09,-.755),.22);q.x=max(abs(q.x)-.060,0.);return length(q)-.013;}
float dCup(vec2 p){return length(p-vD[8].xz)-.033*vD[8].w;}
float dPal(vec2 p){vec2 q=(p-vD[9].xy)/vec2(1.,.92);return length(q)-.088*vD[9].z;}
void main(){
vec3 p=vP;vec2 q=p.xz;float what=vD[0].w,top=vD[1].w,a=0.,b=0.;
if(vOn<1.5){
/* hands and arms; the pencil goes along */
const vec3 C=vec3(0.,-.016,0.);
a=max(limb(p,vD[0].xyz,vD[1].xyz,.023,.024),limb(p,vD[2].xyz,vD[0].xyz+C,.050,.040));
a=max(a,max(limb(p,vD[3].xyz,vD[4].xyz,.023,.022),limb(p,vD[5].xyz,vD[3].xyz+C,.050,.040)));
if(vD[6].w>.5)b=.7*limb(p,vD[6].xyz,vD[6].xyz+vD[7].xyz*.11,.0008,.0045);
a=max(a,b);
if(vD[8].w>.01)a=1.-(1.-a)*(1.-ROUND(dCup,q,.08,vD[8].xz)*exp(-max(vD[8].y-p.y,0.)/.03));
}
if(vOn<.5){
float k=0.;
if(what<.5)k=STANDS(dBook,q,.02);else if(what<1.5)k=STANDS(dLap,q,.06);
if(vD[10].z>.01)k=1.-(1.-k)*(1.-STANDS(dPile,q,uPile.z*vD[10].z));
if(what!=1.)k=1.-(1.-k)*(1.-STANDS(dCase,q,.05));
if(vD[9].z>.01)k=1.-(1.-k)*(1.-ROUND(dPal,q,.11,vD[9].xy));
a=1.-(1.-a)*(1.-k);
/* the table ends: towards the person, away from them, right, left */
a*=smoothstep(0.,.010,vD[3].w-q.y)*smoothstep(0.,.010,q.y-vD[4].w)*smoothstep(0.,.010,vD[5].w-q.x)*smoothstep(0.,.010,q.x-vD[7].w);
}else if(vOn<1.5){
/* on the paper what lies beside the book throws nothing; it ends with the page */
}else{
/* whoever sits there: both thighs and what is behind them; the hem of a skirt (SKIRT in js/people/look.js) touches the seat all along */
float d,near=.24;
if(vD[2].w>1.5){d=q.y>0.?(length(q/vec2(.196,.170))-1.)*.2:abs(q.x)-.196;near=.34;}
else d=min(box(q-vec2(0.,-.045),vec2(.112,.095),.07),box(q-vec2(0.,-.14),vec2(.122,.10),.03));
a=near*exp(-max(d,0.)/.010)+.30*exp(-max(d,0.)/.05);
}
/* warm: the light that is left comes from the wood around */
vec3 c=mix(vec3(1.),vec3(.34,.15,.14),clamp(a,0.,1.)*.88);
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}
`;
export class Touch {
	/* page: the upper side of the open book (geometry, its middle and its underside at 0), cushion: that of the chair; foot: the lowest book of the pile: half its width and depth, height of the pile, its middle [x, z].
	   away: which way the shade falls (world, metres of a metre of height) */
	constructor(page, {most = 40, cushion = null, foot = [0.1, 0.08, 0.11, 0, 0]} = {}) {
		const quad = (x0, x1, z0, z1, y, on) => ({p: [x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0], i: [0, 1, 2, 0, 2, 3], on}),
			of = (g, on) => ({p: [...g.attributes.position.array], i: [...g.index.array], on}),
			parts = [quad(-0.62, 0.62, -0.98, -0.18, 0.0012, 0), of(page, 1), ...(cushion ? [of(cushion, 2)] : [])],
			P = [],
			I = [],
			O = [];
		for (const q of parts) {
			const from = P.length / 3;
			P.push(...q.p);
			I.push(...q.i.map(i => i + from));
			for (let i = 0; i < q.p.length / 3; i++) O.push(q.on);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
		g.setAttribute("aOn", new THREE.Float32BufferAttribute(O, 1));
		g.setIndex(I);
		this.most = most;
		this.data = new Float32Array(WIDE * most * 4);
		this.tex = new THREE.DataTexture(this.data, WIDE, most, THREE.RGBAFormat, THREE.FloatType);
		this.away = new THREE.Vector2();
		this.mesh = new THREE.InstancedMesh(
			g,
			new THREE.ShaderMaterial({
				uniforms: {uDesks: {value: this.tex}, uPile: {value: new THREE.Vector3(...foot)}, uPileM: {value: new THREE.Vector2(foot[3], foot[4])}, uAway: {value: this.away}},
				vertexShader: VERT,
				fragmentShader: FRAG,
				transparent: true,
				depthWrite: false,
				toneMapped: false,
				polygonOffset: true,
				polygonOffsetFactor: -1,
				polygonOffsetUnits: -2,
				blending: THREE.CustomBlending,
				blendSrc: THREE.ZeroFactor,
				blendDst: THREE.SrcColorFactor,
				blendSrcAlpha: THREE.ZeroFactor,
				blendDstAlpha: THREE.OneFactor
			}),
			most
		);
		this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		Object.assign(this.mesh, {frustumCulled: false, renderOrder: -1, count: 0, visible: false, name: "touch"});
		this.mesh.userData.noCast = this.mesh.userData.moves = 1;
		this.n = 0;
	}
	begin() {
		this.n = 0;
	}
	/* at: where the person sits (Matrix4); J: their joints (js/people/bones.js) or null, hold: the matrix of the pencil in their hand (three rows of four) or null;
	   what: 0 a book, 1 a laptop, 2 nothing lies there; cup: [x, y, z, size]; pal: the companion [x, z, size]; pile: the books beside them [x, z, size]; table: [height, end towards the person, end away from them, left, right] */
	add(at, J, {what = 0, pen = null, cup = null, pal = null, pile = null, table = [TOP, -0.25, -1.2, -0.6, 0.6], seat = 0} = {}) {
		if (this.n >= this.most) return;
		const n = this.n++,
			d = this.data,
			put = (i, a, w) => {
				const k = (n * WIDE + i) * 4;
				d[k] = a[0];
				d[k + 1] = a[1];
				d[k + 2] = a[2];
				d[k + 3] = w;
			};
		this.mesh.setMatrixAt(n, at);
		for (const [L, k] of [
			["R", 0],
			["L", 3]
		]) {
			const x = J?.X,
				on = x && J.hand[L],
				w = on ? x["hand" + L] : AWAY,
				g = on ? x["fing" + L] : AWAY,
				e = x ? x["fore" + L] : AWAY,
				/* a closed hand ends at its knuckles and lies on their lower side, an open one ends with its fingers */
				shut = on && J.curl[L] > 0.8,
				far = shut ? 0.1 : 0.45;
			put(k, [w[0], w[1] - 0.018, w[2]], [what, table[1]][+(k > 0)]);
			put(k + 1, [g[0] + (g[0] - w[0]) * far, g[1] - (shut ? 0.043 : 0.0175), g[2] + (g[2] - w[2]) * far], [table[0], table[2]][+(k > 0)]);
			put(k + 2, [e[0], e[1] - 0.05, e[2]], [seat, table[4]][+(k > 0)]);
		}
		put(6, pen ? [pen[3], pen[7], pen[11]] : AWAY, pen ? 1 : 0);
		put(7, pen ? [pen[1], pen[5], pen[9]] : AWAY, table[3]);
		put(8, cup || AWAY, cup ? cup[3] || 1 : 0);
		put(9, pal || [0, 0, 0], 0);
		put(10, pile || [0, 0, 0], 0);
	}
	end() {
		const {mesh, n, tex} = this;
		mesh.count = n;
		mesh.visible = n > 0;
		if (!n) return;
		mesh.instanceMatrix.clearUpdateRanges();
		mesh.instanceMatrix.addUpdateRange(0, n * 16);
		mesh.instanceMatrix.needsUpdate = true;
		tex.needsUpdate = true;
	}
	dispose() {
		this.mesh.geometry.dispose();
		this.mesh.material.dispose();
		this.mesh.dispose();
		this.tex.dispose();
	}
}
/* the upper side of the open book out of its shape: paper that looks up (alpha 1), without its lines; or of a cushion */
export function pageOf(book, isPaper, z = 0) {
	const p = book.attributes.position,
		q = book.index ? [...book.index.array] : [...Array(p.count).keys()],
		at = new Map(),
		P = [],
		I = [],
		v = i => {
			const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(5)).join();
			if (!at.has(k)) {
				at.set(k, P.length / 3);
				P.push(p.getX(i), p.getY(i) + 0.0007, p.getZ(i) + z);
			}
			return at.get(k);
		},
		a = new THREE.Vector3(),
		b = new THREE.Vector3(),
		c = new THREE.Vector3();
	for (let i = 0; i < q.length; i += 3) {
		const t = [q[i], q[i + 1], q[i + 2]];
		if (!t.every(isPaper)) continue;
		a.fromBufferAttribute(p, t[0]);
		b.fromBufferAttribute(p, t[1]).sub(a);
		c.fromBufferAttribute(p, t[2]).sub(a);
		b.cross(c).normalize();
		if (b.y > 0.3) I.push(...t.map(v));
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
	g.setIndex(I);
	return g;
}
