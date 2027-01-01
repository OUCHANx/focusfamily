/* The material of everything that stands in the town: one program draws roof tiles, bricks, boards, panes, awnings and leaves from four numbers at every corner of a shape
   (how open it lies, the number of its colour, one free number, the number of its pattern) and from its place in the pattern in metres. No picture; a line fades before it gets thinner than a point.
   The houses are modelled with tools/blender/town/town.py, which reads PALETTE and PATTERNS from this file: the order of the names is part of the 3D files, new ones go to the end.
     town(THREE, {lite})   {material({glow}), paint(geometry, colour, pattern), colours({name: "#rrggbb"}), time, green}
     lit(THREE, material, {lamps, on, fill})   the lamps of a house warm its own walls, and its front gets a little light back from the bright square
     halos(THREE, list)    soft light around lamps and windows, all in one draw call
     beams(THREE, list)    the turning light of the lighthouse
   The light and the shade come from toon.js. */
export const PALETTE = {
	white: "#ffffff",
	cream: "#fbeed3",
	peach: "#ffd9b8",
	sand: "#f1dcb6",
	stone: "#cfd0e0",
	stoneD: "#a5a8c4",
	warmstone: "#e6d5bd",
	terra: "#d98a63",
	coral: "#ff8d6e",
	coralD: "#e8674f",
	red: "#ea5463",
	rose: "#f77f9f",
	pink: "#ffb3c8",
	pinkL: "#ffdbe4",
	gold: "#f7c64e",
	yellow: "#ffe08a",
	mint: "#74cf93",
	mintL: "#b9ecd2",
	sage: "#8fc7a4",
	leafD: "#3f9d6c",
	teal: "#35b3c2",
	tealD: "#1f8ba3",
	sky: "#8ccdf5",
	blue: "#4f8fe0",
	navy: "#34407a",
	navyD: "#262c57",
	peri: "#8598ea",
	lilac: "#c9b8f2",
	plum: "#8a63b8",
	wood: "#a56c46",
	woodL: "#d29a68",
	woodD: "#74482f",
	soil: "#8a5c44",
	bark: "#94674c",
	ink: "#3a3350",
	metal: "#7d86ad",
	kawara: "#5a6b96",
	brick: "#e58a6a",
	brickD: "#c96a52",
	paper: "#fff4dc",
	leaf1: "#6cc65f",
	leaf2: "#9ad65a",
	leaf3: "#3fae78",
	blossom: "#ffb6cf",
	water: "#6fd0f2",
	lamp: "#ffe7a6",
	copper: "#58b8a4",
	grape: "#6a58a8"
};
export const PATTERNS = [
	"plain",
	"tiles",
	"brick",
	"planks",
	"boards",
	"shine",
	"glass",
	"stripe",
	"kawara",
	"leaf",
	"lamp",
	"stone",
	"plaster",
	"shoji",
	"water",
	"dots",
	"books",
	"check",
	"flag",
	"thatch",
	"metal",
	"waves",
	"glow",
	"fluff"
];
/* the packed files keep the place in the pattern as whole numbers from -1 to 1 (16 bits), one of them is this many metres */
export const METRES = 64;
const NAMES = Object.keys(PALETTE),
	is = n => `k==${PATTERNS.indexOf(n)}`;
