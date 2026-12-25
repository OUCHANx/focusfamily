/* The light of the whole world, changed in one place: every material of three.js that knows light (rooms, town, home, people) gets a short, soft edge between sun
   and shade, and shadows with a clear border. The colour of the shade is the colour of the sky light (hemisphere): blue-violet by day, plum in the evening, deep blue
   at night. Colours stay as they were picked: no film curve greys them, the curve only bends what is brighter than white. */
export function toonLight(THREE) {
	const C = THREE.ShaderChunk;
	if (C.ffToon) return;
	C.ffToon = "\n";
	const swap = (k, a, b) => {
		if (!C[k].includes(a)) throw new Error("toon: " + k);
		C[k] = C[k].replace(a, b);
	};
	/* ffAo: how open a corner lies (1 = free). A material that knows it writes it before the lights are counted: corners fall into shade earlier */
	const ramp = `float ffAo=1.;
float ffRamp(float d){d+=(ffAo-1.)*.85;return smoothstep(-.03,.12,d)*mix(.84,1.,smoothstep(.12,.95,d));}
`;
	for (const [k, f] of [
		["lights_physical_pars_fragment", "RE_Direct_Physical"],
		["lights_lambert_pars_fragment", "RE_Direct_Lambert"]
	]) {
		swap(k, `void ${f}(`, ramp + `void ${f}(`);
		swap(
			k,
			"float dotNL = saturate( dot( geometryNormal, directLight.direction ) );",
			"float dotNL = ffRamp( dot( geometryNormal, directLight.direction ) );"
		);
	}
	swap(
		"shadowmap_pars_fragment",
		"return mix( 1.0, shadow, shadowIntensity );",
		"return mix( 1.0, smoothstep( .18, .82, shadow ), shadowIntensity );"
	);
	/* what the app asks for as "ACES": true colours up to .82, then a soft shoulder that keeps the hue */
	const a = C.tonemapping_pars_fragment,
		i = a.indexOf("vec3 ACESFilmicToneMapping("),
		j = a.indexOf("\n}", i) + 2;
	C.tonemapping_pars_fragment =
		a.slice(0, i) +
		`vec3 ACESFilmicToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	float p = max( color.r, max( color.g, color.b ) );
	if ( p < .82 ) return color;
	float q = 1. - .18 * .18 / ( p - .82 + .18 );
	color *= q / p;
	return mix( color, vec3( q ), 1. - 1. / ( .22 * ( p - q ) + 1. ) );
}` +
		a.slice(j);
}
/* three.js with this light. The app never loads it another way, so that no material is made ready before the light is changed */
export const three = () => import("three").then(T => (toonLight(T), T));
