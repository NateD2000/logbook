// End-to-end: custom color scheme, Team Logbook link, Send to Team, custom date range. Run: node tests/setup.e2e.js
const {chromium} = require('playwright'), path = require('path'), a = require('assert');
const APP = 'file://' + path.join(__dirname, '..', process.env.LOGBOOK_DIST ? 'dist' : 'app', 'index.html');
const E = (n, type, title, tags, x = {}) => ({id: 'LB-' + String(n).padStart(4, '0'), type, title, tags, status: 'active', createdAt: '2026-0' + (n % 9 + 1) + '-10T15:00:00Z', ...x});
const ENTRIES = [E(1, 'win', 'Closed the vendor deal', ['vendors']), E(2, 'win', 'Shipped the board pre-read', ['board']), E(3, 'decision', 'Comp bands frozen', ['Pay']), E(4, 'win', 'Offsite under budget', ['offsite'])];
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
  const p = await b.newPage({timezoneId: 'America/Denver'}); p.on('pageerror', x => errs.push(x.message));
  await p.addInitScript(mock, {entries: ENTRIES, me: {edit: true, uid: 'u1', store: [['meta/settings', {restricted: ['HR', 'Pay']}]]}});
  await p.goto(APP); await p.waitForTimeout(400);
  const store = k => p.evaluate(k => window.__store.get(k), k), bg = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  // Custom scheme: a faint text color is refused, a readable one saves and applies.
  await p.click('#setBtn'); await p.click('#csNew');
  await p.fill('#csName', 'Navy');
  for (const [id, v] of [['#csBg', '#0b1b2b'], ['#csTx', '#1a2a3a'], ['#csAc', '#f4a261']]) await p.$eval(id, (x, v) => { x.value = v; x.dispatchEvent(new Event('input')); }, v);
  await p.click('#csSave');
  a.match(await p.$eval('#csWarn', x => x.textContent), /hard to read/, 'faint text refused');
  await p.$eval('#csTx', x => { x.value = '#eeeeee'; x.dispatchEvent(new Event('input')); });
  await p.click('#csSave'); await p.waitForTimeout(600);
  const st = await store('meta/settings');
  a.strictEqual(st.customSchemes.length, 1); a.strictEqual(st.scheme, 'custom:' + st.customSchemes[0].id, 'scheme saved and selected');
  a.strictEqual(await bg(), 'rgb(11, 27, 43)', 'background applied');
  a.ok(await p.$eval('#sScheme', x => x.textContent.includes('Navy')), 'listed with the built-in schemes');
  // Team link: types and subjects; Private subjects are not offered.
  await p.fill('#tlUrl', 'https://claude.ai/artifact/TEAMabc123'); await p.$eval('#tlUrl', x => x.dispatchEvent(new Event('change')));
  await p.click('#tlTypes button:text-is("Win")'); await p.waitForTimeout(100);
  a.ok(!(await p.$eval('#tlTags', x => x.textContent.includes('Pay'))), 'Private subjects not offered for auto-copy');
  await p.click('#tlTags button:text-is("board")'); await p.waitForTimeout(600);
  const tl = (await store('meta/settings')).teamLink;
  a.deepStrictEqual([tl.url, tl.types, tl.tags], ['https://claude.ai/artifact/TEAMabc123', ['win'], ['board']]);
  await p.click('#setClose');
  // Send to Team queues the entry; a Private entry has no button.
  await p.click('.item .open >> text=Closed the vendor deal'); await p.click('#viewTeam'); await p.waitForTimeout(200);
  a.deepStrictEqual((await store('meta/teamOutbox')).ids, ['LB-0001'], 'queued for Claude');
  await p.click('#viewClose');
  await p.click('.item .open >> text=Comp bands frozen');
  a.ok(await p.$eval('#viewTeam', x => x.hidden), 'no Send to Team on a Private entry');
  await p.click('#viewClose');
  // Accomplishments with a custom date range.
  await p.click('#patBtn'); await p.click('#patTabs button:text-is("Accomplishments")'); await p.click('#patBody button:text-is("Custom")');
  await p.fill('#patBody input[type=date] >> nth=0', '2026-02-01'); await p.$eval('#patBody input[type=date]', x => x.dispatchEvent(new Event('change')));
  await p.fill('#patBody input[type=date] >> nth=1', '2026-03-31'); await p.$$eval('#patBody input[type=date]', xs => xs[1].dispatchEvent(new Event('change')));
  a.deepStrictEqual(await p.$$eval('#patBody .mrow', x => x.map(n => n.textContent.split(' · ')[0])), ['Win Closed the vendor deal', 'Win Shipped the board pre-read'], 'only wins inside the range (May win left out)');
  await p.screenshot({path: '/tmp/claude-0/rev/custom-range.png'});
  await b.close();
  a.deepStrictEqual(errs, [], 'page errors');
  console.log('setup e2e ok: 12 checks');
})().catch(x => { console.error(x.message); process.exit(1); });
