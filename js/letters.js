/* 文字のきせかえ: the sheet #letters with its two tabs, 文字 and 時計の数字. Loaded when it is opened. What was chosen is put on the page by `Letters` in index.html;
   the files come from tools/letters.py (assets/fonts/look/<key>.css, assets/fonts/letters.css), names and keys must be the same there (tools/letterstest.mjs compares them).
   Kept in the prefs, so also in the backup and on a new phone: let = letters, fig = figures of the clock, figd = the two dots between them, figc = their colour. Nothing there = as it always was. */
import * as UI from "./parts.js";
import {icon} from "./icons.js";

/* key, name, what it is like; t, s: whose files stand for sentences and for titles ("" = FF Maru); 1 = its own kana stand before those */
export const LOOKS = [
	["maru", "まるもじ", "いつもの文字", "", ""],
	["ud", "よみやすい", "まちがえにくい形", "ud", "ud"],
	["seed", "すっきり", "題がくっきり", "seed", "seed"],
	["mirai", "みらい", "細長くて近未来", "mirai", "mirai"],
	["yume", "ゆめみるまる", "ふんわり丸い", "yume", "yume"],
	["maruji", "まるまる文字", "題だけ丸文字", "yume", "maruji"],
	["moko", "もこもこ", "ぷっくり丸文字", "yume", "pop", 1],
	["hoso", "ほそペン", "韓国風の細い手書き", "hoso", "hoso"],
	["pen", "さらさらペン", "友だちのノート", "pen", "pen"],
	["note", "教科書", "ていねいな手書き", "note", "note"],
	["waku", "わくわく", "すき間がかわいい", "waku", "waku"],
	["pop", "ぽっぷ", "題が元気", "", "pop"],
	["book", "文庫本", "本の中の文字", "book", "book"],
	["dot", "ゲーム", "ドットの文字", "dot", "dot"]
];
export const FIGS = [
	["まるい数字", ["maru", "文字とおなじ"], ["sarasara", "さらさら"], ["odango", "おだんご"], ["koguma", "こぐま"], ["neon", "ネオン管"], ["sakura", "さくらんぼ"], ["bagel", "ベーグル"]],
	["手で書いた数字", ["oekaki", "おえかき"], ["fude", "ふでばこ"], ["memo", "メモ"]],
	["おとなっぽい数字", ["furuhon", "古書店"], ["gin", "銀の時計"], ["eiga", "映画館"], ["kissa", "レトロ喫茶"]],
	["かっこいい数字", ["eki", "駅のホーム"], ["uchu", "宇宙船"], ["seimitsu", "せいみつ"], ["digi", "デジタル"], ["dot", "ドット"], ["keiji", "電光けいじ板"], ["geki", "ゲーム機"]]
];
const DOTS = [["", "そのまま"], ["heart", "ハート"], ["star", "星"], ["flower", "花"], ["one", "まるひとつ"]],
	INKS = [["", "そのまま"], ["sakura", "さくら"], ["mint", "ミント"], ["lavender", "ラベンダー"], ["lemon", "レモン"], ["sora", "そら"]],
	SAMPLE = "星空の下で、英単語を30個。",
	AT = "assets/fonts/",
	KEYS = {let: ["let"], fig: ["fig", "figd", "figc"]},
	files = ([key, , , t, s, kana]) => (key === "maru" ? [] : [`${AT}look/${key}.css`, ...(kana ? ["t", "s"].map(w => `${AT}look/${key}-${w}-k.woff2`) : []), ...[[t, "t"], [s, "s"]].filter(x => x[0]).flatMap(([k, w]) => ["a", "b"].map(p => `${AT}look/${k}-${w}-${p}.woff2`))]);

