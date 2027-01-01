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
let ulduzlar=Array.from({length:260},()=>({x:Math.random()*1920,y:Math.random()*1080,r:Math.random()*2+.4,p:Math.random()*7}));

// REAL TƏYYARƏ
let teyyareSekli=null;
const teyyareLinkleri=['https://pngimg.com/d/plane_PNG101249.png','https://pngimg.com/d/plane_PNG101255.png','https://pngimg.com/d/plane_PNG5248.png'];
(function yukle(i){if(i>=teyyareLinkleri.length)return;let im=new Image();im.crossOrigin='anonymous';im.onload=()=>{if(im.naturalWidth>300)teyyareSekli=im;else yukle(i+1);};im.onerror=()=>yukle(i+1);im.src=teyyareLinkleri[i];})(0);

// FIRLANAN DÜNYA XƏRİTƏSİ
let dunyaSekli=null;
const dunyaLinkleri=[
 'https://unpkg.com/three-globe/example/img/earth-blue-marble.jpg',
 'https://unpkg.com/three-globe/example/img/earth-topology.png',
 'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_atmos_2048.jpg',
 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/Equirectangular_projection_SW.jpg/2048px-Equirectangular_projection_SW.jpg'
];
(function yukle(i){if(i>=dunyaLinkleri.length)return;let im=new Image();im.crossOrigin='anonymous';im.onload=()=>{if(im.naturalWidth>500)dunyaSekli=im;else yukle(i+1);};im.onerror=()=>yukle(i+1);im.src=dunyaLinkleri[i];})(0);

function dunyaCek(anim){
 const cx=1080,cy=650,r=560;
 // işıq halqası
 let halqa=x.createRadialGradient(cx,cy,r*.7,cx,cy,r*1.25);
 halqa.addColorStop(0,'rgba(56,189,248,0)');halqa.addColorStop(.82,'rgba(56,189,248,.35)');halqa.addColorStop(1,'rgba(56,189,248,0)');
 x.fillStyle=halqa;x.beginPath();x.arc(cx,cy,r*1.25,0,7);x.fill();
 x.save();x.beginPath();x.arc(cx,cy,r,0,7);x.clip();
 if(dunyaSekli){
  // xəritə soldan sağa sürüşür, fırlanırmış kimi görünür
  const en=r*4,boy=r*2;
  let surus=(anim*38)%en;
  for(let i=-1;i<2;i++)x.drawImage(dunyaSekli,cx-r-en+surus+i*en,cy-r,en,boy);
 }else{
  let g=x.createRadialGradient(cx-r*.35,cy-r*.35,50,cx,cy,r);
  g.addColorStop(0,'#38bdf8');g.addColorStop(1,'#075985');x.fillStyle=g;x.fillRect(cx-r,cy-r,r*2,r*2);
  x.font='500px Arial';x.textAlign='center';x.fillText('🌍',cx,cy+180);
 }
 // kölgə, kürə kimi görünsün
 let kolge=x.createRadialGradient(cx-r*.45,cy-r*.45,r*.1,cx,cy,r*1.05);
 kolge.addColorStop(0,'rgba(255,255,255,.28)');kolge.addColorStop(.45,'rgba(0,0,0,0)');kolge.addColorStop(.82,'rgba(0,0,0,.28)');kolge.addColorStop(1,'rgba(0,0,20,.78)');
 x.fillStyle=kolge;x.fillRect(cx-r,cy-r,r*2,r*2);
 x.restore();
 x.strokeStyle='rgba(125,211,252,.9)';x.lineWidth=4;x.beginPath();x.arc(cx,cy,r,0,7);x.stroke();
}

