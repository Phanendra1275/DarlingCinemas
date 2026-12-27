"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { ArrowRight, Armchair, Bell, UserRound, Users, X } from "lucide-react";
import Theatre, { defaultCamera, REFERENCE_GEOMETRY_VIEW, type CameraSettings, type LightingPreset } from "./theatre";
import { useLocalVideo } from "../hooks/use-local-video";
import { useMobile } from "../hooks/use-mobile";
import { useAutoHide } from "../hooks/use-auto-hide";
import { MobileJoystick } from "../components/mobile-joystick";
import { sessionManager } from "../lib/auth/sessionManager";
import { darlingStorage } from "../lib/storage/darlingStorage";
import { partyService } from "../src/services/partyService";
import { CinemaMultiplayer } from "../src/cinema/CinemaMultiplayer";
import { CinemaStreamManager } from "../src/cinema/CinemaStreamManager";
import { WatchPartyDrawer } from "../src/components/WatchPartyDrawer";
import { TheatreChatHud } from "../src/components/TheatreChatHud";
import { CommandDock } from "../src/components/CommandDock";
import { MediaHubPanel, type RecentMediaItem } from "../src/components/MediaHubPanel";
import { SeatPickerPanel } from "../src/components/SeatPickerPanel";
import { SettingsPanel } from "../src/components/SettingsPanel";
import { ProfilePanel, JACKET_OPTIONS } from "../src/components/ProfilePanel";
import { ReactionOverlay, type FloatingReaction } from "../src/components/ReactionOverlay";
import type { RoomMember, RoomSeats } from "../src/types/party";

type Panel = "player" | "profile" | "seats" | "settings" | "party" | null;
type QualityMode = "Performance" | "Adaptive" | "Ultra";

function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <img
      src="/logo.png"
      alt="Eternal Draft Studios"
      width={size}
      height={size}
      className="ed-logo-img"
      draggable={false}
    />
  );
}

