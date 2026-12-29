// Jinx game server. Run "npm install" once, then "npm start".
// Rooms live in memory: run ONE instance, and a restart ends open games.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { Room, category, dailyCategory } = require('./public/engine.js');
const { nameOk } = require('./names.js');
const misses = require('./misses.js')();

const PORT = process.env.PORT || 3000;
const ZONE = process.env.NIGHTLY_ZONE || 'America/New_York';
const HOUR = Number(process.env.NIGHTLY_HOUR || 21);
const PUBLIC = path.join(__dirname, 'public');
const NIGHT = 'NIGHT';
const MAX_ROOMS = 2000;
const rooms = new Map(); // code -> { room, seats: token -> { id, streams, leftAt }, touched }

// ---- Nightly game: the next time it is HOUR o'clock in ZONE ----
function wall(ms) {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return Object.fromEntries(f.formatToParts(ms).map((p) => [p.type, Number(p.value)]));
}
function nextNightly(from = Date.now()) {
  const w = wall(from);
  for (let d = 0; d < 3; d++) {
    const want = Date.UTC(w.year, w.month - 1, w.day + d, HOUR);
    let at = want;
    for (let i = 0; i < 2; i++) { const x = wall(at); at += want - Date.UTC(x.year, x.month - 1, x.day, x.hour, x.minute, x.second); }
    if (at > from) return at;
  }
}
const dateKey = (ms) => { const w = wall(ms); return `${w.year}-${w.month}-${w.day}`; };
let nightlyAt = Number(process.env.NIGHTLY_AT) || nextNightly(); // NIGHTLY_AT is only for tests

function open(code, opts = {}) {
  const box = { room: new Room({ code, ...opts }), seats: new Map(), touched: Date.now(), sentV: 0, sentL: 0, sentAt: 0 };
  box.room.onMiss = (category, text) => misses.add(category, text);
  rooms.set(code, box);
  return box;
}
function newCode() {
  const A = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so no accidental words
  let c;
  do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c));
  return c;
}
const night = open(NIGHT, { category: dailyCategory(dateKey(nightlyAt)) });
night.nightly = true;

const deviceOf = (m) => String(m.device || '').slice(0, 40);
function sit(box, m) {
  const p = box.room.addPlayer(m.name, { look: m.look }), device = deviceOf(m);
  if (p.error) return p;
  const token = crypto.randomBytes(18).toString('base64url');
  box.seats.set(token, { id: p.id, device, streams: new Set(), leftAt: Date.now() });
  return { code: box.room.code, token };
}

// ---- Sending ----
function send(res, event, data) { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); }
function viewOf(box, id) {
  const v = box.room.view(id);
  if (box.nightly) { v.nightly = true; v.startsIn = nightlyAt - Date.now(); }
  return v;
}
function broadcast(box, now) {
  const r = box.room;
  if (box.nightly) r.hostId = null; // the clock starts this one
  if (r.version !== box.sentV) {
    // In a crowded lobby, bundle the joins into two updates a second.
    if (r.phase === 'lobby' && r.players.length > 15 && now - box.sentAt < 500) return;
    box.sentV = r.version; box.sentL = r.lockVersion; box.sentAt = now;
    for (const s of box.seats.values()) if (s.streams.size) { const v = viewOf(box, s.id); for (const res of s.streams) send(res, 'state', v); }
  } else if (r.lockVersion !== box.sentL && now - box.sentAt >= 250) {
    box.sentL = r.lockVersion; box.sentAt = now;
    const ids = r.lockedIds();
    for (const s of box.seats.values()) for (const res of s.streams) send(res, 'locked', ids);
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [code, box] of rooms) {
    const r = box.room;
    for (const [token, s] of box.seats) {
      if (s.streams.size || !s.leftAt) continue;
      if (now - s.leftAt > 4000) r.setConnected(s.id, false);
      if (now - s.leftAt > 60000 && (r.phase === 'lobby' || r.phase === 'over')) { r.removePlayer(s.id); box.seats.delete(token); }
    }
    if (box.nightly) {
      if (now >= nightlyAt) {
        if (r.phase === 'lobby') {
          r.players = r.players.filter((p) => p.connected);
          if (r.players.some((p) => !p.bot)) { if (r.players.length < 8) r.addBots(8 - r.players.length); r.start(); }
        }
        nightlyAt = nextNightly(now);
        box.nextCategory = dailyCategory(dateKey(nightlyAt));
        r.bump();
      }
      if (r.phase === 'over') {
        box.overAt = box.overAt || now;
        if (now - box.overAt > 45000) { r.toLobby(); r.removeBots(); box.overAt = 0; }
      }
      if (r.phase === 'lobby' && box.nextCategory) { r.setCategory(box.nextCategory); box.nextCategory = null; }
    }
    try { r.tick(); broadcast(box, now); } catch (e) { console.error('room', code, e); if (!box.nightly) rooms.delete(code); }
    if ([...box.seats.values()].some((s) => s.streams.size)) box.touched = now;
    else if (!box.nightly && now - box.touched > 5 * 60000) rooms.delete(code);
  }
}, 100);
setInterval(() => { for (const b of rooms.values()) for (const s of b.seats.values()) for (const res of s.streams) res.write(': hi\n\n'); }, 20000);

