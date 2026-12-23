const test=require('node:test'),assert=require('node:assert/strict');
const {catalogItems,openDay,chooseAlternatives}=require('../app.js');
global.window={};require('../data.js');const d=window.HIMA_DATA;
test('catalog search combines keywords, region and category; never mutates pool',()=>{
 const copy=d.items.map(x=>x.id);
 const result=catalogItems(d.items,'すべて','恐竜', '', 'new');assert(result.some(i=>i.id==='dinosaur-birds'));
 assert(catalogItems(d.items,'すべて','ＨＩＧＨ ＳＣＯＲＥ','','new').some(i=>i.id==='high-score-1'));
 assert(catalogItems(d.items,'お出かけ','','福岡','new').every(i=>i.region==='福岡'));
 assert.equal(catalogItems(d.items,'漫画','存在しない作品名999','','new').length,0);
 const sorted=catalogItems(d.items,'すべて','','','time');assert(sorted.every((i,k)=>!k||i.minutes>=sorted[k-1].minutes));
 assert.deepEqual(d.items.map(x=>x.id),copy);
});
test('published catalog excludes closed venue from today suggestion but preserves it as searchable',()=>{
 const f={id:'test-venue',title:'テスト施設',category:'お出かけ・福岡',region:'福岡',checked:'2026-12-23',minutes:45,closedWeekdays:[3],closedDates:['2026-12-29']};assert(!openDay(f,'2026-12-23'));assert(openDay(f,'2026-12-24'));
 assert(!openDay(f,'2026-12-29'));assert(chooseAlternatives([f],null,'福岡','2026-12-23').length===0);
 assert(catalogItems([f],'お出かけ','','福岡','new').length===1);
});
