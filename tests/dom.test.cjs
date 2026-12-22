const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const data=fs.readFileSync(require('node:path').join(__dirname,'fixtures/initial-data.js'),'utf8');
const script=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
class E{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.textContent='';this.hidden=false;this.value='';}
 append(e){this.children.push(e)}replaceChildren(...children){this.children=children}
 setAttribute(k,v){this.attrs[k]=v}
}
function appAt(iso){
 const nodes=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>['#'+m[1],new E('element')]));nodes.set('.illustration',new E('div'));
 const store=new Map();class FakeDate extends Date{constructor(...a){super(...(a.length?a:[iso]))}static now(){return +new Date(iso)}}
 const ctx=vm.createContext({window:{},document:{querySelector:s=>nodes.get(s)||null,createElement:t=>new E(t)},Date:FakeDate,Intl,URL,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},location:{origin:'https://test.github.io',pathname:'/hima/'},navigator:{},setInterval:()=>0});
 vm.runInContext(data,ctx);vm.runInContext(script,ctx);return{nodes,ctx,store};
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
