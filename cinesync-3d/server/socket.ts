import http from "node:http";
import crypto from "node:crypto";
import { Server, type Socket } from "socket.io";
import {
  DEFAULT_ENVIRONMENT,
  REACTION_EMOJIS,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  SYNC_CONFIG,
  isValidHttpUrl,
  sanitizeRoomCode,
} from "../lib/constants";
import { isValidSeatId, pickFirstAvailableSeat } from "../lib/cinemaLayout";
import type {
  ChatMessage,
  ClientToServerEvents,
  EnvironmentState,
  Participant,
  PlaybackState,
  ReactionEmoji,
  RoomSnapshot,
  ScreenAspectRatio,
  ServerToClientEvents,
  ThemePresetId,
  VideoSource,
} from "../lib/types";

interface RoomRecord {
  code: string;
  hostId: string;
  participants: Map<string, Participant>;
  playback: PlaybackState;
  environment: EnvironmentState;
  messages: ChatMessage[];
  createdAt: number;
  lastActivityAt: number;
  cleanupTimer: NodeJS.Timeout | null;
}

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

const PORT = Number(process.env.PORT ?? 4000);
const RAW_CORS = process.env.CORS_ORIGIN ?? "http://localhost:3000,http://127.0.0.1:3000";
const ALLOWED_ORIGINS = RAW_CORS.split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const EMPTY_ROOM_GRACE_MS = 2 * 60 * 1000;
const VALID_THEMES = new Set<ThemePresetId>([
  "classic-velvet",
  "cyberpunk-neon",
  "starlight-rooftop",
  "minimalist-imax",
]);
const VALID_ASPECT_RATIOS = new Set<ScreenAspectRatio>(["16:9", "21:9"]);
const VALID_EMOJIS = new Set<ReactionEmoji>(REACTION_EMOJIS);

const rooms = new Map<string, RoomRecord>();
const socketToRoom = new Map<string, string>();
const reactionCooldowns = new Map<string, number>();

function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true; // curl / SSR health checks / same-origin
  if (ALLOWED_ORIGINS.includes("*") || ALLOWED_ORIGINS.includes(origin)) return true;
  // Allow any localhost / 127.0.0.1 port during local development
  if (
    process.env.NODE_ENV !== "production" &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
  ) {
    return true;
  }
  return false;
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 32; attempt++) {
    let code = "";
    const bytes = crypto.randomBytes(ROOM_CODE_LENGTH);
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    if (!rooms.has(code)) return code;
  }
  throw new Error("Unable to generate unique room code");
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== "string") return "Guest";
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 24);
  return cleaned || "Guest";
}

function sanitizeColor(raw: unknown): string {
  if (typeof raw === "string" && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim().toLowerCase();
  }
  return "#06b6d4";
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function sanitizeVideoSource(raw: unknown): VideoSource {
  if (!raw || typeof raw !== "object") {
    return { url: "", type: "none" };
  }
  const src = raw as Partial<VideoSource>;
  const type = src.type;
  const title =
    typeof src.title === "string"
      ? src.title.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120)
      : undefined;

  if (type === "screen-share") {
    return { url: "", type: "screen-share", title: title || "Host Screen Share" };
  }
  if (type === "none" || !src.url) {
    return { url: "", type: "none" };
  }
  const url = typeof src.url === "string" ? src.url.trim().slice(0, 2048) : "";
  if (!isValidHttpUrl(url)) {
    return { url: "", type: "none" };
  }
  return {
    url,
    type: type === "hls" ? "hls" : "mp4",
    title,
  };
}

function createSystemMessage(room: RoomRecord, text: string): ChatMessage {
  const msg: ChatMessage = {
    id: crypto.randomUUID(),
    senderId: "system",
    senderName: "CineSync",
    senderColor: "#94a3b8",
    isHost: false,
    text,
    timestamp: Date.now(),
    kind: "system",
  };
  pushMessage(room, msg);
  return msg;
}

function pushMessage(room: RoomRecord, msg: ChatMessage): void {
  room.messages.push(msg);
  if (room.messages.length > SYNC_CONFIG.MAX_CHAT_HISTORY) {
    room.messages.splice(0, room.messages.length - SYNC_CONFIG.MAX_CHAT_HISTORY);
  }
}

