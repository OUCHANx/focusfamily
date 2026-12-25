/* Focusfamily — what light does on people. One material per kind of part (skin, face, hair, cloth). What belongs to one person is a colour or a small number: alone it comes from uniforms,
   in a crowd per instance (instanceColor and the attributes of `own`). Light, sky and shade come from the lights of the scene (js/toon.js): the figure only decides what light does on
   skin, hair or cloth. No picture files. What every vertex knows (attribute clay): shade | hair: place across the strand, along it, number of the strand | cloth: colour number/15,
   place in a pattern, pattern number/15. The measures come with the file (extras of "head", written by tools/blender/people/common/base.py). */
import * as THREE from "three";
import {FACE, SHADE, MOODS, STRIP, drawAtlas, EYES} from "./face.js";
export {EYES, MOODS};
const PI = Math.PI,
	f4 = x => (+x).toFixed(4),
	v3 = a => `vec3(${a.map(f4).join(",")})`,
	set = c => new THREE.Color(c),
	lin = c => v3(set(c).toArray());

/* a loaded file -> {name: geometry, m: measures, fringe: {list, no}}. The second file (wardrobe.glb) is read into the P of the first; the outlines of its hairs come after the ones that are there */
export function readParts(scene, P = {m: M, fringe: {list: [], no: {}}}) {
	const {list, no} = P.fringe,
		metres = new Map();
	scene.traverse(o => {
		if (!o.isMesh) return;
		const g = o.geometry,
			c = g.getAttribute("color");
		if (c) {
			g.setAttribute("clay", c);
			g.deleteAttribute("color");
		}
		/* places travel as whole numbers; the shape for far away uses some corners of the near one and keeps only those */
		const p = g.getAttribute("position");
		if (!metres.has(p)) metres.set(p, new THREE.BufferAttribute(Float32Array.from({length: p.count * 3}, (_, i) => p.getComponent((i / 3) | 0, i % 3) * o.scale.x), 3));
		g.setAttribute("position", metres.get(p));
		g.boundingBox = g.boundingSphere = null;
		P[o.name] = o.name.startsWith("far_") ? fewer(g) : g;
		Object.assign(P[o.name].userData, o.userData, {name: o.name});
		if (o.name === "head") Object.assign(M, o.userData);
		if (o.userData.ff_fringe) {
			no[o.name] = list.length;
			list.push(o.userData.ff_fringe);
		}
	});
	return P.head ? P : null;
}
/* only the corners that a list of triangles needs */
function fewer(g) {
	const ix = g.index,
		to = new Map(),
		out = new THREE.BufferGeometry(),
		list = new Uint16Array(ix.count);
	for (let i = 0; i < ix.count; i++) {
		const v = ix.getX(i);
		if (!to.has(v)) to.set(v, to.size);
		list[i] = to.get(v);
	}
	for (const n of ["position", "normal", "clay"]) {
		const a = g.getAttribute(n),
			k = a.itemSize,
			T = a.isInterleavedBufferAttribute ? a.data.array.constructor : a.array.constructor,
			b = new THREE.BufferAttribute(new T(to.size * k), k, a.normalized);
		for (const [v, i] of to) for (let c = 0; c < k; c++) b.setComponent(i, c, a.getComponent(v, c));
		out.setAttribute(n, b);
	}
	return out.setIndex(new THREE.BufferAttribute(list, 1));
}
export const M = {ff_k: 0.89, ff_kh: 0.9345, ff_drop: 0.1623, ff_seat: 0.505, ff_head: [0, 1.2659, -0.0133], ff_shoulder: [0.1086, 0.9082, 0], ff_elbow: -0.1469, ff_hand: [0, -0.2982, -0.0356], ff_hip: 0.0587, ff_leg: 0.356, ff_knee: -0.1566};

/* ---------- light on people ---------- */
const COMMON = `
#define ffW vec3(.2126,.7152,.0722)
vec3 ffHsv(vec3 c){vec4 K=vec4(0.,-1./3.,2./3.,-1.),p=mix(vec4(c.bg,K.wz),vec4(c.gb,K.xy),step(c.b,c.g)),q=mix(vec4(p.xyw,c.r),vec4(c.r,p.yzx),step(p.x,c.r));float d=q.x-min(q.w,q.y);return vec3(abs(q.z+(q.w-q.y)/(6.*d+1e-5)),d/(q.x+1e-5),q.x);}
vec3 ffRgb(vec3 c){vec3 p=abs(fract(c.xxx+vec3(1.,2./3.,1./3.))*6.-3.);return c.z*mix(vec3(1.),clamp(p-1.,0.,1.),c.y);}
`;
const SETUP = `
vec3 ffSun=vec3(0.),ffDir=normalize(vec3(-.3,.8,.5));float ffSh=1.;
#if NUM_DIR_LIGHTS > 0
 ffSun=directionalLights[0].color;ffDir=directionalLights[0].direction;
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
 if(receiveShadow){DirectionalLightShadow ds=directionalLightShadows[0];ffSh=getShadow(directionalShadowMap[0],ds.shadowMapSize,ds.shadowIntensity,ds.shadowBias,ds.shadowRadius,vDirectionalShadowCoord[0]);}
 #endif
#endif
vec3 ffSky=ambientLightColor,ffGr=ambientLightColor;
#if NUM_HEMI_LIGHTS > 0
 ffSky+=hemisphereLights[0].skyColor;ffGr+=hemisphereLights[0].groundColor;
#endif
vec3 ffAmb=ffSky*.6+ffGr*.25,ffLi=ffSun*.42+ffAmb;float ffY=dot(ffLi,ffW),ffYa=dot(ffAmb,ffW);
vec3 ffT=mix(vec3(1.),ffLi/max(ffY,1e-3),FFTINT),ffTa=mix(vec3(1.),ffAmb/max(ffYa,1e-3),.42);float ffE=1.05*(1.-exp(-3.*ffY));
vec3 ffN=normalize(normal),ffV=normalize(vViewPosition),ffLd=FFDIR;float ffA=vClay.r,ffH=dot(ffN,ffLd)*.5+.5,ffF=1.-clamp(dot(ffN,ffV),0.,1.);
`;
/* Dark hair and dark cloth keep a breath of blue in the shade, else a dark back is one black patch (person()).
   edge = where light turns to shade, soft = how short, shade = colour of the shade, deep = in the folds, tint = how much of the colour of the light is taken on */