/* leaf: the colour of this one tree (js/nature.js), nothing for everything else */
const VERT = `attribute vec4 clay;
attribute vec3 leaf;
uniform vec3 uPal[${NAMES.length}];
varying vec3 vBase,vOb;
varying vec2 vPl,vSh;
flat varying int vPat;
`;
/* so many small things can be gone at the same moment */
const OFF = 6;
/* how much of a tree at p is gone */
const GONE_AT = `uniform vec3 uWay,uArch;uniform vec2 uEye;uniform vec4 uOff[${OFF}];
float wGone(vec2 p){vec2 u=uWay.xy-uEye,t=p-uEye;float l=max(dot(u,u),.01),k=dot(t,u)/l,s=abs(t.x*u.y-t.y*u.x)/sqrt(l);
return uWay.z*(1.-smoothstep(3.2,4.6,s))*smoothstep(-.3,-.16,k)*(1.-smoothstep(.74,.88,k));}\n`;
/* how much of a tree (an instance), of the arch or of a small thing is gone: material({whole}). vOwn 1: never in part */
const GONE = {
	tree: `
#ifdef USE_INSTANCING
vGone=wGone(vec2(instanceMatrix[3].x,instanceMatrix[3].z));
#endif
`,
	thing: `
if(abs(position.x-uArch.x)<3.8&&abs(position.z-uArch.y)<1.7)vGone=uArch.z;
for(int i=0;i<${OFF};i++)if(distance(position.xz,uOff[i].xy)<uOff[i].z){vGone=uOff[i].w;vOwn=1.;}`
};
/* wL: a line on every whole number of x, half as wide as w. wS: a band from a to b. wLeaf: clumps of leaves (x = 1 in the middle of a clump, y = its number).
   Every pattern knows how big a point of the screen is on it (fwidth) and turns into its middle colour before its lines get too fine */
