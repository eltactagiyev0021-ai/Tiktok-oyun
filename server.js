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
let xallar={},hediyeciler={},adamRayon={},vaxt=600,qalib='',lider='';
function gonder(){
 const r=Object.entries(xallar).map(([ad,xal])=>({ad,xal})).sort((a,b)=>b.xal-a.xal);
 const yeni=r[0]?r[0].ad:'';
 if(yeni&&yeni!==lider){lider=yeni;io.emit('lider',{rayon:yeni});}
 io.emit('state',{rayonlar:r,adamlar:Object.entries(hediyeciler).map(([ad,xal])=>({ad,xal})).sort((a,b)=>b.xal-a.xal).slice(0,10),vaxt,qalib,lider:yeni});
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
const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rayon Yarışı</title><link rel="manifest" href="/manifest.json"><link rel="icon" href="/icon.svg"><meta name="theme-color" content="#ff0050"><meta name="mobile-web-app-capable" content="yes"><script src="/socket.io/socket.io.js"><\/script><style>body{margin:0;color:#fff;font-family:Arial;text-align:center;padding:15px 15px 130px;min-height:100vh;background:linear-gradient(#87ceeb 0%,#87ceeb 35%,#3a3a3a 35%,#222 100%);overflow-x:hidden}#daglar{position:fixed;top:8%;left:0;font-size:70px;white-space:nowrap;animation:hereket 18s linear infinite;z-index:0;opacity:.9}@keyframes hereket{from{transform:translateX(0)}to{transform:translateX(-50%)}}h2{font-size:34px;text-shadow:2px 2px 8px #000;margin:5px;position:relative;z-index:1}.yol{background:rgba(0,0,0,.75);margin:8px auto;padding:8px 12px;border-radius:15px;max-width:560px;border:2px solid rgba(255,255,255,.4);position:relative;z-index:1}.yol.lider{border-color:gold;box-shadow:0 0 25px gold}.ust{display:flex;justify-content:space-between;font-size:24px;font-weight:bold}.yol.lider .ust{color:gold;font-size:28px}.trek{position:relative;height:52px;background:#555;border-radius:10px;margin-top:5px;border-top:4px dashed #fff;border-bottom:4px dashed #fff}.masin{position:absolute;top:4px;font-size:40px;line-height:44px;z-index:2;transition:left 1s}.h{background:rgba(255,0,80,.85);margin:6px auto;padding:10px;border-radius:12px;max-width:500px;display:flex;justify-content:space-between;font-size:22px;font-weight:bold;position:relative;z-index:1}#vaxt{font-size:36px;background:rgba(0,0,0,.6);display:inline-block;padding:5px 20px;border-radius:20px;position:relative;z-index:1}#alt{position:fixed;left:0;right:0;bottom:0;background:rgba(0,0,0,.85);padding:10px;z-index:4}#alt input,#alt button{font-size:18px;padding:10px;border-radius:20px;border:0}#alt button{background:#25d366;color:#fff;font-weight:bold}#st{margin:5px;font-size:15px}#qalib{display:none;position:fixed;inset:0;background:rgba(0,0,0,.9);padding-top:35vh;z-index:5}#qalib h1{font-size:64px;color:gold}</style></head><body><div id="daglar">🏔️🌲🏔️🌳🏔️🌲🏔️🌳🏔️🌲🏔️🌳🏔️🌲🏔️🌳</div><h2>🏁 Rayonunu yaz, maşınını 1-ci elə! 🏁</h2><h3 id="mahniAd" style="position:relative;z-index:1"></h3><h3 id="vaxt"></h3><div id="rayonlar"></div><h3 style="position:relative;z-index:1">🎁 Hədiyyə atanlar</h3><div id="adamlar"></div><div id="alt"><input id="u" value="azegamehub"><button onclick="qosul()">Qoşul</button> <button onclick="s.emit('reset')">Yenidən</button><p id="st"></p></div><div id="qalib"><h1 id="qad"></h1><h2>🏆 Qalib! 🎉</h2></div><script>if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js');const s=io();let qvaxt=false,audio=null,mahniTimer=null,sonLider='',sonHtml='';const masinlar=['🚗','🚙','🏎️','🚕','🚓','🚑','🛻','🚚'];function ses(tezlik,vaxt,tip,guc){const o=audio.createOscillator(),g=audio.createGain();o.type=tip;o.frequency.value=tezlik;g.gain.setValueAtTime(guc,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+vaxt);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+vaxt);}function kick(){const o=audio.createOscillator(),g=audio.createGain();o.frequency.setValueAtTime(150,audio.currentTime);o.frequency.exponentialRampToValueAtTime(45,audio.currentTime+.18);g.gain.setValueAtTime(.7,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.2);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.2);}function shaqqilti(guc){const b=audio.createBuffer(1,audio.sampleRate*.05,audio.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const src=audio.createBufferSource(),g=audio.createGain(),f=audio.createBiquadFilter();src.buffer=b;f.type='highpass';f.frequency.value=6000;g.gain.value=guc;src.connect(f);f.connect(g);g.connect(audio.destination);src.start();}function mahniBasla(rayon){if(!audio)return;clearInterval(mahniTimer);let toxum=0;for(const herf of rayon)toxum+=herf.charCodeAt(0);const kokler=[220,247,262,294];const kok=kokler[toxum%kokler.length];const qamma=[1,9/8,6/5,4/3,3/2,8/5,9/5,2];const melodiyalar=[[4,5,4,3,4,6,5,4,3,2,3,4,2,1,2,0],[7,6,5,4,5,6,7,7,6,5,4,3,4,5,4,3],[0,2,4,4,5,4,3,2,3,4,6,5,4,3,2,1],[4,4,6,7,6,5,4,5,3,3,5,6,5,4,3,2]];const mel=melodiyalar[toxum%melodiyalar.length];let addim=0;document.getElementById('mahniAd').textContent='🎵 '+rayon+' ritmi';mahniTimer=setInterval(()=>{const a=addim%16;if(a%4===0)kick();if(a%4===2)shaqqilti(.25);if(a%2===1)shaqqilti(.08);if(a%2===0)ses(kok/2,.22,'sine',.35);ses(kok*qamma[mel[a]],.24,'sawtooth',.07);ses(kok*qamma[mel[a]]*2,.18,'triangle',.12);addim++;},215);}document.getElementById('qalib').onclick=()=>s.emit('reset');function qosul(){if(!audio)audio=new(window.AudioContext||window.webkitAudioContext)();audio.resume();if(sonLider)mahniBasla(sonLider);document.getElementById('st').textContent='Qoşulur...';s.emit('qosul',document.getElementById('u').value);}s.on('status',t=>document.getElementById('st').textContent=t);s.on('lider',d=>{sonLider=d.rayon;mahniBasla(d.rayon);});s.on('state',d=>{document.getElementById('vaxt').textContent='⏰ '+Math.floor(d.vaxt/60)+':'+String(d.vaxt%60).padStart(2,'0');const max=d.rayonlar.length?d.rayonlar[0].xal:1;const yeniHtml=d.rayonlar.length?d.rayonlar.map((r,i)=>'<div class="yol'+(i===0?' lider':'')+'"><div class="ust"><span>'+(i===0?'👑':'')+(i+1)+'. '+r.ad+'</span><b>'+r.xal+'</b></div><div class="trek"><span class="masin" style="left:'+(max?Math.round(r.xal/max*80):0)+'%">'+masinlar[i%masinlar.length]+'</span></div></div>').join(''):'<div class="yol">Hələ rayon yoxdur</div>';if(yeniHtml!==sonHtml){sonHtml=yeniHtml;document.getElementById('rayonlar').innerHTML=yeniHtml;}document.getElementById('adamlar').innerHTML=d.adamlar.length?d.adamlar.map((a,i)=>'<div class="h"><span>🎁 '+(i+1)+'. @'+a.ad+'</span><b>'+a.xal+' 💎</b></div>').join(''):'Hələ hədiyyə atan yoxdur';const q=document.getElementById('qalib');if(d.qalib){document.getElementById('qad').textContent=d.qalib;q.style.display='block';if(!qvaxt){qvaxt=true;setTimeout(()=>s.emit('reset'),15000);}}else{q.style.display='none';qvaxt=false;}});<\/script></body></html>`;
app.get('/',(req,res)=>res.send(html));
server.listen(process.env.PORT||3000,()=>console.log('Server işləyir'));
