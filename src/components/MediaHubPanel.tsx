"use client";

import React, { useState } from "react";
import {
  Upload,
  Link2,
  MonitorUp,
  Film,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Repeat,
  Armchair,
  Focus,
  Clock,
  Maximize2,
} from "lucide-react";
import { SwipeSheet } from "./SwipeSheet";
import type { ScreenFitMode } from "../../app/theatre";

export interface RecentMediaItem {
  id: string;
  label: string;
  kind: "file" | "url" | "stream";
  url?: string;
}

function formatTime(v: number) {
  if (!Number.isFinite(v) || v < 0) return "0:00";
  const s = Math.floor(v);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export interface MediaHubPanelProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  hasMedia: boolean;
  isPlaying: boolean;
  progress: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playbackRate: number;
  isLooping: boolean;
  status: "idle" | "loading" | "ready" | "error";
  error: string;
  zoom: boolean;
  isSeated: boolean;
  screenFitMode: ScreenFitMode;
  recent: RecentMediaItem[];
  onPickFile: () => void;
  onDropFile: (file: File) => void;
  onLoadUrl: (url: string) => void;
  onStartScreenShare: () => void;
  onTogglePlay: () => void;
  onSeek: (val: number) => void;
  onToggleMute: () => void;
  onChangeVolume: (val: number) => void;
  onChangeRate: (val: number) => void;
  onToggleLoop: () => void;
  onToggleZoom: () => void;
  onToggleScreenFit: () => void;
  onOpenSeats: () => void;
}

