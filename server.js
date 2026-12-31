const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { TikTokLiveConnection, WebcastEvent } = require('tiktok-live-connector');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));app.get('/song', async (req, res) => {
  try {
    const region = req.query.region || '';
    const q = encodeURIComponent(region + ' mahnısı');
    const r = await fetch('https://www.youtube.com/results?search_query=' + q, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    const html = await r.text();
    const m = html.match(/"videoId":"([\w-]{11})"/);
    res.json({ videoId: m ? m[1] : null });
  } catch (e) {
    res.json({ videoId: null });
  }
});

io.on('connection', (socket) => {
  let tiktok = null;

  socket.on('connectLive', async (username) => {
    const user = String(username || '').replace('@', '').trim();
    if (!user) return;

    if (tiktok) {
      try { tiktok.disconnect(); } catch (e) {}
    }

    tiktok = new TikTokLiveConnection(user, { apiKey: process.env.SIGN_API_KEY, enableExtendedGiftInfo: true });

    tiktok.on(WebcastEvent.CHAT, (data) => {
      socket.emit('chat', {
        user: data.user?.uniqueId || 'istifadeci',
        comment: data.comment || ''
      });
    });

    tiktok.on(WebcastEvent.GIFT, (data) => {
      if (data.giftDetails?.giftType === 1 && !data.repeatEnd) return;
      socket.emit('gift', {
        user: data.user?.uniqueId || 'istifadeci',
        gift: data.giftDetails?.giftName || 'hediyye',
        count: data.repeatCount || 1,
        coins: data.giftDetails?.diamondCount || 0
      });
    });

    tiktok.on(WebcastEvent.LIKE, (data) => {
      socket.emit('like', {
        user: data.user?.uniqueId || 'istifadeci',
        count: data.likeCount || 1
      });
    });

    tiktok.on(WebcastEvent.MEMBER, (data) => {
      socket.emit('join-live', {
        user: data.user?.uniqueId || 'istifadeci'
      });
    });

    tiktok.on(WebcastEvent.FOLLOW, (data) => {
      socket.emit('follow', {
        user: data.user?.uniqueId || 'istifadeci'
      });
    });

    tiktok.on(WebcastEvent.SHARE, (data) => {
      socket.emit('share', {
        user: data.user?.uniqueId || 'istifadeci'
    
    });
    });
    try {
      const state = await tiktok.connect();
      socket.emit('status', 'Qosuldu: @' + user);
    } catch (err) {console.log('XETA:', err);
      socket.emit('status', 'Qosula bilmedi. Canli aciqdir? @' + user);console.log(err);
    }
  });

  socket.on('disconnect', () => {
    if (tiktok) {
      try { tiktok.disconnect(); } catch (e) {}
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Server isleyir:', PORT));
