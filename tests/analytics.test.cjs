const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {requestFor}=require('../analytics.js'),{parseSite,build}=require('../scripts/build.cjs');
const config={endpoint:'https://example-counter.goatcounter.com/count',canonical:'https://example.jp/project/articles/dream/',page:'/articles/dream/'};
const loc={origin:'https://example.jp',pathname:'/project/articles/dream/',search:'?secret=abc',hash:'#secret'};
test('sends only stable route, without cookies, referrer, query, external code or redirects',()=>{
 const x=requestFor(config,loc,{}, {},false);assert(x);assert.equal(x.url,'https://example-counter.goatcounter.com/count?p=%2Farticles%2Fdream%2F');
 assert.equal(x.options.credentials,'omit');assert.equal(x.options.referrerPolicy,'no-referrer');assert.equal(x.options.redirect,'error');assert.equal(x.options.mode,'no-cors');
});
test('browser privacy preferences, local opt out and automation are respected',()=>{
 for(const nav of [{doNotTrack:'1'},{doNotTrack:'yes'},{globalPrivacyControl:true},{webdriver:true}])assert.equal(requestFor(config,loc,nav,{},false),null);
 assert.equal(requestFor(config,loc,{}, {doNotTrack:'1'},false),null);assert.equal(requestFor(config,loc,{}, {},true),null);
});
test('locally opened files and other origins, routes, unsafe endpoints never send',()=>{
 for(const x of [{...loc,origin:'null'},{...loc,origin:'https://example.org'},{...loc,pathname:'/other/'}])assert.equal(requestFor(config,x,{}, {},false),null);
 for(const endpoint of ['http://example-counter.goatcounter.com/count','https://example-counter.goatcounter.com.evil.test/count','https://example-counter.goatcounter.com/count?q=x','https://example-counter.goatcounter.com:444/count'])assert.equal(requestFor({...config,endpoint},loc,{}, {},false),null);
 assert.equal(requestFor({...config,page:'/user/token/'},loc,{}, {},false),null);
 assert(requestFor(config,{...loc,pathname:loc.pathname+'index.html'}, {}, {},false));
});
test('build is fail-closed without account and enabled pages preserve migration-stable paths; 404 never tracks',()=>{
 const root=path.join(__dirname,'..'),cfg=JSON.parse(fs.readFileSync(path.join(root,'config/site.json'),'utf8')),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hima-analytics-'));
 const get=(dir,p)=>fs.readFileSync(path.join(dir,p),'utf8');
 try{
  const off=path.join(tmp,'off.json'),on=path.join(tmp,'on.json');
  fs.writeFileSync(off,JSON.stringify({...cfg,analytics:{goatcounterCode:''}}));fs.writeFileSync(on,JSON.stringify({...cfg,origin:'https://example.jp',basePath:'',analytics:{goatcounterCode:'example-counter'}}));
  const out=path.join(tmp,'disabled'),next=path.join(tmp,'enabled');
  build({configFile:off,out});build({configFile:on,out:next});
  assert(!get(out,'index.html').includes('analytics.js'));assert(get(out,'index.html').includes('アクセス解析・会員登録はありません'));
  assert(get(next,'index.html').includes('data-page="/"'));assert(get(next,'index.html').includes('data-endpoint="https://example-counter.goatcounter.com/count"'));
  const article=get(next,'articles/dream/index.html');assert(article.includes('data-page="/articles/dream/"'));assert(article.includes('data-canonical="https://example.jp/articles/dream/"'));
  assert(!get(next,'404.html').includes('analytics.js'));assert(!get(next,'index.html').includes('gc.zgo.at'));assert(get(next,'index.html').includes('analytics-optout'));
  assert.throws(()=>parseSite({...cfg,analytics:{goatcounterCode:'evil.example.com'}}));
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
