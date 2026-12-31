/* All checks with one command. GitHub runs the same two commands for every pull request (.github/workflows/check.yml).
     node ci.mjs fast            everything that needs no browser, about half a minute
     node ci.mjs screens         the real screens in the installed Chrome (CHROME=/path for another one), about 20 minutes
     node ci.mjs fast words db   only the named checks (GitHub runs the screens in four parts at the same time: first all full, timer1 timer2 timer3, letters wear flat, and safari)
   One line per check. When one fails: the end of what it said, and what that means, in Japanese for the person who presses Merge.
   On GitHub the table also goes to the summary of the run ($GITHUB_STEP_SUMMARY). Exit 1 when something is red.
   A check that uses a browser gets a second try: a machine that is busy for a moment is not a fault of the app. The table says so.
   A check that cannot look because another one is red (or that ends with exit 3) is not called wrong: it says "not looked at yet".
   The clock (LIMIT) stops everything a little before GitHub's own limit in check.yml, so that the table is always written. */
import fs from "fs";
import path from "path";
import {spawn} from "child_process";
import {fileURLToPath} from "url";
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* minutes for the whole run; check.yml gives each job a few more */
const LIMIT = {fast: 8, screens: 25};
/* id, name in the table, what to run, what a red one means for a student (or a function of what the check said);
   min = minutes it may take, needs = the check that must be green before this one can say anything */
