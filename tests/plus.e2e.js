// End-to-end: meeting inbox, conflict at save, decision check-back, battle rhythm, tidy, briefs. Run: node tests/plus.e2e.js
const {chromium} = require('playwright'), path = require('path'), a = require('assert');
const APP = 'file://' + path.join(__dirname, '..', process.env.LOGBOOK_DIST ? 'dist' : 'app', 'index.html');
const ago = n => new Date(Date.now() - n * 864e5).toISOString(), day = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const E = (n, type, title, x = {}) => ({id: 'LB-' + String(n).padStart(4, '0'), type, title, tags: [], status: 'active', createdAt: ago(3), reviewedAt: ago(3), ...x});
const ENTRIES = [E(1, 'decision', 'Offsite in Boulder', {tags: ['offsite']}), E(2, 'decision', 'Hiring freeze through Q1', {tags: ['hiring'], expect: 'Burn drops 10%', confidence: 80, checkOn: day(-1)}),
  E(3, 'rhythm', 'Quarterly board meeting', {cadence: 'quarterly', due: day(5), tags: ['board']}), E(4, 'lesson', 'Send the board pre-read 48 hours out', {tags: ['board']}),
  E(5, 'note', 'Old vendor note', {createdAt: ago(200), reviewedAt: ago(200)}), E(6, 'waiting', 'Budget from Priya', {who: 'Priya', createdAt: ago(20), due: day(-2)})];
const INBOX = {items: [
  {pid: 'z1', type: 'commitment', title: 'Send Dana the board deck', who: 'Dana', role: 'CFO', due: day(4), tags: ['board'], verbatim: "I'll get you the deck by Thursday", saidBy: 'Nate', meeting: {title: 'Staff sync', tool: 'Zoom', date: day(-1), url: 'https://zoom.us/rec/abc'}, transcript: 'SHOULD NEVER BE KEPT'},
  {pid: 'z2', type: 'decision', title: 'Offsite moves to Denver', tags: ['offsite'], meeting: {title: 'Staff sync', tool: 'Zoom'}},
  {pid: 'z3', type: 'idea', title: 'Maybe a newsletter', meeting: {title: 'Staff sync', tool: 'Zoom'}}]};
