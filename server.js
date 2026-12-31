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
const map={};rayonlar.forEach(r=>map[norm(r)]=r);
let xallar={},adamlar={},adamRayon={},vaxt=180,qalib='',lider='',mahniCache={};
async function mahniTap(rayon){
 if(mahniCache[rayon])return mahniCache[rayon];
 try{
  const q=encodeURIComponent(rayon+' haqqında mahnı');
  const c=await fetch('https://www.youtube.com/results?search_query='+q,{headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'az,en'}});
  const h=await c.text();
  const t=h.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
  if(t){mahniCache[rayon]=t[1];return t[1];}
 }catch(e){}
 return '';
}
async function liderYoxla(){
 const r=Object.entries(xallar).sort((a,b)=>b[1]-a[1]);
 const yeni=r[0]?r[0][0]:'';
 if(yeni&&yeni!==lider){
  lider=yeni;
  const videoId=await mahniTap(yeni);
  if(videoId&&lider===yeni)io.emit('mahni',{rayon:yeni,videoId});
 }
}
function gonder(){
 const r=Object.entries(xallar).map(([ad,xal])=>({ad,xal})).sort((a,b)=>b.xal-a.xal);
 const a=Object.entries(adamlar).map(([ad,xal])=>({ad,xal})).sort((x,y)=>y.xal-x.xal).slice(0,10);
 io.emit('state',{rayonlar:r,adamlar:a,vaxt,qalib});
 liderYoxla();
}
function xalVer(user,rayon,n){
 if(!rayon)return;
 xallar[rayon]=(xallar[rayon]||0)+n;
 if(user)adamlar[user]=(adamlar[user]||0)+n;
 gonder();
}
function sifirla(){xallar={};adamlar={};adamRayon={};vaxt=180;qalib='';lider='';gonder();}
setInterval(()=>{
 if(vaxt>0){vaxt--;if(vaxt===0){const r=Object.entries(xallar).sort((a,b)=>b[1]-a[1]);qalib=r[0]?r[0][0]:'';}}
 gonder();
},1000);
let conn=null;
io.on('connection',socket=>{
 gonder();
 socket.on('qosul',async ad=>{
  ad=String(ad||'').replace('@','').trim();
  if(!ad)return;
  sifirla();
  try{
   if(conn)conn.disconnect();
   conn=new TikTokLiveConnection(ad);
   const userOf=d=>d?.user?.uniqueId||d?.uniqueId||d?.userId||'';
   conn.on(WebcastEvent.CHAT||'chat',d=>{
    const user=userOf(d);
    const rayon=map[norm(d.comment||d.content||'')];
    if(rayon){adamRayon[user]=rayon;xalVer(user,rayon,1);}
   });
   conn.on(WebcastEvent.LIKE||'like',d=>{
    const user=userOf(d);
    if(adamRayon[user])xalVer(user,adamRayon[user],1);
   });
   conn.on(WebcastEvent.FOLLOW||'follow',d=>{
    const user=userOf(d);
    if(adamRayon[user])xalVer(user,adamRayon[user],10);
   });
   conn.on(WebcastEvent.GIFT||'gift',d=>{
    const user=userOf(d);
    const n=(d.diamondCount||d.giftDetails?.diamondCount||1)*(d.repeatCount||1);
    if(adamRayon[user])xalVer(user,adamRayon[user],n*10);
   });
   await conn.connect();
   io.emit('status','Qoşuldu: @'+ad);
  }catch(e){io.emit('status','Qoşula bilmədi: '+e.message);}
 });
 socket.on('reset',sifirla);
});
'gift',d'gift',dapp.get('/',(req,res)=>res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rayon Oyunu</title><script src="/socket.io/socket.io.js"><\/script><style>body{margin:0;background:#111;color:#fff;font-family:Arial;text-align:center;padding:15px}input,button{font-size:18px;padding:10px;border-radius:8px;border:0}button{background:#25d366;color:#fff}.r{background:#222;margin:8px auto;padding:12px;border-radius:10px;max-width:500px;display:flex;justify-content:space-between;font-size:22px}#qalib{display:none;position:fixed;inset:0;background:rgba(0,0,0,.9);padding-top:40vh}#qalib h1{font-size:54px;color:gold}#player{position:absolute;left:0;top:0;width:2px;height:2px;overflow:hidden;opacity:0;pointer-events:none}iframe{width:2px;height:2px;border:0}</style></head><body><h2>Rayonunu yaz, rayonunu 1-ci elə!</h2><input id="u" value="azegamehub"><button onclick="qosul()">Qoşul</button> <button onclick="s.emit('reset')">Yenidən</button><p id="st"></p><h3 id="mahniAd"></h3><div id="player"></div><h3 id="vaxt"></h3><div id="rayonlar"></div><h3>Hədiyyə atanlar</h3><div id="adamlar"></div><div id="qalib"><h1 id="qad"></h1><h2>Təbriklər!</h2></div>
<script>const s=io();let indiki='',qvaxt=false;document.getElementById('qalib').onclick=()=>s.emit('reset');function qosul(){document.getElementById('st').textContent='Qoşulur...';s.emit('qosul',document.getElementById('u').value);}s.on('status',t=>document.getElementById('st').textContent=t);s.on('mahni',d=>{if(d.videoId===indiki)return;indiki=d.videoId;document.getElementById('mahniAd').textContent='🎵 '+d.rayon+' mahnısı';document.getElementById('player').innerHTML='<iframe width="2" height="2" allow="autoplay; encrypted-media" src="https://www.youtube.com/embed/'+d.videoId+'?autoplay=1&rel=0"></iframe>';});s.on('state',d=>{document.getElementById('vaxt').textContent='Qalan vaxt: '+Math.floor(d.vaxt/60)+':'+String(d.vaxt%60).padStart(2,'0');document.getElementById('rayonlar').innerHTML=d.rayonlar.length?d.rayonlar.map((r,i)=>'<div class="r"><span>'+(i+1)+'. '+r.ad+'</span><b>'+r.xal+'</b></div>').join(''):'Hələ rayon yoxdur';document.getElementById('adamlar').innerHTML=d.adamlar.length?d.adamlar.map(a=>'<div>'+a.ad+': '+a.xal+'</div>').join(''):'Hələ yoxdur';const q=document.getElementById('qalib');if(d.qalib){document.getElementById('qad').textContent=d.qalib;q.style.display='block';if(!qvaxt){qvaxt=true;setTimeout(()=>s.emit('reset'),15000);}}else{q.style.display='none';qvaxt=false;}});<\/script></body></html>`));
server.listen(process.env.PORT||3000,()=>console.log('Server işləyir'));