const KIND = {
	skin: {edge: 0.47, soft: 0.045, shade: [0.86, 0.57, 0.56], deep: [0.8, 0.52, 0.56], warm: 0.1, rim: 0.2, ao: 0.5, tint: 0.2,
		/* light skin keeps its colour in the sun; a second, softer step before the shade */
		light: "{float li=smoothstep(.45,.80,dot(c,ffW))*(1.-ffInk);c*=mix(vec3(1.),vec3(.965,.935,.915),li);c*=mix(vec3(1.),vec3(.985,.93,.92),(1.-smoothstep(.50,.72,ffX))*(1.-ffInk));}"},
	hair: {edge: 0.5, soft: 0.055, shade: [0.6, 0.47, 0.66], deep: [0.7, 0.6, 0.78], warm: 0, rim: 0.3, ao: 0.34, tint: 0.4, light: ""},
	cloth: {edge: 0.49, soft: 0.045, shade: [0.63, 0.6, 0.84], deep: [0.6, 0.54, 0.78], warm: 0, rim: 0.2, ao: 0.42, tint: 0.4,
		/* white cloth is never burnt out: folds stay to be seen, in lavender */
		light: "{float li=smoothstep(.55,.95,dot(c,ffW));c*=mix(1.,.90,li);c*=mix(vec3(1.),vec3(.90,.895,.975),li*(1.-smoothstep(.56,.80,ffX)));ffK=mix(ffK,vec3(.74,.72,.90),li);}"},
	/* a whole person far away: skin, hair and cloth in one, told apart in `base` of farMat */
	far: {edge: 0.485, soft: 0.05, shade: [0.63, 0.6, 0.84], deep: [0.7, 0.58, 0.72], warm: 0, rim: 0.12, ao: 0.42, tint: 0.34, light: "{float li=smoothstep(.55,.95,dot(c,ffW));c*=mix(1.,.92,li);}"}
};
/* light from behind (windows, lamps): direction as the camera sees it (x right, y up, z to the viewer) and colour; black = none. One pair for everybody, the scene sets it */
export const BACK = {dir: {value: new THREE.Vector3(0.75, 0.3, -0.6).normalize()}, col: {value: new THREE.Color(0, 0, 0)}};
/* warm light of the street lamps at night, the same for everybody (the scene sets it): faces and clothes keep their colours in the dark */
export const LAMP = {value: new THREE.Vector3()};
/* bend of the elbow or knee and stretch of the limb: the same few lines for one person and for a crowd. uLimb/aLimb = bend, twist of the lower part, stretch, height of the joint */
const LIMB = `
#ifdef USE_INSTANCING
attribute vec4 aLimb;
#define ffLimb aLimb
#else
uniform vec4 uLimb;
#define ffLimb uLimb
#endif
vec3 ffBend(vec3 v,float w){float a=ffLimb.x*w,b=ffLimb.y*w;v.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.yz;v.xz=mat2(cos(b),-sin(b),sin(b),cos(b))*v.xz;return v;}
`,
	LIMBN = "float ffw=smoothstep(.049,-.053,position.y-ffLimb.w);objectNormal=ffBend(objectNormal,ffw);",
	LIMBP = "{vec3 j=vec3(0.,ffLimb.w*ffLimb.z,0.);transformed.y*=ffLimb.z;transformed=ffBend(transformed-j,ffw)+j;}";

/* Hair under a hat. All hats are modelled on one common form of the head (CAP: middle and half axes, measures of the head as modelled; HATFORM in common/base.py is the same).
   A hat brings a plane (ff_hat = [slope to the side, slope to the back, height, size]): hair above the plane x*slope + y + z*slope = height is pressed into CAP * size, over the last BAND below it
   the locks swell out again. Tails (locks with a number of .5 and more) hang on their tie and move with it to the place `ff_tail`, below the hat. size 0 = no hat. */
export const CAP = {c: [0, 0.05, 0.024], r: [0.332, 0.322, 0.346], band: 0.075};
/* instead of ff_tail: the tails are not seen (in a hood, in a helmet) */
export const HIDDEN = [0, -9, 0];
const PRESS = () => `
uniform vec4 uHat;uniform vec3 uTail;
vec3 ffPress(vec3 p,float no){if(uHat.w<.01)return p;p/=${f4(M.ff_kh)};if(no>=.5){if(uTail.y<-5.)p=vec3(0.);else p+=uTail*vec3(p.x<0.?-1.:1.,1.,1.);}vec3 c=${v3(CAP.c)},r=${v3(CAP.r)},d=p-c,n=normalize(vec3(uHat.x,1.,uHat.y));
float far=length(d/r)/uHat.w,k=smoothstep(${f4(-CAP.band)},0.,dot(d,n)-uHat.z);return (c+d*mix(1.,far>1.?(1.+.022*(1.-exp(-(far-1.)*9.)))/far:1.,k))*${f4(M.ff_kh)};}
`;

/* ---------- people far away ----------
   A whole dressed person in one shape (chibi.js, Crowd). Every corner knows what moves it: aBone = joint, limb that bends it (0 none, 1-4), whose colour (0 its own, 1 skin, 2 hair, 3 top,
   4 bottom), material (0 skin, 1 hair, 2 cloth, 3 face); tint = its own colour or how much lighter or darker it is than the one of the person (as a square root).
   uBones: one row for every person, three points for each of the 11 joints, then one for each limb */
