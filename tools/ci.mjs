/* All checks with one command. GitHub runs the same two commands for every pull request (.github/workflows/check.yml).
     node ci.mjs fast            everything that needs no browser, about half a minute
     node ci.mjs screens         the real screens in the installed Chrome (CHROME=/path for another one), about 15 minutes
     node ci.mjs fast words db   only the named checks
   One line per check. When one fails: the end of what it said, and what that means, in Japanese for the person who presses Merge.
   On GitHub the table also goes to the summary of the run ($GITHUB_STEP_SUMMARY). Exit 1 when something is red.
   A check that uses a browser gets a second try: a machine that is busy for a moment is not a fault of the app. The table says so.
   After 25 minutes everything stops, so that the table is written before GitHub's own limit (30 minutes) ends the run. */
import fs from "fs";
import path from "path";
import {spawn} from "child_process";
import {fileURLToPath} from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* id, name in the table, what to run, what a red one means for a student; min = minutes it may take */
const CHECKS = {
	fast: [
		["syntax", "プログラムの書きまちがい", ["syntax.mjs"], "このまま公開すると、アプリがひらかなくなります。"],
		["layout", "ファイルの整とんと、安全の印", ["fmt.mjs", "--check"], "安全の印（しるし）が古いままです。このまま公開すると、画面は出てもボタンが動かなくなることがあります。"],
		["words", "画面の言葉", ["dictcheck.mjs"], "画面に、英語や意味のわからない文字が出るところがあります。"],
		["parts", "絵・ファイル・ボタンのつながり", ["refcheck.mjs"], "絵が出なかったり、押しても動かないボタンがあったりします。"],
		["pages", "説明のページ（使い方・保護者・ルールなど）", ["pages.mjs", "--check"], "説明のページの中身が、アプリと合っていません。"],
		["docs", "作業のための説明書", ["docstest.mjs"], "生徒には影響ありません。次に直す人のための説明が古くなっています。"],
		["publish", "公開するファイルの一覧", ["publish.mjs"], "公開してよいか決まっていないファイルがあります。"],
		["version", "版の番号", ["release.mjs", "--check"], "開いたままのアプリに、新しい版のお知らせが正しく出ません。"],
		["vendor", "ほかの人が作った部品", ["vendor.mjs", "check"], "部品が、たしかめた物とちがいます。3Dの町が動かなかったり、安全でなかったりするおそれがあります。"],
		["seats", "席の数と場所", ["seatcheck.mjs"], "アプリとデータベースで席がずれています。2人が同じ席に座ってしまうことがあります。"],
		["db", "データベース（友だち・チャット・安全のきまり）", ["sql-test.mjs"], "友だち・チャット・席・安全のきまりのどれかが、正しく働きません。"],
		["weight", "絵と3Dの重さ", ["budget.mjs", "files"], "読みこみが重くなりすぎます。スマホでひらくのがおそくなります。"]
	],
	screens: [
		["first", "はじめて来た人が、勉強をはじめるまで", ["firstvisit.mjs"], "はじめて来た生徒が、とちゅうで先に進めなくなります。", {min: 10}],
		["all", "全部の画面（スマホとパソコン）", ["check.mjs"], "ひらかない画面、英語、名前のないボタンのどれかがあります。", {min: 10}],
		["timer1", "タイマー1（はじめる・おわる・席を立つ）", ["sessiontest.mjs"], "タイマーをはじめたり、おわったりするところが正しく動きません。", {min: 8, env: {ONLY: "a,b,c,d,e,f,g"}}],
		["timer2", "タイマー2（終わりの音・休けい・本番タイマー）", ["sessiontest.mjs"], "終わりの音、一時停止、本番タイマーのどれかが正しく動きません。勉強した時間が正しく残らないことがあります。", {min: 8, env: {ONLY: "h,i,j,k,l"}}],
		["timer3", "タイマー3（とじたあと・小さい画面）", ["sessiontest.mjs"], "アプリをとじてもどったときや、小さいスマホで、タイマーが正しく動きません。", {min: 8, env: {ONLY: "m,n,o,p,q"}}]
	]
};

const [what, ...only] = process.argv.slice(2),
	list = CHECKS[what]?.filter(c => !only.length || only.includes(c[0]));
if (!list?.length) {
	console.log(`node ci.mjs fast | screens [${Object.values(CHECKS).flat().map(c => c[0]).join(" ")}]`);
	process.exit(2);
}
/* LIGHT: the 3D in its light quality, for machines without a graphics chip */
const env = {LIGHT: "1", ...process.env},
	END = Date.now() + 25 * 60e3,
	left = () => Math.max(0.1, (END - Date.now()) / 60e3);