const HELP = `varying vec3 vBase,vOb;
varying vec2 vPl,vSh;
flat varying int vPat;
uniform float uGlow,uTime,uWarm;
uniform vec3 uGreen;
vec3 wEm=vec3(0.);
float wAdd=0.;
float wH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float wN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wH(i),wH(i+vec2(1,0)),f.x),mix(wH(i+vec2(0,1)),wH(i+vec2(1,1)),f.x),f.y);}
float wL(float x,float w){float a=fwidth(x);return (1.-smoothstep(w,w+a*1.2,abs(fract(x-.5)-.5)))*(1.-smoothstep(.25,.7,a));}
float wS(float a,float b,float x){float w=fwidth(x)*.7+1e-4;return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
float wH3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
vec2 wLeaf(vec3 q){
 vec3 i=floor(q-.5),f=q-i;float d=9.,h=0.;
 for(int k=0;k<8;k++){vec3 g=vec3(float(k&1),float((k>>1)&1),float(k>>2)),r=g+vec3(wH3(i+g),wH3(i+g+31.7),wH3(i+g+71.3))*.7+.15-f;float e=dot(r,r);if(e<d){d=e;h=wH3(i+g+113.1);}}
 return vec2(1.-d,h);}
/* leaves in the sun: lighter, green ones a little more yellow */
vec3 wTip(vec3 c){float m=max(c.r,max(c.g,c.b)),w=c.g>c.r*1.05?1.:0.;return min(mix(c,vec3(m),mix(.46,.12,w))*mix(vec3(1.22,1.26,1.24),vec3(1.95,1.42,.86),w)+vec3(.05,.045,.03),vec3(1.));}
/* the shade inside a pattern leans to violet, like the shade of the whole world */
vec3 wShade(vec3 c){return c*vec3(.74,.70,.86);}
const vec3 PALE=vec3(1.,.985,.95);
`;
const PAINT = `vec3 wPaint(vec3 c,float b){
 int k=vPat;vec2 p=vPl;
 if(${is("tiles")}){
  float w=.31,h=.27,ro=floor(p.y/h),fy=fract(p.y/h),x=p.x/w+.5*mod(ro,2.),fx=fract(x)-.5,e=fy-(.52+.44*sqrt(max(0.,1.-4.*fx*fx))),a=fwidth(p.y/h),o=smoothstep(-a,a,e),far=1.-smoothstep(.35,.9,a);
  vec2 id=mix(vec2(ro,floor(x)),vec2(ro+1.,floor(p.x/w+.5*mod(ro+1.,2.))),step(0.,e));
  vec3 q=c*mix(.92,1.07,wH(id+3.));
  q=mix(q,wShade(q),o*(1.-smoothstep(0.,.46,e))*.9);
  q=mix(q,q*1.13+.025,smoothstep(-.17-a,-.13,e)*(1.-smoothstep(-.09,-.05+a,e))*(1.-o)*.6);
  return mix(c*.97,q,far);}
 if(${is("kawara")}){
  float u=p.x/.30,a=fwidth(u),x=abs(fract(u)-.5)*2.,r=smoothstep(.46-a*2.,.46+a*2.,x),far=1.-smoothstep(.35,.9,a);
  vec3 q=mix(c*1.10,wShade(c),r*(.55+.45*smoothstep(1.,.5,x)));
  q*=1.-.22*wL(p.y/.34+.5*r,.05);
  q=mix(q,q*1.25+.03,(1.-smoothstep(.10,.10+a*2.,abs(x-.12)))*.5);
  return mix(c*.94,q,far);}
 if(${is("brick")}){
  float y=p.y/.17,ro=floor(y),far=1.-smoothstep(.3,.8,fwidth(y));vec2 q=vec2(p.x/.36+.5*mod(ro,2.),y);
  c*=mix(1.,mix(.91,1.09,wH(floor(q)+7.)),far);
  return mix(c,c*vec3(1.08,1.12,1.14)+.03,max(wL(q.x,.028),wL(q.y,.055))*.75);}
 if(${is("planks")}||${is("boards")}){
  float u=(${is("planks")}?p.x:p.y)/.17,far=1.-smoothstep(.35,.9,fwidth(u));
  c*=mix(1.,mix(.94,1.05,wH(vec2(floor(u),3.))),far);
  return mix(c,wShade(c),wL(u,.045)*.75);}
 if(${is("stone")}){
  float y=p.y/.30,ro=floor(y),a=fwidth(p.x)+fwidth(p.y),far=1.-smoothstep(.10,.30,a);
  vec2 q=vec2(p.x/.52+.37*ro,y),f=abs(fract(q)-.5)*vec2(.52,.30);
  float d=length(max(f-vec2(.26-.07,.15-.07),0.))-.07+.016;
  c*=mix(1.,mix(.95,1.05,wH(floor(q)+1.)),far);
  return mix(c,wShade(c),smoothstep(-a*.5,a*.5,d)*far*.55);}
 if(${is("plaster")}){
#ifdef LITE
  return c;
#else
  vec2 q=vec2(p.x/.36+.5*mod(floor(p.y/.17),2.),p.y/.17);
  float on=smoothstep(.74,.76,wN(floor(q)*.31+vec2(9.,2.)))*step(.30,wH(floor(q)+5.)),e=max(wL(q.x,.04),wL(q.y,.08));
  return c*mix(1.,mix(.96,1.02,smoothstep(.42,.56,wN(p*vec2(1.1,1.6)+4.))),.8)*(1.-.085*on*(1.-e)*(1.-smoothstep(.3,.8,fwidth(q.y))));
#endif
 }
 if(${is("stripe")})return mix(PALE,c,wS(.25,.75,fract(p.x*.5+.25)));
 if(${is("dots")}){vec2 q=p/.26;q.x+=.5*mod(floor(q.y),2.);float a=fwidth(q.y);return mix(c,PALE,(1.-smoothstep(.20-a,.20+a,length(fract(q)-.5)))*(1.-smoothstep(.4,1.,a)));}
 if(${is("check")}){vec2 q=floor(p/.32);return mix(c,PALE,mod(q.x+q.y,2.)*.8*(1.-smoothstep(.4,1.,fwidth(p.x/.32))));}
 if(${is("thatch")}){float u=p.x/.05,h=wH(vec2(floor(u),floor(p.y/.35)));return mix(c*mix(.93,1.04,h),wShade(c),wL(p.y/.42+h*.35,.05)*.5);}
 if(${is("waves")}){vec2 q=vec2(p.x/.30,p.y/.15);q.x+=.5*mod(floor(q.y),2.);float r=length(vec2(fract(q.x)-.5,fract(q.y)*.5));return mix(c,PALE,max(wS(.40,.47,r),wS(.22,.28,r))*.8*(1.-smoothstep(.3,.8,fwidth(q.x))));}
 if(${is("fluff")}){
  float d=0.;
#if NUM_DIR_LIGHTS > 0
  d=dot(normalize(vNormal),directionalLights[0].direction);
#endif
#ifdef LITE
  float w=fwidth(d)+.02;
  return mix(c*mix(.95,1.05,b),wTip(c),smoothstep(.70-w,.70+w,d)*.5*vSh.x);
#else
  /* from far away the leaves are only a soft heap: the clumps are not worked out at all */
  float a=length(fwidth(vOb))*6.2,far=1.-smoothstep(.35,1.1,a),j=0.;vec2 l=vec2(0.);
  if(far>0.){l=wLeaf(vOb*6.2);j=(clamp(l.x,0.,1.)-.62)*far;}
  vec3 t=wTip(c);
  wAdd=j*.24;c*=mix(.95,1.05,b);d+=j*.55+(l.y-.5)*.10*far;
  float w=fwidth(d)+.01;c=mix(c,t,smoothstep(.70-w,.70+w,d)*.55*vSh.x);
  w=fwidth(l.x)+.01;return mix(c,t,smoothstep(.90-w,.90+w,l.x)*step(.62,l.y)*.55*far);
#endif
 }
 if(${is("leaf")})return mix(c*mix(vec3(.80,.86,.96),vec3(1.),smoothstep(0.,.5,b)),c*1.12+vec3(.06,.09,-.02),smoothstep(.45,1.,b)*.75);
 if(${is("flag")}){
#ifdef LITE
  return c*.98;
#else
  vec2 q=p*1.75,i=floor(q),f=fract(q),m=i;float d1=9.,d2=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),r=g+vec2(wH(i+g),wH(i+g+17.))*.66+.17-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;m=i+g;}else if(d<d2)d2=d;}
  float j=sqrt(d2)-sqrt(d1),w=fwidth(j)+.01,far=1.-smoothstep(.10,.32,w);
  c*=mix(1.,mix(.96,1.04,wH(m+5.)),far);
  return mix(c,c*vec3(.86,.80,.78),(1.-smoothstep(.055-w,.055+w,j))*far*.8);
#endif
 }
 if(${is("water")}){float t=uTime*.25;vec2 q=p*1.1;float n=wN(q+vec2(t,-t*.6))+.5*wN(q*2.1-vec2(t*.7,t));return mix(c,vec3(1.),smoothstep(.98,1.03,n)*.75)*mix(.94,1.05,smoothstep(.5,.9,n));}
 if(${is("metal")})return mix(c,wShade(c),wL(p.x/.42,.03)*.8);
 return c;}
/* what shines by itself: panes (the sky by day, a warm room in the evening), paper doors, lamps, painted signs. As soon as somebody has switched the light on a pane is
   warm; the number of people makes it brighter, never paler */
vec3 wShine(vec3 c,float a,float b){
 int k=vPat;vec2 p=vPl;float gl=smoothstep(.04,.36,uGlow)*(.62+.38*uGlow);
 if(${is("glass")}||${is("books")}){
  vec3 day=mix(vec3(.80,.93,1.),vec3(.30,.62,.92),a),warm=mix(vec3(1.,.70,.17),vec3(1.,.43,.05),a*.85);
  float d=b+a*.45,s=wS(.36,.50,d)*.55+wS(.56,.60,d)*.45,n=p.x/.075,h=wH(vec2(floor(n),7.)),fy=fract(p.y/.42);
  float on=${is("books")}?step(fy,.50+.38*h)*step(.10,fract(n))*step(.10,wH(vec2(floor(n),2.+floor(p.y/.42))))*(1.-smoothstep(.3,.8,fwidth(n))):0.;
  vec3 bk=mix(vec3(.95,.38,.34),mix(vec3(.98,.76,.32),vec3(.25,.62,.72),step(.55,h)),step(.3,h));bk=mix(bk,vec3(.98,.95,.88),step(.84,h));
  c=mix(mix(day,bk*mix(vec3(1.),day,.35),on*.62),vec3(1.),s*(1.-gl*.75));
  wEm=mix(warm,bk*warm*1.1,on*.55)*gl;
  return c*(1.-.92*min(1.,gl*1.3));}
 if(${is("shoji")}){float g=max(wL(p.x/.24,.06),wL(p.y/.26,.055));c=mix(vec3(1.,.97,.90),vec3(.50,.32,.24),g);wEm=mix(vec3(.98,.62,.26),vec3(.22,.09,.04),g)*gl;return c*(1.-.7*gl);}
 if(${is("lamp")}){float f=max(0.,dot(normalize(vNormal),normalize(vViewPosition)));wEm=mix(vec3(1.,.42,.09),vec3(1.,.80,.42),smoothstep(.1,.95,f))*gl;return mix(c,vec3(1.),.35*f)*(1.-.75*gl);}
 /* stars and signs: bright by day too, not only where the sun falls on them */
 if(${is("glow")}){wEm=c*mix(.22,.95,gl);return c*(1.-.6*gl);}
 if(${is("water")}){wEm=c*vec3(.55,.85,1.)*uWarm*.36;return c;}
 if(${is("shine")}){float h=dot(normalize(vNormal),normalize(normalize(vViewPosition)+normalize(vec3(-.35,.9,.45))));c=mix(c,c*1.35+.05,wS(.86,2.,h)*.55);return mix(c,vec3(1.),wS(.955,2.,h)*.85);}
 return c;}
`;
export function town(THREE, {lite = false} = {}) {
	const time = {value: 0},
		warm = {value: 0},
		/* how far from the eye the melting begins (m) */
		near = {value: 3.8},
		/* my own figure as the lens sees it: its middle [x, y, z] and how far around it nothing green may hide it (0: nobody to look for) */
		me = {value: new THREE.Vector4()},
		/* where it stands [x, z, 1 while the lens is near it]; and an arch that is gone while the lens looks through it [x, z, how much of it is gone] */
		way = {value: new THREE.Vector3()},
		/* where the lens is [x, z] */
		eye = {value: new THREE.Vector2()},
		arch = {value: new THREE.Vector3()},
		/* the small things next to the line from the lens to my figure [x, z, how far they reach, how much of them is gone] */
		off = {value: Array.from({length: OFF}, () => new THREE.Vector4())},
		green = {value: new THREE.Vector3(1, 1, 1)},
		pal = {value: NAMES.map(n => new THREE.Color(PALETTE[n]))},
		gone = {uWay: way, uArch: arch, uOff: off, uEye: eye};
	return {
		/* what is gone takes its shadow with it, and the dark rim at its foot (rims in js/app/scene3d.js) */
		gone: {glsl: GONE_AT, uniforms: gone},
		dark(whole) {
			const m = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking});
			m.onBeforeCompile = s => {
				Object.assign(s.uniforms, gone);
				s.vertexShader = GONE_AT + s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\nfloat vGone=0.,vOwn=0.;${GONE[whole]}\nif(vGone>.5)gl_Position=vec4(2.,2.,2.,1.);`);
			};
			m.customProgramCacheKey = () => "dark" + whole;
			return m;
		},
		time,
		/* everything green is multiplied with this: the red light of the evening would turn it brown (GRADE.land) */
		green,
		me,
		way,
		eye,
		arch,
		off,
		/* 0 by day, 1 at night: gold, yellow and coral keep a little warmth of their own when only blue moonlight falls on them */
		warm,
		/* glow: how bright the windows and lamps are, {value: 0 to 1}, so that every house can have its own. fade: what stands right in front of the eye melts away in a fine
		   net of points, and so does what stands between the eye and my own figure (street lamps, garlands, trees, flowers; never houses, one would look into them). whole: "tree": a tree
		   on that way is gone altogether, "thing": so are the arch and the lamps, signposts, benches and tables that `off` names */
		material({glow = {value: 0}, fade = false, whole = ""} = {}) {
			const m = new THREE.MeshLambertMaterial();
			m.name = "world";
			m.userData.glow = glow;
			m.userData.melts = fade || !!whole;
			m.onBeforeCompile = s => {
				Object.assign(s.uniforms, {uPal: pal, uGlow: glow, uTime: time, uGreen: green, uWarm: warm, uNear: near, uMe: me, ...gone});
				s.vertexShader =
					VERT +
					(fade ? GONE_AT + "varying float vGone,vOwn;\n" : "") +
					s.vertexShader.replace(
						"#include <begin_vertex>",
						`#include <begin_vertex>
vBase=uPal[int(clay.g*255.+.5)];vPat=int(clay.a*255.+.5);if(vPat==${PATTERNS.indexOf("fluff")}&&leaf.g>0.)vBase=leaf;vSh=clay.rb;vPl=uv*${METRES}.;vOb=position;${fade ? "vGone=vOwn=0.;" + (GONE[whole] || "") : ""}`
					);
				s.fragmentShader = s.fragmentShader
					.replace(
						"#include <lights_lambert_pars_fragment>",
						`#include <lights_lambert_pars_fragment>\n${lite ? "#define LITE\n" : ""}${HELP}${PAINT}`
					)
					/* a corner that lies deep is darker and falls into shade earlier; in a pane the same number says how high it is */
					.replace(
						"#include <color_fragment>",
						`#include <color_fragment>
float wA=vPat==${PATTERNS.indexOf("glass")}||vPat==${PATTERNS.indexOf("books")}?1.:vSh.x;
diffuseColor.rgb=wShine(wPaint(vBase,vSh.y),vSh.x,vSh.y)*mix(vec3(1.),uGreen,smoothstep(0.,.12,vBase.g-vBase.r));
diffuseColor.rgb*=mix(vec3(.66,.60,.80),vec3(1.),smoothstep(.05,.62,wA));ffAo=wA+wAdd;
wEm+=diffuseColor.rgb*vec3(1.,.72,.42)*(smoothstep(.10,.45,diffuseColor.r-diffuseColor.b)*uWarm*.24);`
					)
					.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=wEm;");
				if (fade)
					s.fragmentShader =
						"uniform float uNear;uniform vec4 uMe;varying float vGone,vOwn;\n" +
						s.fragmentShader.replace(
							"#include <clipping_planes_fragment>",
							`{float nd=length(vViewPosition),seen=1.-vGone;if(vOwn<.5)seen=min(seen,smoothstep(uNear*.6,uNear*.95,nd));
if(uMe.w>0.&&vOwn<.5){float k=dot(-vViewPosition,uMe.xyz)/dot(uMe.xyz,uMe.xyz);if(k>.02&&k<1.+.45/length(uMe.xyz)){vec3 off=(-vViewPosition/k-uMe.xyz)*vec3(2.1,1.,1.);seen=min(seen,smoothstep(uMe.w*.82,uMe.w,length(off)));}}
if(seen<1.){ivec2 px=ivec2(mod(gl_FragCoord.xy,4.));int i=px.x+px.y*4;
float net[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);if((net[i]+.5)/16.>seen)discard;}}`
						);
			};
			m.customProgramCacheKey = () => "town" + lite + fade + whole;
			return m;
		},
		/* a shape made in code gets the same four numbers */
		paint(g, colour, pattern = "plain", open = 1, free = 0.5) {
			const n = g.attributes.position.count,
				a = new Uint8Array(n * 4),
				c = [open * 255, NAMES.indexOf(colour), free * 255, PATTERNS.indexOf(pattern)];
			for (let i = 0; i < n; i++) a.set(c, i * 4);
			if (g.attributes.uv) for (let i = 0; i < n * 2; i++) g.attributes.uv.array[i] /= METRES;
			return g.setAttribute("clay", new THREE.BufferAttribute(a, 4, true));
		},
		/* the same names in other colours (seasons, evening), for everything at once */
		colours(o) {
			for (const n in o) pal.value[NAMES.indexOf(n)].set(o[n]);
		},
		/* the colours as three.js colours, for whoever wants to mix them */
		colour: n => pal.value[NAMES.indexOf(n)]
	};
}
/* a patch for the material of one house. lamps: up to eight [x, y, z, size] in the world, on: how bright they burn, fill: {value: Vector3}, the direction its front looks at,
   as long as the light is strong. A front that turns its back to the sun would be grey otherwise: a real street throws light back at it */
