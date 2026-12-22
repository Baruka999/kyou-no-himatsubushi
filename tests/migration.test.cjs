const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {build,parseSite,canonical,route,indexArticle}=require('../scripts/build.cjs');
const root=path.join(__dirname,'..');
const fixture=path.join(__dirname,'fixtures/initial-data.js');
const date=new Date('2026-12-23T00:00:00+09:00');
function get(dir,p){return fs.readFileSync(path.join(dir,p),'utf8')}
test('migration changes origin and basePath only; IDs, article routes and external CTA survive',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hima-migrate-')),old=path.join(tmp,'old'),next=path.join(tmp,'new');
 try{
  const current=JSON.parse(get(root,'config/site.json')),cfg=path.join(tmp,'next.json');
  fs.writeFileSync(cfg,JSON.stringify({...current,origin:'https://example.jp',basePath:''}));
  const a=build({out:old,now:date,dataFile:fixture}),b=build({configFile:cfg,out:next,now:date,dataFile:fixture});
  assert.equal(a.articles,b.articles);assert.equal(get(old,'article-routes.json'),get(next,'article-routes.json'));
  const oldHome=get(old,'index.html'),newHome=get(next,'index.html');assert(oldHome.includes('rel="canonical" href="'+canonical(parseSite(current))+'"'));assert(newHome.includes('rel="canonical" href="https://example.jp/"'));
  const r='articles/dream/index.html';assert(get(next,r).includes('rel="canonical" href="https://example.jp/articles/dream/"'));assert(get(next,r).includes('https://www.aozora.gr.jp/cards/000148/files/799_14972.html'));
  assert(get(next,r).includes('href="../../"'));assert(get(next,'sitemap.xml').includes('https://example.jp/articles/dream/'));assert(!get(next,'sitemap.xml').includes(current.origin));assert(get(next,'robots.txt').includes('https://example.jp/sitemap.xml'));
  assert(get(next,'404.html').includes('https://example.jp/'));
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
test('configuration rejects unstable paths, invalid protocols, origins with path',()=>{
 const cfg=JSON.parse(get(root,'config/site.json'));assert.throws(()=>parseSite({...cfg,origin:'https://example.jp/sub'}));assert.throws(()=>parseSite({...cfg,origin:'http://example.jp'}));assert.throws(()=>parseSite({...cfg,articlePrefix:'blog'}));assert.throws(()=>parseSite({...cfg,basePath:'/foo/'}));assert.throws(()=>route(parseSite(cfg),'../bad'));});
test('expired and thin pages retain their stable URLs but are not indexed',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'hima-seo-'));
 try{build({out:tmp,now:new Date('2027-01-01T00:00:00+09:00'),dataFile:fixture});const expired=get(tmp,'articles/kingdom/index.html');assert(expired.includes('name="robots" content="noindex,follow"'));assert(expired.includes('無料期間終了'));assert(!get(tmp,'sitemap.xml').includes('/articles/kingdom/'));assert(get(tmp,'articles/tver/index.html').includes('noindex,follow'));assert(get(tmp,'articles/dream/index.html').includes('index,follow'));}
 finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
test('only central config and generated outputs contain the deployment origin',()=>{
 const cfg=JSON.parse(get(root,'config/site.json'));for(const p of ['templates/home.html','app.js','scripts/build.cjs','data.js','style.css'])assert(!get(root,p).includes(cfg.origin),'hardcoded origin in '+p);
});
