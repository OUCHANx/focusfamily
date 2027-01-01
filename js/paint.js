/* What the rooms are painted with: floors, walls, wood, rugs and leaves, drawn by the material from the place in the room (metres), so that no picture is loaded and every line
   stays clean at every size: it fades before it gets thinner than a point. The light comes from js/toon.js.
   paints(THREE) -> {paint(kind, {a, b, c, s, k, uv}), heap(balls, detail, seed), blades(list), leaves(colour)} : one material for the same kind and colours, so that shapes are drawn together.
     a main colour, b second colour or line, c accent    s size (1 = as drawn)    k free number of the kind    uv 1: from the corners of the shape instead of the room */
export const K = {
	white: "#ffffff", milk: "#fffaf0", cream: "#fbeed3", peach: "#ffd9b8", sand: "#f1dcb6", stone: "#cfd0e0", stoneD: "#a5a8c4",
	coral: "#ff8d6e", coralD: "#e8674f", red: "#ea5463", rose: "#f77f9f", pink: "#ffb3c8", pinkL: "#ffdbe4", gold: "#f7c64e", yellow: "#ffe08a",
	mint: "#74cf93", mintL: "#b9ecd2", sage: "#8fc7a4", leafD: "#3f9d6c", teal: "#35b3c2", tealD: "#1f8ba3", sky: "#8ccdf5", blue: "#4f8fe0",
	navy: "#34407a", navyD: "#262c57", peri: "#8598ea", lilac: "#c9b8f2", plum: "#8a63b8", wood: "#b97c50", woodL: "#e0ac78", woodP: "#f0cd9c", woodD: "#84543a",
	soil: "#8a5c44", terra: "#d98a63", ink: "#3a3350", metal: "#7d86ad", brick: "#e58a6a", leaf1: "#6cc65f", leaf2: "#9ad65a", leaf3: "#3fae78", blossom: "#ffb6cf"
};
const HEAD = `varying vec3 vWp,vWn;varying vec2 vPu;uniform vec3 uA,uB,uC;uniform float uS,uK;float wAdd=0.;
float wH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float wH3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec3 wH33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float wN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wH(i),wH(i+vec2(1,0)),f.x),mix(wH(i+vec2(0,1)),wH(i+vec2(1,1)),f.x),f.y);}
/* a line on every whole number of x, half as wide as w */
float wL(float x,float w){float a=fwidth(x);return (1.-smoothstep(w,w+a*1.2,abs(fract(x-.5)-.5)))*(1.-smoothstep(.25,.7,a));}
float wFar(float x){return 1.-smoothstep(.3,.8,fwidth(x));}
float wE(float d){float a=fwidth(d)*.75+1e-4;return 1.-smoothstep(-a,a,d);}
/* a star with five points: below 0 inside */
float wStar(vec2 p,float r){const vec2 k1=vec2(.809017,-.587785),k2=vec2(-.809017,-.587785);p.x=abs(p.x);p-=2.*max(dot(k1,p),0.)*k1;p-=2.*max(dot(k2,p),0.)*k2;p.x=abs(p.x);p.y-=r;
 vec2 ba=.52*vec2(.587785,.809017)-vec2(0.,1.);float h=clamp(dot(p,ba)/dot(ba,ba),0.,r);return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y)-r*.10;}
vec3 wShade(vec3 c){return c*vec3(.76,.70,.84);}
`;
/* p: metres on the surface (across, up). c: the colour so far (uA) */
const KIND = {
	/* floor boards, broad and calm: k 1 = they run from front to back, 2 = upright on a wall */
	boards: `if(uK>.5)p=p.yx;if(uK>1.5&&vUp<.5)p=p.yx;p/=uS;float ro=floor(p.y/.30),x=p.x/2.1+wH(vec2(ro,3.))*3.;vec2 id=vec2(floor(x),ro);float f=wFar(p.y/.30);
 c*=mix(1.,mix(.93,1.05,wH(id+3.)),f);c=mix(c,uB,max(wL(p.y/.30,.035),wL(x,.006))*.55);
 float g=wFar(p.y*17.);if(g>0.)c=mix(c,uB,smoothstep(.70,.76,wN(vec2(p.x*1.1+id.y*7.,p.y*17.)))*.16*g);`,
	panels: `if(vUp>.5)return c;float x=p.x/(.34*uS);c*=mix(1.,mix(.96,1.03,wH(vec2(floor(x),3.))),wFar(x));c=mix(c,uB,wL(x,.045)*.7);`,
	/* blocks of short boards that turn from square to square */
	parquet: `p/=.92*uS;vec2 q=floor(p),f=fract(p);if(mod(q.x+q.y,2.)>.5)f=f.yx;float t=f.y*4.,i=floor(t),far=wFar(p.x*4.);
 c*=mix(1.,mix(.92,1.06,wH(q*3.+i)),far);vec2 e=min(f,1.-f);float l=max(wL(t,.035),wE(min(e.x,e.y)-.012));c=mix(c,uB,l*.36*far);`,
	/* two colours of tiles, each with soft corners */
	check: `p/=.80*uS;vec2 q=floor(p),f=abs(fract(p)-.5);float far=wFar(p.x);c=mix(c,uB,mix(.5,mod(q.x+q.y,2.),far));c*=mix(1.,mix(.97,1.03,wH(q)),far);
 float d=length(max(f-.40,0.))-.075;c=mix(mix(uA,uB,.5)*vec3(.93,.89,.92),c,mix(1.,wE(d),far));`,
	/* a painted wall whose bricks look through here and there */
	brick: `vec2 q=vec2(p.x/.44,p.y/.20)/uS;float ro=floor(q.y);q.x+=.5*mod(ro,2.);vec2 id=floor(q),f=(abs(fract(q)-.5))*vec2(.44,.20);float far=wFar(q.y),d=length(max(f-vec2(.17,.055),0.))-.028;
 float on=step(uK,wN(id*vec2(.33,.27)+vec2(9.,2.)))*step(.16,wH(id+5.));vec3 t=uB*mix(.92,1.07,wH(id+1.));c=mix(c,mix(wShade(c),t,wE(d)*.9+.1),on*wE(d-.0)*mix(.35,1.,far));`,
	stripe: `float x=p.x/(.62*uS);c=mix(c,uB,smoothstep(-.5,.5,(abs(fract(x)-.5)-.25)/fwidth(x)));`,
	/* wallpaper: small stars and dots in rows */
	stars: `vec2 q=p/(.62*uS);q.x+=.5*mod(floor(q.y),2.);vec2 id=floor(q),f=fract(q)-.5;float far=wFar(q.x*3.),h=wH(id+11.);float d=h>uK?wStar(f,.15+.05*fract(h*9.)):length(f)-.045;c=mix(c,uB,wE(d)*far);`,
	dots: `vec2 q=p/(.30*uS);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-.5;c=mix(c,uB,wE(length(f)-.13)*wFar(q.x));`,
	/* wood of furniture: a few clean lines of grain along the longer way */
	wood: `if(vUp<.5)p=p.yx;p/=uS;float far=wFar(p.y*13.);if(far>0.)c=mix(c,uB,(smoothstep(.64,.70,wN(vec2(p.x*.9+floor(p.y*.7)*3.,p.y*13.)))*.24+smoothstep(.74,.80,wN(vec2(p.x*1.7+5.,p.y*26.)))*.14)*far);`,
	/* a carpet with a soft check and small stars woven in */
	carpet: `vec2 q=p/(1.10*uS);vec2 id=floor(q),f=fract(q)-.5;c*=1.+.05*(mod(id.x+id.y,2.)-.5);float h=wH(id+4.);vec2 o=(vec2(wH(id),wH(id+9.))-.5)*.5;float far=wFar(q.x*4.);
 float d=h>.45?wStar((f-o)*mat2(.92,.39,-.39,.92),.10+.05*h):length(f-o)-.026;c=mix(c,uB,wE(d)*far*(h>.45?.95:.7));`,
	/* rush mats with their cloth edge lie in a picture; this one is for the round rug: rings and a star in the middle (corners of the shape: 0 to 1) */
	rug: `vec2 q=(vPu-.5)*2.;float r=length(q),d=wStar(vec2(q.x,q.y),.50);c=mix(c,uB,wE(abs(r-.86)-.055));c=mix(c,uC,wE(abs(r-.70)-.016));c=mix(c,uC,wE(d-.03));float a=atan(q.y,q.x)*uK/6.2832;c=mix(c,uC,wE(length(vec2((fract(a)-.5)*5.4/uK*1.0,r-.86))-.026));`,
	/* a long runner: border lines, a row of stars. uv 0 to 1, k: how many times longer than wide */
	runner: `vec2 q=vec2(vPu.x-.5,vPu.y*uK),e=vec2(.5-abs(q.x),min(vPu.y,1.-vPu.y)*uK);float m=min(e.x,e.y);c=mix(c,uC,wE(abs(m-.09)-.022));c=mix(c,uB,wE(m-.045));vec2 f=vec2(q.x,fract(q.y/.72)-.5);f.y*=.72;float n=mod(floor(q.y/.72),2.);
 if(e.y>.30)c=mix(c,n<.5?uC:uB,wE(n<.5?wStar(f,.20):abs(f.x)+abs(f.y)-.10));`,
	/* scallops like petals laid on each other */
	petals: `vec2 q=vec2(p.x/.42,p.y/.24)/uS;float ro=floor(q.y);q.x+=.5*mod(ro,2.);vec2 f=vec2(fract(q.x)-.5,fract(q.y));float far=wFar(q.x*2.),d=length(vec2(f.x,(f.y-1.)*.62))-.50;
 float d2=length(vec2(f.x,(f.y-1.)*.62))-.44;vec3 lo=mix(uA,uB,.5*mod(ro,2.)),hi=mix(uA,uB,.5*mod(ro+1.,2.));c=mix(mix(uA,uB,.25),mix(lo*vec3(.93,.90,.95),mix(uC,hi,wE(d2)),wE(d)),far);`,
	blade: `float x=abs(vPu.x-.5)*2.;c=mix(uA,uB,step(.5,vPu.x)*.55);c=mix(c,uC,wE(x-.07)*.8);float v=abs(fract(vPu.y*7.-x*1.3)-.5);c=mix(c,uC,(1.-smoothstep(.0,.10,v))*.25*wFar(vPu.y*7.));`,
	/* clumps of leaves: light tips, a leafy edge between light and shade */
	leaf: `float a=length(fwidth(vWp))*uS,far=1.-smoothstep(.35,1.1,a);float d9=.38,h=0.;if(far>0.){d9=9.;vec3 qq=vWp*uS,i=floor(qq-.5),f=qq-i,at=i;for(int k=0;k<8;k++){vec3 g=vec3(float(k&1),float((k>>1)&1),float(k>>2)),r=g+wH33(i+g)*.7+.15-f;float e=dot(r,r);if(e<d9){d9=e;at=i+g;}}h=wH3(at+113.1);}
 float lx=1.-d9,j=(clamp(lx,0.,1.)-.62)*far,d=0.;
#if NUM_DIR_LIGHTS > 0
 d=dot(normalize(vNormal),directionalLights[0].direction);
#endif
 wAdd=j*.24;d+=j*.55+(h-.5)*.10*far;float w=fwidth(d)+.01;c=mix(c,uB,smoothstep(.62-w,.62+w,d)*.6);w=fwidth(lx)+.01;c=mix(c,uB,smoothstep(.90-w,.90+w,lx)*step(.62,h)*.6*far);c=mix(c,uC,smoothstep(.93-w,.93+w,lx)*step(uK,h)*far);`
};
export function paints(THREE) {
	const had = new Map();
	const paint = (kind, {a = K.cream, b = K.woodD, c = K.gold, s = 1, k = 0, uv = 0, ...more} = {}) => {
		const key = [kind, a, b, c, s, k, uv, JSON.stringify(more)].join("|");
		if (had.has(key)) return had.get(key);
		const m = new THREE.MeshLambertMaterial(more),
			u = {uA: {value: new THREE.Color(a)}, uB: {value: new THREE.Color(b)}, uC: {value: new THREE.Color(c)}, uS: {value: s}, uK: {value: k}};
		m.userData.paint = kind;
		m.onBeforeCompile = sh => {
			Object.assign(sh.uniforms, u);
			sh.vertexShader =
				"varying vec3 vWp,vWn;varying vec2 vPu;\n" +
				sh.vertexShader.replace(
					"#include <begin_vertex>",
					`#include <begin_vertex>
{mat4 wm=modelMatrix;
#ifdef USE_INSTANCING
wm=wm*instanceMatrix;
#endif
vWp=(wm*vec4(position,1.)).xyz;vWn=mat3(wm)*normal;vPu=uv;}`
				);
			sh.fragmentShader = sh.fragmentShader
				.replace(
					"#include <lights_lambert_pars_fragment>",
					`#include <lights_lambert_pars_fragment>
${HEAD}vec3 wPaint(vec3 c){vec3 aN=abs(vWn);float vUp=step(max(aN.x,aN.z),aN.y);vec2 p=${uv ? "vPu" : "vUp>.5?vWp.xz:aN.x>aN.z?vWp.zy:vWp.xy"};
${KIND[kind]}
return c;}`
				)
				.replace("#include <color_fragment>", "diffuseColor.rgb*=wPaint(uA);\n#include <color_fragment>\nffAo=1.+wAdd;");
		};
		/* both sides of a long leaf take the light of its upper side */
		if (kind === "blade") {
			m.side = THREE.DoubleSide;
			const f = m.onBeforeCompile;
			m.onBeforeCompile = sh => {
				f(sh);
				sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;");
			};
		}
		m.customProgramCacheKey = () => "paint-" + kind + uv;
		/* the same picture with the soft shade that a shape brings in its corners */
		m.clone = () => paint(kind, {a, b, c, s, k, uv, ...more, vertexColors: true});
		had.set(key, m);
		return m;
	};
	/* leaves like a summer cloud: soft balls [x, y, z, size or [w, h, d]] that keep their edges; what lies inside another ball is left out */
	const heap = (balls, detail = 2, seed = 1) => {
		let r = seed * 7919 + 11;
		const rr = () => (r = (r * 16807) % 2147483647) / 2147483647,
			B = balls.map(([x, y, z, q]) => [x, y, z, ...[].concat(q, q, q).slice(0, 3)]),
			ico = new THREE.IcosahedronGeometry(1, detail),
			V = ico.attributes.position,
			P = [],
			N = [],
			v = new THREE.Vector3(),
			n = new THREE.Vector3(),
			q = new THREE.Quaternion();
		B.forEach((b, i) => {
			q.set(rr() - 0.5, rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize();
			const f = [rr() * 6, rr() * 6, rr() * 6];
			for (let t = 0; t < V.count; t += 3) {
				const p = [],
					o = [];
				let inside = 0;
				for (let k = 0; k < 3; k++) {
					v.fromBufferAttribute(V, t + k).normalize().applyQuaternion(q);
					const w = 1 + 0.03 * (Math.sin(v.x * 5 + f[0]) + Math.sin(v.y * 6 + f[1]) + Math.sin(v.z * 5 + f[2]));
					const x = b[0] + v.x * b[3] * w,
						y = b[1] + v.y * b[4] * w,
						z = b[2] + v.z * b[5] * w;
					n.set(v.x / b[3], v.y / b[4], v.z / b[5]).normalize();
					p.push(x, y, z);
					o.push(n.x, n.y, n.z);
					if (B.some((c, j) => j !== i && ((x - c[0]) / c[3]) ** 2 + ((y - c[1]) / c[4]) ** 2 + ((z - c[2]) / c[5]) ** 2 < 0.93)) inside++;
				}
				if (inside < 3) {
					P.push(...p);
					N.push(...o);
				}
			}
		});
		ico.dispose();
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
		g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
		return g;
	};
	/* long bent leaves: [x, y, z, turn, length, width, how steep it starts (0 flat, 1 upright), how far it bends down] */
	const blades = list => {
		const P = [],
			N = [],
			U = [],
			I = [],
			n = 7;
		for (const [x0, y0, z0, a, len, wide, up, fall] of list) {
			const s = Math.sin(a),
				c = Math.cos(a);
			let x = 0,
				y = 0,
				e = up * 1.45;
			const o = P.length / 3;
			for (let i = 0; i <= n; i++) {
				const t = i / n,
					w = (wide / 2) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.62) * (1 - t * 0.12),
					cy = Math.cos(e),
					sy = Math.sin(e);
				for (const k of [-1, 0, 1]) {
					const lift = k ? w * 0.34 : 0,
						px = x - sy * lift,
						py = y + cy * lift;
					P.push(x0 + s * px + c * k * w, y0 + py, z0 + c * px - s * k * w);
					const nx = -sy,
						ny = cy,
						side = -k * 0.42;
					const L = Math.hypot(nx, ny, side);
					N.push((s * nx + c * side) / L, ny / L, (c * nx - s * side) / L);
					U.push(0.5 + k * 0.5, t);
				}
				if (i < n)
					for (const k of [0, 1]) {
						const q = o + i * 3 + k;
						I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3);
					}
				x += (cy * len) / n;
				y += (sy * len) / n;
				e -= (fall * 2.2) / n;
			}
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
		g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
		g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
		g.setIndex(I);
		return g;
	};
	return {paint, heap, blades};
}
/* a cloud on a canvas, of the same family as those of the open sky (js/sky.js): three to six round heads, one of them the highest, on a flat foot with round ends, and one clear step of
   shade along the foot and the right side. x, y: the middle of the foot; w, h: size in points; tones: [shade, middle, light]; flat: how much narrower a point is than high */
