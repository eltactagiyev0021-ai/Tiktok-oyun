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

let xallar={},adamBolge={},adamlar={},vaxt=600,qalib='',qalibVaxt=0;
function topAdam(bolge){let en=null;for(const [ad,a] of Object.entries(adamlar))if(a.bolge===bolge&&(!en||a.xal>en.xal))en={ad,...a};return en;}
function gonder(){
 const r=Object.entries(xallar).map(([ad,xal])=>{const a=topAdam(ad);return{ad,xal,adam:a?a.ad:'',sekil:a?a.sekil:''}}).sort((a,b)=>b.xal-a.xal);
 io.emit('state',{bolgeler:r,qalib});
}
function xalVer(user,bolge,n,sekil){
 if(!bolge||qalib)return;
 xallar[bolge]=(xallar[bolge]||0)+n;
 if(user){if(!adamlar[user])adamlar[user]={xal:0,bolge,sekil:sekil||''};adamlar[user].bolge=bolge;adamlar[user].xal+=n;if(sekil)adamlar[user].sekil=sekil;}
 gonder();
}
function sifirla(){xallar={};adamlar={};adamBolge={};vaxt=600;qalib='';qalibVaxt=0;gonder();}
setInterval(()=>{
 if(qalib){qalibVaxt++;if(qalibVaxt>=10)sifirla();return;}
 vaxt--;
 if(vaxt<=0){const r=Object.entries(xallar).sort((a,b)=>b[1]-a[1]);if(r[0]){qalib=r[0][0];gonder();}else sifirla();}
},1000);

let conn=null;
io.on('connection',socket=>{
 gonder();
 socket.on('reset',sifirla);
 socket.on('qosul',async ad=>{
  ad=String(ad||'').replace('@','').trim();if(!ad)return;sifirla();
  try{
   if(conn)conn.disconnect();
   conn=new Conn(ad);
   const userOf=d=>d?.user?.uniqueId||d?.uniqueId||d?.user?.nickname||'';
   const sekilOf=d=>d?.user?.profilePicture?.url?.[0]||d?.user?.profilePictureUrl||d?.profilePictureUrl||d?.user?.avatarThumb?.urlList?.[0]||'';
   conn.on(Ev.CHAT||'chat',d=>{const u=userOf(d),r=map[norm(d.comment||d.content||'')];if(r){adamBolge[u]=r;xalVer(u,r,1,sekilOf(d));}});
   conn.on(Ev.LIKE||'like',d=>{const u=userOf(d);if(adamBolge[u])xalVer(u,adamBolge[u],1,sekilOf(d));});
   conn.on(Ev.FOLLOW||'follow',d=>{const u=userOf(d);if(adamBolge[u])xalVer(u,adamBolge[u],10,sekilOf(d));});
   conn.on(Ev.GIFT||'gift',d=>{const u=userOf(d);const n=(d.diamondCount||d.giftDetails?.diamondCount||d.gift?.diamondCount||1)*(d.repeatCount||1);if(adamBolge[u])xalVer(u,adamBolge[u],n*10,sekilOf(d));});
   await conn.connect();
   io.emit('status','Qoşuldu: @'+ad);
  }catch(e){io.emit('status','Qoşula bilmədi: '+e.message);}
 });
});