function mock({entries, store: extra}) {
  const store = new Map(entries.map(x => ['entries/' + x.id, x])); for (const [k, v] of extra) store.set(k, v);
  const subs = [], fire = () => subs.forEach(s => s());
  const snapDoc = p => ({id: p.split('/').pop(), exists: store.has(p), data: () => store.get(p), metadata: {fromCache: false}});
  const docs = c => [...store.keys()].filter(k => k.startsWith(c + '/') && k.split('/').length === c.split('/').length + 1).map(snapDoc);
  const db = {collection: c => ({get: async () => ({docs: docs(c)}), onSnapshot: f => { const s = () => f({docs: docs(c)}); subs.push(s); setTimeout(s, 5); return () => {}; }}),
    doc: p => ({get: async () => snapDoc(p), set: async d => { store.set(p, JSON.parse(JSON.stringify(d))); fire(); }, update: async d => { store.set(p, {...store.get(p), ...d}); fire(); }, delete: async () => { store.delete(p); fire(); }, onSnapshot: f => { const s = () => f(snapDoc(p)); subs.push(s); setTimeout(s, 5); return () => {}; }})};
  const user = {canEdit: async () => true, id: async () => 'u1', profiles: async () => ({})};
  window.__store = store; window.claude = {use: async n => n === 'db' ? db : n === 'user' ? user : null};
}
(async () => {
  const b = await chromium.launch(), errs = []; let n = 0;
  const ok = (c, m) => { a.ok(c, m); n++; }, eq = (x, y, m) => { a.deepStrictEqual(x, y, m); n++; };
  const p = await b.newPage({timezoneId: 'America/Denver'}); p.on('pageerror', x => errs.push(x.message));
  await p.addInitScript(mock, {entries: ENTRIES, store: [['meta/inbox', INBOX], ['meta/settings', {restricted: ['HR']}]]});
  await p.goto(APP); await p.waitForTimeout(400);
  const store = k => p.evaluate(k => window.__store.get(k), k), all = () => p.evaluate(() => [...window.__store].filter(([k]) => k.startsWith('entries/')).map(([, v]) => v));
  // Inbox: button shows the count; edit then accept; conflict offers a change; reject.
  eq(await p.textContent('#inboxBtn'), 'From meetings (3)');
  await p.click('#inboxBtn'); await p.waitForTimeout(100);
  eq(await p.$$eval('#inboxList .pcard', x => x.length), 3);
  await p.screenshot({path: '/tmp/claude-0/rev/inbox.png'});
  ok(await p.$eval('#inboxList', x => x.textContent.includes('May conflict with "Offsite in Boulder"')), 'conflict shown on proposal');
  await p.fill('#ib_z1_title', 'Send Dana the Q1 board deck'); eq(await p.inputValue('#ib_z1_role'), 'CFO'); await p.fill('#ib_z1_role', 'Chief Financial Officer');
  await p.click('#inboxList .pcard:nth-child(1) button:text-is("Accept")'); await p.waitForTimeout(200);
  const deck = (await all()).find(e => e.title === 'Send Dana the Q1 board deck');
  eq([deck.who, deck.role, deck.source, deck.sourceUrl, deck.verbatim, deck.saidBy, deck.surface], ['Dana', 'Chief Financial Officer', 'Staff sync (Zoom), ' + day(-1), 'https://zoom.us/rec/abc', "I'll get you the deck by Thursday", 'Nate', 'sweep']);
  ok(!JSON.stringify(await store('meta/inbox')).includes('SHOULD NEVER'), 'transcript not kept in the inbox');
  await p.click('#inboxList button:text-is("Accept as a change to it")'); await p.waitForTimeout(200);
  eq((await store('entries/LB-0001')).status, 'superseded', 'old decision replaced');
  await p.click('#inboxList button:text-is("Reject")'); await p.waitForTimeout(200);
  eq((await store('meta/inbox')).items, [], 'inbox emptied');
  ok(!(await all()).some(e => e.title === 'Maybe a newsletter'), 'rejected one never saved');
  ok(await p.$eval('#inboxBtn', x => x.hidden), 'button hides when empty');
  await p.click('#inboxClose');
  // Decision check-back: record the outcome.
  await p.click('.item .open >> text=Hiring freeze through Q1');
  ok(await p.$eval('#viewExtra', x => x.textContent.includes('Time to check')), 'check-back due');
  await p.fill('#vOutcome', 'Burn dropped 7%'); await p.click('#viewExtra button:text-is("Partly")'); await p.waitForTimeout(200);
  eq([(await store('entries/LB-0002')).outcomeHit, (await store('entries/LB-0002')).outcome], ['partly', 'Burn dropped 7%']);
  await p.click('#viewClose');
  // Conflict at save in New entry.
  await p.click('#newBtn'); await p.selectOption('#fType', 'decision'); await p.fill('#fTitle', 'Hiring freeze lifted'); await p.fill('#fRole', 'CEO'); await p.fill('#fTags', 'hiring');
  await p.fill('#fExpect', 'Two hires by March'); await p.selectOption('#fConf', '70');
  await p.click('#entryForm button[type=submit]'); await p.waitForTimeout(100);
  await p.screenshot({path: '/tmp/claude-0/rev/conflict.png'});
  ok(await p.$eval('#entryConflict', x => !x.hidden && x.textContent.includes('Hiring freeze through Q1')), 'conflict shown before save');
  await p.click('#entryConflict button:text-is("Save as a change to this")'); await p.waitForTimeout(200);
  const lifted = (await all()).find(e => e.title === 'Hiring freeze lifted');
  eq([lifted.supersedes, lifted.role, lifted.expect, lifted.confidence, lifted.checkOn], ['LB-0002', 'CEO', 'Two hires by March', 70, day(90)]);
  // Double submit: two quick Saves make one entry.
  await p.click('#newBtn'); await p.selectOption('#fType', 'note'); await p.fill('#fTitle', 'Double click test');
  await p.evaluate(() => { const f = document.getElementById('entryForm'); f.requestSubmit(); f.requestSubmit(); }); await p.waitForTimeout(200);
  eq((await all()).filter(e => e.title === 'Double click test').length, 1, 'double submit saves once');
  // Battle rhythm: lessons show, Held it moves the date a quarter on.
  await p.click('.item .open >> text=Quarterly board meeting');
  ok(await p.$eval('#viewExtra', x => x.textContent.includes('Send the board pre-read 48 hours out')), 'lesson linked to the event');
  await p.click('#viewExtra button:text-is("Held it: set the next date")'); await p.waitForTimeout(200);
  ok((await store('entries/LB-0003')).due > day(80), 'next date set');
  await p.click('#viewClose');
  // Waiting-on: nudge button present.
  await p.click('.item .open >> text=Budget from Priya');
  ok(await p.$('#viewExtra button:text-is("Draft a nudge")'), 'nudge offered on a late waiting-on'); await p.click('#viewClose');
  // This week shows check-backs and reach out; Patterns shows who owes whom.
  await p.click('#patBtn'); await p.waitForTimeout(100);
  ok(await p.$eval('#patBody', x => x.textContent.includes('Decisions to check')), 'week view has check-backs');
  // Tidy: overdue waiting-on first; Done closes it.
  await p.click('#patTabs button:text-is("Tidy")');
  ok(await p.$eval('#patBody', x => x.textContent.includes('Budget from Priya') && x.textContent.includes('Past its date')), 'overdue first');
  await p.click('#patBody button:text-is("Done")'); await p.waitForTimeout(200);
  eq((await store('entries/LB-0006')).status, 'done');
  ok(await p.$eval('#patBody', x => x.textContent.includes('Old vendor note')), 'stale item next');
  await p.click('#patBody button:text-is("Still true")'); await p.waitForTimeout(200);
  ok((await store('entries/LB-0005')).reviewedAt > ago(1), 'reviewed now');
  // Briefs: since a date.
  await p.click('#patTabs button:text-is("Briefs")');
  await p.fill('#patBody input[type=date]', day(-10)); await p.$eval('#patBody input[type=date]', x => x.dispatchEvent(new Event('change')));
  ok(await p.$eval('#patBody', x => /new entries, \d+ decisions/.test(x.textContent)), 'since digest shown');
  await p.screenshot({path: '/tmp/claude-0/rev/briefs.png'});
  // Settings: meeting sweep toggle saves to meta/sweep.
  await p.click('#patClose'); await p.click('#setBtn'); await p.check('#sSweepAuto'); await p.waitForTimeout(200);
  eq((await store('meta/sweep')).auto, true);
  await b.close();
  eq(errs, [], 'page errors');
  console.log('plus e2e ok: ' + n + ' checks');
})().catch(x => { console.error(x.message); process.exit(1); });
