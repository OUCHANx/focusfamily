/* The ground of the town as one sheet: a lawn with brush strokes, flagstone ways with a soft uneven edge, the round square with its star. Everything is worked out from the
   place on the map, so there are no shapes for the ways, no two layers that flicker on each other, and the lines are clean from the air and from the ground.
     ground(THREE, layout, {lite, radius, green})   {mesh, material, colours({gA: "#rrggbb"})}      layout: assets/plaza.json
   The measures are those the walkers, the map and the tests know: square 11, ring road 13 to 17, twelve ways to the doors, the way south to the gate, and the path that goes on over the railway into the country. */
export const COLOURS = {
	/* lawn: middle, light, dark, edge and blades */
	gA: "#92d565",
	gB: "#a9e070",
	gC: "#7cc65e",
	gE: "#5fb258",
	/* flagstones: light, dark, between them */
	sA: "#fdeccb",
	sB: "#f8e4bd",
	sJ: "#dec195",
	/* the square: light and darker stones, between them, the two sides of the star */
	qA: "#fbe4bd",
	qD: "#f7d9ae",
	qJ: "#deb98c",
	qB: "#ffe6b4",
	qC: "#f79f78",
	/* small flowers in the lawn */
	flA: "#ffffff",
	flB: "#ffd766",
	flC: "#ff9fbe"
};
const FRAG = `varying vec3 vG;
uniform float uLen[12];
uniform vec3 ${Object.keys(COLOURS).join()},uGreen;
float gH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float gN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gH(i),gH(i+vec2(1,0)),f.x),mix(gH(i+vec2(0,1)),gH(i+vec2(1,1)),f.x),f.y);}
float gMin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
/* how far a place is from the nearest way (on it: below zero). Ways run into the ring road with a round corner and grow wider in front of the door */
float gWay(vec2 p){
 float r=length(p),a=atan(p.x,p.y),k=floor(a*1.909859+.5),f=a-k*.523599,q=a-floor(a*.6366198+.5)*1.570796;
 float L=uLen[int(mod(k,12.))],ring=abs(r-15.)-1.75,spoke=max(abs(r*sin(f))-1.15-.95*smoothstep(L-3.4,L-1.3,r),max(r-L,14.-r)),four=max(abs(r*sin(q))-1.6,max(r-14.,9.-r));
 float lane=max(abs(p.x-3.2*sin((p.y-41.)*.085))-1.15-.95*(1.-smoothstep(41.,47.,p.y)),39.-p.y);
 return min(gMin(gMin(ring,spoke,1.6),min(four,r-10.9),.9),lane);}
#ifdef LITE
vec3 gStones(vec2 q){return mix(sA,sB,.45);}
/* two layers, the second one turned: one alone would show the squares it is made of */
vec3 gLawn(vec2 p){float n=gN(p*vec2(.20,.13)+3.)*.6+gN(vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8)*vec2(.31,.22)+9.)*.4,w=fwidth(n)+.01;return mix(gA,mix(gB,gC,step(n,.5)),smoothstep(.10-w,.10+w,abs(n-.5))*.4);}
#else
/* flagstones: the cell of the nearest of scattered points; from far away one calm colour */
vec3 gStones(vec2 q){
 q*=1.25;vec2 i=floor(q),f=fract(q),m=i;float w0=fwidth(q.x)+fwidth(q.y);if(w0>.9)return mix(sA,sB,.35);
 float d1=9.,d2=9.;
 for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),r=g+vec2(gH(i+g),gH(i+g+17.))*.62+.19-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;m=i+g;}else if(d<d2)d2=d;}
 float e=sqrt(d2)-sqrt(d1),w=fwidth(e)+.008,far=1.-smoothstep(.35,.9,w0);
 return mix(mix(sA,sB,mix(.35,gH(m+5.)*.8,far)),sJ,(1.-smoothstep(.06-w,.06+w,e))*far*.75);}
/* lawn: two layers of large strokes with a frayed edge; near by also blades of grass and small flowers in patches */
vec3 gLawn(vec2 p){
 float a=fwidth(p.x)+fwidth(p.y),bl=(abs(fract(p.x*3.1+gN(p*2.)*1.3)-.5)-.25)*(1.-smoothstep(.1,.5,a));
 float n1=gN(p*vec2(.20,.13)+3.)*.7+gN(p*vec2(.62,.40)+8.)*.3+bl*.10,n2=gN(p*vec2(.34,.21)+31.)*.65+gN(p*vec2(.9,.6)+11.)*.35+bl*.13,w1=fwidth(n1)+.008,w2=fwidth(n2)+.008;
 vec3 c=mix(gA,gB,smoothstep(.52-w1,.52+w1,n1)*.55);c=mix(c,gC,smoothstep(.63-w2,.63+w2,n2)*.4);
 if(a<.16){
  vec2 q=p/.85,i=floor(q),f=(fract(q)-.5-(vec2(gH(i+3.),gH(i+9.))-.5)*.6)*.85;float g=0.;
  for(int j=-1;j<2;j++){float y=(-f.y+.10)/.21,x=f.x-float(j)*(.03+.05*y);g=max(g,(1.-smoothstep(.017*(1.-y),.017*(1.-y)+a*.6,abs(x)))*step(0.,y)*step(y,1.));}
  c=mix(c,gE,.55*g*step(.55,gH(i))*(1.-smoothstep(.06,.16,a)));}
 if(a<.28){
  vec2 q=p/.58,i=floor(q);float t=gH(i+21.),d=length(fract(q)-.5-(vec2(gH(i+5.),gH(i+8.))-.5)*.6)*.58;
  c=mix(c,t<.82?flA:t<.91?flB:flC,step(.70,t)*smoothstep(.58,.70,gN(p*.12+4.))*(1.-smoothstep(.05,.05+a*.7,d))*(1.-smoothstep(.10,.28,a))*.95);}
 return c;}
#endif
/* the square: rings of cut stones, a star with eight points in the paving, long and short in turn, and a band of two colours at the edge */
vec3 gSquare(vec2 p,float r){
 float a=atan(p.x,p.y),k=floor(a*1.2732395+.5),f=abs(a-k*.7853982),x=r*cos(f),y=r*sin(f);
 float row=floor(r/.72),n=max(6.,floor(6.2832*(row+.5)*.72/1.05)),u=a/6.2832*n+.5*mod(row,2.),far=1.-smoothstep(.3,.8,fwidth(r)/.72);
 vec3 c=mix(qA,qD,mix(.45,gH(vec2(floor(u),row))*.95,far));
 float st=y-((mod(k,2.)<.5?9.3:7.2)-x)*.235,ws=fwidth(st)+.01;
 c=mix(c,mix(qB,qC,step(0.,a-k*.7853982)*.75),(1.-smoothstep(-ws,ws,st))*smoothstep(3.6,3.7,r));
 vec2 g=vec2(abs(fract(u)-.5)*1.05,abs(fract(r/.72)-.5)*.72);float d=length(max(g-vec2(.425,.26),0.))-.078,wd=fwidth(r)*.9;
 c=mix(c,qJ,smoothstep(-wd,wd,d)*far*.6);
 return mix(c,mix(qC,qB,step(.5,fract(a*7.6394373))),smoothstep(9.75,9.75+fwidth(r)*1.5,r)*.85);}
float gOn=0.;
vec3 gColour(vec2 p){
 float r=length(p),e=gWay(p)+(gN(p*1.35)-.5)*.30*smoothstep(9.,11.5,r),w=fwidth(e)*.8+.004,on=1.-smoothstep(-w,w,e);gOn=on;
 vec3 c=on<1.?gLawn(p):gE,edge=gE*uGreen;c*=uGreen;
 if(e<.3){
  c=mix(c,edge,(1.-smoothstep(.10-w,.10+w,e))*.85);
  if(on>0.){vec3 s=r<10.9?gSquare(p,r):gStones(p);s=mix(s,s*vec3(.90,.84,.80),smoothstep(-.16-w,-.16+w,e)*step(10.6,r));c=mix(c,s,on);}}
 return c;}
`;
export function ground(THREE, lay, {radius = 150, lite = false, green = {value: new THREE.Vector3(1, 1, 1)}} = {}) {
	/* how far each of the twelve ways goes: from the ring road to the door, by its angle (0 = south, one step = 30 degrees toward the east) */
	const len = Array(12).fill(0);
	for (const s of lay.slots)
		len[Math.round(((Math.atan2(s.x, s.z) * 180) / Math.PI + 360) / 30) % 12] = Math.hypot(s.x, s.z) - s.front + 1.7;
	len[0] = lay.gate[1] + 14;
	const U = {uLen: {value: len}, uGreen: green};
	for (const k in COLOURS) U[k] = {value: new THREE.Color(COLOURS[k])};
	const mat = new THREE.MeshLambertMaterial();
	mat.name = "ground";
	mat.onBeforeCompile = s => {
		Object.assign(s.uniforms, U);
		s.vertexShader =
			"varying vec3 vG;\n" +
			s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvG=(modelMatrix*vec4(position,1.)).xyz;");
		s.fragmentShader = s.fragmentShader
			.replace(
				"#include <lights_lambert_pars_fragment>",
				"#include <lights_lambert_pars_fragment>\n" + (lite ? "#define LITE\n" : "") + FRAG
			)
			.replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb=gColour(vG.xz);");
	};
	mat.customProgramCacheKey = () => "ground" + lite;
	/* rings that grow wider outward: the town bends over the horizon and needs corners to bend at */
	const R = [0],
		n = 72,
		P = [],
		I = [];
	for (let r = 3; r < radius; r += Math.max(3, r * 0.09)) R.push(r);
	R.push(radius);
	R.forEach((r, i) => {
		for (let k = 0; k <= n; k++) {
			const a = (k / n) * Math.PI * 2;
			P.push(Math.sin(a) * r, 0, Math.cos(a) * r);
			if (!i || k === n) continue;
			const q = (i - 1) * (n + 1) + k,
				b = i * (n + 1) + k;
			if (i > 1) I.push(q, b, q + 1);
			I.push(q + 1, b, b + 1);
		}
	});
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
	g.setIndex(I);
	const mesh = new THREE.Mesh(g, mat);
	mesh.name = "ground";
	return {
		mesh,
		material: mat,
		colours(o) {
			for (const k in o) U[k]?.value.set(o[k]);
		}
	};
}
