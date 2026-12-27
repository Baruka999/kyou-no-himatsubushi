(function(){
"use strict";
const item=window.HIMA_DATA?.items?.find(i=>i.id===document.body.dataset.articleId),status=document.querySelector("#article-state"),cta=document.querySelector("#article-cta");
function jstDay(now){return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);}
function closedToday(i,key){return (i.closedDates||[]).includes(key)||(i.closedWeekdays||[]).includes(new Date(key+"T00:00:00Z").getUTCDay());}
function update(now=new Date()){
 if(!item||!status)return;
 const volumes=document.querySelector("#article-volumes");if(volumes)volumes.hidden=true;
 if(item.retired||(item.endsAt&&Date.parse(item.endsAt)<=now)){status.textContent="無料期間終了・掲載終了";if(cta)cta.hidden=true;return;}
 if(item.startsAt&&Date.parse(item.startsAt)>now){status.textContent="無料開始前";if(cta){cta.hidden=false;cta.textContent="公式の予定を見る ↗";}return;}
 const key=jstDay(now),age=Date.parse(key)-Date.parse(item.checked);
 if(!Number.isFinite(age)||age<0||age>14*86400000){status.textContent="無料条件の再確認待ち";if(cta)cta.hidden=true;return;}
 if(closedToday(item,key)){status.textContent="本日は休館・休止";if(cta){cta.hidden=false;cta.textContent="公式の開館・参観情報を確認 ↗";}return;}
 if(volumes)volumes.hidden=false;
 status.textContent="確認時点で無料";if(cta){cta.hidden=false;cta.textContent=(item.cta||"公式サイトへ")+" ↗";}
}
update();setInterval(update,60000);
})();
