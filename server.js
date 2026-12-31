const express=require('express');
const http=require('http');
const {Server}=require('socket.io');
const t=require('tiktok-live-connector');
const Conn=t.TikTokLiveConnection||t.WebcastPushConnection;
const Ev=t.WebcastEvent||{};
const app=express();
const server=http.createServer(app);
const io=new Server(server);
const rayonlar=['Bakı','Gəncə','Sumqayıt','Mingəçevir','Şirvan','Naxçıvan','Lənkəran','Şəki','Yevlax','Xırdalan','Abşeron','Ağcabədi','Ağdam','Ağdaş','Ağstafa','Ağsu','Astara','Balakən','Bərdə','Beyləqan','Biləsuvar','Cəbrayıl','Cəlilabad','Daşkəsən','Füzuli','Gədəbəy','Goranboy','Göygöl','Göyçay','Hacıqabul','İmişli','İsmayıllı','Kəlbəcər','Kürdəmir','Laçın','Lerik','Masallı','Neftçala','Oğuz','Qax','Qazax','Qəbələ','Qobustan','Quba','Qubadlı','Qusar','Saatlı','Sabirabad','Salyan','Samux','Siyəzən','Şabran','Şamaxı','Şəmkir','Şuşa','Tərtər','Tovuz','Ucar','Xaçmaz','Xızı','Xocalı','Xocavənd','Yardımlı','Zaqatala','Zəngilan','Zərdab'];
const norm=s=>String(s||'').toLowerCase().trim().replaceAll('ş','s').replaceAll('ç','c').replaceAll('ğ','g').replaceAll('ü','u').replaceAll('ö','o').replaceAll('ı','i').replaceAll('ə','e').replace(/[^a-z]/g,'');
const map={};rayonlar.forEach(r=>map[norm(r)]=r);
let xallar={},hediyeciler={},adamRayon={},vaxt=600,qalib='',lider='',cache={};
async function youtubeTap(sorgu,uzun){
 const acar=sorgu+(uzun?'|uzun':'');
 if(cache[acar])return cache[acar];
 try{
  const url='https://www.youtube.com/results?search_query='+encodeURIComponent(sorgu);
  const c=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'az,en'}});
  const metn=await c.text();
  if(!uzun){
   const m=metn.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
   if(m){cache[acar]=m[1];return m[1];}
   return '';
  }
  let enUzun='',enBoyuk=0;
  const re=/"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,3000}?"lengthText":\{"simpleText":"([\d:]+)"/g;
  let m;
  while((m=re.exec(metn))!==null){
   const hisseler=m[2].split(':').map(Number);
   let saniye=0;
   for(const h of hisseler)saniye=saniye*60+h;
   if(saniye>enBoyuk){enBoyuk=saniye;enUzun=m[1];}
  }
  if(enUzun){cache[acar]=enUzun;return enUzun;}
 }catch(e){}
 return '';
}
async function liderYoxla(){
 const r=Object.entries(xallar).sort((a,b)=>b[1]-a[1]);
 const yeni=r[0]?r[0][0]:'';
 if(yeni&&yeni!==lider){
  lider=yeni;
  const mahniId=await youtubeTap(yeni+' haqqında mahnı');
  if(mahniId&&lider===yeni)io.emit('mahni',{rayon:yeni,videoId:mahniId});
  let videoId=await youtubeTap(yeni+' şəhəri Azərbaycan gəzinti',true);
  if(!videoId)videoId=await youtubeTap(yeni+' şəhəri Azərbaycan');
  if(videoId&&lider===yeni)io.emit('arxaVideo',{rayon:yeni,videoId});
 }
}
function gonder(){
 const r=Object.entries(xallar).map(([ad,xal])=>({ad,xal})).sort((a,b)=>b.xal-a.xal);
 io.emit('state',{rayonlar:r,adamlar:Object.entries(hediyeciler).map(([ad,xal])=>({ad,xal})).sort((a,b)=>b.xal-a.xal).slice(0,10),vaxt,qalib,lider:r[0]?r[0].ad:''});
 liderYoxla();
}
function xalVer(rayon,n){if(!rayon)return;xallar[rayon]=(xallar[rayon]||0)+n;gonder();}
function sifirla(){xallar={};hediyeciler={};adamRayon={};vaxt=600;qalib='';lider='';gonder();}
setInterval(()=>{if(vaxt>0){vaxt--;if(vaxt===0){const r=Object.entries(xallar).sort((a,b)=>b[1]-a[1]);qalib=r[0]?r[0][0]:'';}}gonder();},1000);
let conn=null;
io.on('connection',socket=>{
 gonder();
 socket.on('reset',sifirla);
 socket.on('qosul',async ad=>{
  ad=String(ad||'').replace('@','').trim();if(!ad)return;sifirla();
  try{
   if(conn)conn.disconnect();
   conn=new Conn(ad);
   const userOf=d=>d?.user?.uniqueId||d?.uniqueId||d?.user?.nickname||d?.nickname||String(d?.userId||d?.user?.userId||'');
   conn.on(Ev.CHAT||'chat',d=>{const u=userOf(d);const r=map[norm(d.comment||d.content||'')];if(r){adamRayon[u]=r;xalVer(r,1);}});
   conn.on(Ev.LIKE||'like',d=>{const u=userOf(d);if(adamRayon[u])xalVer(adamRayon[u],1);});
   conn.on(Ev.FOLLOW||'follow',d=>{const u=userOf(d);if(adamRayon[u])xalVer(adamRayon[u],10);});
   conn.on(Ev.GIFT||'gift',d=>{
    const u=userOf(d)||'Anonim';
    const n=(d.diamondCount||d.giftDetails?.diamondCount||d.gift?.diamondCount||1)*(d.repeatCount||1);
    hediyeciler[u]=(hediyeciler[u]||0)+n;
    if(adamRayon[u])xallar[adamRayon[u]]=(xallar[adamRayon[u]]||0)+n*10;
    gonder();
   });
   await conn.connect();
   io.emit('status','Qoşuldu: @'+ad);
  }catch(e){io.emit('status','Qoşula bilmədi: '+e.message);}
 });
});
app.get('/manifest.json',(req,res)=>res.json({name:'Rayon Oyunu',short_name:'Rayon Oyunu',start_url:'/',display:'standalone',background_color:'#111111',theme_color:'#ff0050',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]}));
app.get('/icon.svg',(req,res)=>{res.set('Content-Type','image/svg+xml');res.send('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#ff0050"/><text x="50" y="68" font-size="55" text-anchor="middle">🏆</text></svg>');});
app.get('/sw.js',(req,res)=>{res.set('Content-Type','application/javascript');res.send("self.addEventListener('fetch',e=>{});");});
const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rayon Oyunu</title><link rel="manifest" href="/manifest.json"><link rel="icon" href="/icon.svg"><meta name="theme-color" content="#ff0050"><meta name="mobile-web-app-capable" content="yes"><script src="/socket.io/socket.io.js"><\/script><style>body{margin:0;color:#fff;font-family:Arial;text-align:center;padding:15px 15px 130px;min-height:100vh;background:linear-gradient(135deg,#ff0050,#7b2ff7,#00c6ff)}#arxa{position:fixed;inset:0;z-index:-2;overflow:hidden;background:#000}#arxa iframe{position:absolute;top:50%;left:50%;width:177.78vh;height:100vh;min-width:100vw;min-height:56.25vw;transform:translate(-50%,-50%);border:0;pointer-events:none}#perde{position:fixed;inset:0;z-index:-1;background:rgba(0,0,0,.45)}h2{font-size:34px;text-shadow:2px 2px 8px #000;margin:5px}.r{background:rgba(0,0,0,.65);margin:8px auto;padding:12px;border-radius:15px;max-width:500px;display:flex;justify-content:space-between;font-size:24px;border:2px solid rgba(255,255,255,.4)}.r:first-child{background:linear-gradient(90deg,#ffd700,#ff8c00);color:#000;font-size:30px;transform:scale(1.05);box-shadow:0 0 25px gold}.h{background:rgba(255,0,80,.75);margin:6px auto;padding:10px;border-radius:12px;max-width:500px;display:flex;justify-content:space-between;font-size:22px;font-weight:bold}#vaxt{font-size:36px;background:rgba(0,0,0,.6);display:inline-block;padding:5px 20px;border-radius:20px}#alt{position:fixed;left:0;right:0;bottom:0;background:rgba(0,0,0,.85);padding:10px;z-index:4}#alt input,#alt button{font-size:18px;padding:10px;border-radius:20px;border:0}#alt button{background:#25d366;color:#fff;font-weight:bold}#st{margin:5px;font-size:15px}#qalib{display:none;position:fixed;inset:0;background:rgba(0,0,0,.9);padding-top:40vh;z-index:5}#qalib h1{font-size:64px;color:gold}#player{position:absolute;width:2px;height:2px;overflow:hidden;opacity:0}</style></head><body><div id="arxa"></div><div id="perde"></div><h2>🏆 Rayonunu yaz, rayonunu 1-ci elə! 🏆</h2><h3 id="mahniAd"></h3><div id="player"></div><h3 id="vaxt"></h3><div id="rayonlar"></div><h3>🎁 Hədiyyə atanlar</h3><div id="adamlar"></div><div id="alt"><input id="u" value="azegamehub"><button onclick="qosul()">Qoşul</button> <button onclick="s.emit('reset')">Yenidən</button><p id="st"></p></div><div id="qalib"><h1 id="qad"></h1><h2>🎉 Təbriklər! 🎉</h2></div><script>if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js');const s=io();let indiki='',indikiVideo='',qvaxt=false;document.getElementById('qalib').onclick=()=>s.emit('reset');function qosul(){document.getElementById('st').textContent='Qoşulur...';s.emit('qosul',document.getElementById('u').value);}s.on('status',t=>document.getElementById('st').textContent=t);s.on('mahni',d=>{if(d.videoId===indiki)return;indiki=d.videoId;document.getElementById('mahniAd').textContent='🎵 '+d.rayon+' mahnısı';document.getElementById('player').innerHTML='<iframe width="2" height="2" allow="autoplay" src="https://www.youtube.com/embed/'+d.videoId+'?autoplay=1&loop=1&playlist='+d.videoId+'"></iframe>';});s.on('arxaVideo',d=>{if(d.videoId===indikiVideo)return;indikiVideo=d.videoId;document.getElementById('arxa').innerHTML='<iframe allow="autoplay" src="https://www.youtube.com/embed/'+d.videoId+'?autoplay=1&mute=1&loop=1&playlist='+d.videoId+'&controls=0&modestbranding=1&playsinline=1"></iframe>';});s.on('state',d=>{document.getElementById('vaxt').textContent='⏰ '+Math.floor(d.vaxt/60)+':'+String(d.vaxt%60).padStart(2,'0');document.getElementById('rayonlar').innerHTML=d.rayonlar.length?d.rayonlar.map((r,i)=>'<div class="r"><span>'+(i===0?'👑':'')+(i+1)+'. '+r.ad+'</span><b>'+r.xal+'</b></div>').join(''):'Hələ rayon yoxdur';document.getElementById('adamlar').innerHTML=d.adamlar.length?d.adamlar.map((a,i)=>'<div class="h"><span>🎁 '+(i+1)+'. @'+a.ad+'</span><b>'+a.xal+' 💎</b></div>').join(''):'Hələ hədiyyə atan yoxdur';const q=document.getElementById('qalib');if(d.qalib){document.getElementById('qad').textContent=d.qalib;q.style.display='block';if(!qvaxt){qvaxt=true;setTimeout(()=>s.emit('reset'),15000);}}else{q.style.display='none';qvaxt=false;}});<\/script></body></html>`;
app.get('/',(req,res)=>res.send(html));
server.listen(process.env.PORT||3000,()=>console.log('Server işləyir'));
