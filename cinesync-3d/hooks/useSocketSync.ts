"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { io, type Socket } from "socket.io-client";
import {
  DEFAULT_ENVIRONMENT,
  SOCKET_URL_DEFAULT,
  SYNC_CONFIG,
  detectVideoSourceType,
  isValidHttpUrl,
} from "@/lib/constants";
import type {
  ChatMessage,
  ClientToServerEvents,
  EnvironmentState,
  Participant,
  PlaybackState,
  ReactionEmoji,
  ReactionEvent,
  RoomSnapshot,
  ServerToClientEvents,
  SyncDiagnostics,
  UserProfile,
  VideoSource,
} from "@/lib/types";
import { ScreenShareManager } from "@/lib/webrtc";

export interface UseSocketSyncOptions {
  roomCode: string;
  profile: UserProfile | null;
  enabled: boolean;
  isChatOpen?: boolean;
}

export interface UseSocketSyncResult {
  connected: boolean;
  joining: boolean;
  joinError: string | null;
  socketId: string | null;
  roomCode: string;
  hostId: string;
  isHost: boolean;
  participants: Participant[];
  me: Participant | null;
  environment: EnvironmentState;
  playback: PlaybackState;
  messages: ChatMessage[];
  unreadCount: number;
  reactions: ReactionEvent[];
  videoElement: HTMLVideoElement | null;
  localCurrentTime: number;
  duration: number;
  isLocalPlaying: boolean;
  isMuted: boolean;
  volume: number;
  needsAudioUnlock: boolean;
  mediaError: string | null;
  isScreenSharing: boolean;
  diagnostics: SyncDiagnostics;
  toastMessage: string | null;
  clearToast: () => void;
  clearUnread: () => void;
  unlockAudio: () => Promise<void>;
  selectSeat: (seatId: string) => void;
  emitLook: (lookYaw: number, lookPitch: number) => void;
  sendChat: (text: string) => void;
  sendReaction: (emoji: ReactionEmoji) => void;
  updateEnvironment: (patch: Partial<EnvironmentState>) => void;
  hostPlay: () => Promise<void>;
  hostPause: () => void;
  hostSeek: (timeSec: number) => void;
  hostLoadUrl: (rawUrl: string, title?: string) => void;
  hostStartScreenShare: () => Promise<void>;
  hostStopScreenShare: () => void;
  toggleMute: () => void;
  setVolume: (nextVolume: number) => void;
  leaveRoom: () => void;
}

const INITIAL_PLAYBACK: PlaybackState = {
  currentTime: 0,
  isPlaying: false,
  videoSource: { url: "", type: "none" },
  timestamp: 0,
  playbackRate: 1.0,
  sequence: 0,
};

