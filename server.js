// Prime Klasik online sunucusu. Maç motoru SUNUCUDA çalışır; istemciler yalnız tuş gönderir.
const express = require('express'), http = require('http'), fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const { Server } = require('socket.io');

// Motoru oyunun HTML'inden aynen al: fizik tek yerde durur
const html = fs.readFileSync(__dirname + '/public/index.html', 'utf8');
const block = h => { const i = html.indexOf('<script>' + h); if (i < 0) throw Error('Motor bulunamadı: ' + h); return html.slice(i + 8, html.indexOf('</script>', i)); };
const E = vm.runInNewContext(block('// Kadrolar') + '\n' + block('// Maç motoru') + '\n;({ TEAMS, createSim, packState })', { console });

const app = express(); app.use(express.static(__dirname + '/public'));
const srv = http.createServer(app), io = new Server(srv, { maxHttpBufferSize: 2000 });
const rooms = new Map(), GRACE = 20000;
let waiting = null;

const num = (v, a, b) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : 0;
const clean = s => String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 14) || 'Oyuncu';
const prefs = o => ({ nick: clean(o && o.nick), club: o && o.club === 1 ? 1 : 0, mins: [2, 4, 8].includes(o && o.mins) ? o.mins : 4 });
const KINDS = ['pass', 'thru', 'shot', 'slide', 'switch', 'skill', 'rainbow', 'punt', 'makas', 'push', 'charge', 'skip', 'celeb', 'set'];

function newRoom() {
  let code; do code = String(crypto.randomInt(100000, 1000000)); while (rooms.has(code));
  const r = { code, p: [], sim: null, acc: 0, n: 0 }; rooms.set(code, r); return r;
}
function add(r, s, info) {
  const t = r.p.length, me = { s, ...info, t, token: crypto.randomUUID(), ready: false, lost: 0, inAt: 0, bucket: 20 };
  r.p.push(me); s.data = { r, me };
}
const lobby = r => r.p.forEach(p => p.s && p.s.emit('lobby', { code: r.code, team: p.t, players: r.p.map(q => ({ nick: q.nick, ready: q.ready })) }));
function start(r) {
  const [h, a] = r.p;
  r.club = h.club; r.mins = h.mins;
  r.sim = E.createSim([E.TEAMS[r.club], E.TEAMS[1 - r.club]], { minutes: r.mins, human: [true, true], diff: .6 });
  r.p.forEach(p => sendStart(r, p));
}
const sendStart = (r, p) => p.s.emit('start', { team: p.t, club: r.club, mins: r.mins, token: p.token, code: r.code, nick: r.p[1 - p.t].nick });
const other = (r, me) => r.p[1 - me.t];
function drop(r) { rooms.delete(r.code); r.p.forEach(p => p.s && (p.s.data = {})); }
function abandon(r, me) { // oyuncu kalıcı olarak ayrıldı: maçta yapay zeka devralır
  me.gone = true; me.token = null;
  if (me.s) me.s.data = {}; me.s = null;
  const o = other(r, me);
  if (!r.sim) { if (o && o.s) o.s.emit('closed', 'Rakip odadan ayrıldı.'); return drop(r); }
  if (!o || o.gone) return drop(r);
  r.sim.S.human[me.t] = false; if (o.s) o.s.emit('foeLeft');
}
function leave(s) {
  if (waiting && waiting.s === s) waiting = null;
  const { r, me } = s.data; if (r) abandon(r, me);
}

