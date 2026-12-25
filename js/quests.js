/* The quest book of ともる: ten chapters, each with five tasks of which any four are enough, so that every chapter can be finished alone.
   Only rules: no page, no storage, no clock. js/app/quests.js (`Quests`) gives in what is saved and shows it; tools/questtest.mjs checks them. The reasons and the sums stand in docs/design/rewards.md.
   A chapter opens at the same hours of study as the chapter of the story with the same number (CHAPTERS in js/journey.js), once the chapter before it is finished. What is counted begins with that moment.
   What is kept: prefs.qAt {chapter: when it opened, 0 = everything counts}, prefs.qn {chapter: what leaves no record: {side: minutes next to somebody, wear, todo, g0: 1 = today's goal was reached before the chapter opened}},
   prefs.qc {"chapter-task": taken}, prefs.qb {chapter: finished}. The names of the tasks are saved: never use one again for something else. */

/* so many of the five tasks finish a chapter */
export const NEED = 4;

/* k: what is counted (valueOf), goal, pay in あかり. min: only sessions of this length, map: only this place. note: the key of a second line on the screen */
const read = {id: "read", k: "read", goal: 1, pay: 20};
export const CH = [
	{
		id: 1,
		bonus: 40,
		qs: [
			{id: "first", k: "first", goal: 1, pay: 20},
			{id: "home", k: "home", goal: 1, pay: 15},
			{id: "decor", k: "put", goal: 1, pay: 20},
			{id: "exam", k: "aim", goal: 1, pay: 20},
			read
		]
	},
	{
		id: 2,
		bonus: 110,
		qs: [
			{id: "hour", k: "min", goal: 60, pay: 40},
			{id: "streak2", k: "days", goal: 2, pay: 40},
			{id: "friend", k: "friend", goal: 25, pay: 40, note: "qn_friend"},
			{id: "class", k: "min", map: "class", goal: 50, pay: 40},
			read
		]
	},
	{
		id: 3,
		bonus: 240,
		qs: [
			{id: "five", k: "min", goal: 300, pay: 80},
			{id: "streak5", k: "week", goal: 5, pay: 80},
			{id: "rooms3", k: "rooms", goal: 3, pay: 60},
			{id: "side", k: "side", goal: 60, pay: 60, note: "qn_side"},
			read
		]
	},
	{
		id: 4,
		bonus: 250,
		qs: [
			{id: "cafe", k: "min", map: "cafe", goal: 120, pay: 60},
			{id: "goal", k: "goal", goal: 3, pay: 60},
			{id: "side", k: "side", goal: 120, pay: 60, note: "qn_side"},
			{id: "wear", k: "wear", goal: 1, pay: 30},
			read
		]
	},
	{
		id: 5,
		bonus: 300,
		qs: [
			{id: "roof", k: "min", map: "roof", goal: 120, pay: 60},
			{id: "long", k: "long", min: 50, goal: 3, pay: 60},
			{id: "todo", k: "todo", goal: 5, pay: 60},
			{id: "subj", k: "subj", goal: 3, pay: 50},
			read
		]
	},
	{
		id: 6,
		bonus: 300,
		qs: [
			{id: "night", k: "min", map: "night", goal: 120, pay: 70},
			{id: "goal", k: "goal", goal: 5, pay: 70},
			{id: "side", k: "side", goal: 180, pay: 70, note: "qn_side"},
			{id: "put", k: "put", goal: 3, pay: 50},
			read
		]
	},
	{
		id: 7,
		bonus: 350,
		qs: [
			{id: "obs", k: "min", map: "obs", goal: 180, pay: 70},
			{id: "ten", k: "min", goal: 600, pay: 80},
			{id: "week", k: "week", goal: 5, pay: 80},
			{id: "rooms", k: "rooms", goal: 4, pay: 60},
			read
		]
	},
	{
		id: 8,
		bonus: 350,
		qs: [
			{id: "rooms", k: "rooms", goal: 5, pay: 70},
			{id: "long", k: "long", min: 50, goal: 6, pay: 80},
			{id: "side", k: "side", goal: 300, pay: 80, note: "qn_side"},
			{id: "todo", k: "todo", goal: 10, pay: 70},
			read
		]
	},
	{
		id: 9,
		bonus: 400,
		qs: [
			{id: "wa", k: "min", map: "wa", goal: 180, pay: 80},
			{id: "goal", k: "goal", goal: 10, pay: 90},
			{id: "week", k: "week", goal: 5, pay: 80},
			{id: "put", k: "put", goal: 3, pay: 50},
			read
		]
	},
	{
		id: 10,
		bonus: 500,
		qs: [
			{id: "light", k: "min", map: "light", goal: 300, pay: 100},
			{id: "twenty", k: "min", goal: 1200, pay: 100},
			{id: "rooms", k: "rooms", goal: 6, pay: 80},
			{id: "side", k: "side", goal: 600, pay: 100, note: "qn_side"},
			read
		]
	}
];

/* how far a task is. c: {n: number of the chapter, at: when it opened, all: the records, did: prefs.qn of the chapter, day: ms → day, monday: day → its Monday, days: the log of days,
   read: prefs.read, items: the things in the garden, p: when the student put it down (starter furniture has none); first, home, aim, friends, best: what the app knows without the records; best: most days in one week, for a chapter that counts everything} */
export function valueOf(q, c) {
	const rows = c.all.filter(s => s.min >= 1 && (!c.at || s.end > c.at)),
		did = k => Math.max(0, +c.did?.[k] || 0),
		distinct = f => new Set(rows.map(f).filter(Boolean)).size,
		of = {
			min: () => rows.reduce((a, s) => a + (!q.map || s.map === q.map ? s.min : 0), 0),
			long: () => rows.filter(s => s.min >= q.min).length,
			days: () => distinct(s => c.day(s.start)),
			rooms: () => distinct(s => s.map !== "my" && s.map),
			subj: () => distinct(s => s.subjName),
			week() {
				const by = {};
				for (const d of new Set(rows.map(s => c.day(s.start)))) by[c.monday(d)] = (by[c.monday(d)] || 0) + 1;
				return Math.max(0, c.at ? 0 : c.best || 0, ...Object.values(by));
			},
			goal() {
				const from = c.at ? c.day(c.at) : "";
				return Object.keys(c.days).filter(k => c.days[k].g && k >= from).length - did("g0");
			},
			friend: () => Math.max(did("side"), c.friends ? q.goal : 0),
			put: () => (c.items || []).filter(x => x.p > (c.at || 0)).length,
			read: () => (c.read?.[c.n] ? 1 : 0),
			first: () => c.first,
			home: () => c.home,
			aim: () => c.aim
		}[q.k];
	return Math.max(0, Math.min(q.goal, of ? of() : did(q.k)));
}

/* tasks of a chapter that were taken. Those that stood in it before count, too: "2-gift" of an older version is one of the four */
export const taken = (n, qc = {}) => Object.keys(qc).filter(k => qc[k] && k.startsWith(n + "-")).length;

/* the chapters that open now, in order: [number, ...]. A chapter needs its hours and the end of the one before it */
export function opens({qAt = {}, qb = {}, min, marks}) {
	const out = [];
	for (const {id} of CH) {
		if (qAt[id] != null) continue;
		if (id > 1 && (!qb[id - 1] || min < marks[id - 1])) break;
		out.push(id);
	}
	return out;
}
