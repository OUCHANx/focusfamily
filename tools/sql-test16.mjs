/* The checks of supabase/schema16.sql: a friend visits a home that its owner shows. Runs as `node sql-test.mjs 16` (and with the others when sql-test.mjs runs without a word).
   Who may see a home, what may be stored and in what shape, the limits, how a visit is told, export, move and delete, and that an older app and a repeated older file do no harm. */
import {PGlite} from '@electric-sql/pglite';
import {schemaFiles, sqlOf, boot} from './sql-env.mjs';
import {CATALOG, PRESETS, applyPreset, normalize} from '../js/avatar.js';

let fail = 0;
const ok = (name, got, want) => {
  const p = JSON.stringify(got) === JSON.stringify(want);
  if (!p) fail++;
  console.log(`${p ? 'ok  ' : 'FAIL'} ${name}${p ? '' : ` → got ${JSON.stringify(got)?.slice(0, 900)} want ${JSON.stringify(want)?.slice(0, 900)}`}`);
};
process.on('uncaughtException', e => {
  console.log('FAIL stopped:', e.message, '|', e.where || '', (e.stack || '').match(/sql-test16\.mjs:\d+/g)?.join(' '));
  process.exit(1);
});
const S16 = sqlOf('schema16.sql');
const says = r => r.at(-1).rows[0]?.['結果'];

/* what every function and table of the database looks like, to compare before and after */
const functions = async d => Object.fromEntries((await d.query(`select p.oid::regprocedure::text f, md5(pg_get_functiondef(p.oid)) || coalesce((select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x), '') h from pg_proc p where p.pronamespace = 'public'::regnamespace`)).rows.map(x => [x.f, x.h]));

/* ---------- running the file ---------- */
const d = new PGlite();
await boot(d);
for (const f of schemaFiles('14')) await d.exec(sqlOf(f));
{
  const f0 = await functions(d);
  ok('stops when schema15.sql has not run, and nothing has changed', [await d.exec(S16).then(() => 'ran', e => e.message), JSON.stringify(await functions(d)) === JSON.stringify(f0), (await d.query(`select to_regclass('public.homes') t`)).rows[0].t],
    ['先に schema15.sql を実行してください（何も変わっていません）', true, null]);
  await d.exec('rollback').catch(() => {});
}
await d.exec(sqlOf('schema15.sql'));
const at15 = await functions(d);
const first = says(await d.exec(S16)), at16 = await functions(d), second = says(await d.exec(S16));
ok('ends with a Japanese line, also the second time, and twice is the same as once', [first, second, JSON.stringify(await functions(d)) === JSON.stringify(at16)], Array(2).fill('できました。これで終わりです（schema16.sql）').concat(true));
ok('an older app: every function of schema15.sql is there with the same arguments; only the export and the move are different inside', [Object.keys(at15).filter(f => !(f in at16)), Object.keys(at15).filter(f => at15[f] !== at16[f]).sort()], [[], ['_move_rows(uuid,uuid)', 'my_data()']]);

