// Unit tests for Team Logbook requests. Run: node tests/team.test.js
const s=require('fs').readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
eval(s.slice(s.indexOf('// TEAM-START'),s.indexOf('// TEAM-END'))+';global.T={addRequest,applyRequest,cleanTag}');
const a=require('assert'),now='2026-12-17T21:30:00.000Z',st={restricted:['HR'],restrictedOff:['board']};
let it=T.addRequest([],{kind:'private',subject:'#board ',note:'x'},now);
a.deepStrictEqual(it[0],{rid:'20261217213000000',kind:'private',subject:'board',note:'x',at:now,status:'pending'});
a.strictEqual(T.addRequest([],{kind:'hack',subject:'',note:'do it'},now)[0].kind,'other');      // unknown kind becomes other
a.strictEqual(T.addRequest([],{kind:'other',note:'y',status:'approved'},now)[0].status,'pending'); // a teammate cannot pre-approve
a.throws(()=>T.addRequest([],{kind:'private',subject:' '},now));
a.throws(()=>T.addRequest([],{kind:'other',note:''},now));
a.strictEqual(T.addRequest(Array(30).fill({}),{kind:'other',note:'z'},now).length,20);       // capped
a.deepStrictEqual(T.applyRequest(st,{kind:'private',subject:'Board'}),{restricted:['HR','Board'],restrictedOff:[]});
a.deepStrictEqual(T.applyRequest(st,{kind:'shareable',subject:'hr'}),{restricted:[],restrictedOff:['board','hr']});
a.strictEqual(T.applyRequest(st,{kind:'other',subject:'board'}),st);                        // other never changes settings
a.strictEqual(T.addRequest([],{kind:'private',subject:'x'.repeat(99)},now)[0].subject.length,40);
console.log('team ok: 10 checks');
