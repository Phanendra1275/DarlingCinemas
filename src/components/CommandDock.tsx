"use client";

import React, { useState } from "react";
import {
  Play,
  Pause,
  Armchair,
  Users,
  MessageSquare,
  Smile,
  SunMedium,
  SlidersHorizontal,
  Film,
  Sparkles,
  Moon,
  Lamp,
} from "lucide-react";
import type { LightingPreset } from "../../app/theatre";

const QUICK_REACTIONS = ["🍿", "❤️", "😂", "👏", "😮", "🔥"];
const LIGHTING_OPTIONS: { id: LightingPreset; label: string; icon: React.ReactNode }[] = [
  { id: "Auto", label: "Auto", icon: <Sparkles size={13} /> },
  { id: "Lights On", label: "Lights", icon: <SunMedium size={13} /> },
  { id: "Dim", label: "Dim", icon: <Lamp size={13} /> },
  { id: "Movie Dark", label: "IMAX Dark", icon: <Moon size={13} /> },
];

function formatTime(v: number) {
  if (!Number.isFinite(v) || v < 0) return "0:00";
  const s = Math.floor(v);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export interface CommandDockProps {
  visible: boolean;
  hasMedia: boolean;
  title: string;
  isPlaying: boolean;
  progress: number;
  duration: number;
  seat: string | null;
  activePartyCode: string | null;
  isHost: boolean;
  isChatOpen: boolean;
  chatUnread: number;
  activePanel: string | null;
  lightingPreset: LightingPreset;
  onTogglePlay: () => void;
  onSeek: (val: number) => void;
  onOpenPanel: (panel: "player" | "seats" | "party" | "settings") => void;
  onToggleChat: () => void;
  onReaction: (emoji: string) => void;
  onChangeLighting: (preset: LightingPreset) => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}

export function CommandDock({
  visible,
  hasMedia,
  title,
  isPlaying,
  progress,
  duration,
  seat,
  activePartyCode,
  isHost,
  isChatOpen,
  chatUnread,
  activePanel,
  lightingPreset,
  onTogglePlay,
  onSeek,
  onOpenPanel,
  onToggleChat,
  onReaction,
  onChangeLighting,
  onPointerEnter,
  onPointerLeave,
}: CommandDockProps) {
  const [popover, setPopover] = useState<"react" | "lights" | null>(null);

  const togglePopover = (next: "react" | "lights") => {
    setPopover((curr) => (curr === next ? null : next));
  };

  return (
    <div
      className={`ed-dock-wrap ${!visible ? "is-hidden" : ""}`}
      data-ui-control
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      {popover === "react" && (
        <div className="ed-dock-popover" role="group" aria-label="Quick reactions">
          {QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="ed-popover-emoji"
              aria-label={`React ${emoji}`}
              onClick={() => onReaction(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {popover === "lights" && (
        <div className="ed-dock-popover" role="radiogroup" aria-label="Auditorium lighting">
          {LIGHTING_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={lightingPreset === opt.id}
              className={`ed-popover-seg ${lightingPreset === opt.id ? "is-active" : ""}`}
              onClick={() => {
                onChangeLighting(opt.id);
                setPopover(null);
              }}
            >
              {opt.icon}
              <span>{opt.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Mobile compact media strip shown above dock when a film is loaded */}
      {hasMedia && (
        <button
          type="button"
          className="ed-mobile-now-strip"
          onClick={() => {
            setPopover(null);
            onOpenPanel("player");
          }}
        >
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: "50%",
              background: "rgba(124,196,255,0.16)",
              color: "#7cc4ff",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Film size={13} />
          </span>
          <span
            style={{
              flex: 1,
              minWidth: 0,
              textAlign: "left",
              fontSize: 11.5,
              fontWeight: 600,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              color: "#f4f6fa",
            }}
          >
            {title}
          </span>
          <span
            style={{
              fontSize: 10.5,
              color: "rgba(218,226,240,0.6)",
              fontVariantNumeric: "tabular-nums",
              flexShrink: 0,
            }}
          >
            {formatTime(progress)} / {formatTime(duration)}
          </span>
        </button>
      )}

      <nav className="ed-dock" aria-label="Theatre command dock">
        {hasMedia && (
          <input
            type="range"
            className="ed-dock-progress"
            aria-label="Seek video"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(progress, duration || 1)}
            onChange={(e) => onSeek(Number(e.target.value))}
          />
        )}

        <button
          type="button"
          className="ed-dock-play"
          aria-label={hasMedia ? (isPlaying ? "Pause video" : "Play video") : "Open media hub"}
          onClick={() => {
            setPopover(null);
            if (hasMedia) onTogglePlay();
            else onOpenPanel("player");
          }}
        >
          {hasMedia && isPlaying ? <Pause size={18} /> : <Play size={18} style={{ marginLeft: 2 }} />}
        </button>

        <button
          type="button"
          className="ed-dock-media"
          onClick={() => {
            setPopover(null);
            onOpenPanel("player");
          }}
          title="Open Media Hub"
        >
          <span className="ed-dock-media-title">{hasMedia ? title : "Bring a film"}</span>
          <span className="ed-dock-media-meta">
            {hasMedia ? `${formatTime(progress)} / ${formatTime(duration)}` : "Upload · Link · Share"}
          </span>
        </button>

        <span className="ed-dock-divider" aria-hidden="true" />

        <button
          type="button"
          className={`ed-dock-btn ed-hide-desktop ${activePanel === "player" ? "is-active" : ""}`}
          aria-label="Media Hub"
          title="Media Hub"
          onClick={() => {
            setPopover(null);
            onOpenPanel("player");
          }}
        >
          <Film />
        </button>

        <button
          type="button"
          className={`ed-dock-btn ${activePanel === "seats" ? "is-active" : ""}`}
          aria-label="Choose seat"
          title="Seat Map"
          onClick={() => {
            setPopover(null);
            onOpenPanel("seats");
          }}
        >
          <Armchair />
          {seat && <span className="ed-dock-seat-tag">{seat}</span>}
        </button>

        <button
          type="button"
          className={`ed-dock-btn ${activePanel === "party" ? "is-active" : ""}`}
          aria-label="Watch Party"
          title="Watch Party"
          onClick={() => {
            setPopover(null);
            onOpenPanel("party");
          }}
        >
          <Users />
          {activePartyCode && (
            <span
              className={`ed-live-dot ${isHost ? "is-host" : ""}`}
              style={{ position: "absolute", top: 6, right: 6, width: 6, height: 6 }}
            />
          )}
        </button>

        <button
          type="button"
          className={`ed-dock-btn ${isChatOpen ? "is-active" : ""}`}
          aria-label="Live Chat"
          title="Live Chat"
          onClick={() => {
            setPopover(null);
            onToggleChat();
          }}
        >
          <MessageSquare />
          {chatUnread > 0 && (
            <span className="ed-dock-badge">{chatUnread > 9 ? "9+" : chatUnread}</span>
          )}
        </button>

        <button
          type="button"
          className={`ed-dock-btn ${popover === "react" ? "is-active" : ""}`}
          aria-label="Reactions"
          title="Send Reaction"
          onClick={() => togglePopover("react")}
        >
          <Smile />
        </button>

        <button
          type="button"
          className={`ed-dock-btn ${popover === "lights" ? "is-active" : ""}`}
          aria-label="Lighting ambiance"
          title={`Lighting: ${lightingPreset}`}
          onClick={() => togglePopover("lights")}
        >
          <SunMedium />
        </button>

        <button
          type="button"
          className={`ed-dock-btn ${activePanel === "settings" ? "is-active" : ""}`}
          aria-label="Settings"
          title="Display & Audio Settings"
          onClick={() => {
            setPopover(null);
            onOpenPanel("settings");
          }}
        >
          <SlidersHorizontal />
        </button>
      </nav>
    </div>
  );
}