function serializeRoom(room: RoomRecord): RoomSnapshot {
  return {
    code: room.code,
    hostId: room.hostId,
    participants: Array.from(room.participants.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt
    ),
    playback: room.playback,
    environment: room.environment,
    messages: room.messages,
    createdAt: room.createdAt,
    serverTime: Date.now(),
  };
}

function getOccupiedSeats(room: RoomRecord, excludeSocketId?: string): Set<string> {
  const occupied = new Set<string>();
  for (const participant of room.participants.values()) {
    if (participant.id !== excludeSocketId && participant.seatId) {
      occupied.add(participant.seatId);
    }
  }
  return occupied;
}

function removeSocketFromRoom(
  socket: TypedSocket,
  io: Server<ClientToServerEvents, ServerToClientEvents>
): void {
  const code = socketToRoom.get(socket.id);
  if (!code) return;
  socketToRoom.delete(socket.id);
  reactionCooldowns.delete(socket.id);
  socket.leave(code);

  const room = rooms.get(code);
  if (!room) return;

  const leaving = room.participants.get(socket.id);
  if (!leaving) return;

  room.participants.delete(socket.id);
  room.lastActivityAt = Date.now();

  const wasHost = room.hostId === socket.id;

  if (room.participants.size === 0) {
    // Grace period lets a sole host refresh their tab without losing room state
    if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
    room.cleanupTimer = setTimeout(() => {
      const current = rooms.get(code);
      if (current && current.participants.size === 0) {
        rooms.delete(code);
      }
    }, EMPTY_ROOM_GRACE_MS);
    return;
  }

  if (wasHost) {
    // Transfer host role to earliest-joined remaining viewer
    const nextHost = Array.from(room.participants.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt
    )[0];
    if (nextHost) {
      nextHost.isHost = true;
      room.hostId = nextHost.id;

      // If previous host was sharing screen, reset screen-share source cleanly
      if (room.playback.videoSource.type === "screen-share") {
        room.playback = {
          ...room.playback,
          isPlaying: false,
          currentTime: 0,
          videoSource: { url: "", type: "none" },
          timestamp: Date.now(),
          sequence: room.playback.sequence + 1,
        };
        io.to(code).emit("webrtc:stream-stopped", { hostId: socket.id });
        io.to(code).emit("playback:updated", room.playback);
      }

      io.to(code).emit("room:host-changed", {
        hostId: nextHost.id,
        hostName: nextHost.name,
      });
      const transferMsg = createSystemMessage(
        room,
        `${leaving.name} left. ${nextHost.name} is now the Host.`
      );
      io.to(code).emit("chat:message", transferMsg);
    }
  } else {
    const leftMsg = createSystemMessage(room, `${leaving.name} left the theatre.`);
    io.to(code).emit("chat:message", leftMsg);
  }

  io.to(code).emit("room:participants", {
    participants: Array.from(room.participants.values()).sort(
      (a, b) => a.joinedAt - b.joinedAt
    ),
    hostId: room.hostId,
  });
}

function getParticipantAndRoom(socketId: string): {
  room: RoomRecord;
  participant: Participant;
} | null {
  const code = socketToRoom.get(socketId);
  if (!code) return null;
  const room = rooms.get(code);
  if (!room) return null;
  const participant = room.participants.get(socketId);
  if (!participant) return null;
  return { room, participant };
}

// ---------------------------------------------------------------------------
// HTTP Server (Health Check + Room Metadata Check)
// ---------------------------------------------------------------------------
const httpServer = http.createServer((req, res) => {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

  if (url.pathname === "/health") {
    let totalParticipants = 0;
    for (const room of rooms.values()) {
      totalParticipants += room.participants.size;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        ok: true,
        service: "cinesync-3d-socket-server",
        rooms: rooms.size,
        participants: totalParticipants,
        uptimeSec: Math.round(process.uptime()),
        serverTime: Date.now(),
      })
    );
    return;
  }

  const roomMatch = /^\/api\/rooms\/([A-Za-z0-9]{4,8})$/.exec(url.pathname);
  if (roomMatch && req.method === "GET") {
    const code = sanitizeRoomCode(roomMatch[1]);
    const room = rooms.get(code);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        exists: Boolean(room),
        code,
        participantCount: room ? room.participants.size : 0,
        theme: room?.environment.theme ?? null,
      })
    );
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: false, error: "Not found" }));
});

