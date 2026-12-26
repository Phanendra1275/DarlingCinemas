import type {
  EnvironmentState,
  ReactionEmoji,
  VideoSourceType,
} from "./types";

export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const ROOM_CODE_LENGTH = 6;

export const REACTION_EMOJIS: readonly ReactionEmoji[] = [
  "😂",
  "😱",
  "👏",
  "❤️",
] as const;

export const AVATAR_COLORS = [
  { name: "Crimson Velvet", hex: "#e11d48" },
  { name: "Electric Cyan", hex: "#06b6d4" },
  { name: "Amber Gold", hex: "#f59e0b" },
  { name: "Violet Pulse", hex: "#8b5cf6" },
  { name: "Emerald Mist", hex: "#10b981" },
  { name: "Coral Glow", hex: "#fb7185" },
  { name: "Cobalt Sky", hex: "#3b82f6" },
  { name: "Pearl Silver", hex: "#e2e8f0" },
] as const;

export const DEFAULT_ENVIRONMENT: EnvironmentState = {
  theme: "classic-velvet",
  screenBrightness: 1.15,
  houseLights: 0.38,
  aspectRatio: "16:9",
};

export const SYNC_CONFIG = {
  /** Host broadcasts playback state every 3 seconds */
  HEARTBEAT_INTERVAL_MS: 3000,
  /** Smooth playback rate drift correction threshold (seconds) */
  DRIFT_RATE_THRESHOLD_SEC: 0.3,
  /** Return playbackRate to 1.0 once within this threshold (hysteresis) */
  DRIFT_HYSTERESIS_SEC: 0.12,
  /** Hard seek threshold (seconds) */
  DRIFT_HARD_SEEK_THRESHOLD_SEC: 2.0,
  /** Clamped playback rate band for imperceptible catch-up/slow-down */
  MIN_PLAYBACK_RATE: 0.95,
  MAX_PLAYBACK_RATE: 1.05,
  /** Clock offset / RTT ping frequency */
  PING_INTERVAL_MS: 5000,
  /** Max chat messages retained per room */
  MAX_CHAT_HISTORY: 100,
  /** Max reaction events rate-limit window per user */
  REACTION_COOLDOWN_MS: 350,
} as const;

export const WEBRTC_ICE_SERVERS: { urls: string }[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export const SAMPLE_VIDEOS: {
  id: string;
  title: string;
  url: string;
  type: Exclude<VideoSourceType, "none" | "screen-share">;
  badge: string;
}[] = [
  {
    id: "bbb-mp4",
    title: "Big Buck Bunny (Blender Open Movie)",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    type: "mp4",
    badge: "MP4 · 16:9",
  },
  {
    id: "sintel-mp4",
    title: "Sintel (Open Movie Short)",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    type: "mp4",
    badge: "MP4 · 21:9",
  },
  {
    id: "tos-mp4",
    title: "Tears of Steel (Sci-Fi Open Movie)",
    url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    type: "mp4",
    badge: "MP4 · 21:9",
  },
  {
    id: "mux-hls",
    title: "Mux Test Stream (Adaptive HLS)",
    url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    type: "hls",
    badge: "HLS · .m3u8",
  },
];

export function detectVideoSourceType(
  rawUrl: string
): Exclude<VideoSourceType, "none" | "screen-share"> {
  const cleaned = rawUrl.trim().toLowerCase().split("?")[0] ?? "";
  if (cleaned.endsWith(".m3u8") || cleaned.includes(".m3u8")) {
    return "hls";
  }
  return "mp4";
}

export function sanitizeRoomCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, ROOM_CODE_LENGTH);
}

export function isValidHttpUrl(input: string): boolean {
  try {
    const parsed = new URL(input.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export const PROFILE_STORAGE_KEY = "cinesync3d:profile:v1";
export const SOCKET_URL_DEFAULT =
  process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:4000";
