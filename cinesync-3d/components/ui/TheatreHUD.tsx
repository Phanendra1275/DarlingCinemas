"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Armchair,
  Check,
  Clapperboard,
  Copy,
  Crosshair,
  Eye,
  MessageSquare,
  SlidersHorizontal,
} from "lucide-react";
import type {
  EnvironmentState,
  Participant,
  PlaybackState,
  ReactionEmoji,
  SyncDiagnostics,
} from "@/lib/types";
import { AutoplayOverlay } from "./AutoplayOverlay";
import { ChatDrawer } from "./ChatDrawer";
import { PlaybackBar } from "./PlaybackBar";
import { TheatreControls } from "./TheatreControls";

interface TheatreHUDProps {
  connected: boolean;
  roomCode: string;
  isHost: boolean;
  participants: Participant[];
  me: Participant | null;
  environment: EnvironmentState;
  playback: PlaybackState;
  messages: Parameters<typeof ChatDrawer>[0]["messages"];
  unreadCount: number;
  localCurrentTime: number;
  duration: number;
  isLocalPlaying: boolean;
  isMuted: boolean;
  volume: number;
  needsAudioUnlock: boolean;
  isScreenSharing: boolean;
  mediaError: string | null;
  diagnostics: SyncDiagnostics;
  toastMessage: string | null;
  viewMode: "seat" | "overview";
  isControlsOpen: boolean;
  isChatOpen: boolean;
  onToggleControls: () => void;
  onToggleChat: () => void;
  onToggleViewMode: () => void;
  onResetCamera: () => void;
  onUnlockAudio: () => void;
  onEnvironmentChange: (patch: Partial<EnvironmentState>) => void;
  onSendMessage: (text: string) => void;
  onSendReaction: (emoji: ReactionEmoji) => void;
  onPlay: () => void;
  onPause: () => void;
  onSeek: (timeSec: number) => void;
  onLoadUrl: (url: string, title?: string) => void;
  onStartScreenShare: () => void;
  onStopScreenShare: () => void;
  onToggleMute: () => void;
  onVolumeChange: (v: number) => void;
  onClearToast: () => void;
}

