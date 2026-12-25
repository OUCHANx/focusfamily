/* Deleting the own data, where it could go wrong: node wipetest.mjs [full,hold,win,late,moved,off]
   Real pages against the stand-in server (roomlab.mjs), without the 3D picture. The sheet itself and its sentences are tested in movetest.mjs and in "visittest.mjs lost", its days by chance in doortest.mjs.
   full   the storage of the browser is full: the student keeps the account, 1 deletes the right one, 2 deletes everything
   hold   a key that is held down is one press, and so is a double tap, also on a phone that is busy just then
   win    other windows of the same browser: one with the same sheet open, one that nobody has looked at yet
   late   the app is closed before the server has answered: opened again it says what is true, and nobody signs up again without being asked
   moved  the account lives on a new phone already
   off    2 is called off: friends can come in again */
const PARTS = (process.argv[2] || "full,hold,win,late,moved,off").split(",");
process.argv[2] = "16";
const {ok, user, online, until, over, ghost, said, API, W} = await import("./roomlab.mjs");
const has = k => PARTS.includes(k),
	at = {seat: -1},
	sql = async q => {
		const r = await (await fetch(API + "/mock/sql", {method: "POST", body: q})).json();
		if (r.message) throw new Error(r.message + ": " + q.slice(0, 120));
		return r;
	},
	calls = async name => (await (await fetch(API + "/mock/calls")).json()).filter(c => c.call === name).length,
	net = mode => fetch(`${API}/mock/net?mode=${mode}`),
	uid = p => p.evaluate(() => __t.Presence.uid),
	there = async u => (await sql(`select count(*)::int as n from profiles where user_id = '${u}'`))[0].n,
	text = (p, s = "#askB") => p.evaluate(s => document.querySelector(s)?.innerText.replace(/\s+/g, " ") ?? "", s),
	/* signed in, and everything a page asks for at its start is there */
	here = async (nick, opt) => {
		const p = await user("127.0.0.1", nick, at, opt);
		await until(() => p.evaluate(() => __t.Presence.online && __t.Friends.ready), 60e3);
		return p;
	},
	sheet = async p => {
		await p.evaluate(() => (location.hash = "#prefs/data"));
		await until(() => p.evaluate(() => !!document.getElementById("b-wipe")?.checkVisibility()), 10e3);
		await p.evaluate(() => document.getElementById("b-wipe").click());
		await until(() => p.evaluate(() => !!document.querySelector("#askD[open] [data-w]")), 10e3);
	},
	twice = async (p, k) => {
		await p.click(`#askB [data-w=${k}]`);
		/* the second press comes from somebody who has read what the button says now */
		await p.waitForSelector("#askB .armed");
		await W(500);
		await p.click(`#askB [data-w=${k}]`);
	},
	/* the part is over: the next one begins with nobody */
	end = async (...pages) => {
		for (const p of pages) await p.context().close();
		await sql("delete from auth.users");
	},
	again = async p => {
		await p.reload();
		await p.waitForFunction(() => window.__t, null, {timeout: 60e3});
	},
	DONE = "サーバーのデータを消しました。",
	/* a friend, so that something hangs on the account */
	friend = async u => {
		const g = (await ghost()).id,
			[x, y] = [u, g].sort();
		await sql(
			`insert into profiles(user_id, name, handle, color) values ('${g}', 'みお', 'palmio', '#4f96e0') on conflict (user_id) do update set name = excluded.name, handle = excluded.handle;
			insert into friendships(a, b, status, requested_by) values ('${x}', '${y}', 'accepted', '${x}') on conflict do nothing`
		);
	},
	/* fills the storage up to so many letters */
	fill = (p, left) =>
		p.evaluate(left => {
			const K = "focusfamily.v1.sessions.broken";
			localStorage.setItem(K, "");
			let size = 0;
			for (let step = 1 << 20; step >= 1; )
				try {
					localStorage.setItem(K, "x".repeat(size + step));
					size += step;
				} catch (e) {
					step >>= 1;
				}
			localStorage.setItem(K, "x".repeat(size - left));
		}, left);

