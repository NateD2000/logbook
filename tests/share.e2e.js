// End-to-end sharing test in headless Chromium with an in-memory database. Run: node tests/share.e2e.js
const {chromium} = require('playwright'), path = require('path'), a = require('assert');
const APP = 'file://' + path.join(__dirname, '..', process.env.LOGBOOK_DIST ? 'dist' : 'app', 'index.html');
const e = (n, title, tags, status = 'active') => ({id: 'LB-' + String(n).padStart(4, '0'), type: 'note', title, tags, status, createdAt: '2026-12-1' + (n % 9) + 'T15:00:00Z'});
const ENTRIES = [e(1, 'Board deck', ['board']), e(2, 'Q4 board prep with HR note', ['board', 'Q4', 'HR']), e(3, 'Hiring plan', ['hiring']), e(4, 'Old board date', ['board'], 'superseded'), e(5, 'Counsel on vendor', ['vendors', 'Legal']), e(6, 'Comp review', ['HR', 'Pay'])];
function mock({entries, me}) {
  const store = new Map(entries.map(x => ['entries/' + x.id, x])); for (const [k, v] of me.store || []) store.set(k, v);
  const subs = [], fire = () => subs.forEach(s => s());
  const snapDoc = p => ({id: p.split('/').pop(), exists: store.has(p), data: () => store.get(p), metadata: {fromCache: false}});
  const docs = c => [...store.keys()].filter(k => k.startsWith(c + '/') && k.split('/').length === c.split('/').length + 1).map(snapDoc);
  const db = {collection: c => ({get: async () => ({docs: docs(c)}), onSnapshot: f => { const s = () => f({docs: docs(c)}); subs.push(s); setTimeout(s, 5); return () => {}; }}),
    doc: p => ({get: async () => snapDoc(p), set: async d => { store.set(p, JSON.parse(JSON.stringify(d))); fire(); }, update: async d => { store.set(p, {...store.get(p), ...d}); fire(); }, delete: async () => { store.delete(p); fire(); }, onSnapshot: f => { const s = () => f(snapDoc(p)); subs.push(s); setTimeout(s, 5); return () => {}; }})};
  const user = {canEdit: async () => me.edit, id: async () => me.uid, profiles: async ids => Object.fromEntries(ids.map(i => [i, {name: 'Dana Ruiz'}])), search: async q => [{id: 'u2', name: 'Dana Ruiz'}].filter(h => h.name.toLowerCase().includes(q.toLowerCase()))};
  window.__store = store; window.claude = {use: async n => n === 'db' ? db : n === 'user' ? user : null};
}
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage(); p.on('pageerror', x => errs.push(x.message));
  await p.addInitScript(mock, {entries: ENTRIES, me: {edit: true, uid: 'u1'}});
  await p.goto(APP); await p.waitForTimeout(400);
  const copies = () => p.evaluate(() => [...window.__store.keys()].filter(k => k.startsWith('shared/u2/')).map(k => k.split('/').pop()).sort());
  const settle = () => p.waitForTimeout(2200);
  await p.click('#setBtn'); await p.fill('#shareFind', 'dan'); await p.waitForTimeout(150); await p.click('#shareHits >> text=Dana Ruiz'); await settle();
  a.deepStrictEqual(await copies(), [], 'added with no subjects shares nothing');
  await p.click('.person >> text=board'); await settle();
  a.deepStrictEqual(await copies(), ['LB-0001'], 'board only: no entry carrying HR, no superseded');
  await p.click('.person >> text=Q4'); await settle();
  a.deepStrictEqual(await copies(), ['LB-0001'], 'board + Q4 still cannot see the board+Q4+HR entry');
  await p.click('.person >> text=HR'); await settle();
  a.deepStrictEqual(await copies(), ['LB-0001'], 'first tap on a Private tag only arms it');
  await p.click('.person .chip.warn'); await settle();
  a.deepStrictEqual(await copies(), ['LB-0001', 'LB-0002'], 'with HR: board+Q4+HR shows; HR+Pay still hidden (needs Pay too)');
  await p.click('.person >> text=Also every Shareable entry'); await settle();
  a.deepStrictEqual(await copies(), ['LB-0001', 'LB-0002', 'LB-0003'], 'all-Shareable adds hiring, never Legal or Pay entries');
  await p.click('#sShare >> text=hiring'); await settle();
  a.deepStrictEqual(await copies(), ['LB-0001', 'LB-0002'], 'moving hiring to Private pulls it back');
  await p.click('text=Remove Dana Ruiz'); await settle();
  a.deepStrictEqual(await copies(), [], 'removing the person deletes every copy');
  await p.close();
  // The person's own view: read-only, only their copies.
  const v = await b.newPage(); v.on('pageerror', x => errs.push(x.message));
  await v.addInitScript(mock, {entries: [], me: {edit: false, uid: 'u2', store: [['shared/u2/entries/LB-0001', ENTRIES[0]], ['shared/u9/entries/LB-0006', ENTRIES[5]]]}});
  await v.goto(APP); await v.waitForTimeout(400);
  a.deepStrictEqual(await v.$$eval('.item .t', x => x.map(n => n.textContent)), ['Board deck'], 'viewer sees only their own copy');
  for (const id of ['newBtn', 'setBtn']) a.ok(await v.$eval('#' + id, x => x.hidden), id + ' hidden for viewer');
  a.strictEqual(await v.$$eval('.chk', x => x.length), 0, 'no Mark done for viewer');
  a.ok(await v.$eval('.chat', x => getComputedStyle(x).display === 'none'), 'no Ask panel for viewer');
  await b.close();
  a.deepStrictEqual(errs, [], 'page errors');
  console.log('share e2e ok: 12 checks');
})().catch(x => { console.error(x.message); process.exit(1); });
