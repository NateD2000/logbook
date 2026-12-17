// Unit tests for custom color schemes. Run: node tests/scheme.test.js
const s=require('fs').readFileSync(require('path').join(__dirname,'..','app','index.html'),'utf8');
eval(s.slice(s.indexOf('// BRAND-START'),s.indexOf('// BRAND-END'))+';global.S={schemeVars,schemeIssues}');
const a=require('assert');
a.deepStrictEqual(S.schemeIssues({bg:'#FFFFFF',tx:'#111111',ac:'#1D3557'}),[]);
a.strictEqual(S.schemeIssues({bg:'#FFFFFF',tx:'#CCCCCC',ac:'#1D3557'}).length,1,'faint text flagged');
a.strictEqual(S.schemeIssues({bg:'#FFFFFF',tx:'#111111',ac:'#FFFF00'}).length,1,'faint accent flagged');
a.deepStrictEqual(S.schemeIssues({bg:'#FFF',tx:'#111111',ac:'#000000'}),['Pick all three colors.']);
a.strictEqual(S.schemeVars({bg:'#0B1B2B',tx:'#EEEEEE',ac:'#F4A261'})['color-scheme'],'dark','dark background makes a dark scheme');
a.strictEqual(S.schemeVars({bg:'#FAFAFA',tx:'#111111',ac:'#1D3557'})['--on'],'#FFFFFF','white ink on navy');
a.strictEqual(S.schemeVars({bg:'x',tx:'#111111',ac:'#1D3557'}),null);
console.log('scheme ok: 7 checks');
