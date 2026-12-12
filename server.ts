import http from 'http';
import path from 'path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

interface RoomMember {
  peerId: string;
  ws: WebSocket;
  slot: number; // 0..5
  name: string;
  charId: string;
  rankLabel: string;
  rating: number;
}

interface Room {
  code: string;
  hostPeerId: string;
  matchType: 'casual' | 'ranked';
  slots: Array<RoomMember | null>;
  createdAt: number;
}

const rooms = new Map<string, Room>();
const SLOT_FILL_ORDER = [0, 1, 2, 3, 4, 5];

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function generatePeerId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function serializeRoster(room: Room) {
  return room.slots
    .filter((m): m is RoomMember => m !== null && m.ws.readyState === WebSocket.OPEN)
    .map((m) => ({
      slot: m.slot,
      peerId: m.peerId,
      name: m.name,
      charId: m.charId,
      rankLabel: m.rankLabel,
      rating: m.rating,
      isHost: m.peerId === room.hostPeerId,
    }));
}

function sendJson(ws: WebSocket | null | undefined, payload: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: Room, payload: unknown, excludePeerId?: string) {
  for (const member of room.slots) {
    if (member && member.peerId !== excludePeerId) {
      sendJson(member.ws, payload);
    }
  }
}

function broadcastRoster(room: Room) {
  broadcastRoom(room, {
    type: 'room:roster',
    roomCode: room.code,
    matchType: room.matchType,
    roster: serializeRoster(room),
  });
}

// Periodically prune stale rooms older than 2 hours
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const anyOpen = room.slots.some((m) => m && m.ws.readyState === WebSocket.OPEN);
    if (!anyOpen || now - room.createdAt > 2 * 60 * 60 * 1000) {
      rooms.delete(code);
    }
  }
}, 5 * 60 * 1000).unref();

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, maxPlayersPerRoom: 6 });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const peerId = generatePeerId();
    let currentRoomCode: string | null = null;

    ws.on('error', () => {
      // Prevent unhandled socket error crashes on abrupt disconnects
    });

    const leaveCurrentRoom = () => {
      if (!currentRoomCode) return;
      const room = rooms.get(currentRoomCode);
      currentRoomCode = null;
      if (!room) return;

      let leftSlot = -1;
      for (let i = 0; i < room.slots.length; i++) {
        if (room.slots[i]?.peerId === peerId) {
          leftSlot = i;
          room.slots[i] = null;
        }
      }

      const remaining = room.slots.filter((m): m is RoomMember => m !== null && m.ws.readyState === WebSocket.OPEN);
      if (remaining.length === 0) {
        rooms.delete(room.code);
        return;
      }

      // Migrate host cleanly if host left while other players remain
      if (room.hostPeerId === peerId) {
        room.hostPeerId = remaining[0].peerId;
        sendJson(remaining[0].ws, {
          type: 'room:host_migrated',
          slot: remaining[0].slot,
          roomCode: room.code,
        });
      }

      broadcastRoom(room, { type: 'room:peer_left', slot: leftSlot, peerId });
      broadcastRoster(room);
    };

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create') {
        leaveCurrentRoom();
        const code = generateRoomCode();
        const matchType = msg.matchType === 'casual' ? 'casual' : 'ranked';
        const member: RoomMember = {
          peerId,
          ws,
          slot: 0,
          name: String(msg.name || 'Player 1').slice(0, 18),
          charId: String(msg.charId || 'kaelen'),
          rankLabel: String(msg.rankLabel || 'Silver II'),
          rating: Number(msg.rating || 1000),
        };
        const slots: Array<RoomMember | null> = [member, null, null, null, null, null];
        const room: Room = {
          code,
          hostPeerId: peerId,
          matchType,
          slots,
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        currentRoomCode = code;

        sendJson(ws, {
          type: 'room:created',
          roomCode: code,
          role: 'host',
          slot: 0,
          peerId,
          matchType,
          roster: serializeRoster(room),
        });
        return;
      }

      if (type === 'room:join') {
        leaveCurrentRoom();
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Room "${code}" not found or closed.` });
          return;
        }

        const openSlot = SLOT_FILL_ORDER.find(
          (idx) => !room.slots[idx] || room.slots[idx]?.ws.readyState !== WebSocket.OPEN
        );
        if (openSlot === undefined) {
          sendJson(ws, { type: 'room:error', message: `Room "${code}" is full (6/6 players).` });
          return;
        }

        const member: RoomMember = {
          peerId,
          ws,
          slot: openSlot,
          name: String(msg.name || `Player ${openSlot + 1}`).slice(0, 18),
          charId: String(msg.charId || (openSlot % 2 === 0 ? 'kaelen' : 'soren')),
          rankLabel: String(msg.rankLabel || 'Silver II'),
          rating: Number(msg.rating || 1000),
        };
        room.slots[openSlot] = member;
        currentRoomCode = code;

        sendJson(ws, {
          type: 'room:joined',
          roomCode: code,
          role: 'guest',
          slot: openSlot,
          peerId,
          matchType: room.matchType,
          roster: serializeRoster(room),
        });
        broadcastRoom(room, { type: 'room:peer_joined', slot: openSlot, peerId }, peerId);
        broadcastRoster(room);
        return;
      }

      if (!currentRoomCode) return;
      const room = rooms.get(currentRoomCode);
      if (!room) return;

      const sender = room.slots.find((m) => m?.peerId === peerId);
      if (!sender) return;

      if (type === 'room:select_slot') {
        const targetSlot = Number(msg.slot);
        if (
          Number.isInteger(targetSlot) &&
          targetSlot >= 0 &&
          targetSlot < 6 &&
          (!room.slots[targetSlot] || room.slots[targetSlot]?.peerId === peerId)
        ) {
          room.slots[sender.slot] = null;
          sender.slot = targetSlot;
          room.slots[targetSlot] = sender;
          sendJson(ws, { type: 'room:slot_assigned', slot: targetSlot });
          broadcastRoster(room);
        }
        return;
      }

      if (type === 'room:update_member') {
        if (msg.charId) sender.charId = String(msg.charId);
        if (msg.name) sender.name = String(msg.name).slice(0, 18);
        broadcastRoster(room);
        return;
      }

      if (type === 'room:set_match_type' && room.hostPeerId === peerId) {
        room.matchType = msg.matchType === 'casual' ? 'casual' : 'ranked';
        broadcastRoster(room);
        return;
      }

      if (type === 'room:start' && room.hostPeerId === peerId) {
        broadcastRoom(room, {
          type: 'room:start',
          matchType: room.matchType,
          roster: serializeRoster(room),
        });
        return;
      }

      if (type === 'game:input') {
        const host = room.slots.find((m) => m?.peerId === room.hostPeerId);
        if (host && host.peerId !== peerId) {
          sendJson(host.ws, {
            ...msg,
            slot: sender.slot,
            peerId,
          });
        }
        return;
      }

      if (type === 'game:state' && room.hostPeerId === peerId) {
        broadcastRoom(room, msg, peerId);
        return;
      }

      if (type === 'rtc:signal') {
        broadcastRoom(room, { ...msg, fromPeerId: peerId }, peerId);
      }
    });

    ws.on('close', leaveCurrentRoom);
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Skyline Spike server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