const INITIAL_DIAGNOSTICS: SyncDiagnostics = {
  rttMs: 0,
  clockOffsetMs: 0,
  driftMs: 0,
  appliedRate: 1.0,
  status: "connecting",
  lastSyncAt: null,
};

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function useSocketSync({
  roomCode,
  profile,
  enabled,
  isChatOpen = false,
}: UseSocketSyncOptions): UseSocketSyncResult {
  const socketRef = useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);
  const webrtcRef = useRef<ScreenShareManager | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null);
  const [connected, setConnected] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [socketId, setSocketId] = useState<string | null>(null);
  const [hostId, setHostId] = useState("");
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [environment, setEnvironment] = useState<EnvironmentState>(DEFAULT_ENVIRONMENT);
  const [playback, setPlayback] = useState<PlaybackState>(INITIAL_PLAYBACK);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [reactions, setReactions] = useState<ReactionEvent[]>([]);

  const [localCurrentTime, setLocalCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLocalPlaying, setIsLocalPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolumeState] = useState(0.85);
  const [needsAudioUnlock, setNeedsAudioUnlock] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [diagnostics, setDiagnostics] = useState<SyncDiagnostics>(INITIAL_DIAGNOSTICS);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Refs to avoid stale closures inside Socket.io callbacks and intervals
  const hostIdRef = useRef("");
  const socketIdRef = useRef<string | null>(null);
  const participantsRef = useRef<Participant[]>([]);
  const playbackRef = useRef<PlaybackState>(INITIAL_PLAYBACK);
  const clockOffsetRef = useRef(0);
  const rttRef = useRef(0);
  const loadedSourceKeyRef = useRef("none:");
  const audioUnlockedRef = useRef(false);
  const isChatOpenRef = useRef(isChatOpen);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLookSentRef = useRef(0);

  useEffect(() => {
    isChatOpenRef.current = isChatOpen;
    if (isChatOpen) setUnreadCount(0);
  }, [isChatOpen]);

  const showToast = useCallback((text: string) => {
    setToastMessage(text);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3600);
  }, []);

  const clearToast = useCallback(() => {
    setToastMessage(null);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  const clearUnread = useCallback(() => setUnreadCount(0), []);

  // Create and attach a persistent HTML5 <video> element for Three.js VideoTexture
  useEffect(() => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.playsInline = true;
    video.preload = "auto";
    video.volume = 0.85;
    video.muted = false;
    video.style.position = "fixed";
    video.style.width = "1px";
    video.style.height = "1px";
    video.style.opacity = "0";
    video.style.pointerEvents = "none";
    video.style.left = "-9999px";
    document.body.appendChild(video);

    videoRef.current = video;
    setVideoElement(video);

    const onTimeUpdate = () => setLocalCurrentTime(video.currentTime || 0);
    const onDurationChange = () =>
      setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    const onPlay = () => setIsLocalPlaying(true);
    const onPause = () => setIsLocalPlaying(false);
    const onError = () => {
      if (video.src || video.srcObject) {
        setMediaError(
          "Could not play this video URL. Verify the link is a direct MP4/HLS (.m3u8) stream with CORS enabled."
        );
      }
    };

    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("durationchange", onDurationChange);
    video.addEventListener("loadedmetadata", onDurationChange);
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("error", onError);

    return () => {
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("durationchange", onDurationChange);
      video.removeEventListener("loadedmetadata", onDurationChange);
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("error", onError);

      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      video.pause();
      video.removeAttribute("src");
      video.srcObject = null;
      video.load();
      video.remove();
      videoRef.current = null;
    };
  }, []);

  // Safely attempt video playback, respecting browser autoplay policies
  const safePlay = useCallback(async (video: HTMLVideoElement) => {
    try {
      await video.play();
      if (!video.muted && audioUnlockedRef.current) {
        setNeedsAudioUnlock(false);
      }
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError") {
        video.muted = true;
        setIsMuted(true);
        setNeedsAudioUnlock(true);
        try {
          await video.play();
        } catch {
          // Wait for user click overlay
        }
      }
    }
  }, []);

  // Attach MP4, HLS (.m3u8), or clear video source
  const attachVideoSource = useCallback((source: VideoSource) => {
    const video = videoRef.current;
    if (!video) return;

    const nextKey = `${source.type}:${source.url}`;
    if (source.type === "screen-share") {
      loadedSourceKeyRef.current = nextKey;
      setMediaError(null);
      return;
    }

    if (loadedSourceKeyRef.current === nextKey) return;
    loadedSourceKeyRef.current = nextKey;
    setMediaError(null);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (video.srcObject) {
      video.srcObject = null;
    }

    video.playbackRate = 1.0;

    if (source.type === "none" || !source.url) {
      video.pause();
      video.removeAttribute("src");
      video.load();
      setDuration(0);
      setLocalCurrentTime(0);
      setIsLocalPlaying(false);
      setDiagnostics((prev) => ({
        ...prev,
        driftMs: 0,
        appliedRate: 1.0,
        status: "idle",
      }));
      return;
    }

    if (source.type === "hls") {
      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
          backBufferLength: 60,
        });
        hlsRef.current = hls;
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setMediaError("HLS stream failed to load. Check CORS headers or URL validity.");
          }
        });
        hls.loadSource(source.url);
        hls.attachMedia(video);
      } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = source.url;
        video.load();
      } else {
        setMediaError("HLS (.m3u8) playback is not supported in this browser.");
      }
      return;
    }

    // Standard MP4 / WebM
    video.src = source.url;
    video.load();
  }, []);

  /**
   * Core drift-correction engine executed on every host broadcast and
   * on a lightweight 1s local tick while playing.
   */
  const applyDriftCorrection = useCallback(
    (state: PlaybackState) => {
      const video = videoRef.current;
      if (!video) return;

      // Skip drift correction if caller is the authoritative host
      if (socketIdRef.current && hostIdRef.current === socketIdRef.current) {
        return;
      }

      if (state.videoSource.type === "none") {
        setDiagnostics((prev) => ({
          ...prev,
          driftMs: 0,
          appliedRate: 1.0,
          status: "idle",
        }));
        return;
      }

      // Live WebRTC screen share handles its own real-time pacing
      if (state.videoSource.type === "screen-share") {
        setDiagnostics((prev) => ({
          ...prev,
          driftMs: 0,
          appliedRate: 1.0,
          status: "live-stream",
          lastSyncAt: Date.now(),
        }));
        if (video.srcObject && video.paused) {
          void safePlay(video);
        }
        return;
      }

      if (state.isPlaying && video.paused) {
        void safePlay(video);
      } else if (!state.isPlaying && !video.paused) {
        video.pause();
      }

      // Wait until metadata & first frame are decoded before seeking/rate tuning
      if (video.readyState < 2) {
        setDiagnostics((prev) => ({
          ...prev,
          status: "buffering",
        }));
        return;
      }

      const estimatedServerNow = Date.now() + clockOffsetRef.current;
      const elapsedSec = state.isPlaying
        ? Math.max(0, (estimatedServerNow - state.timestamp) / 1000)
        : 0;
      const expectedTime = state.currentTime + elapsedSec;
      const clampedExpected =
        Number.isFinite(video.duration) && video.duration > 0
          ? clamp(expectedTime, 0, video.duration)
          : Math.max(0, expectedTime);

      const drift = clampedExpected - video.currentTime; // + = behind host, - = ahead of host
      const absDrift = Math.abs(drift);
      const driftMs = Math.round(drift * 1000);

      if (absDrift > SYNC_CONFIG.DRIFT_HARD_SEEK_THRESHOLD_SEC) {
        try {
          video.currentTime = clampedExpected;
        } catch {
          // Ignore seek errors on unbuffered ranges
        }
        video.playbackRate = 1.0;
        setDiagnostics((prev) => ({
          ...prev,
          driftMs,
          appliedRate: 1.0,
          status: "seeking",
          lastSyncAt: Date.now(),
        }));
        return;
      }

      if (absDrift > SYNC_CONFIG.DRIFT_RATE_THRESHOLD_SEC) {
        const nextRate = Number(
          clamp(
            1.0 + drift * 0.1,
            SYNC_CONFIG.MIN_PLAYBACK_RATE,
            SYNC_CONFIG.MAX_PLAYBACK_RATE
          ).toFixed(3)
        );
        video.playbackRate = nextRate;
        setDiagnostics((prev) => ({
          ...prev,
          driftMs,
          appliedRate: nextRate,
          status: "adjusting",
          lastSyncAt: Date.now(),
        }));
        return;
      }

      // Hysteresis band prevents micro-oscillation around 0.3s
      if (
        absDrift <= SYNC_CONFIG.DRIFT_HYSTERESIS_SEC ||
        video.playbackRate === 1.0
      ) {
        if (video.playbackRate !== 1.0) {
          video.playbackRate = 1.0;
        }
        setDiagnostics((prev) => ({
          ...prev,
          driftMs,
          appliedRate: 1.0,
          status: "synced",
          lastSyncAt: Date.now(),
        }));
      }
    },
    [safePlay]
  );

  // Host broadcast helper
  const emitHostPlayback = useCallback(
    (override?: Partial<{ currentTime: number; isPlaying: boolean; videoSource: VideoSource }>) => {
      const socket = socketRef.current;
      const video = videoRef.current;
      if (!socket || !socketIdRef.current || hostIdRef.current !== socketIdRef.current) {
        return;
      }

      const source = override?.videoSource ?? playbackRef.current.videoSource;
      const isPlaying =
        override?.isPlaying ?? (video ? !video.paused && !video.ended : false);
      const currentTime =
        override?.currentTime ?? (video ? video.currentTime || 0 : 0);

      const nextState: PlaybackState = {
        currentTime,
        isPlaying,
        videoSource: source,
        timestamp: Date.now() + clockOffsetRef.current,
        playbackRate: 1.0,
        sequence: playbackRef.current.sequence + 1,
      };
      playbackRef.current = nextState;
      setPlayback(nextState);

      socket.emit("playback:sync", {
        currentTime,
        isPlaying,
        videoSource: source,
        timestamp: Date.now(),
      });
    },
    []
  );

  // Socket.io lifecycle
  useEffect(() => {
    if (!enabled || !profile || !roomCode) return;

    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
      SOCKET_URL_DEFAULT,
      {
        transports: ["websocket", "polling"],
        reconnectionAttempts: 10,
        reconnectionDelay: 600,
      }
    );
    socketRef.current = socket;

    const webrtc = new ScreenShareManager(socket, {
      onRemoteStream: (stream) => {
        const video = videoRef.current;
        if (!video) return;
        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }
        video.removeAttribute("src");
        video.srcObject = stream;
        setMediaError(null);
        void safePlay(video);
        showToast("Receiving Host live screen share");
      },
      onRemoteStreamEnded: () => {
        const video = videoRef.current;
        if (video && video.srcObject) {
          video.srcObject = null;
          video.load();
        }
      },
    });
    webrtcRef.current = webrtc;

    const applySnapshot = (snapshot: RoomSnapshot) => {
      hostIdRef.current = snapshot.hostId;
      participantsRef.current = snapshot.participants;
      playbackRef.current = snapshot.playback;

      setHostId(snapshot.hostId);
      setParticipants(snapshot.participants);
      setEnvironment(snapshot.environment);
      setPlayback(snapshot.playback);
      setMessages(snapshot.messages);
      setJoinError(null);
      setJoining(false);

      attachVideoSource(snapshot.playback.videoSource);

      const amHost = snapshot.hostId === socket.id;
      if (snapshot.playback.videoSource.type === "screen-share" && !amHost) {
        socket.emit("webrtc:request-stream");
      } else if (!amHost && snapshot.playback.videoSource.type !== "none") {
        // Show audio unlock overlay immediately when entering an active playing room
        if (snapshot.playback.isPlaying && !audioUnlockedRef.current) {
          setNeedsAudioUnlock(true);
        }
        applyDriftCorrection(snapshot.playback);
      }
    };

    const runClockCalibration = (burst = false) => {
      const sampleCount = burst ? 3 : 1;
      let bestRtt = Infinity;
      for (let i = 0; i < sampleCount; i++) {
        setTimeout(() => {
          const clientSentAt = Date.now();
          socket.emit("sync:ping", { clientSentAt }, (res) => {
            const clientRecvAt = Date.now();
            const rtt = Math.max(0, clientRecvAt - res.clientSentAt);
            const estimatedOffset = res.serverTime - (res.clientSentAt + rtt / 2);

            if (burst) {
              if (rtt < bestRtt) {
                bestRtt = rtt;
                rttRef.current = rtt;
                clockOffsetRef.current = estimatedOffset;
              }
            } else {
              // Exponential moving average keeps clock rock-steady
              rttRef.current = Math.round(rttRef.current * 0.65 + rtt * 0.35);
              clockOffsetRef.current =
                clockOffsetRef.current * 0.7 + estimatedOffset * 0.3;
            }

            setDiagnostics((prev) => ({
              ...prev,
              rttMs: Math.round(rttRef.current),
              clockOffsetMs: Math.round(clockOffsetRef.current),
            }));
          });
        }, i * 160);
      }
    };

    socket.on("connect", () => {
      setConnected(true);
      setSocketId(socket.id ?? null);
      socketIdRef.current = socket.id ?? null;
      setJoining(true);
      setJoinError(null);

      runClockCalibration(true);

      socket.emit(
        "room:join",
        {
          code: roomCode,
          name: profile.name,
          avatarColor: profile.avatarColor,
        },
        (res) => {
          if (res.ok && res.data) {
            applySnapshot(res.data);
          } else {
            // If room does not exist (e.g. cold restart), surface actionable error
            setJoining(false);
            setJoinError(res.error ?? "Unable to join this theatre room.");
          }
        }
      );
    });

    socket.on("disconnect", () => {
      setConnected(false);
      setDiagnostics((prev) => ({ ...prev, status: "connecting" }));
    });

    socket.on("room:state", applySnapshot);

    socket.on("room:participants", (payload) => {
      hostIdRef.current = payload.hostId;
      participantsRef.current = payload.participants;
      setHostId(payload.hostId);
      setParticipants(payload.participants);
    });

    socket.on("room:host-changed", ({ hostId: newHostId, hostName }) => {
      hostIdRef.current = newHostId;
      setHostId(newHostId);
      const isNowHost = newHostId === socket.id;
      showToast(isNowHost ? "You are now the Room Host" : `${hostName} is now the Host`);
    });

    socket.on("avatar:look-updated", ({ participantId, lookYaw, lookPitch }) => {
      setParticipants((prev) =>
        prev.map((p) =>
          p.id === participantId ? { ...p, lookYaw, lookPitch } : p
        )
      );
    });

    socket.on("playback:updated", (nextPlayback) => {
      const prevType = playbackRef.current.videoSource.type;
      const prevUrl = playbackRef.current.videoSource.url;
      playbackRef.current = nextPlayback;
      setPlayback(nextPlayback);

      const sourceChanged =
        prevType !== nextPlayback.videoSource.type ||
        prevUrl !== nextPlayback.videoSource.url;

      if (sourceChanged) {
        attachVideoSource(nextPlayback.videoSource);
        if (
          nextPlayback.videoSource.type === "screen-share" &&
          hostIdRef.current !== socket.id
        ) {
          socket.emit("webrtc:request-stream");
        }
      }

      if (nextPlayback.isPlaying && !audioUnlockedRef.current && hostIdRef.current !== socket.id) {
        setNeedsAudioUnlock(true);
      }

      applyDriftCorrection(nextPlayback);
    });

    socket.on("env:updated", (nextEnv) => {
      setEnvironment(nextEnv);
    });

    socket.on("chat:message", (msg) => {
      setMessages((prev) => {
        const next = [...prev, msg];
        return next.length > SYNC_CONFIG.MAX_CHAT_HISTORY
          ? next.slice(next.length - SYNC_CONFIG.MAX_CHAT_HISTORY)
          : next;
      });
      if (msg.kind === "chat" && msg.senderId !== socket.id && !isChatOpenRef.current) {
        setUnreadCount((c) => c + 1);
      }
    });

    socket.on("reaction:burst", (event) => {
      setReactions((prev) => [...prev.slice(-24), event]);
    });

    // WebRTC signaling events
    socket.on("webrtc:viewer-requested", ({ viewerId }) => {
      if (hostIdRef.current === socket.id && webrtc.getLocalStream()) {
        void webrtc.offerStreamToViewer(viewerId);
      }
    });

    socket.on("webrtc:offer", ({ fromId, sdp }) => {
      void webrtc.handleOffer(fromId, sdp);
    });

    socket.on("webrtc:answer", ({ fromId, sdp }) => {
      void webrtc.handleAnswer(fromId, sdp);
    });

    socket.on("webrtc:ice-candidate", ({ fromId, candidate }) => {
      void webrtc.handleIceCandidate(fromId, candidate);
    });

    socket.on("webrtc:stream-stopped", () => {
      webrtc.closeViewerPeer();
      const video = videoRef.current;
      if (video && video.srcObject) {
        video.srcObject = null;
        video.load();
      }
      showToast("Host stopped screen sharing");
    });

    const pingInterval = setInterval(() => {
      if (socket.connected) runClockCalibration(false);
    }, SYNC_CONFIG.PING_INTERVAL_MS);

    return () => {
      clearInterval(pingInterval);
      webrtc.destroy();
      webrtcRef.current = null;
      socket.emit("room:leave");
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [
    enabled,
    profile,
    roomCode,
    attachVideoSource,
    applyDriftCorrection,
    safePlay,
    showToast,
  ]);

  // Host 3-second heartbeat broadcast + Guest 1-second continuous drift check
  useEffect(() => {
    if (!connected) return;

    const hostHeartbeat = setInterval(() => {
      const amHost =
        Boolean(socketIdRef.current) && hostIdRef.current === socketIdRef.current;
      if (amHost && playbackRef.current.videoSource.type !== "none") {
        emitHostPlayback();
      }
    }, SYNC_CONFIG.HEARTBEAT_INTERVAL_MS);

    const guestMonitor = setInterval(() => {
      const amHost =
        Boolean(socketIdRef.current) && hostIdRef.current === socketIdRef.current;
      if (
        !amHost &&
        (playbackRef.current.videoSource.type === "mp4" ||
          playbackRef.current.videoSource.type === "hls")
      ) {
        applyDriftCorrection(playbackRef.current);
      }
    }, 1000);

    return () => {
      clearInterval(hostHeartbeat);
      clearInterval(guestMonitor);
    };
  }, [connected, emitHostPlayback, applyDriftCorrection]);

  // Garbage-collect expired floating 3D emoji reactions
  useEffect(() => {
    if (reactions.length === 0) return;
    const cleanup = setInterval(() => {
      const cutoff = Date.now() - 4200;
      setReactions((prev) => prev.filter((r) => r.createdAt >= cutoff));
    }, 800);
    return () => clearInterval(cleanup);
  }, [reactions.length]);

  // Actions
  const unlockAudio = useCallback(async () => {
    audioUnlockedRef.current = true;
    const video = videoRef.current;
    setNeedsAudioUnlock(false);
    if (!video) return;
    video.muted = false;
    video.volume = volume;
    setIsMuted(false);

    if (
      playbackRef.current.isPlaying ||
      playbackRef.current.videoSource.type === "screen-share"
    ) {
      await safePlay(video);
      if (hostIdRef.current !== socketIdRef.current) {
        applyDriftCorrection(playbackRef.current);
      }
    }
  }, [volume, safePlay, applyDriftCorrection]);

  const selectSeat = useCallback(
    (seatId: string) => {
      socketRef.current?.emit("seat:select", { seatId }, (res) => {
        if (res && !res.ok && res.error) {
          showToast(res.error);
        }
      });
    },
    [showToast]
  );

  const emitLook = useCallback((lookYaw: number, lookPitch: number) => {
    const now = performance.now();
    if (now - lastLookSentRef.current < 100) return; // 10 Hz throttle
    lastLookSentRef.current = now;
    socketRef.current?.emit("avatar:look", { lookYaw, lookPitch });
  }, []);

  const sendChat = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    socketRef.current?.emit("chat:send", { text: trimmed });
  }, []);

  const sendReaction = useCallback((emoji: ReactionEmoji) => {
    socketRef.current?.emit("reaction:send", { emoji });
  }, []);

  const updateEnvironment = useCallback((patch: Partial<EnvironmentState>) => {
    if (!socketIdRef.current || hostIdRef.current !== socketIdRef.current) return;
    // Optimistic host update for buttery slider responsiveness
    setEnvironment((prev) => ({ ...prev, ...patch }));
    socketRef.current?.emit("env:update", patch);
  }, []);

  const hostPlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video || playbackRef.current.videoSource.type === "none") return;
    audioUnlockedRef.current = true;
    setNeedsAudioUnlock(false);
    await safePlay(video);
    emitHostPlayback({ isPlaying: true, currentTime: video.currentTime || 0 });
  }, [safePlay, emitHostPlayback]);

  const hostPause = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    emitHostPlayback({ isPlaying: false, currentTime: video.currentTime || 0 });
  }, [emitHostPlayback]);

  const hostSeek = useCallback(
    (timeSec: number) => {
      const video = videoRef.current;
      if (!video || playbackRef.current.videoSource.type === "screen-share") return;
      const clamped = Number.isFinite(video.duration) && video.duration > 0
        ? clamp(timeSec, 0, video.duration)
        : Math.max(0, timeSec);
      video.currentTime = clamped;
      setLocalCurrentTime(clamped);
      emitHostPlayback({ currentTime: clamped, isPlaying: !video.paused });
    },
    [emitHostPlayback]
  );

  const hostLoadUrl = useCallback(
    (rawUrl: string, title?: string) => {
      const cleaned = rawUrl.trim();
      if (!isValidHttpUrl(cleaned)) {
        setMediaError("Please enter a valid http:// or https:// video URL.");
        return;
      }

      // Stop any active screen share first
      if (isScreenSharing) {
        webrtcRef.current?.destroy();
        setIsScreenSharing(false);
        socketRef.current?.emit("webrtc:stream-stopped");
      }

      const source: VideoSource = {
        url: cleaned,
        type: detectVideoSourceType(cleaned),
        title:
          title?.trim() ||
          cleaned.split("/").pop()?.split("?")[0]?.replace(/\.[^.]+$/, "") ||
          "Cinema Stream",
      };

      audioUnlockedRef.current = true;
      setNeedsAudioUnlock(false);
      attachVideoSource(source);

      const video = videoRef.current;
      if (video) {
        video.muted = isMuted;
        void safePlay(video);
      }

      emitHostPlayback({
        videoSource: source,
        currentTime: 0,
        isPlaying: true,
      });
    },
    [attachVideoSource, emitHostPlayback, isMuted, isScreenSharing, safePlay]
  );

  const hostStartScreenShare = useCallback(async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError("Screen sharing is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30, max: 60 } },
        audio: true,
      });

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }

      video.removeAttribute("src");
      video.srcObject = stream;
      video.muted = true; // Avoid audio feedback loop on host's own device
      setIsMuted(true);
      setMediaError(null);
      setIsScreenSharing(true);

      await safePlay(video);

      const webrtc = webrtcRef.current;
      if (webrtc) {
        webrtc.setLocalStream(stream);
        for (const p of participantsRef.current) {
          if (p.id !== socketIdRef.current) {
            void webrtc.offerStreamToViewer(p.id);
          }
        }
      }

      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => {
          webrtcRef.current?.setLocalStream(null);
          setIsScreenSharing(false);
          socketRef.current?.emit("webrtc:stream-stopped");
          attachVideoSource({ url: "", type: "none" });
          emitHostPlayback({
            videoSource: { url: "", type: "none" },
            currentTime: 0,
            isPlaying: false,
          });
        };
      }

      const source: VideoSource = {
        url: "",
        type: "screen-share",
        title: `${profile?.name ?? "Host"}'s Screen`,
      };
      emitHostPlayback({ videoSource: source, currentTime: 0, isPlaying: true });
      showToast("Screen sharing started for all viewers");
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name !== "NotAllowedError" && name !== "AbortError") {
        setMediaError("Unable to start screen share.");
      }
    }
  }, [attachVideoSource, emitHostPlayback, profile?.name, safePlay, showToast]);

  const hostStopScreenShare = useCallback(() => {
    const webrtc = webrtcRef.current;
    const localStream = webrtc?.getLocalStream();
    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
      webrtc?.setLocalStream(null);
    }
    setIsScreenSharing(false);
    socketRef.current?.emit("webrtc:stream-stopped");
    attachVideoSource({ url: "", type: "none" });
    emitHostPlayback({
      videoSource: { url: "", type: "none" },
      currentTime: 0,
      isPlaying: false,
    });
  }, [attachVideoSource, emitHostPlayback]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted) {
      audioUnlockedRef.current = true;
      setNeedsAudioUnlock(false);
    }
  }, []);

  const setVolume = useCallback((nextVolume: number) => {
    const v = clamp(nextVolume, 0, 1);
    setVolumeState(v);
    const video = videoRef.current;
    if (video) {
      video.volume = v;
      if (v > 0 && video.muted && !isScreenSharing) {
        video.muted = false;
        setIsMuted(false);
        audioUnlockedRef.current = true;
        setNeedsAudioUnlock(false);
      }
    }
  }, [isScreenSharing]);

  const leaveRoom = useCallback(() => {
    webrtcRef.current?.destroy();
    socketRef.current?.emit("room:leave");
    socketRef.current?.disconnect();
  }, []);

  const isHost = Boolean(socketId && hostId && socketId === hostId);
  const me = participants.find((p) => p.id === socketId) ?? null;

  return {
    connected,
    joining,
    joinError,
    socketId,
    roomCode,
    hostId,
    isHost,
    participants,
    me,
    environment,
    playback,
    messages,
    unreadCount,
    reactions,
    videoElement,
    localCurrentTime,
    duration,
    isLocalPlaying,
    isMuted,
    volume,
    needsAudioUnlock,
    mediaError,
    isScreenSharing,
    diagnostics,
    toastMessage,
    clearToast,
    clearUnread,
    unlockAudio,
    selectSeat,
    emitLook,
    sendChat,
    sendReaction,
    updateEnvironment,
    hostPlay,
    hostPause,
    hostSeek,
    hostLoadUrl,
    hostStartScreenShare,
    hostStopScreenShare,
    toggleMute,
    setVolume,
    leaveRoom,
  };
}