if (has("full")) {
	const Y = await here("ゆい"),
		u = await uid(Y);
	await friend(u);
	await Y.evaluate(() =>
		localStorage.setItem(
			"focusfamily.v1.sessions",
			JSON.stringify(
				Array.from({length: 30}, (_, i) => {
					const start = Date.now() - (30 - i) * 864e5;
					return {id: "s" + i, start, end: start + 15e5, min: 25, subj: "", subjName: "英語", cat: "eng", memo: "", mode: "25"};
				})
			)
		)
	);
	await again(Y);
	await until(() => Y.evaluate(() => __t.Presence.online && __t.Friends.ready), 60e3);
	/* a new pass that is longer than the old one and does not fit */
	const K = "sb-test-auth-token";
	await Y.evaluate(k => localStorage.setItem(k, "old"), K);
	await fill(Y, 0);
	const [m1, m2, m3, m4] = await Y.evaluate(k => {
		const {SignIn} = __t;
		SignIn.setItem(k, "a new one that is longer");
		const a = [SignIn.getItem(k), localStorage.getItem(k)];
		/* another page of the browser has written a newer one */
		localStorage.setItem(k, "xyz");
		const b = SignIn.getItem(k);
		SignIn.setItem(k, "the next one that is longer");
		/* there is room again */
		localStorage.setItem("focusfamily.v1.sessions.broken", "");
		const c = [SignIn.getItem(k), localStorage.getItem(k)];
		SignIn.removeItem(k);
		return [a, b, c, [SignIn.getItem(k), localStorage.getItem(k)]];
	}, K);
	await ok("full: a pass that finds no room is kept in memory, and the old one stays", m1[0] === "a new one that is longer" && m1[1] === "old", JSON.stringify(m1));
	await ok("full: … until another page has written a newer one", m2 === "xyz", m2);
	await ok("full: … or until there is room", m3[0] === "the next one that is longer" && m3[1] === m3[0], JSON.stringify(m3));
	await ok("full: removed is removed", m4[0] === null && m4[1] === null, JSON.stringify(m4));
	await fill(Y, 60);
	const n = await calls("signup");
	await again(Y);
	await until(() => Y.evaluate(() => __t.Presence.online && __t.Friends.ready), 60e3);
	await ok("full: opened with a full storage, the student has the same account", (await uid(Y)) === u && (await calls("signup")) === n, `${(await uid(Y)).slice(0, 6)} for ${u.slice(0, 6)}`);
	await until(() => Y.evaluate(() => __t.Friends.list.length), 15e3);
	await ok("full: … and the friends", (await Y.evaluate(() => __t.Friends.list.length)) === 1);
	await sheet(Y);
	await twice(Y, "server");
	await until(async () => (await text(Y)).includes(DONE), 20e3);
	await ok("full: 1 deletes this account and no other", (await text(Y)).includes(DONE) && !(await there(u)));
	await fill(Y, 10);
	const nav = Y.waitForNavigation({timeout: 25e3}).catch(() => {});
	await twice(Y, "phone");
	await nav;
	await Y.waitForFunction(() => window.__t, null, {timeout: 60e3});
	const left = await Y.evaluate(() => [JSON.parse(localStorage.getItem("focusfamily.v1.sessions") || "[]").length, JSON.parse(localStorage.getItem("focusfamily.v1.prefs") || "{}").nick || "", localStorage.getItem("focusfamily.v1.sessions.broken")]);
	await ok("full: 2 deletes everything, also where there is no room for a single word", !left[0] && left[2] === null, JSON.stringify(left).slice(0, 80));
	await until(() => said(Y, "のデータを消しました"), 8e3);
	await ok("full: … and says so", await said(Y, "のデータを消しました"));
	await end(Y);
}

if (has("hold")) {
	const Y = await here("ゆい", {vp: {width: 1280, height: 800}}),
		ctx = Y.context(),
		n = await calls("rpc/delete_my_account"),
		word = k => Y.evaluate(k => document.querySelector(`#askB [data-w=${k}]`)?.innerText, k),
		cdp = await ctx.newCDPSession(Y);
	/* a double tap, and between its two halves the page draws for 0.7 s: the second one is worked off late */
	await sheet(Y);
	{
		const {x, y, width, height} = await (await Y.$("#askB [data-w=phone]")).boundingBox(),
			tap = () => ["mousePressed", "mouseReleased"].map(type => cdp.send("Input.dispatchMouseEvent", {type, x: x + width / 2, y: y + height / 2, button: "left", clickCount: 1}));
		await Y.evaluate(() => {
			window.__kept = true;
			document.addEventListener(
				"click",
				() => {
					const till = performance.now() + 700;
					while (performance.now() < till);
				},
				{once: true}
			);
		});
		const sent = tap();
		await W(130);
		await Promise.all([...sent, ...tap()]).catch(() => {});
		await W(1500);
		await ok("hold: a double tap on a busy phone is one press", (await word("phone").catch(() => "")) === "もう一度押すと、消えます" && (await Y.evaluate(() => !!window.__kept)), await word("phone").catch(() => ""));
		await Y.keyboard.press("Escape");
		await W(300);
	}
	await sheet(Y);
	for (const k of ["server", "phone"]) {
		for (let i = 0; i < 8 && (await Y.evaluate(() => document.activeElement?.dataset.w)) !== k; i++) await Y.keyboard.press("Tab");
		await Y.evaluate(() => (window.__kept = true));
		/* the keyboard repeats a key by itself after a moment, 30 times a second */
		await Y.keyboard.down("Enter");
		for (let i = 0; i < 12; i++) {
			await W(i ? 33 : 500);
			await Y.keyboard.down("Enter");
		}
		await Y.keyboard.up("Enter");
		await W(1200);
		await ok(`hold: Enter held down on ${k === "server" ? 1 : 2} is one press`, (await word(k)) === "もう一度押すと、消えます" && (await Y.evaluate(() => !!window.__kept)) && (await calls("rpc/delete_my_account")) === n, await word(k));
	}
	await Y.keyboard.press("Enter");
	await until(() => Y.evaluate(() => !window.__kept && !!window.__t), 30e3);
	await ok("hold: the second press of its own deletes", await Y.evaluate(() => !window.__kept));
	await end(Y);
}

