/* The pages outside the app (privacy/, rules/ …): plain files, no program, no outside address, printed from tools/pages/*.mjs.
     node pages.mjs            write every page
     node pages.mjs --check    write nothing; exit 1 when a page is not what this tool would write, is too big, or says something the app no longer does

   site.config.json holds what only the owner knows. operator = the name of the person or company, contact = a mail address or the https address of a form,
   serverPlace = the country and city of the database (Supabase → Project Settings → General → Region), updated = the day the texts were last changed,
   base = the address of the site (own domain later). While operator or contact is empty the pages say so and this tool warns.

   A page is a file tools/pages/<folder>.mjs with: export const order, title, about (one sentence for search engines), lead (one or two sentences), body(c) => HTML.
   dir = another folder than the name of the file, style = rules for this page only, bare = a sheet to print: no heading, not in the list of pages, not for search engines.
   head = the title for search engines when it says more than the heading, timer = a page about one exam timer (own line at the foot of every page),
   until = the last day on which the page is right (afterwards the tool warns).
   The exam timetables on the pages are the ones of the app: they are read from examBlocks and OWN_DEF in js/app/timer.js.
   It also writes robots.txt and sitemap.xml and puts the address from site.config.json into the head of index.html, so a new address needs one change here only.
   The colours, sizes and drawings of admin.html are printed here too (between its marks), so the page of the operator follows the app by itself.
   The pictures (assets/pages/*.webp) are made by pageshots.mjs. Phone lines come from pages/helplines.json: a number appears only when somebody has read it at the official page, until then the link to that page.
   What a page says about data is tied to the code: the outside servers and the names of the usage events are read from index.html and js/.
   A new outside server stops this tool until OUTSIDE has a sentence about it, a new event name gives a warning until EVENTS has one. */
import fs from "fs";
import path from "path";
import {fileURLToPath, pathToFileURL} from "url";
import {qrSVG} from "../js/qr.js";
import {ICONS} from "../js/icons.js";
import {SCENES, sceneSVG} from "../js/scene.js";
import {whole} from "./parts.mjs";

const TOOLS = path.dirname(fileURLToPath(import.meta.url)),
	ROOT = path.resolve(TOOLS, ".."),
	CHECK = process.argv.includes("--check"),
	/* with the drawn landscape; about 20 KB on the way, because the server packs it */
	MAX = 70 * 1024;
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8"),
	has = f => fs.existsSync(path.join(ROOT, f));
const site = JSON.parse(read("site.config.json")),
	/* the look, the page and the program of the app, and the page alone */
	app = whole(ROOT),
	html0 = read("index.html"),
	code = [app, ...fs.readdirSync(path.join(ROOT, "js")).filter(f => f.endsWith(".js")).map(f => read("js/" + f))].join("\n");
const warn = [],
	bad = [];

export const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);

/* ---------- what the code really does ---------- */
/* a sentence for every outside server except the database, which "privacy" always names. Empty since the app brings three.js, its client and its letters along */
const OUTSIDE = {};
const own = new URL(site.base).host,
	db = read("config.js").match(/https:\/\/([a-z0-9.-]+)/)?.[1],
	hosts = new Set([...code.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/g)].map(m => m[1]).filter(h => ![own, db, "www.w3.org", "schema.org"].includes(h)));