/* ---------- helpers ---------- */
/* a student (u) or a visitor without a sign-in ('') calls */
const as = async (u, sql, p) => {
  await d.exec(`reset role; select set_config('test.uid', '${u}', false); set role ${u ? 'authenticated' : 'anon'}`);
  try {
    return (await d.query(sql, p)).rows;
  } finally {
    await d.exec(`reset role; select set_config('test.uid', '', false)`);
  }
};
const one = async (u, sql, p) => {
  const r = (await as(u, sql, p))[0];
  return r ? Object.values(r)[0] : null;
};
const val = async (sql, p) => Object.values((await d.query(sql, p)).rows[0])[0];
const call = (p, fn, a = {}) => {
  const k = Object.keys(a);
  return one(p.u ?? p, `select ${fn}(${k.map((x, i) => `p${x && '_' + x} => $${i + 1}`).join(',')})`, k.map(x => a[x]));
};
let n = 0;
const mk = async (name, age = '2008-04') => {
  const u = `00000000-0000-0000-0016-${String(++n).padStart(12, '0')}`, h = 'p16_' + n;
  await d.query('insert into auth.users values ($1)', [u]);
  await one(u, `select my_profile($1, '#112233', 'JP')`, [name]);
  await d.query('update profiles set handle = $2 where user_id = $1', [u, h]);
  if (age) await one(u, 'select set_chat_age($1)', [age]);
  return {u, h, name};
};
const pals = (a, b, status = 'accepted') => d.query(`insert into friendships (a, b, status, requested_by) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid), $3, $1) on conflict (a, b) do update set status = excluded.status`, [a.u, b.u, status]);
/* p as a text, so that json which JavaScript cannot write goes in as well */
const raw = (p, json) => one(p.u ?? p, 'select home_save($1::text::jsonb)', [json]).catch(e => 'error ' + e.code);
/* the mark of the last 見せない and the time of the server: a 見せる has to bring both along */
const mark = async p => (await d.query('select closed from homes where user_id = $1', [p.u ?? p])).rows[0]?.closed ?? null;
const save = async (p, o) => raw(p, JSON.stringify(o.on === true ? {closed: 'closed' in o ? null : await mark(p), at: Date.now(), ...o} : o));
const visit = (p, o) => call(p, 'home_visit', {who: o.h ?? o});
const homes = p => call(p, 'homes_open'), open = async p => (await homes(p)).map(x => x.h);
const state = (p, seen) => call(p, 'home_state', seen == null ? {} : {seen});
const visits = () => val('select count(*)::int from home_visits');
const fresh = () => d.exec(`delete from rate_hits`);
const LOOK = applyPreset(normalize({}), 'campus'), ITEMS = [['bench', 3, 4, 1], ['tree_big', 0, 19, 3]], HOME = {on: true, items: ITEMS, look: LOOK};
/* jsonb sorts the keys */
const sorted = x => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sorted(x[k])])) : Array.isArray(x) ? x.map(sorted) : x);

const yui = await mk('ゆい'), sora = await mk('そら'), kid = await mk('こども', `${new Date().getFullYear() - 9}-01`), asked = await mk('まだ'), alien = await mk('しらない');
await pals(yui, sora);
await pals(kid, yui);
await pals(yui, asked, 'pending');

/* ---------- who sees a home ---------- */
ok('at the start nobody shows anything and nobody has answered', [sorted({...(await state(yui)), at: 0}), await open(sora), await visit(sora, yui)], [{at: 0, came: [], closed: null, on: null}, [], null]);
ok('shown: the state is on, the friend finds it, also a friend under 13', [await save(yui, HOME), (await state(yui)).on, await open(sora), await open(kid)], ['ok', true, [yui.h], [yui.h]]);
ok('a visit gives name, handle, colour, look and things, and nothing else', sorted(await visit(sora, yui)), sorted({name: 'ゆい', handle: yui.h, color: '#112233', look: LOOK, items: ITEMS}));
ok('…also with @ and capital letters; under 13 the same', [(await visit(sora, ` @${yui.h.toUpperCase()} `))?.name, (await visit(kid, yui))?.name], ['ゆい', 'ゆい']);
ok('the list gives handle and look, for the small faces, and nothing else', sorted(await homes(sora)), sorted([{h: yui.h, look: LOOK}]));
const before = await visits();
ok('null for a stranger, an unanswered request (both ways), oneself, an unknown handle, nothing, a very long text, without a sign-in', [await visit(alien, yui), await visit(asked, yui), await save(asked, HOME), await visit(yui, asked), await visit(yui, yui), await visit(sora, 'nobody_here'), await call(sora, 'home_visit', {who: null}), await visit(sora, 'x'.repeat(1e6)), await one('', `select home_visit('${yui.h}')`).catch(e => e.code)],
  [null, null, 'ok', null, null, null, null, null, '42501']);
ok('…they are in no list and leave no visit', [await open(alien), await open(asked), await open(yui), await visits() - before], [[], [], [], 0]);
ok('without a sign-in: no function, no table; signed in: no table either', [
  await one('', 'select homes_open()').catch(e => e.code), await one('', 'select home_state()').catch(e => e.code), await one('', `select home_save('{"on":false}')`).catch(e => e.code), await as('', 'select * from homes').catch(e => e.code),
  await as(sora.u, 'select * from homes').catch(e => e.code), await as(sora.u, 'select * from home_visits').catch(e => e.code), await as(sora.u, `insert into home_visits (owner, visitor) values ('${yui.u}', '${sora.u}')`).catch(e => e.code), await as(sora.u, `select nextval('home_visits_id_seq')`).catch(e => e.code), await as(sora.u, `select _home_open('${yui.u}', '${sora.u}')`).catch(e => e.code)],
  Array(9).fill('42501'));
