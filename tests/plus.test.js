// Unit tests for check-backs, conflicts at save, battle rhythm, keep-in-touch, ledger, tidy, since and the meeting inbox. Run: node tests/plus.test.js
const s=require('fs').readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
const blk=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b));
eval(blk('// REVIEW-START','// REVIEW-END')+blk('// PLUS-START','// PLUS-END')+';global.P={extras,conflictsFor,checksDue,calibration,nextDue,lessonsFor,comingUp,quietPeople,ledger,tidyQueue,sinceDigest,cleanInbox,fromProposal}');
const a=require('assert'),now=new Date(2026,11,20,10),d=n=>new Date(now.getTime()-n*864e5).toISOString();
let i=0,n=0;const E=(type,title,x={})=>({id:'LB-'+String(++i).padStart(4,'0'),type,title,status:'active',tags:[],createdAt:d(1),...x});
const ok=(c,m)=>{a.ok(c,m);n++},eq=(x,y,m)=>{a.deepStrictEqual(x,y,m);n++};
// extras: caps, drops junk, keeps only known keys
const x=P.extras({expect:' Board approves ',confidence:'80',checkOn:'2027-03-01',cadence:'monthly',verbatim:'v'.repeat(900),aar:{improve:'Send pre-read early',bogus:'x'},transcript:'secret'});
eq(Object.keys(x).sort(),['aar','cadence','checkOn','confidence','expect','verbatim']);eq(x.verbatim.length,300);eq(x.aar,{improve:'Send pre-read early'});
eq(P.extras({confidence:20,checkOn:'soon',cadence:'hourly'}),{},'bad values dropped');
// conflicts at save
const L=[E('decision','Offsite in Boulder',{tags:['offsite']}),E('decision','Hiring freeze through Q1',{tags:['hiring']}),E('metric','eNPS: 31'),E('decision','Offsite budget set',{tags:['offsite'],status:'superseded'})];
eq(P.conflictsFor({type:'decision',title:'Offsite moves to Denver',tags:['offsite']},L).map(e=>e.title),['Offsite in Boulder']);
eq(P.conflictsFor({type:'decision',title:'Offsite moves to Denver',tags:[]},L).length,1,'untagged still checked');
eq(P.conflictsFor({type:'decision',title:'Offsite moves to Denver',tags:['vendors']},L).length,0,'different subject');
eq(P.conflictsFor({type:'metric',title:'eNPS: 40'},L).map(e=>e.title),['eNPS: 31']);
eq(P.conflictsFor({type:'commitment',title:'Offsite deck'},L).length,0);
// check-backs and calibration
const D=[E('decision','A',{checkOn:'2026-12-19'}),E('decision','B',{checkOn:'2026-12-21'}),E('decision','C',{checkOn:'2026-12-01',outcomeHit:'yes'}),
 ...[['yes',90],['yes',90],['no',90],['partly',60],['no',60]].map(([h,c],k)=>E('decision','cal'+k,{outcomeHit:h,confidence:c}))];
eq(P.checksDue(D,now).map(e=>e.title),['A']);
const c=P.calibration(D);eq(c.n,5);eq(c.bands[2],{lo:85,hi:99,n:3,said:90,hit:67});eq(c.bands[0].hit,25);
// battle rhythm
eq(P.nextDue('2026-12-15','weekly','2026-12-20'),'2026-12-22');eq(P.nextDue('2026-01-31','monthly','2026-02-01'),'2026-02-28');
eq(P.nextDue('2026-12-20','quarterly','2026-12-20'),'2027-03-20');eq(P.nextDue('2026-12-20','bogus','2026-12-20'),'2026-12-20');
const R=[E('rhythm','Quarterly board meeting',{cadence:'quarterly',due:'2027-01-02',tags:['board']}),E('rhythm','Weekly staff',{cadence:'weekly',due:'2026-12-30'}),
 E('lesson','Send the board pre-read 48 hours out',{tags:['board']}),E('lesson','Staff runs long when updates are read aloud'),E('lesson','Unrelated vendor lesson')];