const LAMPS = 8;
export function lit(THREE, m, {lamps = [], on = {value: 0}, fill = {value: new THREE.Vector3()}, lite = false} = {}) {
	const at = Array.from({length: LAMPS}, (_, i) => new THREE.Vector4(...(lamps[i] || [0, 0, 0, 0]).slice(0, 4))),
		before = m.onBeforeCompile,
		key = m.customProgramCacheKey(),
		few = lite ? 0 : LAMPS;
	m.customProgramCacheKey = () => key + "|lit" + few;
	m.onBeforeCompile = (s, r) => {
		before.call(m, s, r);
		Object.assign(s.uniforms, {uLampAt: {value: at}, uLampOn: on, uFill: fill});
		s.vertexShader =
			"varying vec3 vLw,vLn;\n" +
			s.vertexShader.replace(
				"#include <begin_vertex>",
				"#include <begin_vertex>\nvLw=(modelMatrix*vec4(position,1.)).xyz;vLn=mat3(modelMatrix)*normal;"
			);
		s.fragmentShader =
			`varying vec3 vLw,vLn;uniform vec3 uFill;uniform float uLampOn;${few ? `uniform vec4 uLampAt[${LAMPS}];` : ""}\n` +
			s.fragmentShader.replace(
				"#include <emissivemap_fragment>",
				`#include <emissivemap_fragment>
{vec3 n=normalize(vLn),l=vec3(1.,.90,.62)*max(0.,dot(n,uFill));
${few ? `if(uLampOn>0.)for(int i=0;i<${LAMPS};i++){vec4 q=uLampAt[i];if(q.w<=0.)break;vec3 d=q.xyz-vLw;float r=length(d);
 l+=vec3(1.,.56,.22)*(uLampOn*exp(-r*r/(q.w*q.w*3.+1.1))*(.3+.7*max(0.,dot(n,d/max(r,.01)))));}` : ""}
totalEmissiveRadiance+=diffuseColor.rgb*l;}`
			);
	};
	m.needsUpdate = true;
	return m;
}
/* list: [x, y, z, size, colour]. They look at the camera and stand a little in front of their lamp, so that no wall cuts them */
export function halos(THREE, list, bend, {strength = {value: 1}} = {}) {
	const g = new THREE.InstancedBufferGeometry(),
		q = new THREE.PlaneGeometry(1, 1),
		at = new Float32Array(list.length * 4),
		col = new Float32Array(list.length * 3),
		c = new THREE.Color();
	g.index = q.index;
	g.setAttribute("position", q.attributes.position);
	list.forEach(([x, y, z, r, h = "#ffbe6e"], i) => {
		at.set([x, y, z, r], i * 4);
		c.set(h).toArray(col, i * 3);
	});
	g.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4));
	g.setAttribute("aCol", new THREE.InstancedBufferAttribute(col, 3));
	g.instanceCount = list.length;
	const m = new THREE.Mesh(
		g,
		new THREE.ShaderMaterial({
			uniforms: {...bend, uK: strength},
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
			/* from close by a glow would lie like a brown veil over the whole picture: there it gives way */
			vertexShader: `attribute vec4 aAt;attribute vec3 aCol;uniform float uBend;uniform vec2 uBendC;varying vec2 vU;varying vec3 vC;
void main(){vU=position.xy*2.;vec4 w=modelMatrix*vec4(aAt.xyz,1.);vec2 d=w.xz-uBendC;w.y-=dot(d,d)*uBend;
vec4 v=viewMatrix*w;vC=aCol*smoothstep(.7,2.6,length(v.xyz)/aAt.w);v.xyz-=normalize(v.xyz)*min(aAt.w*.4,-v.z*.5);v.xy+=position.xy*aAt.w;gl_Position=projectionMatrix*v;}`,
			fragmentShader: `uniform float uK;varying vec2 vU;varying vec3 vC;
void main(){float r=length(vU);if(r>1.)discard;float a=pow(1.-r,2.6)*.34+pow(max(0.,1.-r*3.4),2.)*.22;gl_FragColor=vec4(vC*a*uK,1.);
#include <colorspace_fragment>
}`
		})
	);
	m.frustumCulled = false;
	m.renderOrder = 3;
	m.userData.noCast = 1;
	return m;
}
/* the light that turns on a lighthouse: soft cones that end in nothing. [x, y, z, how many, length, width at the lamp, width at the end, slope in degrees, radians per second];
   turn it with mesh.rotation.y = seconds * the last number. One draw call, 192 triangles a cone */
