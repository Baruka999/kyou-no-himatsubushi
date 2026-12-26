(function(){
"use strict";
const DAY=86400000;
function jstKey(now){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
 const get=k=>parts.find(p=>p.type===k).value;
 return get("year")+"-"+get("month")+"-"+get("day");
}
function dayNumber(key){
 if(typeof key!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(key))return NaN;
 const ms=Date.parse(key+"T00:00:00Z");
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===key?ms/DAY:NaN;
}
function dateLabel(date){return new Intl.DateTimeFormat("ja-JP",{timeZone:"Asia/Tokyo",month:"long",day:"numeric",weekday:"short"}).format(date);}
function instantLabel(date){return new Intl.DateTimeFormat("ja-JP",{timeZone:"Asia/Tokyo",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}).format(date);}
function safeUrl(value){try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}}
function fresh(v,now){const age=dayNumber(jstKey(now))-dayNumber(v.checked);return Number.isFinite(age)&&age>=0&&age<=14;}
function active(v,now){return !v.retired&&safeUrl(v.url)&&fresh(v,now)&&(!v.startsAt||new Date(v.startsAt)<=now)&&(!v.endsAt||new Date(v.endsAt)>now);}
function category(v){if(v.category.startsWith("お出かけ"))return"お出かけ";if(v.category.startsWith("もらう"))return"もらう";return v.category;}
function primaryCandidate(v){return !v.fallbackOnly&&!["claim","sample"].includes(v.kind)&&category(v)!=="お出かけ";}
function selectDaily(data,now){
 const key=jstKey(now),pool=data.items.filter(v=>active(v,now)),direct=pool.find(v=>v.id===data.schedule[key]&&primaryCandidate(v));
 const stable=pool.filter(v=>!v.endsAt&&primaryCandidate(v)), other=pool.filter(primaryCandidate), fallback=stable.length?stable:other;
 const index=fallback.length?((dayNumber(key)%fallback.length)+fallback.length)%fallback.length:0;
 return {key,pool,hero:direct||fallback[index]||null,scheduled:!!direct};
}
function mangaScheduleKey(data,now){
 const key=jstKey(now),schedule=data.mangaSchedule||{};
 if(Object.hasOwn(schedule,key))return key;
 // Only the latest prior selection is eligible; do not resurrect deliberately replaced picks.
 return Object.keys(schedule).filter(date=>date<key).sort().at(-1)||null;
}
function chooseManga(data,now){
 const key=mangaScheduleKey(data,now),ids=data.mangaSchedule?.[key]||[];
 return [...new Set(ids)].map(id=>data.items.find(v=>v.id===id)).filter(v=>v&&category(v)==="漫画"&&v.volumeLinks?.length>=2&&active(v,now)).slice(0,2);
}
function openDay(v,key){return !(v.closedDates||[]).includes(key)&&!(v.closedWeekdays||[]).includes(new Date(dayNumber(key)*DAY).getUTCDay())}
function catalogItems(pool,filter,query,region,sort){
 const norm=s=>String(s||"").normalize("NFKC").toLowerCase().trim();
 const terms=norm(query).split(/\s+/).filter(Boolean);
 const list=pool.filter(v=>(filter==="すべて"||category(v)===filter)&&(!(filter==="お出かけ"&&region)||v.region===region)&&terms.every(t=>norm([v.title,v.category,v.description,v.source,v.region,v.conditions].join(" ")).includes(t)));
 if(sort==="time")return list.sort((a,b)=>a.minutes-b.minutes||b.checked.localeCompare(a.checked));
 if(sort==="deadline")return list.sort((a,b)=>(a.endsAt?Date.parse(a.endsAt):Infinity)-(b.endsAt?Date.parse(b.endsAt):Infinity)||b.checked.localeCompare(a.checked));
 return list.sort((a,b)=>b.checked.localeCompare(a.checked));
}
function chooseAlternatives(pool,hero,region,key){
 const used=new Set(hero?[hero.id]:[]),slots=[
 ["5分だけ暇な人へ",v=>v.minutes<=5&&primaryCandidate(v)],
 ["30分以上暇な人へ",v=>v.minutes>=30&&primaryCandidate(v)],
 ["外出したい人へ",v=>category(v)==="お出かけ"&&openDay(v,key)&&(!region||v.region===region)]
 ];
 const results=[];
 for(let [label,pred] of slots){
  const matches=pool.filter(v=>!used.has(v.id)&&pred(v));
  const index=matches.length?((dayNumber(key)%matches.length)+matches.length)%matches.length:0;
  const v=matches[index];if(v){results.push({label,item:v});used.add(v.id);}
 }
 return results;
}
function deadlineLabel(v,now){
 if(!v.endsAt)return null;
 const end=new Date(v.endsAt),diff=end-now;if(diff<=0)return"終了";
 // A midnight exclusive boundary describes the preceding calendar day.
 const dayEnd=instantLabel(end).endsWith("00:00")||instantLabel(end).endsWith("24:00");
 const last=dayEnd?dateLabel(new Date(end-DAY))+"まで":instantLabel(end)+"まで";
 if(diff<DAY)return"24時間以内に終了予定｜"+last;
 return last;
}
function tone(v){return category(v)==="ゲーム"?"play":category(v)==="動画"?"watch":category(v)==="お出かけ"?"outside":"read"}
function validate(data){
 const errors=[];if(!data||!Array.isArray(data.items)||!data.schedule||typeof data.schedule!=="object"||Array.isArray(data.schedule))return["items/schedule required"];
 if(!Number.isFinite(dayNumber(data.checked)))errors.push("checked date required");
 const ids=new Set();
 for(const v of data.items){
   if(!v||typeof v!=="object"){errors.push("invalid item");continue;}
   if(!/^[a-z0-9-]+$/.test(v.id||"")||ids.has(v.id))errors.push("invalid duplicate id: "+v.id);ids.add(v.id);
   for(const f of ["title","category","symbol","description","conditions","source","url","checked"])if(typeof v[f]!=="string"||!v[f].trim())errors.push(v.id+" "+f);
   if(!safeUrl(v.url))errors.push(v.id+" insecure URL");
   if(v.source==="青空文庫"&&!/^https:\/\/www\.aozora\.gr\.jp\/cards\/\d+\/files\/[^/]+\.html$/.test(v.url))errors.push(v.id+" Aozora body URL required");
   if(dayNumber(v.checked)>dayNumber(data.checked))errors.push(v.id+" checked later than site");
   if(typeof v.category==="string"&&v.category.startsWith("お出かけ")&&!v.region)errors.push(v.id+" region required");
   if(v.editorial!==undefined&&(!Array.isArray(v.editorial)||v.editorial.some(p=>typeof p!=="string")))errors.push(v.id+" editorial");
   if(v.closedDates!==undefined&&(!Array.isArray(v.closedDates)||v.closedDates.some(a=>!Number.isFinite(dayNumber(a)))))errors.push(v.id+" closedDates");
   if(v.closedWeekdays!==undefined&&(!Array.isArray(v.closedWeekdays)||v.closedWeekdays.some(a=>!Number.isInteger(a)||a<0||a>6)))errors.push(v.id+" closedWeekdays");
   if(v.volumeLinks!==undefined&&(!Array.isArray(v.volumeLinks)||v.category!=="漫画"||!v.endsAt||v.volumeLinks.length<2||v.volumeLinks.some(x=>!x||!Number.isInteger(x.number)||x.number<1||!safeUrl(x.url))||new Set(v.volumeLinks.map(x=>x?.number)).size!==v.volumeLinks.length))errors.push(v.id+" volumeLinks");
   if(v.retired!==undefined&&typeof v.retired!=="boolean")errors.push(v.id+" retired");
   if(!/^\d{4}-\d{2}-\d{2}$/.test(v.checked||"")||!Number.isFinite(dayNumber(v.checked)))errors.push(v.id+" checked");
   if(!Number.isFinite(v.minutes)||v.minutes<1||v.minutes>600)errors.push(v.id+" minutes");
   for(const f of ["startsAt","endsAt"])if(v[f]&&(!Number.isFinite(Date.parse(v[f]))||!/(Z|[+-]\d{2}:\d{2})$/.test(v[f])))errors.push(v.id+" "+f);
   if(v.startsAt&&v.endsAt&&Date.parse(v.startsAt)>=Date.parse(v.endsAt))errors.push(v.id+" range");
 }
 for(const [date,id] of Object.entries(data.schedule)){
  if(!Number.isFinite(dayNumber(date))||!ids.has(id))errors.push("schedule "+date);
 }
 if(data.mangaSchedule!==undefined){
  if(!data.mangaSchedule||typeof data.mangaSchedule!=="object"||Array.isArray(data.mangaSchedule))errors.push("mangaSchedule invalid");
  else for(const [date,picks] of Object.entries(data.mangaSchedule)){
   if(!Number.isFinite(dayNumber(date))||!Array.isArray(picks)||picks.length>2||new Set(picks).size!==picks.length||picks.some(id=>!data.items.some(v=>v.id===id&&v.category==="漫画"&&v.volumeLinks?.length>=2)))errors.push("mangaSchedule "+date);
  }
 }
 return errors;
}
if(typeof module!=="undefined")module.exports={jstKey,active,selectDaily,chooseAlternatives,deadlineLabel,validate,category,primaryCandidate,catalogItems,openDay,chooseManga,mangaScheduleKey};
if(typeof document==="undefined")return;
const data=window.HIMA_DATA,$=s=>document.querySelector(s),state={now:new Date(),hero:null,extra:false,region:"",filter:"すべて",query:"",sort:"new",limit:6};
function storeGet(key){try{return localStorage.getItem(key)||""}catch{return""}}
function storeSet(key,value){try{localStorage.setItem(key,value)}catch{}}
function el(tag,value,cls){const e=document.createElement(tag);if(value!=null)e.textContent=value;if(cls)e.className=cls;return e;}
function append(parent,tag,value,cls){const e=el(tag,value,cls);parent.append(e);return e;}
function tagify(parent,labels){parent.replaceChildren();labels.forEach(t=>append(parent,"span",t,"tag"))}
function cta(v){return v.cta||(category(v)==="小説"?"今すぐ読む":category(v)==="漫画"?"漫画を読む":category(v)==="ゲーム"?"遊ぶ":category(v)==="動画"?"視聴する":"公式案内へ")}
function renderHero(v,extra=false){
 const title=$("#hero-title"), link=$("#hero-link");
 $("#hero-label").textContent=extra?"もうひとつの提案":"今日のイチオシ";
 $("#hero-deadline").hidden=true;$("#hero-detail").hidden=true;
 if(!v){$("#hero-tags").replaceChildren();$("#hero-source").textContent="";$("#hero-symbol").textContent="☀";title.textContent="新しいおすすめを準備中";$("#hero-desc").textContent="次の確認までお待ちください。";$("#hero-conditions").textContent="";link.hidden=true;$("#another").hidden=true;return;}
 link.hidden=false;$("#another").hidden=false;
 tagify($("#hero-tags"),[v.category,"0円","約"+v.minutes+"分"]);
 title.textContent=v.title;$("#hero-desc").textContent=v.description;
 $("#hero-conditions").textContent=v.conditions;$("#hero-symbol").textContent=v.symbol;
 $(".illustration").dataset.tone=tone(v);
 link.href=v.url;link.textContent=cta(v)+" ↗";$("#hero-detail").href="articles/"+encodeURIComponent(v.id)+"/";$("#hero-detail").hidden=false;
 $("#hero-source").textContent="出典："+v.source+"｜確認："+v.checked.replaceAll("-","/");
 const deadline=deadlineLabel(v,state.now);if(deadline){$("#hero-deadline").textContent=deadline;$("#hero-deadline").hidden=false;}
}
function card(v,label,upcoming=false,showVolumes=false){
 const c=el("article",null,"mini");
 append(c,"span",(label||v.category)+(v.kind==="claim"?"｜受け取り条件あり":v.kind==="sample"?"｜試供品":""),"slot");const icon=append(c,"span",v.symbol,"icon");icon.setAttribute("aria-hidden","true");
 append(c,"h3",v.title);
 if(upcoming)append(c,"p","開始予定："+instantLabel(new Date(v.startsAt)),"deadline");
 else {const deadline=deadlineLabel(v,state.now);if(deadline)append(c,"p",deadline,"deadline");if(category(v)==="お出かけ"&&!openDay(v,state.key))append(c,"p","本日は休館日｜最新の開館情報を確認","deadline");}
 append(c,"p",v.description);append(c,"p",v.conditions);
 append(c,"p","約"+v.minutes+"分｜"+v.source+"｜確認 "+v.checked.replaceAll("-","/"),"source");
 const a=append(c,"a",(upcoming?"公式の予定を見る":cta(v))+" ↗","cta");a.href=v.url;const detail=append(c,"a","詳しい条件","detail-link");detail.href="articles/"+encodeURIComponent(v.id)+"/";
 if(showVolumes&&v.volumeLinks){const links=append(c,"div",null,"volume-links");for(const volume of v.volumeLinks){const link=append(links,"a",volume.number+"巻","volume-link");link.href=volume.url;}}
 return c;
}
function safeSection(id,list,items,make){const s=$(id),g=$(list);g.replaceChildren();items.forEach(v=>g.append(make(v)));s.hidden=items.length===0}
function renderAlternatives(){
 const selected=chooseAlternatives(state.pool,state.hero,state.region,state.key);
 $("#alternatives").replaceChildren();
 for(const x of selected)$("#alternatives").append(card(x.item,x.label));
 if(state.region&&!selected.some(x=>category(x.item)==="お出かけ"))append($("#alternatives"),"p","選択した地域で今日案内できる候補はありません。休館日や別の地域も確認できます。","muted");
}
function catalog(){
 const list=catalogItems(state.pool,state.filter,state.query,state.region,state.sort);
 const rows=list.slice(0,state.limit);$("#catalog").replaceChildren();for(const item of rows)$("#catalog").append(card(item));
 $("#match-count").textContent=list.length+"件の掲載候補"+(state.filter==="お出かけ"&&state.region?"（"+state.region+"）":"");
 if(!list.length)append($("#catalog"),"p","一致する無料情報はありません。別のジャンルやキーワードを試してみてください。","muted");
 $("#more").hidden=state.limit>=list.length;
 for(const b of $("#filters").children)b.setAttribute("aria-pressed",String(b.textContent===state.filter));
}
function start(now=new Date()){
 const x=selectDaily(data,now),sameDay=state.key===x.key;
 const rotated=sameDay&&state.extra&&x.pool.find(v=>v.id===state.hero?.id);
 state.now=now;Object.assign(state,x);state.extra=!!rotated;
 if(rotated)state.hero=rotated;
 $("#today").dateTime=x.key;$("#today").textContent=dateLabel(now);
 $("#freshness").textContent=x.scheduled?"日替わりの提案":"保存済み候補から";
 $("#updated").textContent="情報の最終確認："+data.checked.replaceAll("-","/")+"。各カードの確認日と期限をご参照ください。";
 renderHero(state.hero,state.extra);const candidates=x.pool.filter(v=>v.id!==state.hero?.id&&primaryCandidate(v));
 $("#another").hidden=candidates.length===0;
 $("#another").onclick=()=>{const candidates=state.pool.filter(primaryCandidate);if(candidates.length<2)return;const i=candidates.findIndex(v=>v.id===state.hero?.id);state.hero=candidates[(i+1)%candidates.length];state.extra=true;renderHero(state.hero,true);renderAlternatives();};
 const regions=[...new Set(x.pool.filter(v=>v.region).map(v=>v.region))].sort((a,b)=>a.localeCompare(b,"ja"));const region=$("#region");region.replaceChildren(el("option","指定なし"));
 region.children[0].value="";for(const r of regions){const opt=append(region,"option",r);opt.value=r;}
 const saved=sameDay?state.region:storeGet("hima-region");state.region=regions.includes(saved)?saved:"";region.value=state.region;
 region.onchange=()=>{state.region=region.value;storeSet("hima-region",state.region);renderAlternatives();state.limit=6;catalog()};
 renderAlternatives();
 const manga=chooseManga(data,now),mangaToday=mangaScheduleKey(data,now)===x.key;
 $("#daily-manga-heading").textContent=mangaToday?"今日の無料漫画・まとめ読み":"現在読める無料漫画・まとめ読み";
 $("#daily-manga-intro").textContent=mangaToday?"単行本を複数巻、0円で。今日のおすすめを厳選しました。":"前回のおすすめのうち、確認済みの無料期間内の作品です。";
 safeSection("#daily-manga","#daily-manga-list",manga,v=>card(v,v.source+"｜"+v.volumeLinks.length+"巻無料",false,true));
 const urgent=x.pool.filter(v=>v.endsAt&&!manga.some(m=>m.id===v.id)&&v.id!==state.hero?.id&&new Date(v.endsAt)-now<=3*DAY).sort((a,b)=>Date.parse(a.endsAt)-Date.parse(b.endsAt)).slice(0,3);
 safeSection("#urgent","#urgent-list",urgent,v=>card(v,"期間限定"));
 const upcoming=data.items.filter(v=>!v.retired&&safeUrl(v.url)&&fresh(v,now)&&v.startsAt&&Date.parse(v.startsAt)>now&&Date.parse(v.startsAt)-now<=14*DAY&&(!v.endsAt||Date.parse(v.endsAt)>Date.parse(v.startsAt))).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt)).slice(0,3);
 safeSection("#upcoming","#upcoming-list",upcoming,v=>card(v,v.category,true));
 const cats=["すべて",...new Set(x.pool.map(category))];$("#filters").replaceChildren();if(!sameDay){state.filter="すべて";state.limit=6;state.query="";state.sort="new";}
 if(!cats.includes(state.filter))state.filter="すべて";
 $("#catalog-total").textContent=x.pool.length+"件";
 const search=$("#catalog-search"),sort=$("#catalog-sort");search.value=state.query;sort.value=state.sort;
 search.oninput=()=>{state.query=search.value;state.limit=6;catalog()};
 sort.onchange=()=>{state.sort=sort.value;state.limit=6;catalog()};
 for(const name of cats){const b=append($("#filters"),"button",name,"filter");b.type="button";b.onclick=()=>{state.filter=name;state.limit=6;catalog()};}
 $("#more").onclick=()=>{state.limit+=6;catalog()};catalog();
 const archive=Object.entries(data.schedule).filter(([key])=>key<x.key).sort((a,b)=>b[0].localeCompare(a[0])).map(([key,id])=>({key,item:x.pool.find(v=>v.id===id)})).filter(a=>a.item).slice(0,7);
 safeSection("#archive","#archive-list",archive,v=>card(v.item,v.key.replaceAll("-","/")));
}
$("#share").onclick=async()=>{const url=location.origin+location.pathname;try{if(navigator.share)await navigator.share({title:"今日の暇つぶし",text:"今日、何しよう？ 無料で楽しめることをひとつ。",url});else if(navigator.clipboard){await navigator.clipboard.writeText(url);$("#share").textContent="リンクをコピーしました";}}catch{/* user may cancel share */}};
start();
// Open tabs refresh at date rollover or when an eligible offer starts/expires.
setInterval(()=>{
 const now=new Date();
 if(jstKey(now)!==state.key||state.pool.some(v=>v.endsAt&&new Date(v.endsAt)<=now)||
    data.items.some(v=>v.startsAt&&new Date(v.startsAt)>state.now&&active(v,now)))start(now);
},60000);
})();