for (const h of hosts) if (!OUTSIDE[h]) bad.push(`index.html or js/ names the outside server ${h}: write a sentence in OUTSIDE (the page "privacy" must name it) or take it out of the app`);
const EVENTS = [
	[["open", "load3d", "load_ms", "first_frame_ms", "quality"], "開いた時刻、画面の幅、準備にかかった時間、絵のきれいさ（「きれい」か「かるい」か）、LINEなどほかのアプリの中で開いたかどうか"],
	[["source"], "はじめて来たときの入口（LINE、X、インスタグラム、カメラのコード、記録のカード、ホーム画面、そのほかのどれか）"],
	[["creator_done", "enter_room", "sit"], "キャラクターを作ったこと、どの場所に入ったか、席に座ったこと"],
	[["start", "finish", "first_finish", "pause", "pause_over"], "集中をはじめた・終えた・止めたことと、その分数、科目の種類（語学・理系など）"],
	[["shared_wait", "shared_go", "shared_quit"], "一斉スタートを待った・はじめた・やめたことと、待った時間、いっしょに待っていた人数"],
	[["ntf_on"], "どの種類の通知をオンにしたか"],
	[["exam_start", "exam_end"], "本番タイマーをはじめた・終えたこと"],
	[["away", "away_ask", "strict_end"], "集中中にほかの画面を見ていた時間"],
	[["solo_on", "feedback_open", "tab_take", "backup", "restore", "install_shown", "install_ok", "invite_share", "invite_claimed", "group_join", "plan_join", "chat_on", "share_card", "story_read", "cheer", "promise"], "ひとり札・感想・招待・グループ・約束・応援・物語など、どの機能を使ったか（相手や中身は送りません）"],
	[["hello", "hello_go"], "「おかえりなさい」のカードが出たこと（何日ぶりか）と、そこから集中をはじめたこと"],
	[["plan"], "あしたの予定を入れたこと（予定の時間が何時台か）"],
	[["first_way"], "はじめての日に、集中と散歩のどちらを選んだか"],
	[["reconnect", "err", "update", "gl_fail", "asset_fail", "online_fail", "save_fail"], "通信が切れたことや、うまく動かなかったところ"]
];
const names = new Set([...app.matchAll(/\btrack1?\("([a-z0-9_]+)"/g)].map(m => m[1]));
for (const n of names) if (!EVENTS.some(e => e[0].includes(n))) warn.push(`the usage event "${n}" is not described: add it to EVENTS`);

/* ---------- the exam timetables of the app ---------- */
const between = (a, z) => {
		const i = app.indexOf(a),
			k = app.indexOf(z, i);
		if (i < 0 || k < 0) throw new Error(`index.html: "${a}" is no longer there; the exam pages read the timetables from it`);
		return app.slice(i, k);
	},
	{examBlocks, OWN_DEF} = new Function(`${between("const examBlocks =", "const subjNameFor")}\n${between("const OWN_DEF =", "const ownOf")}\nreturn {examBlocks, OWN_DEF}`)(),
	START = 9 * 60 + 30,
	hm = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`,
	word = k => app.match(new RegExp(`\\n\\t\\t${k}: "([^"]+)"`))[1];
if (!app.includes("let tm = 9 * 60 + 30 + (")) throw new Error("index.html: the exam no longer starts at 9:30, change START");
/* one day of the 共通テスト as rows [subject, from, to, minutes]; the first subject once for two answers and once for one */
const ctDay = day => {
	const clock = (blocks, tm) => blocks.map(b => ({...b, from: tm, to: (tm += b.min)})),
		two = clock(examBlocks(day, true, false), START),
		one = clock(examBlocks(day, false, false), START + 70),
		n = one[0].k;
	if (JSON.stringify(two.slice(3)) !== JSON.stringify(one.slice(1))) throw new Error("the two forms of the first subject no longer end at the same time");
	return [
		[word(n) + "（2科目）", two[0].from, two[2].to],
		[word(n) + "（1科目）", one[0].from, one[0].to],
		...one.slice(1).filter(b => !b.brk).map(b => [word(b.k), b.from, b.to])
	].map(([name, a, z]) => [name, a, z, z - a]);
};