export const JOINTS = 11;
const BONES = `
uniform highp sampler2D uBones;
attribute float aRow;
attribute vec4 aBone;
vec4 ffq0,ffq1,ffq2,ffLimb;
vec3 ffBend(vec3 v,float w){float a=ffLimb.x*w,b=ffLimb.y*w;v.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.yz;v.xz=mat2(cos(b),-sin(b),sin(b),cos(b))*v.xz;return v;}
float ffLoad(vec3 p){int r=int(aRow+.5),b=int(aBone.x+.5)*3,l=int(aBone.y+.5);ffq0=texelFetch(uBones,ivec2(b,r),0);ffq1=texelFetch(uBones,ivec2(b+1,r),0);ffq2=texelFetch(uBones,ivec2(b+2,r),0);
if(l<1)return -1.;ffLimb=texelFetch(uBones,ivec2(${JOINTS * 3 - 1}+l,r),0);return smoothstep(.049,-.053,p.y-ffLimb.w);}
`,
	BONEN = "float ffw=ffLoad(position);if(ffw>=0.)objectNormal=ffBend(objectNormal,ffw);objectNormal=vec3(dot(ffq0.xyz,objectNormal),dot(ffq1.xyz,objectNormal),dot(ffq2.xyz,objectNormal));",
	BONEP = "if(ffw>=0.){vec3 j=vec3(0.,ffLimb.w*ffLimb.z,0.);transformed.y*=ffLimb.z;transformed=ffBend(transformed-j,ffw)+j;}transformed=vec3(dot(ffq0,vec4(transformed,1.)),dot(ffq1,vec4(transformed,1.)),dot(ffq2,vec4(transformed,1.)));";

/* own: values that belong to one person, {name of the uniform: [type, name of the attribute in a crowd]}; again: makes the same material for a crowd; scale: metres of a part -> measures as modelled */
function person(kind, color, {pars = "", base = "", over = "", uniforms = {}, key = "", group = "", limb = null, own = {}, again = null, press = null, scale = "ff_k", dir = "ffDir", bones = null} = {}) {
	const k = KIND[kind],
		m = new THREE.MeshLambertMaterial({color}),
		O = Object.entries(own),
		id = kind + key + (limb ? "limb" : "");
	/* byLamp: the light of the lamps is already in here; person: nothing of the furniture (js/app/scene3d.js) */
	m.userData = {uniforms, own, limb, again, key: id + group, byLamp: true, person: true};
	m.onBeforeCompile = s => {
		Object.assign(s.uniforms, uniforms, {uBackD: BACK.dir, uBackC: BACK.col, uLamp: LAMP}, limb ? {uLimb: limb} : {}, press || {}, bones || {});
		s.vertexShader =
			"attribute vec4 clay;\nvarying vec4 vClay;\nvarying vec3 vObj,vObjN;\n#ifdef USE_INSTANCING\n" +
			O.map(([u, [t, a]]) => `attribute ${t} ${a};varying ${t} v${u};\n`).join("") +
			"#endif\n" +
			(limb ? LIMB : "") +
			(press ? PRESS() : "") +
			(bones ? BONES : "") +
			s.vertexShader
				.replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvObjN=normal;" + (limb ? LIMBN : "") + (bones ? BONEN : ""))
				.replace(
					"#include <begin_vertex>",
					`#include <begin_vertex>\nvClay=clay;vObj=position*${f4(1 / M[scale])};` +
						(limb ? LIMBP : "") +
						(press ? "transformed=ffPress(transformed,clay.a);" : "") +
						(bones ? BONEP : "") +
						"\n#ifdef USE_INSTANCING\n" +
						O.map(([u, [, a]]) => `v${u}=${a};`).join("") +
						"\n#endif\n"
				);
		const own_ =
			"#ifdef PEOPLE_CROWD\n" +
			O.map(([u, [t]]) => `varying ${t} v${u};\n#define ${u} v${u}\n`).join("") +
			"#else\n" +
			O.map(([u, [t]]) => `uniform ${t} ${u};\n`).join("") +
			"#endif\n";
		let f = "varying vec4 vClay;\nvarying vec3 vObj,vObjN;\nuniform vec3 uBackD,uBackC,uLamp;\n" + own_ + pars + COMMON + s.fragmentShader;
		const a = f.indexOf("#include <lights_lambert_fragment>"),
			e = "#include <lights_fragment_end>",
			b = f.indexOf(e) + e.length;
		f =
			f.slice(0, a) +
			SETUP.replace("FFTINT", f4(k.tint)).replace("FFDIR", dir) +
			`
${kind === "skin" ? "/* moonlight must not turn skin grey */\nfloat ffCold=smoothstep(.02,.22,ffT.b-ffT.r);ffT*=mix(vec3(1.),vec3(1.13,.975,.92),ffCold);ffE*=1.+.24*ffCold;" : ""}
vec3 c=diffuseColor.rgb,ffK=${v3(k.shade)};float ffInk=0.;
${base}
float ffX=ffH+(ffA-1.)*${k.ao.toFixed(3)},ffL=smoothstep(${f4(k.edge - k.soft)},${f4(k.edge + k.soft)},ffX)*smoothstep(.22,.70,ffSh);
${over}
${k.light}
vec3 ffS=pow(c,vec3(1.14))*ffK*ffTa${kind === "skin" ? "" : "+vec3(.011,.010,.022)*(1.-smoothstep(.0,.10,dot(c,ffW)))"},col=mix(ffS,c*ffT,ffL);
col=mix(col,col*${v3(k.deep)},smoothstep(.55,.12,ffA));
col*=mix(.95,1.045,smoothstep(.25,.95,ffH));
${k.warm ? `col+=c*vec3(1.,.16,.10)*${k.warm.toFixed(3)}*ffL*(1.-ffL)*4.;` : ""}
float ffR=smoothstep(.58,.74,ffF)*smoothstep(-.05,.45,dot(ffN,normalize(ffDir+vec3(0.,.35,0.))))*smoothstep(.35,.8,ffA)*(1.-ffInk);
col*=mix(1.,.80,smoothstep(.66,.95,ffF)*(1.-ffR)*(1.-ffInk));
col+=(c*.65+.10)*ffT*ffR*${k.rim.toFixed(3)}*mix(.55,1.,ffSh);
col+=(c*.75+.10)*uBackC*smoothstep(.40,.56,ffF)*smoothstep(.10,.42,dot(ffN,uBackD))*smoothstep(.15,.6,ffA)*(1.-ffInk);
col=mix(col,c*mix(vec3(1.),ffT,.5),ffInk*.72);
reflectedLight.directDiffuse=col*ffE+c*uLamp*(.55+.45*ffL);
` +
			f.slice(b);
		s.fragmentShader = f;
	};
	if (limb) {
		const d = (m.userData.depth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking}));
		d.onBeforeCompile = s => {
			s.uniforms.uLimb = limb;
			s.vertexShader = LIMB + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat ffw=smoothstep(.049,-.053,position.y-ffLimb.w);" + LIMBP);
		};
		d.customProgramCacheKey = () => "peoplelimb";
	}
	if (press) {
		const d = (m.userData.depth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide}));
		d.onBeforeCompile = s => {
			Object.assign(s.uniforms, press);
			s.vertexShader = "attribute vec4 clay;" + PRESS() + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed=ffPress(transformed,clay.a);");
		};
		d.customProgramCacheKey = () => "peoplehair";
	}
	m.customProgramCacheKey = () => "people" + id;
	return m;
}

