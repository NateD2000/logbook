// Delete all my data: one confirm wipes entries, meta, counter and shared copies. Run: node tests/wipe.e2e.js
const {chromium} = require('playwright'), path = require('path'), a = require('assert');
const APP = 'file://' + path.join(__dirname, '..', process.env.LOGBOOK_DIST ? 'dist' : 'app', 'index.html');
const ENTRIES = [{id: 'LB-0001', type: 'note', title: 'Board deck', tags: ['board'], status: 'active', createdAt: '2026-12-11T15:00:00Z'}, {id: 'LB-0002', type: 'note', title: 'HR item', tags: ['HR'], status: 'active', createdAt: '2026-12-12T15:00:00Z'}];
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
  await p.addInitScript(mock, {entries: ENTRIES, me: {edit: true, uid: 'u1', store: [
    ['meta/settings', {ask: 'eager'}], ['meta/brand', {name: 'Acme'}], ['meta/counter', {next: 3}], ['meta/readme', {text: 'rules'}],
    ['meta/grants', {people: {u2: {tags: ['board']}}, revoke: []}], ['shared/u2/entries/LB-0001', ENTRIES[0]]]}});
  await p.goto(APP); await p.waitForTimeout(400);
  await p.click('#setBtn');
  a.ok(await p.isDisabled('#wipeBtn'), 'button stays off until DELETE is typed');
  await p.fill('#wipeConfirm', 'delete'); a.ok(await p.isDisabled('#wipeBtn'), 'lower case does not arm it');
  await p.fill('#wipeConfirm', 'DELETE'); await p.click('#wipeBtn'); await p.waitForTimeout(2500);
  const left = await p.evaluate(() => [...window.__store.keys()]);
  a.deepStrictEqual(left, [], 'everything deleted, shared copies included: ' + left.join(', '));
  a.match(await p.textContent('#setStatus'), /Deleted 8 items/);
  a.deepStrictEqual(errs, []);
  await b.close(); console.log('wipe e2e: all checks pass');
})().catch(e => { console.error(e); process.exit(1); });