/* the star of the round start button of the app */
const STAR = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.8 5.9 6.4.9-4.7 4.5 1.2 6.4-5.7-3.1-5.7 3.1 1.2-6.4-4.7-4.500 6.4-.9z"/></svg>`;
const c = {
	site,
	esc,
	outside: [...hosts].map(h => OUTSIDE[h]).filter(Boolean),
	events: EVENTS.filter(e => e[0].some(n => names.has(n))).map(e => e[1]),
	/* the button "delete everything on the server" exists in the app */
	canDelete: app.includes("delete_my_account"),
	contact: () => {
		const x = site.contact.trim();
		if (!x) return "";
		return /^https:\/\//.test(x) ? `<a href="${esc(x)}">問い合わせのフォーム</a>` : `<a href="mailto:${esc(x)}">${esc(x)}</a>`;
	},
	/* who runs it and how to write to them; the same words on every page */
	operator: () =>
		site.operator.trim() && site.contact.trim()
			? `<dl><dt>運営者</dt><dd>${esc(site.operator.trim())}</dd><dt>連絡先</dt><dd>${c.contact()}</dd></dl>`
			: `<p class="open">運営者の名前と連絡先は準備中です。</p>
<p>決まるまで、このページは下書きです。運営に伝えたいことは、アプリの「その他」→「感想を送る」から書けます。名前はつかないので、返事はできません。</p>`,
	/* one kind of data: what, who sees it, how long it stays */
	item: (name, what, who, long) =>
		`<h3>${name}</h3>\n<p>${what}</p>\n<dl><dt>見える人</dt><dd>${who}</dd><dt>残る長さ</dt><dd>${long}</dd></dl>`,
	qr: qrSVG,
	/* a table with the times of one day, and one with the own timetable that the app starts with */
	ctTable: (day, date) =>
		`<table><caption>${date}</caption><thead><tr><th scope="col">科目</th><th scope="col">時刻</th><th scope="col">長さ</th></tr></thead><tbody>
${ctDay(day).map(r => `<tr><th scope="row">${esc(r[0])}</th><td>${hm(r[1])}〜${hm(r[2])}</td><td>${+r[3]}分</td></tr>`).join("\n")}
</tbody></table>`,
	ownTable: (kind, says) =>
		`<table><caption>${says}</caption><thead><tr><th scope="col">順番</th><th scope="col">長さ</th></tr></thead><tbody>
${OWN_DEF[kind].rows.map(r => `<tr><th scope="row">${esc(r.s)}</th><td>${+r.min}分</td></tr>`).join(`\n<tr class="rest"><th scope="row">休憩</th><td>${+OWN_DEF[kind].brk}分</td></tr>\n`)}
</tbody></table>`,
	/* the button that opens the app at this timetable */
	star: STAR,
	go: kind => `<p><a class="btn main" href="../?go=exam-${kind}">${STAR}このタイマーを開く</a></p>
<p>無料です。登録もダウンロードもいりません。はじめての人は、先にキャラクターを作ります。</p>`,
	/* night = the same picture in the evening, for a device with dark colours */
	pic: (name, alt, says, cls = "", night = "") => {
		const f = `assets/pages/${name}.webp`,
			b = has(f) && fs.readFileSync(path.join(ROOT, f));
		if (!b) throw new Error(`${f} is missing: node pageshots.mjs`);
		/* the size stands in the first bytes of a lossy WebP file */
		if (night && !has(`assets/pages/${night}.webp`)) throw new Error(`assets/pages/${night}.webp is missing: node pageshots.mjs`);
		return `<figure><picture>${night && `<source media="(prefers-color-scheme:dark)" srcset="{up}assets/pages/${night}.webp">`}<img${cls && ` class="${cls}"`} src="{up}${f}" width="${b.readUInt16LE(26) & 0x3fff}" height="${b.readUInt16LE(28) & 0x3fff}" alt="${esc(alt)}" loading="lazy"></picture><figcaption>${says}</figcaption></figure>`;
	},
	/* phone lines: a number is shown only when somebody has read it on the official page */
	lines: () => {
		const all = JSON.parse(read("tools/pages/helplines.json")).lines,
			sure = all.filter(l => l.number && l.source && l.checked),
			open = all.filter(l => !sure.includes(l));
		for (const l of all) for (const a of [l.source, l.page]) if (a && !/^https:\/\//.test(a)) bad.push(`tools/pages/helplines.json: ${l.name}: "${a}" is not the address of a page (https://…)`);
		if (open.length) warn.push(`tools/pages/helplines.json: no checked number for ${open.map(l => l.name).join(", ")}; the page "help" shows only the names and the links to the official pages`);
		return (
			sure.map(l => `<p><b>${esc(l.name)}：<a href="tel:${l.number.replace(/[^0-9+]/g, "")}">${esc(l.number)}</a></b><br>${esc([l.who, l.hours].filter(Boolean).join("。"))}（<a href="${esc(l.source)}">公式のページ</a>で${esc(l.checked.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日"))}に確かめました）</p>`).join("\n") +
			(open.length
				? `\n<p>電話番号と、かけられる日や時間は、公式のページにのっています。年末年始にお休みするところもあります。</p>
<p class="calls">${open.filter(l => l.page).map(l => `<a class="btn" href="${esc(l.page)}" rel="noreferrer">${esc(l.name)}（公式）</a>`).join("")}</p>
<p>${open.filter(l => !l.page).map(l => `「${esc(l.name)}」という電話の相談もあります。名前で調べてください。`).join("")}調べにくいときは、保健室や担任の先生に「相談できる電話を教えて」と聞いてください。</p>`
				: "")
		);
	},
	list: a => `<ul>\n${a.map(x => `<li>${x}</li>`).join("\n")}\n</ul>`
};
if (!site.operator.trim() || !site.contact.trim()) warn.push("site.config.json: operator or contact is empty, the pages say 「運営者の名前と連絡先は準備中です」");
if (!site.serverPlace.trim()) warn.push("site.config.json: serverPlace is empty, the page \"privacy\" says that the country of the server is being checked");

/* ---------- the common look: the colours, sizes, drawings and buttons of the app, by day and (on a device with dark colours) in the evening ---------- */
const block = head => {
		const i = app.indexOf(head);
		if (i < 0) throw new Error(`index.html has no ${head}`);
		return app.slice(i, app.indexOf("}\n", i));
	},
	evening = block("\n:root[data-night]{"),
	inBlock = (t, n) => t.match(new RegExp(`\\n\\s*${n}:([^;}]+)(?:;|$)`))?.[1],
	token = n => {
		const v = inBlock(app, n);
		if (!v) throw new Error(`index.html has no ${n}`);
		return v;
	};
/* the drawing at the head of a page: every colour stands once in the rules, the drawing only names it (a third smaller) */
const shade = new Map(),
	scene = kind =>
		sceneSVG(kind).replace(/(fill|stroke)="var\(--sc-([a-z0-9]+)\)"(?: (stroke)="var\(--sc-\2\)")?/g, (_, how, n, both) => {
			const k = (both ? "b" : how[0]) + "-" + n;
			shade.set(k, `.${k}{${how}:var(--sc-${n})${both ? `;stroke:var(--sc-${n})` : ""}}`);
			return `class="${k}"`;
		}),
	icon = n => {
		if (!ICONS[n]) throw new Error(`js/icons.js has no "${n}"`);
		return `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true">${ICONS[n]}</svg>`;
	};
const RULES = `*{box-sizing:border-box}
html{color-scheme:light dark;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:var(--fw-text) var(--fs-3)/var(--lh-story) "FF Maru","Hiragino Maru Gothic ProN","Yu Gothic UI","Noto Sans JP",sans-serif;overflow-wrap:anywhere;letter-spacing:var(--ls-text);line-break:strict}
a{color:var(--wax);text-underline-offset:3px}
:focus-visible{outline:3px solid var(--lamp2);outline-offset:3px;border-radius:var(--r-s)}
.ic{flex:none;width:var(--pic-m);height:var(--pic-m)}
.head{position:relative;height:calc(var(--row2) + var(--head) + var(--space-5) + env(safe-area-inset-top,0px));padding-top:env(safe-area-inset-top,0px);overflow:hidden;background:linear-gradient(var(--sc-sky1),var(--sc-sky2))}
.scene-art{position:absolute;left:0;bottom:0;display:block;width:100%;height:var(--head)}
.top,main,footer{width:min(100% - 2*var(--space-3),46rem);margin-inline:auto}
.top{position:relative;display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);padding:var(--space-3) 0}
.name{display:flex;align-items:center;gap:var(--space-2);min-height:var(--hit);font-size:var(--fs-4);font-weight:var(--fw-title);color:var(--ink);text-decoration:none}
.name img{border-radius:var(--r-s)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:var(--hit);padding:var(--space-1) var(--space-4);border:2px solid var(--edge);border-radius:var(--r-m);background:var(--card);box-shadow:0 3px 0 var(--ledge);color:var(--ink);font-size:var(--fs-3);font-weight:var(--fw-strong);line-height:var(--lh-tight);text-decoration:none}
.btn .ic{width:var(--pic-s);height:var(--pic-s)}
.btn:active{transform:translateY(3px);box-shadow:none}
.btn.main{min-height:var(--hit-l);padding-inline:var(--space-5);border:0;background:var(--shine) var(--lamp);box-shadow:0 4px 0 var(--lamp-ledge);color:var(--on-lamp);font-size:var(--fs-4)}
.btn.main svg{width:var(--pic-s);height:var(--pic-s);fill:var(--sun)}
main{position:relative;margin-top:calc(-1*var(--space-5))}
.sec{margin:0 0 var(--space-4);padding:var(--space-4) var(--space-4) var(--space-5);border:2px solid var(--edge);border-radius:var(--r-l);background:var(--card);box-shadow:var(--sh-1)}
h1,h2,h3{line-height:var(--lh-tight);text-wrap:balance;word-break:auto-phrase}
h1{display:flex;align-items:center;gap:var(--space-3);margin:var(--space-1) 0 var(--space-3);font-size:var(--fs-6);font-weight:var(--fw-title)}
h1 .ic{width:var(--pic-l);height:var(--pic-l)}
h2{margin:var(--space-1) 0 var(--space-3);font-size:var(--fs-5);font-weight:var(--fw-title);scroll-margin-top:var(--space-5)}
h3{margin:var(--space-5) 0 var(--space-1);font-size:var(--fs-4);font-weight:var(--fw-strong)}
p{margin:var(--space-2) 0}
p,li,figcaption,dd{text-wrap:pretty;word-break:auto-phrase}
.sec>:last-child,.sec>:last-child>:last-child{margin-bottom:0}
p:has(>.main){margin:var(--space-4) 0}
ul,ol{margin:var(--space-3) 0;padding:0;list-style:none}
li{position:relative;margin:var(--space-2) 0;padding-left:var(--space-5)}
ul>li::before{content:"";position:absolute;left:var(--space-1);top:calc(1em*var(--lh-story)/2);width:10px;height:10px;margin-top:-5px;border-radius:50%;background:var(--sun)}
li li{margin:var(--space-1) 0}
ol{counter-reset:n}
ol>li{padding-left:calc(var(--space-6) + var(--space-2));min-height:var(--space-6);counter-increment:n}
ol>li::before{content:counter(n);position:absolute;left:0;top:0;width:var(--space-6);height:var(--space-6);border-radius:50%;background:var(--lamp);color:var(--on-lamp);font-weight:var(--fw-title);line-height:var(--space-6);letter-spacing:0;text-align:center}
.open{font-weight:var(--fw-strong)}
.calls{display:flex;flex-wrap:wrap;gap:var(--space-3);margin:var(--space-4) 0}
figure{margin:var(--space-5) 0}
figure img{display:block;width:100%;height:auto;border-radius:var(--r-m)}
figure .tall{width:min(100%,22rem)}
figcaption{margin-top:var(--space-2);font-size:var(--fs-2);line-height:var(--lh-body);color:var(--soft)}
table{width:100%;margin:var(--space-4) 0;border-collapse:collapse;font-size:var(--fs-3);line-height:var(--lh-small);font-variant-numeric:tabular-nums}
caption{padding-bottom:var(--space-2);text-align:left;font-size:var(--fs-4);font-weight:var(--fw-strong)}
th,td{padding:var(--space-3) var(--space-2);border-bottom:1.5px solid var(--line);text-align:left;font-weight:var(--fw-text)}
thead th{padding-block:var(--space-2);border:0;background:var(--card2);font-size:var(--fs-2);font-weight:var(--fw-strong);color:var(--soft)}
thead th:first-child{border-radius:var(--r-s) 0 0 var(--r-s)}
thead th:last-child{border-radius:0 var(--r-s) var(--r-s) 0}
tbody tr:last-child>*{border-bottom:0}
tbody th{word-break:auto-phrase}
td{white-space:nowrap}
.rest>*{color:var(--soft)}
dl{display:grid;grid-template-columns:auto 1fr;gap:var(--space-1) var(--space-4);margin:var(--space-3) 0;padding:var(--space-3);border-radius:var(--r-m);background:var(--card2);line-height:var(--lh-body)}
dt{color:var(--soft);font-weight:var(--fw-strong)}
dd{margin:0}
footer{padding:var(--space-4) 0 var(--space-7);color:var(--soft)}
footer nav{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:var(--space-2);margin-bottom:var(--space-5)}
footer nav a{display:flex;align-items:center;gap:var(--space-3);min-height:var(--hit-l);padding:var(--space-1) var(--space-3);border:2px solid var(--edge);border-radius:var(--r-m);background:var(--card);color:var(--ink);font-weight:var(--fw-strong);line-height:var(--lh-tight);text-decoration:none}
footer nav [aria-current]{border-color:var(--pick-edge);background:var(--pick);color:var(--pick-ink)}
@media (hover:hover){.btn.main:hover{filter:brightness(1.05)}.btn:not(.main):hover,footer nav a:not([aria-current]):hover{background:var(--card2)}}
@media (max-width:480px){th,td{padding-inline:var(--space-1)}}
@media (max-width:359px){h1 .ic{display:none}}
@media (min-width:640px){.head{--head:132px}.sec{padding:var(--space-5) var(--space-6) var(--space-6)}h1{font-size:var(--fs-7)}h2{font-size:var(--fs-6)}}
@media print{body{background:none}.head{height:auto;background:none}.scene-art,.top .btn,footer nav{display:none}main{margin-top:0;width:100%}.sec{border:0;box-shadow:none;padding:0}h2,h3{break-after:avoid}figure,table{break-inside:avoid}}`;
/* the first bytes of the page: the tokens that this page really uses, and those of them that are different in the evening */
const styleOf = (html, more) => {
	const used = [...new Set([...html.matchAll(/class="([fsb]-[a-z0-9]+)"/g)].map(m => m[1]))].map(k => shade.get(k)).join("\n"),
		rules = RULES + "\n" + used + (more ? "\n" + more : ""),
		names = [...new Set(rules.match(/--[a-z0-9-]+/g))]
			.filter(n => n !== "--head")
			.flatMap(n => [n, ...(token(n).match(/--[a-z0-9-]+/g) || [])])
			.filter((n, i, a) => a.indexOf(n) === i),
		night = names.filter(n => inBlock(evening, n));
	return `:root{--head:104px;${names.map(n => `${n}:${token(n)}`).join(";")}}
@media screen and (prefers-color-scheme:dark){:root{${night.map(n => `${n}:${inBlock(evening, n)}`).join(";")}}}\n${rules}`;
};

const pages = [];
for (const f of fs.readdirSync(path.join(TOOLS, "pages")).filter(f => f.endsWith(".mjs")))
	pages.push({dir: f.slice(0, -4), file: f, ...(await import(pathToFileURL(path.join(TOOLS, "pages", f))))});
pages.sort((a, b) => a.order - b.order);

const address = f => new URL(f, site.base).href;
const day = site.updated.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");
const foot = (p, up, timer) =>
	pages
		.filter(q => !q.bare && !!q.timer === timer)
		.map(q => (q === p ? `<a aria-current="page">${icon(q.pic)}${esc(q.title)}</a>` : `<a href="${up}${q.dir}/">${icon(q.pic)}${esc(q.title)}</a>`))
		.join("");
/* the three files with the most used letters stand in the app's own rules, ff-maru.css holds the rest: without them a page mixes two kinds of letters */
const letters = [...new Set(app.match(/@font-face\{[^}]+ff-maru-\d+-a\.woff2[^}]+\}/g))].map(r => r.replace(/\s*\n\s*/g, ""));
if (letters.length !== 3) bad.push("the app does not name its three main letter files any more (js/app/app.css)");
/* every part of a page that begins with an <h2> is a card of its own, like in the app; what stands before the first one lies in the card with the title */
const cards = html =>
	html
		.trim()
		.split(/\n(?=<h2)/)
		.map(t => `<section class="sec">\n${t.trim()}\n</section>`)
		.join("\n");