if (has("win")) {
	const A = await here("ゆい", {vp: {width: 900, height: 800}}),
		ctx = A.context(),
		B = await here("ゆい", {ctx}),
		/* opened by the browser in the background: it has not signed in yet */
		C = await user("127.0.0.1", "ゆい", at, {ctx, route: p => p.addInitScript(() => __lock(true))}),
		u = await uid(A);
	B.nick = "window 2";
	C.nick = "window 3";
	await ok("win: two windows, one account; the third has not signed in", (await uid(B)) === u && !(await C.evaluate(() => __t.Presence.signed)));
	await sheet(B);
	await sheet(A);
	const n = await calls("signup");
	await twice(A, "server");
	await until(async () => (await text(A)).includes(DONE), 20e3);
	await until(async () => (await text(B)).includes(DONE), 5e3);
	await ok("win: the open sheet of the other window says so, too, and offers 1 no more", (await text(B)).includes(DONE) && !(await B.evaluate(() => !!document.querySelector("#askB [data-w=server]"))), (await text(B)).slice(0, 80));
	await C.evaluate(() => __lock(false));
	await until(() => C.evaluate(() => __t.Presence.wiped), 10e3);
	await W(4000);
	await ok("win: a window that is looked at only now does not sign up again", (await C.evaluate(() => __t.Presence.wiped && !__t.Presence.online)) && (await calls("signup")) === n && !(await sql("select 1 from profiles")).length);
	/* somebody new in one window: the others leave that sign-in alone */
	await A.evaluate(() => document.getElementById("askD").close());
	await A.evaluate(() => __t.Presence.anew());
	await until(() => A.evaluate(() => __t.Presence.online), 30e3);
	await W(2000);
	await again(A);
	await until(() => A.evaluate(() => __t.Presence.online), 30e3);
	await ok("win: whoever begins anew in one window stays that person", (await calls("signup")) === n + 1 && (await sql("select 1 from profiles")).length === 1, `${(await calls("signup")) - n} new`);
	/* the other window has only heard of the deleting. Its button leads to the same new account, and what hangs on that one stays */
	const x = await uid(A);
	await friend(x);
	await B.evaluate(() => __t.Presence.anew());
	await until(() => B.evaluate(() => __t.Presence.online), 30e3);
	await W(2000);
	await again(A);
	await until(() => A.evaluate(() => __t.Presence.online && __t.Friends.list.length), 30e3);
	await ok("win: … also when the button of the other window is pressed later", (await uid(B)) === x && (await uid(A)) === x && (await A.evaluate(() => __t.Friends.list.length)) === 1 && (await calls("signup")) === n + 2 /* one of them is the friend */, `${(await uid(A)) === x} ${(await uid(B)) === x}`);
	await end(A);
}

if (has("late")) {
	const N1 = "サーバーのデータは、まだ消えていません。";
	/* the answer does not come before the app is closed. arrives: does the server hear the question at all? later: opened again so many hours later. first: already the question before it (move_state) gets no answer */
	for (const [arrives, later, first] of [
		[true, 0],
		[true, 26],
		[false, 0],
		[false, 0, true]
	]) {
		let pressed = false;
		const what = `late: ${arrives ? "deleted, but the app was closed before the answer" : "the question never reached the server"}${later ? `, opened again ${later} hours later` : ""}${first ? ", not even the first one" : ""}`,
			A = await here("ゆい", {
				route: p =>
					p.route(`**/rest/v1/rpc/${first ? "move_state" : "delete_my_account"}`, async r => {
						/* the page asks this one by itself, too: only the question after the two presses is held up */
						if (first && !pressed) return r.continue();
						if (arrives) await r.fetch();
						await W(20e3);
						await r.abort().catch(() => {});
					})
			}),
			ctx = A.context(),
			u = await uid(A);
		await sheet(A);
		pressed = true;
		await twice(A, "server");
		if (arrives) await until(async () => !(await there(u)), 15e3);
		else await W(800);
		await A.close();
		const n = await calls("signup");
		/* without an answer nothing is said yet */
		await net("down");
		const B = await user("127.0.0.1", "ゆい", at, {ctx, route: p => p.addInitScript(h => __clock(h * 36e5), later)});
		await W(4000);
		await ok(`${what}: nothing is said without a connection`, !(await said(B, DONE)) && !(await said(B, N1)) && !(await B.evaluate(() => __t.Presence.wiped)));
		await net("ok");
		await B.evaluate(() => __t.Presence.retry());
		await until(async () => (await said(B, DONE)) || (await said(B, N1)), 30e3);
		await W(2500);
		await ok(`${what}: it says what is true`, await said(B, arrives ? DONE : N1), JSON.stringify(await B.evaluate(() => __t.msgs.slice(-4))));
		if (arrives) await ok(`${what}: nobody signs up again without being asked`, (await calls("signup")) === n && !(await sql("select 1 from profiles")).length && (await B.evaluate(() => __t.Presence.wiped)));
		else await ok(`${what}: the account is there as before`, (await uid(B)) === u && (await there(u)) === 1 && (await B.evaluate(() => __t.Presence.online)));
		/* said once */
		await again(B);
		await W(6000);
		await ok(`${what}: it is said once`, !(await said(B, DONE)) && !(await said(B, N1)), JSON.stringify(await B.evaluate(() => __t.msgs.slice(-4))));
		await end(B);
	}
}