eq(P.comingUp(R,now).map(u=>[u.r.title,u.lessons.map(l=>l.title)]),[['Quarterly board meeting',['Send the board pre-read 48 hours out']]],'weekly staff is outside its 2-day lead');
eq(P.lessonsFor(R[1],R).map(l=>l.title),['Staff runs long when updates are read aloud']);
// keep in touch
const Q=[E('person','Marcus likes a pre-brief',{who:'Marcus',cadence:'monthly',createdAt:d(80)}),E('commitment','Send Marcus the plan',{who:'marcus',createdAt:d(40)}),
 E('person','Ana',{cadence:'monthly',createdAt:d(50),lastContact:d(3)}),E('person','Lee',{who:'Lee',createdAt:d(200)})];
eq(P.quietPeople(Q,now).map(q=>[q.name,q.days]),[['Marcus',40]]);
// ledger
const G=[E('commitment','Deck',{who:'Dana',due:'2026-12-18'}),E('waiting','Budget',{who:'dana '}),E('waiting','Plan',{who:'Priya'}),E('commitment','Old',{who:'Dana',status:'done'})];
eq(P.ledger(G,now).map(r=>[r.who,r.owe.length,r.owed.length,r.late]),[['Dana',1,1,1],['Priya',0,1,0]]);
// tidy
const T=[E('note','stale',{reviewedAt:d(120),createdAt:d(120)}),E('waiting','long wait',{createdAt:d(20)}),E('commitment','late',{due:'2026-12-10'}),E('note','fresh'),E('rhythm','r',{due:'2026-12-01',cadence:'weekly'})];
eq(P.tidyQueue(T,now).map(t=>[t.e.title,t.why]),[['late','overdue'],['long wait','waiting'],['stale','stale']]);
eq(P.tidyQueue(T,now,[T[2].id]).length,2,'skipped ones leave the queue');
// since
const S=[E('decision','Old',{createdAt:d(30)}),E('decision','New call',{createdAt:d(5)}),E('commitment','Done thing',{status:'done',doneAt:d(2),createdAt:d(40)}),E('deadline','Late',{due:'2026-12-01',createdAt:d(40)})];
const sd=P.sinceDigest(S,'2026-12-10',now);eq([sd.added,sd.decisions.length,sd.done.length,sd.overdue.length],[1,1,1,1]);
// inbox: only short fields survive, never a transcript
const ib=P.cleanInbox([{pid:'p1',type:'commitment',title:'Send Dana the deck',transcript:'whole meeting text',verbatim:'x'.repeat(999),meeting:{title:'Staff',tool:'Zoom',date:'2026-12-18',url:'javascript:alert(1)',raw:'x'}},{pid:'p2',title:' '},null]);
eq(ib.length,1);ok(!('transcript' in ib[0]),'transcript dropped');eq(ib[0].verbatim.length,300);eq(ib[0].meeting,{title:'Staff',tool:'Zoom',date:'2026-12-18',url:''});
const fp=P.fromProposal({...ib[0],meeting:{title:'Staff',tool:'Zoom',date:'2026-12-18',url:'https://zoom.us/rec/1'}});
eq([fp.source,fp.sourceUrl,fp.surface],['Staff (Zoom), 2026-12-18','https://zoom.us/rec/1','sweep']);
eq(P.cleanInbox(Array.from({length:130},(_,k)=>({pid:'p'+k,title:'t'}))).length,100,'capped');
eq(P.extras({role:'  CEO '+'x'.repeat(99)}).role.length,60,'role capped');eq(P.extras({role:'  '}),{},'blank role dropped');
eq(P.fromProposal(P.cleanInbox([{pid:'r',title:'t',who:'Dan',role:'CEO'}])[0]).role,'CEO','role kept from sweep');
console.log('plus ok: '+n+' checks');
