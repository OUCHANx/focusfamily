/* What is alive under the open sky: the seasons of a Japanese year, wind in the trees, the shade of clouds, the fountain, petals, leaves and snow in the air, butterflies,
   birds, fireflies. Everything that moves is worked out on the graphics chip from one clock: a picture costs the processor one number. No file is loaded, and with less
   motion nothing moves.
     dayOf(date)                          {key, S, snow, air, much, wind, lights, pine}: what kind of day it is
     nature(THREE, {day, bend, hq, reduced}) {alive(material, …), air(), butterflies(spots), birds(), fireflies(spots), smoke(spots), fairy(spots), fountain(…), step(seconds, place)} */

/* ---------- the year ----------
   world: colours of PALETTE (world.js), leaves of hedges and trees; ground: colours of COLOURS (ground.js); trees: [part of the round trees, their colour];
   air: what falls and how much; fly: butterflies, glow: fireflies in the evening */
export const SEASONS = {
	winter: {
		world: {leaf1: "#6cc07c", leaf2: "#9ad277", leaf3: "#3fa285", blossom: "#ff7f8f"},
		ground: {gA: "#98d572", gB: "#b1e080", gC: "#80c76c", gE: "#5cad66", flA: "#ffffff", flB: "#ff9fb0", flC: "#ffe08a"},
		trees: [],
		fly: 0,
		glow: 0
	},
	/* February: the first pink in a pale garden */
	plum: {
		world: {leaf1: "#86c67f", leaf2: "#a9d488", leaf3: "#57ab84", blossom: "#ff9fbd"},
		ground: {gA: "#a6d87e", gB: "#bbe28d", gC: "#8fca79", gE: "#6db46f", flA: "#ffffff", flB: "#ffd766", flC: "#ff9fbe"},
		trees: [
			[0.22, "#ff8fb4"],
			[0.1, "#fff0f4"]
		],
		air: ["petal", 0.18],
		fly: 0,
		glow: 0
	},
	/* late March and early April: cherry trees */
	cherry: {
		world: {leaf1: "#83cf6a", leaf2: "#b0de6c", leaf3: "#58b878", blossom: "#ffb6cf"},
		ground: {gA: "#9dda6c", gB: "#b4e479", gC: "#86cc65", gE: "#68b85f", flA: "#ffffff", flB: "#ffd766", flC: "#ff9fbe"},
		trees: [
			[0.42, "#ffb9d2"],
			[0.28, "#ffd3e1"]
		],
		air: ["petal", 1],
		fly: 1,
		glow: 0
	},
	fresh: {
		world: {leaf1: "#74cf5f", leaf2: "#a8e05c", leaf3: "#43b574", blossom: "#ffb6cf"},
		ground: {},
		trees: [[0.12, "#c4e86e"]],
		fly: 1,
		glow: 0
	},
	/* the rainy weeks: hydrangeas */
	rain: {
		world: {leaf1: "#5cbd68", leaf2: "#86cf62", leaf3: "#35a57a", blossom: "#a9b4ff"},
		ground: {gA: "#85cd66", gB: "#9bd970", gC: "#6fbd62", gE: "#52a65c", flA: "#c9b8ff", flB: "#9fc4ff", flC: "#f0b3e6"},
		trees: [],
		fly: 0.4,
		glow: 1
	},
	summer: {
		world: {leaf1: "#5cc05a", leaf2: "#8fd551", leaf3: "#34a870", blossom: "#ffb04f"},
		ground: {gA: "#8ad45c", gB: "#a2e066", gC: "#72c257", gE: "#55ae52", flA: "#ffffff", flB: "#ffcf4a", flC: "#ff9b5e"},
		trees: [],
		fly: 1,
		glow: 1
	},
	/* September and early October: still green, the first yellow, cosmos */
	late: {
		world: {leaf1: "#7dc45c", leaf2: "#bcd85a", leaf3: "#4aa96f", blossom: "#f7a3d0"},
		ground: {gA: "#a0d463", gB: "#b9de70", gC: "#86c25d", gE: "#66ac56", flA: "#ffffff", flB: "#f9a6d2", flC: "#d79bf0"},
		trees: [[0.18, "#e2d255"]],
		fly: 0.5,
		glow: 0
	},
	autumn: {
		world: {leaf1: "#ffab4a", leaf2: "#ffd05c", leaf3: "#f0764a", blossom: "#ff9a6a"},
		ground: {gA: "#c3d86a", gB: "#d8e27c", gC: "#abc75f", gE: "#93b257", flA: "#ffcf5c", flB: "#ff9e4f", flC: "#f2744a"},
		trees: [
			[0.3, "#ff8a4c"],
			[0.18, "#f2604e"]
		],
		air: ["leaf", 0.6],
		fly: 0.2,
		glow: 0
	}
};
const YEAR = [
	[1, 1, "winter"],
	[2, 1, "plum"],
	[3, 20, "cherry"],
	[4, 13, "fresh"],
	[6, 10, "rain"],
	[7, 16, "summer"],
	[9, 21, "late"],
	[10, 22, "autumn"],
	[12, 1, "winter"]
];
/* the same weather for everybody on the same day */
const dice = (d, k) => {
	const n = Math.floor((d.getTime() - d.getTimezoneOffset() * 60e3) / 864e5),
		s = Math.sin((n + k) * 127.1) * 43758.5453;
	return s - Math.floor(s);
};
export function dayOf(d = new Date()) {
	const m = d.getMonth() + 1,
		t = d.getDate(),
		key = YEAR.findLast(([a, b]) => m > a || (m === a && t >= b))[2],
		S = SEASONS[key],
		/* snow falls on about one day of four in January and February and lies a day longer */
		falls = x => x.getMonth() < 2 && dice(x, 1) < 0.24,
		now = falls(d),
		yesterday = falls(new Date(d.getTime() - 864e5));
	return {
		key,
		S,
		snow: now ? 0.9 : yesterday ? 0.5 : 0,
		air: now ? "snow" : S.air?.[0] || null,
		much: now ? 1 : S.air ? S.air[1] * (0.6 + 0.4 * dice(d, 2)) : 0,
		wind: 0.7 + 0.6 * dice(d, 3),
		/* fairy lights from the 1st to the 25th of December, pine and bamboo at the doors in the first week of the year */
		lights: m === 12 && t <= 25,
		pine: m === 1 && t <= 7
	};
}

