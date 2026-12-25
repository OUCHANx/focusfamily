/* The speaker: which sound to study with. */
/* ---- links: written by tools/fmt.mjs ---- */
import {Chat} from "./chat.js";
import {I18N} from "./words.js";
import {$, esc, keepFocus} from "./base.js";
import {P, setP, t} from "./prefs.js";
import {careStop} from "./calm.js";
import {sheetYield} from "./places.js";
import {Music} from "./music.js";
import {Friends} from "./friends.js";
import {Age} from "./safe.js";
import {People} from "./people.js";
import {renderMix} from "./settings.js";
import {icon as ic} from "../icons.js";
import * as UI from "../parts.js";
export {Speaker};
/* ---- end of links ---- */
/* speaker: pick the music for the place you are in and mix rain / cafe sounds. Its look (P.spk) will come from a gacha later */
/* the first time the speaker is opened it asks which sound to study with; nothing plays until one is chosen */
Object.assign(I18N.ja, {vibeQ: "勉強するときの音は、どれにしますか？"});
const VIBES = ["none", "rain", "cafe", "fire", "waves"];
if (P.vibeAsked === undefined) {
	setP({vibeAsked: !!P.avatar});
}
const Speaker = {
	open: false,
	PIC: {
		lofi: "tea",
		piano: "music",
		chip: "spark",
		rain: "rain",
		off: "hush",
		none: "hush",
		cafe: "tea",
		fire: "flame",
		waves: "waves",
		birds: "day"
	},
	show() {
		sheetYield();
		Chat.close();
		this.open = true;
		this.render();
		$("spkP").hidden = false;
		$("b-spk").setAttribute("aria-expanded", "true");
	},
	close() {
		if (!this.open) return;
		this.open = false;
		$("spkP").hidden = true;
		$("b-spk").setAttribute("aria-expanded", "false");
	},
	toggle() {
		this.open ? this.close() : this.show();
	},
	render() {
		const id = Music.here(),
			cur = Music.station(id),
			A = P.amb || {},
			amb = ["rain", "cafe", ...Object.keys(A).filter(k => A[k] > 0 && k !== "rain" && k !== "cafe")];
		const html = `<div class="ch-h"><b id="spkH">${ic("speaker", "sp-ic")}${esc(t("spkTitle"))}</b><button type="button" class="x sp-x" data-sp="close" aria-label="閉じる">✕</button></div>
      ${P.vibeAsked ? "" : `<div class="sp-q"><p class="sp-l">${esc(t("vibeQ"))}</p><div class="sp-st">${VIBES.map(v => `<button type="button" data-vibe="${v}">${ic(this.PIC[v])}${esc(t(v === "none" ? "vibe_none" : "mix_" + v))}</button>`).join("")}</div></div>`}
      <p class="sp-l">${esc(t("spkSong"))}</p><div class="sp-st">${Music.ST.map(k => `<button type="button" data-st="${k}" aria-pressed="${k === cur}">${UI.tile(this.PIC[k], {lofi: "coral", piano: "lilac", chip: "sun", rain: "", off: ""}[k])}<span>${esc(k === "off" ? t("musicOff") : t("st_" + k))}</span>${k === cur && k !== "off" ? '<i class="eq" aria-hidden="true"><b></b><b></b><b></b></i>' : ""}</button>`).join("")}</div>
      <p class="sp-l">${esc(t("spkAmb"))}</p>${amb.map(k => `<label class="mix-r"><span>${ic(this.PIC[k])}${esc(t("mix_" + k))}</span><input type="range" min="0" max="100" step="5" value="${Math.round((A[k] || 0) * 100)}" style="--at:${Math.round((A[k] || 0) * 100)}%" data-amb="${esc(k)}" aria-label="${esc(t("mix_" + k))}"></label>`).join("")}`;
		keepFocus($("spkP"), () => ($("spkP").innerHTML = html));
	}
};
$("b-spk").onclick = () => Speaker.toggle();
$("spkP").addEventListener("click", e => {
	const b = e.target.closest("button");
	if (!b) return;
	if (b.dataset.sp === "close") Speaker.close();
	else if (b.dataset.vibe) {
		setP({vibeAsked: true, amb: b.dataset.vibe === "none" ? {} : {[b.dataset.vibe]: 0.5}});
		Music.amb();
		renderMix?.();
		Speaker.render();
	} else if (b.dataset.st) {
		Music.set(Music.here(), b.dataset.st);
		Speaker.render();
	}
});
$("spkP").addEventListener("input", e => {
	const r = e.target.closest("[data-amb]");
	if (!r) return;
	r.style.setProperty("--at", r.value + "%");
	setP({amb: {...(P.amb || {}), [r.dataset.amb]: +r.value / 100}});
	Music.amb();
	renderMix?.();
});

$("chatP").addEventListener("click", async e => {
	const T = e.target;
	if (T.closest("[data-ch=close]")) {
		Chat.close();
		return;
	}
	if (T.closest("[data-ch=on]")) {
		if (P.chatYes) return Chat.yes();
		setP({chatOff: false});
		Chat.render();
		return;
	}
	if (T.closest("[data-ch=yes]")) return Chat.yes();
	if (T.closest("[data-ch=age]")) {
		if (await Age.take($("chatP"))) Chat.render();
		return;
	}
	if (T.closest("[data-ch=invite]")) {
		Chat.close();
		Friends.tab = "fr";
		if ($("friends").hidden) $("b-friends").click();
		return;
	}
	const sg = T.closest("[data-sg]");
	if (sg) {
		Chat.group = sg.dataset.sg;
		Chat.paint();
		return;
	}
	const st = T.closest("[data-stamp]");
	if (st) {
		if (P.seat < 0) {
			Chat.say(t("chSitFirst"));
			return;
		}
		Chat.send("stamp", st.dataset.stamp);
		return;
	}
	const rp = T.closest("[data-rep]");
	if (rp) {
		const m = Chat.list.find(x => x.id === +rp.dataset.rep);
		if (m)
			People.open({msg: m, name: Chat.who(m), tok: m.t, handle: m.handle, uid: m.user_id, place: "chat"});
	}
});
$("chatP").addEventListener("submit", async e => {
	e.preventDefault();
	const i = $("chText"),
		v = i.value.trim();
	if (!v) return;
	if (careStop(i)) {
		Chat.say("");
		return;
	}
	if (await Chat.send("text", v)) i.value = "";
});
setTimeout(() => Chat.poll(), 4000);
