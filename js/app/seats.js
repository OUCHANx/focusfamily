/* The places and their seats: names, zones, rows, the little pictures on the boards at the doors. */
/* ---- links: written by tools/fmt.mjs ---- */
import {P, setPlace, t} from "./prefs.js";
export {SIGN, signOf, MAPS, ROOMS, SEATS, MAP, setSeats, seatName};
/* ---- end of links ---- */
/* ================= seats: one layout per map, with neighbours for solo cards ================= */
/* every place has its own little picture, on the board at its door and on the map where its name has no room: [colour, form in a square of 48] */
const SIGN = {
	cafe: [
		"#ff8d6e",
		"M9 17h24v12a10 10 0 0 1-10 10h-4A10 10 0 0 1 9 29zM35 19h3a6 6 0 0 1 0 12h-3v-4h3a2 2 0 0 0 0-4h-3zM15 6h4v7h-4zM23 6h4v7h-4z"
	],
	bloom: [
		"#ff7fa8",
		"M24 6a7 7 0 0 1 7 8 7 7 0 0 1 9 8 7 7 0 0 1-5 9 7 7 0 0 1-11 6 7 7 0 0 1-11-6 7 7 0 0 1-5-9 7 7 0 0 1 9-8 7 7 0 0 1 7-8z"
	],
	class: ["#58c398", "M32 7l9 9-23 23-12 3 3-12z"],
	green: ["#4fb978", "M40 8c2 20-6 31-20 30l-6 5-4-4 5-5C10 18 22 8 40 8z"],
	light: ["#ea5463", "M19 16h10l4 26H15zM17 10h14v5H17zM24 3l7 6H17z"],
	train: [
		"#5f7fc0",
		"M13 6h22a4 4 0 0 1 4 4v22a5 5 0 0 1-5 5l4 6h-6l-3-6H19l-3 6h-6l4-6a5 5 0 0 1-5-5V10a4 4 0 0 1 4-4z"
	],
	grand: ["#2f9f92", "M23 13C18 8 11 8 5 10v28c6-2 13-2 18 2zM25 13c5-5 12-5 18-3v28c-6-2-13-2-18 2z"],
	wa: ["#7a8fc8", "M4 40L17 14l5 9 6-13 16 30z"],
	roof: [
		"#f2b52e",
		"M24 13a11 11 0 1 1 0 22 11 11 0 0 1 0-22zM22 3h4v7h-4zM22 38h4v7h-4zM3 22h7v4H3zM38 22h7v4h-7z"
	],
	night: ["#8f78d8", "M30 5a20 20 0 1 0 13 28A17 17 0 0 1 30 5z"],
	obs: ["#4f8fe0", "M24 4l6 13 14 2-10 10 2 14-12-7-12 7 2-14L4 19l14-2z"]
};
const signOf = id =>
	`<svg class="mark" viewBox="0 0 48 48" aria-hidden="true"><path fill="${(SIGN[id] || SIGN.cafe)[0]}" d="${(SIGN[id] || SIGN.cafe)[1]}"/></svg>`;
/* add(x, z, turn, zone, name on the chair, how far the notebook lies before the seat (less than 0), group): from there the notebook reaches 12 cm towards the person, so
   the edge of the table has to be at least that far on this side */
