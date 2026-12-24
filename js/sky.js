/* The sky over every place under the open sky: a clear gradient, big heaped clouds, the sun or a moon with a soft glow, stars. The clouds are painted once on a canvas (two
   numbers a point: how light, how much cloud) and get their colours in the shader, so one picture serves the morning, the day, the evening and the night.
     sky(THREE, {lite, wait, paint})   lite: the clouds painted half as large (light quality, and everywhere but in the town); paint: another painter (js/meadow.js)
   It is drawn after everything else, so only the points where sky is seen cost anything. */
const RADIUS = 300;
/* always the same clouds */
const dice = r => () => (r = (r * 16807) % 2147483647) / 2147483647;
/* once round (360 degrees) and 45 degrees up. wait(): lets the page breathe between two clouds */
async function clouds(W, wait) {
	const H = W / 8,
		c = document.createElement("canvas"),
		R = dice(23) /* with a clear gap in the north, where the opening view looks and the moon stands */,
		D = W / 360,
		L = v => Math.round(255 * Math.max(0, Math.min(1, v)));
	c.width = W;
	c.height = H;
	const g = c.getContext("2d");
	g.fillStyle = "#000";
	g.fillRect(0, 0, W, H);
	/* a heap of puffs under a line of three hills: small ones behind, larger ones in front, each light at its upper left and in shade at its lower right; the foot is flat */
	const cloud = (deg, up, w, h, small = 0) => {
		const X = deg * D,
			Y = H - up * D,
			ww = w * D,
			hh = h * D,
			puffs = [],
			n = Math.round((small ? 9 : 16) + w * 0.6),
			tops = [0, 1, 2].map(() => [(R() - 0.5) * 1.1, 0.45 + R() * 0.55, 0.2 + R() * 0.25]);
		for (let i = 0; i < n; i++) {
			const u = (((i + R() * 0.8) / n) * 2 - 1) * 0.96,
				edge = Math.sqrt(Math.max(0, 1 - u * u)),
				hill = Math.max(...tops.map(([m, t, q]) => t * Math.exp(-(((u - m) / q) ** 2) * 0.5)), 0.22) * edge,
				f = Math.pow(R(), 0.75),
				r = hh * (0.13 + 0.19 * edge) * (0.62 + Math.pow(R(), 1.6) * 0.72) * (1.12 - f * 0.35);
			/* only some of them show their dark side: a row of equal crescents would look like the scales of a fish */
			puffs.push([X + u * ww * 0.5, Y - f * hill * hh - r * 0.35, r, f * hill, R() < 0.55 ? 0.3 : 1, R() * r * 0.9]);
		}
		puffs.sort((p, q) => p[1] + p[2] * 0.5 + p[5] - q[1] - q[2] * 0.5 - q[5]);
		/* what leaves the picture on one side comes in on the other */
		for (const [x0, y, r, hi, dark] of puffs)
			for (const x of [x0 - W, x0, x0 + W]) {
				if (x + r < 0 || x - r > W) continue;
				const a = g.createRadialGradient(x - r * 0.55, y - r * 0.62, 0, x - r * 0.55, y - r * 0.62, r * 1.85),
					k = 0.26 + hi * 0.62;
				for (const [s, v] of [
					[0, 0.42],
					[0.5, 0.22],
					[1, 0.22 - 0.44 * dark]
				])
					a.addColorStop(s, `rgb(${L(k + v)},255,0)`);
				g.fillStyle = a;
				g.beginPath();
				g.ellipse(x, y, r, r * 0.94, 0, 0, 7);
				g.fill();
			}
		for (const x of [X - W, X, X + W]) {
			const e = g.createLinearGradient(0, Y + hh * 0.02, 0, Y + hh * 0.12);
			e.addColorStop(0, "rgba(0,0,0,0)");
			e.addColorStop(1, "rgba(0,0,0,1)");
			g.fillStyle = e;
			g.fillRect(x - ww * 0.75, Y + hh * 0.02, ww * 1.5, hh * 0.5);
		}
	};
	/* the small high ones first, because the foot of a cloud wipes away what lies under it; then the great heaps, then a low row far away */
	for (let i = 0; i < 7; i++) cloud(((i + R() * 0.9) / 7) * 360, 24 + R() * 9, 7 + R() * 5, 3.4 + R() * 2, 1);
	for (let i = 0; i < 6; i++) {
		cloud(((i + 0.1 + R() * 0.7) / 6) * 360, 5 + R() * 3.5, 30 + R() * 18, 11 + R() * 11);
		await wait?.();
	}
	for (let i = 0; i < 16; i++) cloud(((i + R() * 0.8) / 16) * 360, 1.2 + R() * 1.6, 14 + R() * 14, 2.4 + R() * 3);
	return c;
}
const VERT = `varying vec3 vD;
void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}`;
const FRAG = `varying vec3 vD;
uniform sampler2D uT;
uniform vec3 uS[4],uLit,uShade,uO,uD,uQ,uG;
uniform float uMove,uCover,uStars;
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){
 vec3 d=normalize(vD);float y=d.y,az=atan(d.x,-d.z);
 vec3 c=mix(uS[3],uS[2],smoothstep(0.,.13,y));c=mix(c,uS[1],smoothstep(.08,.34,y));c=mix(c,uS[0],smoothstep(.26,.85,y));
 /* stars of three sizes, a few of them warm; further apart near the horizon */
 if(uStars>0.)for(int k=0;k<2;k++){
  float s=k==0?34.:15.;vec2 q=vec2(az*s,y*s*1.25)+float(k)*7.3,i=floor(q),o=vec2(h2(i+3.),h2(i+7.))-.5;float n=h2(i),r=length((fract(q)-.5-o*.62)*vec2(max(.3,sqrt(1.-y*y)),1.))/s,b=fract(n*57.);
  float px=fwidth(y)*.9,z=(k==0?.0014:.0030)*(.6+.6*b);
  c+=uStars*step(k==0?.70:.90,n)*(1.-smoothstep(z,z+px+z,r))*(.45+.55*b)*smoothstep(.0,.16,y)*(b>.8?vec3(1.,.90,.70):vec3(.88,.94,1.));}
 /* the sun is a bright disc, the moon a sickle; both have a soft glow */
 float a=degrees(acos(clamp(dot(d,uD),-1.,1.))),r=uQ.x,e=1.-smoothstep(r-.10,r+.05,a);
 c+=uO*uQ.y*(exp(-a*a/(r*r*7.))*.30+exp(-a/(r*4.5))*.22);
 vec3 o=uO*1.25;
 if(uQ.z>.5){
  vec3 s=normalize(cross(vec3(0.,1.,0.),uD)),t=cross(uD,s);vec2 p=vec2(dot(d,s),dot(d,t))*57.3/r;float w=fwidth(p.x)+.02;
  e*=smoothstep(.86-w,.86+w,length(p-vec2(.42,.26)));o=uO;}
 float open=1.;
 c=mix(c,o,e);
 /* clouds: three calm tones instead of a run of greys; low ones melt into the light of the horizon. They pass behind sun and moon, so that those are never hidden */
 vec4 k=texture2D(uT,vec2(az/6.28318+uMove,clamp(asin(clamp(y,-1.,1.))/.7854,0.,1.)));
 float l=k.r,m=smoothstep(.42,.58,k.g)*uCover*smoothstep(0.,.02,y)*(1.-e)*mix(1.,smoothstep(r*1.1,r*3.2,a),.85),f=fwidth(l)*.8+.025;
 vec3 q=mix(uShade,mix(uShade,uLit,.62),smoothstep(.40-f,.40+f,l));q=mix(q,uLit,smoothstep(.62-f,.62+f,l));q=mix(q,uS[3],(1.-smoothstep(.0,.20,y))*.5);
 c=mix(c,q,m);
 /* below the horizon: land far down */
 c=mix(c,uG,smoothstep(0.,-.16,y));
 gl_FragColor=vec4(max(c,0.)+(h2(gl_FragCoord.xy*.37)-.5)*.006,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function sky(THREE, {lite = false, wait = null, paint = clouds} = {}) {
	const col = () => ({value: new THREE.Color()}),
		U = {
			uT: {value: null},
			uS: {value: [0, 1, 2, 3].map(() => new THREE.Color())},
			uLit: col(),
			uShade: col(),
			uO: col(),
			uG: col(),
			uD: {value: new THREE.Vector3(0, 1, 0)},
			uQ: {value: new THREE.Vector3(1, 0, 0)},
			uMove: {value: 0},
			uCover: {value: 0},
			uStars: {value: 0}
		},
		mesh = new THREE.Mesh(
			new THREE.SphereGeometry(RADIUS, 48, 24),
			new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: VERT, fragmentShader: FRAG})
		);
	let cover = 0;
	mesh.renderOrder = 2;
	mesh.frustumCulled = false;
	mesh.userData.noCast = mesh.userData.sky = 1;
	return {
		mesh,
		RADIUS,
		/* where the sun or the moon stands, and how large (degrees) */
		at: U.uD.value,
		size: () => U.uQ.value.x,
		/* the clouds come when they are painted; until then the sky is clear. Two numbers a point are enough: half the memory */
		picture: paint(lite ? 2048 : 4096, wait).then(c => {
			const t = new THREE.CanvasTexture(c);
			t.format = THREE.RGFormat;
			t.colorSpace = THREE.NoColorSpace;
			t.wrapS = THREE.RepeatWrapping;
			/* the sky is always seen larger than it is painted: no smaller copies */
			t.generateMipmaps = false;
			t.minFilter = THREE.LinearFilter;
			U.uT.value = t;
			U.uCover.value = cover;
			return t;
		}),
		/* one row of GRADE in index.html */
		set(q) {
			const [oc, r, glow, az, el, moon] = q.orb,
				A = (az * Math.PI) / 180,
				E = (el * Math.PI) / 180;
			q.sky.forEach((x, i) => U.uS.value[i].set(x));
			U.uLit.value.set(q.heap[0]);
			U.uShade.value.set(q.heap[1]);
			cover = q.heap[2];
			if (U.uT.value) U.uCover.value = cover;
			U.uStars.value = q.stars;
			U.uO.value.set(oc);
			U.uQ.value.set(r, glow, moon);
			U.uD.value.set(Math.sin(A) * Math.cos(E), Math.sin(E), -Math.cos(A) * Math.cos(E));
			U.uG.value.set(q.hills[1]).lerp(new THREE.Color(q.fog), 0.18);
		},
		/* the clouds go round once in about three quarters of an hour */
		step(s) {
			U.uMove.value = (s * 0.00035) % 1;
		}
	};
}