/* the installed Chrome */
if (what === "screens" && !env.CHROME) {
	env.CHROME = ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/chromium"].find(f => fs.existsSync(f));
}
/* does this machine have a browser that draws 3D? Otherwise every check would be red although the app is fine */
if (what === "screens") {
	let fault = env.CHROME ? "" : "Chrome was not found: set CHROME=/path/to/chrome";
	if (!fault)
		try {
			const {chromium} = await import("playwright-core"),
				b = await chromium.launch({executablePath: env.CHROME}),
				p = await b.newPage(),
				gl = await p.evaluate(() => {
					const g = document.createElement("canvas").getContext("webgl2");
					return g && g.getParameter(g.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL || g.RENDERER);
				});
			console.log(`Chrome ${b.version()}, ${gl || "no 3D"}`);
			if (!gl) fault = "this Chrome cannot draw 3D (no WebGL 2)";
			await b.close();
		} catch (e) {
			fault = e.message.split("\n").filter(l => !/scaling_|<launching>|^\[pid=\d+\]\[err\] #/.test(l)).slice(0, 12).join("\n");
		}
	if (fault) {
		console.log(`だめ    検査に使う Chrome が動きません（アプリのまちがいではありません）\n${fault}`);
		summary("## 画面の検査：🔴 はじめられませんでした\n\n検査に使う Chrome が動きませんでした。アプリのまちがいではありませんが、画面はまだ確かめられていません。\n\n**Merge（マージ）は押さないでください。** Claude に「画面の検査がはじまりません」と伝えて、このページの住所を貼ってください。");
		process.exit(1);
	}
}

/* one check in its own process group, so that a browser it started ends with it */
function run([file, ...args], more, min) {
	return new Promise(done => {
		const p = spawn(process.execPath, [path.join(HERE, file), ...args], {cwd: HERE, env: {...env, ...more}, detached: true, stdio: ["ignore", "pipe", "pipe"]});
		let out = "",
			late = false;
		const stop = () => {
				try {
					process.kill(-p.pid, "SIGKILL");
				} catch (e) {}
			},
			most = Math.min(min, left()),
			timer = setTimeout(() => {
				late = true;
				stop();
			}, most * 60e3);
		current = stop;
		for (const s of [p.stdout, p.stderr]) s.setEncoding("utf8").on("data", d => (out += d));
		p.on("close", code => {
			clearTimeout(timer);
			stop();
			current = null;
			done({ok: code === 0, late, out: out + (late ? `\nstopped after ${most.toFixed(1)} minutes` : "")});
		});
	});
}
let current = null;
for (const s of ["SIGINT", "SIGTERM"])
	process.on(s, () => {
		current?.();
		process.exit(130);
	});

/* the lines that name the fault; without such lines the end of the output */
function told(out) {
	/* without what Chrome itself writes */
	const lines = out.trimEnd().split("\n").filter(l => !/\[pid=\d+\]\[err\]/.test(l)),
		hit = lines.filter(l => /^\s*(WRONG|FAIL|OVER|ERROR)\b|\b(ERR|EN|NONAME) |^\s*static: |Error:|not in the project layout|stopped after|run: node/.test(l));
	return (hit.length ? hit : lines).slice(-30).map(l => l.slice(0, 400));
}
const rows = [],
	time = ms => (ms < 90e3 ? Math.round(ms / 1000) + "秒" : Math.round(ms / 60e3) + "分");
function summary(text) {
	if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + "\n");
}
for (const [id, name, cmd, means, o = {}] of list) {
	const t0 = Date.now();
	let r = await run(cmd, o.env, o.min || 3),
		again = false;
	if (!r.ok && what === "screens" && left() > 5) {
		console.log(`もう一度  ${name}（1回目の結果）\n${told(r.out).map(l => "    " + l).join("\n")}`);
		again = true;
		r = await run(cmd, o.env, o.min || 3);
	}
	/* stopped by the clock and nothing wrong until then: not known, which is not the same as wrong */
	const open = !r.ok && r.late && !told(r.out).some(l => /^\s*(WRONG|FAIL|OVER)/.test(l)),
		say = open ? "時間が足りず、たしかめられませんでした。アプリのまちがいとはかぎりません。" : means;
	rows.push({id, name, means: say, ok: r.ok, again, open});
	console.log(`${r.ok ? "合格    " : open ? "時間切れ" : "だめ    "}${name}  ${time(Date.now() - t0)}${r.ok && again ? "（2回目で合格）" : ""}`);
	if (!r.ok) console.log(`  意味: ${say}\n  command: ${Object.entries(o.env || {}).map(([k, v]) => `${k}=${v} `).join("")}node tools/${cmd.join(" ")}\n${told(r.out).map(l => "    " + l).join("\n")}`);
}
const red = rows.filter(r => !r.ok),
	/* a run on main looks at what the students already have */
	live = process.env.GITHUB_EVENT_NAME === "push",
	title = what === "fast" ? "すばやい検査" : "画面の検査";
console.log(red.length ? `\n${red.length}こ だめでした: ${red.map(r => r.name).join("、")}\nMerge は押さずに、Claude に「検査が赤いです」と伝えてください。` : `\n${rows.length}こ 全部合格`);
summary(
	`## ${title}：${red.length ? (red.every(r => r.open) ? `🟡 ${red.length}こ たしかめられませんでした` : `🔴 ${red.length}こ だめでした`) : "🟢 全部合格"}\n\n` +
		(red.length ? (live ? "**この変更は、もう公開されています。** すぐに Claude に「main の検査が赤いです」と伝えて、このページの住所を貼ってください。" : "**Merge（マージ）は押さないでください。** Claude に「検査が赤いです」と伝えて、このページの住所を貼ってください。いま公開されているアプリは、そのままなので大丈夫です。") + "\n\n" : "この検査では、問題は見つかりませんでした。\n\n") +
		`| 結果 | 調べたこと | 生徒にとっての意味 |\n|---|---|---|\n` +
		rows.map(r => `| ${r.ok ? "🟢 合格" : r.open ? "🟡 時間切れ" : "🔴 だめ"} | ${r.name} | ${r.ok ? (r.again ? "問題ありません（2回目で合格）" : "問題ありません") : r.means} |`).join("\n") +
		"\n"
);
process.exit(red.length ? 1 : 0);