const MAPS = {
	grand: {
		cap: 100,
		zones: [
			["win", "zWin", "seatWin"],
			["hall", "zHall", "seatHall"],
			["booth", "zBooth", "seatBooth"]
		],
		name: "mapGrand",
		occ: "occTitle",
		sub: "occSub",
		seats(add) {
			for (let b = 0; b < 6; b++)
				for (let i = 0; i < 2; i++)
					add(
						(130 + b * 155 + (i ? 22 : -22) * 1.6 - 600) / 40,
						-260 / 40,
						0,
						"win",
						{n: b * 2 + i + 1},
						-0.7,
						["w", b, 0, i]
					);
			let tn = 0;
			for (const cy of [230, 335, 440, 545, 650])
				for (const tx of [80, 620]) {
					tn++;
					let n = 0;
					for (const side of [-1, 1])
						for (let i = 0; i < 4; i++)
							add(
								(tx + 45 + i * 90 - 600) / 40,
								(cy + side * 40 - 400) / 40,
								side < 0 ? Math.PI : 0,
								"hall",
								{t: tn, n: ++n},
								-0.62,
								["t", tn, side, i]
							);
				}
			for (let k = 0; k < 8; k++)
				add(510 / 40, (160 + k * 80 - 400) / 40, -Math.PI / 2, "booth", {n: k + 1}, -0.8, ["b", k, 0, 0]);
		}
	},
	/* after-school classroom: 6 columns x 5 rows of school desks, set in pairs; a pair partner is the only neighbour */
	class: {
		cap: 30,
		zones: [
			["cwin", "zCwin", "seatCwin"],
			["cmid", "zCmid", "seatCmid"],
			["cdoor", "zCdoor", "seatCdoor"]
		],
		name: "mapClass",
		occ: "occTitleC",
		sub: "occSubC",
		seats(add) {
			const zs = ["cwin", "cmid", "cdoor"];
			for (let p = 0; p < 3; p++)
				for (let r = 0; r < 5; r++)
					for (let k = 0; k < 2; k++)
						add((p - 1) * 3.3 + (k ? 0.37 : -0.37), -1.6 + r * 1.35, 0, zs[p], {n: r * 2 + k + 1}, -0.45, [
							"c",
							p,
							r,
							k
						]);
		}
	},
	/* night train: table bays of four, two on each side of the aisle */
	train: {
		cap: 24,
		name: "mapTrain",
		zones: [
			["trWin", "zTrWin", "seatTrWin"],
			["trAisle", "zTrAisle", "seatTrAisle"]
		],
		seats(add) {
			const c = {trWin: 0, trAisle: 0};
			for (let b = 0; b < 3; b++)
				for (const sd of [-1, 1])
					for (let f = 0; f < 2; f++)
						for (let p = 0; p < 2; p++) {
							const z = p ? "trAisle" : "trWin";
							add(
								-6 + b * 6 + (f ? 0.78 : -0.78),
								sd * (p ? 0.8 : 1.5),
								f ? Math.PI / 2 : -Math.PI / 2,
								z,
								{n: ++c[z]},
								-0.62,
								["tr", b * 2 + (sd > 0 ? 1 : 0), f, p]
							);
						}
		}
	},
	cafe: {
		cap: 24,
		name: "mapCafe",
		zones: [
			["cfWin", "zCfWin", "seatCfWin"],
			["cfTable", "zCfTable", "seatCfTable"]
		],
		seats(add) {
			for (let k = 0; k < 8; k++) add(-5.25 + k * 1.5, -4.4, 0, "cfWin", {n: k + 1}, -0.55, ["cw", 0, 0, k]);
			let n = 0;
			[
				[-3.05, -0.75],
				[3.05, -0.75],
				[-3.05, 2.75],
				[3.05, 2.75]
			].forEach(([cx, cz], t) => {
				for (const sd of [-1, 1])
					for (let i = 0; i < 2; i++)
						add(cx + (i ? 0.45 : -0.45), cz + sd * 0.78, sd > 0 ? 0 : Math.PI, "cfTable", {n: ++n}, -0.62, [
							"ct",
							t,
							sd,
							i
						]);
			});
		}
	},
	light: {
		cap: 16,
		name: "mapLight",
		zones: [
			["ltSea", "zLtSea", "seatLtSea"],
			["ltCity", "zLtCity", "seatLtCity"]
		],
		seats(add) {
			for (let k = 0; k < 16; k++) {
				const a = ((k + 0.5 + (k % 2 ? -0.15 : 0.15)) / 16) * Math.PI * 2;
				add(
					Math.sin(a) * 4.3,
					Math.cos(a) * 4.3,
					a + Math.PI,
					k < 8 ? "ltSea" : "ltCity",
					{n: (k % 8) + 1},
					-0.8,
					["lt", 0, 0, k]
				);
			}
		}
	},
	obs: {
		cap: 20,
		name: "mapObs",
		zones: [
			["obIn", "zObIn", "seatObIn"],
			["obOut", "zObOut", "seatObOut"]
		],
		seats(add) {
			for (let k = 0; k < 8; k++) {
				const a = ((k + 0.5 + (k % 2 ? -0.26 : 0.26)) / 8) * Math.PI * 2;
				add(Math.sin(a) * 3.7, Math.cos(a) * 3.7, a, "obIn", {n: k + 1}, -0.55, ["ob", 0, 0, k]);
			}
			for (let k = 0; k < 12; k++) {
				const a = ((k + 0.5 + (k % 2 ? -0.27 : 0.27)) / 12) * Math.PI * 2;
				add(Math.sin(a) * 5.6, Math.cos(a) * 5.6, a, "obOut", {n: k + 1}, -0.55, ["ob", 1, 0, k]);
			}
		}
	},
	green: {
		cap: 24,
		name: "mapGreen",
		zones: [
			["ghA", "zGhA", "seatGhA"],
			["ghB", "zGhB", "seatGhB"],
			["ghC", "zGhC", "seatGhC"]
		],
		seats(add) {
			[-3, 0.7, 4.4].forEach((tz, t) => {
				let n = 0;
				for (const sd of [-1, 1])
					for (let i = 0; i < 4; i++)
						add(
							[-2.35, -1.1, 1.1, 2.35][i],
							tz + sd * 0.78,
							sd > 0 ? 0 : Math.PI,
							["ghA", "ghB", "ghC"][t],
							{n: ++n},
							-0.62,
							["gh", t, sd, i]
						);
			});
		}
	},
	wa: {
		cap: 20,
		name: "mapWa",
		zones: [
			["waFront", "zWaFront", "seatWaFront"],
			["waBack", "zWaBack", "seatWaBack"]
		],
		seats(add) {
			for (let r = 0; r < 4; r++)
				for (let i = 0; i < 5; i++)
					add(
						-2.9 + i * 1.45,
						-2.4 + r * 1.75,
						0,
						r < 2 ? "waFront" : "waBack",
						{n: (r % 2) * 5 + i + 1},
						-0.5,
						["wa", r, 0, i]
					);
		}
	},
	roof: {
		cap: 24,
		name: "mapRoof",
		zones: [
			["rfView", "zRfView", "seatRfView"],
			["rfTable", "zRfTable", "seatRfTable"]
		],
		seats(add) {
			for (let k = 0; k < 12; k++)
				add(-6.05 + k * 1.1, -4.6, 0, "rfView", {n: k + 1}, -0.55, ["rv", 0, 0, k]);
			let n = 0;
			[-4.5, 0, 4.5].forEach((cx, t) => {
				for (const sd of [-1, 1])
					for (let i = 0; i < 2; i++)
						add(cx + (i ? 0.45 : -0.45), 2 + sd * 0.78, sd > 0 ? 0 : Math.PI, "rfTable", {n: ++n}, -0.62, [
							"rt",
							t,
							sd,
							i
						]);
			});
		}
	},
	bloom: {
		cap: 24,
		name: "mapBloom",
		zones: [
			["blBar", "zBlBar", "seatBlBar"],
			["blLong", "zBlLong", "seatBlLong"],
			["blSofa", "zBlSofa", "seatBlSofa"]
		],
		seats(add) {
			for (let k = 0; k < 6; k++) add(-3.75 + k * 1.5, -4.2, 0, "blBar", {n: k + 1}, -0.55, ["bw", 0, 0, k]);
			let n = 0;
			for (const sd of [-1, 1])
				for (let i = 0; i < 5; i++)
					add(-3 + i * 1.5, sd * 0.8, sd > 0 ? 0 : Math.PI, "blLong", {n: ++n}, -0.62, ["bt", 0, sd, i]);
			n = 0;
			[-4.5, -1.5, 1.5, 4.5].forEach((x, t) => {
				for (const sd of [-1, 1])
					add(x, 3.6 + sd * 0.62, sd > 0 ? 0 : Math.PI, "blSofa", {n: ++n}, -0.55, [
						"bs",
						t,
						0,
						sd > 0 ? 1 : 0
					]);
			});
		}
	},
	night: {
		cap: 40,
		name: "mapNight",
		zones: [
			["nsFront", "zNsFront", "seatNsFront"],
			["nsBack", "zNsBack", "seatNsBack"]
		],
		seats(add) {
			for (let r = 0; r < 5; r++)
				for (let i = 0; i < 8; i++)
					add(
						(i - 3.5) * 1.3 + (i < 4 ? -0.55 : 0.55),
						-4 + r * 1.8,
						0,
						r < 2 ? "nsFront" : "nsBack",
						{n: (r < 2 ? r : r - 2) * 8 + i + 1},
						-0.5,
						["ns", r, 0, i]
					);
		}
	}
};
const ROOMS = ["grand", "class", "bloom", "train", "cafe", "light", "obs", "green", "wa", "roof", "night"];
/* a room that this version does not have. Both repairs are made again at every start until something else is saved */
if (!MAPS[P.map]) setPlace({map: "grand"}, {keep: false});
const SEATS = [];
let MAP = MAPS[P.map];
function setSeats(id) {
	MAP = MAPS[id];
	SEATS.length = 0;
	MAP.seats((x, z, ry, zone, lbl, bz, grp) => SEATS.push({x, z, ry, zone, lbl, bz, grp, nb: []}));
	SEATS.forEach((s, i) => {
		if (s.zone === "booth") return;
		SEATS.forEach((o, j) => {
			if (
				i !== j &&
				o.grp[0] === s.grp[0] &&
				o.grp[1] === s.grp[1] &&
				o.grp[2] === s.grp[2] &&
				Math.abs(o.grp[3] - s.grp[3]) === 1
			)
				s.nb.push(j);
		});
	});
}
setSeats(P.map);
/* a saved seat that this room does not have (an older room, a repaired save) */
if (!SEATS[P.seat]) setPlace({seat: -1, solo: P.solo}, {keep: false});
const zoneOf = z => MAP.zones.find(a => a[0] === z) || MAP.zones[0];
const seatName = i => {
	const s = SEATS[i];
	return s ? t(zoneOf(s.zone)[2], s.lbl) : "";
};
