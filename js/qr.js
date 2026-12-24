/* A small QR code generator of our own (byte mode, error correction level M, versions 1 to 10: up to 213 letters of an address). Nothing is sent anywhere.
   qrMatrix(text) gives rows of true/false (true = dark); qrSVG(text) a black-on-white picture with the quiet zone of 4 modules that cameras need.
   Written from the standard's description (ISO/IEC 18004); tools/qrtest.mjs reads the pictures back. */
/* level M per version: error correction letters per block, then [blocks, data letters] for each group */
const EC = [
	null,
	[10, [1, 16]],
	[16, [1, 28]],
	[26, [1, 44]],
	[18, [2, 32]],
	[24, [2, 43]],
	[16, [4, 27]],
	[18, [4, 31]],
	[22, [2, 38], [2, 39]],
	[22, [3, 36], [2, 37]],
	[26, [4, 43], [1, 44]]
];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
/* arithmetic of the field GF(256) with the polynomial 0x11d */
const EXP = new Uint8Array(512),
	LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
	EXP[i] = EXP[i + 255] = x;
	LOG[x] = i;
	x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
/* the remainder of the data divided by the generator polynomial of degree n */
function rest(data, n) {
	let g = [1];
	for (let i = 0; i < n; i++) {
		const h = [...g, 0];
		for (let j = 0; j < g.length; j++) h[j + 1] ^= mul(g[j], EXP[i]);
		g = h;
	}
	const r = [...data, ...Array(n).fill(0)];
	for (let i = 0; i < data.length; i++) {
		const f = r[i];
		if (f) for (let j = 0; j <= n; j++) r[i + j] ^= mul(g[j], f);
	}
	return r.slice(data.length);
}
const room = v => EC[v].slice(1).reduce((a, [n, k]) => a + n * k, 0);
/* the letters of the text as they go into the picture: length, text, filling, then the blocks mixed */
function letters(bytes, v) {
	const bits = [],
		put = (x, n) => {
			for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1);
		},
		cap = room(v);
	put(4, 4);
	put(bytes.length, v < 10 ? 8 : 16);
	for (const b of bytes) put(b, 8);
	put(0, Math.min(4, cap * 8 - bits.length));
	while (bits.length % 8) bits.push(0);
	const data = [];
	for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0));
	for (let i = 0; data.length < cap; i++) data.push(i % 2 ? 0x11 : 0xec);
	const [ec, ...groups] = EC[v],
		blocks = [];
	let at = 0;
	for (const [n, k] of groups) for (let i = 0; i < n; i++, at += k) blocks.push(data.slice(at, at + k));
	const fix = blocks.map(b => rest(b, ec)),
		out = [];
	for (let i = 0; i < Math.max(...blocks.map(b => b.length)); i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
	for (let i = 0; i < ec; i++) for (const f of fix) out.push(f[i]);
	return out;
}
const MASK = [
	(y, x) => (y + x) % 2 === 0,
	y => y % 2 === 0,
	(y, x) => x % 3 === 0,
	(y, x) => (y + x) % 3 === 0,
	(y, x) => ((y >> 1) + Math.floor(x / 3)) % 2 === 0,
	(y, x) => ((y * x) % 2) + ((y * x) % 3) === 0,
	(y, x) => (((y * x) % 2) + ((y * x) % 3)) % 2 === 0,
	(y, x) => (((y + x) % 2) + ((y * x) % 3)) % 2 === 0
];
/* check bits of the format (which mask, level M) and of the version */
const check = (x, poly, n) => {
	let r = x << n;
	for (let i = 31; i >= n; i--) if ((r >>> i) & 1) r ^= poly << (i - n);
	return (x << n) | r;
};
function paint(v, code, mask) {
	const n = 17 + 4 * v,
		m = Array.from({length: n}, () => Array(n).fill(false)),
		fixed = Array.from({length: n}, () => Array(n).fill(false)),
		set = (y, x, d) => {
			if (y < 0 || x < 0 || y >= n || x >= n) return;
			m[y][x] = !!d;
			fixed[y][x] = true;
		};
	/* the three corner squares with their white rim */
	for (const [cy, cx] of [[3, 3], [3, n - 4], [n - 4, 3]])
		for (let y = -4; y <= 4; y++)
			for (let x = -4; x <= 4; x++) {
				const d = Math.max(Math.abs(y), Math.abs(x));
				set(cy + y, cx + x, d !== 2 && d !== 4);
			}
	for (let i = 8; i < n - 8; i++) {
		set(6, i, i % 2 === 0);
		set(i, 6, i % 2 === 0);
	}
	const A = ALIGN[v],
		last = A[A.length - 1];
	for (const cy of A)
		for (const cx of A) {
			if ((cy === 6 && (cx === 6 || cx === last)) || (cx === 6 && cy === last)) continue;
			for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cy + y, cx + x, Math.max(Math.abs(y), Math.abs(x)) !== 1);
		}
	/* format: level M is 00, then the mask; written twice */
	const f = check(mask, 0x537, 10) ^ 0x5412,
		bit = i => (f >> i) & 1;
	for (let i = 0; i < 15; i++) {
		if (i < 6) set(i, 8, bit(i));
		else if (i < 8) set(i + 1, 8, bit(i));
		else if (i === 8) set(8, 7, bit(i));
		else set(8, 14 - i, bit(i));
		if (i < 8) set(8, n - 1 - i, bit(i));
		else set(n - 15 + i, 8, bit(i));
	}
	set(n - 8, 8, 1);
	if (v >= 7) {
		const w = check(v, 0x1f25, 12);
		for (let i = 0; i < 18; i++) {
			set(Math.floor(i / 3), n - 11 + (i % 3), (w >> i) & 1);
			set(n - 11 + (i % 3), Math.floor(i / 3), (w >> i) & 1);
		}
	}
	/* the text runs up and down in columns of two, from the right */
	let i = 0;
	for (let x = n - 1, up = true; x > 0; x -= 2, up = !up) {
		if (x === 6) x--;
		for (let k = 0; k < n; k++) {
			const y = up ? n - 1 - k : k;
			for (const c of [x, x - 1]) {
				if (fixed[y][c]) continue;
				const d = i < code.length * 8 && (code[i >> 3] >> (7 - (i & 7))) & 1;
				m[y][c] = !!d !== MASK[mask](y, c);
				i++;
			}
		}
	}
	return m;
}
/* how hard the picture is to read: long runs, 2x2 squares, look-alikes of the corner squares, too dark or too light */
function harm(m) {
	const n = m.length,
		lines = [...m, ...m.map((_, x) => m.map(r => r[x]))];
	let p = 0,
		dark = 0;
	for (const l of lines) {
		for (let i = 0, j; i < n; i = j) {
			for (j = i; j < n && l[j] === l[i]; ) j++;
			if (j - i >= 5) p += j - i - 2;
		}
		const s = l.map(d => (d ? 1 : 0)).join("");
		for (let i = 0; i <= n - 11; i++) if (["10111010000", "00001011101"].includes(s.slice(i, i + 11))) p += 40;
	}
	for (let y = 0; y < n; y++)
		for (let x = 0; x < n; x++) {
			if (m[y][x]) dark++;
			if (y && x && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
		}
	return p + 10 * Math.floor(Math.abs((dark * 20) / (n * n) - 10));
}
export function qrMatrix(text) {
	const bytes = new TextEncoder().encode(text);
	let v = 1;
	while (v <= 10 && bytes.length + (v < 10 ? 2 : 3) > room(v)) v++;
	if (v > 10) throw new Error("too long for a QR code");
	const code = letters(bytes, v);
	let best = null,
		low = Infinity;
	for (let k = 0; k < 8; k++) {
		const m = paint(v, code, k),
			h = harm(m);
		if (h < low) {
			low = h;
			best = m;
		}
	}
	return best;
}
/* label: what a screen reader says */
export function qrSVG(text, label = "") {
	const m = qrMatrix(text),
		n = m.length + 8;
	let d = "";
	m.forEach((r, y) => {
		for (let x = 0, e; x < r.length; x = e + 1) {
			for (e = x; r[e]; ) e++;
			if (e > x) d += `M${x + 4} ${y + 4}h${e - x}v1h-${e - x}z`;
		}
	});
	const l = label.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
	return `<svg class="qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="${l}"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
