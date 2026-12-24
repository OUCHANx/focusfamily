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
   The exam timetables on the pages are the ones of the app: they are read from examBlocks and OWN_DEF in index.html.
   It also writes robots.txt and sitemap.xml and puts the address from site.config.json into the head of index.html, so a new address needs one change here only.
   The pictures (assets/pages/*.webp) are made by pageshots.mjs. Phone lines come from pages/helplines.json: a number appears only when somebody has read it at the official page, until then the link to that page.
   What a page says about data is tied to the code: the outside servers and the names of the usage events are read from index.html and js/.
   A new outside server stops this tool until OUTSIDE has a sentence about it, a new event name gives a warning until EVENTS has one. */
import fs from "fs";
import path from "path";
import {fileURLToPath, pathToFileURL} from "url";
import {qrSVG} from "../js/qr.js";

const TOOLS = path.dirname(fileURLToPath(import.meta.url)),
	ROOT = path.resolve(TOOLS, ".."),
	CHECK = process.argv.includes("--check"),
	MAX = 60 * 1024;
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8"),
	has = f => fs.existsSync(path.join(ROOT, f));
const site = JSON.parse(read("site.config.json")),
	app = read("index.html"),
	code = [app, ...fs.readdirSync(path.join(ROOT, "js")).filter(f => f.endsWith(".js")).map(f => read("js/" + f))].join("\n");
const warn = [],
	bad = [];

export const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);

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
${ctDay(day).map(r => `<tr><th scope="row">${esc(r[0])}</th><td>${hm(r[1])}〜${hm(r[2])}</td><td>${r[3]}分</td></tr>`).join("\n")}
</tbody></table>`,
	ownTable: (kind, says) =>
		`<table><caption>${says}</caption><thead><tr><th scope="col">順番</th><th scope="col">長さ</th></tr></thead><tbody>
${OWN_DEF[kind].rows.map(r => `<tr><th scope="row">${esc(r.s)}</th><td>${r.min}分</td></tr>`).join(`\n<tr class="rest"><th scope="row">休憩</th><td>${OWN_DEF[kind].brk}分</td></tr>\n`)}
</tbody></table>`,
	/* the button that opens the app at this timetable */
	go: kind => `<p><a class="btn main" href="../?go=exam-${kind}">このタイマーを開く</a></p>
