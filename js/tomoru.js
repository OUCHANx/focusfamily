/* ともる, who hands out the quests: a little star that came down to the town. One drawing for the page and for the pictures of the story:
   it stands on y = 0, x = 0 is its middle, about 100 wide and 118 high. mood: "happy", "sleep", "wow", "wave" */
const INK = "#3b2f5c",
	SUN = "#ffd04f",
	SUN2 = "#f0a437",
	SUN1 = "#fff1b8",
	SKY = "#5aa9ee",
	SKY2 = "#3f86cf";
/* a star of five round points: thick round corners come from the line around it */
const star = (cx, cy, r, k, fill, w) => {
	const p = Array.from({length: 10}, (_, i) => {
		const a = -Math.PI / 2 + (i * Math.PI) / 5,
			q = i % 2 ? r * k : r;
		return `${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`;
	});
	return `<path d="M${p.join("L")}Z" fill="${fill}" stroke="${fill}" stroke-width="${w}" stroke-linejoin="round"/>`;
};
const oval = (x, y, a, b, fill, o = 1) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${fill}"${o < 1 ? ` opacity="${o}"` : ""}/>`,
	line = (d, w, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export function tomoru(mood = "happy") {
	const y = -63,
		sleep = mood === "sleep",
		wow = mood === "wow",
		eye = s =>
			sleep
				? line(`M${s * 15 - 6.5} ${y}q6.5 5.5 13 0`, 3.4)
				: oval(s * 15, y, 6.4, 8.4, INK) + oval(s * 15 - 2, y - 3.4, 2.7, 3.2, "#fff") + oval(s * 15 + 2.3, y + 3.4, 1.4, 1.6, "#fff", 0.9),
		mouth = sleep
			? line(`M-3.5 ${y + 13}q3.5 2.6 7 0`, 2.8)
			: wow
				? oval(0, y + 15, 4.4, 5.6, "#c4506a") + oval(0, y + 17.6, 2.9, 2.6, "#ff9fb0")
				: `<path d="M-7.5 ${y + 9.5}h15q-1 9-7.5 9t-7.5-9Z" fill="#c4506a" stroke="#c4506a" stroke-width="2" stroke-linejoin="round"/>${oval(0, y + 16, 4, 2.2, "#ff9fb0")}`;
	/* boots, the star with its darker edge, face, scarf */
	const boots = [-1, 1]
			.map(s => `<path d="M${s * 17 - 9} -4.5q0-13 9-13t9 13q0 4-4 4h-10q-4 0-4-4Z" fill="${SKY2}"/><path d="M${s * 17 - 9} -7q0-11 9-11t9 11q0 3-4 3h-10q-4 0-4-3Z" fill="${SKY}"/>`)
			.join(""),
		scarf = `<path d="M-35 -40q35 13 70 0q3 5 1 9q-36 14-72 0q-2-4 1-9Z" fill="${SKY}"/><path d="M12 -30l4.5 17 9-4.500-1-16Z" fill="${SKY2}" stroke="${SKY2}" stroke-width="3" stroke-linejoin="round"/>${oval(17, -31, 7, 6, "#79bef7")}`,
		body = `${star(0, -58.5, 39, 0.62, SUN2, 25)}${star(0, -61.5, 39, 0.62, SUN, 25)}${line("M-9 -103q-7 4-10 11", 5.5, SUN1)}${oval(-28, y + 10, 7.5, 4.8, "#ff8f7a", 0.6)}${oval(28, y + 10, 7.5, 4.8, "#ff8f7a", 0.6)}${eye(-1)}${eye(1)}${mouth}${scarf}`;
	return mood === "wave" ? `${boots}<g transform="rotate(-9 0 -20)">${body}</g>${line("M57 -94q5 5 5 12M50 -101q3 1 5 3", 3.4, SUN2)}` : boots + body;
}
/* on its own, for a card or a sheet */
export const tomoruSVG = mood => `<svg viewBox="-62 -126 124 130" aria-hidden="true">${tomoru(mood)}</svg>`;
