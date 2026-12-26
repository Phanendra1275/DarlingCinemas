export type ThemePresetId =
  | "classic-velvet"
  | "cyberpunk-neon"
  | "starlight-rooftop"
  | "minimalist-imax";

export type ScreenAspectRatio = "16:9" | "21:9";

export type VideoSourceType = "none" | "mp4" | "hls" | "screen-share";

export type ReactionEmoji = "😂" | "😱" | "👏" | "❤️";

export interface VideoSource {
  url: string;
  type: VideoSourceType;
  title?: string;
}

export interface PlaybackState {
  currentTime: number;
  isPlaying: boolean;
  videoSource: VideoSource;
  /** Server-normalized epoch milliseconds when `currentTime` was captured */
  timestamp: number;
  playbackRate: number;
  /** Monotonic sequence incremented on every authoritative host update */
  sequence: number;
}

export interface EnvironmentState {
  theme: ThemePresetId;
  /** Multiplier for screen emissive brightness & mood bounce lights (0.4 - 2.0) */
  screenBrightness: number;
  /** Normalized house lights dimmer level (0.0 - 1.0) */
  houseLights: number;
  aspectRatio: ScreenAspectRatio;
}

export interface Participant {
  id: string;
  name: string;
  avatarColor: string;
  seatId: string | null;
  isHost: boolean;
  joinedAt: number;
  lookYaw: number;
  lookPitch: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  isHost: boolean;
  text: string;
  timestamp: number;
  kind: "chat" | "system";
}

export interface ReactionEvent {
  id: string;
  senderId: string;
  senderName: string;
  seatId: string;
  emoji: ReactionEmoji;
  createdAt: number;
}

export interface RoomSnapshot {
  code: string;
  hostId: string;
  participants: Participant[];
  playback: PlaybackState;
  environment: EnvironmentState;
  messages: ChatMessage[];
  createdAt: number;
  serverTime: number;
}

export interface UserProfile {
  name: string;
  avatarColor: string;
}

export interface HostPlaybackBroadcast {
  currentTime: number;
  isPlaying: boolean;
  videoSource: VideoSource;
  /** Host client epoch ms at emission */
  timestamp: number;
}

export interface SyncAckResponse<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export type SyncStatus =
  | "connecting"
  | "idle"
  | "synced"
  | "adjusting"
  | "seeking"
  | "live-stream"
  | "buffering";

export interface SyncDiagnostics {
  rttMs: number;
  clockOffsetMs: number;
  driftMs: number;
  appliedRate: number;
  status: SyncStatus;
  lastSyncAt: number | null;
}

export interface WebRTCSdpInit {
  type: "offer" | "answer" | "pranswer" | "rollback";
  sdp?: string;
}

export interface WebRTCIceCandidateInit {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

export interface WebRTCSignalPayload {
  targetId: string;
  fromId?: string;
  sdp?: WebRTCSdpInit;
  candidate?: WebRTCIceCandidateInit;
}

export interface ClientToServerEvents {
  "room:create": (
    payload: UserProfile,
    ack: (res: SyncAckResponse<RoomSnapshot>) => void
  ) => void;
  "room:join": (
    payload: { code: string } & UserProfile,
    ack: (res: SyncAckResponse<RoomSnapshot>) => void
  ) => void;
  "room:leave": () => void;
  "seat:select": (
    payload: { seatId: string },
    ack?: (res: SyncAckResponse<{ seatId: string }>) => void
  ) => void;
  "avatar:look": (payload: { lookYaw: number; lookPitch: number }) => void;
  "playback:sync": (payload: HostPlaybackBroadcast) => void;
  "env:update": (payload: Partial<EnvironmentState>) => void;
  "chat:send": (
    payload: { text: string },
    ack?: (res: SyncAckResponse<ChatMessage>) => void
  ) => void;
  "reaction:send": (payload: { emoji: ReactionEmoji }) => void;
  "sync:ping": (
    payload: { clientSentAt: number },
    ack: (res: { clientSentAt: number; serverTime: number }) => void
  ) => void;
  "webrtc:request-stream": () => void;
  "webrtc:offer": (payload: WebRTCSignalPayload) => void;
  "webrtc:answer": (payload: WebRTCSignalPayload) => void;
  "webrtc:ice-candidate": (payload: WebRTCSignalPayload) => void;
  "webrtc:stream-stopped": () => void;
}

export interface ServerToClientEvents {
  "room:state": (snapshot: RoomSnapshot) => void;
  "room:participants": (payload: {
    participants: Participant[];
    hostId: string;
  }) => void;
  "room:host-changed": (payload: {
    hostId: string;
    hostName: string;
  }) => void;
  "avatar:look-updated": (payload: {
    participantId: string;
    lookYaw: number;
    lookPitch: number;
  }) => void;
  "playback:updated": (playback: PlaybackState) => void;
  "env:updated": (environment: EnvironmentState) => void;
  "chat:message": (message: ChatMessage) => void;
  "reaction:burst": (reaction: ReactionEvent) => void;
  "webrtc:viewer-requested": (payload: { viewerId: string }) => void;
  "webrtc:offer": (payload: {
    fromId: string;
    sdp: WebRTCSdpInit;
  }) => void;
  "webrtc:answer": (payload: {
    fromId: string;
    sdp: WebRTCSdpInit;
  }) => void;
  "webrtc:ice-candidate": (payload: {
    fromId: string;
    candidate: WebRTCIceCandidateInit;
  }) => void;
  "webrtc:stream-stopped": (payload: { hostId: string }) => void;
}
