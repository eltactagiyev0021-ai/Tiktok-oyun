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
let xallar={},hediyeciler={},adamRayon={},rayonAdam={},vaxt=600,qalib='',lider='',cache={};
function baxishSayi(metn){
 const s=String(metn||'').toLowerCase().replace(/\s/g,'');
 const m=s.match(/([\d.,]+)/);
 if(!m)return 0;
 let n=parseFloat(m[1].replace(/\.(?=\d{3})/g,'').replace(',','.'));
 if(/mlrd|milyard|billion|[\d]b/.test(s))n*=1e9;
 else if(/mn|milyon|million|[\d]m/.test(s))n*=1e6;
 else if(/min|[\d]k/.test(s))n*=1e3;
 return n;
}
async function mahniTap(rayon){
 if(cache[rayon])return cache[rayon];
 const sorgular=[rayon+' mahnısı ritmik',rayon+' haqqında mahnı',rayon+' mahnısı'];
 for(const sorgu of sorgular){
  try{
   const c=await fetch('https://www.youtube.com/results?search_query='+encodeURIComponent(sorgu),{headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'az,en'}});
   const metn=await c.text();
   let enYaxsi='',enBoyuk=-1;
   const re=/"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,4000}?"viewCountText":\{"simpleText":"([^"]+)"/g;
   let m;
   while((m=re.exec(metn))!==null){
    const baxish=baxishSayi(m[2]);
    if(baxish>enBoyuk){enBoyuk=baxish;enYaxsi=m[1];}
   }
   if(enYaxsi){cache[rayon]=enYaxsi;return enYaxsi;}
  }catch(e){}
 }
 return '';
}
async function liderYoxla(){
 const r=Object.entries(xallar).sort((a,b)=>b[1]-a[1]);
 const yeni=r[0]?r[0][0]:'';
 if(yeni&&yeni!==lider){
  lider=yeni;
  const id=await mahniTap(yeni);
  if(id&&lider===yeni)io.emit('mahni',{rayon:yeni,videoId:id});
 }
}
function enYaxsiAdam(rayon){
 const adamlar=rayonAdam[rayon]||{};
 const r=Object.entries(adamlar).map(([ad,v])=>({ad,xal:v.xal,sekil:v.sekil})).sort((a,b)=>b.xal-a.xal);
 return r[0]||null;
}
function gonder(){
 const r=Object.entries(xallar).map(([ad,xal])=>({ad,xal,adam:enYaxsiAdam(ad)})).sort((a,b)=>b.xal-a.xal);
 io.emit('state',{rayonlar:r,adamlar:Object.entries(hediyeciler).map(([ad,xal])=>({ad,xal})).sort((a,b)=>b.xal-a.xal).slice(0,10),vaxt,qalib,lider:r[0]?r[0].ad:''});
 liderYoxla();
}
function xalVer(user,sekil,rayon,n){
 if(!rayon)return;
 xallar[rayon]=(xallar[rayon]||0)+n;
 if(user){
  if(!rayonAdam[rayon])rayonAdam[rayon]={};
  if(!rayonAdam[rayon][user])rayonAdam[rayon][user]={xal:0,sekil:''};
  rayonAdam[rayon][user].xal+=n;
  if(sekil)rayonAdam[rayon][user].sekil=sekil;
 }
 gonder();
}
function sifirla(){xallar={};hediyeciler={};adamRayon={};rayonAdam={};vaxt=600;qalib='';lider='';gonder();}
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
   const sekilOf=d=>d?.user?.profilePictureUrl||d?.profilePictureUrl||d?.user?.profilePicture?.urls?.[0]||d?.user?.avatarThumb?.urlList?.[0]||d?.user?.avatarMedium?.urlList?.[0]||'';
   conn.on(Ev.CHAT||'chat',d=>{const u=userOf(d);const r=map[norm(d.comment||d.content||'')];if(r){adamRayon[u]=r;xalVer(u,sekilOf(d),r,1);}});
   conn.on(Ev.LIKE||'like',d=>{const u=userOf(d);if(adamRayon[u])xalVer(u,sekilOf(d),adamRayon[u],1);});
   conn.on(Ev.FOLLOW||'follow',d=>{const u=userOf(d);if(adamRayon[u])xalVer(u,sekilOf(d),adamRayon[u],10);});
   conn.on(Ev.GIFT||'gift',d=>{
    const u=userOf(d)||'Anonim';
    const n=(d.diamondCount||d.giftDetails?.diamondCount||d.gift?.diamondCount||1)*(d.repeatCount||1);
    hediyeciler[u]=(hediyeciler[u]||0)+n;
    if(adamRayon[u])xalVer(u,sekilOf(d),adamRayon[u],n*10);else gonder();
   });
   await conn.connect();
   io.emit('status','Qoşuldu: @'+ad);
  }catch(e){io.emit('status','Qoşula bilmədi: '+e.message);}
 });
});
app.get('/manifest.json',(req,res)=>res.json({name:'Rayon Oyunu',short_name:'Rayon Oyunu',start_url:'/',display:'standalone',background_color:'#111111',theme_color:'#ff0050',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]}));
app.get('/icon.svg',(req,res)=>{res.set('Content-Type','image/svg+xml');res.send('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#ff0050"/><text x="50" y="68" font-size="55" text-anchor="middle">🏆</text></svg>');});
app.get('/sw.js',(req,res)=>{res.set('Content-Type','application/javascript');res.send("self.addEventListener('fetch',e=>{});");});
const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rayon Yarışı</title><link rel="manifest" href="/manifest.json"><link rel="icon" href="/icon.svg"><meta name="theme-color" content="#ff0050"><meta name="mobile-web-app-capable" content="yes"><script src="/socket.io/socket.io.js"><\/script><style>body{margin:0;color:#fff;font-family:Arial;text-align:center;padding:15px 15px 130px;min-height:100vh;background:linear-gradient(#87ceeb 0%,#87ceeb 35%,#3a3a3a 35%,#222 100%);overflow-x:hidden}#daglar{position:fixed;top:8%;left:0;font-size:70px;white-space:nowrap;animation:hereket 18s linear infinite;z-index:0;opacity:.9}@keyframes hereket{from{transform:translateX(0)}to{transform:translateX(-50%)}}h2{font-size:34px;text-shadow:2px 2px 8px #000;margin:5px;position:relative;z-index:1}.yol{background:rgba(0,0,0,.75);margin:8px auto;padding:8px 12px;border-radius:15px;max-width:560px;border:2px solid rgba(255,255,255,.4);position:relative;z-index:1}.yol.lider{border-color:gold;box-shadow:0 0 25px gold}.ust{display:flex;justify-content:space-between;font-size:24px;font-weight:bold}.yol.lider .ust{color:gold;font-size:28px}.trek{position:relative;height:76px;background:#555;border-radius:10px;margin-top:5px;border-top:4px dashed #fff;border-bottom:4px dashed #fff}.masin{position:absolute;top:22px;font-size:40px;line-height:44px;z-index:2;transition:left 1s;text-align:center}.masin img{width:38px;height:38px;border-radius:50%;border:3px solid gold;display:block;margin:0 auto -8px;object-fit:cover;background:#fff}.masin .ad{font-size:12px;color:#fff;text-shadow:1px 1px 3px #000;display:block;line-height:14px;max-width:90px;overflow:hidden}.h{background:rgba(255,0,80,.85);margin:6px auto;padding:10px;border-radius:12px;max-width:500px;display:flex;justify-content:space-between;font-size:22px;font-weight:bold;position:relative;z-index:1}#vaxt{font-size:36px;background:rgba(0,0,0,.6);display:inline-block;padding:5px 20px;border-radius:20px;position:relative;z-index:1}#alt{position:fixed;left:0;right:0;bottom:0;background:rgba(0,0,0,.85);padding:10px;z-index:4}#alt input,#alt button{font-size:18px;padding:10px;border-radius:20px;border:0}#alt button{background:#25d366;color:#fff;font-weight:bold}#st{margin:5px;font-size:15px}#qalib{display:none;position:fixed;inset:0;background:rgba(0,0,0,.9);padding-top:35vh;z-index:5}#qalib h1{font-size:64px;color:gold}#player{position:absolute;width:2px;height:2px;overflow:hidden;opacity:.01;pointer-events:none}#player iframe{width:2px;height:2px;border:0}</style></head><body><div id="daglar">🏔️🌲🏔️🌳🏔️🌲🏔️🌳🏔️🌲🏔️🌳🏔️🌲🏔️🌳</div><h2>🏁 Rayonunu yaz, maşınını 1-ci elə! 🏁</h2><h3 id="mahniAd" style="position:relative;z-index:1"></h3><div id="player"></div><h3 id="vaxt"></h3><div id="rayonlar"></div><h3 style="position:relative;z-index:1">🎁 Hədiyyə atanlar</h3><div id="adamlar"></div><div id="alt"><input id="u" value="azegamehub"><button onclick="qosul()">Qoşul</button> <button onclick="s.emit('reset')">Yenidən</button><p id="st"></p></div><div id="qalib"><h1 id="qad"></h1><h2>🏆 Qalib! 🎉</h2></div><script>if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js');const s=io();let qvaxt=false,sonHtml='',indiki='';const masinlar=['🚗','🚙','🏎️','🚕','🚓','🚑','🛻','🚚'];document.getElementById('qalib').onclick=()=>s.emit('reset');function qosul(){document.getElementById('st').textContent='Qoşulur...';s.emit('qosul',document.getElementById('u').value);}s.on('status',t=>document.getElementById('st').textContent=t);s.on('mahni',d=>{if(d.videoId===indiki)return;indiki=d.videoId;document.getElementById('mahniAd').textContent='🎵 '+d.rayon+' mahnısı';document.getElementById('player').innerHTML='<iframe allow="autoplay; encrypted-media" allowfullscreen src="https://www.youtube.com/embed/'+d.videoId+'?autoplay=1&loop=1&playlist='+d.videoId+'&playsinline=1"></iframe>';});s.on('state',d=>{document.getElementById('vaxt').textContent='⏰ '+Math.floor(d.vaxt/60)+':'+String(d.vaxt%60).padStart(2,'0');const max=d.rayonlar.length?d.rayonlar[0].xal:1;const yeniHtml=d.rayonlar.length?d.rayonlar.map((r,i)=>'<div class="yol'+(i===0?' lider':'')+'"><div class="ust"><span>'+(i===0?'👑':'')+(i+1)+'. '+r.ad+'</span><b>'+r.xal+'</b></div><div class="trek"><span class="masin" style="left:'+(max?Math.round(r.xal/max*78):0)+'%">'+(r.adam&&r.adam.sekil?'<img src="'+r.adam.sekil+'">':'')+masinlar[i%masinlar.length]+(r.adam?'<span class="ad">@'+r.adam.ad+'</span>':'')+'</span></div></div>').join(''):'<div class="yol">Hələ rayon yoxdur</div>';if(yeniHtml!==sonHtml){sonHtml=yeniHtml;document.getElementById('rayonlar').innerHTML=yeniHtml;}document.getElementById('adamlar').innerHTML=d.adamlar.length?d.adamlar.map((a,i)=>'<div class="h"><span>🎁 '+(i+1)+'. @'+a.ad+'</span><b>'+a.xal+' 💎</b></div>').join(''):'Hələ hədiyyə atan yoxdur';const q=document.getElementById('qalib');if(d.qalib){document.getElementById('qad').textContent=d.qalib;q.style.display='block';if(!qvaxt){qvaxt=true;setTimeout(()=>s.emit('reset'),15000);}}else{q.style.display='none';qvaxt=false;}});<\/script></body></html>`;
app.get('/',(req,res)=>res.send(html));
server.listen(process.env.PORT||3000,()=>console.log('Server işləyir'));
