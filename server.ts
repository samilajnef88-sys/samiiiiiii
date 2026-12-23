import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const PLAYER_COLORS = ['#6aa3d5', '#d4a348', '#5fa4ad', '#b876a8', '#7fb069', '#d96b43'];

interface PlayerRecord {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  alive: boolean;
  color: string;
  ws: WebSocket;
}

interface RoomRecord {
  roomCode: string;
  hostId: string;
  mapId: string;
  difficulty: string;
  status: 'lobby' | 'playing';
  players: Map<string, PlayerRecord>;
  enemies: Array<{ id: string; name: string; archetype: string; accentColor: string }>;
}

const rooms = new Map<string, RoomRecord>();
let nextClientNum = 1;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function serializeRoom(room: RoomRecord) {
  return {
    roomCode: room.roomCode,
    hostId: room.hostId,
    mapId: room.mapId,
    difficulty: room.difficulty,
    status: room.status,
    enemies: room.enemies,
    players: Array.from(room.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      alive: p.alive,
      color: p.color,
    })),
  };
}

function broadcast(room: RoomRecord, payload: unknown, excludeId?: string) {
  const data = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (player.id === excludeId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(data);
    }
  }
}

function removeFromCurrentRoom(clientId: string, currentCode: string | null) {
  if (!currentCode) return;
  const room = rooms.get(currentCode);
  if (!room) return;
  room.players.delete(clientId);
  if (room.players.size === 0) {
    rooms.delete(currentCode);
    return;
  }
  if (room.hostId === clientId) {
    const first = room.players.values().next().value;
    if (first) room.hostId = first.id;
  }
  broadcast(room, { type: 'player:left', playerId: clientId });
  broadcast(room, { type: 'room:state', room: serializeRoom(room) });
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientId = `p-${nextClientNum++}`;
    let currentRoomCode: string | null = null;

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');
      const sendSelf = (payload: unknown) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
      };

      if (type === 'room:create') {
        removeFromCurrentRoom(clientId, currentRoomCode);
        const roomCode = generateRoomCode();
        const playerName = String(msg.playerName || 'Survivor').trim().slice(0, 20) || 'Survivor';
        const room: RoomRecord = {
          roomCode,
          hostId: clientId,
          mapId: String(msg.mapId || 'school'),
          difficulty: String(msg.difficulty || 'normal'),
          status: 'lobby',
          enemies: Array.isArray(msg.enemies) ? msg.enemies.slice(0, 8) : [],
          players: new Map(),
        };
        room.players.set(clientId, {
          id: clientId,
          name: playerName,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          alive: true,
          color: PLAYER_COLORS[0],
          ws,
        });
        rooms.set(roomCode, room);
        currentRoomCode = roomCode;
        sendSelf({ type: 'room:created', clientId, room: serializeRoom(room) });
      } else if (type === 'room:join') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendSelf({ type: 'room:error', message: `Room "${code}" not found.` });
          return;
        }
        if (room.players.size >= 8) {
          sendSelf({ type: 'room:error', message: 'Room is full (max 8 survivors).' });
          return;
        }
        removeFromCurrentRoom(clientId, currentRoomCode);
        const playerName = String(msg.playerName || 'Survivor').trim().slice(0, 20) || 'Survivor';
        const color = PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];
        room.players.set(clientId, {
          id: clientId,
          name: playerName,
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          alive: true,
          color,
          ws,
        });
        currentRoomCode = code;
        sendSelf({ type: 'room:joined', clientId, room: serializeRoom(room) });
        broadcast(room, { type: 'room:state', room: serializeRoom(room) }, clientId);
      } else if (type === 'room:update' && currentRoomCode) {
        const room = rooms.get(currentRoomCode);
        if (!room || room.hostId !== clientId) return;
        if (typeof msg.mapId === 'string') room.mapId = msg.mapId;
        if (typeof msg.difficulty === 'string') room.difficulty = msg.difficulty;
        broadcast(room, { type: 'room:state', room: serializeRoom(room) });
      } else if (type === 'game:start' && currentRoomCode) {
        const room = rooms.get(currentRoomCode);
        if (!room || room.hostId !== clientId) return;
        room.status = 'playing';
        for (const p of room.players.values()) p.alive = true;
        broadcast(room, { type: 'game:started', room: serializeRoom(room) });
      } else if (type === 'player:move' && currentRoomCode) {
        const room = rooms.get(currentRoomCode);
        const player = room?.players.get(clientId);
        if (!room || !player) return;
        if (typeof msg.x === 'number') player.x = msg.x;
        if (typeof msg.y === 'number') player.y = msg.y;
        if (typeof msg.z === 'number') player.z = msg.z;
        if (typeof msg.yaw === 'number') player.yaw = msg.yaw;
        if (typeof msg.alive === 'boolean') player.alive = msg.alive;
        broadcast(
          room,
          {
            type: 'player:moved',
            playerId: clientId,
            x: player.x,
            y: player.y,
            z: player.z,
            yaw: player.yaw,
            alive: player.alive,
          },
          clientId,
        );
      } else if (type === 'player:caught' && currentRoomCode) {
        const room = rooms.get(currentRoomCode);
        const player = room?.players.get(clientId);
        if (!room || !player) return;
        player.alive = false;
        broadcast(
          room,
          { type: 'player:caught', playerId: clientId, killerName: String(msg.killerName || 'Entity') },
          clientId,
        );
      } else if (type === 'room:leave') {
        removeFromCurrentRoom(clientId, currentRoomCode);
        currentRoomCode = null;
      }
    });

    ws.on('close', () => {
      removeFromCurrentRoom(clientId, currentRoomCode);
      currentRoomCode = null;
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`FRIENDS.EXE server listening on http://localhost:${PORT}`);
  });
}

void startServer();