<p>無料です。登録もダウンロードもいりません。はじめての人は、先にキャラクターを作ります。</p>`,
	pic: (name, alt, says, cls = "") => {
		const f = `assets/pages/${name}.webp`,
			b = has(f) && fs.readFileSync(path.join(ROOT, f));
		if (!b) throw new Error(`${f} is missing: node pageshots.mjs`);
		/* the size stands in the first bytes of a lossy WebP file */
		return `<figure><img${cls && ` class="${cls}"`} src="{up}${f}" width="${b.readUInt16LE(26) & 0x3fff}" height="${b.readUInt16LE(28) & 0x3fff}" alt="${esc(alt)}" loading="lazy"><figcaption>${says}</figcaption></figure>`;
	},
	/* phone lines: a number is shown only when somebody has read it on the official page */
	lines: () => {
		const all = JSON.parse(read("tools/pages/helplines.json")).lines,
			sure = all.filter(l => l.number && l.source && l.checked),
			open = all.filter(l => !sure.includes(l));
		if (open.length) warn.push(`tools/pages/helplines.json: no checked number for ${open.map(l => l.name).join(", ")}; the page "help" shows only the names and the links to the official pages`);
		return (
			sure.map(l => `<p><b>${esc(l.name)}：<a href="tel:${l.number.replace(/[^0-9+]/g, "")}">${esc(l.number)}</a></b><br>${esc([l.who, l.hours].filter(Boolean).join("。"))}（<a href="${esc(l.source)}">公式のページ</a>で${l.checked.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日")}に確かめました）</p>`).join("\n") +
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

/* ---------- the common look: the colours and sizes of the app ---------- */
const token = n => {
	const m = app.match(new RegExp(`\\n\\s*${n}:([^;]+);`));
	if (!m) throw new Error(`index.html has no ${n}`);
	return m[1];
};
const RULES = `*{box-sizing:border-box}
html{color-scheme:light;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:var(--fw-text) var(--fs-3)/1.8 "FF Maru","Hiragino Maru Gothic ProN","Yu Gothic UI","Noto Sans JP",sans-serif;overflow-wrap:anywhere;letter-spacing:var(--ls-text);line-break:strict}
a{color:var(--wax);text-underline-offset:3px}
:focus-visible{outline:3px solid var(--lamp-deep);outline-offset:2px;border-radius:var(--r-s)}
.top,main,footer{width:min(100% - 2*var(--space-3),44rem);margin-inline:auto}
.top{display:flex;align-items:center;justify-content:space-between;gap:var(--space-3);padding:var(--space-3) 0}
.name{display:flex;align-items:center;gap:var(--space-2);min-height:var(--hit);font-weight:var(--fw-title);color:var(--ink);text-decoration:none}
.name img{border-radius:var(--r-s)}
.btn{display:inline-flex;align-items:center;min-height:var(--hit);padding:0 var(--space-4);border:2px solid var(--edge);border-radius:var(--r-m);background:var(--card);box-shadow:0 3px 0 var(--ledge);color:var(--ink);font-size:var(--fs-3);font-weight:var(--fw-strong);text-decoration:none}
.btn:active{transform:translateY(3px);box-shadow:none}
main{background:var(--card);border:2px solid var(--edge);border-radius:var(--r-l);box-shadow:var(--sh-1);padding:var(--space-5) var(--space-4) var(--space-6)}
h1,h2,h3{line-height:1.35;text-wrap:balance;word-break:auto-phrase}
h1{margin:0;font-size:var(--fs-6);font-weight:var(--fw-title)}
h2{margin:var(--space-6) 0 var(--space-2);padding-top:var(--space-5);border-top:2px solid var(--line);font-size:var(--fs-5);font-weight:var(--fw-title)}
h3{margin:var(--space-5) 0 var(--space-1);font-size:var(--fs-4);font-weight:var(--fw-strong)}
p{margin:var(--space-2) 0;text-wrap:pretty}
ul,ol{margin:var(--space-2) 0;padding-left:1.3em}
ol{padding-left:1.6em}
li{margin:var(--space-1) 0}
li::marker{color:var(--lamp-deep)}
.lead{margin-bottom:var(--space-4)}
.open{font-weight:var(--fw-strong)}
.calls{display:flex;flex-wrap:wrap;gap:var(--space-3)}
.main{background:var(--lamp);border-color:var(--lamp-ledge);box-shadow:0 3px 0 var(--lamp-ledge);color:var(--on-lamp)}
figure{margin:var(--space-5) 0}
figure img{display:block;width:100%;height:auto;border-radius:var(--r-m)}
figure .tall{width:min(100%,22rem)}
figcaption{margin-top:var(--space-2);font-size:var(--fs-2);color:var(--soft)}
table{width:100%;margin:var(--space-4) 0;border-collapse:collapse;font-size:var(--fs-3);font-variant-numeric:tabular-nums}
caption{padding-bottom:var(--space-2);text-align:left;font-size:var(--fs-4);font-weight:var(--fw-strong)}
th,td{padding:var(--space-2) var(--space-2) var(--space-2) 0;border-bottom:1px solid var(--line);text-align:left;font-weight:var(--fw-text)}
thead th{font-size:var(--fs-2);color:var(--soft)}
tbody th{word-break:auto-phrase}
td{white-space:nowrap}
.rest *{color:var(--soft)}
dl{display:grid;grid-template-columns:auto 1fr;gap:var(--space-1) var(--space-4);margin:var(--space-2) 0;font-size:var(--fs-3)}
dt{color:var(--soft)}
dd{margin:0}
footer{padding:var(--space-5) 0 var(--space-7);font-size:var(--fs-3);color:var(--soft)}
footer nav{display:flex;flex-wrap:wrap;gap:0 var(--space-5)}
footer nav a{display:inline-flex;align-items:center;min-height:var(--hit)}
footer nav [aria-current]{color:var(--ink);font-weight:var(--fw-strong);text-decoration:none}
@media (min-width:640px){main{padding:var(--space-6) var(--space-7) var(--space-7)}h1{font-size:var(--fs-7)}}
@media print{body{background:none}.top .btn,footer nav{display:none}main{border:0;box-shadow:none;padding:0;width:100%}h2,h3{break-after:avoid}}`;
const STYLE = `:root{${[...new Set(RULES.match(/--[a-z0-9-]+/g))]
	.flatMap(n => [n, ...(token(n).match(/--[a-z0-9-]+/g) || [])])
	.filter((n, i, a) => a.indexOf(n) === i)
	.map(n => `${n}:${token(n)}`)
	.join(";")}}\n${RULES}`;

const pages = [];
for (const f of fs.readdirSync(path.join(TOOLS, "pages")).filter(f => f.endsWith(".mjs")))
	pages.push({dir: f.slice(0, -4), file: f, ...(await import(pathToFileURL(path.join(TOOLS, "pages", f))))});
pages.sort((a, b) => a.order - b.order);

const address = f => new URL(f, site.base).href;
const day = site.updated.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");
const foot = (p, up, timer) =>
	pages
		.filter(q => !q.bare && !!q.timer === timer)
		.map(q => (q === p ? `<a aria-current="page">${esc(q.title)}</a>` : `<a href="${up}${q.dir}/">${esc(q.title)}</a>`))
		.join("");
/* the three files with the most used letters stand in the app's own page, ff-maru.css holds the rest: without them a page mixes two kinds of letters */
const letters = (read("index.html").match(/@font-face\{[^}]+ff-maru-\d+-a\.woff2[^}]+\}/g) || []).map(r => r.replace(/\s*\n\s*/g, ""));
if (letters.length !== 3) bad.push("index.html does not name its three main letter files any more");
const print = p => {
	const up = "../".repeat(p.dir.split("/").length);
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
<link rel="icon" type="image/png" sizes="48x48" href="${up}assets/icon-48.png"><link rel="apple-touch-icon" href="${up}assets/icon-180.png"><meta name="theme-color" content="${token("--bg")}">
<link rel="stylesheet" href="${up}assets/fonts/ff-maru.css">
<style>
${letters.map(r => r.replace("url(", "url(" + up)).join("\n")}
${STYLE}${p.style ? "\n" + p.style : ""}
</style>
</head>
<body>
<header class="top"><a class="name" href="${up}"><img src="${up}assets/icon-48.png" width="32" height="32" alt="">Focusfamily</a>${p.bare ? `<a class="btn" href="../">戻る</a>` : `<a class="btn" href="${up}">町に戻る</a>`}</header>
<main>
${p.bare ? "" : `<h1>${esc(p.title)}</h1>\n<p class="lead">${p.lead}</p>\n`}${p.body(c).trim().replaceAll("{up}", up)}
</main>
<footer>
<nav aria-label="ほかのページ">${foot(p, up, false)}</nav>
<nav aria-label="試験のタイマー">${foot(p, up, true)}</nav>
<p>最後に直した日：${day}</p>
</footer>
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
	`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["", ...pages.filter(p => !p.bare).map(p => p.dir + "/")].map(f => `<url><loc>${esc(address(f))}</loc><lastmod>${site.updated}</lastmod></url>`).join("\n")}\n</urlset>\n`
);
{
	const end = app.indexOf("</title>"),
		stop = app.indexOf("<style>\n/*"),
		head = app.slice(end, stop),
		was = head.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
	if (!was || stop < 0) bad.push("index.html has no canonical address");
	else if (was !== site.base) keep("index.html", app.slice(0, end) + head.replaceAll(was, site.base) + app.slice(stop));
}
for (const w of warn) console.log("warning:", w);
for (const w of bad) console.log("WRONG:", w);
process.exit(bad.length ? 1 : 0);