/* ---------- skin and face ---------- */
/* the palm (third channel) is always a little lighter and rosier than the back of the hand */
export const skinMat = color => person("skin", color, {key: "hand", base: "c=mix(c,mix(c,vec3(1.,.60,.47),.42),vClay.b);", again: () => skinMat("#ffffff")});
const hslOf = c => {
		const h = {};
		set(c).getHSL(h, THREE.SRGBColorSpace);
		return h;
	},
	fromHsl = (h, s, l) => new THREE.Color().setHSL((h + 1) % 1, Math.min(1, s), l, THREE.SRGBColorSpace);
/* from the one colour a student picks: middle and light of the iris; colour of the lines; of the brows */
export const irisOf = c => {
	const {h, s, l} = hslOf(c),
		k = Math.min(0.5, Math.max(0.41, 0.45 + (l - 0.45) * 0.35));
	return [fromHsl(h, s * 1.12, k), fromHsl(h + 0.055, s * 1.3, 0.82)];
};
export const inkOf = c => {
		const {h, s} = hslOf(c);
		return fromHsl(h, s * 0.9, 0.13).lerp(set("#34161f"), 0.45);
	};
export const browOf = c => {
		const {h, s, l} = hslOf(c);
		return fromHsl(h, s, l).lerp(inkOf(c), 0.55).lerp(set("#783c32"), 0.1);
	};