export function beams(THREE, [x, y, z, n, long, r0, r1, slope], strength, colour = "#ffc268") {
	const round = 24,
		steps = 4,
		at = [],
		out = [],
		far = [],
		ix = [],
		s = Math.tan((slope * Math.PI) / 180);
	for (let b = 0; b < n; b++) {
		const c = Math.cos((b * 2 * Math.PI) / n),
			e = Math.sin((b * 2 * Math.PI) / n),
			o = b * (steps + 1) * (round + 1);
		for (let i = 0; i <= steps; i++)
			for (let j = 0; j <= round; j++) {
				const t = i / steps,
					a = (j * 2 * Math.PI) / round,
					r = r0 + (r1 - r0) * t,
					d = 1.15 + long * t,
					u = Math.cos(a) * r;
				at.push(d * c + u * e, Math.sin(a) * r + d * s, u * c - d * e);
				out.push(Math.cos(a) * e, Math.sin(a), Math.cos(a) * c);
				far.push(t);
				if (i === steps || j === round) continue;
				const p = o + i * (round + 1) + j;
				ix.push(p, p + 1, p + round + 2, p, p + round + 2, p + round + 1);
			}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(out, 3));
	g.setAttribute("far", new THREE.Float32BufferAttribute(far, 1));
	g.setIndex(ix);
	const m = new THREE.Mesh(
		g,
		new THREE.ShaderMaterial({
			uniforms: {uK: strength, uC: {value: new THREE.Color(colour)}},
			transparent: true,
			depthWrite: false,
			side: THREE.DoubleSide,
			blending: THREE.AdditiveBlending,
			vertexShader:
				"attribute float far;varying float vF;varying vec3 vN,vV;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vF=far;vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}",
			fragmentShader: `uniform float uK;uniform vec3 uC;varying float vF;varying vec3 vN,vV;
void main(){float e=abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(uC,uK*.15*pow(1.-vF,1.4)*smoothstep(0.,.9,e));
#include <colorspace_fragment>
}`
		})
	);
	m.position.set(x, y, z);
	m.frustumCulled = false;
	m.renderOrder = 3;
	m.userData.noCast = 1;
	return m;
}
