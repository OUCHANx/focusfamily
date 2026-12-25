/* Music and sounds, made in the browser. */
/* ---- links: written by tools/fmt.mjs ---- */
import "./places.js";
import {$} from "./base.js";
import {P, saveP} from "./prefs.js";
export {Music};
/* ---- end of links ---- */
/* ---------- music: small tunes made in the browser, one per building (changeable) ---------- */
const Music = (() => {
	let ac = null,
		master = null,
		noise = null,
		cur = "off",
		timer = 0,
		k = 0,
		nextT = 0,
		rain = null,
		armed = false;
	const DEF = {
			town: "lofi",
			grand: "piano",
			class: "chip",
			bloom: "lofi",
			train: "rain",
			cafe: "lofi",
			light: "piano",
			obs: "piano",
			green: "rain",
			wa: "piano",
			roof: "lofi",
			night: "rain",
			my: "chip"
		},
		ST = ["lofi", "piano", "chip", "rain", "off"];
	const ensure = () => {
		if (ac) return ac;
		const C = window.AudioContext || window.webkitAudioContext;
		if (!C) return null;
		ac = new C();
		master = ac.createGain();
		master.gain.value = 0.55;
		const warm = ac.createBiquadFilter();
		warm.type = "lowpass";
		warm.frequency.value = 5200;
		master.connect(warm);
		warm.connect(ac.destination);
		{
			const dl = ac.createDelay(1),
				fb = ac.createGain(),
				wet = ac.createGain();
			dl.delayTime.value = 0.36;
			fb.gain.value = 0.3;
			wet.gain.value = 0.2;
			master.connect(dl);
			dl.connect(fb);
			fb.connect(dl);
			dl.connect(wet);
			wet.connect(warm);
		}
		const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate),
			d = b.getChannelData(0);
		for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
		noise = b;
		return ac;
	};
	const tone = (f, t, dur, type, vol, att = 0.01) => {
		const o = ac.createOscillator(),
			g = ac.createGain();
		o.type = type;
		o.frequency.value = f;
		g.gain.setValueAtTime(0, t);
		g.gain.linearRampToValueAtTime(vol, t + att);
		g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		o.connect(g);
		g.connect(master);
		o.start(t);
		o.stop(t + dur + 0.05);
	};
	const hiss = (t, dur, vol, fq, type = "highpass") => {
		const s = ac.createBufferSource();
		s.buffer = noise;
		const f = ac.createBiquadFilter();
		f.type = type;
		f.frequency.value = fq;
		const g = ac.createGain();
		g.gain.setValueAtTime(vol, t);
		g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
		s.connect(f);
		f.connect(g);
		g.connect(master);
		s.start(t, Math.random());
		s.stop(t + dur + 0.02);
	};
	const kick = t => {
		const o = ac.createOscillator(),
			g = ac.createGain();
		o.frequency.setValueAtTime(110, t);
		o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
		g.gain.setValueAtTime(0.4, t);
		g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
		o.connect(g);
		g.connect(master);
		o.start(t);
		o.stop(t + 0.3);
	};
	const hz = n => 440 * Math.pow(2, (n - 69) / 12),
		PROGS = [
			[
				[57, 60, 64, 67],
				[53, 57, 60, 64],
				[48, 52, 55, 59],
				[52, 55, 59, 62]
			],
			[
				[60, 64, 67, 71],
				[57, 60, 64, 67],
				[53, 57, 60, 64],
				[55, 59, 62, 65]
			],
			[
				[62, 65, 69, 72],
				[55, 59, 62, 65],
				[60, 64, 67, 71],
				[57, 60, 64, 67]
			]
		],
		BPM = {lofi: 74, piano: 64, chip: 116, rain: 56};
	const PENTA = [0, 2, 4, 7, 9],
		mel = (ch, oct) => ch[0] + oct + PENTA[Math.floor(Math.random() * 5)];
	const sched = (t, n) => {
		const bar = Math.floor(n / 16),
			ch = PROGS[Math.floor(bar / 4) % PROGS.length][bar % 4],
			s = n % 16;
		if (cur === "lofi") {
			if ((s === 3 || s === 11) && Math.random() < 0.5) tone(hz(mel(ch, 12)), t, 1.1, "triangle", 0.03, 0.01);
			if (s === 0) {
				ch.forEach(m => tone(hz(m), t, 3.4, "triangle", 0.035, 0.08));
				tone(hz(ch[0] - 24), t, 1.6, "sine", 0.16);
			}
			if (s === 0 || s === 10) kick(t);
			if (s === 4 || s === 12) hiss(t, 0.12, 0.1, 1800, "bandpass");
			if (s % 2 === 0) hiss(t, 0.04, 0.03, 7000);
			if ((s === 6 || s === 14) && Math.random() < 0.6) tone(hz(ch[(s / 2) % 4] + 12), t, 0.7, "sine", 0.045);
		} else if (cur === "piano") {
			if (s % 4 === 3 && Math.random() < 0.45) tone(hz(mel(ch, 24)), t, 1.4, "sine", 0.04, 0.004);
			if (s % 2 === 0) {
				const m = ch[(s / 2) % 4] + (s >= 8 ? 12 : 0);
				tone(hz(m), t, 1.8, "sine", 0.07, 0.005);
				tone(hz(m) * 2, t, 0.5, "sine", 0.012, 0.005);
			}
			if (s === 0) tone(hz(ch[0] - 12), t, 3.5, "sine", 0.09, 0.005);
		} else if (cur === "chip") {
			tone(hz(ch[s % 4] + 12), t, 0.11, "square", 0.022, 0.003);
			if (s % 4 === 0) tone(hz(ch[0] - 12), t, 0.22, "triangle", 0.11, 0.003);
			if (s % 8 === 4) hiss(t, 0.05, 0.04, 5000);
		} else if (cur === "rain") {
			if (s === 0) ch.forEach(m => tone(hz(m - 12), t, 4.5, "sine", 0.025, 1.2));
			if (Math.random() < 0.15) tone(hz(ch[s % 4] + 24), t, 0.9, "sine", 0.012, 0.005);
		}
	};
	const loop = () => {
		if (cur === "off") return;
		const spb = 60 / BPM[cur] / 4;
		if (nextT < ac.currentTime) nextT = ac.currentTime + 0.05;
		while (nextT < ac.currentTime + 0.3) {
			sched(nextT, k++);
			nextT += spb;
		}
	};
	const rainOn = on => {
		if (on && !rain) {
			const s = ac.createBufferSource();
			s.buffer = noise;
			s.loop = true;
			const f = ac.createBiquadFilter();
			f.type = "lowpass";
			f.frequency.value = 1400;
			const g = ac.createGain();
			g.gain.value = 0.11;
			s.connect(f);
			f.connect(g);
			g.connect(master);
			s.start();
			rain = s;
		}
		if (!on && rain) {
			rain.stop();
			rain = null;
		}
	};
	const here = () => (P.city ? "town" : P.mine ? "my" : P.map),
		station = id => (P.music && P.music[id]) || DEF[id] || "lofi";
	const arm = () => {
		if (armed) return;
		armed = true;
		const go = () => {
			removeEventListener("pointerdown", go, true);
			removeEventListener("keydown", go, true);
			const s = cur;
			cur = "";
			play(s);
		};
		addEventListener("pointerdown", go, true);
		addEventListener("keydown", go, true);
	};
	function play(s) {
		if (s === cur) return;
		cur = s;
		if (s === "off") {
			if (ac) {
				rainOn(false);
				clearInterval(timer);
				timer = 0;
			}
			return;
		}
		if (!ensure()) return;
		if (ac.state !== "running") {
			ac.resume().catch(() => {});
			if (ac.state !== "running") arm();
		}
		k = 0;
		nextT = 0;
		rainOn(s === "rain");
		if (!timer) timer = setInterval(loop, 100);
	}
	const next = id => {
		const s = station(id),
			n = ST[(ST.indexOf(s) + 1) % ST.length];
		P.music = {...(P.music || {}), [id]: n};
		saveP();
		if (id === here() || !$("bcard").hidden) play(n);
	};
	/* ambient mixer (P.amb, 0..1 each): rain, cafe, fire, waves, birds — made from noise and short tones, mixed under the music */
	const AMB = {},
		ambT = {};
	const ambNode = k => {
		if (AMB[k]) return AMB[k];
		const s = ac.createBufferSource();
		s.buffer = noise;
		s.loop = true;
		const f = ac.createBiquadFilter(),
			g = ac.createGain();
		g.gain.value = 0;
		if (k === "rain") {
			f.type = "highpass";
			f.frequency.value = 900;
		} else if (k === "cafe") {
			f.type = "bandpass";
			f.frequency.value = 420;
			f.Q.value = 0.6;
		} else if (k === "fire") {
			f.type = "lowpass";
			f.frequency.value = 380;
		} else if (k === "waves") {
			f.type = "lowpass";
			f.frequency.value = 700;
		} else {
			f.type = "highpass";
			f.frequency.value = 9000;
		}
		s.connect(f);
		f.connect(g);
		g.connect(ac.destination);
		s.start(0, Math.random());
		AMB[k] = {s, g, f};
		return AMB[k];
	};
	const ambTick = () => {
		const A = P.amb || {},
			t = ac.currentTime;
		if (AMB.waves && (A.waves || 0) > 0) {
			const v = A.waves * 0.5 * (0.55 + 0.45 * Math.sin(t * 0.55));
			AMB.waves.g.gain.setTargetAtTime(v, t, 0.4);
		}
		if ((A.fire || 0) > 0 && Math.random() < 0.35) {
			const o = ac.createBufferSource();
			o.buffer = noise;
			const g = ac.createGain(),
				f = ac.createBiquadFilter();
			f.type = "highpass";
			f.frequency.value = 2500;
			g.gain.setValueAtTime(A.fire * 0.35, t);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
			o.connect(f);
			f.connect(g);
			g.connect(ac.destination);
			o.start(t, Math.random());
			o.stop(t + 0.06);
		}
		if ((A.cafe || 0) > 0 && Math.random() < 0.05) {
			const o = ac.createOscillator(),
				g = ac.createGain();
			o.type = "sine";
			o.frequency.value = 2200 + Math.random() * 1800;
			g.gain.setValueAtTime(A.cafe * 0.05, t);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
			o.connect(g);
			g.connect(ac.destination);
			o.start(t);
			o.stop(t + 0.3);
		}
		if ((A.birds || 0) > 0 && Math.random() < 0.04) {
			const o = ac.createOscillator(),
				g = ac.createGain(),
				f0 = 2600 + Math.random() * 1600;
			o.type = "sine";
			o.frequency.setValueAtTime(f0, t);
			o.frequency.exponentialRampToValueAtTime(f0 * 1.35, t + 0.08);
			o.frequency.exponentialRampToValueAtTime(f0 * 0.9, t + 0.16);
			g.gain.setValueAtTime(A.birds * 0.06, t);
			g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
			o.connect(g);
			g.connect(ac.destination);
			o.start(t);
			o.stop(t + 0.2);
		}
	};
	let ambTimer = 0;
	function amb() {
		const A = P.amb || {},
			any = Object.values(A).some(v => v > 0);
		if (!any && !ac) return;
		if (!ensure()) return;
		if (ac.state !== "running") {
			ac.resume().catch(() => {});
			if (ac.state !== "running") arm();
		}
		const LV = {rain: 0.22, cafe: 0.18, fire: 0.2, waves: 0, birds: 0.02};
		for (const k of ["rain", "cafe", "fire", "waves", "birds"]) {
			const v = A[k] || 0;
			if (v > 0 || AMB[k]) {
				const n = ambNode(k);
				if (k !== "waves") n.g.gain.setTargetAtTime(v * LV[k], ac.currentTime, 0.3);
				else if (!v) n.g.gain.setTargetAtTime(0, ac.currentTime, 0.3);
			}
		}
		if (any && !ambTimer) ambTimer = setInterval(ambTick, 120);
		if (!any && ambTimer) {
			clearInterval(ambTimer);
			ambTimer = 0;
		}
	}
	/* end chime: a few soft bell notes through the same warm chain as the tunes. If the browser has put the sound to sleep it is woken first; a chime that could only start seconds late is dropped. */
	const chime = kind => {
		if (!ensure()) return;
		const go = () => {
			const t0 = ac.currentTime + 0.04;
			(kind === "break" ? [79, 76] : [72, 76, 79, 84]).forEach((n, i) => {
				tone(hz(n), t0 + i * 0.17, 1.5, "sine", 0.2, 0.008);
				tone(hz(n) * 2, t0 + i * 0.17, 0.7, "sine", 0.035, 0.008);
			});
		};
		if (ac.state === "running") go();
		else {
			const w = Date.now();
			ac.resume()
				.then(() => {
					if (Date.now() - w < 3000) go();
				})
				.catch(() => {});
		}
	};
	/* phones only let a page make sound if the sound engine was opened inside a tap. So a tap that starts or resumes a session opens it (silently), also when the room music is off: the end chime comes much later, without a tap. */
	const unlock = () => {
		if (P.endSnd === false || (ac && ac.state === "running") || !ensure()) return;
		try {
			const s = ac.createBufferSource();
			s.buffer = ac.createBuffer(1, 1, ac.sampleRate);
			s.connect(ac.destination);
			s.start();
			ac.resume().catch(() => {});
		} catch (e) {}
	};
	return {
		ST,
		play,
		next,
		here,
		station,
		amb,
		chime,
		unlock,
		set: (id, s) => {
			P.music = {...(P.music || {}), [id]: s};
			saveP();
			if (id === here()) play(s);
		},
		sync: () => {
			play(station(here()));
			amb();
		},
		get cur() {
			return cur;
		}
	};
})();