ok('a session whose account is gone: no, null, an empty list, no error', [await save('00000000-0000-0000-0016-999999999999', HOME), await save('00000000-0000-0000-0016-999999999999', {on: false}), await open('00000000-0000-0000-0016-999999999999')], ['no', 'no', []]);

/* the number of a person in a room is not a handle */
{
  const sit = (p, seat) => call(p, 'enter_room', {map: 'cafe', seat, name: p.name, color: '#112233'});
  await sit(yui, 3);
  await sit(sora, 4);
  const t = (await call(sora, 'tick', {room: 'cafe-1', rev: 0, msg: 0})).people.find(p => p.name === 'ゆい')?.t;
  ok('the number of somebody in the room opens no home', [/^[0-9a-f]{12}$/.test(t), await visit(sora, t), await visit(sora, ':' + t)], [true, null, null]);
}

/* ---------- it ends at once ---------- */
const both = async () => [await open(sora), (await visit(sora, yui))?.name ?? null];
{
  const on = [[yui.h], 'ゆい'], off = [[], null];
  ok('turned off: gone at once, things and look are deleted; the state is off', [await save(yui, {on: false}), await both(), (await d.query('select shown, items, look from homes where user_id = $1', [yui.u])).rows[0], (await state(yui)).on], ['ok', off, {shown: false, items: null, look: null}, false]);
  /* a save without "on" is the garden of a home that is shown; it comes from a second tab, or late over a slow line, and never opens what was closed */
  const {on: _on, ...NEW} = {...HOME, items: [['bench', 8, 8, 0]]}, things = async () => (await visit(sora, yui))?.items ?? null;
  ok('a later save without "on" says off and opens nothing; the state stays off', [await save(yui, NEW), await both(), (await state(yui)).on], ['off', off, false]);
  ok('…turned on again', [await save(yui, HOME), await both()], ['ok', on]);
  ok('…shown: the same save brings the new garden; "on": null is no answer', [await save(yui, NEW), await things(), await save(yui, {...NEW, on: null}), await save(yui, HOME), await things()], ['ok', NEW.items, 'bad', 'ok', ITEMS]);
  ok('…who has never answered cannot open a home that way', [await save(alien, NEW), (await state(alien)).on], ['off', null]);
  await fresh();
  await call(sora, 'block_user', {handle: yui.h});
  await pals(yui, sora); /* also when a friendship is there in spite of the block */
  const b1 = await both();
  await call(sora, 'unblock', {handle: yui.h}).catch(() => {});
  await d.exec('delete from blocks');
  const mid = await both();
  await call(yui, 'block_user', {handle: sora.h});
  await pals(yui, sora);
  const b2 = await both();
  await d.exec('delete from blocks');
  ok('blocked by the visitor, blocked by the owner', [b1, mid, b2, await both()], [off, on, off, on]);
  await call(yui, 'remove_friend', {handle: sora.h});
  const u1 = await both();
  await pals(yui, sora);
  ok('no friends any more; friends again', [u1, await both()], [off, on]);
  const ban = async (p, yes) => d.query(yes ? `insert into user_bans (user_id, n, until, at, key) values ($1, 1, now() + interval '7 days', now(), md5(random()::text))` : 'delete from user_bans where user_id = $1', [p.u]);
  await ban(yui, true);
  const owner = [await both(), await save(yui, HOME)];
  ok('the owner is banned: not to be visited, cannot send; turning it off works all the same', [...owner, await save(yui, {on: false}), (await state(yui)).on], [off, 'no', 'ok', false]);
  await ban(yui, false);
  await save(yui, HOME);
  await ban(sora, true);
  const v = await both();
  await ban(sora, false);
  ok('the visitor is banned: no list, no visit; afterwards as before', [v, await both()], [off, on]);
}

