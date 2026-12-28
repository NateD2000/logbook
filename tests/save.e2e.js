// End-to-end: auto-save and undo in Ask, settings, Saved for you, Needs you, Top of mind, backfill, light index. Run: node tests/save.e2e.js
const {chromium} = require('playwright'), path = require('path'), a = require('assert');
const APP = 'file://' + path.join(__dirname, '..', process.env.LOGBOOK_DIST ? 'dist' : 'app', 'index.html');
const ago = n => new Date(Date.now() - n * 864e5).toISOString();
const E = (n, type, title, x = {}) => ({id: 'LB-' + String(n).padStart(4, '0'), type, title, tags: [], status: 'active', createdAt: ago(3), reviewedAt: ago(3), ...x});
const ENTRIES = [E(1, 'waiting', 'Q1 hiring budget', {who: 'Dana', needs: 'approval', tags: ['hiring']}), E(2, 'waiting', 'Which offsite city', {who: 'Dana', needs: 'decision'}), E(3, 'waiting', 'Plan from Priya', {who: 'Priya'}),
  E(4, 'guidance', 'Dana wants the ask first', {who: 'Dana'}), E(5, 'guidance', 'Faded rule', {createdAt: ago(300), reviewedAt: ago(300)}), E(6, 'idea', 'Wrong idea', {auto: true, detail: 'erase me'}), E(7, 'win', 'Good win', {auto: true}),
  {id: 'LB-0009', status: 'removed', auto: true, removedAt: ago(1), reviewedAt: ago(1)}];
