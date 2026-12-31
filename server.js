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
async function youtubeTap(sorgu,rejim){
 const acar=sorgu+'|'+(rejim||'');
 if(cache[acar])return cache[acar];
 try{
  const url='https://www.youtube.com/results?search_query='+encodeURIComponent(sorgu);
  const c=await fetch(url,{headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'az,en'}});
  const metn=await c.text();
  if(rejim==='uzun'){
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
   return '';
  }
  if(rejim==='mahni'){
   let enYaxsi='',enBoyuk=-1;
   const re=/"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,4000}?"viewCountText":\{"simpleText":"([^"]+)"/g;
   let m;
   while((m=re.exec(metn))!==null){
    const baxish=baxishSayi(m[2]);
    if(baxish>enBoyuk){enBoyuk=baxish;enYaxsi=m[1];}
   }
   if(enYaxsi){cache[acar]=enYaxsi;return enYaxsi;}
  }
  const m=metn.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
  if(m){cache[acar]=m[1];return m[1];}
 }catch(e){}
 return '';
}
async function liderYoxla(){
 const r=Object.entries(xallar).sort((a,b)=>b[1]-a[1]);
 const yeni=r[0]?r[0][0]:'';
 if(yeni&&yeni!==lider){
  lider=yeni;
  const mahniId=await youtubeTap(yeni+' haqqında mahnı','mahni');
  if(mahniId&&lider===yeni)io.emit('mahni',{rayon:yeni,videoId:mahniId});
  let videoId=await youtubeTap(yeni+' şəhəri Azərbaycan gəzinti','uzun');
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
app.get('/
