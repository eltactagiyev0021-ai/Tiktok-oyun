const express=require('express');
const http=require('http');
const {Server}=require('socket.io');
const t=require('tiktok-live-connector');
const Conn=t.TikTokLiveConnection||t.WebcastPushConnection;
const Ev=t.WebcastEvent||{};
const app=express(),server=http.createServer(app),io=new Server(server);
const bolgeler=['Bakı','Gəncə','Sumqayıt','Mingəçevir','Şirvan','Naxçıvan','Lənkəran','Şəki','Yevlax','Xırdalan','Abşeron','Ağcabədi','Ağdam','Ağdaş','Ağstafa','Ağsu','Astara','Balakən','Bərdə','Beyləqan','Biləsuvar','Cəbrayıl','Cəlilabad','Daşkəsən','Füzuli','Gədəbəy','Goranboy','Göygöl','Göyçay','Hacıqabul','İmişli','İsmayıllı','Kəlbəcər','Kürdəmir','Laçın','Lerik','Masallı','Neftçala','Oğuz','Qax','Qazax','Qəbələ','Qobustan','Quba','Qubadlı','Qusar','Saatlı','Sabirabad','Salyan','Samux','Siyəzən','Şabran','Şamaxı','Şəmkir','Şuşa','Tərtər','Tovuz','Ucar','Xaçmaz','Xızı','Xocalı','Xocavənd','Yardımlı','Zaqatala','Zəngilan','Zərdab'];
const norm=s=>String(s||'').toLowerCase().trim().replaceAll('ş','s').replaceAll('ç','c').replaceAll('ğ','g').replaceAll('ü','u').replaceAll('ö','o').replaceAll('ı','i').replaceAll('ə','e').replace(/[^a-z]/g,'');
const map={};bolgeler.forEach(r=>map[norm(r)]=r);
let xallar={},adamBolge={},adamlar={},vaxt=600,qalib='',qalibVaxt=0,lider='',cache={};
async function mahniTap(bolge){
 if(cache[bolge])return cache[bolge];
 try{
  const c=await fetch('https://www.youtube.com/results?search_query='+encodeURIComponent(bolge+' haqqında mahnı'),{headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'az,en'}});
  const m=(await c.text()).match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
  if(m){cache[bolge]=m[1];return m[1];}
 }catch(e){}
 return '';
}
async function liderYoxla(){
 const r=Object.entries(xallar).sort((a,b)=>b[1]-a[1]);const yeni=r[0]?r[0][0]:'';
 if(yeni&&yeni!==lider){lider=yeni;const id=await mahniTap(yeni);if(id&&lider===yeni)io.emit('mahni',{bolge:yeni,videoId:id});}
}
function topAdam(bolge){let en=null;for(const [ad,a] of Object.entries(adamlar))if(a.bolge===bolge&&(!en||a.xal>en.xal))en={ad,...a};return en;}
function gonder(){
 const r=Object.entries(xallar).map(([ad,xal])=>{const a=topAdam(ad);return{ad,xal,adam