const print = p => {
	const up = "../".repeat(p.dir.split("/").length),
		text = p.body(c).trim().replaceAll("{up}", up);
	if (!p.bare && !SCENES.includes(p.scene)) throw new Error(`tools/pages/${p.file}: js/scene.js has no "${p.scene}"`);
	const body = `<header class="head">${p.bare ? "" : scene(p.scene)}<div class="top"><a class="name" href="${up}"><img src="${up}assets/icon-48.png" width="32" height="32" alt="">Focusfamily</a>${p.bare ? `<a class="btn" href="../">戻る</a>` : `<a class="btn" href="${up}">町に戻る</a>`}</div></header>
<main>
${p.bare ? `<section class="sec">\n${text}\n</section>` : cards(`<h1>${icon(p.pic)}<span>${esc(p.title)}</span></h1>\n<p class="lead">${p.lead}</p>\n${text}`)}
</main>
<footer>
<nav aria-label="ほかのページ">${foot(p, up, false)}</nav>
<nav aria-label="試験のタイマー">${foot(p, up, true)}</nav>
<p>最後に直した日：${esc(day)}</p>
</footer>`;
	return `<!DOCTYPE html>
<!-- written by tools/pages.mjs from tools/pages/${p.file}: change it there -->
<html lang="ja">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.head || p.title)}｜Focusfamily</title>
<meta name="description" content="${esc(p.about)}">
${
	p.bare
		? '<meta name="robots" content="noindex">'
		: `<meta property="og:type" content="article"><meta property="og:site_name" content="Focusfamily"><meta property="og:locale" content="ja_JP"><meta property="og:title" content="${esc(p.head || p.title)}"><meta property="og:description" content="${esc(p.about)}"><meta property="og:url" content="${esc(address(p.dir + "/"))}"><meta property="og:image" content="${esc(address("assets/og.jpg"))}"><meta name="twitter:card" content="summary_large_image">`
}
<link rel="canonical" href="${esc(address(p.dir + "/"))}">
<link rel="icon" type="image/png" sizes="48x48" href="${up}assets/icon-48.png"><link rel="apple-touch-icon" href="${up}assets/icon-180.png"><meta name="theme-color" content="${token("--sc-sky1")}" media="(prefers-color-scheme:light)"><meta name="theme-color" content="${inBlock(evening, "--sc-sky1")}" media="(prefers-color-scheme:dark)">
<link rel="stylesheet" href="${up}assets/fonts/ff-maru.css">
<style>
${letters.map(r => r.replace("url(", "url(" + up)).join("\n")}
${styleOf(body, p.style)}
</style>
</head>
<body>
${body}
</body>
</html>
`;
};