export function cloud(g, x, y, w, h, [dark, , lit], rr, flat = 1) {
	const wide = w / flat,
		n = Math.min(7, Math.max(3, Math.round((wide / h) * 1.35))),
		top = 0.34 + rr() * 0.32,
		p = new Path2D();
	for (let i = 0; i < n; i++) {
		const u = (i + 0.5) / n,
			k = Math.exp(-(((u - top) / 0.27) ** 2)),
			r = Math.min(h * (0.24 + 0.3 * k) * (0.92 + rr() * 0.16), wide * 0.3),
			px = (-wide / 2 + r * 0.6 + u * (wide - r * 1.2)) * flat,
			py = -h * (0.1 + 0.5 * k) + r * 0.18;
		p.moveTo(px + r * flat, py);
		p.ellipse(px, py, r * flat, r, 0, 0, 7);
	}
	/* the foot, with round ends */
	const f = Math.min(h * 0.2, wide / 4);
	p.moveTo(w / 2 - f * flat, -2 * f);
	p.ellipse(w / 2 - f * flat, -f, f * flat, f, 0, -Math.PI / 2, Math.PI / 2);
	p.lineTo(-w / 2 + f * flat, 0);
	p.ellipse(-w / 2 + f * flat, -f, f * flat, f, 0, Math.PI / 2, Math.PI * 1.5);
	p.closePath();
	g.save();
	g.translate(x, y);
	g.beginPath();
	g.rect(-w, -h * 2, w * 2, h * 2);
	g.clip();
	g.fillStyle = dark;
	g.fill(p);
	g.clip(p);
	g.translate(-h * 0.05 * flat, -h * 0.15);
	g.fillStyle = lit;
	g.fill(p);
	g.restore();
}
/* a shine that ends softly above a height (top: {value: metres}): a table would cut it off in a straight line */
export const fadeAbove = (m, top) => {
	m.onBeforeCompile = s => {
		s.uniforms.uTop = top;
		s.vertexShader = s.vertexShader
			.replace("#include <common>", "#include <common>\nvarying float vHigh;")
			.replace("#include <project_vertex>", "#include <project_vertex>\nvHigh=(modelMatrix*vec4(transformed,1.0)).y;");
		s.fragmentShader = s.fragmentShader
			.replace("#include <common>", "#include <common>\nvarying float vHigh;\nuniform float uTop;")
			.replace("#include <alphamap_fragment>", "#include <alphamap_fragment>\ndiffuseColor.a*=smoothstep(uTop,uTop+0.2,vHigh);");
	};
	m.customProgramCacheKey = () => "fadeAbove";
};
