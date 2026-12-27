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

// Freeze the closure records and verification dates so future editorial refreshes
// do not invalidate historical date-boundary regression tests.
const closureData={checked:'2026-12-25',schedule:{},items:[
 {...fixture.items.find(i=>i.id==='kyoto-gosho'),checked:'2026-12-25',conditions:'参観無料。2026年12月28日〜2027年1月4日は参観休止。',closedDates:['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01','2027-01-02','2027-01-03','2027-01-04']},
 {...fixture.items.find(i=>i.id==='city'),checked:'2026-12-25',conditions:'元日は7:30〜17:00に一般開室。',closedDates:['2026-12-29','2026-12-30','2026-12-31','2027-01-02','2027-01-03']},
 {...fixture.items.find(i=>i.id==='city'),id:'osaka-mint',checked:'2026-12-25',title:'大阪・造幣博物館',url:'https://osaka-info.jp/spot/mint-museum/',closedWeekdays:[3],cta:'開館情報を確認'},
 {...fixture.items.find(i=>i.id==='kyoto-gosho'),id:'kyoto-gyoen',checked:'2026-12-25',title:'京都御苑',conditions:'屋外は自由に入苑できます。',url:'https://www.env.go.jp/garden/kyotogyoen/2_guide/guide.html'}
]};
test('article status respects JST holiday/regular closure days and returns to normal on reopening',()=>{
 const data=closureData, {jstKey,openDay}=require('../app.js'),script=fs.readFileSync(path.join(__dirname,'../article.js'),'utf8');
 for(const [id,dates,expected] of [
  ['kyoto-gosho',['2026-12-27T14:59:00Z','2026-12-27T15:01:00Z','2027-01-05T00:00:00+09:00'],[true,false,true]],
  ['city',['2026-12-28T14:59:00Z','2026-12-28T15:01:00Z','2027-01-01T12:00:00+09:00'],[true,false,true]],
  ['osaka-mint',['2027-01-05T12:00:00+09:00','2027-01-06T12:00:00+09:00','2027-01-07T12:00:00+09:00'],[true,false,true]]
 ]){
  const item=data.items.find(i=>i.id===id),state={textContent:''},cta={textContent:'',hidden:false};let now=dates[0],tick;
  class FakeDate extends Date{constructor(...a){super(...(a.length?a:[now]))}}
  const ctx=vm.createContext({window:{HIMA_DATA:{items:[item]}},document:{body:{dataset:{articleId:id}},querySelector:s=>s==='#article-state'?state:s==='#article-cta'?cta:null},Date:FakeDate,Intl,setInterval:f=>tick=f});
  vm.runInContext(script,ctx);
  dates.forEach((date,k)=>{now=date;tick();assert.equal(openDay(item,jstKey(new Date(date))),expected[k]);assert.equal(state.textContent,expected[k]?'確認時点で無料':'本日は休館・休止');assert.equal(cta.hidden,false);assert.equal(cta.textContent,expected[k]?item.cta+' ↗':'公式の開館・参観情報を確認 ↗');});
 }
});
test('static article closure label and official CTA match homepage without deindexing a closed venue',()=>{
 const os=require('node:os'),{build}=require('../scripts/build.cjs'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hima-closure-'));
 const get=(dir,id)=>fs.readFileSync(path.join(dir,'articles',id,'index.html'),'utf8');
 try{
  const open=path.join(tmp,'before'),closed=path.join(tmp,'closed'),cityClosed=path.join(tmp,'city-closed'),dataFile=path.join(tmp,'closure-data.js');
  fs.writeFileSync(dataFile,'window.HIMA_DATA = '+JSON.stringify(closureData)+';');
  build({out:open,now:new Date('2026-12-27T14:59:00Z'),dataFile});build({out:closed,now:new Date('2026-12-27T15:01:00Z'),dataFile});build({out:cityClosed,now:new Date('2026-12-28T15:01:00Z'),dataFile});
  assert.match(get(open,'kyoto-gosho'),/id="article-state">確認時点で無料/);
  const html=get(closed,'kyoto-gosho');assert.match(html,/id="article-state">本日は休館・休止/);
  assert.match(html,/href="https:\/\/kyoto-gosho\.kunaicho\.go\.jp\/visit\/">公式の開館・参観情報を確認/);
  assert.match(html,/name="robots" content="noindex,follow"/);assert.match(get(open,'kyoto-gosho'),/name="robots" content="noindex,follow"/);assert.match(html,/rel="canonical" href="[^"]*\/articles\/kyoto-gosho\/"/);
  assert.match(html,/2026年12月28日〜2027年1月4日は参観休止/);
  assert.match(get(cityClosed,'city'),/id="article-state">本日は休館・休止/);
  assert.match(get(cityClosed,'city'),/name="robots" content="index,follow"/);
  assert.match(fs.readFileSync(path.join(cityClosed,'sitemap.xml'),'utf8'),/\/articles\/city\//);
  assert.equal(fs.readFileSync(path.join(open,'article-routes.json'),'utf8'),fs.readFileSync(path.join(closed,'article-routes.json'),'utf8'));
  assert.match(get(closed,'kyoto-gyoen'),/id="article-state">確認時点で無料/);
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