/* ---------- a 見せる that was held up on its way ---------- */
{
  await fresh();
  const rin = await mk('りん');
  await pals(rin, sora);
  const there = async () => (await open(sora)).includes(rin.h), at = async () => (await state(rin)).closed;
  const m0 = await at(), late = m => save(rin, {...HOME, closed: m});
  ok('nobody has said 見せない yet: 見せる without a mark opens, and the same request once more is no harm', [m0, await late(null), await late(null), await there(), await at()], [null, 'ok', 'ok', true, null]);
  await save(rin, {on: false});
  const m1 = await at();
  ok('after 見せない the 見せる from before is old: nothing opens, the state stays off', [await late(null), await there(), (await state(rin)).on, await mark(rin) === m1, /^[0-9a-f-]{36}$/.test(m1)], ['old', false, false, true, true]);
  await save(rin, {on: false});
  const m2 = await at();
  ok('見せない once more, although it was closed: a 見せる between the two is old as well', [m1 !== m2, await late(m1), await there()], [true, 'old', false]);
  ok('with the newest mark it opens; the garden, a visit and the list leave the mark as it is', [await late(m2), await there(), await save(rin, {items: [], look: LOOK}), !!(await visit(sora, rin)), await at() === m2], ['ok', true, 'ok', true, true]);
  await save(rin, {on: false});
  const old = s => save(rin, {...HOME, at: Date.now() - s * 1e3}), clock = (await state(rin)).at;
  ok('the server tells its own time, in whole thousandths', [Number.isInteger(clock), Math.abs(clock - Date.now()) < 5e3], [true, true]);
  ok('a 見せる that has been on its way for more than 20 seconds opens nothing, whatever its mark; nor does one from the future', [await old(21), await old(3600), await old(-60), await old(1e300), await old(-1e300), await there()], ['old', 'old', 'old', 'old', 'old', false]);
  ok('…after 15 seconds on a slow line it still opens', [await old(15), await there()], ['ok', true]);
  await save(rin, {on: false});
  ok('the mark of somebody else opens nothing, and nobody else hears of a mark', [await save(rin, {...HOME, closed: await mark(yui)}), await there(), JSON.stringify([await homes(sora), await visit(sora, yui)]).includes('closed')], ['old', false, false]);
  await d.query('delete from auth.users where id = $1', [rin.u]);
}