const INBOX = {items: [{pid: 'b1', type: 'win', title: 'Cut close time in half', origin: 'backfill', meeting: {title: 'Email from Dana', tool: 'Gmail', date: '2026-03-02', url: 'https://mail.google.com/x'}}]};
function mock({entries, store: extra, team}) {
  const store = new Map(entries.map(x => ['entries/' + x.id, x])); for (const [k, v] of extra) store.set(k, v);
  const subs = [], fire = () => subs.forEach(s => s());
  const snapDoc = p => ({id: p.split('/').pop(), exists: store.has(p), data: () => store.get(p), metadata: {fromCache: false}});
  const docs = c => [...store.keys()].filter(k => k.startsWith(c + '/') && k.split('/').length === c.split('/').length + 1).map(snapDoc);
  const db = {collection: c => ({get: async () => ({docs: docs(c)}), onSnapshot: f => { const s = () => f({docs: docs(c), metadata: {fromCache: false}}); subs.push(s); setTimeout(s, 5); return () => {}; }}),
    doc: p => ({get: async () => snapDoc(p), set: async d => { store.set(p, JSON.parse(JSON.stringify(d))); fire(); }, update: async d => { store.set(p, {...store.get(p), ...d}); fire(); }, delete: async () => { store.delete(p); fire(); }, onSnapshot: f => { const s = () => f(snapDoc(p)); subs.push(s); setTimeout(s, 5); return () => {}; }})};
  const user = {canEdit: async () => team !== 'mate', id: async () => 'u1', profiles: async () => ({u1: {name: 'Dana Lee'}}), search: async () => []};
  const sample = async (m, o) => { window.__sys = m[0].content; const [name, args] = window.__call; try { window.__res = await o.tools.find(t => t.name === name).execute(args); } catch (e) { window.__res = {error: e.message}; } return {text: 'ok'}; };
  window.__store = store; window.claude = {use: async n => ({db, user, sample})[n] || null};
}
(async () => {
  const b = await chromium.launch(), errs = []; let n = 0;
  const ok = (c, m) => { a.ok(c, m); n++; }, eq = (x, y, m) => { a.deepStrictEqual(x, y, m); n++; };
  const open = async o => { const p = await b.newPage({viewport: {width: 1200, height: 900}}); p.on('pageerror', x => errs.push(x.message)); await p.addInitScript(mock, o); await p.goto(APP); await p.waitForFunction(() => document.querySelector('#list .item')); return p; };
  const personal = (async () => {
    const p = await open({entries: ENTRIES, store: [['meta/inbox', INBOX], ['meta/counter', {next: 3}], ['meta/settings', {restricted: ['HR'], neverSave: ['M&A']}], ['meta/grants', {people: {}}]]});
    const get = k => p.evaluate(k => window.__store.get(k), k), all = () => p.evaluate(() => [...window.__store].filter(([k]) => k.startsWith('entries/')).map(([, v]) => v));
    const tool = (name, args) => p.evaluate(async c => { window.__call = c; window.__res = null; document.getElementById('askIn').value = 'x'; document.getElementById('ask').requestSubmit(); while (!window.__res) await new Promise(r => setTimeout(r, 10)); await new Promise(r => setTimeout(r, 30)); return window.__res; }, [name, args]);
    const plain = {type: 'commitment', title: 'Send the board deck', plain: true};
    // Default is ask: a card, nothing written.
    ok((await tool('draft_entry', plain)).shown, 'asks by default'); eq((await all()).length, 8);
    ok(await p.evaluate(() => window.__sys.includes('Dana wants the ask first') && !window.__sys.includes('"Faded rule"')), 'top of mind reaches Ask');
    // Settings: one tap to auto, person notes have no Auto.
    await p.click('#setBtn'); await p.click('#sAutoAll'); eq(await p.$$eval('#sCatch [aria-label="Person note"] button', x => x.map(y => y.textContent)), ['Off', 'Ask']);
    await p.fill('#sChatIn', '#leadership'); await p.press('#sChatIn', 'Enter'); await p.check('#sChatAuto'); await p.waitForTimeout(550);
    await p.$eval('#sCatch', x => x.scrollIntoView({block: 'center'})); await p.screenshot({path: '/tmp/claude-0/rev/settings.png'});
    const st = await get('meta/settings'); ok(st.autoSave.includes('commitment') && !st.autoSave.includes('person')); eq([st.sweepChats, st.sweepChatsAuto], [['#leadership'], true]); await p.click('#setClose');
    // Auto-save writes and marks it; a number freed by removal is never reused; Undo erases the text.
    ok((await tool('draft_entry', plain)).saved); let e = (await all()).find(x => x.title === plain.title); eq([e.auto, e.id], [true, 'LB-0010']);
    await p.click('#log .card:last-child button:text-is("Undo")'); await p.waitForTimeout(100); eq(Object.keys(await get('entries/LB-0010')).sort(), ['auto', 'id', 'removedAt', 'reviewedAt', 'status']);
    ok(!(await p.textContent('#list')).includes(plain.title), 'gone from the list');
    // Private, never-save and someone else's promise don't auto-save.
    const before = (await all()).length; ok((await tool('draft_entry', {type: 'decision', title: 'HR review moves', plain: true})).shown); ok((await tool('draft_entry', {...plain, title: 'Marcus sends the plan', plain: false})).shown); ok(/never-save/.test((await tool('draft_entry', {...plain, title: 'Close the M&A deal'})).error)); eq((await all()).length, before);
    // Saved for you: keep one, remove the other.
    await p.click('#patBtn'); ok((await p.textContent('#patBody')).includes('Saved for you')); await p.screenshot({path: '/tmp/claude-0/rev/autos.png'});
    await p.click('[aria-label="Remove: Wrong idea"]'); await p.click('[aria-label="Keep: Good win"]'); await p.waitForTimeout(100);
    eq([(await get('entries/LB-0006')).status, (await get('entries/LB-0006')).detail], ['removed', undefined]); ok((await get('entries/LB-0007')).autoKept); ok(!(await p.textContent('#patBody')).includes('Saved for you'));
    // Top of mind: pin the faded one, take the other off.
    await p.click('#patTabs button:text-is("Top of mind")'); await p.click('[aria-label="Pin: Faded rule"]'); await p.click('[aria-label="Take off: Dana wants the ask first"]'); await p.waitForTimeout(100);
    eq([(await get('entries/LB-0005')).pin, (await get('entries/LB-0004')).pin], ['on', 'off']); await p.screenshot({path: '/tmp/claude-0/rev/top.png'});
    await p.click('#patClose');
    // Needs a decision: recorded by the member in a personal Logbook.
    eq(await p.textContent('#needsBtn'), 'Waiting on a decision (2)'); await p.click('#needsBtn');
    await p.click('#patBody button:text-is("Decide")');
    ok((await p.textContent('#patBody')).includes('Type the answer first'), 'a decision needs an answer'); await p.click('#patClose');
    // New entry: needs saved from the form.
    await p.click('#newBtn'); await p.selectOption('#fType', 'waiting'); await p.selectOption('#fNeeds', 'approval'); await p.fill('#fTitle', 'Vendor contract'); await p.fill('#fWho', 'Dana'); await p.click('#entryForm button[type=submit]'); await p.waitForTimeout(100);
    eq((await all()).find(x => x.title === 'Vendor contract').needs, 'approval');
    // Backfill keeps its own date.
    await p.click('#inboxBtn'); await p.click('#inboxList button:text-is("Accept")'); await p.waitForTimeout(100); e = (await all()).find(x => x.title === 'Cut close time in half'); eq([e.createdAt.slice(0, 10), e.surface, e.reviewedAt > ago(1)], ['2026-03-02', 'backfill', true]); await p.click('#inboxClose');
    // Light index written, without the removed entry's text.
    await p.waitForFunction(() => { const x = window.__store.get('meta/index'); return x && JSON.stringify(x).includes('Vendor contract'); }, null, {timeout: 5000}); const ix = await get('meta/index'); ok(!JSON.stringify(ix).includes('Wrong idea')); eq(ix.top, ['LB-0005']); eq(ix.last, 'LB-0012');
    // Wipe leaves nothing behind, index included.
    await p.click('#setBtn'); await p.fill('#wipeConfirm', 'DELETE'); await p.click('#wipeBtn'); await p.waitForTimeout(3000); eq(await p.evaluate(() => [...window.__store.keys()]), [], 'wipe is complete');
  })();
  const teamRun = (async () => {
    const base = {entries: ENTRIES.slice(0, 3), store: [['team/config', {team: true, setupDone: true}], ['meta/settings', {restricted: ['HR'], autoSave: ['commitment']}]]};
    const [p, m] = await Promise.all([open({...base, team: 'owner'}), open({...base, team: 'mate'})]);
    const all = () => p.evaluate(() => [...window.__store].filter(([k]) => k.startsWith('entries/')).map(([, v]) => v));
    await p.waitForTimeout(100); eq(await p.textContent('#needsBtn'), 'Needs you (2)'); await p.click('#needsBtn'); ok(!(await p.textContent('#patTabs')).includes('Top of mind'), 'no shared rules in a Team Logbook'); await p.screenshot({path: '/tmp/claude-0/rev/needs.png'});
    await p.fill('[aria-label="Answer or note for: Q1 hiring budget"]', 'Up to 3 hires'); await p.click('#patBody button:text-is("Approve")'); await p.waitForTimeout(150);
    const r = (await all()).find(e => e.id === 'LB-0001'), dec = (await all()).find(e => e.type === 'decision'); eq([r.status, r.answer, r.answerNote, r.answeredBy], ['done', 'approved', 'Up to 3 hires', 'Dana Lee']); eq([dec.title, dec.detail, dec.links], ['Approved: Q1 hiring budget', 'Up to 3 hires', [{to: 'LB-0001', rel: 'about'}]]);
    await p.click('#patBody button:text-is("Discuss")'); await p.waitForTimeout(100); const q = (await all()).find(e => e.id === 'LB-0002'); eq([q.status, q.answer], ['active', 'discuss']);
    await m.waitForTimeout(100); await m.click('#needsBtn'); eq(await m.$$eval('#patBody .pcard button', x => x.length), 0, 'teammates see but cannot answer'); ok((await m.textContent('#patBody')).includes('Only owners can answer'));
    await m.waitForTimeout(2800); ok(!(await m.evaluate(() => window.__store.has('meta/index'))), 'teammates do not write the index');
  })();
  await Promise.all([personal, teamRun]);
  await b.close(); eq(errs, [], 'page errors'); console.log('save e2e ok: ' + n + ' checks');
})().catch(x => { console.error(x.message, x.stack.split('\n').filter(l => l.includes('save.e2e')).slice(0, 2).join('')); process.exit(1); });