// ---------------------------------------------------------------------------
// Socket.io Real-Time Sync Server
// ---------------------------------------------------------------------------
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    methods: ["GET", "POST"],
    credentials: true,
  },
  pingInterval: 10000,
  pingTimeout: 5000,
  transports: ["websocket", "polling"],
  maxHttpBufferSize: 1e6,
});

io.on("connection", (socket) => {
  // Latency & clock-offset calibration
  socket.on("sync:ping", (payload, ack) => {
    if (typeof ack === "function") {
      ack({
        clientSentAt: Number(payload?.clientSentAt ?? Date.now()),
        serverTime: Date.now(),
      });
    }
  });

  // Create a new virtual theatre room (caller becomes Host)
  socket.on("room:create", (payload, ack) => {
    removeSocketFromRoom(socket, io);

    const code = generateRoomCode();
    const now = Date.now();
    const name = sanitizeName(payload?.name);
    const avatarColor = sanitizeColor(payload?.avatarColor);

    const host: Participant = {
      id: socket.id,
      name,
      avatarColor,
      seatId: "B4", // Prime center seat by default
      isHost: true,
      joinedAt: now,
      lookYaw: 0,
      lookPitch: 0,
    };

    const room: RoomRecord = {
      code,
      hostId: socket.id,
      participants: new Map([[socket.id, host]]),
      playback: {
        currentTime: 0,
        isPlaying: false,
        videoSource: { url: "", type: "none" },
        timestamp: now,
        playbackRate: 1.0,
        sequence: 1,
      },
      environment: { ...DEFAULT_ENVIRONMENT },
      messages: [],
      createdAt: now,
      lastActivityAt: now,
      cleanupTimer: null,
    };

    createSystemMessage(
      room,
      `${name} created Room ${code}. Share the code to invite friends!`
    );

    rooms.set(code, room);
    socketToRoom.set(socket.id, code);
    socket.join(code);

    const snapshot = serializeRoom(room);
    if (typeof ack === "function") {
      ack({ ok: true, data: snapshot });
    }
  });

  // Join an existing room by 6-character code
  socket.on("room:join", (payload, ack) => {
    const code = sanitizeRoomCode(payload?.code ?? "");
    const room = rooms.get(code);
    if (!room) {
      if (typeof ack === "function") {
        ack({
          ok: false,
          error: `Room "${code || "------"}" was not found. Double-check the 6-character code or create a new room.`,
        });
      }
      return;
    }

    removeSocketFromRoom(socket, io);
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }

    const now = Date.now();
    const name = sanitizeName(payload?.name);
    const avatarColor = sanitizeColor(payload?.avatarColor);
    const isReclaimingHost = room.participants.size === 0;
    const assignedSeat = pickFirstAvailableSeat(getOccupiedSeats(room));

    const participant: Participant = {
      id: socket.id,
      name,
      avatarColor,
      seatId: assignedSeat,
      isHost: isReclaimingHost,
      joinedAt: now,
      lookYaw: 0,
      lookPitch: 0,
    };

    if (isReclaimingHost) {
      room.hostId = socket.id;
    }

    room.participants.set(socket.id, participant);
    room.lastActivityAt = now;
    socketToRoom.set(socket.id, code);
    socket.join(code);

    const joinMsg = createSystemMessage(
      room,
      assignedSeat
        ? `${name} entered the theatre and sat in ${assignedSeat}.`
        : `${name} entered the theatre (standing room).`
    );

    const snapshot = serializeRoom(room);
    if (typeof ack === "function") {
      ack({ ok: true, data: snapshot });
    }

    socket.to(code).emit("room:participants", {
      participants: snapshot.participants,
      hostId: room.hostId,
    });
    socket.to(code).emit("chat:message", joinMsg);
  });

  socket.on("room:leave", () => {
    removeSocketFromRoom(socket, io);
  });

  // Claim an empty cinema seat atomically
  socket.on("seat:select", (payload, ack) => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx) {
      ack?.({ ok: false, error: "Not in a room." });
      return;
    }

    const seatId = typeof payload?.seatId === "string" ? payload.seatId.trim().toUpperCase() : "";
    if (!isValidSeatId(seatId)) {
      ack?.({ ok: false, error: "Invalid seat ID." });
      return;
    }

    const occupied = getOccupiedSeats(ctx.room, socket.id);
    if (occupied.has(seatId)) {
      ack?.({ ok: false, error: `Seat ${seatId} is already occupied.` });
      return;
    }

    ctx.participant.seatId = seatId;
    ctx.participant.lookYaw = 0;
    ctx.participant.lookPitch = 0;
    ctx.room.lastActivityAt = Date.now();

    io.to(ctx.room.code).emit("room:participants", {
      participants: Array.from(ctx.room.participants.values()).sort(
        (a, b) => a.joinedAt - b.joinedAt
      ),
      hostId: ctx.room.hostId,
    });
    ack?.({ ok: true, data: { seatId } });
  });

  // Lightweight head-turn presence broadcast (volatile so stale frames drop)
  socket.on("avatar:look", (payload) => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx) return;
    const lookYaw = clamp(Number(payload?.lookYaw ?? 0), -1.35, 1.35);
    const lookPitch = clamp(Number(payload?.lookPitch ?? 0), -0.65, 0.75);
    ctx.participant.lookYaw = lookYaw;
    ctx.participant.lookPitch = lookPitch;
    socket.volatile.to(ctx.room.code).emit("avatar:look-updated", {
      participantId: socket.id,
      lookYaw,
      lookPitch,
    });
  });

  // Host-authoritative playback sync broadcast (every 3s + immediate on actions)
  socket.on("playback:sync", (payload) => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx || ctx.room.hostId !== socket.id) return;

    const now = Date.now();
    const safeSource = sanitizeVideoSource(payload?.videoSource);
    const sourceChanged =
      safeSource.url !== ctx.room.playback.videoSource.url ||
      safeSource.type !== ctx.room.playback.videoSource.type;

    const rawTime = Number(payload?.currentTime ?? 0);
    const currentTime = Number.isFinite(rawTime) && rawTime >= 0 ? rawTime : 0;

    // Normalize host timestamp using server receipt time to eliminate skewed client clocks
    ctx.room.playback = {
      currentTime,
      isPlaying: Boolean(payload?.isPlaying) && safeSource.type !== "none",
      videoSource: safeSource,
      timestamp: now,
      playbackRate: 1.0,
      sequence: ctx.room.playback.sequence + 1,
    };
    ctx.room.lastActivityAt = now;

    socket.to(ctx.room.code).emit("playback:updated", ctx.room.playback);

    if (sourceChanged && safeSource.type !== "none") {
      const label =
        safeSource.type === "screen-share"
          ? "Live Screen Share"
          : safeSource.title || safeSource.url;
      const notice = createSystemMessage(
        ctx.room,
        `${ctx.participant.name} queued: ${label}`
      );
      io.to(ctx.room.code).emit("chat:message", notice);
    }
  });

  // Host-authoritative live environment customization
  socket.on("env:update", (patch) => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx || ctx.room.hostId !== socket.id || !patch || typeof patch !== "object") {
      return;
    }

    const prev = ctx.room.environment;
    const next: EnvironmentState = { ...prev };
    const notices: string[] = [];

    if (patch.theme && VALID_THEMES.has(patch.theme) && patch.theme !== prev.theme) {
      next.theme = patch.theme;
      const pretty: Record<ThemePresetId, string> = {
        "classic-velvet": "Classic Red Velvet",
        "cyberpunk-neon": "Cyberpunk Neon",
        "starlight-rooftop": "Starlight Rooftop",
        "minimalist-imax": "Minimalist IMAX",
      };
      notices.push(`switched theme to ${pretty[patch.theme]}`);
    }

    if (typeof patch.screenBrightness === "number") {
      next.screenBrightness = Number(clamp(patch.screenBrightness, 0.4, 2.0).toFixed(2));
    }

    if (typeof patch.houseLights === "number") {
      next.houseLights = Number(clamp(patch.houseLights, 0, 1).toFixed(2));
    }

    if (
      patch.aspectRatio &&
      VALID_ASPECT_RATIOS.has(patch.aspectRatio) &&
      patch.aspectRatio !== prev.aspectRatio
    ) {
      next.aspectRatio = patch.aspectRatio;
      notices.push(`adjusted screen ratio to ${patch.aspectRatio}`);
    }

    ctx.room.environment = next;
    ctx.room.lastActivityAt = Date.now();
    io.to(ctx.room.code).emit("env:updated", next);

    if (notices.length > 0) {
      const msg = createSystemMessage(
        ctx.room,
        `${ctx.participant.name} ${notices.join(" and ")}.`
      );
      io.to(ctx.room.code).emit("chat:message", msg);
    }
  });

  // Real-time chat
  socket.on("chat:send", (payload, ack) => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx) {
      ack?.({ ok: false, error: "Not in a room." });
      return;
    }

    const text =
      typeof payload?.text === "string"
        ? payload.text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, 400)
        : "";

    if (!text) {
      ack?.({ ok: false, error: "Message cannot be empty." });
      return;
    }

    const message: ChatMessage = {
      id: crypto.randomUUID(),
      senderId: ctx.participant.id,
      senderName: ctx.participant.name,
      senderColor: ctx.participant.avatarColor,
      isHost: ctx.participant.id === ctx.room.hostId,
      text,
      timestamp: Date.now(),
      kind: "chat",
    };

    pushMessage(ctx.room, message);
    ctx.room.lastActivityAt = message.timestamp;
    io.to(ctx.room.code).emit("chat:message", message);
    ack?.({ ok: true, data: message });
  });

  // Floating 3D emoji reactions from the sender's seat
  socket.on("reaction:send", (payload) => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx) return;

    const emoji = payload?.emoji;
    if (!emoji || !VALID_EMOJIS.has(emoji)) return;

    const now = Date.now();
    const last = reactionCooldowns.get(socket.id) ?? 0;
    if (now - last < SYNC_CONFIG.REACTION_COOLDOWN_MS) return;
    reactionCooldowns.set(socket.id, now);

    const seatId = ctx.participant.seatId ?? "B4";
    io.to(ctx.room.code).emit("reaction:burst", {
      id: crypto.randomUUID(),
      senderId: ctx.participant.id,
      senderName: ctx.participant.name,
      seatId,
      emoji,
      createdAt: now,
    });
  });

  // WebRTC Signaling Relay for Host Screen-Sharing (getDisplayMedia)
  socket.on("webrtc:request-stream", () => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx) return;
    if (ctx.room.hostId && ctx.room.hostId !== socket.id) {
      io.to(ctx.room.hostId).emit("webrtc:viewer-requested", {
        viewerId: socket.id,
      });
    }
  });

  socket.on("webrtc:offer", (payload) => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx || ctx.room.hostId !== socket.id || !payload?.targetId || !payload.sdp) return;
    if (!ctx.room.participants.has(payload.targetId)) return;
    io.to(payload.targetId).emit("webrtc:offer", {
      fromId: socket.id,
      sdp: payload.sdp,
    });
  });

  socket.on("webrtc:answer", (payload) => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx || !payload?.targetId || !payload.sdp) return;
    if (!ctx.room.participants.has(payload.targetId)) return;
    io.to(payload.targetId).emit("webrtc:answer", {
      fromId: socket.id,
      sdp: payload.sdp,
    });
  });

  socket.on("webrtc:ice-candidate", (payload) => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx || !payload?.targetId || !payload.candidate) return;
    if (!ctx.room.participants.has(payload.targetId)) return;
    io.to(payload.targetId).emit("webrtc:ice-candidate", {
      fromId: socket.id,
      candidate: payload.candidate,
    });
  });

  socket.on("webrtc:stream-stopped", () => {
    const ctx = getParticipantAndRoom(socket.id);
    if (!ctx || ctx.room.hostId !== socket.id) return;
    io.to(ctx.room.code).emit("webrtc:stream-stopped", { hostId: socket.id });
  });

  socket.on("disconnect", () => {
    removeSocketFromRoom(socket, io);
  });
});

// Safety reaper for stale empty rooms
const reaperInterval = setInterval(() => {
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    if (room.participants.size === 0 && room.lastActivityAt < cutoff) {
      if (room.cleanupTimer) clearTimeout(room.cleanupTimer);
      rooms.delete(code);
    }
  }
}, 60 * 1000);
reaperInterval.unref();

function shutdown() {
  clearInterval(reaperInterval);
  io.close();
  httpServer.close(() => {
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

httpServer.listen(PORT, () => {
  console.log(
    `[CineSync 3D] Socket.io sync server listening on http://localhost:${PORT}`
  );
  console.log(`[CineSync 3D] Allowed CORS origins: ${ALLOWED_ORIGINS.join(", ")}`);
});