s.on('mahni',d=>{mahniAd='🎵 '+d.bolge+' mahnısı';if(d.videoId===indikiMahni)return;indikiMahni=d.videoId;document.getElementById('player').innerHTML='<iframe width="2" height="2" allow="autoplay" src="https://www.youtube.com/embed/'+d.videoId+'?autoplay=1&loop=1&playlist='+d.videoId+'"><\/iframe>';});
s.on('mahniDayan',()=>{indikiMahni='';mahniAd='';document.getElementById('player').innerHTML='';});
let sesBasladi=false;
function qizSesi(){const soz=new SpeechSynthesisUtterance('Bölgəni birinci etmək üçün hədiyə at, takib at, ekranı bəyən');soz.lang='az-AZ';soz.rate=.95;soz.pitch=1.3;const sesler=speechSynthesis.getVoices();const qiz=sesler.find(v=>/az|tr/i.test(v.lang)&&/female|woman|zira|aysel|filiz|emel|sevim/i.test(v.name))||sesler.find(v=>/az/i.test(v.lang))||sesler.find(v=>/tr/i.test(v.lang));if(qiz)soz.voice=qiz;speechSynthesis.cancel();speechSynthesis.speak(soz);}
function sesiBaslat(){if(sesBasladi)return;sesBasladi=true;speechSynthesis.getVoices();setTimeout(qizSesi,5000);setInterval(qizSesi,3*60*1000);}
function qosul(){document.getElementById('st').textContent='Qoşulur...';s.emit('qosul',document.getElementById('u').value);sesiBaslat();}
s.on('status',t=>document.getElementById('st').textContent=t);
s.on('state',d=>{data=d;d.bolgeler.slice(0,5).forEach(b=>{if(b.sekil&&!sekiller[b.sekil]){let i=new Image();i.crossOrigin='anonymous';i.src=b.sekil;sekiller[b.sekil]=i;}});});
function yazi(t,px,py,olcu,reng){x.font='bold '+olcu+'px Arial';x.textAlign='center';x.lineWidth=7;x.strokeStyle='rgba(0,0,0,.8)';x.strokeText(t,px,py);x.fillStyle=reng;x.fillText(t,px,py);}
function teyyare(px,py,o,reng){
 x.save();x.translate(px,py);
 let iz=x.createLinearGradient(-520*o,30*o,-260*o,10*o);iz.addColorStop(0,'rgba(255,255,255,0)');iz.addColorStop(1,'rgba(255,255,255,.85)');
 x.fillStyle=iz;x.beginPath();x.moveTo(-520*o,42*o);x.lineTo(-260*o,5*o);x.lineTo(-260*o,30*o);x.lineTo(-520*o,70*o);x.closePath();x.fill();
 x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=25;x.shadowOffsetY=24;
 if(teyyareSekli){let en=640*o,boy=en*teyyareSekli.naturalHeight/teyyareSekli.naturalWidth;x.drawImage(teyyareSekli,-en/2,-boy/2,en,boy);}
 else{x.font=(220*o)+'px Arial';x.textAlign='center';x.fillText('✈️',0,70*o);}
 x.restore();
 x.save();x.strokeStyle=reng;x.lineWidth=6;x.beginPath();x.ellipse(px,py+105*o,230*o,26*o,0,0,7);x.stroke();x.restore();
}
function sekilCek(url,px,py,r){
 x.save();x.beginPath();x.arc(px,py,r,0,7);x.clip();let i=sekiller[url];
 if(i&&i.complete&&i.naturalWidth)x.drawImage(i,px-r,py-r,r*2,r*2);
 else{x.fillStyle='#fff';x.fillRect(px-r,py-r,r*2,r*2);x.font=r+'px Arial';x.textAlign='center';x.fillText('👤',px,py+r/3);}
 x.restore();x.lineWidth=7;x.strokeStyle='gold';x.beginPath();x.arc(px,py,r,0,7);x.stroke();
}
const yerler=[{x:1250,y:360,s:1.1},{x:760,y:540,s:.85},{x:1450,y:680,s:.75},{x:520,y:800,s:.63},{x:1050,y:900,s:.53}];
const rengler=['#ff2d55','#007aff','#ff9500','#34c759','#af52de'];
let anim=0;
function cek(){
 anim+=.016;
 let g=x.createLinearGradient(0,0,0,1080);g.addColorStop(0,'#020617');g.addColorStop(.55,'#082f5f');g.addColorStop(1,'#0b3d91');
 x.fillStyle=g;x.fillRect(0,0,1920,1080);
 ulduzlar.forEach(u=>{x.globalAlpha=.45+.55*Math.abs(Math.sin(anim*2+u.p));x.fillStyle='#fff';x.beginPath();x.arc(u.x,u.y,u.r,0,7);x.fill();});
 x.globalAlpha=1;
 dunyaCek(anim);
 yazi('✈️ BÖLGƏNİ YAZ, TƏYYARƏNİ 1-Cİ ELƏ! ✈️',960,78,58,'#fff');
 x.fillStyle='rgba(0,0,0,.65)';x.beginPath();x.roundRect(285,98,1350,58,29);x.fill();
 yazi('Takib 10 xal  •  Paylaşım 10 xal  •  100 ekran tiki 50 xal  •  Hər 1 jeton 100 xal',960,137,34,'#ffe600');
 if(mahniAd)yazi(mahniAd,960,195,36,'#fff');
 if(!data.bolgeler.length)yazi('Bölgəni yaz, təyyarən havaya qalxsın!',960,560,54,'#fff');
 [...data.bolgeler.slice(0,5)].map((b,i)=>({b,i})).reverse().forEach(({b,i})=>{
  let p=yerler[i],px=p.x+Math.sin(anim+i)*22,py=p.y+Math.sin(anim*2+i)*14;
  teyyare(px,py,p.s,rengler[i]);sekilCek(b.sekil,px+40*p.s,py-135*p.s,50*p.s);
  yazi((i===0?'👑 ':'')+(i+1)+'. '+b.ad+'  '+b.xal,px,py+145*p.s,42*p.s+12,i===0?'#ffe600':'#fff');
  if(b.adam)yazi('@'+b.adam,px,py+183*p.s,29*p.s+8,'#fff');
 });
 x.fillStyle='rgba(0,0,0,.6)';x.beginPath();x.roundRect(25,220,330,500,25);x.fill();
 yazi('🏆 SIRALAMA',190,270,34,'#ffe600');
 data.bolgeler.slice(0,10).forEach((b,i)=>{x.textAlign='left';x.font='bold 29px Arial';x.fillStyle=i===0?'#ffe600':'#fff';x.fillText((i+1)+'. '+b.ad,45,325+i*40);x.textAlign='right';x.fillText(b.xal,335,325+i*40);});
 if(data.qalib){x.fillStyle='rgba(0,0,0,.88)';x.fillRect(0,0,1920,1080);yazi('🏆 QALİB 🏆',960,430,80,'#fff');yazi(data.qalib,960,570,120,'#ffe600');yazi('🎉 Təbriklər! 🎉',960,680,60,'#fff');}
 requestAnimationFrame(cek);
}
cek();
<\/script></body></html>`;
app.get('/',(req,res)=>res.send(html));
server.listen(process.env.PORT||3000,()=>console.log('Server işləyir'));