/* ---------- the shape ---------- */
await fresh();
{
  const was = JSON.stringify((await d.query('select * from homes where user_id = $1', [yui.u])).rows), L = JSON.stringify(LOOK), I = '["bench",3,4,1]', C = `"at":${Date.now()},"closed":${JSON.stringify(await mark(yui))}`;
  const it = x => `{"on":true,${C},"items":[${x}],"look":${L}}`, lk = x => `{"on":true,${C},"items":[],"look":${x}}`;
  const deep = k => '['.repeat(k) + ']'.repeat(k);
  const wrong = {
    'null': 'null', 'a list': '[]', 'a word': '"on"', 'a number': '1', 'nothing in it': '{}', 'on is a word': `{"on":"true",${C},"items":[],"look":${L}}`, 'on is 1': `{"on":1,${C},"items":[],"look":${L}}`, 'on is null': `{"on":null,${C},"items":[],"look":${L}}`,
    'no mark': `{"on":true,"items":[],"look":${L}}`, 'the mark is a number': `{"on":true,"closed":1,"items":[],"look":${L}}`, 'the mark is a list': `{"on":true,"closed":[],"items":[],"look":${L}}`, 'a mark, and no on': `{"closed":null,"items":[],"look":${L}}`, 'a time, and no on': `{"at":${Date.now()},"items":[],"look":${L}}`, 'no time': `{"on":true,"closed":null,"items":[],"look":${L}}`, 'the time is a word': `{"on":true,"closed":null,"at":"${Date.now()}","items":[],"look":${L}}`, 'the time is null': `{"on":true,"closed":null,"at":null,"items":[],"look":${L}}`, 'an empty key beside a garden': `{"":1,"items":[],"look":${L}}`,
    'no things': `{"on":true,${C},"look":${L}}`, 'no look': `{"on":true,${C},"items":[]}`, 'only on': `{"on":true,${C}}`, 'one more key': `{"on":true,${C},"items":[],"look":${L},"akari":500}`, 'things are an object': `{"on":true,${C},"items":{},"look":${L}}`, 'things are null': `{"on":true,${C},"items":null,"look":${L}}`,
    'a thing is a word': it('"bench"'), 'a thing is an object': it('{"t":"bench"}'), 'three parts': it('["bench",3,4]'), 'five parts (a time)': it('["bench",3,4,1,1766600000000]'), 'an empty thing': it('[]'), 'null as a thing': it('null'),
    'type is a number': it('[7,3,4,1]'), 'type is null': it('[null,3,4,1]'), 'type is empty': it('["",3,4,1]'), 'type has 25 letters': it(`["${'a'.repeat(25)}",3,4,1]`), 'type is Japanese': it('["ベンチ",3,4,1]'), 'type has a capital letter': it('["Bench",3,4,1]'), 'type has a line break': it('["bench\\n",3,4,1]'), 'type has a space': it('["see you at 5",3,4,1]'), 'type is a list': it('[["bench"],3,4,1]'),
    'x is 20': it('["bench",20,4,1]'), 'x is -1': it('["bench",-1,4,1]'), 'z is 20': it('["bench",3,20,1]'), 'z is null': it('["bench",3,null,1]'), 'r is 4': it('["bench",3,4,4]'), 'r is true': it('["bench",3,4,true]'), 'x is a word': it('["bench","3",4,1]'), 'x is 3.5': it('["bench",3.5,4,1]'), 'x is 3.0': it('["bench",3.0,4,1]'), 'x is 1e400': it('["bench",1e400,4,1]'), 'x is -1e131000': it('["bench",-1e131000,4,1]'), 'x is 1e-400': it('["bench",1e-400,4,1]'), 'x is a list': it('["bench",[3],4,1]'),
    'the last of many is wrong': it(Array(399).fill(I).concat('["bench",3,4,9]').join()), '401 things': it(Array(401).fill(I).join()), '100,000 things': it(Array(1e5).fill(I).join()), 'many huge numbers': it(Array(400).fill('["bench",1e131000,1e131000,1e131000]').join()),
    'look is a list': lk('[]'), 'look is null': lk('null'), 'look is a word': lk('"campus"'), '25 keys': lk(JSON.stringify(Object.fromEntries(Array.from({length: 25}, (_, i) => ['k' + i, 1])))), 'a key with 17 letters': lk(`{"${'a'.repeat(17)}":1}`), 'an empty key': lk('{"":1}'), 'a key with a line': lk('{"a_b":1}'), 'a Japanese key': lk('{"髪":1}'),
    'a value 100000': lk('{"a":100000}'), 'a value -2': lk('{"a":-2}'), 'a value 0.5': lk('{"a":0.5}'), 'a value 1e400': lk('{"a":1e400}'), 'a value true': lk('{"a":true}'), 'a value is a list': lk('{"a":[1]}'), 'an id with 25 letters': lk(`{"a":"${'b'.repeat(25)}"}`), 'a sentence': lk('{"a":"see you"}'), 'a Japanese word': lk('{"a":"こんにちは"}'), 'a colour with 5 digits': lk('{"a":"#12345"}'), 'a colour with 8 digits': lk('{"a":"#11223344"}'), 'a colour and a line break': lk('{"a":"#112233\\n"}'),
    'a slot with another key': lk('{"top":{"id":"top_sweater","color":null,"note":1}}'), 'a slot with a list': lk('{"top":{"id":["top_sweater"]}}'), 'a slot in a slot': lk('{"top":{"id":{"id":"a"}}}'), 'a slot with a sentence': lk('{"top":{"id":"see you","color":null}}'), 'a slot with a wrong colour': lk('{"top":{"id":"top_sweater","color":"red wine"}}'), 'a huge word': lk(`{"a":"${'b'.repeat(1e6)}"}`),
    'very deep': it(deep(3000)), 'very deep in the look': lk(`{"a":${deep(3000)}}`), 'doubled keys: the last one is wrong': `{"on":true,${C},"items":[],"look":${L},"items":[[1]]}`, 'doubled on: the last one is a word': `{"on":true,"on":"x",${C},"items":[],"look":${L}}`,
  };
  const odd = [];
  for (const [k, j] of Object.entries(wrong)) {
    await fresh();
    const t = Date.now(), r = await raw(yui, j);
    if (r !== 'bad' || Date.now() - t > 2000) odd.push([k, r, Date.now() - t]);
  }
  ok(`${Object.keys(wrong).length} wrong shapes: each one is 'bad' and quick`, odd, []);
  const no = {'a zero byte in a type': it('["ben\\u0000ch",3,4,1]'), 'a zero byte in a key': lk('{"a\\u0000":1}'), 'half a letter': lk('{"a":"\\ud800"}'), 'deeper than the database reads': it(deep(200000)), 'a number longer than any': it('["bench",1e200000,4,1]'), 'not finished': '{"on":true'};
  const got = [];
  for (const j of Object.values(no)) got.push((await raw(yui, j)).startsWith('error '));
  ok('json that the database cannot read at all is an error before the function begins', got, Object.keys(no).map(() => true));
  ok('…and nothing of all this has changed the home', JSON.stringify((await d.query('select * from homes where user_id = $1', [yui.u])).rows) === was, true);
  await fresh();
  ok('SQL null is bad as well', await one(yui.u, 'select home_save(null)'), 'bad');
}
{
  await fresh();
  const odd = [];
  for (const k of Object.keys(PRESETS)) {
    if ((await save(yui, {on: true, items: [], look: applyPreset(normalize({}), k)})) !== 'ok') odd.push(k);
  }
  await fresh();
  const worn = new Map();
  for (const c of CATALOG) worn.set(c.id, {v: 2, [c.slot]: {id: c.id, color: c.palette?.[0] ?? null}});
  for (const [id, look] of worn) {
    await fresh();
    if ((await save(yui, {on: true, items: [], look})) !== 'ok') odd.push(id);
  }
  ok(`everything that can be worn has the right shape (${Object.keys(PRESETS).length} looks, ${worn.size} things)`, odd, []);
  const most = {on: true, items: Array.from({length: 400}, (_, i) => ['a'.repeat(24), 19, i % 20, 3]), look: Object.fromEntries(Array.from({length: 24}, (_, i) => [String(i).padStart(16, 'k'), {id: 'b'.repeat(24), color: '#aabbcc'}]))};
  const big = [await save(yui, most), await val('select octet_length(items::text) + octet_length(look::text) from homes where user_id = $1', [yui.u])];
  ok('400 things and 24 keys, everything as long as possible: ok, and under 24 kB', [big[0], big[1] < 24000, (await visit(sora, yui)).items.length], ['ok', true, 400]);
  ok('an empty garden and the numbers at the edges are fine', [await save(yui, {on: true, items: [], look: {a: -1, b: 99999, c: '', d: null, e: '#AbCdEf'}}), (await visit(sora, yui)).items, await save(yui, {on: true, items: [['a', 0, 0, 0], ['a_1', 19, 19, 3]], look: {}})], ['ok', [], 'ok']);
  ok('doubled keys: the last one counts', [await raw(yui, `{"on":true,"at":${Date.now()},"closed":${JSON.stringify(await mark(yui))},"items":[["bench",1,1,1]],"look":{"a":1,"a":2},"items":[["bench",2,2,2]]}`), (await visit(sora, yui)).items, (await visit(sora, yui)).look], ['ok', [['bench', 2, 2, 2]], {a: 2}]);
  ok('off is always understood, whatever stands beside it', [await raw(yui, `{"on":false,"items":[${'[1],'.repeat(9)}1],"look":"x","more":1}`), await val('select items is null and look is null and not shown from homes where user_id = $1', [yui.u])], ['ok', true]);
  const t0 = await val(`update homes set updated_at = '2026-01-01' where user_id = $1 returning updated_at::date::text`, [yui.u]);
  await save(yui, {on: false});
  const t1 = await val('select updated_at::date::text from homes where user_id = $1', [yui.u]);
  await save(yui, HOME);
  const t2 = await val(`update homes set updated_at = '2026-01-01' where user_id = $1 returning updated_at::date::text`, [yui.u]);
  await save(yui, HOME);
  ok('the same thing sent again writes nothing', [t0, t1, t2, await val('select updated_at::date::text from homes where user_id = $1', [yui.u])], Array(4).fill('2026-01-01'));
}