/* somebody who switched the seasons off: always the same fresh day in May */
export const plainDay = () => ({key: "fresh", S: SEASONS.fresh, snow: 0, air: null, much: 0, wind: 0.8, lights: false, pine: false});

/* ---------- shared pieces of shader ---------- */
const NOISE = `
float ffH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ffN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(ffH(i),ffH(i+vec2(1.,0.)),f.x),mix(ffH(i+vec2(0.,1.)),ffH(i+vec2(1.,1.)),f.x),f.y);}`,
	/* a slow gust walks over the town, the leaves tremble inside it. h: how much of it a point follows */
	WIND = `
vec3 ffWind(vec3 w,float h){float g=.35+.65*(.5+.5*sin(w.x*.13+w.z*.09-uT*.8));
float s=sin(uT*1.7+w.x*.55+w.z*.8)*.65+sin(uT*3.9+w.x*1.7+w.y*1.9)*.22;
return vec3(s,-abs(s)*.1,s*.6)*(g*h*uWind);}`,
	BEND = "vec4 ffw=vec4(p,1.);vec2 bd=ffw.xz-uBendC;ffw.y-=dot(bd,bd)*uBend;vec4 mvPosition=viewMatrix*ffw;";

export function nature(THREE, {day = dayOf(), bend, hq = true, reduced = false} = {}) {
	const U = {
			uT: {value: 0},
			uWind: {value: reduced ? 0 : 0.055 * day.wind},
			uSnow: {value: day.snow},
			uSnowC: {value: new THREE.Color("#f6f9ff")},
			uCloud: {value: 0.13},
			uC: {value: new THREE.Vector3()},
			uLight: {value: new THREE.Color("#ffffff")},
			uHaze: {value: new THREE.Color("#8fd0fb")},
			...bend
		},
		S = day.S;

	/* one patch for a material of the files. o: {wind: [height where it begins, how many metres until all of it, strength], cloud, snow: how much of a flat place it covers, bare: name of a number in the shader, 1 = swept, water, haze: how much of the far hills goes into it} */
	const alive = (m, o = {}) => {
		if (!m || m.userData.alive) return m;
		m.userData.alive = 1;
		const key = `ff-nature${o.wind ? "w" + o.wind.join(",") : ""}${o.cloud ? "c" : ""}${o.snow ? "s" + o.snow + (o.bare || "") : ""}${o.water ? "a" : ""}${o.haze ? "h" + o.haze : ""}`,
			prev = m.onBeforeCompile,
			k0 = m.customProgramCacheKey();
		m.customProgramCacheKey = () => k0 + "|" + key;
		m.onBeforeCompile = (sh, r) => {
			prev.call(m, sh, r);
			Object.assign(sh.uniforms, {uT: U.uT, uWind: U.uWind, uSnow: U.uSnow, uSnowC: U.uSnowC, uCloud: U.uCloud, uHaze: U.uHaze});
			sh.vertexShader =
				`uniform float uT,uWind;varying float vFfUp,vFfCl;varying vec3 vFfW;${o.cloud ? NOISE : ""}${o.wind ? WIND : ""}\n` +
				sh.vertexShader.replace(
					"#include <begin_vertex>",
					`#include <begin_vertex>
vec4 ffW=vec4(transformed,1.);
#ifdef USE_INSTANCING
ffW=instanceMatrix*ffW;
#endif
ffW=modelMatrix*ffW;vFfW=ffW.xyz;
vFfUp=normalize(mat3(modelMatrix)*objectNormal).y;
vFfCl=${o.cloud ? "smoothstep(.52,.78,ffN(ffW.xz*.035+uT*vec2(.02,.011))*.7+ffN(ffW.xz*.09+uT*vec2(.03,.016))*.3)" : "0."};
${o.wind ? `transformed+=ffWind(ffW.xyz,smoothstep(${o.wind[0].toFixed(2)},${(o.wind[0] + o.wind[1]).toFixed(2)},ffW.y)*${o.wind[2].toFixed(2)})/vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));` : ""}`
				);
			sh.fragmentShader =
				`uniform float uT,uSnow,uCloud;uniform vec3 uSnowC,uHaze;varying float vFfUp,vFfCl;varying vec3 vFfW;${o.snow || o.water ? NOISE : ""}\n` +
				/* after the material has found its colour, before the light falls on it */
				sh.fragmentShader.replace(
					"#include <normal_fragment_begin>",
					`#include <normal_fragment_begin>
${o.water ? `{vec2 q=vFfW.xz;float a=ffN(q*.8+uT*vec2(.16,.07)),b=ffN(q*1.15-uT*vec2(.09,.15)+7.),l=smoothstep(.07,.0,abs(a-b));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),l*.42);diffuseColor.rgb+=vec3(1.,.98,.9)*smoothstep(.93,1.,ffN(q*3.2+uT*vec2(.5,.3)))*.35;}` : ""}
${o.cloud ? "diffuseColor.rgb*=1.-vFfCl*uCloud;" : ""}
${o.snow ? `{float cv=uSnow*${(+o.snow).toFixed(2)}${o.bare ? `*(1.-.8*${o.bare})` : ""},sn=ffN(vFfW.xz*.55+3.)*.65+ffN(vFfW.xz*1.7+vFfW.y)*.35,sf=smoothstep(.15,.7,length(fwidth(vFfW.xz)));
diffuseColor.rgb=mix(diffuseColor.rgb,uSnowC,mix(smoothstep(.96-cv,1.02-cv,sn*.9+.05),cv,sf)*smoothstep(.40,.56,vFfUp+(ffN(vFfW.xz*1.3)-.5)*.3)*.96);}` : ""}`
				).replace(
					"#include <fog_fragment>",
					/* the hills behind the town take the colour of the sky, however near the camera is: softer than what stands in front of them */
					`#include <fog_fragment>
${o.haze ? `#ifdef USE_FOG
gl_FragColor.rgb=mix(gl_FragColor.rgb,uHaze,smoothstep(74.,122.,length(vFfW.xz))*${(+o.haze).toFixed(2)});
#endif` : ""}`
				);
		};
		m.needsUpdate = true;
		return m;
	};

	/* ---------- in the air: petals, leaves, snow ----------
	   a box of air that goes with the look: what leaves it on one side comes in on the other */
	const rnd = n => {
			let r = n;
			return () => (r = (r * 16807) % 2147483647) / 2147483647;
		},
		quads = (n, seed) => {
			const g = new THREE.InstancedBufferGeometry(),
				q = new THREE.PlaneGeometry(1, 1),
				r = rnd(seed),
				a = new Float32Array(n * 4);
			g.index = q.index;
			g.attributes.position = q.attributes.position;
			g.attributes.uv = q.attributes.uv;
			for (let k = 0; k < a.length; k++) a[k] = r();
			g.setAttribute("aS", new THREE.InstancedBufferAttribute(a, 4));
			g.instanceCount = n;
			return g;
		},
		own = (name, u, vert, frag, o = {}) => {
			const m = new THREE.ShaderMaterial({
				uniforms: {...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...u},
				vertexShader: `uniform float uT,uWind,uBend;uniform vec2 uBendC;uniform vec3 uC;attribute vec4 aS;varying vec2 vU;varying vec4 vS;varying float vN;\n#include <common>\n#include <fog_pars_vertex>\nmat3 ffTurn(vec3 a){vec3 s=sin(a),c=cos(a);return mat3(c.y*c.z,c.y*s.z,-s.y,s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y,c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y);}\nvoid main(){vU=uv;vS=aS;vN=1.;vec3 p;${vert}${BEND}gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
				fragmentShader: `uniform vec3 uLight;varying vec2 vU;varying vec4 vS;varying float vN;\n#include <common>\n#include <fog_pars_fragment>\n${o.uni || ""}void main(){vec4 c;${frag}gl_FragColor=vec4(c.rgb*uLight,c.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>\n}`,
				side: THREE.DoubleSide,
				transparent: !!o.soft,
				depthWrite: !o.soft,
				blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
				fog: true
			});
			m.name = name;
			m.userData.bent = 1;
			for (const k of ["uT", "uWind", "uBend", "uBendC", "uC", "uLight"]) m.uniforms[k] = U[k];
			return m;
		},
		add = (geo, mat, name) => {
			const o = new THREE.Mesh(geo, mat);
			o.name = "nature_" + name;
			o.frustumCulled = false;
			Object.assign(o.userData, {noCast: 1, sky: 1, nature: name});
			return o;
		};
	const AIR = {
		petal: {n: 150, size: 0.3, fall: 0.75, drift: 1.1, box: [46, 15, 46], turn: 1.6, frag: "vec2 q=vU*2.-1.;q.y+=.15;float d=length(vec2(q.x*(1.35-.35*q.y),q.y*.92));float n=smoothstep(.16,.0,abs(q.x))*smoothstep(.35,.95,q.y);if(d>.86-n*.5)discard;c=vec4(mix(vec3(1.,.66,.78),vec3(1.,.9,.94),smoothstep(-.8,.9,q.y)*.8+vS.w*.2)*(.86+.14*vN),1.);"},
		leaf: {n: 80, size: 0.42, fall: 0.62, drift: 1.4, box: [46, 15, 46], turn: 1.3, frag: "vec2 q=vU*2.-1.;float d=abs(q.x)-(.62-.62*q.y*q.y)*step(-1.,q.y);if(d>0.)discard;vec3 k=vS.w<.4?vec3(.93,.42,.16):vS.w<.75?vec3(.98,.68,.2):vec3(.8,.24,.14);c=vec4(k*(abs(q.x)<.05?.82:1.)*(.85+.15*vN),1.);"},
		snow: {n: 260, size: 0.17, fall: 0.95, drift: 0.55, box: [44, 17, 44], turn: 0, frag: "float d=length(vU*2.-1.);if(d>1.)discard;c=vec4(vec3(1.),smoothstep(1.,.35,d)*.95);", soft: true}
	};
	const air = (kind = day.air, much = day.much) => {
		const a = AIR[kind];
		if (!a || reduced) return null;
		const n = Math.max(8, Math.round(a.n * much * (hq ? 1 : 0.35))),
			v = `vec3 b=vec3(${a.box.map(x => x.toFixed(1)).join(",")});float sp=.7+.6*aS.w,h=mod(aS.y*b.y-uT*${a.fall.toFixed(2)}*sp,b.y);
p=vec3(aS.x*b.x+uT*${a.drift.toFixed(2)}*sp+sin(uT*.7+aS.w*40.+h*.5)*.9,0.,aS.z*b.z+uT*${(a.drift * 0.45).toFixed(2)}+cos(uT*.6+aS.w*29.)*.8);
p.xz=mod(p.xz-uC.xz,b.xz)-b.xz*.5+uC.xz;p.y=h+.12;
vec2 e=abs(p.xz-uC.xz)/(b.xz*.5);float s=${a.size.toFixed(2)}*(.7+.6*aS.x)*smoothstep(1.,.86,max(e.x,e.y))*smoothstep(0.,.5,h)*smoothstep(b.y,b.y-1.5,h);
${a.turn ? `mat3 T=ffTurn(vec3(uT*${a.turn.toFixed(2)}*sp+aS.x*6.,uT*${(a.turn * 0.7).toFixed(2)}+aS.y*6.,aS.z*6.));vN=abs((T*vec3(0.,0.,1.)).y);p+=T*(position*s);` : "p+=(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*s;"}`;
		return add(quads(n, 7), own("ff-" + kind, {}, v, a.frag, a), kind);
	};

	/* ---------- butterflies over the flower beds: spots [x, z, radius] ---------- */
	const butterflies = (spots, n = hq ? 9 : 4) => {
		if (reduced || !spots.length || !S.fly) return null;
		n = Math.max(1, Math.round(n * S.fly));
		const g = quads(n, 31),
			c = new Float32Array(n * 3),
			r = rnd(5);
		/* two wings: a strip of three columns, the middle one is the body */
		const w = new THREE.PlaneGeometry(1, 1, 2, 1);
		g.index = w.index;
		g.attributes.position = w.attributes.position;
		g.attributes.uv = w.attributes.uv;
		for (let k = 0; k < n; k++) {
			const s = spots[Math.floor(r() * spots.length)];
			c.set([s[0], s[1], Math.max(0.8, s[2] || 1)], k * 3);
		}
		g.setAttribute("aP", new THREE.InstancedBufferAttribute(c, 3));
		const m = own(
			"ff-fly",
			{},
			`float a=uT*(.5+.5*aS.x)+aS.y*6.3;p=vec3(aP.x+cos(a)*aP.z*(.5+.5*sin(a*.37)),.75+.35*sin(uT*1.3+aS.z*9.)+.3*aS.w,aP.y+sin(a*1.3)*aP.z);
float f=abs(sin(uT*(9.+4.*aS.x)+aS.z*6.)),x=position.x*.42;float d=a+1.9;vec3 q=vec3(x*cos(f*1.35),abs(x)*sin(f*1.35),position.y*-.34);p+=vec3(q.x*cos(d)-q.z*sin(d),q.y,q.x*sin(d)+q.z*cos(d));vN=.8+.2*f;`,
			"vec2 q=vU*2.-1.;q.x=abs(q.x);float up=length((q-vec2(.52,.36))/vec2(.5,.58)),lo=length((q-vec2(.4,-.45))/vec2(.38,.42));if(min(up,lo)>1.&&q.x>.07)discard;vec3 k=vS.w<.34?vec3(1.,.97,.86):vS.w<.67?vec3(1.,.8,.36):vec3(.62,.78,1.);c=vec4(q.x<.07?vec3(.25,.18,.16):min(up,lo)>.78?k*.72:k,1.)*vec4(vec3(vN),1.);"
		);
		m.vertexShader = m.vertexShader.replace("attribute vec4 aS;", "attribute vec4 aS;attribute vec3 aP;");
		return add(g, m, "fly");
	};

	/* ---------- birds far up: one small flock that circles ---------- */
	const birds = (n = hq ? 7 : 4, [cx, cy, cz, R] = [0, 19, -6, 24]) => {
		if (reduced) return null;
		const g = quads(n, 77),
			w = new THREE.BufferGeometry();
		/* a body of four corners and two wings with a bend in each */
		w.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.5, 0.11, 0, 0.05, 0, 0, 0.55, -0.11, 0, 0.05, 0.5, 0, -0.02, 1, 0, 0.22, -0.5, 0, -0.02, -1, 0, 0.22, 0.05, 0, 0.3, -0.05, 0, 0.3], 3));
		w.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(20), 2));
		w.setIndex([0, 3, 1, 1, 3, 2, 0, 1, 4, 4, 1, 8, 4, 8, 5, 0, 6, 3, 6, 9, 3, 6, 7, 9]);
		g.index = w.index;
		g.attributes.position = w.attributes.position;
		g.attributes.uv = w.attributes.uv;
		return add(
			g,
			own(
				"ff-bird",
				{},
				`float lag=aS.x*.34+floor(aS.y*3.)*.09,a=uT*.16-lag,r=${R.toFixed(1)}+aS.y*4.+sin(a*2.)*5.;p=vec3(${cx.toFixed(1)}+cos(a)*r,${cy.toFixed(1)}+aS.z*2.+sin(a*3.+aS.w)*1.3,${cz.toFixed(1)}+sin(a)*r);
float gl=smoothstep(-.2,.5,sin(uT*.6+aS.w*9.)),f=sin(uT*8.5+aS.w*20.)*mix(.18,.75,gl);vec3 q=position*.62;q.y+=abs(position.x)*f*.62;vec2 d=vec2(-sin(a),cos(a));p+=vec3(q.x*d.y-q.z*d.x,q.y,-q.x*d.x-q.z*d.y);vN=.9+.1*f;`,
				"c=vec4(vec3(.98,.98,1.)*vN,1.);"
			),
			"bird"
		);
	};

	/* ---------- fireflies by the water on warm evenings: spots [x, z, radius] ---------- */
	const fireflies = (spots, n = hq ? 26 : 12) => {
		if (reduced || !S.glow || !spots.length) return null;
		const g = quads(n, 13),
			c = new Float32Array(n * 3),
			r = rnd(9);
		for (let k = 0; k < n; k++) c.set(spots[Math.floor(r() * spots.length)], k * 3);
		g.setAttribute("aP", new THREE.InstancedBufferAttribute(c, 3));
		const m = own(
			"ff-glow",
			{},
			`p=vec3(aP.x+(aS.x-.5)*2.*aP.z+sin(uT*.5+aS.w*20.)*.6,.5+aS.y*1.5+sin(uT*.7+aS.z*11.)*.3,aP.y+(aS.z-.5)*2.*aP.z+cos(uT*.42+aS.w*13.)*.6);vN=pow(.5+.5*sin(uT*1.4+aS.w*30.),3.);
p+=(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*.55;`,
			"float d=length(vU*2.-1.);if(d>1.)discard;c=vec4(mix(vec3(.75,1.,.35),vec3(1.,1.,.85),smoothstep(.3,.0,d)),(smoothstep(.28,.12,d)+pow(1.-d,2.5)*.55)*vN);",
			{soft: true, add: true}
		);
		m.vertexShader = m.vertexShader.replace("attribute vec4 aS;", "attribute vec4 aS;attribute vec3 aP;");
		m.uniforms.uLight = {value: new THREE.Color("#ffffff")};
		return add(g, m, "glow");
	};

	/* ---------- the fountain: drops that fly in a bow and rings where they land ----------
	   jets [height where it begins, radius where it begins, radius where it lands, how many bows, how high] around x, z */
	const fountain = (x, z, jets, level = 0.55) => {
		const n = jets.reduce((s, j) => s + j[3] * (hq ? 12 : 7), 0),
			g = quads(n, 3),
			c = new Float32Array(n * 4),
			e = new Float32Array(n);
		const ball = new THREE.IcosahedronGeometry(1, 0);
		g.index = ball.index;
		g.attributes.position = ball.attributes.position;
		g.attributes.uv = ball.attributes.uv;
		let k = 0;
		for (const [y, r0, r1, m, h] of jets)
			for (let i = 0; i < m; i++)
				for (let q = 0; q < (hq ? 12 : 7); q++, k++) {
					c.set([y, r0, r1, (i / m) * Math.PI * 2], k * 4);
					e[k] = h;
					g.attributes.aS.array[k * 4] = q / (hq ? 12 : 7);
				}
		g.setAttribute("aP", new THREE.InstancedBufferAttribute(c, 4));
		g.setAttribute("aH", new THREE.InstancedBufferAttribute(e, 1));
		const L = level.toFixed(2),
			m = own(
				"ff-drop",
				{},
				`float u=fract(aS.x+uT*.62+aS.w*.02),r=mix(aP.y,aP.z,u),a=aP.w+(aS.y-.5)*.09;float y=mix(aP.x,${L},u*u)+aH*4.*u*(1.-u);p=vec3(${x.toFixed(2)}+cos(a)*r,y,${z.toFixed(2)}+sin(a)*r);
float s=(.055+.05*aS.z)*smoothstep(0.,.06,u)*smoothstep(1.,.93,u);vN=.75+.25*normal.y;p+=position*s*vec3(1.,1.25,1.);`,
				"c=vec4(mix(vec3(.62,.86,.98),vec3(1.),vN*vN),1.);"
			);
		m.vertexShader = m.vertexShader.replace("attribute vec4 aS;", "attribute vec4 aS;attribute vec4 aP;attribute float aH;");
		g.attributes.normal = ball.attributes.normal;
		const o = add(g, m, "drops"),
			/* the rings: one flat quad for each bow */
			q = jets.reduce((s, j) => s + j[3], 0),
			rg = quads(q, 17),
			rp = new Float32Array(q * 4);
		k = 0;
		for (const [, , r1, mm] of jets) for (let i = 0; i < mm; i++, k++) rp.set([x + Math.cos((i / mm) * Math.PI * 2) * r1, level + 0.015, z + Math.sin((i / mm) * Math.PI * 2) * r1, i / mm], k * 4);
		rg.setAttribute("aP", new THREE.InstancedBufferAttribute(rp, 4));
		const rm = own(
			"ff-ring",
			{},
			"p=vec3(aP.x,aP.y,aP.z)+vec3(position.x,0.,position.y)*1.1;",
			"float d=length(vU*2.-1.);float a=0.;for(int i=0;i<2;i++){float u=fract(uT*.55+vS.y+float(i)*.5);a+=smoothstep(.09,.0,abs(d-u*.95))*(1.-u);}if(a<.02)discard;c=vec4(vec3(1.),a*.75);",
			{soft: true, uni: "uniform float uT;"}
		);
		rm.vertexShader = rm.vertexShader.replace("attribute vec4 aS;", "attribute vec4 aS;attribute vec4 aP;");
		return [o, add(rg, rm, "rings")];
	};

	/* ---------- smoke and steam from chimneys: spots [x, y, z] ---------- */
	const smoke = spots => {
		if (!spots.length) return null;
		const each = 5,
			g = quads(spots.length * each, 41),
			c = new Float32Array(spots.length * each * 4);
		for (let k = 0; k < spots.length * each; k++) c.set([...spots[Math.floor(k / each)], (k % each) / each], k * 4);
		g.setAttribute("aP", new THREE.InstancedBufferAttribute(c, 4));
		const m = own(
			"ff-smoke",
			{},
			`float u=fract(aP.w+uT*.11);p=aP.xyz+vec3(sin(u*5.+aS.x*6.)*.22+u*.9,u*3.2,u*.3);vN=min(1.,u*7.)*(1.-u);
p+=(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*(.55+u*1.5);`,
			"vec2 q=vU*2.-1.;float d=length(q),w=fwidth(d);if(d>1.)discard;c=vec4(mix(vec3(.84,.85,.97),vec3(1.),smoothstep(-.12,.02,dot(q,vec2(-.55,.75))+.25)),(1.-smoothstep(1.-w*1.5,1.,d))*vN*.85);",
			{soft: true}
		);
		m.vertexShader = m.vertexShader.replace("attribute vec4 aS;", "attribute vec4 aS;attribute vec4 aP;");
		return add(g, m, "smoke");
	};

	/* ---------- fairy lights in December: spots [x, y, z, radius, height] of the crowns they are wound around ---------- */
	const fairy = spots => {
		const each = hq ? 34 : 14,
			g = quads(spots.length * each, 53),
			c = new Float32Array(spots.length * each * 4);
		spots.forEach(([x, y, z, r, h], i) => {
			for (let k = 0; k < each; k++) {
				const u = (k + 0.5) / each,
					a = u * Math.PI * 2 * 4.2 + i * 2.1,
					w = r * Math.sqrt(Math.max(0.05, 1 - Math.pow(u * 1.75 - 0.75, 2)));
				c.set([x + Math.sin(a) * w, y + u * h, z + Math.cos(a) * w, k % 4], (i * each + k) * 4);
			}
		});
		g.setAttribute("aP", new THREE.InstancedBufferAttribute(c, 4));
		const m = own(
			"ff-fairy",
			{uOn: {value: 1}},
			`p=aP.xyz;float on=.72+.28*sin(uT*1.6+aS.x*40.);vN=on;vS.x=aP.w;
vec3 e=normalize(cameraPosition-p);p+=e*.15;float far=length(cameraPosition-p);
p+=(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*(.34+far*.0045);`,
			`float d=length(vU*2.-1.);if(d>1.)discard;vec3 k=vS.x<.5?vec3(1.,.80,.36):vS.x<1.5?vec3(1.,.50,.56):vS.x<2.5?vec3(1.,.92,.70):vec3(.46,.82,1.);
float a=smoothstep(.34,.24,d);c=vec4(mix(k,vec3(1.),a*.55),max(a,pow(1.-d,2.2)*.75*uOn)*vN);`,
			{soft: true, uni: "uniform float uOn;"}
		);
		m.vertexShader = m.vertexShader.replace("attribute vec4 aS;", "attribute vec4 aS;attribute vec4 aP;");
		/* a light shines in its own colour, whatever the hour is */
		m.uniforms.uLight = {value: new THREE.Color("#ffffff")};
		const o = add(g, m, "fairy");
		o.userData.on = v => (m.uniforms.uOn.value = v);
		return o;
	};

	return {
		U,
		day,
		alive,
		smoke,
		fairy,
		air,
		butterflies,
		birds,
		fireflies,
		fountain,
		/* once per picture: seconds, and the middle of what one looks at */
		step(s, at) {
			U.uT.value = reduced ? 3 : s % 3600;
			if (at) U.uC.value.copy(at);
		}
	};
}
