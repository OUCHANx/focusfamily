/* The sky over every place under the open sky: a clear gradient, small heaped clouds with a flat foot, the sun or a moon with a soft glow, stars. The clouds are painted once on a canvas (two
   numbers a point: how light, how much cloud) and get their colours in the shader, so one picture serves the morning, the day, the evening and the night.
     sky(THREE, {lite, wait})   lite: the clouds painted half as large (light quality, and everywhere but in the town)
   It is drawn after everything else, so only the points where sky is seen cost anything. */
const RADIUS = 300;
/* always the same clouds */
const dice = r => () => (r = (r * 16807) % 2147483647) / 2147483647;
/* once round (360 degrees) and 45 degrees up. wait(): lets the page breathe between two rows */
async function clouds(W, wait) {
	const H = W / 8,
		sheet = (w, h) => {
			const c = document.createElement("canvas");
			c.width = Math.ceil(w);
			c.height = Math.ceil(h);
			return [c, c.getContext("2d")];
		},
		[c, g] = sheet(W, H),
		R = dice(7),
		D = W / 360;
	g.fillStyle = "#000";
	g.fillRect(0, 0, W, H);
	/* one cloud: three to six round heads, one of them the highest, on a flat foot with round ends. Red: 0 in the shade, 1 in the light; green: cloud or sky */
	const cloud = (deg, up, w, h) => {
		const ww = w * D,
			hh = h * D,
			pad = hh * 0.3,
			y0 = hh * 1.25 + pad * 0.6,
			n = Math.max(3, Math.round((w / h) * 1.5)),
			top = 0.34 + R() * 0.32,
			heads = [];
		for (let i = 0; i < n; i++) {
			const u = (i + 0.5) / n,
				k = Math.exp(-(((u - top) / 0.27) ** 2)),
				r = hh * (0.23 + 0.3 * k) * (0.92 + R() * 0.16);
			heads.push([pad + r * 0.6 + u * (ww - r * 1.2), y0 - hh * (0.1 + 0.5 * k) + r * 0.18, r]);
		}
		const form = (x, dx, dy, s) => {
				x.beginPath();
				for (const [a, b, r] of heads) {
					x.moveTo(a + dx + r * s, b + dy);
					x.arc(a + dx, b + dy, r * s, 0, 7);
				}
				x.fill();
				const f = hh * 0.22;
				x.beginPath();
				x.roundRect(pad + dx, y0 - f * 2 + dy, ww, f * 2, f);
				x.fill();
			},
			[a, p] = sheet(ww + pad * 2, hh * 1.25 + pad),
			[b, q] = sheet(a.width, a.height);
		p.fillStyle = "rgb(0,255,0)";
		form(p, 0, 0, 1);
		/* the light comes from the upper left: one step of shade along the foot and the right side */
		q.fillStyle = "rgb(255,255,0)";
		form(q, -hh * 0.05, -hh * 0.15, 0.97);
		p.globalCompositeOperation = "source-atop";
		p.drawImage(b, 0, 0);
		p.globalCompositeOperation = "destination-out";
		p.fillRect(0, y0, a.width, a.height);
		/* what leaves the picture on one side comes in on the other */
		for (const o of [-W, 0, W]) g.drawImage(a, deg * D - a.width / 2 + o, H - up * D - y0);
	};
	/* [how many, lowest, up to so much higher, width, more, height, more]: a low row over the hills, some in the middle, a few small ones high up. Most of the sky stays blue */
	for (const [n, up, up2, w, w2, h, h2] of [
		[10, 6.6, 1.8, 8, 6, 2.4, 1.4],
		[7, 12.5, 5, 9, 6, 3.4, 2],
		[5, 25, 10, 6, 4, 2, 0.9]
	]) {
		for (let i = 0; i < n; i++) cloud(((i + 0.15 + R() * 0.7) / n) * 360, up + R() * up2, w + R() * w2, h + R() * h2);
		await wait?.();
	}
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
 /* clouds: white and one clear step of shade; low ones melt a little into the light of the horizon. They pass behind sun and moon, so that those are never hidden */
 vec4 k=texture2D(uT,vec2(az/6.28318+uMove,clamp(asin(clamp(y,-1.,1.))/.7854,0.,1.)));
 float l=k.r/max(k.g,.05),m=smoothstep(.42,.58,k.g)*uCover*smoothstep(0.,.02,y)*(1.-e)*mix(1.,smoothstep(r*1.1,r*3.2,a),.85),f=fwidth(l)*.6+.04;
 vec3 q=mix(uShade,uLit,smoothstep(.5-f,.5+f,l));q=mix(q,uS[3],(1.-smoothstep(.04,.22,y))*.3);
 c=mix(c,q,m);
 /* below the horizon: land far down */
 c=mix(c,uG,smoothstep(0.,-.16,y));
 gl_FragColor=vec4(max(c,0.)+(h2(gl_FragCoord.xy*.37)-.5)*.006,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export function sky(THREE, {lite = false, wait = null} = {}) {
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
		picture: clouds(lite ? 2048 : 4096, wait).then(c => {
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
