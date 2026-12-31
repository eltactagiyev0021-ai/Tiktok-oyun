const express=require('express');
const http=require('http');
const {Server}=require('socket.io');
const tiktok=require('tiktok-live-connector');
const TikTokLiveConnection=tiktok.TikTokLiveConnection||tiktok.WebcastPushConnection;
const WebcastEvent=tiktok.WebcastEvent||{};
const app=express();
const server=http.createServer(app);
const io=new Server(server);

const rayonlar=['Bakı','Gəncə','Sumqayıt','Mingəçevir','Şirvan','Naxçıvan','Lənkəran','Şəki','Yevlax','Xırdalan','Abşeron','Ağcabədi','Ağdam','Ağdaş','Ağstafa','Ağsu','Astara','Balakən','Bərdə','Beyləqan','Biləsuvar','Cəbrayıl','Cəlilabad','Daşkəsən','Füzuli','Gədəbəy','Goranboy','Göygöl','Göyçay','Hacıqabul','İmişli','İsmayıllı','Kəlbəcər','Kürdəmir','Laçın','Lerik','Masallı','Neftçala','Oğuz','Qax','Qazax','Qəbələ','Qobustan','Quba','Qubadlı','Qusar','Saatlı','Sabirabad','Salyan','Samux','Siyəzən','Şabran','Şamaxı','Şəmkir','Şuşa','Tərtər','Tovuz','Ucar','Xaçmaz','Xızı','Xocalı','Xocavənd','Yardımlı','Zaqatala','Zəngilan','Zərdab'];

function norm(s){return String(s||'').toLowerCase().trim().replaceAll('ş','s').replaceAll('ç','c').replaceAll('ğ','g').replaceAll('ü','u').replaceAll('ö','o').replaceAll('ı','i').replaceAll('ə','e').replace(/[^a-z]/g,'');}
const map={};
rayonlar.forEach(r=>map[norm(r)]=r);

let xallar={},adamlar={},adamRayon={},vaxt=180,qalib='',lider='',mahniCache={};

async function mahniTap(rayon){
  if(mahniCache[rayon])return mahniCache[rayon];
  try{
    const q=encodeURIComponent(rayon+' haqqında mahnı');
    const cavab=await fetch('https://www.youtube.com/results?search_query='+q,{headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'az,en'}});
    const html=await cavab.text();
    const tap=html.match(/"videoId":"
