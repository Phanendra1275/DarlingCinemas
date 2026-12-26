"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Loader2 } from "lucide-react";
import { useSocketSync } from "@/hooks/useSocketSync";
import { loadStoredProfile, saveStoredProfile } from "@/lib/profile";
import type { UserProfile } from "@/lib/types";
import { RoomJoinModal } from "./RoomJoinModal";
import { TheatreHUD } from "./TheatreHUD";

// Disable SSR for WebGL Three.js canvas
const TheatreScene = dynamic(
  () =>
    import("@/components/canvas/TheatreScene").then((mod) => mod.TheatreScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#06060a] text-white/70">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-amber-400" />
          <span className="text-xs uppercase tracking-[0.2em] text-white/50">
            Initializing 3D Auditorium…
          </span>
        </div>
      </div>
    ),
  }
);

interface TheatreRoomClientProps {
  roomCode: string;
}

export function TheatreRoomClient({ roomCode }: TheatreRoomClientProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileChecked, setProfileChecked] = useState(false);
  const [viewMode, setViewMode] = useState<"seat" | "overview">("seat");
  const [resetCameraSignal, setResetCameraSignal] = useState(0);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [localToast, setLocalToast] = useState<string | null>(null);

  useEffect(() => {
    setProfile(loadStoredProfile());
    setProfileChecked(true);
  }, []);

  const sync = useSocketSync({
    roomCode,
    profile,
    enabled: profileChecked && Boolean(profile) && roomCode.length === 6,
    isChatOpen,
  });

  const handleProfileSubmit = useCallback((nextProfile: UserProfile) => {
    saveStoredProfile(nextProfile);
    setProfile(nextProfile);
  }, []);

  const handleSelectSeat = useCallback(
    (seatId: string) => {
      sync.selectSeat(seatId);
      setViewMode("seat");
    },
    [sync]
  );

  const handleSeatClickBlocked = useCallback(
    (seatId: string, occupantName: string) => {
      setLocalToast(`Seat ${seatId} is occupied by ${occupantName}.`);
    },
    []
  );

  useEffect(() => {
    if (!localToast) return;
    const t = setTimeout(() => setLocalToast(null), 3000);
    return () => clearTimeout(t);
  }, [localToast]);

  // Invalid room code format
  if (roomCode.length !== 6) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#06060a] p-6 text-center text-white">
        <AlertCircle className="mb-3 h-10 w-10 text-rose-400" />
        <h1 className="text-xl font-bold">Invalid Room Code</h1>
        <p className="mt-2 max-w-sm text-sm text-white/60">
          Theatre room codes must be 6 uppercase letters or numbers.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-sm font-medium transition hover:bg-white/20"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Lobby
        </Link>
      </div>
    );
  }

  // Prompt direct-link visitors for name & avatar color before joining room
  if (profileChecked && !profile) {
    return (
      <div className="h-screen w-screen bg-[#06060a]">
        <RoomJoinModal roomCode={roomCode} onSubmit={handleProfileSubmit} />
      </div>
    );
  }

  // Room missing or closed on sync server
  if (sync.joinError) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#06060a] p-6 text-center text-white">
        <AlertCircle className="mb-3 h-10 w-10 text-amber-400" />
        <h1 className="text-xl font-bold">Room Unavailable</h1>
        <p className="mt-2 max-w-md text-sm text-white/65">{sync.joinError}</p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 px-6 py-2.5 text-sm font-semibold text-neutral-950 transition hover:brightness-110"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to Lobby
        </Link>
      </div>
    );
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black">
      {/* Full-viewport 3D Virtual Cinema */}
      <TheatreScene
        roomCode={roomCode}
        environment={sync.environment}
        videoElement={sync.videoElement}
        sourceType={sync.playback.videoSource.type}
        isPlaying={sync.isHost ? sync.isLocalPlaying : sync.playback.isPlaying}
        participants={sync.participants}
        myId={sync.socketId}
        mySeatId={sync.me?.seatId ?? null}
        reactions={sync.reactions}
        viewMode={viewMode}
        resetCameraSignal={resetCameraSignal}
        onSelectSeat={handleSelectSeat}
        onSeatClickBlocked={handleSeatClickBlocked}
        onLookChange={sync.emitLook}
      />

      {/* Glassmorphism HUD Overlay */}
      <TheatreHUD
        connected={sync.connected}
        roomCode={roomCode}
        isHost={sync.isHost}
        participants={sync.participants}
        me={sync.me}
        environment={sync.environment}
        playback={sync.playback}
        messages={sync.messages}
        unreadCount={sync.unreadCount}
        localCurrentTime={sync.localCurrentTime}
        duration={sync.duration}
        isLocalPlaying={sync.isLocalPlaying}
        isMuted={sync.isMuted}
        volume={sync.volume}
        needsAudioUnlock={sync.needsAudioUnlock}
        isScreenSharing={sync.isScreenSharing}
        mediaError={sync.mediaError}
        diagnostics={sync.diagnostics}
        toastMessage={localToast ?? sync.toastMessage}
        viewMode={viewMode}
        isControlsOpen={isControlsOpen}
        isChatOpen={isChatOpen}
        onToggleControls={() => setIsControlsOpen((v) => !v)}
        onToggleChat={() =>
          setIsChatOpen((v) => {
            if (!v) sync.clearUnread();
            return !v;
          })
        }
        onToggleViewMode={() =>
          setViewMode((mode) => (mode === "seat" ? "overview" : "seat"))
        }
        onResetCamera={() => setResetCameraSignal((n) => n + 1)}
        onUnlockAudio={() => {
          void sync.unlockAudio();
        }}
        onEnvironmentChange={sync.updateEnvironment}
        onSendMessage={sync.sendChat}
        onSendReaction={sync.sendReaction}
        onPlay={() => {
          void sync.hostPlay();
        }}
        onPause={sync.hostPause}
        onSeek={sync.hostSeek}
        onLoadUrl={sync.hostLoadUrl}
        onStartScreenShare={() => {
          void sync.hostStartScreenShare();
        }}
        onStopScreenShare={sync.hostStopScreenShare}
        onToggleMute={sync.toggleMute}
        onVolumeChange={sync.setVolume}
        onClearToast={() => {
          setLocalToast(null);
          sync.clearToast();
        }}
      />
    </main>
  );
}