io.on('connection', s => {
  s.data = {};
  let tries = 0; const timer = setInterval(() => tries = 0, 60000);
  s.on('seek', o => {
    leave(s);
    if (!waiting || !waiting.s.connected) return waiting = { s, info: prefs(o) };
    const r = newRoom(); add(r, waiting.s, waiting.info); add(r, s, prefs(o)); waiting = null;
    start(r);
  });
  s.on('create', o => { leave(s); const r = newRoom(); add(r, s, prefs(o)); lobby(r); });
  s.on('join', o => {
    leave(s);
    if (++tries > 10) return s.emit('closed', 'Çok fazla deneme. Bir dakika bekleyin.');
    const r = rooms.get(String(o && o.code));
    if (!r) return s.emit('closed', 'Bu kodla bir oda yok.');
    if (r.p.length >= 2) return s.emit('closed', 'Oda dolu.');
    add(r, s, prefs(o)); lobby(r);
  });
  s.on('ready', () => { const { r, me } = s.data; if (!r || r.sim) return; me.ready = true; lobby(r); if (r.p.length === 2 && r.p.every(p => p.ready)) start(r); });
  s.on('rejoin', o => {
    const r = rooms.get(String(o && o.code)), me = r && r.p.find(p => p.token && p.token === o.token);
    if (!me || !r.sim) return s.emit('closed', 'Maç artık yok.');
    if (me.s && me.s !== s) me.s.data = {};
    me.s = s; me.lost = 0; s.data = { r, me };
    const q = other(r, me); if (q.s) q.s.emit('foeBack');
  });
  s.on('in', i => {
    const { r, me } = s.data; if (!r || !r.sim || !Array.isArray(i)) return;
    Object.assign(r.sim.S.inp[me.t], { mx: num(i[0], -1, 1), mz: num(i[1], -1, 1), sprint: !!i[2], press: !!i[3], dbl: !!i[4] }); me.inAt = Date.now();
  });
  s.on('cmd', c => {
    const { r, me } = s.data; if (!r || !r.sim || !c || !KINDS.includes(c.k) || me.bucket < 1) return; // hız sınırı
    me.bucket--;
    r.sim.command(me.t, { k: c.k, p: num(c.p, 0, 1), lob: !!c.lob, style: ['n', 'placed', 'power', 'chip'].includes(c.style) ? c.style : 'n', dx: num(c.dx, -1, 1), dz: num(c.dz, -1, 1), a: c.k === 'set' ? num(c.a, -7, 7) : undefined, sx: num(c.sx, -1, 1), sy: num(c.sy, -1, 1) });
  });
  s.on('rtt', ack => typeof ack === 'function' && ack());
  s.on('leave', () => leave(s));
  s.on('disconnect', () => {
    clearInterval(timer);
    if (waiting && waiting.s === s) waiting = null;
    const { r, me } = s.data; if (!r) return;
    if (!r.sim) return abandon(r, me);
    me.s = null; me.lost = Date.now();
    const o = other(r, me); if (o.s) o.s.emit('foeLost', GRACE / 1000);
  });
});

let last = performance.now();
setInterval(() => {
  const now = performance.now(), dt = Math.min(.25, (now - last) / 1000); last = now;
  for (const r of rooms.values()) {
    if (!r.sim) continue;
    try {
      let paused = false;
      for (const p of r.p) {
        p.bucket = Math.min(20, p.bucket + dt * 15);
        if (p.lost) { if (Date.now() - p.lost > GRACE) { p.lost = 0; abandon(r, p); } else paused = true; }
        if (Date.now() - p.inAt > 700) Object.assign(r.sim.S.inp[p.t], { mx: 0, mz: 0, sprint: false, press: false, dbl: false });
      }
      if (!rooms.has(r.code)) continue;
      if (!paused) r.acc += dt;
      while (r.acc >= 1 / 60) { r.sim.step(1 / 60); r.acc -= 1 / 60; r.n++; }
      if (now - (r.sent || 0) >= 32) {
        r.sent = now; const k = E.packState(r.sim); k.x = { st: r.sim.S.stats, sc: r.sim.S.scorers };
        r.p.forEach(p => p.s && p.s.volatile.emit('state', k));
      }
      if (r.sim.S.mode === 'full' && !r.ended) { r.ended = true; setTimeout(() => drop(r), 15000); }
    } catch (e) { console.error(r.code, e); r.p.forEach(p => p.s && p.s.emit('closed', 'Sunucu hatası, maç kapatıldı.')); drop(r); }
  }
}, 15);
const PORT = process.env.PORT || 3000;
srv.listen(PORT, () => console.log('Prime Klasik: http://localhost:' + PORT));