export function TheatreHUD(props: TheatreHUDProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyInvite = async () => {
    try {
      const shareUrl = `${window.location.origin}/room/${props.roomCode}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in non-secure context; ignore quietly
    }
  };

  return (
    <>
      {/* Top Floating Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-4 z-30 flex items-center justify-between gap-2 px-4 sm:px-5">
        {/* Left: Back to Lobby + Room Code + Controls Toggle */}
        <div className="pointer-events-auto flex items-center gap-2">
          <Link
            href="/"
            className="flex h-10 items-center gap-2 rounded-2xl border border-white/12 bg-neutral-950/75 px-3 text-sm font-semibold text-white shadow-lg backdrop-blur-xl transition hover:bg-neutral-900/90"
          >
            <Clapperboard className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">
              CineSync <span className="text-amber-400">3D</span>
            </span>
          </Link>

          <button
            type="button"
            onClick={handleCopyInvite}
            title="Copy invite link"
            className="flex h-10 items-center gap-2 rounded-2xl border border-white/12 bg-neutral-950/75 px-3.5 text-xs text-white shadow-lg backdrop-blur-xl transition hover:border-amber-400/40 hover:bg-neutral-900/90"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                props.connected
                  ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                  : "animate-pulse bg-amber-400"
              }`}
            />
            <span className="font-mono text-xs font-bold tracking-[0.16em] text-amber-200">
              {props.roomCode}
            </span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-white/45" />
            )}
          </button>

          <button
            type="button"
            onClick={props.onToggleControls}
            aria-expanded={props.isControlsOpen}
            className={`flex h-10 items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-medium shadow-lg backdrop-blur-xl transition ${
              props.isControlsOpen
                ? "border-amber-400/60 bg-amber-400/20 text-amber-100"
                : "border-white/12 bg-neutral-950/75 text-white/85 hover:bg-neutral-900/90"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Theatre Controls</span>
          </button>
        </div>

        {/* Center subtle hint (desktop only when both panels closed) */}
        <div className="hidden rounded-full border border-white/[0.08] bg-neutral-950/55 px-3.5 py-1.5 text-[11px] text-white/55 backdrop-blur-md xl:block">
          Click an empty seat to move · Drag to look · Double-click to center · Scroll to zoom
        </div>

        {/* Right: Camera POV toggle + Latency + Chat toggle */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden h-10 items-center gap-1.5 rounded-2xl border border-white/12 bg-neutral-950/75 px-3 font-mono text-[11px] text-white/65 shadow-lg backdrop-blur-xl md:flex">
            <span>{props.diagnostics.rttMs > 0 ? `${props.diagnostics.rttMs}ms` : "—"}</span>
          </div>

          <button
            type="button"
            onClick={props.onToggleViewMode}
            title={props.viewMode === "seat" ? "Switch to Hall Overview" : "Return to Seat POV"}
            className="flex h-10 items-center gap-1.5 rounded-2xl border border-white/12 bg-neutral-950/75 px-3 text-xs font-medium text-white/85 shadow-lg backdrop-blur-xl transition hover:bg-neutral-900/90"
          >
            {props.viewMode === "seat" ? (
              <>
                <Eye className="h-3.5 w-3.5 text-cyan-300" />
                <span className="hidden sm:inline">Hall View</span>
              </>
            ) : (
              <>
                <Armchair className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden sm:inline">
                  Seat {props.me?.seatId ?? "POV"}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={props.onResetCamera}
            title="Re-center view on screen"
            aria-label="Re-center view"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/12 bg-neutral-950/75 text-white/80 shadow-lg backdrop-blur-xl transition hover:bg-neutral-900/90 hover:text-white"
          >
            <Crosshair className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={props.onToggleChat}
            aria-expanded={props.isChatOpen}
            className={`relative flex h-10 items-center gap-1.5 rounded-2xl border px-3.5 text-xs font-medium shadow-lg backdrop-blur-xl transition ${
              props.isChatOpen
                ? "border-cyan-400/60 bg-cyan-400/20 text-cyan-100"
                : "border-white/12 bg-neutral-950/75 text-white/85 hover:bg-neutral-900/90"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Chat</span>
            <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold">
              {props.participants.length}
            </span>
            {props.unreadCount > 0 && !props.isChatOpen && (
              <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow">
                {props.unreadCount > 9 ? "9+" : props.unreadCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Transient toast notification */}
      {props.toastMessage && (
        <button
          type="button"
          onClick={props.onClearToast}
          className="fixed top-20 left-1/2 z-40 -translate-x-1/2 rounded-full border border-white/15 bg-neutral-950/88 px-4 py-2 text-xs font-medium text-white shadow-xl backdrop-blur-md transition hover:bg-neutral-900"
        >
          {props.toastMessage}
        </button>
      )}

      {/* Collapsible Host Environment Controls Panel */}
      <TheatreControls
        open={props.isControlsOpen}
        isHost={props.isHost}
        environment={props.environment}
        onClose={props.onToggleControls}
        onChange={props.onEnvironmentChange}
      />

      {/* Collapsible Glassmorphism Chat & Spatial Presence Drawer */}
      <ChatDrawer
        open={props.isChatOpen}
        messages={props.messages}
        participants={props.participants}
        myId={props.me?.id ?? null}
        onClose={props.onToggleChat}
        onSendMessage={props.onSendMessage}
        onSendReaction={props.onSendReaction}
      />

      {/* Bottom Playback Sync & Reactions Bar */}
      <PlaybackBar
        isHost={props.isHost}
        playback={props.playback}
        localCurrentTime={props.localCurrentTime}
        duration={props.duration}
        isLocalPlaying={props.isLocalPlaying}
        isMuted={props.isMuted}
        volume={props.volume}
        isScreenSharing={props.isScreenSharing}
        mediaError={props.mediaError}
        diagnostics={props.diagnostics}
        onPlay={props.onPlay}
        onPause={props.onPause}
        onSeek={props.onSeek}
        onLoadUrl={props.onLoadUrl}
        onStartScreenShare={props.onStartScreenShare}
        onStopScreenShare={props.onStopScreenShare}
        onToggleMute={props.onToggleMute}
        onVolumeChange={props.onVolumeChange}
        onSendReaction={props.onSendReaction}
      />

      {/* Browser Autoplay Policy Overlay */}
      <AutoplayOverlay
        visible={props.needsAudioUnlock}
        title={props.playback.videoSource.title}
        onUnlock={props.onUnlockAudio}
      />
    </>
  );
}