export function MediaHubPanel({
  isOpen,
  onClose,
  title,
  hasMedia,
  isPlaying,
  progress,
  duration,
  volume,
  isMuted,
  playbackRate,
  isLooping,
  status,
  error,
  zoom,
  isSeated,
  screenFitMode,
  recent,
  onPickFile,
  onDropFile,
  onLoadUrl,
  onStartScreenShare,
  onTogglePlay,
  onSeek,
  onToggleMute,
  onChangeVolume,
  onChangeRate,
  onToggleLoop,
  onToggleZoom,
  onToggleScreenFit,
  onOpenSeats,
}: MediaHubPanelProps) {
  const [tab, setTab] = useState<"upload" | "link" | "share">("upload");
  const [urlInput, setUrlInput] = useState("");
  const [dragOver, setDragOver] = useState(false);

  return (
    <SwipeSheet
      isOpen={isOpen}
      onClose={onClose}
      eyebrow="Media Hub"
      title="Now on Q-Luxon LED"
      subtitle="Local playback stays privately on your device."
    >
      {hasMedia && (
        <div className="ed-card">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: "rgba(59,158,255,0.14)",
                border: "1px solid rgba(124,196,255,0.28)",
                color: "#7cc4ff",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Film size={17} />
            </span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: "#f4f6fa",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {title}
              </div>
              <div style={{ fontSize: 11, color: "rgba(218,226,240,0.5)", fontVariantNumeric: "tabular-nums" }}>
                {formatTime(progress)} / {formatTime(duration)}
              </div>
            </div>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              style={{
                width: 40,
                height: 40,
                borderRadius: "50%",
                background: "#f4f6fa",
                color: "#06090f",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {isPlaying ? <Pause size={17} /> : <Play size={17} style={{ marginLeft: 2 }} />}
            </button>
          </div>

          <input
            type="range"
            className="ed-slider"
            aria-label="Playback position"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(progress, duration || 1)}
            onChange={(e) => onSeek(Number(e.target.value))}
          />

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginTop: 12,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              className="ed-chip-btn"
              style={{ height: 34, padding: "0 10px" }}
              onClick={onToggleMute}
              aria-label={isMuted ? "Unmute" : "Mute"}
            >
              {isMuted || volume === 0 ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
            <input
              type="range"
              className="ed-slider"
              aria-label="Volume"
              style={{ width: 90, flex: "0 1 90px" }}
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
            />

            <select
              aria-label="Playback speed"
              value={playbackRate}
              onChange={(e) => onChangeRate(Number(e.target.value))}
              style={{
                height: 34,
                padding: "0 8px",
                borderRadius: 10,
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.12)",
                color: "#f4f6fa",
                fontSize: 12,
                outline: "none",
              }}
            >
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((v) => (
                <option key={v} value={v} style={{ background: "#0b0e14" }}>
                  {v === 1 ? "1×" : `${v}×`}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`ed-chip-btn ${isLooping ? "is-active" : ""}`}
              style={{ height: 34, padding: "0 10px", fontSize: 11.5 }}
              aria-pressed={isLooping}
              onClick={onToggleLoop}
            >
              <Repeat size={13} />
              <span>Loop</span>
            </button>

            <button
              type="button"
              className={`ed-chip-btn ${screenFitMode === "fill" ? "is-active" : ""}`}
              style={{ height: 34, padding: "0 10px", fontSize: 11.5 }}
              aria-pressed={screenFitMode === "fill"}
              onClick={onToggleScreenFit}
            >
              <Maximize2 size={13} />
              <span>{screenFitMode === "fill" ? "Fill" : "Fit"}</span>
            </button>

            {isSeated && (
              <button
                type="button"
                className={`ed-chip-btn ${zoom ? "is-active" : ""}`}
                style={{ height: 34, padding: "0 10px", fontSize: 11.5 }}
                aria-pressed={zoom}
                onClick={onToggleZoom}
              >
                <Focus size={13} />
                <span>Zoom</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="ed-tabs" role="tablist" aria-label="Media source">
        <button type="button" role="tab" aria-selected={tab === "upload"} className={tab === "upload" ? "is-active" : ""} onClick={() => setTab("upload")}>
          Upload
        </button>
        <button type="button" role="tab" aria-selected={tab === "link"} className={tab === "link" ? "is-active" : ""} onClick={() => setTab("link")}>
          Stream URL
        </button>
        <button type="button" role="tab" aria-selected={tab === "share"} className={tab === "share" ? "is-active" : ""} onClick={() => setTab("share")}>
          Screen
        </button>
      </div>

      {tab === "upload" && (
        <div
          className="ed-dropzone"
          style={dragOver ? { borderColor: "#7cc4ff", background: "rgba(59,158,255,0.14)" } : undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files[0]) onDropFile(e.dataTransfer.files[0]);
          }}
        >
          <Upload size={22} color="#7cc4ff" />
          <div style={{ fontFamily: "var(--ed-font-display)", fontSize: 16, fontWeight: 600 }}>
            Drop a video file here
          </div>
          <div style={{ fontSize: 12, color: "rgba(218,226,240,0.58)" }}>
            MP4, WebM, or browser-supported MOV. Never uploaded.
          </div>
          <button
            type="button"
            className="ed-btn-primary"
            style={{ width: "auto", minWidth: 180, marginTop: 6, height: 42 }}
            disabled={status === "loading"}
            onClick={onPickFile}
          >
            {status === "loading" ? "Preparing…" : hasMedia ? "Change Video" : "Choose Video"}
          </button>
        </div>
      )}

      {tab === "link" && (
        <div className="ed-card">
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, color: "#7cc4ff" }}>
            <Link2 size={16} />
            <strong style={{ color: "#f4f6fa", fontSize: 13.5 }}>Stream from a direct link</strong>
          </div>
          <p style={{ fontSize: 12, color: "rgba(218,226,240,0.6)", margin: "0 0 12px", lineHeight: 1.5 }}>
            Paste a CORS-enabled MP4/WebM link or a public Google Drive share link.
          </p>
          <label className="ed-field">
            <span className="ed-field-label">Video URL</span>
            <input
              type="url"
              className="ed-input"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/film.mp4"
            />
          </label>
          <button
            type="button"
            className="ed-btn-accent"
            style={{ width: "100%" }}
            disabled={status === "loading" || !urlInput.trim()}
            onClick={() => onLoadUrl(urlInput.trim())}
          >
            {status === "loading" ? "Loading Stream…" : "Play on IMAX Screen"}
          </button>
        </div>
      )}

      {tab === "share" && (
        <div className="ed-card" style={{ textAlign: "center", padding: "24px 18px" }}>
          <MonitorUp size={24} color="#7cc4ff" style={{ margin: "0 auto 10px" }} />
          <div style={{ fontFamily: "var(--ed-font-display)", fontSize: 16, fontWeight: 600, marginBottom: 6 }}>
            Cast a tab or window
          </div>
          <p style={{ fontSize: 12, color: "rgba(218,226,240,0.6)", margin: "0 0 16px", lineHeight: 1.5 }}>
            Share any browser tab directly onto the IMAX screen and stream it to your watch party.
          </p>
          <button
            type="button"
            className="ed-btn-accent"
            style={{ width: "100%" }}
            onClick={onStartScreenShare}
          >
            Start Screen Share
          </button>
          <div style={{ fontSize: 11, color: "rgba(186,198,218,0.45)", marginTop: 10 }}>
            Best supported on desktop Chromium, Firefox, and Safari.
          </div>
        </div>
      )}

      {status === "error" && error && (
        <div
          role="alert"
          style={{
            marginTop: 12,
            padding: "10px 12px",
            borderRadius: 12,
            background: "rgba(248,113,113,0.12)",
            border: "1px solid rgba(248,113,113,0.3)",
            color: "#fca5a5",
            fontSize: 12,
            lineHeight: 1.45,
          }}
        >
          {error}
        </div>
      )}

      {recent.length > 0 && (
        <>
          <div className="ed-section-label">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Clock size={12} /> Session History
            </span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {recent.map((item) => (
              <button
                key={item.id}
                type="button"
                className="ed-history-item"
                disabled={!item.url}
                onClick={() => item.url && onLoadUrl(item.url)}
              >
                <Film size={14} color="#7cc4ff" style={{ flexShrink: 0 }} />
                <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12.5 }}>
                  {item.label}
                </span>
                <span style={{ fontSize: 10, color: "rgba(186,198,218,0.48)", textTransform: "uppercase" }}>
                  {item.kind}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      <button
        type="button"
        className="ed-btn-secondary"
        style={{ width: "100%", marginTop: 18 }}
        onClick={onOpenSeats}
      >
        <Armchair size={15} />
        <span>Choose a Seat</span>
      </button>
    </SwipeSheet>
  );
}