// ---- Requests ----
const hits = new Map(); // simple per address limit on making and joining rooms
setInterval(() => hits.clear(), 60000);
setInterval(() => misses.flush(), 10 * 60000);
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { misses.flush(); process.exit(0); }); // a deploy restarts the server
function limited(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',').pop().trim();
  const n = (hits.get(ip) || 0) + 1; hits.set(ip, n);
  return n > Number(process.env.JOIN_LIMIT || 150); // a whole campus can share one address
}
function reply(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}
function body(req) {
  return new Promise((ok, no) => {
    let s = '';
    req.on('data', (d) => { s += d; if (s.length > 4000) { no(new Error('too big')); req.destroy(); } });
    req.on('end', () => { try { const v = JSON.parse(s || '{}'); ok(v && typeof v === 'object' ? v : {}); } catch (e) { no(e); } });
    req.on('error', no);
  });
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

function act(box, seat, m) {
  const r = box.room, id = seat.id, host = r.hostId === id && !box.nightly;
  switch (m.type) {
    case 'answer': return r.submit(id, String(m.text || '').slice(0, 60));
    case 'duel': return r.duelPick(id, String(m.hide), String(m.guess));
    case 'look': return r.setLook(id, m.look);
    case 'leave': r.removePlayer(id); for (const s of seat.streams) s.end(); return { ok: true, left: true };
  }
  if (!host) return { error: 'Only the host can do that.' };
  switch (m.type) {
    case 'category': r.setCategory(m.id); return { ok: true };
    case 'bots': if (r.phase === 'lobby') r.addBots(Math.min(10, Math.max(1, m.n | 0))); return { ok: true };
    case 'nobots': r.removeBots(); return { ok: true };
    case 'kick': {
      const out = r.kick(Number(m.id));
      if (out.error) return out;
      for (const [token, s] of box.seats) if (s.id === Number(m.id)) {
        if (s.device) (box.banned = box.banned || new Set()).add(s.device); // keeps that browser out of this room
        box.seats.delete(token);
        for (const x of s.streams) { send(x, 'kicked', {}); x.end(); }
      }
      return out;
    }
    case 'start': return r.start();
    case 'again': r.toLobby(); return { ok: true };
  }
  return { error: 'Unknown action.' };
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (req.method === 'GET' && p === '/api/health') {
      return reply(res, 200, { jinx: true, nightlyIn: nightlyAt - Date.now(), nightlyCategory: category(night.nextCategory || night.room.categoryId).name, today: dailyCategory(dateKey(Date.now())) });
    }
    if (req.method === 'GET' && p === '/api/events') {
      const box = rooms.get(String(url.searchParams.get('code')).toUpperCase());
      const seat = box && box.seats.get(url.searchParams.get('token'));
      if (!seat) { res.writeHead(204); return res.end(); } // tells the browser to stop retrying
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store, no-transform', connection: 'keep-alive', 'x-accel-buffering': 'no' });
      seat.streams.add(res); seat.leftAt = 0;
      box.room.setConnected(seat.id, true);
      send(res, 'state', viewOf(box, seat.id));
      res.on('close', () => { seat.streams.delete(res); if (!seat.streams.size) seat.leftAt = Date.now(); });
      return;
    }
    if (req.method === 'POST' && p.startsWith('/api/')) {
      const m = await body(req).catch(() => null);
      if (!m) return reply(res, 400, { error: 'Bad request.' });
      if (p === '/api/room' || p === '/api/join') {
        if (limited(req)) return reply(res, 429, { error: 'Too many tries. Wait a minute.' });
        if (!nameOk(m.name)) return reply(res, 200, { error: 'Please pick a different name.' });
        if (p === '/api/room') {
          if (rooms.size >= MAX_ROOMS) return reply(res, 503, { error: 'Every room is taken right now. Try again soon.' });
          return reply(res, 200, sit(open(newCode(), { category: dailyCategory(dateKey(Date.now())) }), m));
        }
        const box = rooms.get(String(m.code || '').trim().toUpperCase());
        if (!box) return reply(res, 404, { error: 'No room has that code.' });
        if (box.banned && box.banned.has(deviceOf(m))) return reply(res, 403, { error: 'The host removed you from that room.' });
        return reply(res, 200, sit(box, m));
      }
      if (p === '/api/act') {
        const box = rooms.get(String(m.code || '').toUpperCase());
        const seat = box && box.seats.get(m.token);
        if (!seat) return reply(res, 404, { error: 'That game has ended.' });
        const out = act(box, seat, m);
        if (out && out.left) box.seats.delete(m.token);
        return reply(res, 200, out || { ok: true });
      }
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return reply(res, 405, { error: 'Not allowed.' });
    const file = path.normalize(path.join(PUBLIC, p === '/' ? 'index.html' : decodeURIComponent(p)));
    if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    const squeeze = type.startsWith('text/') && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    const keeps = /[\\/](fonts)[\\/]/.test(file); // these rarely change, the game code does
    res.writeHead(200, { 'content-type': type, 'cache-control': keeps ? 'public, max-age=86400' : 'no-cache', vary: 'accept-encoding', 'x-content-type-options': 'nosniff', ...(squeeze && { 'content-encoding': 'gzip' }) });
    const src = fs.createReadStream(file);
    (squeeze ? src.pipe(zlib.createGzip()) : src).pipe(res);
  } catch (e) { console.error(e); if (!res.headersSent) reply(res, 500, { error: 'Something broke. Try again.' }); }
});
server.keepAliveTimeout = 75000; // longer than hosts' own proxies, or they reuse a socket we just closed
server.headersTimeout = 80000;
if (require.main === module) server.listen(PORT, () => console.log(`Jinx is on http://localhost:${server.address().port}`));
module.exports = { server, nextNightly, wall, rooms };