// TƏTBİQ KİMİ YÜKLƏMƏK ÜÇÜN
app.get('/manifest.json',(req,res)=>res.json({name:'Təyyarə Oyunu',short_name:'Təyyarə Oyunu',start_url:'/',scope:'/',display:'fullscreen',orientation:'landscape',background_color:'#0b3d91',theme_color:'#0b3d91',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any maskable'}]}));
app.get('/icon.svg',(req,res)=>{res.set('Content-Type','image/svg+xml');res.send('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="90" fill="#0b3d91"/><text x="256" y="340" font-size="280" text-anchor="middle">✈️</text></svg>');});
app.get('/sw.js',(req,res)=>{res.set('Content-Type','application/javascript');res.send("self.addEventListener('install',e=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(clients.claim()));self.addEventListener('fetch',e=>{e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));});");});

const html=`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Təyyarə Oyunu</title>
<link rel="manifest" href="/manifest.json"><link rel="icon" href="/icon.svg"><link rel="apple-touch-icon" href="/icon.svg">
<meta name="theme-color" content="#0b3d91"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<script src="/socket.io/socket.io.js"><\/script>
<style>body{margin:0;overflow:hidden;background:#87ceeb;font-family:Arial}canvas{display:block;width:100vw;height:100vh}#panel{position:fixed;left:50%;transform:translateX(-50%);bottom:12px;background:rgba(0,0,0,.75);padding:10px;border-radius:20px;color:#fff;z-index:5;white-space:nowrap}input,button{font-size:17px;padding:9px;border-radius:15px;border:0}button{background:#25d366;color:#fff;font-weight:bold;cursor:pointer}#gizlet{position:fixed;right:10px;bottom:10px;width:38px;height:38px;border-radius:50%;background:rgba(0,0,0,.55);z-index:6;font-size:18px;padding:0}#yukle{display:none;background:#ff2d55}</style></head>
<body><canvas id="c" width="1920" height="1080"></canvas>
<div id="panel"><input id="u" value="azegamehub"> <button onclick="qosul()">Qoşul</button> <button onclick="s.emit('reset')">Yenidən</button> <button id="yukle" onclick="tetbiqiYukle()">📲 Tətbiqi yüklə</button> <span id="st"></span></div>
<button id="gizlet" onclick="let p=document.getElementById('panel');p.style.display=p.style.display=='none'?'block':'none'">👁️</button>
<script>
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js');
let yukleme=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();yukleme=e;document.getElementById('yukle').style.display='inline-block';});
async function tetbiqiYukle(){if(!yukleme){alert('Brauzerin yuxarısındakı ⋮ düyməsinə bas, "Tətbiqi quraşdır" və ya "Ana ekrana əlavə et" seç');return;}yukleme.prompt();await yukleme.userChoice;yukleme=null;document.getElementById('yukle').style.display='none';}
window.addEventListener('appinstalled',()=>document.getElementById('yukle').style.display='none');

const s=io(),cv=document.getElementById('c'),x=cv.getContext('2d');
let data={bolgeler:[],qalib:''},sekiller={},buludlar=Array.from({length:35},()=>({x:Math.random()*1920,y:Math.random()*700,s:.5+Math.random()*1.5,v:1+Math.random()*3}));
let sesBasladi=false;
function qizSesi(){
 const soz=new SpeechSynthesisUtterance('Bölgəni birinci etmək üçün hədiyə at, takib at, ekranı bəyən');
 soz.lang='az-AZ';soz.rate=.95;soz.pitch=1.3;
 const sesler=speechSynthesis.getVoices();
 const qiz=sesler.find(v=>/az|tr/i.test(v.lang)&&/female|woman|zira|aysel|filiz|emel|sevim/i.test(v.name))||sesler.find(v=>/az/i.test(v.lang))||sesler.find(v=>/tr/i.test(v.lang))||sesler.find(v=>/female|zira/i.test(v.name));
 if(qiz)soz.voice=qiz;
 speechSynthesis.cancel();speechSynthesis.speak(soz);
}
function sesiBaslat(){if(sesBasladi)return;sesBasladi=true;speechSynthesis.getVoices();setTimeout(qizSesi,5000);setInterval(qizSesi,3*60*1000);}
speechSynthesis.onvoiceschanged=()=>speechSynthesis.getVoices();
function qosul(){document.getElementById('st').textContent='Qoşulur...';s.emit('qosul',document.getElementById('u').value);sesiBaslat();}
s.on('status',t=>document.getElementById('st').textContent=t);
s.on('state',d=>{data=d;d.bolgeler.slice(0,5).forEach(b=>{if(b.sekil&&!sekiller[b.sekil]){let i=new Image();i.crossOrigin='anonymous';i.src=b.sekil;sekiller[b.sekil]=i;}});});
function yumruYazi(t,px,py,olcu,reng){x.font='bold '+olcu+'px Arial';x.textAlign='center';x.lineWidth=7;x.strokeStyle='rgba(0,0,0,.75)';x.strokeText(t,px,py);x.fillStyle=reng;x.fillText(t,px,py);}
function teyyare(px,py,olcu,reng){
 x.save();x.translate(px,py);x.scale(olcu,olcu);x.shadowColor='rgba(0,0,0,.4)';x.shadowBlur=25;x.shadowOffsetY=18;x.fillStyle=reng;
 x.beginPath();x.ellipse(0,0,190,42,0,0,7);x.fill();
 x.beginPath();x.moveTo(-20,0);x.lineTo(-95,105);x.lineTo(-25,105);x.lineTo(55,15);x.closePath();x.fill();
 x.beginPath();x.moveTo(-165,-15);x.lineTo(-220,-95);x.lineTo(-160,-95);x.lineTo(-105,-25);x.closePath();x.fill();
 x.fillStyle='#fff';x.beginPath();x.ellipse(25,5,175,30,0,0,7);x.fill();
 x.fillStyle='#123';for(let i=0;i<9;i++){x.beginPath();x.ellipse(-95+i*28,-8,10,8,0,0,7);x.fill();}
 x.fillStyle='#9be7ff';x.beginPath();x.ellipse(145,-12,38,20,-.2,0,7);x.fill();x.restore();
}
function sekilCek(url,px,py,r){
 x.save();x.beginPath();x.arc(px,py,r,0,7);x.clip();let i=sekiller[url];
 if(i&&i.complete&&i.naturalWidth)x.drawImage(i,px-r,py-r,r*2,r*2);
 else{x.fillStyle='#fff';x.fillRect(px-r,py-r,r*2,r*2);x.font=r+'px Arial';x.textAlign='center';x.fillText('👤',px,py+r/3);}
 x.restore();x.lineWidth=7;x.strokeStyle='gold';x.beginPath();x.arc(px,py,r,0,7);x.stroke();
}
const yerler=[{x:1280,y:300,s:1.25},{x:820,y:470,s:.95},{x:1450,y:610,s:.85},{x:520,y:720,s:.72},{x:1050,y:830,s:.62}];
const rengler=['#ff2d55','#007aff','#ff9500','#34c759','#af52de'];
let vaxtAnim=0;
function cek(){
 vaxtAnim+=.016;
 let g=x.createLinearGradient(0,0,0,1080);g.addColorStop(0,'#0b3d91');g.addColorStop(.55,'#35a7ff');g.addColorStop(1,'#bdeaff');
 x.fillStyle=g;x.fillRect(0,0,1920,1080);
 x.fillStyle='#fff7ae';x.beginPath();x.arc(1760,130,75,0,7);x.fill();
 x.fillStyle='rgba(255,255,255,.9)';
 buludlar.forEach(b=>{b.x-=b.v;if(b.x<-220){b.x=2140;b.y=Math.random()*700;}x.beginPath();x.ellipse(b.x,b.y,90*b.s,32*b.s,0,0,7);x.ellipse(b.x+55*b.s,b.y+8,70*b.s,26*b.s,0,0,7);x.ellipse(b.x-60*b.s,b.y+10,65*b.s,24*b.s,0,0,7);x.fill();});
 yumruYazi('✈️ BÖLGƏNİ YAZ, TƏYYARƏNİ 1-Cİ ELƏ! ✈️',960,90,62,'#fff');
 if(!data.bolgeler.length)yumruYazi('Bölgəni yaz, təyyarən havaya qalxsın!',960,540,54,'#fff');
 [...data.bolgeler.slice(0,5)].map((b,i)=>({b,i})).reverse().forEach(({b,i})=>{
  let p=yerler[i],px=p.x+Math.sin(vaxtAnim+i)*25,py=p.y+Math.sin(vaxtAnim*2+i)*18;
  teyyare(px,py,p.s,rengler[i]);sekilCek(b.sekil,px,py-105*p.s,52*p.s);
  yumruYazi((i===0?'👑 ':'')+(i+1)+'. '+b.ad+'  '+b.xal,px,py+105*p.s,44*p.s+12,i===0?'#ffe600':'#fff');
  if(b.adam)yumruYazi('@'+b.adam,px,py+145*p.s,30*p.s+8,'#fff');
 });
 x.fillStyle='rgba(0,0,0,.55)';x.beginPath();x.roundRect(25,180,330,520,25);x.fill();
 yumruYazi('🏆 SIRALAMA',190,230,34,'#ffe600');
 data.bolgeler.slice(0,10).forEach((b,i)=>{x.textAlign='left';x.font='bold 29px Arial';x.fillStyle=i===0?'#ffe600':'#fff';x.fillText((i+1)+'. '+b.ad,45,285+i*42);x.textAlign='right';x.fillText(b.xal,335,285+i*42);});
 if(data.qalib){x.fillStyle='rgba(0,0,0,.88)';x.fillRect(0,0,1920,1080);yumruYazi('🏆 QALİB 🏆',960,430,80,'#fff');yumruYazi(data.qalib,960,570,120,'#ffe600');yumruYazi('🎉 Təbriklər! 🎉',960,680,60,'#fff');}
 requestAnimationFrame(cek);
}
cek();
<\/script></body></html>`;
app.get('/',(req,res)=>res.send(html));
server.listen(process.env.PORT||3000,()=>console.log('Server işləyir'));