/* the pictures of the faces. The last ones stay; an older one leaves the graphics chip (a figure that still wears it brings it back by itself) */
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
		t.premultiplyAlpha = true;
		t.colorSpace = THREE.NoColorSpace;
		t.anisotropy = 8;
		a.tex = t;
		a.keep = (o.rows || []).length > 1;
		/* the picture for a crowd grows when more hair and hats have come: the one before it is given back */
		if (a.keep)
			for (const [old, b] of atlases)
				if (b.keep && old !== k && JSON.stringify({...JSON.parse(old), fringe: 0}) === JSON.stringify({...o, fringe: 0})) {
					b.tex.dispose();
					atlases.delete(old);
				}
		atlases.set(k, a);
	}
	return atlases.get(k);
}
/* o: {at: atlas(...), row, mood, hairNo, iris, hair, cheek 0 pink 1 none 2 orange 3 freckles, blush 0..1} */
export function faceMat(color, o) {
	const [m, l] = irisOf(o.iris || "#8a4a30"),
		n = MOODS.length,
		U = {
			uFace: {value: o.at.tex},
			uWho: {value: new THREE.Vector4((o.row || 0) * n + MOODS.indexOf(o.mood || "open"), o.hairNo ?? -1, o.cheek || 0, o.blush ?? 1)},
			uMid: {value: m},
			uLit: {value: l},
			uInk: {value: inkOf(o.hair || "#5a3a30")},
			uBrow: {value: browOf(o.hair || "#5a3a30")}
		},
		my = (o.mouthY ?? EYES.mouth).toFixed(3);
	const mat = person("skin", color, {
		/* the height between lashes and brows stands in the program (FBROW) */
		key: "face" + my + "s" + o.at.split.map(f4).join(),
		scale: "ff_kh",
		uniforms: U,
		dir: "normalize(ffDir*vec3(1.,.28,1.)+vec3(0.,.12,.30))",
		pars: "uniform sampler2D uFace;\n#define uCell uWho.x\n#define uHairNo uWho.y\n#define uCheek uWho.zw\n",
		own: {uWho: ["vec4", "aWho"], uMid: ["vec3", "aMid"], uLit: ["vec3", "aLit"], uInk: ["vec3", "aInk"], uBrow: ["vec3", "aBrow"]},
		again: () => faceMat("#ffffff", o),
		base: `
c=mix(c,uBrow,step(.06,vObj.z)*step(-.13,vObj.y)*step(abs(vObj.x),.305));
vec3 ffSk=c;float ffDark=1.-smoothstep(.10,.55,dot(c,ffW)),fw=smoothstep(.10,.30,-vObjN.z),fpx=fwidth(vObj.y)+1e-5;
float fce=floor(uCell+.5),fcol=mod(fce,${n}.),frow=floor(fce/${n}.);const float fCell=${o.at.cell.toFixed(6)},fStrip=${o.at.strip.toFixed(6)};
vec2 fu=vec2(.5-vObj.x/${f4(FACE.w)},(vObj.y-(${f4(FACE.y0)}))/${f4(FACE.h)});float fin=step(abs(fu.x-.5),.495)*step(abs(fu.y-.5),.495)*fw;vec2 fq=clamp(fu,.004,.996);
vec4 fc=texture2D(uFace,vec2((fcol+fq.x)/${n}.,1.-(frow+1.-fq.y)*fCell))*fin;
/* blush: a breath, low and outside; livelier when happy */
{vec2 q=vec2(abs(vObj.x)-.192,vObj.y+.171)/vec2(.066,.042);float r=length(q),b=(r<.5?mix(1.,.54,r*2.):mix(.54,0.,smoothstep(0.,1.,r*2.-1.)))*step(r,1.)*uCheek.y*((fcol==3.||fcol==4.)?1.18:1.)*fw,on=uCheek.x>.5&&uCheek.x<1.5?0.:uCheek.x>2.5?.55:1.;vec3 bc=uCheek.x>1.5&&uCheek.x<2.5?vec3(1.,.24,.07):vec3(1.,.14,.18);
c=mix(c,mix(bc,ffSk*vec3(1.75,.66,.62)+vec3(.05,0.,.0),ffDark*.75),b*on*mix(.42,.62,ffDark));
if(uCheek.y>.75&&(uCheek.x<.5||uCheek.x>1.5&&uCheek.x<2.5)){vec2 o=vec2(abs(vObj.x)-.192+(vObj.y+.171)*-.55,vObj.y+.171);float x=abs(o.x)>.0085?abs(abs(o.x)-.017):abs(o.x),d=length(vec2(x,max(abs(o.y)-.0068,0.)));c=mix(c,mix(bc*vec3(.93,.75,.80),ffSk*vec3(1.35,.62,.60),ffDark*.7),(1.-smoothstep(.0021-fpx,.0021+fpx,d))*fw*.50);}
if(uCheek.x>2.5){float d=9.;for(int i=0;i<5;i++){vec2 o=i==0?vec2(-.030,.010):i==1?vec2(-.004,.018):i==2?vec2(-.014,-.008):i==3?vec2(.020,.006):vec2(.012,-.014);d=min(d,length(vec2(abs(vObj.x)-.186,vObj.y+.168)-o));}c=mix(c,ffSk*vec3(.68,.42,.32),(1.-smoothstep(.0040-fpx,.0040+fpx,d))*fw*.75);}}
/* nose: a breath of shade and a point of light */
{vec2 q=vec2(vObj.x,vObj.y-(${my}+.054))/vec2(.0085,.0055);c=mix(c,ffSk*vec3(.86,.50,.44),(1.-smoothstep(.4,1.25,length(q)))*fw*.75);float d=length(vec2(vObj.x+.004,vObj.y-(${my}+.0645)));c=mix(c,min(ffSk*1.5+.22,1.),(1.-smoothstep(.0032-fpx,.0032+fpx,d))*fw*.75);}
float fwh=fc.r,fm=fc.g,fl=fc.b,fi=max(0.,fc.a-fc.r-fc.g-fc.b),fmo=smoothstep(${my}+.030,${my}+.024,vObj.y)*step(abs(vObj.x),.07),fbr=1.-fmo;
/* lines stay readable on every skin: a brow is never lighter than a third of the skin; ink and mouth go deeper on dark skin */
vec3 fB=uBrow*min(1.,.36*dot(ffSk,ffW)/max(dot(uBrow,ffW),1e-4)),fI=uInk*(1.-.55*ffDark);
/* brows have no iris around them: where only ink lies above the eyes it takes the colour of the brow (red channel of the row is 0 there) */
vec3 fE=uMid*fm+uLit*fl+mix(fI,fB,smoothstep(.0,.004,vObj.y-FBROW))*fi+vec3(.02,.0,.10)*fwh*(1.-fwh)*fbr,fM=vec3(1.,.27,.29)*fm+${lin("#7a2330")}*(1.-.45*ffDark)*fi;
c=c*(1.-fc.a)+mix(fE,fM,fmo)+vec3(1.,.985,.985)*fwh;ffInk=smoothstep(.2,.9,fc.a);
float ffFr=1.;if(uHairNo>-.5){vec2 q=vec2(.5-vObj.x/${f4(SHADE.w)},(vObj.y-(${f4(SHADE.y0)}))/${f4(SHADE.h)});vec2 qc=clamp(q,.01,.99);ffFr=1.-smoothstep(.30,.70,texture2D(uFace,vec2((floor(uHairNo+.5)+qc.x)/${STRIP}.,qc.y*fStrip)).r)*step(0.,q.y);}`.replace(
			"FBROW",
			o.at.split
				.map((v, i) => (i === o.at.split.length - 1 ? f4(v) : `frow<${i}.5?${f4(v)}:`))
				.join("")
				.replace(/^.*$/, "($&)")
		),
		over: "ffL*=mix(1.,ffFr,smoothstep(-.10,.05,-vObjN.z));"
	});
	mat.userData.face = U;
	mat.faceMap = o.at.tex; /* so that the scene can send the picture to the graphics chip before the first frame */
	return mat;
}

