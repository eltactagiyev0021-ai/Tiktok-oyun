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
    if(adamRayon[u])xalVer(u,sekilOf(d),adamRayon[u],n*10);else g