/* ---------- limits ---------- */
{
  await fresh();
  const many = async (k, f) => {
    const c = {};
    for (let i = 0; i < k; i++) {
      const r = await f(i);
      c[r] = (c[r] || 0) + 1;
    }
    return c;
  };
  ok('60 times an hour: the 61st is slow, bad ones count', [await many(59, i => save(yui, {...HOME, items: [['bench', i % 20, 1, 1]]})), await raw(yui, '{}'), await save(yui, HOME)], [{ok: 59}, 'bad', 'slow']);
  ok('…turning off still works, as often as one likes', [await many(70, () => save(yui, {on: false})), (await state(yui)).on, await save(yui, HOME)], [{ok: 70}, false, 'slow']);
  await fresh();
  await save(yui, HOME);
  ok('60 visits an hour, whether they find somebody or not; after that null; the list still works', [await many(30, async () => !!(await visit(sora, yui))), await many(30, async () => !!(await visit(sora, alien))), await visit(sora, yui), await open(sora)], [{true: 30}, {false: 30}, null, [yui.h]]);
  await fresh();
}

/* ---------- a visit is told once ---------- */
{
  await d.exec('delete from home_visits');
  await visit(sora, yui);
  await visit(sora, yui);
  await visit(kid, yui);
  const s = await state(yui);
  ok('one row a day and visitor, newest first, only name, handle and number', [await visits(), s.came.map(x => [x.name, x.handle]), Object.keys(s.came[0]).sort()], [2, [['こども', kid.h], ['そら', sora.h]], ['handle', 'id', 'name']]);
  ok('…asking changes nothing; what was shown is not told again, not even after another visit on that day', [(await state(yui)).came.length, (await state(yui, s.came[1].id)).came.map(x => x.name), (await state(yui, s.came[0].id)).came, (await visit(sora, yui))?.name, (await state(yui)).came], [2, ['こども'], [], 'ゆい', []]);
  ok('…nobody else can settle it', [await d.exec('update home_visits set told = false').then(() => state(alien, 1e15)).then(s => [s.on, s.came]), (await state(yui)).came.length], [[null, []], 2]);
  await d.exec(`update home_visits set day = day - 1`);
  await visit(sora, yui);
  ok('the next day: a new row; a friend who came twice is named once, with the newest number', [await visits(), (await state(yui)).came.map(x => x.name), (await state(yui)).came[0].id === await val('select max(id)::int from home_visits')], [3, ['そら', 'こども'], true]);
  await call(kid, 'remove_friend', {handle: yui.h});
  const a = (await state(yui)).came.map(x => x.name);
  await d.query('insert into blocks (blocker, blocked, handle) values ($1, $2, $3)', [sora.u, yui.u, yui.h]);
  const b = (await state(yui)).came;
  await d.exec('delete from blocks');
  await pals(kid, yui);
  ok('only friends are named: not after the end of a friendship, not after a block', [a, b], [['そら'], []]);
  const crowd = [];
  for (let i = 0; i < 12; i++) {
    crowd.push(await mk('客' + i));
    await pals(crowd[i], yui);
    await visit(crowd[i], yui);
  }
  const c = (await state(yui)).came;
  ok('twelve new visitors: the ten newest; with the greatest number all are settled', [c.map(x => x.name), (await state(yui, c[0].id)).came], [Array.from({length: 10}, (_, i) => '客' + (11 - i)), []]);
  await save(yui, {on: false});
  await visit(crowd[0], yui);
  {
    const s = await state(yui);
    ok('a home that is off gets no visits', [s.on, s.came], [false, []]);
  }
  await save(yui, HOME);

  /* the tidy-up: after 14 days, 300 rows a step, with the one that exists */
  await d.exec('delete from home_visits');
  await d.query(`insert into home_visits (owner, visitor, day) select $1, $2, _study_day(now()) - g from generate_series(320, 0, -1) g`, [yui.u, sora.u]);
  const tidy = async () => {
    await d.exec(`update server_state set at = now() - interval '1 minute' where key = 'sweep'; select _tidy()`);
    return visits();
  };
  ok('visits older than 14 days go, step by step, today and the 14 days before stay', [await tidy(), await tidy(), await tidy(), await val('select min(day) = _study_day(now()) - 14 from home_visits')], [21, 15, 15, true]);
  await d.exec('alter table home_visits rename to home_visits_x');
  const broken = await d.exec(`update server_state set at = now() - interval '1 minute' where key = 'sweep'; select _tidy()`).then(() => 'fine', e => e.message);
  await d.exec('alter table home_visits_x rename to home_visits');
  ok('a tidy-up that fails stops nobody', broken, 'fine');
  await d.exec('delete from home_visits');
}