for (const p of pages) {
	const f = `${p.dir}/index.html`,
		html = print(p),
		size = Buffer.byteLength(html),
		text = html.replace(/<style>[\s\S]*?<\/style>|<[^>]+>/g, " "),
		/* names of the companies that keep the data have no Japanese form */
		latin = [...new Set(text.match(/[A-Za-z][A-Za-z.]+/g) || [])].filter(w => !["Focusfamily", "Supabase", "GitHub", "jsDelivr", "Google", "Fonts", "LINE", "SNS", "URL", "ID", "IP", "QR", "SOS"].includes(w) && !site.contact.includes(w) && !site.base.includes(w) && !site.operator.includes(w));
	if (size > MAX) bad.push(`${f} has ${size} bytes, more than ${MAX}`);
	if (latin.length) bad.push(`${f} shows words that are not Japanese: ${latin.join(", ")}`);
	if (CHECK) {
		if (!has(f) || read(f) !== html) bad.push(`${f} is not up to date: run node pages.mjs`);
	} else {
		fs.mkdirSync(path.join(ROOT, p.dir), {recursive: true});
		fs.writeFileSync(path.join(ROOT, f), html);
	}
	console.log(`${f}  ${(size / 1024).toFixed(1)} KB`);
}
/* the first service worker opens the app at the address of a page when there is no connection: index.html must know every page then */
{
	const m = app.match(/location\.pathname\.match\(\s*\/\\\/\(([^)]+)\)/)?.[1].replaceAll("\\", "").split("|") || [];
	for (const p of pages) if (!m.includes(p.dir)) bad.push(`index.html: the short answer without a connection does not know ${p.dir}/ (search for "offpage")`);
}
for (const p of pages) if (p.until && new Date().toISOString().slice(0, 10) > p.until) warn.push(`${p.dir}/: its dates ended on ${p.until}; read the new ones at the official page and change tools/pages/${p.file}`);

