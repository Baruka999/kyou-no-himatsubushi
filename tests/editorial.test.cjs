const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {validate}=require('../app.js');
global.window={};require('./fixtures/initial-data.js');const fixture=window.HIMA_DATA;
function change(patch){return {...fixture,items:fixture.items.map((v,i)=>i===1?{...v,...patch}:v)}}
test('impossible dates, unreconciled check dates and book card URLs are rejected',()=>{
 assert(validate(change({checked:'2026-02-31'})).some(e=>e.includes('checked')));
 assert(validate(change({checked:'2026-12-23'})).some(e=>e.includes('later than site')));
 assert(validate(change({url:'https://www.aozora.gr.jp/cards/000148/card799.html'})).some(e=>e.includes('Aozora body')));
 assert(validate({...fixture,schedule:{'2026-02-31':'dream'}}).some(e=>e.includes('schedule')));
});
test('current public routes are preserved and all data has a corresponding article',()=>{
 global.window={};delete require.cache[require.resolve('../data.js')];require('../data.js');const data=window.HIMA_DATA;
 const map=require('../article-routes.json');for(const i of fixture.items)assert.equal(map[i.id],'articles/'+i.id+'/');
 for(const i of data.items){assert.equal(map[i.id],'articles/'+i.id+'/');assert(fs.existsSync(path.join(__dirname,'..',map[i.id],'index.html')));}
});
test('article CTA changes correctly at start, expiry and freshness boundaries',()=>{
 let now='2026-12-31T19:59:59+09:00',tick;
 const item=fixture.items.find(i=>i.id==='garian'),state={textContent:''},cta={textContent:'',hidden:false};
 class FakeDate extends Date{constructor(...a){super(...(a.length?a:[now]))}}
 const ctx=vm.createContext({window:{HIMA_DATA:{items:[item]}},document:{body:{dataset:{articleId:item.id}},querySelector:s=>s==='#article-state'?state:cta},Date:FakeDate,Intl,setInterval:f=>tick=f});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../article.js'),'utf8'),ctx);
 assert.equal(state.textContent,'無料開始前');assert.match(cta.textContent,/予定/);
 now='2026-12-31T20:00:00+09:00';tick();assert.equal(state.textContent,'確認時点で無料');assert.equal(cta.hidden,false);assert.doesNotMatch(cta.textContent,/予定/);
 now='2027-01-03T00:00:00+09:00';tick();assert.equal(cta.hidden,true);
});
