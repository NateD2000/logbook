// End-to-end Team Logbook test in headless Chromium with an in-memory database. Run: node tests/team.e2e.js
const {chromium} = require('playwright'), path = require('path'), a = require('assert');
const APP = 'file://' + path.join(__dirname, '..', process.env.LOGBOOK_DIST ? 'dist' : 'app', 'index.html');
const ENTRIES = [{id: 'LB-0001', type: 'decision', title: 'Board date moved', tags: ['board'], status: 'active', createdAt: '2026-12-15T15:00:00Z'}];
function mock({entries, me}) {
  const store = new Map(entries.map(x => ['entries/' + x.id, x])); for (const [k, v] of me.store || []) store.set(k, v);
  const subs = [], fire = () => subs.forEach(s => s());
  const snapDoc = p => ({id: p.split('/').pop(), exists: store.has(p), data: () => store.get(p), metadata: {fromCache: false}});
  const docs = c => [...store.keys()].filter(k => k.startsWith(c + '/') && k.split('/').length === c.split('/').length + 1).map(snapDoc);
  const db = {collection: c => ({get: async () => ({docs: docs(c)}), onSnapshot: f => { const s = () => f({docs: docs(c)}); subs.push(s); setTimeout(s, 5); return () => {}; }}),
    doc: p => ({get: async () => snapDoc(p), set: async d => { if (me.deny && me.deny(p)) throw new Error('permission denied: ' + p); store.set(p, JSON.parse(JSON.stringify(d))); fire(); }, update: async d => { store.set(p, {...store.get(p), ...d}); fire(); }, delete: async () => { store.delete(p); fire(); }, onSnapshot: f => { const s = () => f(snapDoc(p)); subs.push(s); setTimeout(s, 5); return () => {}; }})};
  const user = {canEdit: async () => me.edit, id: async () => me.uid, profiles: async ids => Object.fromEntries(ids.map(i => [i, {name: 'Dana Ruiz'}])), search: async q => [{id: 'u2', name: 'Dana Ruiz'}].filter(h => h.name.toLowerCase().includes(q.toLowerCase()))};
  window.__store = store; window.claude = {use: async n => n === 'db' ? db : n === 'user' ? user : null};
}
// Contributors cannot write meta/, team/ or another person's request (mirrors the Team Logbook rules).
const TEAMMATE = "p => p.startsWith('meta/') || p.startsWith('team/') || (p.startsWith('requests/') && p !== 'requests/u3')";
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (me, store) => {
    const p = await b.newPage(); p.on('pageerror', x => errs.push(x.message));
    const cfg = JSON.stringify({entries: ENTRIES, me: {...me, store}});
    await p.addInitScript(`${mock.toString()}; const c = ${cfg}; ${me.edit ? '' : 'c.me.deny = ' + TEAMMATE + ';'} mock(c);`);
    await p.goto(APP); await p.waitForTimeout(400); return p;
  };
  const dump = p => p.evaluate(() => [...window.__store.entries()]);
  const base = [['team/config', {team: true}], ['meta/settings', {restricted: ['HR', 'Pay']}]];
  // Owner (host, or the co-owner shared as Editor): no per-person sharing, Private subjects refused.
  let o = await open({edit: true, uid: 'u1'}, base);
  a.match(await o.$eval('#sharedBanner', x => x.textContent), /You are an owner.*Finish setup/, 'owner banner offers setup');
  await o.click('#sharedBanner button');
  a.match(await o.$eval('#sTeamGroup details', x => x.open + x.textContent), /^true.*Make the principal an owner.*Editor/, 'setup steps open');
  await o.click('#sTeamGroup button:text-is("Mark setup done")'); await o.waitForTimeout(100);
  a.strictEqual((await o.evaluate(() => window.__store.get('team/config'))).setupDone, true, 'setup done saved');
  a.ok(await o.$eval('#sShareGroup', x => x.hidden), 'no per-person sharing in a Team Logbook');
  a.ok(!(await o.$eval('#sTeamGroup', x => x.hidden)), 'owner sees Team group');
  await o.keyboard.press('Escape');
  await o.click('#newBtn'); await o.fill('#fTitle', 'Comp talk'); await o.fill('#fTags', 'HR'); await o.click('#entryForm button[type=submit]'); await o.waitForTimeout(200);
  a.match(await o.$eval('#entryStatus', x => x.textContent), /Private subjects stay/, 'Private entry refused');
  await o.fill('#fTags', 'board'); await o.click('#entryForm button[type=submit]'); await o.waitForTimeout(300);
  let st = new Map(await dump(o));
  await o.waitForTimeout(200); st = new Map(await dump(o)); a.ok(st.has('entries/LB-0002') && st.has('count/next') && !st.has('meta/counter'), 'saved with the team counter');
  await o.close();
  // Teammate (Contributor): adds entries, no Settings, sends a request.
  const t = await open({edit: false, uid: 'u3'}, [...st]);
  a.ok(await t.$eval('#setBtn', x => x.hidden) && !(await t.$eval('#reqBtn', x => x.hidden)), 'teammate gets Request a change, not Settings');
  a.strictEqual(await t.$$eval('.item', x => x.length), 2, 'teammate sees team entries');
  await t.click('#newBtn'); await t.fill('#fTitle', 'Offsite venue'); await t.click('#entryForm button[type=submit]'); await t.waitForTimeout(300);
  await t.click('#reqBtn'); await t.selectOption('#rKind', 'private'); await t.fill('#rSubject', 'board'); await t.fill('#rNote', 'Board items are sensitive'); await t.click('#reqForm button[type=submit]'); await t.waitForTimeout(300);
  a.match(await t.$eval('#rStatus', x => x.textContent), /Sent/, 'request sent');
  st = new Map(await dump(t));
  a.ok(st.has('entries/LB-0003'), 'teammate entry saved');
  a.strictEqual(st.get('requests/u3').items[0].status, 'pending', 'request pending');
  a.deepStrictEqual(st.get('meta/settings').restricted, ['HR', 'Pay'], 'nothing changed before approval');
  await t.close();
  // An owner approves: the rule changes.
  o = await open({edit: true, uid: 'u1'}, [...st]);
  await o.click('#setBtn'); await o.waitForTimeout(100);
  await o.$eval('#sTeamGroup', x => { x.querySelector('details').open = true; x.scrollIntoView(); }); await o.screenshot({path: '/tmp/claude-0/rev/team-owner.png'});
  await o.click('#sTeamGroup button:text-is("Approve")'); await o.waitForTimeout(700);
  st = new Map(await dump(o));
  a.strictEqual(st.get('requests/u3').items[0].status, 'approved', 'marked approved');
  a.deepStrictEqual(st.get('meta/settings').restricted, ['HR', 'Pay', 'board'], 'approved request applied');
  await b.close();
  a.deepStrictEqual(errs, [], 'page errors');
  console.log('team e2e ok: 16 checks');
})().catch(x => { console.error(x.message); process.exit(1); });