/* ---------- search engines ----------
   robots.txt counts only at the root of a host: under …github.io/focusfamily/ nobody reads it, with an own domain it works. admin.html is not named: it says noindex itself, and that is seen only when it may be read. */
const keep = (f, text) => {
	if (!CHECK) fs.writeFileSync(path.join(ROOT, f), text);
	else if (!has(f) || read(f) !== text) bad.push(`${f} is not up to date: run node pages.mjs`);
};
keep("robots.txt", `User-agent: *\n${["docs", "research_notes", "supabase", "tools"].map(d => `Disallow: ${new URL(d + "/", site.base).pathname}\n`).join("")}\nSitemap: ${address("sitemap.xml")}\n`);
keep(
	"sitemap.xml",
	`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["", ...pages.filter(p => !p.bare).map(p => p.dir + "/")].map(f => `<url><loc>${esc(address(f))}</loc><lastmod>${esc(site.updated)}</lastmod></url>`).join("\n")}\n</urlset>\n`
);
{
	const end = html0.indexOf("</title>"),
		stop = html0.indexOf("<script>", end),
		head = html0.slice(end, stop),
		was = head.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
	if (!was || stop < 0) bad.push("index.html has no canonical address");
	else if (was !== site.base) keep("index.html", html0.slice(0, end) + head.replaceAll(was, esc(site.base)) + html0.slice(stop));
}
/* the page of the operator has a program of its own; its colours, sizes and drawings are the ones of the app, so they are printed here */
{
	const was = read("admin.html"),
		between = (t, a, z, now) => {
			const i = t.indexOf(a),
				k = t.indexOf(z, i);
			if (i < 0 || k < 0) throw new Error(`admin.html has no "${a}"`);
			return t.slice(0, i + a.length) + "\n" + now + t.slice(k);
		},
		css = was.slice(was.indexOf("/* end of tokens */"), was.indexOf("</style>")),
		used = [...new Set([...was.matchAll(/href="#i-([a-z]+)"/g)].map(m => m[1]))],
		head = `<svg hidden aria-hidden="true">${used.map(n => icon(n).replace(/^<svg[^>]*>/, `<symbol id="i-${n}" viewBox="0 0 48 48">`).replace("</svg>", "</symbol>")).join("")}</svg>
<header class="top">${scene("home")}<h1><img src="assets/icon-48.png" width="32" height="32" alt="">Focusfamily 運営</h1></header>
`,
		cls = [...new Set([...head.matchAll(/class="([fsb]-[a-z0-9]+)"/g)].map(m => m[1]))].map(k => shade.get(k)),
		names = [...new Set((css + cls.join("")).match(/var\(--[a-z0-9-]+/g).map(n => n.slice(4)))].filter(n => !["--v", "--h", "--w"].includes(n)).flatMap(n => [n, ...(token(n).match(/--[a-z0-9-]+/g) || [])]).filter((n, i, a) => a.indexOf(n) === i),
		list = (l, get, d) => l.map(n => `${d}${n}:${get(n)}`).join(";\n"),
		night = names.filter(n => inBlock(evening, n)),
		tokens = `:root{\n\tcolor-scheme:light dark;\n${list(names, token, "\t")}}
@media(prefers-color-scheme:dark){\n\t:root{\n${list(night, n => inBlock(evening, n), "\t\t")}}\n}
${cls.map(r => r.replace("{", "{\n\t").replace(";", ";\n\t").replace("}", "\n}")).join("\n")}
`;
	keep("admin.html", between(between(was, "/* tokens: from index.html, by tools/pages.mjs */", "/* end of tokens */", tokens), "<!-- drawings: from js/icons.js and js/scene.js, by tools/pages.mjs -->", "<!-- end of drawings -->", head));
}
for (const w of warn) console.log("warning:", w);
for (const w of bad) console.log("WRONG:", w);
process.exit(bad.length ? 1 : 0);
