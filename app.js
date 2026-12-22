(function(){
"use strict";
const d=window.HIMA_DATA, $=s=>document.querySelector(s);
function dateKey(now){return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now)}
function active(v,now){return (!v.startsAt||new Date(v.startsAt)<=now)&&(!v.endsAt||new Date(v.endsAt)>now)&&/^https:\/\//.test(v.url)}
function add(parent,tag,value,cls){const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;parent.append(e);return e;}
function tags(v){return [v.category,"0円","約"+v.minutes+"分"];}
function render(now=new Date()){
 const key=dateKey(now), pool=d.items.filter(v=>active(v,now)), preferred=pool.find(v=>v.id===d.schedule[key]), fallback=pool.filter(v=>!v.endsAt), day=Math.floor(Date.parse(key+"T00:00:00Z")/86400000), hero=preferred||fallback[((day%fallback.length)+fallback.length)%fallback.length]||pool[0];
 $("#today").dateTime=key;$("#today").textContent=new Intl.DateTimeFormat("ja-JP",{month:"long",day:"numeric",weekday:"long",timeZone:"Asia/Tokyo"}).format(now);
 $("#updated").textContent="初回確認："+d.checked.replaceAll("-","/")+" ｜ "+(preferred?"今日の日替わり候補":"保存済み候補から提案（新規確認待ち）");
 if(!hero){$("#hero-title").textContent="確認済みの候補がありません";$("#hero-link").hidden=true;return;}
 $("#hero-tags").replaceChildren();tags(hero).forEach(t=>add($("#hero-tags"),"span",t,"tag"));
 $("#hero-title").textContent=hero.title;$("#hero-desc").textContent=hero.description;
 $("#hero-conditions").textContent=hero.conditions;$("#hero-symbol").textContent=hero.symbol;$("#hero-link").href=hero.url;$("#hero-link").textContent="公式サイトで楽しむ ↗";$("#hero-source").textContent="出典："+hero.source+"｜確認："+hero.checked.replaceAll("-","/");
 const remaining=pool.filter(v=>v.id!==hero.id), used=new Set([hero.id]);
 const slots=[["5分だけ暇な人へ",v=>v.minutes<=10],["30分以上暇な人へ",v=>v.minutes>=30&&!v.category.startsWith("お出かけ")],["外出したい人へ",v=>v.category.startsWith("お出かけ")]];
 $("#alternatives").replaceChildren();
 for(const [name,pred] of slots){let v=remaining.find(v=>!used.has(v.id)&&pred(v));if(!v)continue;used.add(v.id);const c=document.createElement("article");c.className="mini";add(c,"span",name,"slot");add(c,"span",v.symbol,"icon").setAttribute("aria-hidden","true");add(c,"h3",v.title);add(c,"p",v.conditions);add(c,"p","約"+v.minutes+"分｜"+v.source);const a=add(c,"a","公式サイトへ ↗");a.href=v.url;$("#alternatives").append(c);}
}
if(typeof document!=="undefined")render();
if(typeof module!=="undefined")module.exports={dateKey,active};
})();