if (has("moved")) {
	/* the older phone knows nothing of the move yet; and it hears of it while the sheet is open */
	for (const hears of [false, true]) {
		const A = await here("ゆい"),
			N = await user("localhost", "新", at);
		await until(() => N.evaluate(() => __t.Presence.online && __t.Friends.ready), 60e3);
		const n = await uid(N),
			h = await A.evaluate(() => __t.Friends.handle),
			lives = async () => (await sql(`select count(*)::int as n from profiles where user_id = '${n}' and handle = '${h}'`))[0].n === 1,
			move = async () => {
				const key = await A.evaluate(async () => (await __t.Move.keys(__t.Move.mine.code)).p_key);
				await N.evaluate(async k => {
					await __t.Presence.sb.rpc("move_take", {p_key: k});
					await __t.Presence.sb.rpc("move_finish", {p_key: k});
				}, key);
			};
		await A.evaluate(() => (location.hash = "#prefs/data"));
		await until(() => A.evaluate(() => !!document.getElementById("b-wipe")?.checkVisibility()), 10e3);
		await A.click("#b-mvOut");
		await A.click("#askB [data-make]");
		await until(() => A.evaluate(() => !!document.querySelector("#askD .mvcode")), 20e3);
		await A.click("#askD .close");
		if (hears) {
			await sheet(A);
			await move();
			await until(async () => {
				await A.evaluate(() => __t.Presence.push(0));
				return A.evaluate(() => __t.Presence.left);
			}, 60e3);
			await W(500);
			await ok("moved: the open sheet no longer offers 1 as soon as this phone knows of the move", !(await A.evaluate(() => !!document.querySelector("#askB [data-w=server]"))) && /新しいスマホの「設定」から消して/.test(await text(A)));
		} else {
			/* the older phone has no sign of life in this minute */
			await until(() => A.evaluate(() => !__t.Presence.busy), 10e3);
			await A.evaluate(() => (__t.Presence.step = async () => {}));
			await move();
			await sheet(A);
			await ok("moved: (the older phone does not know it yet)", !(await A.evaluate(() => __t.Presence.left)));
			await twice(A, "server");
			await until(async () => /新しいスマホの「設定」から消して|消しました/.test(await text(A)), 15e3);
			await ok("moved: 1 sends the student to the new phone and does not say that the data are deleted", /新しいスマホの「設定」から消して/.test(await text(A)) && !(await text(A)).includes(DONE), (await text(A)).slice(0, 120));
		}
		await ok("moved: everything is there with the new phone", await lives());
		await end(A, N);
	}
}

if (has("off")) {
	const Y = await here("ゆい"),
		u = await uid(Y),
		open = async () => (await sql(`select shown from homes where user_id = '${u}'`))[0]?.shown;
	await until(() => Y.evaluate(() => __t.Circle.lv >= 16 && __t.Visit.mem.srv === null), 30e3);
	await Y.evaluate(() => __t.Visit.show(true));
	await until(open, 10e3);
	await sheet(Y);
	await twice(Y, "phone");
	await until(async () => !(await open()), 10e3);
	/* the page gives up by itself when nobody can press any more: the sheet is closed at once */
	await Y.evaluate(() => document.getElementById("askD").close());
	const t = Date.now();
	await until(open, 14e3);
	const s = (Date.now() - t) / 1e3;
	await ok("off: called off, and friends can come in again at once", (await open()) && s < 6 && (await uid(Y)) === u, s.toFixed(1) + " s");
	await end(Y);
}
await over();
