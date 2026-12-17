// Unit tests for the weekly review and accomplishments. Run: node tests/review.test.js
const s=require('fs').readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
eval(s.slice(s.indexOf('// REVIEW-START'),s.indexOf('// REVIEW-END'))+';global.R={weekDigest,accomplishments}');
const a=require('assert'),now=new Date('2026-12-17T20:00:00Z'),d=n=>new Date(now.getTime()-n*864e5).toISOString();
let i=0;const E=(type,title,days,x={})=>({id:'LB-'+String(++i).padStart(4,'0'),type,title,status:'active',tags:[],createdAt:d(days),...x});
const L=[
 E('decision','Offsite location: Boulder',11,{tags:['offsite']}),
 E('decision','Offsite moves to Feb 26',1,{tags:['offsite']}),            // conflicts with the Boulder decision (same tag + word)
 E('decision','Staff meeting on Tuesdays',2,{tags:['meetings']}),          // no conflict
 E('metric','Hiring pipeline: 42',30,{tags:['hiring'],status:'superseded',supersededBy:'LB-0005'}),
 E('metric','Hiring pipeline: 51',3,{tags:['hiring'],supersedes:'LB-0004'}), // a change, not a conflict
 E('metric','eNPS: 31',40,{tags:['culture']}),
 E('metric','eNPS: 40',2,{tags:['culture']}),                               // both active: conflict
 E('win','Board praised the pre-read',1,{tags:['board']}),
 E('win','Priya shipped the scorecard',4,{tags:['hiring'],who:'Priya'}),
 E('commitment','Send deck',6,{tags:['board'],status:'done',due:'2026-12-14',doneAt:d(3)}),
 E('note','board prep',2,{tags:['board']}),E('note','board again',1,{tags:['board']}),
 E('note','vendor 1',20,{tags:['vendors']}),E('note','vendor 2',15,{tags:['vendors']}),E('note','vendor 3',12,{tags:['vendors']}),E('note','vendor 4',10,{tags:['vendors']}),
];
const w=R.weekDigest(L,now);
a.deepStrictEqual(w.changes.map(c=>[c.from.title,c.to.title]),[['Hiring pipeline: 42','Hiring pipeline: 51']]);
a.deepStrictEqual(w.conflicts.map(c=>[c.a.title,c.b.title]).sort(),[['Offsite location: Boulder','Offsite moves to Feb 26'],['eNPS: 31','eNPS: 40']]);
a.ok(w.subjects.some(t=>t.key==='board'&&t.dir==='up'&&t.now===4),'board rising');
a.ok(w.subjects.some(t=>t.key==='vendors'&&t.dir==='down'),'vendors gone quiet');
a.strictEqual(w.done.length,1);a.strictEqual(w.wins.length,2);
const y=R.accomplishments(L,new Date('2026-01-01').getTime(),now.getTime());
a.strictEqual(y.wins.length,2);a.strictEqual(y.closed,1);a.strictEqual(y.onTime,1);
const h=y.metrics.find(m=>m.name==='Hiring pipeline');a.deepStrictEqual([h.from,h.to,h.change,h.updates],['42','51',9,2]);
const n=y.metrics.find(m=>m.name==='eNPS');a.deepStrictEqual([n.from,n.to,n.change],['31','40',9]);
a.strictEqual(R.accomplishments(L,new Date('2026-01-01').getTime(),now.getTime(),'me').wins.length,1,'my own wins only');
a.deepStrictEqual(R.accomplishments(L,new Date('2026-01-01').getTime(),now.getTime(),'priya').wins.map(e=>e.title),['Priya shipped the scorecard']);
const q=R.accomplishments(L,d(10).length&&new Date(d(10)).getTime(),now.getTime());
a.deepStrictEqual(q.metrics.find(m=>m.name==='Hiring pipeline').from,'42','change counts from the value before the period');
console.log('review ok: 14 checks');
