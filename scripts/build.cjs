'use strict';
const fs=require('node:fs'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function parseSite(config){
  const u=new URL(config.origin);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('origin must be a bare HTTPS origin');
  if(typeof config.basePath!=='string'||!/^($|\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)$/.test(config.basePath))throw Error('basePath must be empty or slash-delimited without a trailing slash');
  if(config.articlePrefix!=='articles')throw Error('articlePrefix must stay articles to preserve URLs');
  const analytics=config.analytics??{goatcounterCode:''};
  if(!analytics||typeof analytics!=='object'||Array.isArray(analytics)||typeof analytics.goatcounterCode!=='string'||(analytics.goatcounterCode&&!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(analytics.goatcounterCode)))throw Error('GoatCounter code must be a single lowercase subdomain or empty');
  return {...config,origin:u.origin,analytics};
}
function canonical(c,relative=''){return c.origin+c.basePath+'/'+relative.replace(/^\//,'');}
function route(c,id){if(!/^[a-z0-9-]+$/.test(id))throw Error('Invalid ID');return c.articlePrefix+'/'+id+'/';}
// No third-party scripts or secrets; only the public account code is generated.
function analyticsHead(c,relative='',prefix=''){
 if(!c.analytics.goatcounterCode)return '';
 const endpoint='https://'+c.analytics.goatcounterCode+'.goatcounter.com/count';
 return '<script defer src="'+prefix+'analytics.js" data-endpoint="'+escapeHtml(endpoint)+'" data-canonical="'+escapeHtml(canonical(c,relative))+'" data-page="/'+escapeHtml(relative)+'"></script>';
}
function privacyNotice(c){
 if(!c.analytics.goatcounterCode)return '<p>広告・アクセス解析・会員登録はありません。</p>';
 return '<p>広告・会員登録はありません。サイトの改善に、GoatCounterによるページ閲覧数の集計を利用します。閲覧先のページ識別子のみを明示送信し、URLの検索語・クエリ・参照元・画面サイズ・個別行動は送信しません。通信時にはIPアドレス等が提供元へ伝わりますが、GoatCounterはIPアドレスを永続保存しないと説明しています。本サイトは計測用Cookieを利用しません。<a href="https://www.goatcounter.com/help/privacy" rel="noreferrer">GoatCounterのプライバシーポリシー</a>。</p><p>ブラウザのDo Not Track／Global Privacy Controlに従います。この端末で集計を無効にすることもできます。</p><button id="analytics-optout" type="button" class="another" hidden>アクセス集計を拒否する</button><p id="analytics-state" class="muted" aria-live="polite"></p>';
}
function readData(file=path.join(ROOT,'data.js')){const raw=fs.readFileSync(file,'utf8').trim();const json=raw.match(/^window\.HIMA_DATA\s*=\s*([\s\S]*);$/);if(!json)throw Error('Invalid data.js wrapper');return JSON.parse(json[1]);}
function jstDate(now){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
function useful(item){return Array.isArray(item.editorial)&&item.editorial.length>=2&&item.editorial.every(x=>typeof x==='string'&&x.trim().length>=25);}
function expired(i,now){return !!i.retired||!!(i.endsAt&&new Date(i.endsAt)<=now);}
function upcoming(i,now){return !!(i.startsAt&&new Date(i.startsAt)>now);}
function isFresh(i,now){const date=Date.parse(jstDate(now)+'T00:00:00Z'),checked=Date.parse(i.checked+'T00:00:00Z');return Number.isFinite(checked)&&checked<=date&&date-checked<=14*86400000;}
function indexArticle(i,c,now){return c.indexing&&useful(i)&&!expired(i,now)&&!upcoming(i,now)&&isFresh(i,now);}
function article(i,c,now){
 const e=escapeHtml,title=e(i.title),name=e(c.name),description=e(i.description),url=e(canonical(c,route(c,i.id))),source=e(i.source),official=e(i.url);
 const closed=!require('../app.js').openDay(i,jstDate(now));
 const state=expired(i,now)?'無料期間終了・掲載終了':upcoming(i,now)?'無料開始前':!isFresh(i,now)?'無料条件の再確認待ち':closed?'本日は休館・休止':'確認時点で無料';
 const deadline=i.endsAt?'掲載期限（終了境界・日本時間）：'+e(new Date(i.endsAt).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})):'期限の明示なし。最新情報は公式ページで確認。';
 const notes=(i.editorial||[]).map(s=>'<p>'+e(s)+'</p>').join('');
 const volumes=i.volumeLinks?.length?'<div id="article-volumes"'+(state==='確認時点で無料'?'':' hidden')+'><h2>無料で読む巻を選ぶ</h2><div class="volume-links">'+i.volumeLinks.map(v=>'<a class="volume-link" href="'+e(v.url)+'">'+e(v.number)+'巻</a>').join('')+'</div></div>':'';
 const cta=expired(i,now)?'<p>現在のおすすめへ戻って、無料で利用できる候補を選んでください。</p>':'<a id="article-cta" class="primary"'+(!isFresh(i,now)?' hidden':'')+' href="'+official+'">'+e(upcoming(i,now)?'公式の予定を見る':state==='本日は休館・休止'?'公式の開館・参観情報を確認':i.cta||'公式サイトへ')+' ↗</a>';
 return '<!doctype html>\n<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'｜'+name+'</title><meta name="description" content="'+description+'"><meta name="robots" content="'+(indexArticle(i,c,now)?'index,follow':'noindex,follow')+'"><link rel="canonical" href="'+url+'"><meta property="og:type" content="article"><meta property="og:title" content="'+title+'｜'+name+'"><meta property="og:description" content="'+description+'"><meta property="og:url" content="'+url+'"><meta name="twitter:card" content="summary"><link rel="icon" href="../../icon.svg"><link rel="stylesheet" href="../../style.css"><script defer src="../../data.js"></script><script defer src="../../article.js"></script>'+analyticsHead(c,route(c,i.id),'../../')+'</head><body data-article-id="'+e(i.id)+'"><header class="mast"><a href="../../" class="brand"><span class="mark" aria-hidden="true">☀</span>'+name+'</a><a href="../../#about" class="about-link">掲載方針</a></header><main><article class="article-page"><a href="../../" class="about-link">← 今日のおすすめへ</a><p class="kicker">'+e(i.category)+'｜約'+e(i.minutes)+'分</p><h1>'+title+'</h1><p class="article-state" id="article-state">'+e(state)+'</p><p>'+description+'</p><div class="article-facts"><h2>無料になる範囲・利用条件</h2><p>'+e(i.conditions)+'</p><p>'+deadline+'</p><p class="source">出典：'+source+'｜情報確認日 '+e(i.checked)+'</p></div>'+cta+volumes+(notes?'<h2>楽しみ方</h2>'+notes:'')+'<p class="muted">提供条件は変更される場合があります。</p><a href="../../" class="another">今日の暇つぶしへ戻る</a></article></main><footer><span>© '+name+'</span><a href="../../#about">掲載・プライバシー方針</a></footer></body></html>\n';
}
function build({configFile=path.join(ROOT,'config/site.json'),out=ROOT,now=new Date(),dataFile=path.join(ROOT,'data.js')}={}){
 const c=parseSite(JSON.parse(fs.readFileSync(configFile,'utf8'))),d=readData(dataFile);
 const validate=require('../app.js').validate;const errs=validate(d);if(errs.length)throw Error(errs.join('; '));
 const write=(r,s)=>{const file=path.join(out,r);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,s)};
 const current=require('../app.js').selectDaily(d,now).hero;
 let tpl=fs.readFileSync(path.join(ROOT,'templates/home.html'),'utf8');
 write('index.html',tpl.replaceAll('{{ANALYTICS_HEAD}}',analyticsHead(c)).replaceAll('{{PRIVACY_NOTICE}}',privacyNotice(c)).replaceAll('{{CANONICAL}}',escapeHtml(canonical(c))).replaceAll('{{FALLBACK_ARTICLE}}',current?escapeHtml(route(c,current.id)):'./#about').replaceAll('{{ROBOTS}}',c.indexing?'index,follow':'noindex,follow'));
 const pages=[{path:'',lastmod:d.checked}];
 for(const i of d.items){const r=route(c,i.id);write(r+'index.html',article(i,c,now));if(indexArticle(i,c,now))pages.push({path:r,lastmod:i.checked});}
 const map=Object.fromEntries(d.items.map(i=>[i.id,route(c,i.id)]));
 // Immutable identity map is independent of origin and deployment base path.
 write('article-routes.json',JSON.stringify(map,null,2)+'\n');
 const xml=pages.filter(()=>c.indexing).map(p=>'<url><loc>'+escapeHtml(canonical(c,p.path))+'</loc><lastmod>'+escapeHtml(p.lastmod)+'</lastmod></url>').join('\n');
 write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+xml+'\n</urlset>\n');
 write('robots.txt','User-agent: *\nAllow: /\nSitemap: '+canonical(c,'sitemap.xml')+'\n');
 write('404.html','<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>ページが見つかりません｜'+escapeHtml(c.name)+'</title><h1>ページが見つかりません</h1><a href="'+escapeHtml(canonical(c))+'">今日のおすすめに戻る</a></html>\n');
 if(path.resolve(out)!==ROOT){for(const f of ['style.css','app.js','article.js','analytics.js','icon.svg','.nojekyll'])fs.copyFileSync(path.join(ROOT,f),path.join(out,f));fs.copyFileSync(dataFile,path.join(out,'data.js'));}
 return {articles:d.items.length,indexed:pages.length,base:canonical(c)};
}
if(require.main===module){const args=process.argv.slice(2),get=k=>args.includes(k)?args[args.indexOf(k)+1]:undefined;console.log(build({configFile:get('--config'),out:get('--out'),now:get('--date')?new Date(get('--date')):new Date(),dataFile:get('--data')}))}
module.exports={build,parseSite,canonical,route,indexArticle};