/* ---------- export, move, delete ---------- */
const keys = (await d.query(`select conrelid::regclass::text t, (select attname from pg_attribute where attrelid = conrelid and attnum = conkey[1]) c from pg_constraint where contype = 'f' and confrelid = 'auth.users'::regclass and connamespace = 'public'::regnamespace`)).rows;
const trace = async u => {
  const o = {};
  for (const {t, c} of keys) {
    const k = await val(`select count(*)::int from ${t} where ${c} = $1`, [u]);
    if (k) o[t] = (o[t] || 0) + k;
  }
  return o;
};
{
  await fresh();
  await save(sora, {on: true, items: [['bench', 1, 1, 1]], look: {v: 2}});
  await visit(sora, yui);
  await visit(kid, yui);
  await visit(yui, sora);
  await d.query('delete from friendships where $1 in (a, b)', [kid.u]);
  const x = await call(yui, 'my_data'), x0 = await call(alien, 'my_data');
  ok('the export: the home as it is stored, who came and where I went, names of friends only, no number of anybody', [sorted([x.home.on, x.home.items, x.home.look]), x.home_visits.map(v => [v.mine, v.name ?? null, v.handle ?? null]), JSON.stringify([x.home, x.home_visits]).match(/0000-0016/), x0.home, x0.home_visits, x.cheers.sent, Array.isArray(x.named_groups)],
    [sorted([true, ITEMS, LOOK]), [[false, 'そら', sora.h], [false, null, null], [true, 'そら', sora.h]], null, null, [], 0, true]);

  /* the old phone (yui) → the new one, which has a home of its own by now and has visited the old one */
  const neu = await mk('ゆい2');
  await pals(neu, sora);
  await pals(neu, yui);
  await save(neu, {on: false});
  const neuMark = await mark(neu);
  await visit(neu, yui);
  await visit(neu, sora);
  const key = 'c'.repeat(64), box = 'a'.repeat(64);
  await call(yui, 'move_start', {key, box});
  await call(neu, 'move_take', {key});
  ok('moving to a new phone takes the home and the visits along; what the two had together is gone', [await call(neu, 'move_finish', {key}), (await trace(yui.u)), sorted((await d.query('select shown, items, look from homes where user_id = $1', [neu.u])).rows), (await state(neu)).came.map(v => v.name), await val(`select array_agg((owner = $1)::text || (visitor = $1)::text order by id) from home_visits`, [neu.u])],
    ['ok', {account_moves: 1}, sorted([{shown: true, items: ITEMS, look: LOOK}]), ['そら'], ['truefalse', 'truefalse', 'falsetrue']]);
  await save(neu, {on: false});
  ok('…closed on the new phone; a 見せる of its empty account that comes only now, and one without a mark, open nothing', [await save(neu, {...HOME, closed: neuMark}), await save(neu, {...HOME, closed: null}), await open(sora), await save(neu, HOME)], ['old', 'old', [], 'ok']);
  ok('…the friend finds it under the same handle; the old phone is told and can do nothing', [await open(sora), (await visit(sora, yui)).name, await save(yui, HOME), await save(yui, {on: false}), await visit(yui, sora), await open(yui), (await trace(yui.u))], [[yui.h], 'ゆい', 'moved', 'moved', null, [], {account_moves: 1, rate_hits: 1}]);
  ok('deleting everything leaves nothing, on both sides', [await call(neu, 'delete_my_account'), await trace(neu.u), await open(sora), await visit(sora, yui), await visits(), await call(sora, 'delete_my_account'), await trace(sora.u), await val('select count(*)::int from homes where shown and look = $1', [{v: 2}])], ['ok', {}, [], null, 0, 'ok', {}, 0]);
}

/* ---------- an older file is run again ---------- */
{
  const now16 = await functions(d);
  for (const f of ['schema11.sql', 'schema13.sql', 'schema14.sql', 'schema15.sql']) await d.exec(sqlOf(f));
  const changed = await val('select _schema_changed()'), mid = await functions(d);
  ok('after the older files again the database says which functions are old; the tables, the switch and the rights of the new ones are untouched', [changed, Object.keys(now16).filter(f => /home/.test(f) && now16[f] !== mid[f]), await val('select count(*) > 0 from homes')], [['_move_rows(uuid,uuid)', 'my_data()'], [], true]);
  await d.exec(S16);
  const end = await functions(d);
  ok('…and schema16.sql once more puts everything right', [await val('select _schema_changed()'), Object.keys(now16).filter(f => now16[f] !== end[f]), await val(`select (app_meta()->>'schema')::int`), (await val(`select pg_get_functiondef('public.my_data()'::regprocedure)`)).split('home_visits v').length], [[], [], 16, 2]);
}
await d.close();
console.log(fail ? `\n${fail} check(s) failed` : '\nall checks passed');
process.exit(fail ? 1 : 0);
