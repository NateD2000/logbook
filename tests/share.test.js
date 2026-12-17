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
console.log('share ok');
