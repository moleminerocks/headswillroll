#!/usr/bin/env node
/* Heads May Roll - multiplayer relay. No packages needed: just Node 16 or newer.
     node server.js                      (port 8080; PORT=9000 node server.js to change)
   Put the game's HTML file in the same folder, named index.html (or any single .html file),
   and everyone opens http://<this machine>:8080
   The server only passes positions and moves along, groups people into worlds of 9,
   and decides the stakes. It knows nothing about the map. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const PORT = +process.env.PORT || 8080;
const WORLD_MAX = 9;
const MAX_MSG = 16384;

/* ---------- the page ---------- */
function gameFile(){
  const all = fs.readdirSync(__dirname).filter(f => f.toLowerCase().endsWith('.html')).sort();
  return all.includes('index.html') ? 'index.html' : all[0];
}
/* who owes for a game they left: key -> 'live' while it is being played, 'pay' once they have dropped out of it. Kept in memory: a restarted server forgives all */
const ledger = new Map();
/* the music: the sound files that sit in the same folder as the game (M.wav, C1.mp3 and so on). A phone asks for them a piece at a time */
/* a fingerprint of the game file itself, so that a restart with the same file does not count as a new version */
let tagged = null;
function gameTag(file){
  const st = fs.statSync(file), key = file + ':' + st.size + ':' + st.mtimeMs;
  if(!tagged || tagged.key !== key) tagged = {key, tag: '"' + crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex') + '"'};
  return tagged.tag;
}
function sound(req, res, p){
  let name; try{ name = decodeURIComponent(p.slice(1)); }catch(_){ return false; }
  const m = /^[\w-]+\.(mp3|wav)$/i.exec(name); if(!m) return false;
  const file = path.join(__dirname, name);
  let size; try{ const st = fs.statSync(file); if(!st.isFile()) return false; size = st.size; }catch(_){ return false; }
  const head = {'content-type': m[1].toLowerCase() === 'mp3' ? 'audio/mpeg' : 'audio/wav', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=3600'};
  const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  let from = 0, to = size - 1, code = 200;
  if(r && (r[1] || r[2])){
    if(r[1]){ from = +r[1]; if(r[2]) to = Math.min(+r[2], to); }
    else from = Math.max(0, size - +r[2]);
    if(from > to){ res.writeHead(416, {'content-range': 'bytes */' + size}); res.end(); return true; }
    code = 206; head['content-range'] = 'bytes ' + from + '-' + to + '/' + size;
  }
  head['content-length'] = to - from + 1;
  res.writeHead(code, head);
  if(req.method === 'HEAD' || !size){ res.end(); return true; }
  fs.createReadStream(file, {start: from, end: to}).on('error', () => res.destroy()).pipe(res);
  return true;
}

/* the little picture beside the name, in the browser tab and in Google's results: favicon.png next to server.js if there is one, else the eye */
const EYE = Buffer.from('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', 'base64');
function icon(res){
  let data; try{ data = fs.readFileSync(path.join(__dirname, 'favicon.png')); }catch(_){ data = EYE; }
  res.writeHead(200, {'content-type': 'image/png', 'content-length': data.length, 'cache-control': 'public, max-age=86400'}); res.end(data);
}
const server = http.createServer((req, res) => {
  const f = gameFile(), url = new URL(req.url, 'http://x');
  const json = o => { res.writeHead(200, {'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store'}); res.end(JSON.stringify(o)); };
  /* the world screen: how many are in the world a newcomer would join. A full world is never offered */
  if(url.pathname === '/lobby'){ const w = worlds.find(open); return json({n: w ? w.players.size : 0}); }
  /* a browser asking about games it never saw the end of */
  if(url.pathname === '/owe'){
    const out = {};
    for(const k of (url.searchParams.get('k') || '').split(',').slice(0, 20)){
      const v = ledger.get(k);
      out[k] = v === 'pay' ? 'pay' : v === 'live' ? 'wait' : 'void';
      if(v === 'pay') ledger.delete(k);
    }
    return json(out);
  }
  if(sound(req, res, url.pathname)) return;
  if(url.pathname === '/favicon.png' || url.pathname === '/favicon.ico') return icon(res);
  if(url.pathname !== '/' || !f){ res.writeHead(404); res.end(f ? 'not found' : 'put the game .html next to server.js'); return; }
  /* the phone or PC keeps its copy and only asks whether it is still the newest: the whole game is sent again only after a new upload */
  const file = path.join(__dirname, f), tag = gameTag(file);
  const head = {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', etag: tag};
  if(String(req.headers['if-none-match'] || '').replace(/W\//g, '').split(',').some(t => t.trim() === tag)){ res.writeHead(304, head); return res.end(); }
  res.writeHead(200, head);
  fs.createReadStream(file).pipe(res);
});

/* ---------- a small WebSocket ---------- */
function frame(op, data){
  const n = data.length;
  const head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : null;
  return head ? Buffer.concat([head, data]) : null;
}
function accept(req, socket, onMessage, onClose){
  const key = req.headers['sec-websocket-key'];
  if(!key){ socket.destroy(); return null; }
  const sum = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + sum + '\r\n\r\n');
  socket.setNoDelay(true);
  let buf = Buffer.alloc(0), closed = false;
  const conn = {
    seen: Date.now(),
    send(obj){ if(closed || socket.writableLength > 1 << 20) return; const f = frame(1, Buffer.from(JSON.stringify(obj))); if(f) socket.write(f); },
    close(){ if(closed) return; closed = true; socket.destroy(); onClose(); }
  };
  socket.on('data', d => {
    buf = Buffer.concat([buf, d]);
    while(!closed && buf.length >= 2){
      const op = buf[0] & 15, masked = buf[1] & 128;
      let n = buf[1] & 127, at = 2;
      if(n === 126){ if(buf.length < 4) return; n = buf.readUInt16BE(2); at = 4; }
      else if(n === 127) return conn.close();
      if(!masked || n > MAX_MSG) return conn.close();
      if(buf.length < at + 4 + n) return;
      const mask = buf.subarray(at, at + 4), data = Buffer.from(buf.subarray(at + 4, at + 4 + n));
      for(let i = 0; i < n; i++) data[i] ^= mask[i & 3];
      buf = buf.subarray(at + 4 + n);
      conn.seen = Date.now();
      if(op === 8) return conn.close();
      if(op === 9){ const f = frame(10, data); if(f) socket.write(f); continue; }
      if(op !== 1) continue;
      let m; try{ m = JSON.parse(data.toString('utf8')); }catch(e){ continue; }
      if(m && typeof m === 'object') try{ onMessage(m); }catch(e){ console.error(e); }
    }
  });
  socket.on('error', () => conn.close());
  socket.on('close', () => conn.close());
  return conn;
}

/* ---------- worlds ---------- */
const worlds = [];          /* {n, players:Map(id -> player)} */
let nextId = 1, nextWorld = 1, nextMatch = 1, nextSash = 1;
/* place: when he first put each colour on. gone: colours he has chosen to take off, which costs him his birth priority there */
const num = (v, lim) => { v = +v; return Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0; };
const gold = v => Math.floor(Math.max(0, num(v, 1e9)));
const word = v => typeof v === 'string' && v.length <= 40 ? v : null;

/* room for a newcomer: not full, and not already won */
const open = w => w.players.size < WORLD_MAX && !(w.bs && w.bs.done);
function join(p, fresh){
  let w = worlds.find(w => open(w) && (!fresh || !w.bs));   /* fresh: one whose war has not begun */
  if(!w){ w = {n: nextWorld++, players: new Map(), bs: null, pre: new Map()}; worlds.push(w); }
  w.players.set(p.id, p); p.world = w;
}
const BOOT = Date.now();   /* tells a browser whether the server it comes back to is the one it left */
const all = (w, msg, but) => { for(const q of w.players.values()) if(q !== but) q.conn.send(msg); };
const rand = n => crypto.randomInt(n);

/* a random share of what the poorer of the two is carrying */
const stakeFor = (a, b) => { const m = Math.min(a.g, b.g); return m > 0 ? 1 + rand(m) : 0; };

/* ---------- the battlesphere: one to a world. The server keeps the board and whose go it is; the games do the dice ----------
   w.bs.phase: 'offer' (a player of the colour has 10 seconds to take it up), 'play' (he has), 'auto' (one of the games moves the colour) */
const TAKE_MS = 10500, PLAY_MS = 23000, AUTO_MS = 5000, RAID_MS = 600000;
const colour = v => { v = v | 0; return v >= 0 && v < 9 ? v : -1; };
const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
function boardOf(b){
  const list = a => Array.isArray(a) && a.length > 0 && a.length <= 600 ? a.map(v => v | 0) : null;
  if(!b || typeof b !== 'object') return null;
  const o = list(b.o), d = list(b.d); return o && d && o.length === d.length ? {o, d, peace: obj(b.peace), broken: obj(b.broken), rogue: obj(b.rogue)} : null;
}
const aliveOn = b => [...new Set(b.o)];
/* won: one colour holds the lot, or all that are left are at peace with one another */
function decided(b){
  const L = aliveOn(b); if(L.length <= 1) return true;
  for(const x of L) for(const y of L) if(x < y && !b.peace[x + '-' + y]) return false;
  return true;
}
const locksOf = B => [...B.locks.keys()];
function bsMsg(w, extra){
  const B = w.bs; return Object.assign({t: 'bs', on: B.on, done: B.done, n: B.n, f: B.f, phase: B.phase, who: B.who, locks: locksOf(B), paused: !!B.paused, levy: !!B.levy, left: Math.max(0, B.due - Date.now())}, extra);
}
const bsSend = (w, extra) => { for(const p of w.players.values()) p.conn.send(bsMsg(w, extra)); };
const whole = w => w.bs ? bsMsg(w, {board: w.bs.board}) : {t: 'ch', by: 0, ch: [...w.pre].map(([i, v]) => [i, v[0], v[1]])};
/* changes to the board, [territory, colour, dice] each. They go to everyone in one order, the sender too, so that all boards end the same.
   A territory being raided is shut to all but the raid itself. Returns false when something was refused */
function change(w, p, m, raid){
  const B = w.bs, out = []; let ok = true;
  for(const c of Array.isArray(m.ch) ? m.ch.slice(0, 600) : []){
    if(!Array.isArray(c)) continue; const i = c[0] | 0, f = colour(c[1]), d = Math.max(0, Math.min(8, c[2] | 0)); if(i < 0 || i >= 600 || f < 0) continue;
    if(!B){ w.pre.set(i, [f, d]); out.push([i, f, d]); continue; }
    if(i >= B.board.o.length || (B.locks.has(i) && i !== raid) || B.done){ ok = false; continue; }
    B.board.o[i] = f; B.board.d[i] = d; out.push([i, f, d]);
  }
  let tr; if(B && m.tr && !B.done){ tr = {peace: obj(m.tr.peace), broken: obj(m.tr.broken), rogue: obj(m.tr.rogue)}; Object.assign(B.board, tr); }
  if(out.length || tr) all(w, {t: 'ch', by: p.id, ch: out, tr});
  if(!ok) p.conn.send(whole(w));
  return ok;
}
/* who gives a sash's orders: the one it was given to, then the others in the order they put it on */
const sashOrder = (w, f) => [...w.players.values()].filter(p => p.f === f).sort((a, b) => born(b, f) - born(a, f) || a.place[f] - b.place[f]);
const born = (p, f) => p.home === f && !p.gone[f] ? 1 : 0;
/* a locked ruler keeps the title through death and the dungeon, sash or no sash, until he gives it up */
const holder = (w, f) => [...w.players.values()].find(p => p.emp === f);
const RANKS = ['Prince', 'Princess', 'Monarch', 'Emperor', 'Empress'];
/* everyone is told where he stands in the sash he wears: when he puts it on, and again if those above him change */
function ranks(w){
  for(const p of w.players.values()){
    if(p.f < 0){ p.told = ''; p.n = 0; continue; }
    const L = sashOrder(w, p.f), h = holder(w, p.f);
    if(h) L.splice(0, L.length, h, ...L.filter(q => q !== h));
    const n = L.indexOf(p), key = p.f + ':' + n + ':' + L[0].rk;
    p.n = n;
    if(key === p.told) continue;
    p.told = key; p.conn.send({t: 'rank', f: p.f, n, rk: L[0].rk, put: p.put}); p.put = false;
  }
}
function sashed(p){
  if(p.f >= 0 && !(p.f in p.place)) p.place[p.f] = nextSash++;
  if(p.f === p.worn && p.rk === p.rkWas && p.emp === p.empWas) return;
  if(p.f !== p.worn){ p.worn = p.f; p.put = true; p.told = ''; }
  p.rkWas = p.rk; p.empWas = p.emp; ranks(p.world);
}
const raiding = (B, id) => [...B.locks.values()].some(q => q.by === id || (q.bat && q.bat.members.has(id)));
function beginTurn(w, f, extra){
  const B = w.bs; B.f = f; B.n++; B.k = 0; B.took = false; B.levy = false;
  /* the colour's own player first, then whoever else wears its sash */
  B.cands = sashOrder(w, f).filter(p => !p.jail).map(p => p.id);   /* a prisoner's turns go to the next in line, or play themselves */
  offer(w, extra);
}
function offer(w, extra){
  const B = w.bs;
  while(B.k < B.cands.length && (!(w.players.get(B.cands[B.k]) || {}).awake || w.players.get(B.cands[B.k]).jail || raiding(B, B.cands[B.k]))) B.k++;   /* one who is away fighting a raid is passed over */
  /* all who wear the sash are away raiding: the levy is given out and the turn passes. Otherwise the next in command, and failing him it plays itself */
  if(B.k >= B.cands.length){ B.levy = B.cands.length > 0 && B.cands.every(id => raiding(B, id)); return autoPlay(w, extra); }
  B.phase = 'offer'; B.who = B.cands[B.k]; B.due = Date.now() + TAKE_MS; bsSend(w, extra);
}
function autoPlay(w, extra, skip){
  const B = w.bs, now = Date.now(), up = [...w.players.values()].filter(p => now - p.awake < 1500);
  const host = up.find(p => p.id !== skip && !raiding(B, p.id)) || up.find(p => p.id !== skip) || up[0];
  B.phase = 'auto'; B.who = host ? host.id : 0; B.due = now + (host ? AUTO_MS : 2000); bsSend(w, extra);
}
/* true once the world is won; a raid still being fought could yet change it, so that is waited for */
function settle(w, extra){
  const B = w.bs; if(B.done) return true; if(B.locks.size || !decided(B.board)) return false;
  B.on = false; B.done = true; B.phase = ''; B.who = 0; bsSend(w, extra); endWorld(w); return true;
}
/* the war is over: those whose colour still stands have taken those whose colour fell. The victors say what becomes of them; with no victor here, the lever goes by itself */
function endWorld(w){
  const live = aliveOn(w.bs.board), L = [...w.players.values()].filter(p => p.f >= 0 || p.home >= 0), col = p => p.f >= 0 ? p.f : p.home;
  const win = L.filter(p => live.includes(col(p))), lose = L.filter(p => !live.includes(col(p)));
  if(!win.length || !lose.length) return;   /* the computer's own victory ends as a Solo one does */
  const E = w.end = {win: new Set(win.map(p => p.id)), lose: lose.map(p => p.id), done: false};
  for(const p of L){ const won = E.win.has(p.id), G = won ? win : lose; p.conn.send({t: 'end', won, winners: win.length, losers: lose.length, i: G.indexOf(p), n: G.length, cols: lose.map(col)}); }
}
function verdict(w, t){ const E = w.end; if(!E || E.done) return; E.done = true; all(w, {t}); }
function nextTurn(w, extra){
  const B = w.bs; if(settle(w, extra)) return;
  const live = aliveOn(B.board);
  /* a full round of the factions with no player taking a turn: the war waits until someone sits at a sphere. Not while a raid is being fought */
  B.idle = B.took || B.locks.size ? 0 : (B.idle || 0) + 1;
  if(B.idle >= live.length){ B.paused = true; B.phase = ''; B.who = 0; B.due = 0; return bsSend(w, extra); }
  resume(w, extra);
}
function resume(w, extra){
  const B = w.bs, live = aliveOn(B.board); let f = B.f; do f = (f + 1) % 9; while(!live.includes(f));
  beginTurn(w, f, extra);
}
function bsLeft(w, id){
  const B = w.bs; if(!B || !B.on) return;
  let n = 0; for(const [j, q] of [...B.locks]) if(q.by === id){ B.locks.delete(j); n++; }
  for(const L of [...B.locks.values()]) if(L.bat) battleLeave(w, L.bat, id);
  if(B.who === id){ if(B.phase === 'offer'){ B.k++; offer(w); } else autoPlay(w, null, id); }
  else if(n && !settle(w)) bsSend(w);
}
/* ---------- a fight that two or more players are in. Each game draws all the knights; one game is in charge of each side's, and the server keeps count of who is still up ---------- */
let nextBattle = 1;
const sitters = (w, j, f) => sashOrder(w, f).filter(q => q.at === j && q.s && (q.s[5] & 16));
const toBattle = (w, Z, msg, not) => { for(const id of Z.members.keys()){ const q = w.players.get(id); if(q && q !== not) q.conn.send(msg); } };
/* the game in charge of a side's knights: one of that side, and for knights with no player, one of the others */
function keepers(Z){ return [0, 1].map(s => { const L = [...Z.members]; const own = L.find(m => m[1] === s); return (own || L[0] || [0])[0]; }); }
function openBattle(w, i, j, a, atk, def, n){
  const B = w.bs, Z = {id: nextBattle++, i, j, f: [a, B.board.o[j]], n, up: n.map(k => Array(k).fill(true)), members: new Map(), had: [!!atk.length, !!def.length], pvp: !!(atk.length && def.length)};
  for(const q of atk) Z.members.set(q.id, 0); for(const q of def) Z.members.set(q.id, 1);
  Z.keep = keepers(Z);
  B.locks.set(j, {by: 0, due: Date.now() + RAID_MS, bat: Z});
  for(const [id, side] of Z.members) w.players.get(id).conn.send({t: 'battle', id: Z.id, i, j, f: Z.f, n, side, pvp: Z.pvp, keep: Z.keep});
  setTimeout(() => judge(w, Z), 4000);   /* a city with no knight to stand for it */
}
/* a side with players loses when they are all gone, and between players when its knights are all down; knights with no player lose when they are down */
function judge(w, Z){
  const B = w.bs, L = B && B.locks.get(Z.j); if(!L || L.bat !== Z) return;
  const lost = [0, 1].map(s => { const down = !Z.up[s].some(Boolean), gone = ![...Z.members.values()].includes(s); return Z.had[s] ? gone || (Z.pvp && down) : down; });
  if(lost[1]) closeBattle(w, Z, 0); else if(lost[0]) closeBattle(w, Z, 1);
}
function closeBattle(w, Z, win){
  const B = w.bs, left = Z.up[win].filter(Boolean).length;
  B.locks.delete(Z.j); B.idle = 0;
  if(win === 0) B.board.o[Z.j] = Z.f[0];
  B.board.d[Z.j] = left;
  all(w, {t: 'ch', by: 0, ch: [[Z.j, B.board.o[Z.j], left]]});
  const msg = win === 0 ? 'The city has been taken.' : 'The raid has failed.';
  if(!settle(w, {msg})) bsSend(w, {msg});
  for(const [id, side] of Z.members){ const q = w.players.get(id); if(q) q.conn.send({t: 'bEnd', id: Z.id, win: side === win, jail: Z.pvp && side !== win, j: Z.j}); }
}
function battleOf(w, id){ if(w.bs) for(const L of w.bs.locks.values()) if(L.bat && L.bat.id === id) return L.bat; return null; }
function battleLeave(w, Z, pid){
  if(!Z.members.delete(pid)) return;
  Z.keep = keepers(Z); toBattle(w, Z, {t: 'bKeep', id: Z.id, keep: Z.keep}); judge(w, Z);
}
function battleMessage(p, m){
  const w = p.world, Z = battleOf(w, m.id); if(!Z || !Z.members.has(p.id)) return;
  if(m.t === 'bOut') return battleLeave(w, Z, p.id);
  if(m.t === 'bKill'){ const s = m.s ? 1 : 0, k = m.k | 0; if(!Z.up[s][k]) return; Z.up[s][k] = false; toBattle(w, Z, {t: 'bFell', id: Z.id, s, k}, p); return judge(w, Z); }
  const s = m.s ? 1 : 0; if(m.t === 'bPos' && Z.keep[s] === p.id && Array.isArray(m.p)) toBattle(w, Z, {t: 'bPos', id: Z.id, s, p: m.p.slice(0, 16).map(r => Array.isArray(r) ? r.slice(0, 4).map(v => num(v, 1e4)) : [0, 0, 0, 0])}, p);
}
/* one player's attack on another who was standing there is over: the loser goes to the dungeon of the city fought for */
function jailLoser(w, p, m, was){
  const a = m.at; if(w.bs.phase !== 'play' || !Array.isArray(a)) return;
  const i = a[0] | 0, j = a[1] | 0, holders = [...w.players.values()].filter(q => q !== p && q.at === j && q.f === was[j]), there = holders.filter(q => q.s && (q.s[5] & 16));   /* only a defender sat at that city's sphere is jailed for losing it */
  if(!holders.length) return;
  if(w.bs.board.o[j] !== was[j]) for(const q of there) q.conn.send({t: 'jail', i: j});
  else if(p.at === i && !m.pop) p.conn.send({t: 'jail', i: j});   /* one giving orders from the pop-up is not in the fight */
}
/* a peace treaty laid at a sphere. A colour that a player wears is his to answer for: its ruler (first in its order) is asked. One nobody wears agrees at once, in the sender's game */
function treatyMessage(p, m){
  const w = p.world, B = w.bs; if(B && B.done) return;
  const O = w.offers || (w.offers = new Map());
  if(m.t === 'treaty'){ const a = p.f, b = colour(m.to); if(a < 0 || b < 0 || a === b) return;
    const r = sashOrder(w, b)[0]; if(!r) return p.conn.send({t: 'treatyFree', to: b});
    O.set(a + '>' + b, r.id); return r.conn.send({t: 'offer', f: a, rk: (sashOrder(w, a)[0] || p).rk}); }
  const a = colour(m.f), b = p.f, k = a + '>' + b; if(a < 0 || b < 0 || O.get(k) !== p.id) return;
  O.delete(k); if(!m.yes) return;
  if(B && (B.board.rogue[a] || B.board.rogue[b])) return;
  const key = Math.min(a, b) + '-' + Math.max(a, b);
  (w.peace || (w.peace = {}))[key] = true; if(B) B.board.peace[key] = true;
  all(w, {t: 'treatyMade', a, b});
  if(B && B.on) settle(w);
}
function bsMessage(p, m){
  const w = p.world;
  if(m.t === 'bsStart'){
    const board = boardOf(m.board), f = colour(m.f);
    if(w.bs) return p.conn.send(whole(w));
    if(!board || f < 0 || !board.o.includes(f) || board.o.some(c => colour(c) < 0) || decided(board)) return;
    p.f = f; p.awake = Date.now(); Object.assign(board.peace, w.peace);
    w.bs = {on: true, done: false, board, f, n: 0, phase: '', who: 0, cands: [], k: 0, due: 0, locks: new Map()};
    all(w, whole(w), p);
    return beginTurn(w, f);
  }
  /* a city changed hands away from the table: its knights cut down in person */
  if(m.t === 'bsSet'){ change(w, p, m); if(w.bs && w.bs.on) settle(w); return; }
  const B = w.bs; if(!B || !B.on) return;
  if(m.t === 'bsWake'){
    if(!B.paused) return;
    B.paused = false; B.idle = 0; const f = colour(m.f);
    if(f < 0 || f !== p.f || p.jail || !B.board.o.includes(f)) return resume(w);
    B.f = f; B.n++; B.k = 0; B.took = true; B.levy = false; B.cands = sashOrder(w, f).filter(q => !q.jail).map(q => q.id); B.phase = 'play'; B.who = p.id; B.due = Date.now() + PLAY_MS; return bsSend(w);
  }
  /* one of the colour sits down while its turn is playing itself: the rest of the turn is his */
  if(m.t === 'bsSit'){
    if(B.paused || B.phase !== 'auto' || B.levy || colour(m.f) !== B.f || p.f !== B.f || p.jail || raiding(B, p.id) || !B.board.o.includes(B.f)) return;
    B.n++; B.k = 0; B.took = true; B.idle = 0; B.cands = sashOrder(w, B.f).filter(q => !q.jail).map(q => q.id); B.phase = 'play'; B.who = p.id; B.due = Date.now() + PLAY_MS; return bsSend(w, {sat: 1});
  }
  if(m.t === 'bsRaidEnd'){
    B.idle = 0;
    const j = m.j | 0, q = B.locks.get(j); if(!q || q.by !== p.id) return p.conn.send(whole(w));
    change(w, p, m, j); B.locks.delete(j);
    if(!settle(w, {msg: text(m.msg)})) bsSend(w, {msg: text(m.msg)});
    return;
  }
  if(m.n !== B.n || B.who !== p.id){ if(m.ch) p.conn.send(whole(w)); return; }   /* too late: his board is put right */
  if(m.t === 'bsTake'){ if(B.phase === 'offer'){ B.took = true; B.phase = 'play'; B.due = Date.now() + PLAY_MS; bsSend(w); } return; }
  if(B.phase !== 'play' && B.phase !== 'auto') return;
  const extra = {msg: text(m.msg), cast: m.cast && typeof m.cast === 'object' ? m.cast : undefined}, was = B.board.o.slice();
  const dice = B.board.d.slice(), ok = change(w, p, m);
  if(m.t === 'bsEnd') return nextTurn(w, extra);
  /* he goes to fight for a city in person: it is shut to everyone until he is done, and the turns go on without him */
  /* a colour nobody is playing marches on a city where one of its holders sits at a sphere: not the dice but a fight, his to win or lose */
  if(m.t === 'bsAssault'){
    const i = m.i | 0, j = m.j | 0, n = B.board.o.length; if(B.phase !== 'auto' || i < 0 || i >= n || j < 0 || j >= n || B.locks.has(j)) return;
    const D = sitters(w, j, was[j]).filter(q => !raiding(B, q.id)), d = D[0]; if(!d) return;
    change(w, p, m);
    /* two or more of the colour at that sphere fight it together */
    if(D.length > 1){ B.board.d[i] = Math.min(1, B.board.d[i]); all(w, {t: 'ch', by: 0, ch: [[i, B.board.o[i], B.board.d[i]]]}); openBattle(w, i, j, B.f, [], D, [dice[i], dice[j]]); }
    else { B.locks.set(j, {by: d.id, due: Date.now() + RAID_MS}); d.conn.send({t: 'assault', i, j, f: B.f}); }
    return nextTurn(w, extra);
  }
  if(m.t === 'bsRaid'){
    const j = m.j | 0; if(B.phase !== 'play' || j < 0 || j >= B.board.o.length || B.locks.has(j)) return;
    const i = m.i | 0;
    /* against players sat at that city's sphere: knight against knight, all of them in it */
    if(m.duel && i >= 0 && i < B.board.o.length && dice[i] > 1) openBattle(w, i, j, B.f, [p], sitters(w, j, was[j]).filter(q => q !== p && !raiding(B, q.id)), [Math.min(8, dice[i] - 1), Math.min(8, dice[j])]);
    else B.locks.set(j, {by: p.id, due: Date.now() + RAID_MS});
    return nextTurn(w, extra);
  }
  if(ok) jailLoser(w, p, m, was);
  B.due = Date.now() + (B.phase === 'play' ? PLAY_MS : AUTO_MS);   /* every territory attacked starts the count again */
  if(settle(w, extra)) return;
  bsSend(w, extra);
}
const text = v => typeof v === 'string' ? v.slice(0, 200) : undefined;
setInterval(() => {
  const now = Date.now();
  for(const w of worlds){
    const B = w.bs; if(!B || !B.on || B.paused) continue;
    let n = 0; for(const [j, q] of [...B.locks]) if(now > q.due){ if(q.bat){ closeBattle(w, q.bat, 1); if(B.done) break; continue; } B.locks.delete(j); n++; }
    if(n) bsSend(w);
    if(now < B.due) continue;
    if(B.phase === 'offer'){ B.k++; offer(w); }
    else if(B.phase === 'play') nextTurn(w);
    else autoPlay(w, null, B.who);
  }
}, 250);

/* an unplayed colour for a newcomer: one that nobody in the world was given or is wearing, and still on the board if any are */
function homeFor(w, p){
  const taken = new Set(); for(const q of w.players.values()) if(q !== p){ taken.add(q.home); taken.add(q.f); }
  let free = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(c => !taken.has(c));
  if(w.bs && w.bs.on){ const live = free.filter(c => w.bs.board.o.includes(c)); if(live.length) free = live; }
  return free.length ? free[rand(free.length)] : rand(9);
}

/* ---------- who is in which Bosuns Locker ---------- */
function lockers(w){
  const n = {};
  for(const p of w.players.values()) if(p.lk) n[p.lk] = (n[p.lk] || 0) + 1;
  return n;
}

/* ---------- matches: 'adella' (two facing seats of one table) and 'dance' (one mat) ---------- */
function startMatch(game, a, b){
  const m = {id: nextMatch++, game, p: [a, b], stake: stakeFor(a, b), done: [null, null], key: [0, 1].map(() => crypto.randomBytes(12).toString('hex'))};
  for(const k of m.key) ledger.set(k, 'live');
  a.match = b.match = m;
  const first = rand(2);
  m.p.forEach((q, i) => q.conn.send({t: 'start', id: m.id, game, opp: m.p[1 - i].id, first: i === first, stake: m.stake, key: m.key[i]}));
}
function endMatch(m, leaver, void_){
  /* whoever goes before their own board has finished loses the stake, whether they got up, closed the game or lost the line;
     unless the other board has already finished and says that the one going had won */
  let owes = false;
  if(leaver && !void_){ const i = m.p.indexOf(leaver), other = m.done[1 - i]; owes = !m.done[i] && !(other && !other.won); }
  m.p.forEach((q, i) => {
    if(leaver === q && owes) ledger.set(m.key[i], 'pay'); else ledger.delete(m.key[i]);
    if(q.match !== m) return;
    q.match = null;
    if(leaver && q !== leaver) q.conn.send({t: 'gone', id: m.id, quit: owes, stake: m.stake});
  });
}
function leaveSeat(p){ if(p.match) endMatch(p.match, p); p.seat = null; }

function takeSeat(p, game, spot, side){
  leaveSeat(p);
  p.seat = {game, spot, side};
  for(const q of p.world.players.values()){
    if(q === p || q.match || !q.seat) continue;
    if(q.seat.game === game && q.seat.spot === spot && (game === 'dance' || q.seat.side !== side)) return startMatch(game, p, q);
  }
}

function onMessage(p, m){
  if(!p.world) return;
  if(m.t === 's' && Array.isArray(m.p)){
    p.s = [num(m.p[0], 1e7), num(m.p[1], 1e4), num(m.p[2], 1e7), num(m.p[3], 1e4), m.p[4] | 0, m.p[5] | 0, m.p[6] | 0];
    p.g = gold(m.g); p.lk = word(m.lk); p.f = colour(m.f); p.at = Number.isInteger(m.at) ? m.at : -1; p.awake = Date.now(); p.jail = !!m.jail; p.rk = RANKS.includes(m.rk) ? m.rk : 'Monarch';
    /* a player coming back asks for the colour he had */
    if(!p.homed){ p.homed = true; const h = colour(m.h); if(h >= 0 && h !== p.home && ![...p.world.players.values()].some(q => q !== p && q.home === h)){ p.home = h; p.conn.send({t: 'home', f: h}); } }
    const e = colour(m.emp), h = e < 0 ? null : holder(p.world, e); p.emp = h && h !== p ? -1 : e;   /* one title to a colour: the first to claim it keeps it */
    sashed(p);
    return;
  }
  /* he chose to take the sash off: title and place are given up, and the next in line moves up */
  if(m.t === 'unsash'){ const f = colour(m.f); if(f < 0) return; p.gone[f] = true; delete p.place[f]; p.emp = -1; p.f = -1; p.worn = -1; return ranks(p.world); }
  if(m.t === 'sit'){
    const game = m.game === 'dance' ? 'dance' : 'adella', spot = word(m.spot);
    if(spot) takeSeat(p, game, spot, m.side ? 1 : 0);
    return;
  }
  if(m.t === 'unsit') return leaveSeat(p);
  if(m.t === 'bKill' || m.t === 'bPos' || m.t === 'bOut') return battleMessage(p, m);
  if(m.t === 'treaty' || m.t === 'treatyAns') return treatyMessage(p, m);
  /* one being marched off to a dungeon: the others see him thrown out */
  if(m.t === 'thrown') return all(p.world, {t: 'thrown', id: p.id}, p);
  if(m.t === 'bsStart' || m.t === 'bsTake' || m.t === 'bsMove' || m.t === 'bsEnd' || m.t === 'bsSet' || m.t === 'bsRaid' || m.t === 'bsRaidEnd' || m.t === 'bsWake' || m.t === 'bsAssault' || m.t === 'bsSit') return bsMessage(p, m);
  /* the world is won: he goes on to one that is not, with a new colour */
  if(m.t === 'endPull' || m.t === 'endFree'){ const E = p.world.end; if(E && E.win.has(p.id)) verdict(p.world, m.t); return; }
  if(m.t === 'newWorld'){ if(!p.world.bs || !p.world.bs.done) return; leaveWorld(p); p.s = null; p.f = -1; p.homed = true; enterWorld(p, true); return; }
  /* a bomb going off, or a player caught in dragon fire: passed on, and each game judges its own player */
  if(m.t === 'blast' && Array.isArray(m.p)){ const msg = {t: 'blast', p: [num(m.p[0], 1e7), num(m.p[1], 1e4), num(m.p[2], 1e7), m.p[3] | 0]}; return all(p.world, msg, p); }
  /* a lit bomb, from whoever has it: passed on as it is */
  if(m.t === 'bomb' && Array.isArray(m.p) && Array.isArray(m.v)){ const n4 = a => [num(a[0], 1e7), num(a[1], 1e4), num(a[2], 1e7)]; return all(p.world, {t: 'bomb', id: String(m.id).slice(0, 24), p: [...n4(m.p), m.p[3] | 0], v: n4(m.v), f: num(m.f, 60), take: m.take ? 1 : 0}, p); }
  if(m.t === 'burn'){ const q = p.world.players.get(m.to | 0); if(q) q.conn.send({t: 'burn'}); return; }
  const M = p.match;
  if(!M || M.id !== m.id) return;
  const other = M.p[0] === p ? M.p[1] : M.p[0];
  if(m.t === 'decline'){ endMatch(M, p, true); p.seat = null; return; }   /* the seat was already empty when the game was offered */
  if(m.t === 'mv') return other.conn.send({t: 'mv', id: M.id, m: m.m});
  /* one side's board says the game is over. They stay seated: either sends 'sit' again for another game, at a fresh stake */
  if(m.t === 'done'){
    const i = M.p.indexOf(p);
    M.done[i] = {won: !!m.won}; ledger.delete(M.key[i]);
    if(M.done[0] && M.done[1]) endMatch(M);
  }
}

function enterWorld(p, fresh){
  p.place = {}; p.gone = {}; p.emp = -1; join(p, fresh); p.home = homeFor(p.world, p); p.worn = -1; p.told = '';
  p.conn.send({t: 'hello', boot: BOOT, id: p.id, world: p.world.n, f: p.home, moved: p.homed});
  p.conn.send(whole(p.world));
  if(!p.world.bs) for(const k in p.world.peace || {}){ const [x, y] = k.split('-').map(Number); p.conn.send({t: 'treatyMade', a: x, b: y, quiet: true}); }
}
function leaveWorld(p){
  const w = p.world; leaveSeat(p);
  w.players.delete(p.id); p.world = null; ranks(w);
  all(w, {t: 'bye', id: p.id});
  bsLeft(w, p.id);
  if(!w.players.size) worlds.splice(worlds.indexOf(w), 1);
}

server.on('upgrade', (req, socket) => {
  const p = {id: nextId++, world: null, s: null, g: 0, lk: null, seat: null, match: null, f: -1, home: -1, homed: false, awake: 0, at: -1, worn: -1, rk: 'Monarch'};
  const conn = accept(req, socket, m => onMessage(p, m), () => {
    if(p.world) leaveWorld(p);
  });
  if(!conn) return;
  p.conn = conn;
  enterWorld(p, /[?&]fresh=1/.test(req.url || ''));
});

/* positions out, ten times a second */
setInterval(() => {
  for(const w of worlds){
    const lk = lockers(w), list = [];
    for(const p of w.players.values()) if(p.s) list.push([p.id, ...p.s, p.f, p.at, p.n || 0]);
    for(const p of w.players.values()) p.conn.send({t: 'w', p: list, lk});
  }
}, 100);
/* drop the silent (a phone that went to sleep sends nothing) */
setInterval(() => {
  const now = Date.now();
  for(const w of [...worlds]) for(const p of [...w.players.values()]) if(now - p.conn.seen > (p.match ? 45000 : 20000)) p.conn.close();   /* longer in a game: a glance at another app should not cost the stake */
}, 5000);

server.listen(PORT, () => console.log('Heads May Roll server on http://localhost:' + PORT + '  (worlds of ' + WORLD_MAX + ')'));