/* ---------- hair ---------- */
/* one calm deeper tone towards the ends, the same for all locks: light hair gets its form from it */
const DEEP = "ffRgb(vec3(fract(hv.x-hd*.3),min(1.,hv.y*mix(1.02,1.16,smoothstep(.15,.7,hv.z))+.05*smoothstep(.3,.8,hv.z)),hv.z*mix(1.45,mix(.88,.77,smoothstep(.3,.8,hv.z)),smoothstep(.02,.14,hv.z))))",
	/* the light on the hair: one thin bow round the head (degrees from the top), thick and thin by turns, with long soft ends and a few gaps. It belongs to the head, not to the single locks */
	RING = `float az=atan(rp.x,-rp.z),wk=.50+.52*sin(az*3.+.75)+.34*sin(az*5.-.5),wm=smoothstep(.0,.75,wk),wd=2.3*wm,ew=fwidth(th)*.75+.10;
float r0=(1.-smoothstep(wd-ew,wd+ew,abs(th-47.5-1.5*sin(az*2.+.5)-1.1*sin(az*7.))))*smoothstep(.0,.30,wm);`;
/* hat: ff_hat of the hat that is worn; tail: ff_tail of this hair */
export function hairMat(color, {hat = null, tail = null} = {}) {
	const m = person("hair", color, {
		scale: "ff_kh",
		/* people with the same hair and another hat are drawn apart */
		group: hat ? "hat" + hat.join() : "",
		press: {uHat: {value: new THREE.Vector4(...(hat || [0, 0, 0, 0]))}, uTail: {value: new THREE.Vector3(...(tail || [0, 0, 0]))}},
		again: () => hairMat("#ffffff", {hat, tail}),
		base: `
if(!gl_FrontFacing)ffA=.42;
vec3 hv=ffHsv(c);float hu=vClay.g,hs=vClay.b,hr=fract(vClay.a*2.),hw=abs(hu*2.-1.),hd=mix(.022,-.030,step(.45,hv.x));   /* across, along, number of the strand */
vec3 deepC=${DEEP},ringC=ffRgb(vec3(fract(hv.x+hd*mix(1.7,.7,smoothstep(.5,.6,hv.x))),min(1.,hv.y*mix(1.15,.60,smoothstep(.02,.40,hv.z))),min(1.,hv.z*1.34+.07)));
ffK=mix(vec3(.52,.50,.74),vec3(.72,.43,.46),smoothstep(-.10,.25,(c.r-c.b)/max(hv.z,.01)));c*=mix(.93,1.,smoothstep(.0,.22,hs));
c=mix(c,deepC,smoothstep(.40,1.02,hs)*.72);
/* every lock is a soft round: deeper at its borders, black hair shows its form by a breath of light on the middle */
c*=mix(mix(.62,.82,smoothstep(.02,.14,hv.z)),mix(1.55,1.05,smoothstep(.02,.14,hv.z)),smoothstep(.05,.95,1.-hw*hw));
float ln=fwidth(hu)+.004,h2=fract(hr*7.31),w1=.030*(1.-smoothstep(.05,.28+.2*h2,hs)),w2=.036*smoothstep(.46+.22*h2,.94,hs)*step(.22,h2),l1=1.-smoothstep(w1,w1+ln,abs(hu-(.28+.18*hr))),l2=1.-smoothstep(w2,w2+ln,abs(hu-(.70-.24*hr)));
c*=1.-(l1*step(.002,w1)*.20+l2*step(.002,w2)*.17)*(1.-smoothstep(.05,.16,ln));`,
		over: `
/* light on the head by place (RING), on tails by the way along the strand */
vec3 rp=vObj-vec3(0.,.02,.02);float rl=length(rp),th=degrees(acos(clamp(dot(rp/rl,normalize(vec3(0.,1.,-.10))),-1.,1.))),tt=1.-hw*hw,zz=abs(fract(hu*2.6+hr*3.)-.5)*2.;
${RING}
float sh=.235+(hr-.5)*.05,es=fwidth(hs)+.002,r1=(1.-smoothstep(.030*tt*(1.-.35*zz)-es,.030*tt*(1.-.35*zz)+es,abs(hs-sh)))*step(.02,tt)*.7;
r0=mix(r0,r1,smoothstep(.435,.455,rl))*smoothstep(.22,.50,ffA)*step(.5,float(gl_FrontFacing));
c=mix(c,ringC,r0*mix(.30,.72,ffL));`
	});
	m.side = THREE.DoubleSide;
	return m;
}

/* ---------- cloth ---------- */
/* colour numbers: 0 the colour of the piece, 2 the same deeper, 3 the same lighter, 13 first accent, 14 second accent, 1 white, the rest fixed */
export const PAL = ["", "#fffdf8", "", "", "#e5485d", "#2c3560", "#f4c04e", "#f7ead2", "#2f2a3c", "#ff9db4", "#7fd3c6", "#b7bccd", "#8a5a42", "", "", "#6f86d6"];
/* patterns: 1 ribs, 2 cable knit, 3 checks on pleats, 4 two lines in a ribbed band, 5 shiny, 6 line round a sole, 7 stripes of a tie, 8 wide ribs of a sleeve, 9 trousers under a hem, 10 toe cap, 11 sole,
   12 stripes across, 13 spots of paint, 14 small stars, 15 lines of a check (lining, scarf) */
