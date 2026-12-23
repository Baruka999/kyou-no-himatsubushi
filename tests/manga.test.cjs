'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {chooseManga,validate,mangaScheduleKey}=require('../app.js');
const date='2026-12-23';
function item(id,endsAt='2026-12-24T00:00:00+09:00'){
 return {id,title:id,category:'漫画',symbol:'📚',description:'無料の単行本',conditions:'2巻無料',source:'公式',url:'https://example.com/1',checked:date,minutes:60,endsAt,volumeLinks:[{number:1,url:'https://example.com/1'},{number:2,url:'https://example.com/2'}]};
}
const a=item('first'),b=item('second','2026-12-25T00:00:00+09:00');
const d={checked:date,items:[a,b],schedule:{},mangaSchedule:{[date]:[a.id,b.id],'2026-12-24':[a.id,b.id]}};
test('daily manga selects two valid multi-volume titles, and exact expiry removes only expired pick',()=>{
 assert.deepEqual(validate(d),[]);
 assert.deepEqual(chooseManga(d,new Date(date+'T10:00:00+09:00')).map(x=>x.id),['first','second']);
 assert.deepEqual(chooseManga(d,new Date('2026-12-24T00:00:00+09:00')).map(x=>x.id),['second']);
 assert.deepEqual(chooseManga(d,new Date('2026-12-25T00:00:00+09:00')),[]);
});
test('daily manga schedule rejects duplicates, non-manga and broken volume links',()=>{
 assert(validate({...d,mangaSchedule:{[date]:['first','first']}}).length);
 assert(validate({...d,items:[{...a,category:'小説'},b]}).length);
 assert(validate({...d,items:[{...a,volumeLinks:[{number:1,url:'javascript:foo'}]},b]}).length);
});
test('schedule is optional for older data and no unscheduled offers appear',()=>{
 const old={...d};delete old.mangaSchedule;
 assert.deepEqual(validate(old),[]);
 assert.deepEqual(chooseManga(old,new Date(date+'T10:00:00+09:00')),[]);
});

test('midnight carryover preserves only still-free picks and distinguishes date for heading',()=>{
 const latest={...d,mangaSchedule:{[date]:[a.id,b.id]}};
 const midnight=new Date('2026-12-24T00:00:00+09:00');
 assert.equal(mangaScheduleKey(latest,midnight),date);
 assert.deepEqual(chooseManga(latest,midnight).map(x=>x.id),['second']);
 assert.deepEqual(chooseManga(latest,new Date('2026-12-24T06:59:00+09:00')).map(x=>x.id),['second']);
 assert.deepEqual(chooseManga(latest,new Date('2026-12-25T00:00:00+09:00')),[]);
 assert.equal(mangaScheduleKey(d,midnight),'2026-12-24');
 const empty={...latest,mangaSchedule:{...latest.mangaSchedule,'2026-12-24':[]}};
 assert.deepEqual(chooseManga(empty,midnight),[]);
 assert.deepEqual(chooseManga(empty,new Date('2026-12-25T00:00:00+09:00')),[]);
});
