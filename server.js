const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { TikTokLiveConnection, WebcastEvent } = require('tiktok-live-connector');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const RAYONLAR = ['Bakı','Gəncə','Sumqayıt','Mingəçevir','Şirvan','Naxçıvan','Şəki','Yevlax','Lənkəran','Abşeron','Ağcabədi','Ağdam','Ağdaş','Ağstafa','Ağsu','Astara','Babək','Balakən','Beyləqan','Bərdə','Biləsuvar','Cəbrayıl','Cəlilabad','Culfa','Daşkəsən','Füzuli','Gədəbəy','Goranboy','Göygöl','Göyçay','Hacıqabul','İmişli','İsmayıllı','Kəlbəcər','Kürdəmir','Qax','Qazax','Qəbələ','Qobustan','Quba','Qubadlı','Qusar','Laçın','Lerik','Masallı','Neftçala','Oğuz','Ordubad','Saatlı','Sabirabad','Salyan','Samux','Siyəzən','Şabran','Şahbuz','Şamaxı','Şəmkir','Şərur','Şuşa','Tərtər','Tovuz','Ucar','Xaçmaz','Xızı','Xocalı','Xocavənd','Yardımlı','Zaqatala','Zəngilan','Zərdab'];

function norm(s){return (s||'').toLowerCase().replace(/ə/g,'e').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ü/g,'u').replace(/ş/g,'s').replace(/ç/g,'c').replace(/ğ/g,'g').trim();}
const map = {};
RAYONLAR.forEach(r => map[norm(r)] = r);

let xal = {}, hediyye = {}, adamRayon = {}, qalib = null, bitir = Date.now() + 180000;

function sira(obj, n){ return Object.entries(obj).map(([ad,x])=>({ad,x})).sort((a,b)=>b.x-a.x).slice(0,n); }
function gonder(){ io.emit('state', { rayonlar: sira(xal,5), adamlar: sira(hediyye,3), qalib, qalan: Math.max(0, Math.ceil((bitir-Date.now())/1000)) }); }

setInterval(() => {
  if (!qalib && Date.now() >= bitir) {
    const birinci = sira(xal,1)[0];
    qalib = birinci ? birinci.ad : 'Heç kim';
    gonder();
    setTimeout(() => { xal={}; hediyye={}; adamRayon={}; qalib=null; bitir=Date.now()+180000; gonder(); }, 5000);
  } else gonder();
}, 1000);

let conn = null;
io.on('connection', socket => {
  gonder();
  socket.on('qosul', async user => {
    user = (user||'').replace('@','').trim();
    if (!user) return;
    try { if (conn) conn.disconnect(); } catch(e){}
    conn = new TikTokLiveConnection(user, { signApiKey: process.env.SIGN_API_KEY });
    conn.on(WebcastEvent.CHAT, d => {
      const rayon = map[norm(d.comment)];
      if (rayon) { adamRayon[d.uniqueId]=rayon; xal[rayon]=(xal[rayon]||0)+10; gonder(); }
    });
    conn.on(WebcastEvent.LIKE, d => {
      const rayon = adamRayon[d.uniqueId];
      if (rayon) { xal[rayon]=(xal[rayon]||0)+(d.likeCount||1); gonder(); }
    });
    conn.on(WebcastEvent.FOLLOW, d => {
      const rayon = adamRayon[d.uniqueId];
      if (rayon) { xal[rayon]=(xal[rayon]||0)+20; gonder(); }
    });
    conn.on(WebcastEvent.GIFT, d => {
      if (d.giftType === 1 && !d.repeatEnd) return;
      const deyer = (d.diamondCount||1) * (d.repeatCount||1);
      hediyye[d.uniqueId] = (hediyye[d.uniqueId]||0) + deyer;
      const rayon = adamRayon[d.uniqueId];
      if (rayon) xal[rayon] = (xal[rayon]||0) + deyer * 10;
      gonder();
    });
    try {
      await conn.connect();
      socket.emit('status', 'Qoşuldu: @' + user);
    } catch(e) {
      console.log('XETA:', e && e.message ? e.message : e);
      socket.emit('status', 'Qoşula bilmədi. Canlı açıqdır? @' + user);
    }
  });
});

app.get('/', (req,res) => res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rayon Oyunu</title><script src="/socket.io/socket.io.js"><\/script><style>
body{font-family:Arial;background:#111;color:#fff;text-align:center;margin:0;padding:16px}
input,button{font-size:18px;padding:10px;border-radius:10px;border:0}
button{background:#fe2c55;color:#fff}
.row{display:flex;justify-content:space-between;background:#222;margin:8px auto;padding:14px;border-radius:12px;max-width:520px;font-size:22px}
.birinci{background:#b8860b}
#qalib{display:none;position:fixed;inset:0;background:#000e;flex-direction:column;justify-content:center}
#qalib h1{font-size:54px;color:gold}
</style></head><body>
<h2>Rayonunu yaz, rayonu 1-ci elə</h2>
<input id="u" value="azegamehub"><button onclick="qosul()">Qoşul</button>
<p id="st"></p><h3 id="vaxt"></h3>
<div id="rayonlar"></div>
<h3>Hədiyyə atanlar</h3><div id="adamlar"></div>
<div id="qalib"><h1 id="qad"></h1><h2>Təbriklər</h2></div>
<script>
const s=io();let lider='';
function qosul(){document.getElementById('st').textContent='Qoşulur...';s.emit('qosul',document.getElementById('u').value);mahnı('Bakı');}
s.on('status',t=>document.getElementById('st').textContent=t);
function mahnı(ad){
  try{
    const ctx=new (window.AudioContext||window.webkitAudioContext)();
    let seed=0;for(const c of ad)seed+=c.charCodeAt(0);
    [0,2,4,7,4].forEach((n,i)=>{
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.frequency.value=330+((seed+n*37)%220);
      g.gain.value=0.12;o.connect(g);g.connect(ctx.destination);
      o.start(ctx.currentTime+i*0.22);o.stop(ctx.currentTime+i*0.22+0.2);
    });
  }catch(e){}
}
s.on('state',d=>{
  document.getElementById('vaxt').textContent='Qalan vaxt: '+Math.floor(d.qalan/60)+':'+String(d.qalan%60).padStart(2,'0');
  document.getElementById('rayonlar').innerHTML=d.rayonlar.map((r,i)=>'<div class="row '+(i==0?'birinci':'')+'"><span>'+(i+1)+'. '+r.ad+'</span><b>'+r.x+'</b></div>').join('')||'<p>Hələ rayon yoxdur</p>';
  document.getElementById('adamlar').innerHTML=d.adamlar.map((r,i)=>'<div class="row"><span>'+(i+1)+'. @'+r.ad+'</span><b>'+r.x+'</b></div>').join('')||'<p>Hələ hədiyyə yoxdur</p>';
  if(d.rayonlar[0]&&d.rayonlar[0].ad!==lider){lider=d.rayonlar[0].ad;mahnı(lider);}
  const q=document.getElementById('qalib');
  if(d.qalib){document.getElementById('qad').textContent=d.qalib;q.style.display='flex';}
  else q.style.display='none';
});
<\/script></body></html>`));

server.listen(process.env.PORT || 3000, () => console.log('Server işləyir'));