/* clear: 0..1 = how much is seen through it (glass, raincoat), for parts with ff_clear */
export function clothMat(color, {acc = "#e5485d", acc2 = "#2c3560", limb = null, clear = 0} = {}) {
	const m = person("cloth", color, {
		limb,
		group: clear ? "clear" + clear : "",
		uniforms: {uAcc: {value: set(acc)}, uAcc2: {value: set(acc2)}},
		own: {uAcc: ["vec3", "aAcc"], uAcc2: ["vec3", "aAcc2"]},
		again: () => clothMat("#ffffff", {clear, limb: limb && {value: new THREE.Vector4(0, 0, 1, 0)}}),
		pars: `
vec3 ffPal(int i,vec3 c){${PAL.map((p, i) => (p ? `if(i==${i})return ${lin(p)};` : "")).join("")}if(i==2)return pow(c,vec3(1.15))*.62;if(i==3)return mix(c,vec3(1.),.35);if(i==13)return uAcc;if(i==14)return uAcc2;return c;}
float ffBand(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
#define ffBody (vObj.y-${f4(M.ff_drop / M.ff_k)})
`,
		base: `
int zi=int(floor(vClay.g*15.+.5)),pi=int(floor(vClay.a*15.+.5));c=ffPal(zi,c);float pb=vClay.b,pw=fwidth(pb)*.7+.002;
if(pi==1||pi==4){vec2 q=normalize(vec2(vObj.x,-vObj.z-.018)+1e-5);float w=length(fwidth(q))*9.,r=abs(fract(atan(q.x,q.y)*9.)-.5)*2.;c*=1.-.20*smoothstep(.55-w,.85+w,r)*(1.-smoothstep(.35,.8,w));}
if(pi==4){c=mix(c,uAcc,ffBand(pb,.20,.44,pw));c=mix(c,uAcc2,ffBand(pb,.58,.80,pw));}
if(pi==2){float y=ffBody,w=fwidth(vObj.x)+fwidth(y)*.5+1e-4,x=abs(abs(vObj.x)-.078),s1=sin(y*105.)*.0135,cb=min(abs(x-s1),abs(x+s1)),e=min(abs(x-.024),abs(x-.031));float k=(1.-smoothstep(.0022,.0022+w*1.4,cb))*step(x,.02)+(1.-smoothstep(.0014,.0014+w*1.4,e));c*=1.-.26*min(k,1.)*(1.-smoothstep(.006,.014,w));}
if(pi==8){vec2 q=normalize(vec2(vObj.x,-vObj.z-.018)+1e-5);float w=length(fwidth(q))*2.5,r=abs(fract(atan(q.x,q.y)*2.2282)-.5)*2.;c*=1.-.15*smoothstep(.80-w,.90+w,r)*(1.-smoothstep(.3,.7,w));}
if(pi==3){float y=ffBody,yw=fwidth(y)*.7+.0004,g=fract((y-.272)/.074),gw=yw/.074;c=mix(c,c*vec3(.70,.70,.80),ffBand(pb,.26,.62,pw)*.75);c=mix(c,c*vec3(.70,.70,.80),ffBand(g,.30,.68,gw)*.75);c=mix(c,uAcc,max(ffBand(pb,.415,.465,pw),ffBand(g,.46,.52,gw))*.9);c=mix(c,vec3(1.),max(ffBand(pb,.80,.835,pw),ffBand(g,.90,.94,gw))*.55);}
if(pi==12)c=mix(c,uAcc,ffBand(fract(vObj.y/.052),.48,.98,fwidth(vObj.y)*14.));
if(pi>12){float R=length(vObj.xz),n=R>.085?14.:6.,s=pi==14?.072:.062;vec2 g=vec2((atan(vObj.x,-vObj.z)/6.28319+.5)*n,vObj.y/s),k=vec2(0.);   /* cells round the body or the limb */
if(pi==15){vec2 h=abs(fract(g*1.5)-.5),w=fwidth(g*1.5)*.7;w=min(w,.2);c=mix(c,c*.72,max(smoothstep(.30-w.x,.30+w.x,h.x),smoothstep(.30-w.y,.30+w.y,h.y))*.6);c=mix(c,uAcc,max(1.-smoothstep(.05,.05+w.x,h.x),1.-smoothstep(.05,.05+w.y,h.y))*.85);}
else{g.x+=.5*mod(floor(g.y),2.);k=floor(g);k.x=mod(k.x,n);vec2 q=fract(g)-.5,z=fract(sin(vec2(dot(k,vec2(12.98,78.23)),dot(k,vec2(39.34,11.13))))*43758.5);q+=(z-.5)*.34;float a=atan(q.x,q.y),e=length(q),w=length(fwidth(g))*.6;
if(pi==14)c=mix(c,z.x>.45?uAcc:uAcc2,1.-smoothstep(-w,w,e*dot(vec2(.418,.909),vec2(cos(abs(fract(a*.795775+.5)-.5)*1.256637),sin(abs(fract(a*.795775+.5)-.5)*1.256637)))-.1003));
else{vec3 p=z.x<.25?uAcc:z.x<.5?uAcc2:z.x<.75?vec3(.95,.55,.10):vec3(.15,.55,.75);c=mix(c,p,(1.-smoothstep(-w,w,e-(.15+.15*z.y)*(1.+.18*sin(3.*a+z.x*9.))))*step(.25,z.y));}}}
if(pi==6)c=mix(c,uAcc,ffBand(pb,.40,.62,pw));
if((pi==6||pi==11)&&vObjN.y<-.7){float z=(vObj.z+.17)*46.,w=fwidth(z);c*=1.-.24*ffBand(fract(z),.30,.70,w)*step(vObj.z,.075);if(pi==11)c*=1.-.25*step(.0,vObj.z);}   /* tread */
if(pi==10){float d=length(vec2(vObj.x*.80,vObj.z+.160+(vObj.y-.03)*.30))-.070,w=fwidth(d);c=mix(c,vec3(1.,.985,.95),1.-smoothstep(-w,w,d));c*=1.-.22*(1.-smoothstep(.0012,.0012+w*1.5,abs(d)));}
if(pi==7){float d=(vObj.x*.8+vObj.y)*36.;c=mix(c,mix(c,vec3(1.),.75),ffBand(fract(d),.30,.52,fwidth(d)*.7));}`,
		over: `
if(pi==9){float y=ffBody+vObj.x*.10-.424,w=fwidth(y);ffL*=1.-smoothstep(-w,w,y);}
if(pi==5&&pb>.5){/* a raincoat: a narrow bow of light on the shoulder and one above the hem, in a paler tone of the coat */
float y=ffBody,q=vObj.x+.074,w=fwidth(y)+.0008,e=abs(y-(.800-5.5*q*q)),r=vObj.x+.030,g=abs(y-(.402+.9*r*r)),k=(1.-smoothstep(.0050-w,.0050+w,e))*(1.-smoothstep(.030,.052,abs(q)))+(1.-smoothstep(.0045-w,.0045+w,g))*(1.-smoothstep(.060,.105,abs(r)))+(1.-smoothstep(.0045-w,.0045+w,g))*(1.-smoothstep(.012,.020,abs(r-.150)));c=mix(c,mix(c,vec3(1.),.55),min(k,1.)*step(vObj.z,0.)*.85);}
else if(pi==5){float sp=dot(ffN,normalize(ffLd+ffV*1.3)),w=fwidth(sp)+.004;c=mix(c,vec3(1.),smoothstep(.965-w,.965+w,sp)*.75);c=mix(c,c*1.5+.03,smoothstep(.90-w,.90+w,sp)*.35);}`
	});
	if (clear) Object.assign(m, {transparent: true, opacity: 1 - clear, depthWrite: false});
	return m;
}

