// Çevrim içi istemci (Socket.IO). İki oyuncu da sunucudan gelen durumu çizer.
const Net = (() => {
  const q = s => document.querySelector(s), say = m => q('#nst').textContent = m;
  let so = null, onStart = null, snap = null, sess = null, ping = 0;
  const bar = document.body.appendChild(document.createElement('div'));
  bar.setAttribute('role', 'status');
  bar.style.cssText = 'position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 56px);transform:translateX(-50%);z-index:99;background:#000c;color:#fff;padding:8px 14px;border-radius:8px;font-weight:700;text-align:center;pointer-events:none;display:none';
  const banner = (m, ms) => { bar.textContent = m || ''; bar.style.display = m ? 'block' : 'none'; clearTimeout(bar.t); if (ms) bar.t = setTimeout(() => banner(), ms); };
  function ui(wait, lobby) { q('#cancel').hidden = !wait; q('#lobby').hidden = !lobby; for (const id of ['#seek', '#mk', '#joinCode']) q(id).disabled = wait; }
  function socket() {
    if (so) return so;
    if (!window.io) { say('Sunucu bulunamadı. Oyunu sunucu adresinden açın (ör. http://localhost:3000).'); return null; }
    so = io();
    so.on('connect', () => { if (sess) { so.emit('rejoin', sess); banner('Yeniden bağlandı', 2000); } });
    so.on('disconnect', () => { if (sess) banner('Yeniden bağlanılıyor…'); else { ui(false); say('Bağlantı koptu. Tekrar dene.'); so.sendBuffer.length = 0; } });
    so.on('connect_error', () => say('Yeniden bağlanılıyor…'));
    so.on('lobby', l => {
      ui(true, true); q('#rc').textContent = l.code;
      say(l.players.length < 2 ? 'Oda kodu oluşturuldu. Arkadaşına gönder.' : 'Rakip bağlandı. ' + l.players.map(p => p.nick + (p.ready ? ' ✓ hazır' : ' bekliyor')).join(' · '));
      q('#rdy').disabled = l.players[l.team].ready;
    });
    so.on('start', o => {
      sess = { code: o.code, token: o.token }; snap = null; ui(false); say('Rakip bulundu!'); banner('Rakip bulundu!', 1500);
      onStart({ host: o.team === 0, nick: o.nick, club: o.club, mins: o.mins });
    });
    so.on('state', k => { snap = k; if (k.m === 'full') sess = null; });
    so.on('foeLost', s => banner(`Rakip bağlantısı kesildi. ${s} sn bekleniyor…`));
    so.on('foeBack', () => banner('Rakip bağlandı', 2000));
    so.on('foeLeft', () => banner('Rakip ayrıldı, yapay zeka devam ediyor', 4000));
    so.on('closed', m => { const playing = !!sess; sess = null; ui(false); say(m); if (playing) banner(m, 5000); });
    setInterval(() => { if (!sess || !so.connected) return; const t = Date.now(); so.emit('rtt', () => { ping = Date.now() - t; if (ping > 250) banner(`Bağlantı yavaş (${ping} ms)`, 2000); }); }, 3000);
    return so;
  }
  function go(ev, data, cb, text) { const s = socket(); if (!s) return; leave(); onStart = cb; ui(true); say(s.connected ? text : 'Bağlanıyor…'); s.emit(ev, data); }
  const pick = i => ({ nick: i.nick, club: i.club, mins: i.mins });
  function leave() { sess = null; snap = null; banner(); if (so && so.connected) so.emit('leave'); else if (so) so.sendBuffer.length = 0; }
  function stop() { leave(); ui(false); say(''); }
  const live = () => so && so.connected && sess;
  document.addEventListener('visibilitychange', () => { if (document.hidden && live()) so.emit('in', [0, 0, 0, 0, 0]); });
  q('#cancel').onclick = stop; q('#rdy').onclick = () => so.emit('ready');
  return {
    seek: (i, cb) => go('seek', pick(i), cb, 'Rakip aranıyor…'),
    create: (i, cb) => go('create', pick(i), cb, 'Oda oluşturuluyor…'),
    join: (code, i, cb) => go('join', { code, ...pick(i) }, cb, 'Odaya katılınıyor…'),
    stop, leave,
    sendInput: i => { if (live()) so.volatile.emit('in', [i.mx, i.mz, +i.sprint, +i.press, +i.dbl]); },
    pushCmd: c => { if (live()) so.emit('cmd', c); },
    readState: () => ({ s: snap, gone: 0 })
  };
})();
