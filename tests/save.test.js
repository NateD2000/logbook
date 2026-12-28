// Unit tests for the save matrix, undo, top of mind, the Needs you list, the light index and backfill dates. Run: node tests/save.test.js
const s=require('fs').readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
const blk=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b));
eval('let settings={restricted:[]};const DEFAULTS={restricted:["HR","Legal","Health","Pay"]};'+['RESTRICT','SHARE','REVIEW','PLUS','SAVE'].map(b=>blk('// '+b+'-START','// '+b+'-END')).join('\n')+';global.P={saveRule,kindMode,setKind,canUndo,tombstone,topOfMind,buildIndex,needsList,samePerson,fromProposal,cleanInbox,extras,AUTO_OK}');
const a=require('assert'),now=new Date(2026,11,28,10),d=n=>new Date(now.getTime()-n*864e5).toISOString();
let i=0,n=0;const E=(type,title,x={})=>({id:'LB-'+String(++i).padStart(4,'0'),type,title,status:'active',tags:[],createdAt:d(1),reviewedAt:d(1),...x});
const ok=(c,m)=>{a.ok(c,m);n++},eq=(x,y,m)=>{a.deepStrictEqual(x,y,m);n++};
const all=['commitment','decision','deadline','waiting','person','lesson','idea','metric','definition','win','rhythm','guidance','note'];
const st={catch:all,autoSave:[...all],stopAsking:[],restricted:['HR','Legal','Health','Pay'],neverSave:['M&A']};
const how=(f,o={})=>P.saveRule({type:'commitment',title:'Send the board deck',plain:true,...f},{st,list:[],...o}).how;
// Never beats everything, including Private and Auto.
eq(how({title:'The M&A target signs Friday'}),'never');eq(how({title:'Legal reviews the M&A deal'}),'never');
for(const t of ['Wifi password is hunter2','Account number 12345678','Card 4111 1111 1111 1111','SSN 123-45-6789'])eq(how({title:t}),'never',t);
eq(how({title:'Reset every password by Friday'}),'auto','talking about passwords is fine');
// Ask rows.
eq(how({title:'Ana may need a PIP'}),'ask','HR hint');eq(how({tags:['Legal']}),'ask');
for(const type of ['person','guidance','note'])eq(how({type}),'ask',type+' asks even if set to auto');
eq(how({}, {team:true}),'ask');eq(how({}, {st:{...st,teamLink:{url:'https://claude.ai/artifact/x',types:['commitment']}}}),'ask','team copy by kind');
eq(how({tags:['Board']}, {st:{...st,teamLink:{url:'https://claude.ai/artifact/x',tags:['board']}}}),'ask','team copy by tag');
eq(how({tags:['board']}, {people:{u1:{tags:['Board']}}}),'ask','shared subject');eq(how({}, {people:{u1:{open:true,tags:[]}}}),'ask','shared with everything');eq(how({tags:['x']}, {people:{u1:{tags:['board']}}}),'auto','not shared');
eq(how({type:'decision',title:'Offsite moves to Denver'}, {list:[E('decision','Offsite in Boulder')]}),'ask','conflict');eq(how({supersedes:'LB-0001'}),'ask');
eq(how({verbatim:'I will do it'}),'ask');eq(how({plain:false}),'ask');eq(how({plain:undefined}),'ask');eq(how({plain:'true'}),'ask','only a real true counts');
eq(how({meeting:{title:'Staff'}}),'inbox');eq(how({}),'auto');
eq(how({}, {st:{...st,autoSave:[]}}),'ask','default asks');eq(how({}, {st:{...st,stopAsking:['commitment']}}),'ask','muted never saves on its own');eq(how({}, {st:{...st,catch:[]}}),'ask','off never saves on its own');
// Settings switch.
let k=P.setKind(st,'win','off');eq(P.kindMode('win',k),'off');k=P.setKind(k,'win','auto');eq(P.kindMode('win',k),'auto');k=P.setKind(k,'win','ask');eq(P.kindMode('win',k),'ask');
eq(P.kindMode('person',P.setKind(st,'person','auto')),'ask','person can not be auto');eq(P.kindMode('win',P.setKind({...st,stopAsking:['win']},'win','ask')),'ask','unmuted by choosing');
// Undo: only unreviewed auto-saves; nothing of the text survives.
const au=E('idea','Secret idea',{auto:true,detail:'text',who:'Dana',tags:['x']});
ok(P.canUndo(au));for(const x of [{auto:false},{autoKept:d(0)},{status:'done'},{status:'superseded'}])ok(!P.canUndo({...au,...x}));ok(!P.canUndo(null));
eq(Object.keys(P.tombstone(au,d(0))).sort(),['auto','id','removedAt','reviewedAt','status']);
// Top of mind: use raises, time fades, pin holds, off removes, cap 10.
const T=[E('guidance','fresh'),E('guidance','old unused',{createdAt:d(200),reviewedAt:d(200)}),E('lesson','old but used',{createdAt:d(200),reviewedAt:d(200),uses:5,lastUsed:d(10)}),E('guidance','pinned old',{createdAt:d(400),reviewedAt:d(400),pin:'on'}),E('guidance','off',{pin:'off'}),E('decision','not a rule'),E('guidance','replaced',{status:'superseded'})];
const t=P.topOfMind(T,now);eq(t.on.map(r=>r.e.title),['pinned old','old but used','fresh']);eq(t.off.map(r=>r.e.title).sort(),['off','old unused']);
eq(P.topOfMind(Array.from({length:14},(_,j)=>E('guidance','r'+j)),now).on.length,10);
// Needs you.
const N=[E('waiting','later',{needs:'approval',who:'Dana',due:'2027-02-01'}),E('waiting','no date',{needs:'input'}),E('waiting','soon',{needs:'decision',due:'2027-01-02'}),E('waiting','plain wait'),E('waiting','closed',{needs:'decision',status:'done'})];
eq(P.needsList(N).map(e=>e.title),['soon','later','no date']);
ok(P.samePerson('Dana','dana lee'));ok(P.samePerson('Dana Lee','Dana'));ok(!P.samePerson('Dana Lee','Dana Roe'));ok(!P.samePerson('','Dana'));ok(!P.samePerson('Dan','Dana'));
eq(P.extras({type:'waiting',needs:'approval'}).needs,'approval');eq(P.extras({type:'win',needs:'approval'}),{});eq(P.extras({type:'waiting',needs:'toString'}),{});
// Light index: one line each, separators can't be forged, private marked, small.
const L=[E('decision','Pipes | and\nlines',{who:'Dana',role:'CFO',due:'2027-01-02',tags:['hr','x'],detail:'long '.repeat(300)}),E('win','Old',{status:'done',reviewedAt:d(0.5)})];
const ix=P.buildIndex(L,['HR'],now,40);eq(ix.rows,{decision:[L[0].id+'|Pipes and lines|Dana, CFO|2027-01-02|hr,x|private']});
eq([ix.active,ix.closed,ix.last,ix.at],[1,1,'LB-0040',d(0.5)]);eq(P.buildIndex([E('win','f',{reviewedAt:'2030-01-01T00:00:00.000Z'})],[],now,1).at,now.toISOString(),'a future stamp can not hide later changes');
const big=Array.from({length:500},(_,j)=>E('decision','Decision number '+j,{detail:'x'.repeat(400),source:'A chat',tags:['board']}));
const share=JSON.stringify(P.buildIndex(big,[],now,500)).length/JSON.stringify(big).length;ok(share<.2,'index is under a fifth of the entries');
// Backfill keeps the source date; a meeting does not.
const pr=o=>P.fromProposal(P.cleanInbox([{pid:'1',type:'win',title:'W',meeting:{title:'Email',date:'2026-03-02'},origin:o,body:'whole email'}])[0]);
eq([pr('backfill').asOf,pr('backfill').surface],['2026-03-02','backfill']);eq([pr('chat').asOf,pr('chat').surface],[undefined,'chat']);eq(pr('constructor').surface,'sweep');ok(!JSON.stringify(pr('backfill')).includes('whole email'));
console.log('save ok: '+n+' checks (index '+Math.round(share*100)+'% of full size)');