/* ---------- a whole person far away ---------- */
/* at: the shared picture of the faces; bones: {value: the picture with the joints}. Per person: aRow, aCell [cell of the face + 100 x kind of eye: 0 brown, 1 blue, 2 rose], aC1 … aC4 colours of skin, hair, top, bottom */
export function farMat(at, bones) {
	const n = MOODS.length,
		m = person("far", "#ffffff", {
			key: "far",
			scale: "ff_kh",
			bones: {uBones: bones},
			uniforms: {uFace: {value: at.tex}},
			own: {uCell: ["float", "aCell"], uHairC: ["vec3", "aC2"], uTint: ["vec4", "tint"]},
			pars: "uniform sampler2D uFace;varying float vKind;\n",
			base: `
float kd=floor(vKind+.5);bool hr=kd==1.,sk=kd==0.||kd==3.;c=uTint.rgb;
ffK=hr?mix(vec3(.52,.50,.74),vec3(.72,.43,.46),smoothstep(-.10,.25,(c.r-c.b)/max(max(c.r,max(c.g,c.b)),.01))):sk?vec3(.86,.57,.56):ffK;
if(hr){vec3 hv=ffHsv(c);float hd=mix(.022,-.030,step(.45,hv.x));vec3 deepC=${DEEP};c*=mix(.93,1.,smoothstep(0.,.22,vClay.b));c=mix(c,deepC,smoothstep(.40,1.02,vClay.b)*.72);}
if(kd==3.&&vObj.z>.045&&vObj.y>-.17)c=uHairC*.8;   /* no skin between the few locks at the back */
else if(kd==3.){ffH=dot(ffN,normalize(ffDir*vec3(1.,.28,1.)+vec3(0.,.12,.30)))*.5+.5;float dk=1.-smoothstep(.10,.55,dot(c,ffW)),fw=smoothstep(.10,.30,-vObjN.z),fci=floor(uCell+.5),fey=floor(fci/100.),fce=fci-fey*100.,fcol=mod(fce,${n}.),frow=floor(fce/${n}.);const float fCell=${at.cell.toFixed(6)};vec3 sc=c,eM=fey<.5?vec3(.36,.12,.035):fey<1.5?vec3(.07,.16,.55):vec3(.42,.07,.18),eL=fey<.5?vec3(.85,.45,.18):fey<1.5?vec3(.36,.55,.95):vec3(.9,.42,.6);
vec2 fu=vec2(.5-vObj.x/${f4(FACE.w)},(vObj.y-(${f4(FACE.y0)}))/${f4(FACE.h)});float fin=step(abs(fu.x-.5),.495)*step(abs(fu.y-.5),.495)*fw;vec2 fq=clamp(fu,.004,.996);
vec4 fc=texture2D(uFace,vec2((fcol+fq.x)/${n}.,1.-(frow+1.-fq.y)*fCell))*fin;
{vec2 q=vec2(abs(vObj.x)-.192,vObj.y+.171)/vec2(.066,.042);c=mix(c,mix(vec3(1.,.14,.18),sc*vec3(1.75,.66,.62),dk*.75),(1.-smoothstep(.2,1.,length(q)))*fw*.34);}
float fi=max(0.,fc.a-fc.r-fc.g-fc.b);c=c*(1.-fc.a)+eM*fc.g+eL*fc.b+(uHairC*.12+vec3(.03,.012,.016))*fi+vec3(1.,.985,.985)*fc.r;ffInk=smoothstep(.2,.9,fc.a);}`,
			over: `
if(hr){vec3 rp=vObj-vec3(0.,.02,.02);float rl=length(rp),th=degrees(acos(clamp(dot(rp/rl,normalize(vec3(0.,1.,-.10))),-1.,1.)));${RING}c=mix(c,c*1.28+.04,r0*step(rl,.45)*smoothstep(.22,.50,ffA)*mix(.25,.7,ffL));}`
		});
	m.defines = {PEOPLE_CROWD: 1};
	const first = m.onBeforeCompile;
	m.onBeforeCompile = s => {
		first(s);
		s.vertexShader = s.vertexShader
			.replace("attribute vec4 clay;", "attribute vec4 clay;attribute vec3 aC1,aC3,aC4;varying float vKind;")
			.replace("vuTint=tint;", "vKind=aBone.w;{int i=int(aBone.z+.5);vec3 t=tint.rgb*tint.rgb;vuTint=vec4(i==0?t:t*4.*(i==1?aC1:i==2?aC2:i==3?aC3:aC4),1.);}");
	};
	const d = (m.userData.depth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking}));
	d.onBeforeCompile = s => {
		s.uniforms.uBones = bones;
		/* a little thinner than the person itself, so that nobody throws a shadow on their own cheek */
		s.vertexShader = BONES + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nfloat ffw=ffLoad(position);transformed-=normal*.008;" + BONEP);
	};
	d.customProgramCacheKey = () => "peoplefar";
	return m;
}