/* the styles come with the sheet: nobody needs them before */
const CSS = `
#letters[open]{display:flex;flex-direction:column;overflow:hidden}
#letters>*{flex:none}
#letters .lt-roll{flex:1 1 auto;min-height:0;margin-inline:calc(-1*var(--space-2));padding:2px var(--space-2) var(--space-1);overflow-y:auto;overscroll-behavior:contain}
#letters .u-tabs{margin-bottom:var(--space-3)}
#letters .lt-pre{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);align-items:center;gap:var(--space-3);margin:0 0 var(--space-3)}
#letters .lt-txt{display:grid;gap:var(--space-1);justify-items:start;min-width:0}
#letters .lt-txt b{font-size:var(--fs-4);font-weight:var(--fw-title);line-height:var(--lh-tight)}
#letters .lt-txt p{margin:0;font-size:var(--fs-2);line-height:var(--lh-small)}
#letters .lt-txt .btn{display:inline-flex;align-items:center;min-height:36px;margin-top:var(--space-1);padding:0 var(--space-3);font-size:var(--fs-2);white-space:nowrap;pointer-events:none}
#letters .lt-clk{display:grid;place-content:center;justify-items:center;gap:var(--space-1);align-self:stretch;min-height:104px;border-radius:var(--arch);background:var(--clock-wall);color:var(--fv-soft);font-size:var(--fs-1);font-weight:var(--fw-strong)}
#letters .lt-clk b{font:var(--fw-clock) clamp(1.75rem,9vw,2.625rem)/1 var(--fig);color:var(--fv-ck,var(--fv-ink));white-space:nowrap}
#letters .lt-say{min-height:1.5em;margin:0;font-size:var(--fs-2);text-align:center}
#letters .lt-say:empty{display:none}
#letters h3{margin:var(--space-4) 0 var(--space-2);font-size:var(--fs-3);font-weight:var(--fw-strong)}
#letters .lt-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr));gap:0 var(--space-5);padding-bottom:var(--space-1)}
#letters .lt-g button{position:relative;display:grid;gap:2px;min-width:0;padding:var(--space-3) 0;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);font:inherit;text-align:start;cursor:pointer}
#letters .lt-g button:active{filter:brightness(.93)}
/* a row is as in the rest of 設定: a line above it, the chosen one has the tick */
#letters .lt-t b{padding-right:32px;font-size:var(--fs-5);font-weight:800;line-height:var(--lh-tight)}
#letters .lt-t span{font-size:var(--fs-3);line-height:var(--lh-small)}
#letters .lt-g small{font-size:var(--fs-1);color:var(--soft)}
#letters .lt-n{grid-template-columns:repeat(auto-fill,minmax(min(120px,100%),1fr));gap:var(--space-3)}
/* the figures as they stand on the wall of the clock */
#letters .lt-n button{justify-items:center;gap:var(--space-1);padding:0;border:0;text-align:center}
#letters .lt-f b{display:block;width:100%;padding:14px 0;border-radius:var(--arch);background:var(--clock-wall);color:var(--fv-ink);font-size:2rem;font-weight:800;line-height:1.1;white-space:nowrap}
#letters .lt-f[aria-pressed=true] b{outline:3px solid var(--ink);outline-offset:2px}
#letters .lt-f[aria-pressed=true] small{font-weight:var(--fw-strong);color:var(--ink)}
#letters .lt-on{position:absolute;top:var(--space-3);right:0;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:var(--ink);color:var(--card)}
#letters .lt-on svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
#letters .lt-n .lt-on{top:-9px;right:-7px;box-shadow:0 0 0 2px var(--card)}
#letters .lt-pick>div{display:flex;flex-wrap:wrap;gap:var(--space-2)}
#letters .lt-ink{width:18px;height:18px;border-radius:50%;border:2px solid var(--line);background:var(--fv-ink)}
${["sakura", "mint", "lavender", "lemon", "sora"].map(k => `#letters .lt-ink[data-ink=${k}]{background:var(--fv-${k})}`).join("\n")}
#letters .lt-end{display:grid;justify-items:center;gap:var(--space-2);margin-top:var(--space-4)}
#letters .lt-end .note{margin:0}
@media(max-width:359.98px),(max-height:719.98px){#letters .lt-txt p{display:none}#letters .lt-clk{min-height:72px}}
@media(max-height:499.98px){#letters[open]{display:block;overflow-y:auto}#letters .lt-roll{overflow:visible}}
`;
let box, app, tab;
/* for each key: the number of the last tap, and what stood there before the taps whose letters are still on their way */
const at = {},
	held = {};
/* whose sample stands on the tile: a look with kana of its own has its own, the others may borrow */
const tryOf = ([key, name, say, t, s, kana]) => (kana ? [key, name, say, key, key] : [key, name, say, t, s]);
/* the samples of the tiles: a few signs of each look (3 kB), only asked for when the sheet is opened */
function samples() {
	for (const [, , , t, s] of LOOKS.map(tryOf))
		for (const [k, w] of [[t, "t"], [s, "s"]]) {
			const name = `FF ${k} ${w} try`;
			if (!k || samples[name]) continue;
			samples[name] = new FontFace(name, `url(${new URL(`${AT}look/${k}-${w}-try.woff2`, document.baseURI)})`, {weight: "1 1000", display: "swap"});
			document.fonts.add(samples[name]);
			samples[name].load().catch(() => delete samples[name]);
		}
}
const own = (k, w) => (k ? `font-family:'FF ${k} ${w} try','FF Maru',sans-serif` : `font-family:'FF Maru',sans-serif`),
	tick = `<i class="lt-on"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5l3.8 3.8 7.4-8.6"/></svg></i>`,
	lookTile = ([key, name, say, t, s], on) =>
		`<button type="button" class="lt-t" data-let="${key}" aria-pressed="${key === on}"><b style="${own(s, "s")}">${name}</b><span style="${own(t, "t")}" aria-hidden="true">${SAMPLE}</span><small>${say}</small>${key === on ? tick : ""}</button>`,
	figTile = ([key, name], on, dot) =>
		`<button type="button" class="lt-f" data-fig="${key}" aria-pressed="${key === on}"><b style="font-family:${dot ? `'FF Colon ${dot}',` : ""}${key === "maru" ? "" : `'FF Clock ${key}',`}var(--font)" aria-hidden="true">24:58</b><small>${name}</small>${key === on ? tick : ""}</button>`,
	pick = (items, on, name, k) => `<div class="lt-pick" role="group" aria-label="${name}"><h3>${name}</h3><div>${items.map(([key, word]) => `<button type="button" class="u-chip" data-${k}="${key}" aria-pressed="${key === on}">${k === "figc" ? `<i class="lt-ink"${key ? ` data-ink="${key}"` : ""}></i>` : ""}${word}</button>`).join("")}</div></div>`;

function draw() {
	const {P, Letters} = app,
		n = Letters.now(P),
		list = box.querySelector(".lt-list");
	for (const b of box.querySelectorAll("[role=tab]")) {
		b.setAttribute("aria-selected", String(b.dataset.k === tab));
		b.tabIndex = b.dataset.k === tab ? 0 : -1;
	}
	box.dataset.tab = tab;
	list.setAttribute("aria-label", tab === "let" ? "文字" : "時計の数字");
	list.innerHTML =
		tab === "let"
			? `<div class="lt-g">${LOOKS.map(x => lookTile(tryOf(x), n.let)).join("")}</div>`
			: pick(DOTS, n.dot, "まんなかの点", "figd") + pick(INKS, n.ink, "色", "figc") + FIGS.map(([head, ...x]) => `<h3>${head}</h3><div class="lt-g lt-n">${x.map(f => figTile(f, n.fig, n.dot)).join("")}</div>`).join("");
	box.querySelector(".lt-back").disabled = KEYS[tab].every(k => P[k] == null);
}
const up = () => (box.querySelector(".lt-roll").scrollTop = box.scrollTop = 0),
	say = x => (box.querySelector(".lt-say").textContent = x);

/* put on at once. Without a connection letters that are not on this device cannot come: then everything stays as it was, and the student is told */
async function put(k, v) {
	const {P, saveP, Letters} = app,
		was = k in held ? held[k] : (held[k] = P[k]),
		n = (at[k] = (at[k] || 0) + 1);
	if (v === null || (v === "" && k !== "let" && k !== "fig")) delete P[k];
	else P[k] = v;
	Letters.set(P);
	const keep = box.querySelector(`[data-${k}="${v}"]`) === document.activeElement;
	draw();
	if (keep) box.querySelector(`[data-${k}="${v}"]`)?.focus({preventScroll: true});
	const now = Letters.now(P),
		wait = setTimeout(() => n === at[k] && say("文字を読みこんでいます…"), 400),
		ok = await Letters.here(P, k);
	clearTimeout(wait);
	if (n !== at[k]) return;
	delete held[k];
	if (!ok) {
		if (was == null) delete P[k];
		else P[k] = was;
		/* another choice may have been saved meanwhile, and this one with it */
		saveP();
		app.after?.();
		Letters.set(P);
		draw();
		return say("いまは読みこめませんでした。つながっているときに、もう一度えらんでください。");
	}
	say("");
	saveP();
	app.after?.();
	/* everything the chosen letters need stays on this device, so that they are there without a connection */
	Letters.keep(k === "let" ? files(LOOKS.find(x => x[0] === now.let) || LOOKS[0]) : [AT + "letters.css", ...(now.fig === "maru" ? [] : [`${AT}clock/${now.fig}.woff2`]), ...(now.dot ? [`${AT}clock/colon-${now.dot}.woff2`] : [])]);
}
export const name = (P, Letters) => (LOOKS.find(x => x[0] === Letters.now(P).let) || LOOKS[0])[1];

export function open(x, first = "let") {
	app = x;
	tab = first;
	if (!box) {
		box = document.createElement("dialog");
		box.id = "letters";
		box.className = "sheet";
		box.setAttribute("aria-labelledby", "ltT");
		box.innerHTML = `<style>${CSS}</style><div class="sh"><span class="sh-ic">${icon("pencil")}</span><h2 id="ltT" tabindex="-1" autofocus>文字のきせかえ</h2><button type="button" class="close" aria-label="閉じる">✕</button></div>${UI.tabs([["let", "文字"], ["fig", "時計の数字"]], tab, "文字のきせかえ")}<div class="lt-pre" role="img" aria-label="いまの文字の見本"><div class="lt-txt"><b>今日もいっしょに</b><p>数学の二次関数を30分。あと少し！</p><span class="btn">25分 集中する</span></div><div class="lt-clk"><small>集中中</small><b>24:58</b></div></div><p class="lt-say" role="status"></p><div class="lt-roll"><div class="lt-list" role="tabpanel"></div><div class="lt-end"><p class="note">いつでも変えられます。どれも、ずっと無料です。</p><button type="button" class="btn quiet lt-back">${icon("back")}もとに戻す</button></div></div>`;
		document.body.append(box);
		box.addEventListener("click", e => {
			const b = e.target.closest("button");
			if (e.target === box || b?.classList.contains("close")) return box.close();
			if (!b) return;
			if (b.matches("[role=tab]")) {
				tab = b.dataset.k;
				say("");
				draw();
				return up();
			}
			if (b.classList.contains("lt-back")) {
				for (const k of KEYS[tab]) {
					at[k] = (at[k] || 0) + 1;
					delete held[k];
					delete app.P[k];
				}
				app.Letters.set(app.P);
				app.saveP();
				app.after?.();
				draw();
				say(tab === "let" ? "いつもの文字に戻しました。" : "いつもの数字に戻しました。");
				return box.querySelector("h2").focus({preventScroll: true});
			}
			for (const k of ["let", "fig", "figd", "figc"]) if (k in b.dataset) return put(k, b.dataset[k]);
		});
		box.addEventListener("keydown", e => {
			if (e.target.matches("[role=tab]") && /^Arrow(Left|Right)$/.test(e.key)) {
				tab = tab === "let" ? "fig" : "let";
				draw();
				box.querySelector(`[role=tab][data-k=${tab}]`).focus();
			}
		});
	}
	say("");
	samples();
	app.Letters.more();
	draw();
	if (!box.open) box.showModal();
	up();
	/* the look that is on stands in sight */
	if (tab === "let") box.querySelector(".lt-g [aria-pressed=true]")?.scrollIntoView({block: "nearest"});
}