const CHECKS = {
	fast: [
		["syntax", "プログラムの書き間違い", ["syntax.mjs"], "このまま公開すると、アプリがひらかなくなります。"],
		["layout", "ファイルの整とんと、安全の印", ["fmt.mjs", "--check"], out => (/address is old|Error/.test(out) ? "安全の印（しるし）が古いままです。このまま公開すると、画面は出てもボタンが動かなくなることがあります。" : "生徒には影響ありません。プログラムの行の並べ方だけの問題です。"), {needs: "syntax"}],
		["words", "画面の言葉", ["dictcheck.mjs"], "画面のどこかに、英語、意味のわからない文字、前とちがう言葉のどれかが出ることがあります。", {needs: "syntax"}],
		["colours", "色・かげ・画面の幅のきまり", ["csscheck.mjs"], "えらんだ色や夜の画面で、一部の色だけが合わなくなることがあります（白いまま残る、文字が読みにくいなど）。画面の大きさによって、並び方がくずれることもあります。", {needs: "syntax"}],
		["cloth", "服の色が、はだの色に見えないか", ["clothcheck.mjs"], "服を着ていないように見える色が、服にまじっています。", {needs: "syntax"}],
		["parts", "絵・ファイル・ボタンのつながり", ["refcheck.mjs"], "絵が出なかったり、押しても動かないボタンがあったりすることがあります。", {needs: "syntax"}],
		["kept", "変えたことが残るか（設定・予定・いる場所）", ["statecheck.mjs"], "生徒が変えた設定や予定が、次にひらいたときに元に戻ってしまうことがあります。", {needs: "syntax"}],
		["html", "人が書いた言葉の、安全な見せかた", ["htmlcheck.mjs"], "だれかが書いた名前や言葉が、画面の部品として働いてしまうことがあります。画面がくずれたり、安全でなくなったりします。", {needs: "syntax"}],
		["pages", "説明のページ（使い方・保護者・ルールなど）", ["pages.mjs", "--check"], "説明のページの中身が、アプリと合っていません。"],
		["docs", "作業のための説明書", ["docstest.mjs"], "生徒には影響ありません。次に直す人のための説明が古くなっています。"],
		["publish", "公開するファイルの一覧", ["publish.mjs"], "公開してよいか決まっていないファイルがあります。"],
		["version", "版の番号", ["release.mjs", "--check", "number"], "開いたままのアプリに、新しい版のお知らせが正しく出ません。"],
		["vendor", "ほかの人が作った部品", ["vendor.mjs", "check"], "部品が、確かめた物とちがいます。3Dの町が動かなかったり、安全でなかったりするおそれがあります。"],
		["worker", "電波がないときにひらく部品", ["workertest.mjs"], "電波がない所や、新しい版を出したあとに、アプリがひらかなくなることがあります。", {needs: "syntax"}],
		["seats", "席の数と場所", ["seatcheck.mjs"], "アプリとデータベースで席がずれています。2人が同じ席に座ってしまうことがあります。", {needs: "syntax"}],
		["door", "「見せない」にした家が、かならず閉じるか", ["doortest.mjs"], "「見せない」にした家や、ロックした家が、友だちに見えたままになることがあります。", {needs: "syntax"}],
		["tabs", "集中の記録が、かならず1回だけ残るか", ["tabstest.mjs"], "アプリを2つひらいたときや、いちど閉じたときに、勉強した時間が消えたり、2回記録されたりすることがあります。", {needs: "syntax"}],
		["db", "データベース（友だち・チャット・安全のきまり）", ["sql-test.mjs"], "友だち・チャット・席・安全のきまりのどれかが、正しく働きません。"],
		["weight", "絵と3Dの重さ", ["budget.mjs", "files"], "読みこみが重くなりすぎます。スマホで開くのがおそくなります。"]
	],
	screens: [
		["first", "はじめて来た人が、勉強をはじめるまで", ["firstvisit.mjs"], "はじめて来た生徒が、とちゅうで先に進めなくなります。", {min: 10}],
		["all", "全部の画面（スマホとパソコン）", ["check.mjs"], "ひらかない画面、英語、名前のないボタンのどれかがあります。", {min: 10}],
		["letters", "文字のきせかえと時計の数字", ["letterstest.mjs"], "えらんだ文字が出なかったり、ボタンの言葉が切れたりすることがあります。", {min: 8}],
		["wear", "服と顔（えらぶ・ためす・元に戻る）", ["weartest.mjs"], "えらんだ服や色が変わったり、ためしただけの服がそのまま残ったりすることがあります。", {min: 8}],
		["flat", "立体（3D）が出ない端末", ["flattest.mjs"], "立体が出ないスマホやパソコンの生徒が、席に座れなかったり、残り時間が見えなかったりします。", {min: 5}],
		["safari", "iPhoneの画面（Safariと同じ部品で）", ["check.mjs"], "iPhone の生徒の画面に、ひらかない画面、英語、名前のないボタンのどれかがあります。", {min: 10, env: {ENGINE: "webkit", DEV: "phone"}}],
		["full", "きれいな画質の3D（町・図書館・カフェ）", ["hqtest.mjs"], "多くの生徒の画面で、3Dの町や部屋が出なくなることがあります。", {min: 6}],
		["timer1", "タイマー1（はじめる・終わる・席を立つ）", ["sessiontest.mjs"], "タイマーをはじめたり、終わったりするところが正しく動きません。", {min: 8, env: {ONLY: "a,b,c,d,e,f,g"}}],
		["timer2", "タイマー2（終わりの音・休けい・本番タイマー）", ["sessiontest.mjs"], "終わりの音、一時停止、本番タイマーのどれかが正しく動きません。勉強した時間が正しく残らないことがあります。", {min: 8, env: {ONLY: "h,i,j,k,l"}}],
		["timer3", "タイマー3（とじたあと・小さい画面）", ["sessiontest.mjs"], "アプリを閉じて戻ったときや、小さいスマホで、タイマーが正しく動きません。", {min: 8, env: {ONLY: "m,n,o,p,q"}}]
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
	END = Date.now() + LIMIT[what] * 60e3,
	left = () => Math.max(0.1, (END - Date.now()) / 60e3),
	/* a run on main looks at what the students already have */
	live = process.env.GITHUB_REF === "refs/heads/main",
	title = what === "fast" ? "すばやい検査" : list.every(c => c[0].startsWith("timer")) ? "タイマーの検査" : list.every(c => c[0] === "safari") ? "iPhoneの画面の検査" : "画面の検査";
/* what the person who presses Merge does now */
const todo = say => (live ? `**この変更は、もう公開されています。** すぐに Claude に「main の${say}」と伝えて、このページの住所を貼ってください。` : `**Merge（マージ）は押さないでください。** Claude に「${say}」と伝えて、このページの住所を貼ってください。いま公開されているアプリは、そのままなので大丈夫です。`);
/* Safari's engine is only on machines where it has been put (tools/lib/webkit.mjs). Who does not name the check goes on without it */
const safari = o => o.env?.ENGINE === "webkit",
	gap = list.some(c => safari(c[4] || {})) ? (await import("./lib/webkit.mjs")).missing() : "";
if (gap && only.length) {
	console.log(`だめ    Safari と同じ部品がありません（アプリの間違いではありません）\n${gap} is missing, see tools/lib/webkit.mjs`);
	summary(`## ${title}：🔴 はじめられませんでした\n\nSafari と同じ部品が用意できませんでした。アプリの間違いではありませんが、iPhone の画面はまだ確かめられていません。\n\n${todo(title + "がはじまりません")}`);
	process.exit(1);
}
/* the installed Chrome */
const chrome = what === "screens" && list.some(c => !safari(c[4] || {}));
if (chrome && !env.CHROME) {
	env.CHROME = ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/chromium"].find(f => fs.existsSync(f));
}
/* does this machine have a browser that draws 3D? Otherwise every check would be red although the app is fine */
if (chrome) {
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
		console.log(`だめ    検査に使う Chrome が動きません（アプリの間違いではありません）\n${fault}`);
		summary(`## ${title}：🔴 はじめられませんでした\n\n検査に使う Chrome が動きませんでした。アプリの間違いではありませんが、画面はまだ確かめられていません。\n\n${todo(title + "がはじまりません")}`);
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
			done({ok: code === 0, blind: code === 3, late, out: out + (late ? `\nstopped after ${most.toFixed(1)} minutes` : "")});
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
	/* without what Chrome itself writes, and without the packed lines of a library */
	const lines = out.trimEnd().split("\n").filter(l => !/\[pid=\d+\]\[err\]/.test(l) && l.length < 2000),
		hit = lines.filter(l => /^\s*(WRONG|FAIL|OVER|ERROR|could not look)\b|\b(ERR|EN|NONAME) |^\s*static: |Error:|not in the project layout|address is old|stopped after|run: node/.test(l));
	return (hit.length ? hit : lines).slice(-30).map(l => l.slice(0, 400));
}
const rows = [],
	time = ms => (ms < 90e3 ? Math.round(ms / 1000) + "秒" : Math.round(ms / 60e3) + "分");
function summary(text) {
	if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + "\n");
}
for (const [id, name, cmd, means, o = {}] of list) {
	const t0 = Date.now(),
		first = rows.find(r => r.id === o.needs && !r.ok),
		absent = gap && safari(o),
		later = why => {
			rows.push({id, name, means: "赤いところを直したあとで調べます", skip: true});
			console.log(`まだ    ${name}\n  ${why}`);
		};
	if (first || absent) {
		later(first ? `waits for: ${first.id}` : `${gap} is not on this machine, see tools/lib/webkit.mjs`);
		continue;
	}
	let r = await run(cmd, o.env, o.min || 3),
		again = false;
	if (!r.ok && what === "screens" && left() > 5) {
		console.log(`もう一度  ${name}（1回目の結果）\n${told(r.out).map(l => "    " + l).join("\n")}`);
		again = true;
		r = await run(cmd, o.env, o.min || 3);
	}
	if (r.blind) {
		later(told(r.out).join("\n  "));
		continue;
	}
	/* stopped by the clock and nothing wrong until then: not known, which is not the same as wrong */
	const open = !r.ok && r.late && !told(r.out).some(l => /^\s*(WRONG|FAIL|OVER)/.test(l)),
		say = open ? "時間が足りず、確かめられませんでした。アプリの間違いとはかぎりません。" : typeof means === "function" ? means(r.out) : means;
	rows.push({id, name, means: say, ok: r.ok, again, open});
	console.log(`${r.ok ? "合格    " : open ? "時間切れ" : "だめ    "}${name}  ${time(Date.now() - t0)}${r.ok && again ? "（2回目で合格）" : ""}`);
	if (!r.ok) console.log(`  意味: ${say}\n  command: ${Object.entries(o.env || {}).map(([k, v]) => `${k}=${v} `).join("")}node tools/${cmd.join(" ")}\n${told(r.out).map(l => "    " + l).join("\n")}`);
}
const red = rows.filter(r => !r.ok && !r.skip),
	/* never "all green" when something was not looked at */
	skip = rows.filter(r => r.skip),
	ok = !red.length && !skip.length;
console.log(ok ? `\n${rows.length}こ 全部合格` : `\n${red.length}こ だめでした: ${red.map(r => r.name).join("、")}${skip.length ? `（ほかに ${skip.length}こ、まだ見ていません）` : ""}\n${todo("検査が赤いです").replaceAll("**", "")}`);
summary(
	`## ${title}：${!ok ? (red.every(r => r.open) ? `🟡 ${red.length + skip.length}こ 確かめられませんでした` : `🔴 ${red.length}こ だめでした`) : "🟢 全部合格"}\n\n` +
		(ok ? "この検査では、問題は見つかりませんでした。" : todo("検査が赤いです")) + "\n\n" +
		`| 結果 | 調べたこと | 生徒にとっての意味 |\n|---|---|---|\n` +
		rows.map(r => `| ${r.ok ? "🟢 合格" : r.skip ? "⚪ まだ見ていません" : r.open ? "🟡 時間切れ" : "🔴 だめ"} | ${r.name} | ${r.ok ? (r.again ? "問題ありません（2回目で合格）" : "問題ありません") : r.means} |`).join("\n") +
		"\n" +
		(rows.some(r => /^(all|full)$/.test(r.id)) ? "\nボタンや言葉は、軽い画質で見ています。きれいな画質で見るのは、町・図書館・カフェの3つです。\n" : "")
);
process.exit(ok ? 0 : 1);
