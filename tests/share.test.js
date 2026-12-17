const s=require('fs').readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
const code=s.slice(s.indexOf('// SHARE-START'),s.indexOf('// SHARE-END'));
eval(code+';global.T={sharesWith,sharePlan,copyOf,stable}');
const a=require('assert'),P=['HR','Legal'];
const E=[{id:'LB-0001',status:'active',tags:['board']},{id:'LB-0002',status:'active',tags:['board','HR']},{id:'LB-0003',status:'active',tags:['hiring']},{id:'LB-0004',status:'superseded',tags:['board']},{id:'LB-0005',status:'done',tags:['hr','board']},{id:'LB-0006',status:'active',tags:[]},{id:'../x',status:'active',tags:['board']}];
const plan=g=>T.sharePlan(E,{u1:g},P).u1.map(e=>e.id);
a.deepStrictEqual(plan({tags:['board']}),['LB-0001']);                 // private HR blocks, superseded excluded, bad id excluded
a.deepStrictEqual(plan({tags:['board','HR']}),['LB-0001','LB-0002','LB-0005']); // holds HR (case-insensitive), done included
a.deepStrictEqual(plan({tags:['HR']}),['LB-0002','LB-0005']);
a.deepStrictEqual(plan({tags:[],open:true}),['LB-0001','LB-0003','LB-0006']); // open never includes private
a.deepStrictEqual(plan({tags:['HR'],open:true}),['LB-0001','LB-0002','LB-0003','LB-0005','LB-0006']);
a.deepStrictEqual(plan({tags:[]}),[]);
a.deepStrictEqual(T.sharePlan(E,{'bad/uid':{open:true}},P),{});
a.deepStrictEqual(T.copyOf({id:'LB-1',title:'x',surface:'app',supersedes:'LB-0',detail:''}),{id:'LB-1',title:'x'});
a.strictEqual(T.stable({b:1,a:2}),T.stable({a:2,b:1}));
// basic cases passed

// ---- Owner's rule: any Private tag on an entry locks it to people who hold that tag ----
const see = (tags, g, priv = ['HR', 'Legal', 'Health', 'Pay'], status = 'active') => T.sharesWith({id: 'LB-0100', status, tags}, g, priv);
const cases = [
  // [name, entry tags, grant, expected]
  ['3 tags, 1 private, person has the 2 shareable', ['board', 'Q4', 'HR'], {tags: ['board', 'Q4']}, false],
  ['3 tags, 1 private, person has only the private', ['board', 'Q4', 'HR'], {tags: ['HR']}, true],
  ['3 tags, 1 private, person has all', ['board', 'Q4', 'HR'], {tags: ['board', 'Q4', 'HR']}, true],
  ['2 private tags, person has one', ['HR', 'Legal'], {tags: ['HR']}, false],
  ['2 private tags, person has both', ['HR', 'Legal'], {tags: ['HR', 'Legal']}, true],
  ['private tag in different case', ['hr', 'board'], {tags: ['board']}, false],
  ['grant in different case', ['HR'], {tags: ['hr']}, true],
  ['all-shareable switch never opens private', ['board', 'HR'], {tags: [], open: true}, false],
  ['all-shareable switch + subject still blocked by private', ['board', 'Pay'], {tags: ['board'], open: true}, false],
  ['all-shareable switch opens plain entry', ['board'], {tags: [], open: true}, true],
  ['custom private tag (M&A) blocks', ['board', 'M&A'], {tags: ['board']}, false, ['HR', 'M&A']],
  ['tag moved to Shareable no longer blocks', ['board', 'HR'], {tags: ['board']}, true, ['Legal']],
  ['no subjects picked shares nothing', ['board'], {tags: []}, false],
  ['untagged entry is never shared by subject', [], {tags: ['board']}, false],
  ['missing tags field', undefined, {tags: ['board'], open: true}, true],
];
for (const [name, tags, g, want, priv] of cases) a.strictEqual(see(tags, g, priv), want, name);
a.strictEqual(see(['HR'], {tags: ['HR']}, undefined, 'superseded'), false, 'replaced entries are never shared');

// ---- Property check: 5,000 random entries and grants; a Private tag the person lacks must never leak ----
let seed = 7; const rnd = n => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) % n; }; // mulberry32
const POOL = ['board', 'Q4', 'hiring', 'HR', 'hr', 'Legal', 'Health', 'Pay', 'M&A', 'offsite'], PRIV = ['HR', 'Legal', 'Health', 'Pay', 'M&A'];
const pick = () => [...new Set(Array.from({length: rnd(4)}, () => POOL[rnd(POOL.length)]))];
const low = x => String(x).toLowerCase(), isP = t => PRIV.map(low).includes(low(t));
let shared = 0;
for (let i = 0; i < 5000; i++) {
  const e = {id: 'LB-' + i, status: ['active', 'done', 'superseded'][rnd(3)], tags: pick()}, g = {tags: pick(), open: !!rnd(2)};
  const got = T.sharesWith(e, g, PRIV);
  if (!got) continue; shared++;
  a.ok(e.status !== 'superseded', 'superseded leaked');
  for (const t of e.tags.filter(isP)) a.ok(g.tags.map(low).includes(low(t)), `private ${t} leaked to ${JSON.stringify(g)}`);
}
a.ok(shared > 500, 'property run shared too little to be meaningful: ' + shared);
console.log(`share ok: ${cases.length + 1} named cases, 5000 random checks (${shared} shared, 0 leaks)`);
