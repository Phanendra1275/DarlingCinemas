"use client";

import { useState } from "react";
import {
  Link2,
  MonitorUp,
  Pause,
  Play,
  Radio,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { REACTION_EMOJIS, SAMPLE_VIDEOS } from "@/lib/constants";
import type { PlaybackState, ReactionEmoji, SyncDiagnostics } from "@/lib/types";

interface PlaybackBarProps {
  isHost: boolean;
  playback: PlaybackState;
  localCurrentTime: number;
  duration: number;
  isLocalPlaying: boolean;
  isMuted: boolean;
  volume: number;
  isScreenSharing: boolean;
  mediaError: string | null;
  diagnostics: SyncDiagnostics;
  onPlay: () => void;
  onPause: () => void;
  onSeek: (timeSec: number) => void;
  onLoadUrl: (url: string, title?: string) => void;
  onStartScreenShare: () => void;
  onStopScreenShare: () => void;
  onToggleMute: () => void;
  onVolumeChange: (val: number) => void;
  onSendReaction: (emoji: ReactionEmoji) => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const whole = Math.floor(sec);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function PlaybackBar({
  isHost,
  playback,
  localCurrentTime,
  duration,
  isLocalPlaying,
  isMuted,
  volume,
  isScreenSharing,
  mediaError,
  diagnostics,
  onPlay,
  onPause,
  onSeek,
  onLoadUrl,
  onStartScreenShare,
  onStopScreenShare,
  onToggleMute,
  onVolumeChange,
  onSendReaction,
}: PlaybackBarProps) {
  const [urlPopoverOpen, setUrlPopoverOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");
  const [titleDraft, setTitleDraft] = useState("");

  const hasMedia = playback.videoSource.type !== "none";
  const isLiveShare = playback.videoSource.type === "screen-share";
  const activePlaying = isHost ? isLocalPlaying : playback.isPlaying;

  const handleLoadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlDraft.trim()) return;
    onLoadUrl(urlDraft.trim(), titleDraft.trim() || undefined);
    setUrlPopoverOpen(false);
    setUrlDraft("");
    setTitleDraft("");
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex flex-col items-center gap-2 px-4">
      {/* Error banner */}
      {mediaError && (
        <div className="pointer-events-auto max-w-2xl rounded-xl border border-rose-500/35 bg-neutral-950/90 px-4 py-2 text-xs text-rose-200 shadow-lg backdrop-blur-md">
          {mediaError}
        </div>
      )}

      {/* Host Load Video URL Popover */}
      {isHost && urlPopoverOpen && (
        <div className="pointer-events-auto w-full max-w-xl rounded-3xl border border-white/15 bg-neutral-950/92 p-5 text-white shadow-2xl shadow-black/70 backdrop-blur-xl">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Load Video URL</h3>
              <p className="text-[11px] text-white/50">
                Direct .mp4 / .webm or adaptive HLS (.m3u8) stream with CORS enabled
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUrlPopoverOpen(false)}
              className="rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleLoadSubmit} className="space-y-2.5">
            <input
              autoFocus
              type="url"
              required
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="https://example.com/movie.mp4 or stream.m3u8"
              className="w-full rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-2.5 text-xs text-white placeholder-white/35 outline-none focus:border-amber-400/60"
            />
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={80}
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                placeholder="Optional display title"
                className="min-w-0 flex-1 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-2 text-xs text-white placeholder-white/35 outline-none focus:border-amber-400/60"
              />
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-semibold text-neutral-950 transition hover:brightness-110"
              >
                Load &amp; Play
              </button>
            </div>
          </form>

          <div className="mt-4">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-white/45">
              Quick Demo Streams (Public CORS-Friendly)
            </div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {SAMPLE_VIDEOS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => {
                    onLoadUrl(sample.url, sample.title);
                    setUrlPopoverOpen(false);
                  }}
                  className="flex flex-col items-start rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left transition hover:border-amber-400/40 hover:bg-white/[0.08]"
                >
                  <span className="line-clamp-1 text-xs font-medium text-white">
                    {sample.title}
                  </span>
                  <span className="mt-0.5 text-[10px] text-amber-300/80">
                    {sample.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main bottom glassmorphism dock */}
      <div className="pointer-events-auto flex w-full max-w-5xl flex-wrap items-center gap-3 rounded-2xl border border-white/12 bg-neutral-950/78 px-4 py-2.5 text-white shadow-2xl shadow-black/60 backdrop-blur-xl sm:flex-nowrap">
        {/* Play / Pause */}
        {isHost ? (
          <button
            type="button"
            disabled={!hasMedia || isLiveShare}
            onClick={activePlaying ? onPause : onPlay}
            aria-label={activePlaying ? "Pause video" : "Play video"}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 text-neutral-950 shadow transition hover:brightness-110 disabled:opacity-40"
          >
            {activePlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5 fill-current" />
            )}
          </button>
        ) : (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white/75">
            {isLiveShare ? (
              <Radio className="h-4 w-4 animate-pulse text-rose-400" />
            ) : activePlaying ? (
              <Play className="h-4 w-4 text-emerald-300" />
            ) : (
              <Pause className="h-4 w-4 text-white/50" />
            )}
          </div>
        )}

        {/* Timeline / source title */}
        <div className="flex min-w-[160px] flex-1 flex-col gap-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate font-medium text-white/90">
              {hasMedia
                ? playback.videoSource.title || playback.videoSource.url
                : "No feature loaded yet"}
            </span>
            {isLiveShare ? (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
                Live Screen
              </span>
            ) : hasMedia ? (
              <span className="shrink-0 font-mono text-[10px] text-white/55">
                {formatTime(localCurrentTime)} / {formatTime(duration)}
              </span>
            ) : null}
          </div>

          {!isLiveShare && (
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              disabled={!isHost || !hasMedia || duration <= 0}
              value={Math.min(localCurrentTime, duration || 1)}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="Seek timeline"
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-400 disabled:cursor-default disabled:opacity-50"
            />
          )}
        </div>

        {/* Guest drift correction pill */}
        {!isHost && hasMedia && !isLiveShare && (
          <div
            title={`Drift: ${diagnostics.driftMs}ms | Rate: ${diagnostics.appliedRate}x | RTT: ${diagnostics.rttMs}ms`}
            className="hidden shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-white/70 md:flex"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                diagnostics.status === "synced"
                  ? "bg-emerald-400"
                  : diagnostics.status === "adjusting" ||
                      diagnostics.status === "seeking"
                    ? "bg-amber-400"
                    : "bg-cyan-400"
              }`}
            />
            {diagnostics.status === "adjusting"
              ? `${diagnostics.appliedRate.toFixed(2)}×`
              : diagnostics.status === "seeking"
                ? "Syncing"
                : diagnostics.status === "buffering"
                  ? "Buffering"
                  : `${diagnostics.driftMs > 0 ? "+" : ""}${diagnostics.driftMs}ms`}
          </div>
        )}

        {/* Host source actions */}
        {isHost && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setUrlPopoverOpen((o) => !o)}
              className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-3 py-2 text-xs font-medium text-white transition hover:bg-white/15"
            >
              <Link2 className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden sm:inline">Load URL</span>
            </button>

            {isScreenSharing ? (
              <button
                type="button"
                onClick={onStopScreenShare}
                className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/30"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span className="hidden sm:inline">Stop Share</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartScreenShare}
                className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-3 py-2 text-xs font-medium text-white transition hover:bg-white/15"
              >
                <MonitorUp className="h-3.5 w-3.5 text-cyan-300" />
                <span className="hidden sm:inline">Share Screen</span>
              </button>
            )}
          </div>
        )}

        {/* Volume */}
        <div className="flex shrink-0 items-center gap-1.5 border-l border-white/10 pl-3">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? "Unmute" : "Mute"}
            className="rounded-lg p-1.5 text-white/75 transition hover:bg-white/10 hover:text-white"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="h-4 w-4 text-rose-300" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={isMuted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Volume"
            className="hidden h-1 w-16 cursor-pointer appearance-none rounded-full bg-white/15 accent-white sm:block"
          />
        </div>

        {/* Floating Emoji Reactions */}
        <div className="hidden shrink-0 items-center gap-1 border-l border-white/10 pl-3 lg:flex">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onSendReaction(emoji)}
              title={`Send ${emoji}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-base transition hover:scale-125 hover:bg-white/10 active:scale-95"
            >
              {emoji}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
