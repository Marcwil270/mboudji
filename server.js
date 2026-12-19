const path = require('path');
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');
const E = require('./public/engine.js');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const rooms = new Map();   // code -> salon
let waiting = null;        // joueur en attente d'un adversaire

const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
const newCode = () => {
  let c;
  do { c = Math.random().toString(36).slice(2, 6).toUpperCase(); } while (rooms.has(c));
  return c;
};

function startGame(room) {
  room.board = E.newBoard();
  room.turn = 'w';
  room.over = null;
  ['w', 'b'].forEach(col => {
    room.players[col].room = room;
    room.players[col].color = col;
    send(room.players[col], { t: 'start', color: col, board: room.board, turn: room.turn });
  });
}
function broadcast(room) {
  ['w', 'b'].forEach(col => room.players[col] &&
    send(room.players[col], { t: 'state', board: room.board, turn: room.turn, over: room.over }));
}
function leave(ws) {
  if (waiting === ws) waiting = null;
  const room = ws.room;
  if (!room) return;
  const other = room.players[ws.color === 'w' ? 'b' : 'w'];
  if (other && !room.over) {
    room.over = ws.color === 'w' ? 'Les Blancs ont quitté la partie. Les Noirs gagnent !' : 'Les Noirs ont quitté la partie. Les Blancs gagnent !';
    send(other, { t: 'state', board: room.board, turn: room.turn, over: room.over });
  }
  rooms.forEach((r, k) => { if (r === room) rooms.delete(k); });
  ws.room = null;
}

wss.on('connection', ws => {
  ws.on('message', raw => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'create' && !ws.room) {
      const code = newCode();
      rooms.set(code, { players: { w: ws, b: null } });
      ws.room = rooms.get(code); ws.color = 'w';
      send(ws, { t: 'wait', code });
    } else if (m.t === 'join' && !ws.room) {
      const code = String(m.code || '').toUpperCase();
      const room = rooms.get(code);
      if (!room || room.players.b) return send(ws, { t: 'err', msg: 'Code invalide ou partie déjà complète.' });
      room.players.b = ws;
      startGame(room);
    } else if (m.t === 'queue' && !ws.room) {
      if (waiting && waiting !== ws && waiting.readyState === 1) {
        const room = { players: { w: waiting, b: ws } };
        rooms.set(newCode(), room);
        waiting = null;
        startGame(room);
      } else {
        waiting = ws;
        send(ws, { t: 'wait', code: null });
      }
    } else if (m.t === 'move') {
      const room = ws.room;
      if (!room || !room.board || room.over || room.turn !== ws.color) return;
      if (!Array.isArray(m.from) || !Array.isArray(m.to)) return;
      const ok = E.gen(room.board, room.turn).find(x =>
        x.from[0] === m.from[0] && x.from[1] === m.from[1] &&
        E.last(x)[0] === m.to[0] && E.last(x)[1] === m.to[1]);
      if (!ok) return send(ws, { t: 'err', msg: 'Coup illégal.' });
      room.board = E.apply(room.board, ok);
      room.turn = room.turn === 'w' ? 'b' : 'w';
      if (!E.gen(room.board, room.turn).length)
        room.over = room.turn === 'w' ? 'Les Noirs gagnent !' : 'Les Blancs gagnent !';
      broadcast(room);
    }
  });
  ws.on('close', () => leave(ws));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Mboudji écoute sur le port ' + PORT));
