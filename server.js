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
let xallar={},adamBolge={},adamlar={},tikler={},vaxt=600,qalib='',qalibVaxt=0,lider='',cache={};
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
 const r=Object.entries(xallar).map(([ad,xal])=>{const a=topAdam(ad);return{ad,xal,adam:a?a.ad:'',sekil:a?a.sekil:''}}).sort((a,b)=>b.xal-a.xal);
 io.emit('state',{bolgeler:r,qalib});liderYoxla();
}
function xalVer(user,bolge,n,sekil){
 if(!bolge||qalib||!n)return;xallar[bolge]=(xallar[bolge]||0)+n;
 if(user){if(!adamlar[user])adamlar[user]={xal:0,bolge,sekil:sekil||''};adamlar[user].bolge=bolge;adamlar[user].xal+=n;if(sekil)adamlar[user].sekil=sekil;}
 gonder();
}
function sifirla(){xallar={};adamlar={};adamBolge={};tikler={};vaxt=600;qalib='';qalibVaxt=0;lider='';io.emit('mahniDayan');gonder();}
setInterval(()=>{
 if(qalib){qalibVaxt++;if(qalibVaxt>=10)sifirla();return;}
 vaxt--;if(vaxt<=0){const r=Object.entries(xallar).sort((a,b)=>b[1]-a[1]);if(r[0]){qalib=r[0][0];gonder();}else sifirla();}
},1000);
let conn=null;
io.on('connection',socket=>{
 gonder();socket.on('reset',sifirla);
 socket.on('qosul',async ad=>{
  ad=String(ad||'').replace('@','').trim();if(!ad)return;sifirla();
  try{
   if(conn)conn.disconnect();conn=new Conn(ad);
   const userOf=d=>d?.user?.uniqueId||d?.uniqueId||d?.user?.nickname||'';
   const sekilOf=d=>d?.user?.profilePicture?.url?.[0]||d?.user?.profilePictureUrl||d?.profilePictureUrl||d?.user?.avatarThumb?.urlList?.[0]||'';
   conn.on(Ev.CHAT||'chat',d=>{const u=userOf(d),r=map[norm(d.comment||d.content||'')];if(r){adamBolge[u]=r;xalVer(u,r,1,sekilOf(d));}});
   conn.on(Ev.LIKE||'like',d=>{const u=userOf(d);if(!adamBolge[u])return;tikler[u]=(tikler[u]||0)+(d.likeCount||d.count||1);const y=Math.floor(tikler[u]/100);if(y>0){tikler[u]-=y*100;xalVer(u,adamBolge[u],y*50,sekilOf(d));}});
   conn.on(Ev.FOLLOW||'follow',d=>{const u=userOf(d);if(adamBolge[u])xalVer(u,adamBolge[u],10,sekilOf(d));});
   conn.on(Ev.SHARE||'share',d=>{const u=userOf(d);if(adamBolge[u])xalVer(u,adamBolge[u],10,sekilOf(d));});
   conn.on(Ev.GIFT||'gift',d=>{const u=userOf(d);const jeton=(d.diamondCount||d.giftDetails?.diamondCount||d.gift?.diamondCount||1)*(d.repeatCount||1);if(adamBolge[u])xalVer(u,adamBolge[u],jeton*100,sekilOf(d));});
   await conn.connect();io.emit('status','Qoşuldu: @'+ad);
  }catch(e){io.emit('status','Qoşula bilmədi: '+e.message);}
 });
});
app.get('/manifest.json',(req,res)=>res.json({name:'Təyyarə Oyunu',short_name:'Təyyarə Oyunu',start_url:'/',scope:'/',display:'fullscreen',orientation:'landscape',background_color:'#020617',theme_color:'#020617',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}]}));
app.get('/icon.svg',(req,res)=>{res.set('Content-Type','image/svg+xml');res.send('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="90" fill="#0b3d91"/><text x="256" y="340" font-size="280" text-anchor="middle">✈️</text></svg>');});
app.get('/sw.js',(req,res)=>{res.set('Content-Type','application/javascript');res.send("self.addEventListener('install',e=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(clients.claim()));self.addEventListener('fetch',e=>{e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));});");});
const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Təyyarə Oyunu</title>
<link rel="manifest" href="/manifest.json"><link rel="icon" href="/icon.svg"><meta name="theme-color" content="#020617"><meta name="mobile-web-app-capable" content="yes">
<script src="/socket.io/socket.io.js"><\/script>
<style>body{margin:0;overflow:hidden;background:#020617;font-family:Arial}canvas{display:block;width:100vw;height:100vh}#panel{position:fixed;left:50%;transform:translateX(-50%);bottom:12px;background:rgba(0,0,0,.75);padding:10px;border-radius:20px;color:#fff;z-index:5;white-space:nowrap}input,button{font-size:17px;padding:9px;border-radius:15px;border:0}button{background:#25d366;color:#fff;font-weight:bold;cursor:pointer}#gizlet{position:fixed;right:10px;bottom:10px;width:38px;height:38px;border-radius:50%;background:rgba(0,0,0,.55);z-index:6;font-size:18px;padding:0}#yukle{display:none;background:#ff2d55}#player{position:absolute;width:2px;height:2px;overflow:hidden;opacity:0}</style></head>
<body><canvas id="c" width="1920" height="1080"></canvas><div id="player"></div>
<div id="panel"><input id="u" value="azegamehub"> <button onclick="qosul()">Qoşul</button> <button onclick="s.emit('reset')">Yenidən</button> <button id="yukle" onclick="tetbiqiYukle()">📲 Tətbiqi yüklə</button> <span id="st"></span></div>
<button id="gizlet" onclick="let p=document.getElementById('panel');p.style.display=p.style.display=='none'?'block':'none'">👁️</button>
<script>
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js');
let yukleme=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();yukleme=e;document.getElementById('yukle').style.display='inline-block';});
async function tetbiqiYukle(){if(!yukleme){alert('⋮ düyməsinə bas, Tətbiqi quraşdır seç');return;}yukleme.prompt();await yukleme.userChoice;yukleme=null;document.getElementById('yukle').style.display='none';}
const s=io(),cv=document.getElementById('c'),x=cv.getContext('2d');
let data={bolgeler:[],qalib:''},sekiller={},indikiMahni='',mahniAd='';
let ulduzlar=Array.from({length:260},()=>({x:Math.random()*1920,y:Math.random()*1080,r:Math.random()*2+.
