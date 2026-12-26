const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const data=fs.readFileSync(require('node:path').join(__dirname,'fixtures/initial-data.js'),'utf8');
const script=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
class E{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.textContent='';this.hidden=false;this.value='';}
 append(e){this.children.push(e)}replaceChildren(...children){this.children=children}
 setAttribute(k,v){this.attrs[k]=v}
}
function appAt(iso,extra=""){
 let current=iso,tick;
 const nodes=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>['#'+m[1],new E('element')]));nodes.set('.illustration',new E('div'));
 const store=new Map();class FakeDate extends Date{constructor(...a){super(...(a.length?a:[current]))}static now(){return +new Date(current)}}
 const ctx=vm.createContext({window:{},document:{querySelector:s=>nodes.get(s)||null,createElement:t=>new E(t)},Date:FakeDate,Intl,URL,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},location:{origin:'https://test.github.io',pathname:'/hima/'},navigator:{},setInterval:f=>{tick=f;return 0}});
 vm.runInContext(data,ctx);if(extra)vm.runInContext(extra,ctx);vm.runInContext(script,ctx);return{nodes,ctx,store,advance:iso=>{current=iso;tick()}};
}
test('first render: today link is the reading page, not a book card',()=>{
 const {nodes}=appAt('2026-12-22T23:57:00+09:00');assert.equal(nodes.get('#hero-title').textContent,'夏目漱石『夢十夜』');assert.match(nodes.get('#hero-link').href,/799_14972\.html$/);assert.equal(nodes.get('#hero-link').textContent,'今すぐ読む ↗');assert(nodes.get('#urgent-list').children.length>0);
});
test('another proposal interaction changes title and preserves one primary CTA',()=>{
 const {nodes}=appAt('2026-12-23T07:00:00+09:00');let before=nodes.get('#hero-title').textContent;nodes.get('#another').onclick();assert.notEqual(nodes.get('#hero-title').textContent,before);assert.equal(nodes.get('#hero-label').textContent,'もうひとつの提案');
});
test('location filter and category filter respond in the DOM',()=>{
 const {nodes,store}=appAt('2026-12-23T07:00:00+09:00');const select=nodes.get('#region');select.value='京都';select.onchange();assert.equal(store.get('hima-region'),'京都');assert(nodes.get('#alternatives').children.some(c=>c.children.some(x=>x.textContent==='京都御所を散策')));const b=nodes.get('#filters').children.find(x=>x.textContent==='小説');b.onclick();assert(nodes.get('#catalog').children.length>=3);assert.equal(b.attrs['aria-pressed'],'true');
});
test('expired game hidden and future programs visibly upcoming',()=>{
 const {nodes}=appAt('2026-12-23T08:00:00+09:00');const nodesText=n=>[n.textContent,...n.children.flatMap(nodesText)];assert(!nodesText(nodes.get('#urgent-list')).some(s=>s.includes('Demonic')));assert.equal(nodes.get('#upcoming').hidden,false);assert(nodesText(nodes.get('#upcoming-list')).some(s=>s.includes('開始予定')));
});
test('empty after stale period does not leave misleading button',()=>{
 const {nodes}=appAt('2027-01-20T08:00:00+09:00');assert.equal(nodes.get('#hero-title').textContent,'新しいおすすめを準備中');assert.equal(nodes.get('#hero-link').hidden,true);
});

test('manga heading reflects whether picks are from today or carried forward; expired links disappear',()=>{
 const extra=`window.HIMA_DATA.items.push(
  {id:'carry-a',title:'無料漫画A',category:'漫画',symbol:'📚',description:'テスト',conditions:'1〜2巻',source:'公式',url:'https://example.com/a',checked:'2026-12-23',minutes:60,endsAt:'2026-12-24T00:00:00+09:00',volumeLinks:[{number:1,url:'https://example.com/a'},{number:2,url:'https://example.com/a2'}]},
  {id:'carry-b',title:'無料漫画B',category:'漫画',symbol:'📚',description:'テスト',conditions:'1〜2巻',source:'公式',url:'https://example.com/b',checked:'2026-12-23',minutes:60,endsAt:'2026-12-25T00:00:00+09:00',volumeLinks:[{number:1,url:'https://example.com/b'},{number:2,url:'https://example.com/b2'}]});
 window.HIMA_DATA.mangaSchedule={'2026-12-23':['carry-a','carry-b']};`;
 const today=appAt('2026-12-23T23:59:00+09:00',extra).nodes;
 assert.match(today.get('#daily-manga-heading').textContent,/今日の/);assert.equal(today.get('#daily-manga-list').children.length,2);
 const next=appAt('2026-12-24T06:59:00+09:00',extra).nodes;
 assert.match(next.get('#daily-manga-heading').textContent,/現在読める/);assert.equal(next.get('#daily-manga').hidden,false);
 const cards=next.get('#daily-manga-list').children;assert.equal(cards.length,1);assert(cards[0].children.some(x=>x.textContent==='無料漫画B'));
});

test('open tab moves same-day scheduled streams from upcoming to available, preserving catalog controls and planned hero',()=>{
 const nodesText=n=>[n.textContent,...n.children.flatMap(nodesText)];
 for(const [day,title] of [['2026-12-31','機甲界ガリアン 総集編・OVA'],['2027-01-01','勇者指令ダグオン 水晶の瞳の少年']]){
  const {nodes,advance}=appAt(day+'T19:59:00+09:00');
  const hero=nodes.get('#hero-title').textContent;
  assert(nodesText(nodes.get('#upcoming-list')).includes(title));
  const region=nodes.get('#region');region.value='京都';region.onchange();
  nodes.get('#filters').children.find(b=>b.textContent==='動画').onclick();
  const search=nodes.get('#catalog-search');search.value=title;search.oninput();
  const sort=nodes.get('#catalog-sort');sort.value='time';sort.onchange();
  assert(!nodesText(nodes.get('#catalog')).includes(title));
  advance(day+'T20:00:00+09:00');
  assert(!nodesText(nodes.get('#upcoming-list')).includes(title));
  assert(nodesText(nodes.get('#catalog')).includes(title));
  assert.equal(nodes.get('#hero-title').textContent,hero);
  assert.equal(search.value,title);assert.equal(sort.value,'time');assert.equal(region.value,'京都');
  assert.equal(nodes.get('#filters').children.find(b=>b.textContent==='動画').attrs['aria-pressed'],'true');
 }
});
test('same-day start preserves an active rotated recommendation; expiry and midnight still refresh',()=>{
 const {nodes,advance}=appAt('2026-12-31T19:59:00+09:00');
 nodes.get('#another').onclick();const hero=nodes.get('#hero-title').textContent;
 advance('2026-12-31T20:01:00+09:00');
 assert.equal(nodes.get('#hero-title').textContent,hero);
 assert.equal(nodes.get('#hero-label').textContent,'もうひとつの提案');
 advance('2027-01-01T00:00:00+09:00');
 assert.equal(nodes.get('#hero-title').textContent,'機甲界ガリアン 総集編・OVA');
 assert.equal(nodes.get('#hero-label').textContent,'今日のイチオシ');
 advance('2027-01-03T00:00:00+09:00');
 assert.notEqual(nodes.get('#hero-title').textContent,'機甲界ガリアン 総集編・OVA');
});
