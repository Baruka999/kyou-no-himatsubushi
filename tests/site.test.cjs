const test=require('node:test'),assert=require('node:assert/strict');
global.window={};require('./fixtures/initial-data.js');const d=window.HIMA_DATA;
require('../data.js');const live=window.HIMA_DATA;
const {jstKey,active,selectDaily,chooseAlternatives,deadlineLabel,validate,primaryCandidate}=require('../app.js');
const now=(s)=>new Date(s);
test('data includes source and free conditions for every item',()=>assert.deepEqual(validate(live),[]));
test('Japan day boundary does not follow device timezone',()=>{
 assert.equal(jstKey(now('2026-12-22T14:59:59Z')),'2026-12-22');assert.equal(jstKey(now('2026-12-22T15:00:00Z')),'2026-12-23')
});
test('direct one-click Aozora text URLs, including Dream Ten Nights',()=>{
 const texts=d.items.filter(i=>i.source==='青空文庫');assert(texts.length>=3);for(const i of texts)assert.match(i.url,/\/files\/[^/]+\.html$/);
 assert.equal(d.items.find(i=>i.id==='dream').url,'https://www.aozora.gr.jp/cards/000148/files/799_14972.html');
});
test('midnight exclusive expiry removes offer immediately',()=>{
 const m=d.items.find(i=>i.id==='mahjong');assert(active(m,now('2026-12-22T15:59:59Z')));assert(!active(m,now('2026-12-22T16:00:00Z')));
});
test('announced stream is not treated as free before the start',()=>{
 const g=d.items.find(i=>i.id==='garian');assert(!active(g,now('2026-12-31T10:59:59Z')));assert(active(g,now('2026-12-31T11:00:00Z')));assert(!active(g,now('2027-01-02T15:00:00Z')));
});
test('expired schedule quietly selects valid replacement',()=>{
 const copy={...d,schedule:{...d.schedule,'2027-01-01':'kingdom'}};const r=selectDaily(copy,now('2027-01-01T01:00:00+09:00'));assert(r.hero);assert.notEqual(r.hero.id,'kingdom');assert(!r.scheduled);
});
test('fallback does not present samples or regional activities as universal',()=>{
 const sample=d.items.find(i=>i.id==='kaosample');assert(!primaryCandidate(sample));
 const r=selectDaily({...d,schedule:{}},now('2026-12-25T07:00:00+09:00'));assert(primaryCandidate(r.hero));
});
test('first recommendation respects selected day',()=>{
 const r=selectDaily(d,now('2026-12-23T07:00:00+09:00'));assert.equal(r.hero.id,'kingdom');assert(r.scheduled)
});
test('five-minute slot does not offer 10-minute activity; region applies',()=>{
 const x=selectDaily(d,now('2026-12-23T07:00:00+09:00'));const a=chooseAlternatives(x.pool,x.hero,'京都',x.key);assert(a.find(i=>i.label.startsWith('5分')).item.minutes<=5);assert.equal(a.find(i=>i.label.startsWith('外出')).item.region,'京都');assert.equal(new Set(a.map(x=>x.item.id)).size,a.length)
});
test('stale or malformed data fail closed',()=>{
 const old=d.items.find(i=>i.id==='dream');assert(!active(old,now('2027-02-01T07:00:00+09:00')));assert(!active({...old,url:'javascript:alert(1)'},now('2026-12-23T07:00:00+09:00')));assert.equal(selectDaily(d,now('2027-02-01T07:00:00+09:00')).hero,null);
});
test('deadline wording does not misrepresent overnight deadline',()=>{
 const m=d.items.find(i=>i.id==='mahjong');assert.match(deadlineLabel(m,now('2026-12-22T23:59:00+09:00')),/24時間以内/);assert.match(deadlineLabel(m,now('2026-12-22T23:59:00+09:00')),/12\/23/);
});
test('validation catches duplicate IDs and invalid links',()=>{
 assert(validate({...d,items:[...d.items,d.items[0]]}).some(v=>v.includes('duplicate')));
 assert(validate({...d,items:d.items.map((v,i)=>i===0?{...v,url:'https://user:pass@example.com'}:v)}).some(v=>v.includes('insecure')));
});