export default function Home() {
  const media = useLocalVideo();
  const { isTouch } = useMobile();

  const [appState, setAppState] = useState<"LANDING" | "EXPLORING">("LANDING");
  const [showJoinInput, setShowJoinInput] = useState(false);
  const [partyJoinCode, setPartyJoinCode] = useState("");

  const [seat, setSeat] = useState<string | null>(null);
  const [nearby, setNearby] = useState<string | null>(null);
  const [hoverSeat, setHoverSeat] = useState<{ id: string; x: number; y: number } | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [walk, setWalk] = useState(0);
  const [reset, setReset] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [fps, setFps] = useState<number | null>(null);
  const [quality, setQuality] = useState<QualityMode>("Adaptive");
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>("Auto");
  const [showProjectorBeam, setShowProjectorBeam] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [highRefresh, setHighRefresh] = useState(false);

  const [name, setName] = useState("Guest");
  const [jacket, setJacket] = useState<string>(JACKET_OPTIONS[0][1]);
  const [gender, setGender] = useState<"Male" | "Female">("Male");

  const [route, setRoute] = useState<{ id: string; request: number } | null>(null);
  const [service, setService] = useState(0);
  const [serviceState, setServiceState] = useState("");
  const [notice, setNotice] = useState("");
  const [dev, setDev] = useState(false);
  const [camera, setCamera] = useState<CameraSettings>(defaultCamera);

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatUnread, setChatUnread] = useState(0);
  const [activePartyCode, setActivePartyCode] = useState<string | null>(() => partyService.getActiveRoom());
  const [isHost, setIsHost] = useState<boolean>(() => partyService.getIsHost());
  const [roomSeats, setRoomSeats] = useState<RoomSeats>({});
  const [roomMembers, setRoomMembers] = useState<Record<string, RoomMember>>({});

  const [recentMedia, setRecentMedia] = useState<RecentMediaItem[]>([]);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [localReaction, setLocalReaction] = useState<{ emoji: string; id: string } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const moveRef = useRef({ x: 0, y: 0, magnitude: 0 });
  const multiplayerRef = useRef<CinemaMultiplayer | null>(null);
  const streamManagerRef = useRef<CinemaStreamManager | null>(null);
  const mediaRef = useRef(media);
  useEffect(() => {
    mediaRef.current = media;
  }, [media]);

  const { showHUD, beginInteraction, endInteraction } = useAutoHide(media.isPlaying, Boolean(seat));

  // Hydrate saved preferences, profile, and ?room= invite param once on mount
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setDev(process.env.NODE_ENV !== "production" && new URLSearchParams(location.search).has("debug"));
      const prefs = darlingStorage.loadPreferences();
      if (prefs) {
        if (prefs.quality) setQuality(prefs.quality);
        if (prefs.reducedMotion !== undefined) setReduced(prefs.reducedMotion);
        if (prefs.highRefresh !== undefined) setHighRefresh(prefs.highRefresh);
        if (prefs.lightingPreset) setLightingPreset(prefs.lightingPreset);
        if (prefs.projectorBeam !== undefined) setShowProjectorBeam(prefs.projectorBeam);
      }
      const saved = sessionManager.restoreSession();
      if (saved) {
        if (saved.name) setName(saved.name);
        if (saved.gender === "Male" || saved.gender === "Female") setGender(saved.gender);
        if (saved.jacket) setJacket(saved.jacket);
      }
      const urlParams = new URLSearchParams(window.location.search);
      const roomParam = urlParams.get("room");
      const partyParam = urlParams.get("party");
      const foundCode = (roomParam || (partyParam && partyParam !== "1" ? partyParam : null))?.trim().toUpperCase();
      if (foundCode) {
        setPartyJoinCode(foundCode);
        setShowJoinInput(true);
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  // Sync active party room & host state
  useEffect(() => {
    const unsub = partyService.onRoomChange((code) => {
      setActivePartyCode(code);
      setIsHost(partyService.getIsHost());
      if (!code) {
        setRoomSeats({});
        setRoomMembers({});
      }
    });
    return () => unsub();
  }, []);

  // WebRTC Cinema Stream Manager
  useEffect(() => {
    streamManagerRef.current = new CinemaStreamManager({
      onRemoteStream: (stream, streamTitle) => {
        mediaRef.current.loadStream(stream, streamTitle || "Host IMAX Stream");
        setNotice("Connected to host live video stream");
      },
      onToast: (msg) => setNotice(msg),
    });
    return () => {
      streamManagerRef.current?.destroy();
      streamManagerRef.current = null;
    };
  }, []);

  // Host playback sync events
  useEffect(() => {
    if (!media.videoElement) return;
    const v = media.videoElement;
    streamManagerRef.current?.setLocalVideoElement(v);
    const syncHostPlayback = () => {
      if (partyService.getIsHost() && partyService.getActiveRoom()) {
        partyService.updatePlayback({
          playing: !v.paused && !v.ended,
          time: v.currentTime || 0,
          rate: v.playbackRate || 1.0,
        });
      }
    };
    v.addEventListener("play", syncHostPlayback);
    v.addEventListener("pause", syncHostPlayback);
    v.addEventListener("seeked", syncHostPlayback);
    v.addEventListener("ratechange", syncHostPlayback);
    return () => {
      v.removeEventListener("play", syncHostPlayback);
      v.removeEventListener("pause", syncHostPlayback);
      v.removeEventListener("seeked", syncHostPlayback);
      v.removeEventListener("ratechange", syncHostPlayback);
    };
  }, [media.videoElement]);

  // Subscribe to room metadata, occupancy, playback, and media
  useEffect(() => {
    if (!activePartyCode) return;
    const unsub = partyService.subscribeToRoom({
      onMeta: (meta) => setIsHost(meta.hostId === partyService.getUid()),
      onMembers: (members) => {
        setRoomMembers(members || {});
        streamManagerRef.current?.onMembersChanged(members);
      },
      onSeats: (s) => setRoomSeats(s || {}),
      onPlayback: (playback) => {
        if (!partyService.getIsHost() && mediaRef.current.videoElement) {
          const v = mediaRef.current.videoElement;
          if (playback.playing && v.paused) {
            v.play().catch(() => {
              const va = v as HTMLVideoElement & { _autoMuted?: boolean; _autoplayBlocked?: boolean };
              va._autoplayBlocked = true;
              v.muted = true;
              va._autoMuted = true;
              v.play().then(() => {
                va._autoplayBlocked = false;
              }).catch(() => {});
            });
          } else if (!playback.playing && !v.paused) {
            v.pause();
          }
          if (!(v.srcObject instanceof MediaStream) && Number.isFinite(playback.time)) {
            const elapsed = playback.playing ? ((Date.now() - playback.updatedAt) / 1000) * (playback.rate || 1.0) : 0;
            const expected = playback.time + elapsed;
            if (Math.abs(v.currentTime - expected) > 1.8) {
              try {
                v.currentTime = expected;
              } catch {}
            }
          }
        }
      },
      onMedia: (roomMedia) => {
        if (roomMedia?.streamUrl && !partyService.getIsHost()) {
          if (mediaRef.current.filename !== roomMedia.streamUrl) {
            mediaRef.current.loadUrl(roomMedia.streamUrl);
          }
        }
        if (roomMedia && !roomMedia.streamUrl && roomMedia.title && !partyService.getIsHost()) {
          setNotice(`Now showing: "${roomMedia.title}"`);
        }
      },
    });
    if (partyService.getIsHost()) streamManagerRef.current?.checkAndBroadcastLocalVideo();
    else streamManagerRef.current?.requestStreamFromHost();
    return () => unsub();
  }, [activePartyCode]);

  // Auto-dismiss toasts
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 3600);
    return () => clearTimeout(id);
  }, [notice]);

  // Keep HUD awake while a panel is open
  useEffect(() => {
    if (panel || isChatOpen) beginInteraction();
    else endInteraction();
  }, [panel, isChatOpen, beginInteraction, endInteraction]);

  const occupiedSeats = useMemo(() => {
    const uid = partyService.getUid();
    const map: Record<string, { name: string; isMe: boolean; color: string }> = {};
    for (const [sid, occUid] of Object.entries(roomSeats)) {
      if (!occUid) continue;
      const member = roomMembers[occUid];
      map[sid] = {
        name: member?.name || "Guest",
        isMe: occUid === uid,
        color: member?.color || "#cfd6e0",
      };
    }
    return map;
  }, [roomSeats, roomMembers]);

  const persistPrefs = useCallback(
    (next: Partial<{ quality: QualityMode; reducedMotion: boolean; highRefresh: boolean; lightingPreset: LightingPreset; projectorBeam: boolean }>) => {
      darlingStorage.savePreferences({
        quality: next.quality ?? quality,
        reducedMotion: next.reducedMotion ?? reduced,
        highRefresh: next.highRefresh ?? highRefresh,
        lightingPreset: next.lightingPreset ?? lightingPreset,
        projectorBeam: next.projectorBeam ?? showProjectorBeam,
      });
    },
    [quality, reduced, highRefresh, lightingPreset, showProjectorBeam]
  );

  const ensureLocalProfile = useCallback(
    (displayName: string) => {
      const cleanName = displayName.trim() || "Guest";
      const existing = darlingStorage.loadProfile();
      if (existing) {
        existing.name = cleanName;
        existing.gender = gender;
        existing.avatarType = gender;
        existing.jacket = jacket;
        existing.lastSeenAt = new Date().toISOString();
        darlingStorage.saveProfile(existing);
        return existing;
      }
      const created = sessionManager.createSession(cleanName, gender);
      created.jacket = jacket;
      darlingStorage.saveProfile(created);
      return created;
    },
    [gender, jacket]
  );

  const enterTheatre = useCallback(
    async (joinCode?: string) => {
      const cleanName = name.trim() || "Guest";
      setName(cleanName);
      const profile = ensureLocalProfile(cleanName);
      setAppState("EXPLORING");
      setWalk((v) => v + 1);

      const code = joinCode?.trim().toUpperCase();
      if (code && code.length === 6) {
        const res = await partyService.joinRoom(code, {
          name: profile.name,
          color: profile.jacket || jacket,
          gender: profile.gender,
        });
        if (res.success) {
          setActivePartyCode(code);
          setNotice(`Joined screening room ${code}`);
        } else {
          setNotice(res.error || "Could not join room.");
        }
      }
    },
    [name, ensureLocalProfile, jacket]
  );

  const closePanel = useCallback(() => setPanel(null), []);

  const resetView = useCallback(() => {
    setSeat(null);
    setRoute(null);
    setReset((v) => v + 1);
    setPanel(null);
  }, []);

  const stand = useCallback(async () => {
    if (seat) await partyService.releaseSeat(seat);
    setSeat(null);
    setZoom(false);
    setRoute(null);
  }, [seat]);

  const handleSelectSeat = useCallback(
    async (seatId: string) => {
      if (partyService.getActiveRoom()) {
        const res = await partyService.claimSeat(seatId);
        if (!res.success) {
          setNotice(res.reason || `Seat ${seatId} is already occupied.`);
          return;
        }
      }
      if (seat && seat !== seatId) await partyService.releaseSeat(seat);
      setSeat(null);
      setRoute({ id: seatId, request: Date.now() });
      setPanel(null);
    },
    [seat]
  );

  const fullscreen = useCallback(() => {
    const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
    const el = document.querySelector(".ed-app") as (Element & { webkitRequestFullscreen?: () => Promise<void> }) | null;
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      if (d.exitFullscreen) void d.exitFullscreen();
      else if (d.webkitExitFullscreen) void d.webkitExitFullscreen();
    } else if (el?.requestFullscreen) {
      void el.requestFullscreen().catch(() => setNotice("Fullscreen is unavailable in this browser."));
    } else if (el?.webkitRequestFullscreen) {
      void el.webkitRequestFullscreen();
    } else {
      setNotice("Fullscreen is unavailable in this browser.");
    }
  }, []);

  const loadFile = useCallback(
    (file: File) => {
      media.loadFile(file);
      const cleanTitle = file.name.replace(/\.[^.]+$/, "");
      setRecentMedia((prev) => [
        { id: `file-${Date.now()}`, label: cleanTitle, kind: "file" },
        ...prev.filter((i) => i.label !== cleanTitle).slice(0, 5),
      ]);
      if (partyService.getIsHost()) {
        partyService.updateMedia({ id: `movie-${Date.now()}`, title: cleanTitle, kind: "file" });
        setTimeout(() => streamManagerRef.current?.checkAndBroadcastLocalVideo(), 350);
      }
      setNotice(`Loaded "${cleanTitle}"`);
    },
    [media]
  );

  const loadUrl = useCallback(
    (url: string) => {
      media.loadUrl(url);
      const label = url.split("/").pop()?.replace(/\.[^.]+$/, "") || "Web Stream";
      setRecentMedia((prev) => [
        { id: `url-${Date.now()}`, label, kind: "url", url },
        ...prev.filter((i) => i.url !== url).slice(0, 5),
      ]);
      if (partyService.getIsHost()) {
        partyService.updateMedia({ id: `url-${Date.now()}`, title: label, kind: "stream", streamUrl: url });
      }
    },
    [media]
  );

  const startScreenShare = useCallback(async () => {
    await media.startScreenShare();
    if (partyService.getIsHost()) {
      partyService.updateMedia({ id: `screen-${Date.now()}`, title: "Host Screen Share", kind: "stream" });
      setTimeout(() => streamManagerRef.current?.checkAndBroadcastLocalVideo(), 350);
    }
  }, [media]);

  const handleTogglePlay = useCallback(() => {
    if (media.filename) {
      const willPlay = Boolean(media.videoElement?.paused);
      media.togglePlay();
      if (partyService.getIsHost()) {
        partyService.updatePlayback({
          playing: willPlay,
          time: media.videoElement?.currentTime || media.progress || 0,
          rate: media.playbackRate || 1.0,
        });
      }
    } else {
      setPanel("player");
    }
  }, [media]);

  const handleSeek = useCallback(
    (val: number) => {
      media.seek(val);
      if (partyService.getIsHost()) {
        partyService.updatePlayback({ playing: media.isPlaying, time: val, rate: media.playbackRate || 1.0 });
      }
    },
    [media]
  );

  const triggerReaction = useCallback((emoji: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const offsetX = Math.floor(Math.random() * 52);
    setFloatingReactions((prev) => [...prev.slice(-10), { id, emoji, offsetX }]);
    setLocalReaction({ emoji, id });
    if (partyService.getActiveRoom()) {
      void partyService.sendChatMessage(emoji).catch(() => {});
    }
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2700);
  }, []);

  const cycleLighting = useCallback(() => {
    const order: LightingPreset[] = ["Auto", "Lights On", "Dim", "Movie Dark"];
    const next = order[(order.indexOf(lightingPreset) + 1) % order.length];
    setLightingPreset(next);
    persistPrefs({ lightingPreset: next });
    setNotice(`Lighting: ${next}`);
  }, [lightingPreset, persistPrefs]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isChatOpen) setIsChatOpen(false);
        else closePanel();
        return;
      }
      if (appState !== "EXPLORING") return;
      if ((e.target as HTMLElement).closest("input,textarea,select,button") || panel) return;
      const k = e.key.toLowerCase();
      if (k === "e") {
        e.preventDefault();
        if (seat) void stand();
        else if (nearby) void handleSelectSeat(nearby);
      } else if (k === " ") {
        e.preventDefault();
        handleTogglePlay();
      } else if (k === "f") {
        fullscreen();
      } else if (k === "m") {
        media.toggleMute();
      } else if (k === "l") {
        cycleLighting();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [appState, panel, isChatOpen, seat, nearby, stand, handleSelectSeat, handleTogglePlay, fullscreen, media, cycleLighting, closePanel]);

  const title = media.filename?.replace(/\.[^.]+$/, "") || "Eternal Draft Screening";
  const showJoystick = appState === "EXPLORING" && !seat && (isTouch || dev) && !panel && !isChatOpen;
  const chromeVisible = appState === "EXPLORING" && (!seat || showHUD || Boolean(panel) || isChatOpen);
  const hoverOcc = hoverSeat ? occupiedSeats[hoverSeat.id] : undefined;

  return (
    <main className="ed-app">
      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime,.mov"
        className="ed-file-input"
        aria-label="Choose video file"
        onChange={(e) => {
          if (e.target.files?.[0]) loadFile(e.target.files[0]);
          e.currentTarget.value = "";
        }}
      />

      {/* Full-bleed Live 3D IMAX Auditorium */}
      <section className="ed-stage">
        <Theatre
          seat={seat}
          video={media.videoElement}
          onSeat={(id) => {
            setSeat(id);
            setRoute(null);
          }}
          onNearbySeat={setNearby}
          onHoverSeat={setHoverSeat}
          onFps={setFps}
          moveRef={moveRef}
          isTouch={isTouch}
          isLanding={appState === "LANDING"}
          lightingPreset={lightingPreset}
          showProjectorBeam={showProjectorBeam}
          occupiedSeats={occupiedSeats}
          localReaction={localReaction}
          walk={walk}
          reset={reset}
          zoom={zoom}
          jacket={jacket}
          name={name}
          gender={gender}
          lite={quality === "Performance"}
          quality={quality}
          blocked={appState !== "EXPLORING" || Boolean(panel) || isChatOpen}
          cameraSettings={camera}
          reducedMotion={reduced}
          highRefresh={highRefresh}
          destination={route}
          onRouteCancel={() => setRoute(null)}
          service={service}
          onServiceState={setServiceState}
          partyCode={activePartyCode}
          isHost={isHost}
          onToast={setNotice}
          onTriggerWalkToSeat={(seatId) => void handleSelectSeat(seatId)}
          cinemaMultiplayerRef={multiplayerRef}
        />
      </section>

      {/* Live 3D Seat Hover Tooltip (desktop) */}
      {appState === "EXPLORING" && hoverSeat && !panel && !isChatOpen && (
        <div
          className="ed-seat-tooltip"
          style={{ left: hoverSeat.x, top: hoverSeat.y }}
          aria-hidden="true"
        >
          <strong>{hoverSeat.id}</strong>
          <span>
            {hoverOcc
              ? hoverOcc.isMe
                ? "Your seat"
                : `Occupied · ${hoverOcc.name}`
              : "Available · Click to sit"}
          </span>
        </div>
      )}

      {/* Floating Emoji Reaction Stream */}
      {appState === "EXPLORING" && <ReactionOverlay reactions={floatingReactions} />}

      {/* Minimal Floating Top Bar */}
      {appState === "EXPLORING" && (
        <header
          className={`ed-topbar ${!chromeVisible ? "is-hidden" : ""}`}
          data-ui-control
          onPointerEnter={beginInteraction}
          onPointerLeave={endInteraction}
        >
          <button
            type="button"
            className="ed-brand-pill"
            onClick={resetView}
            aria-label="Eternal Draft Studios — reset view"
          >
            <span className="ed-brand-mark">
              <BrandMark />
            </span>
            <span className="ed-brand-text">
              <span className="ed-brand-title">ETERNAL DRAFT</span>
              <span className="ed-brand-sub">Studios · IMAX</span>
            </span>
          </button>

          <div className="ed-topbar-right">
            <button
              type="button"
              className={`ed-chip-btn ${activePartyCode ? "is-active" : ""}`}
              onClick={() => setPanel("party")}
            >
              <span className={`ed-live-dot ${isHost && activePartyCode ? "is-host" : ""}`} style={{ opacity: activePartyCode ? 1 : 0.45 }} />
              <Users size={14} className="ed-hide-mobile" />
              <span>{activePartyCode ? activePartyCode : "Watch Party"}</span>
            </button>

            <button
              type="button"
              className="ed-avatar-chip"
              onClick={() => setPanel("profile")}
              aria-label="Customize avatar"
              title={name}
            >
              {(name || "G").charAt(0).toUpperCase()}
            </button>
          </div>
        </header>
      )}

      {/* Subtle Context Status Pill */}
      {chromeVisible && (seat || route || (serviceState && serviceState !== "Complete")) && (
        <div className="ed-status-pill ed-glass" aria-live="polite">
          {serviceState && serviceState !== "Complete" ? (
            <strong>{serviceState}</strong>
          ) : route ? (
            <>Walking to <strong>Seat {route.id}</strong></>
          ) : (
            <>Seated in <strong>{seat}</strong> · {lightingPreset}</>
          )}
        </div>
      )}

      {/* Context Action Pill (Sit nearby / Cancel walk / Stand + Service) */}
      {chromeVisible && !panel && !isChatOpen && (seat || route || nearby) && (
        <div
          className={`ed-context-pill ${!showJoystick ? "is-centered-mobile" : ""}`}
          data-ui-control
        >
          {seat ? (
            <>
              <button
                type="button"
                className="ed-context-action"
                disabled={Boolean(serviceState && serviceState !== "Complete")}
                onClick={() => setService((v) => v + 1)}
              >
                <Bell size={14} />
                <span>Service</span>
              </button>
              <button type="button" className="ed-context-action is-primary" onClick={() => void stand()}>
                <UserRound size={14} />
                <span>Stand</span>
              </button>
            </>
          ) : route ? (
            <button type="button" className="ed-context-action" onClick={() => setRoute(null)}>
              <X size={14} />
              <span>Cancel Walk</span>
            </button>
          ) : nearby ? (
            <button type="button" className="ed-context-action is-primary" onClick={() => void handleSelectSeat(nearby)}>
              <Armchair size={14} />
              <span>Sit {nearby}</span>
            </button>
          ) : null}
        </div>
      )}

      {/* Desktop Keyboard Hints */}
      {appState === "EXPLORING" && chromeVisible && !isTouch && !panel && !isChatOpen && (
        <div className="ed-keys-hint" aria-hidden="true">
          {seat ? (
            <>
              <kbd>E</kbd> Stand <kbd>Space</kbd> Play <kbd>L</kbd> Lights
            </>
          ) : (
            <>
              <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Walk · Drag look · Click seat
            </>
          )}
        </div>
      )}

      {/* Mobile Thumbstick */}
      {showJoystick && <MobileJoystick moveRef={moveRef} />}

      {/* Unified Bottom Command Dock */}
      {appState === "EXPLORING" && (
        <CommandDock
          visible={chromeVisible}
          hasMedia={Boolean(media.filename)}
          title={title}
          isPlaying={media.isPlaying}
          progress={media.progress}
          duration={media.duration}
          seat={seat}
          activePartyCode={activePartyCode}
          isHost={isHost}
          isChatOpen={isChatOpen}
          chatUnread={chatUnread}
          activePanel={panel}
          lightingPreset={lightingPreset}
          onTogglePlay={handleTogglePlay}
          onSeek={handleSeek}
          onOpenPanel={(next) => setPanel((curr) => (curr === next ? null : next))}
          onToggleChat={() => setIsChatOpen((v) => !v)}
          onReaction={triggerReaction}
          onChangeLighting={(preset) => {
            setLightingPreset(preset);
            persistPrefs({ lightingPreset: preset });
            setNotice(`Lighting set to ${preset}`);
          }}
          onPointerEnter={beginInteraction}
          onPointerLeave={endInteraction}
        />
      )}

      {/* Tap to wake hint when seated & watching */}
      {appState === "EXPLORING" && seat && !chromeVisible && (
        <span className="ed-tap-wake">
          {isTouch ? "Tap anywhere for controls" : "Move mouse or tap for controls · E to stand"}
        </span>
      )}

      {/* Live Screening Chat HUD */}
      {appState === "EXPLORING" && (
        <TheatreChatHud
          isOpen={isChatOpen}
          onToggle={() => setIsChatOpen((v) => !v)}
          onToast={setNotice}
          activeRoomCode={activePartyCode}
          onUnreadChange={setChatUnread}
          onReaction={triggerReaction}
        />
      )}

      {/* Toast Notification */}
      {notice && (
        <div className="ed-toast" role="status">
          <span>{notice}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice("")}
            style={{ display: "inline-flex", opacity: 0.7 }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Swipeable Inspector Panels */}
      <MediaHubPanel
        isOpen={panel === "player"}
        onClose={closePanel}
        title={title}
        hasMedia={Boolean(media.filename)}
        isPlaying={media.isPlaying}
        progress={media.progress}
        duration={media.duration}
        volume={media.volume}
        isMuted={media.isMuted}
        playbackRate={media.playbackRate}
        isLooping={media.isLooping}
        status={media.status}
        error={media.error}
        zoom={zoom}
        isSeated={Boolean(seat)}
        recent={recentMedia}
        onPickFile={() => inputRef.current?.click()}
        onDropFile={loadFile}
        onLoadUrl={loadUrl}
        onStartScreenShare={() => void startScreenShare()}
        onTogglePlay={handleTogglePlay}
        onSeek={handleSeek}
        onToggleMute={media.toggleMute}
        onChangeVolume={media.changeVolume}
        onChangeRate={media.changePlaybackRate}
        onToggleLoop={media.toggleLoop}
        onToggleZoom={() => setZoom((z) => !z)}
        onOpenSeats={() => setPanel("seats")}
      />

      <SeatPickerPanel
        isOpen={panel === "seats"}
        onClose={closePanel}
        currentSeat={seat}
        occupiedSeats={occupiedSeats}
        onSelectSeat={(seatId) => void handleSelectSeat(seatId)}
      />

      <SettingsPanel
        isOpen={panel === "settings"}
        onClose={closePanel}
        lightingPreset={lightingPreset}
        onChangeLighting={(preset) => {
          setLightingPreset(preset);
          persistPrefs({ lightingPreset: preset });
        }}
        quality={quality}
        onChangeQuality={(q) => {
          setQuality(q);
          persistPrefs({ quality: q });
        }}
        fps={fps}
        highRefresh={highRefresh}
        onToggleHighRefresh={(v) => {
          setHighRefresh(v);
          persistPrefs({ highRefresh: v });
        }}
        reducedMotion={reduced}
        onToggleReducedMotion={(v) => {
          setReduced(v);
          persistPrefs({ reducedMotion: v });
        }}
        showProjectorBeam={showProjectorBeam}
        onToggleProjectorBeam={(v) => {
          setShowProjectorBeam(v);
          persistPrefs({ projectorBeam: v });
        }}
        volume={media.volume}
        isMuted={media.isMuted}
        onToggleMute={media.toggleMute}
        onChangeVolume={media.changeVolume}
        onFullscreen={fullscreen}
        onResetView={resetView}
        onOpenProfile={() => setPanel("profile")}
      />

      <ProfilePanel
        isOpen={panel === "profile"}
        onClose={closePanel}
        name={name}
        onChangeName={setName}
        gender={gender}
        onChangeGender={setGender}
        jacket={jacket}
        onChangeJacket={setJacket}
        onSave={() => {
          ensureLocalProfile(name);
          setNotice("Avatar preferences saved.");
          closePanel();
        }}
        onResetProfile={() => {
          sessionManager.deleteLocalProfile();
          setName("Guest");
          setJacket(JACKET_OPTIONS[0][1]);
          setGender("Male");
          setNotice("Local profile cleared.");
          closePanel();
        }}
      />

      <WatchPartyDrawer
        isOpen={panel === "party"}
        onClose={closePanel}
        currentMediaTitle={title}
        userName={name}
        userColor={jacket}
        gender={gender}
        currentSeat={seat}
        onSelectSeat={(seatId) => void handleSelectSeat(seatId)}
        onOpenChat={() => {
          setIsChatOpen(true);
          closePanel();
        }}
        onChangeMovie={() => setPanel("player")}
        onToast={setNotice}
        onRoomChange={(code) => {
          setActivePartyCode(code);
          const host = partyService.getIsHost();
          setIsHost(host);
          if (host) setTimeout(() => streamManagerRef.current?.checkAndBroadcastLocalVideo(), 300);
          else setTimeout(() => streamManagerRef.current?.requestStreamFromHost(), 300);
        }}
      />

      {/* Debug Panel (?debug) */}
      {dev && (
        <details className="ed-debug">
          <summary>Camera Tuning</summary>
          <button type="button" onClick={() => { void stand(); setRoute({ id: "CANTEEN", request: Date.now() }); }}>
            Walk to Lounge
          </button>
          <button type="button" onClick={() => setCamera(REFERENCE_GEOMETRY_VIEW)}>
            Reference Camera
          </button>
          {Object.entries(camera).map(([key, value]) => (
            <label key={key}>
              {key}
              <input
                type="number"
                step={key === "sensitivity" ? ".001" : ".1"}
                value={value}
                onChange={(e) => setCamera({ ...camera, [key]: Number(e.target.value) })}
              />
            </label>
          ))}
        </details>
      )}

      {/* Frictionless Live-3D Landing Overlay */}
      {appState === "LANDING" && (
        <div className="ed-landing" data-ui-control>
          <div className="ed-landing-top">
            <span className="ed-landing-spec">1.90 : 1 &nbsp;·&nbsp; IMAX LASER &nbsp;·&nbsp; SPATIAL AUDIO</span>
          </div>

          <div className="ed-landing-card">
            <img
              src="/logo.png"
              alt="Eternal Draft Studios"
              className="ed-landing-logo-badge"
              draggable={false}
            />
            <span className="ed-landing-eyebrow">Private Screening Room</span>
            <h1 className="ed-landing-title">ETERNAL DRAFT</h1>
            <p className="ed-landing-sub">STUDIOS</p>

            <div className="ed-landing-name-row">
              <label htmlFor="ed-guest-name">DISPLAY NAME</label>
              <input
                id="ed-guest-name"
                type="text"
                maxLength={24}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void enterTheatre();
                }}
                placeholder="Guest"
              />
            </div>

            <div className="ed-landing-actions">
              <button
                type="button"
                className="ed-btn-primary"
                onClick={() => void enterTheatre()}
              >
                <span>Enter Theatre</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="ed-btn-secondary"
                onClick={() => setShowJoinInput((v) => !v)}
              >
                <Users size={15} />
                <span>Join Room</span>
              </button>
            </div>

            {showJoinInput && (
              <form
                className="ed-landing-join-box"
                onSubmit={(e) => {
                  e.preventDefault();
                  void enterTheatre(partyJoinCode);
                }}
              >
                <input
                  type="text"
                  maxLength={6}
                  value={partyJoinCode}
                  onChange={(e) => setPartyJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                  placeholder="6-CHAR CODE"
                  aria-label="Room code"
                />
                <button
                  type="submit"
                  className="ed-btn-accent"
                  disabled={partyJoinCode.length !== 6}
                  style={{ height: 44 }}
                >
                  Join
                </button>
              </form>
            )}

            <div className="ed-landing-footnote">
              Instant guest entry · Local private playback · No account required
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
