/* The country outside the town: the ground and the hills around My Home, the greenhouse and the house of the roof terrace. Everything is worked out from the place, no picture
   is loaded. The colours belong to this place and to the hour, not to the light alone: grass turns gold in the evening and blue at night instead of brown and black.
     lawn(THREE, {way, geometry, house, lite})   {mesh, set(part, air)}     way: how far a point p is from the edge of the nearest path (GLSL, below 0: on it)
     hills(THREE, {near, y, seed})               {group, set(row of GRADE)}  two rows of round hills with trees on them
     clouds(THREE, {seed})                       the picture of the sky for these places: clouds of a friendly size, in the numbers js/sky.js reads */
export const GRASS = {
	/* middle, light, dark, tufts and edges, flagstone, second flagstone, between them */
	morning: ["#93d769", "#b6e67c", "#7fcb66", "#58b059", "#fff1d6", "#f3dab2", "#d3b48a"],
	day: ["#93d769", "#b4e878", "#7ecb62", "#58b05a", "#fff1d6", "#f3dab2", "#d3b48a"],
	evening: ["#c4d070", "#eed783", "#a5bb6a", "#7f9a66", "#ffeccf", "#f6d0ac", "#c9a08c"],
	night: ["#7b8ce0", "#93a4f0", "#6876cc", "#5563ba", "#d9d4f6", "#bcb6ea", "#8a86cc"]
};
const HASH = `float gH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float gN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gH(i),gH(i+vec2(1,0)),f.x),mix(gH(i+vec2(0,1)),gH(i+vec2(1,1)),f.x),f.y);}
`;
const LAWN = `
/* wide soft waves of light instead of spots; near by strokes of the brush, tufts and small flowers in patches */
vec3 gLawn(vec2 p){
 float a=fwidth(p.x)+fwidth(p.y),n=gN(p*.085+3.)*.7+gN(p*.26+8.)*.3;
 vec3 c=mix(gC[2],gC[0],smoothstep(.22,.52,n));c=mix(c,gC[1],smoothstep(.50,.80,n)*.85);
#ifndef LITE
 if(a<.5){
  /* strokes: short, slanting, hardly lighter than the grass */
  vec2 q=vec2(p.x+p.y*.35,p.y)*vec2(1.5,.62);float r=floor(q.y),x=q.x+gH(vec2(r,3.))*9.;vec2 i=vec2(floor(x),r),f=vec2(fract(x)-.5,fract(q.y)-.5);
  float d=length(f*vec2(2.6-1.1*gH(i),2.5)),w=fwidth(d);c=mix(c,gH(i+5.)<.5?gC[1]:gC[2],(1.-smoothstep(.62-w,.62+w,d))*step(.42,gH(i+11.))*.42*(1.-smoothstep(.2,.5,a)));}
 if(a<.2){
  vec2 q=p/.95,i=floor(q),f=(fract(q)-.5-(vec2(gH(i+3.),gH(i+9.))-.5)*.6)*.95;float g=0.;
  for(int j=-1;j<2;j++){float y=(-f.y+.11)/.24,x=f.x-float(j)*(.035+.06*y);g=max(g,(1.-smoothstep(.02*(1.-y),.02*(1.-y)+a*.6,abs(x)))*step(0.,y)*step(y,1.));}
  c=mix(c,gC[3],.7*g*step(.5,gH(i))*(1.-smoothstep(.08,.2,a)));}
 if(a<.3){
  vec2 q=p/.52,i=floor(q);float t=gH(i+21.),d=length(fract(q)-.5-(vec2(gH(i+5.),gH(i+8.))-.5)*.6)*.52,patchy=smoothstep(.52,.66,gN(p*.17+4.));
  vec3 fl=t<.80?vec3(1.):t<.90?vec3(1.,.72,.16):vec3(1.,.42,.58);
  c=mix(c,mix(fl,vec3(1.,.66,.10),1.-smoothstep(.016,.016+a*.5,d)),step(.62,t)*patchy*(1.-smoothstep(.055,.055+a*.7,d))*(1.-smoothstep(.12,.3,a)));}
#endif
 return c;}
float gSeg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
vec3 gStone(vec2 q){
#ifdef LITE
 return mix(gC[4],gC[5],.4);
#else
 q*=1.35;vec2 i=floor(q),f=fract(q),m=i;float w0=fwidth(q.x)+fwidth(q.y);if(w0>.9)return mix(gC[4],gC[5],.4);
 float d1=9.,d2=9.;
 for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),r=g+vec2(gH(i+g),gH(i+g+17.))*.62+.19-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;m=i+g;}else if(d<d2)d2=d;}
 float e=sqrt(d2)-sqrt(d1),w=fwidth(e)+.008,far=1.-smoothstep(.35,.9,w0);
 return mix(mix(gC[4],gC[5],mix(.4,gH(m+5.),far)),gC[6],(1.-smoothstep(.07-w,.07+w,e))*far*.85);
#endif
}
`;
export function lawn(THREE, {way = "99.", geometry = null, house = null, lite = false} = {}) {
	const C = {value: GRASS.day.map(c => new THREE.Color(c))},
		air = {value: new THREE.Color(1, 1, 1)},
		m = new THREE.MeshLambertMaterial();
	m.name = "lawn";
	m.customProgramCacheKey = () => "lawn" + lite + way + house;
	m.onBeforeCompile = s => {
		Object.assign(s.uniforms, {gC: C, gAir: air});
		s.vertexShader =
			"varying vec2 vG;\n" +
			s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvG=(modelMatrix*vec4(position,1.)).xz;");
		s.fragmentShader = s.fragmentShader
			.replace(
				"#include <lights_lambert_pars_fragment>",
				`#include <lights_lambert_pars_fragment>
${lite ? "#define LITE\n" : ""}varying vec2 vG;uniform vec3 gC[7],gAir;
${HASH}${LAWN}float gWay(vec2 p){return ${way};}`
			)
			.replace(
				"#include <color_fragment>",
				`#include <color_fragment>
{vec2 p=vG;float px=length(fwidth(p)),e=gWay(p)+(gN(p*1.35)-.5)*.34,on=1.-smoothstep(-px*.7,px*.7,e);
 vec3 c=on<1.?gLawn(p):gC[3];c=mix(c,gC[3],(1.-smoothstep(.10,.10+px,e))*.8);
 if(on>0.){vec3 s=gStone(p);c=mix(c,mix(s,s*vec3(.88,.83,.90),smoothstep(-.18-px,-.18+px,e)),on);}
 ${house ? `{vec2 a=abs(p)-vec2(${(house[0] / 2).toFixed(2)},${(house[1] / 2).toFixed(2)});float s=length(max(a,0.));c*=mix(vec3(1.),vec3(.52,.50,.72),exp(-s*.75));}` : ""}
 diffuseColor.rgb=c*gAir;}`
			);
	};
	const mesh = new THREE.Mesh(geometry || new THREE.CircleGeometry(200, 40).rotateX(-Math.PI / 2), m);
	mesh.name = "lawn";
	mesh.userData.noCast = 1;
	return {
		mesh,
		material: m,
		/* air: [r, g, b], for places whose own lamps must not light the ground outside */
		set(part, a = [1, 1, 1]) {
			GRASS[part].forEach((c, i) => C.value[i].set(c));
			air.value.setRGB(...a);
		}
	};
}
/* always the same places */
const dice = r => () => (r = (r * 16807) % 2147483647) / 2147483647;
/* two rows of round hills. near: how far away the first row stands; the second one stands half as far again and higher. y: the height of their feet */
export function hills(THREE, {near = 66, y = -3, seed = 7, high = 1} = {}) {
	const R = dice(seed),
		group = new THREE.Group(),
		rows = [];
	for (const [k, [r, n, h0, h1]] of [
		[near, 9, 5, 7],
		[near * 1.45, 7, 11, 11]
	].entries()) {
		const bump = [...Array(n)].map((_, i) => [((i + R() * 0.7) / n) * Math.PI * 2, (0.55 + R() * 0.35) * (6.2832 / n), (h0 + R() * h1) * high]),
			top = a => {
				let s = 0;
				for (const [b, w, h] of bump) {
					const d = Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI) / w;
					if (d < 1) s += Math.pow(h * Math.cos((d * Math.PI) / 2) ** 1.5, 3);
				}
				return Math.cbrt(s) + 1.5 * high;
			},
			N = 144,
			P = [],
			C = [],
			I = [],
			/* the foot lies in the haze, the ridge catches the light */
			S = [
				[0.72, 0, 1.12],
				[0.86, 0.62, 1],
				[0.95, 0.92, 1.02],
				[1, 1, 1.1],
				[1.06, 0.9, 1.1]
			];
		for (const [q, f, l] of S)
			for (let i = 0; i <= N; i++) {
				const a = (i / N) * Math.PI * 2;
				P.push(Math.sin(a) * r * q, y + top(a) * f, Math.cos(a) * r * q);
				C.push(l, l, l);
			}
		for (let j = 0; j + 1 < S.length; j++)
			for (let i = 0; i < N; i++) {
				const a = j * (N + 1) + i,
					b = a + N + 1;
				I.push(a, a + 1, b, a + 1, b + 1, b);
			}
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
		g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
		g.setIndex(I);
		const m = new THREE.MeshBasicMaterial({vertexColors: true, fog: false, side: THREE.DoubleSide}),
			hill = new THREE.Mesh(g, m);
		hill.renderOrder = 1 - k;
		hill.userData.noCast = 1;
		group.add(hill);
		/* trees on the ridge, in rows and small groups */
		const list = [];
		for (let i = 0; i < (k ? 26 : 34); i++) {
			const a0 = R() * Math.PI * 2,
				c = 1 + Math.floor(R() * 4);
			for (let j = 0; j < c; j++) {
				const a = a0 + (j * (1.9 + R())) / r,
					q = R() < 0.6 ? 0.985 : 0.8 + R() * 0.17,
					i1 = S.findIndex(s => s[0] >= q),
					[qa, fa] = S[i1 - 1],
					[qb, fb] = S[i1],
					f = fa + ((fb - fa) * (q - qa)) / (qb - qa);
				list.push([Math.sin(a) * r * q, y + top(a) * f, Math.cos(a) * r * q, (1 + R() * 0.8) * (k ? 1.25 : 1.05)]);
			}
		}
		const b = new THREE.IcosahedronGeometry(1, 1),
			bp = b.attributes.position,
			bc = [];
		for (let i = 0; i < bp.count; i++) {
			const l = bp.getY(i) * 0.75 + bp.getX(i) * -0.35 > 0.25 ? 1.12 : 0.9;
			bc.push(l, l, l);
		}
		b.setAttribute("color", new THREE.Float32BufferAttribute(bc, 3));
		const tm = new THREE.MeshBasicMaterial({vertexColors: true, fog: false}),
			im = new THREE.InstancedMesh(b, tm, list.length),
			o = new THREE.Object3D();
		list.forEach(([x, h, z, s], i) => {
			o.position.set(x, h + s * 0.55, z);
			o.scale.set(s, s * 1.12, s);
			o.updateMatrix();
			im.setMatrixAt(i, o.matrix);
		});
		im.userData.noCast = 1;
		im.renderOrder = 1 - k;
		group.add(im);
		rows.push([m, tm]);
	}
	return {
		group,
		set(q) {
			for (const [k, [m, t]] of rows.entries()) {
				m.color.set(q.hills[k ? 0 : 1]);
				t.color.copy(m.color).multiplyScalar(k ? 0.93 : 0.86);
			}
		}
	};
}
/* soft heaps with a flat foot, 9 to 24 degrees wide, higher ones smaller; red: how light a point is, green: how much cloud (js/sky.js) */
export async function clouds(W, wait) {
	const H = W / 8,
		D = W / 360,
		R = dice(11),
		c = document.createElement("canvas");
	c.width = W;
	c.height = H;
	const g = c.getContext("2d");
	g.fillStyle = "#000";
	g.fillRect(0, 0, W, H);
	const cloud = (deg, up, w, h) => {
		const n = 4 + Math.round(w / 6),
			puffs = [];
		for (let i = 0; i < n; i++) {
			const u = ((i + 0.5) / n) * 2 - 1,
				r = h * D * (0.3 + 0.34 * (1 - u * u)) * (0.85 + R() * 0.3);
			puffs.push([deg * D + u * w * D * 0.42, H - up * D - r * 0.78, r]);
		}
		const e = Math.max(...puffs.map(p => p[2]));
		for (const x0 of [-W, 0, W]) {
			g.save();
			g.beginPath();
			g.rect(x0 + (deg - w) * D, 0, w * 2 * D, H - up * D);
			g.clip();
			/* three tones: the shade below, the body, the light on the upper left */
			for (const [v, dx, dy, k] of [
				[70, 0, 0, 1],
				[140, -0.05, -0.16, 0.9],
				[235, -0.14, -0.3, 0.72]
			]) {
				g.fillStyle = `rgb(${v},255,0)`;
				g.beginPath();
				for (const [x, y, r] of puffs) {
					g.moveTo(x0 + x + dx * r + r * k, y + dy * r);
					g.arc(x0 + x + dx * r, y + dy * r, r * k, 0, 7);
				}
				if (!dx) g.rect(x0 + (deg - w * 0.46) * D, H - up * D - e * 0.5, w * 0.92 * D, e * 0.5);
				g.fill();
			}
			g.restore();
		}
	};
	for (let i = 0; i < 9; i++) cloud(((i + R() * 0.7) / 9) * 360, 22 + R() * 14, 8 + R() * 6, 2.6 + R() * 1.6);
	await wait?.();
	for (let i = 0; i < 11; i++) cloud(((i + R() * 0.7) / 11) * 360, 8 + R() * 9, 13 + R() * 11, 4.6 + R() * 3);
	await wait?.();
	for (let i = 0; i < 15; i++) cloud(((i + R() * 0.7) / 15) * 360, 1 + R() * 3, 10 + R() * 9, 2.4 + R() * 1.6);
	return c;
}
