/* ともる, who hands out the quests: a little star that came down to the town, the same star as あかり with a face, a scarf and boots.
   Flat: three colours (night ink, light, one blue), no shine and no shade. Used rarely: the first visit, an empty list, praise. One drawing for the page and for the pictures of the story:
   it stands on y = 0, x = 0 is its middle, about 100 wide and 118 high. mood: "happy", "sleep", "wow", "wave" */
const INK = "#1f2a63",
	SUN = "#ffc93c",
	SKY = "#4a90e2",
	Y = -63;
/* five blunt points: the thick round corners come from the line around them */
const STAR = Array.from({length: 10}, (_, i) => {
	const a = ((i - 2.5) * Math.PI) / 5,
		q = i % 2 ? 24.2 : 39;
	return `${(q * Math.cos(a)).toFixed(1)} ${(q * Math.sin(a) - 61).toFixed(1)}`;
}).join("L");
const line = (d, w, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
	eye = x => `<ellipse cx="${x}" cy="${Y}" rx="4.6" ry="6.4" fill="${INK}"/>`,
	EYES = eye(-14) + eye(14),
	FACE = {
		happy: EYES + line(`M-7 ${Y + 11}q7 7 14 0`, 3.6),
		wow: EYES + `<ellipse cx="0" cy="${Y + 14}" rx="4.6" ry="5.6" fill="${INK}"/>`,
		sleep: line(`M-20 ${Y}q6 5 12 0M8 ${Y}q6 5 12 0`, 3.6) + line(`M-3 ${Y + 13}h6`, 3.2)
	};
FACE.wave = FACE.happy;
export function tomoru(mood = "happy") {
	const boots = `<path d="M-26-3v-6a9 9 0 0 1 18 0v6a3 3 0 0 1-3 3h-12a3 3 0 0 1-3-3zM8-3v-6a9 9 0 0 1 18 0v6a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z" fill="${SKY}"/>`,
		body = `<path d="M${STAR}Z" fill="${SUN}" stroke="${SUN}" stroke-width="25" stroke-linejoin="round"/>${FACE[mood] || FACE.happy}<path d="M-36-40q36 12 72 0 3 5 1 10-5 2-11 3.500L30-11l-13 2-3-15.500q-26 2.500-51-5.500-2-5 1-10z" fill="${SKY}"/>`;
	return mood === "wave" ? `${boots}<g transform="rotate(-9 0 -20)">${body}</g>${line("M55-95q6 5 6 13M47-103q3 1 5 3", 3.6, SKY)}` : boots + body;
}
/* on its own, for a card or a sheet */
export const tomoruSVG = mood => `<svg viewBox="-62 -126 124 130" aria-hidden="true">${tomoru(mood)}</svg>`;
