// End-to-end: links between entries. Related box, change flags, suggested links at save, combine, links kept on a change. Run: node tests/links.e2e.js
const {chromium} = require('playwright'), path = require('path'), a = require('assert'), fs = require('fs');
const APP = 'file://' + path.join(__dirname, '..', process.env.LOGBOOK_DIST ? 'dist' : 'app', 'index.html');
const ago = n => new Date(Date.now() - n * 864e5).toISOString();
const E = (n, type, title, x = {}) => ({id: 'LB-' + String(n).padStart(4, '0'), type, title, tags: [], status: 'active', createdAt: ago(5), reviewedAt: ago(5), ...x});
const ENTRIES = [E(1, 'rhythm', 'Weekly staff meeting', {cadence: 'weekly', tags: ['staff']}), E(2, 'guidance', 'No phones in staff meeting', {links: [{to: 'LB-0001', rel: 'about'}]}),
  E(3, 'definition', 'Active customer: paid in 90 days', {status: 'superseded', supersededBy: 'LB-0004', createdAt: ago(30)}), E(4, 'definition', 'Active customer: paid in 60 days', {supersedes: 'LB-0003', createdAt: ago(1)}),
  E(5, 'metric', 'Active customers: 412', {links: [{to: 'LB-0003', rel: 'dependsOn'}], reviewedAt: ago(10)}),
  E(6, 'note', 'Board prefers paper packets', {createdAt: ago(20), links: [{to: 'LB-0007', rel: 'duplicates'}]}), E(7, 'note', 'Board wants printed packets', {createdAt: ago(2), links: [{to: 'LB-0001', rel: 'about'}]})];
// The mock database from plus.e2e.js.
const src = fs.readFileSync(path.join(__dirname, 'plus.e2e.js'), 'utf8'), mock = eval('(' + src.slice(src.indexOf('function mock('), src.indexOf('\n}\n', src.indexOf('function mock(')) + 2) + ')');
(async () => {
  const b = await chromium.launch(), errs = []; let n = 0;
  const ok = (c, m) => { a.ok(c, m); n++; }, eq = (x, y, m) => { a.deepStrictEqual(x, y, m); n++; };
  const p = await b.newPage(); p.on('pageerror', x => errs.push(x.message));
  await p.addInitScript(mock, {entries: ENTRIES, store: [['meta/settings', {restricted: ['HR']}]]});
  await p.goto(APP); await p.waitForTimeout(400);
  const store = k => p.evaluate(k => window.__store.get(k), k), all = () => p.evaluate(() => [...window.__store].filter(([k]) => k.startsWith('entries/')).map(([, v]) => v));
  const hist = () => p.$eval('#viewHist', x => x.textContent);
  // A hub shows what belongs to it.
  await p.click('.item .open >> text=Weekly staff meeting');
  ok((await hist()).includes('Belongs here: No phones in staff meeting'), 'incoming link shown on the hub');
  ok(await p.$('#viewHist button:text-is("The whole picture, from Claude")'), 'compiled view offered');
  ok(!(await hist()).includes('null'), 'no stray text'); await p.screenshot({path: '/tmp/claude-0/rev/related.png'}); await p.click('#viewClose');
  // This week flags the metric whose definition changed; Still true clears it.
  await p.click('#patBtn'); await p.waitForTimeout(100);
  ok(await p.$eval('#patBody', x => x.textContent.includes('Check: changed underneath') && x.textContent.includes('Active customers: 412')), 'week flags the dependent metric');
  await p.click('#patClose');
  await p.click('.item .open >> text=Active customers: 412');
  ok((await hist()).includes('"Active customer: paid in 60 days" changed after you last checked this'), 'link to the old definition lands on the new one');
  await p.click('#viewHist button:text-is("Still true")'); await p.waitForTimeout(200);
  ok((await store('entries/LB-0005')).reviewedAt > ago(0.01), 'still true stamps reviewedAt');
  // New entry: a suggested hub appears unticked; ticking it saves the link.
  await p.click('#newBtn'); await p.selectOption('#fType', 'guidance'); await p.fill('#fTitle', 'Staff meeting starts on time'); await p.dispatchEvent('#fTitle', 'change');
  ok(await p.$eval('#fLinks', x => x.textContent.includes('Weekly staff meeting')), 'hub suggested');
  ok(!(await p.$eval('#fLinks input[type=checkbox]', x => x.checked)), 'not ticked by default');
  await p.screenshot({path: '/tmp/claude-0/rev/link-pick.png'});
  await p.check('#fLinks input[type=checkbox]'); await p.click('#entryForm button[type=submit]'); await p.waitForTimeout(200);
  eq((await all()).find(e => e.title === 'Staff meeting starts on time').links, [{to: 'LB-0001', rel: 'about'}]);
  // A change keeps the old version's links (they come back ticked).
  await p.click('.item .open >> text=No phones in staff meeting'); await p.click('#viewChange');
  ok(await p.$eval('#fLinks input[type=checkbox]', x => x.checked), 'existing link ticked');
  await p.fill('#fTitle', 'No phones or laptops in staff meeting'); await p.click('#entryForm button[type=submit]'); await p.waitForTimeout(200);
  const nw = (await all()).find(e => e.title === 'No phones or laptops in staff meeting');
  eq([nw.supersedes, nw.links], ['LB-0002', [{to: 'LB-0001', rel: 'about'}]]);
  // Combine keeps the newer one and keeps the older as history.
  await p.click('.item .open >> text=Board prefers paper packets');
  await p.click('#viewHist button:text-is("Combine, keep the newer")'); await p.waitForTimeout(200);
  const [o6, o7] = [await store('entries/LB-0006'), await store('entries/LB-0007')];
  eq([o6.status, o6.supersededBy, o6.title], ['superseded', 'LB-0007', 'Board prefers paper packets'], 'older kept as history, text untouched');
  eq(o7.links, [{to: 'LB-0001', rel: 'about'}], 'newer keeps its links, no self or dead link');
  // Suggested link from the view, then unlink.
  await p.click('.item .open >> text=Board wants printed packets');
  ok((await hist()).includes('About: Weekly staff meeting'), 'out link shown');
  await p.click('#viewHist button[aria-label="Unlink Weekly staff meeting"]'); await p.waitForTimeout(200);
  eq((await store('entries/LB-0007')).links, [], 'unlinked');
  eq(errs, [], 'no page errors');
  await b.close(); console.log('links e2e ok: ' + n + ' checks');
})().catch(e => { console.error(e); process.exit(1); });
