(function(){
"use strict";
const KEY="hima-analytics-optout";
function blockedByBrowser(nav,win){
 return nav.globalPrivacyControl===true||[nav.doNotTrack,win.doNotTrack,nav.msDoNotTrack].some(x=>x==="1"||x==="yes"||x===1)||nav.webdriver===true;
}
function requestFor(config,location,nav,win,optout){
 if(optout||blockedByBrowser(nav,win)||!config)return null;
 try{
   const url=new URL(config.endpoint),canonical=new URL(config.canonical);
   if(url.protocol!=="https:"||!(/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.goatcounter\.com$/.test(url.hostname))||url.port||url.username||url.password||url.pathname!=="/count"||url.search||url.hash)return null;
   if(canonical.protocol!=="https:"||location.origin!==canonical.origin||![canonical.pathname,canonical.pathname+"index.html"].includes(location.pathname))return null;
   if(!/^\/(?:articles\/[a-z0-9-]+\/)?$/.test(config.page))return null;
   url.searchParams.set("p",config.page);
   return {url:url.href,options:{method:"GET",mode:"no-cors",credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store",keepalive:true}};
 }catch{return null}
}
if(typeof module!=="undefined")module.exports={blockedByBrowser,requestFor};
if(typeof document==="undefined")return;
const config=document.currentScript?.dataset;
let optedOut=false,storageAvailable=true;
try{optedOut=localStorage.getItem(KEY)==="1";}catch{storageAvailable=false;optedOut=true;}
const control=document.querySelector("#analytics-optout"),state=document.querySelector("#analytics-state");
function show(){
 if(!control||!state)return;
 const blocked=blockedByBrowser(navigator,window);
 state.textContent=blocked?"ブラウザ設定により集計は無効です。":!storageAvailable?"端末内設定が利用できないため、集計は無効です。":optedOut?"この端末の集計は無効です。":"この端末の集計は有効です。";
 control.hidden=blocked||!storageAvailable;
 control.textContent=optedOut?"アクセス集計を許可する":"アクセス集計を拒否する";
}
if(control){control.addEventListener("click",()=>{try{const next=!optedOut;if(next)localStorage.setItem(KEY,"1");else localStorage.removeItem(KEY);optedOut=next;}catch{storageAvailable=false;optedOut=true;}show();});show();}
const req=requestFor(config,window.location,navigator,window,optedOut);
if(req&&typeof fetch==="function")fetch(req.url,req.options).catch(()=>{});
})();
