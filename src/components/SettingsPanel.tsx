"use client";

import React from "react";
import {
  Sparkles,
  SunMedium,
  Lamp,
  Moon,
  Volume2,
  VolumeX,
  Maximize,
  RefreshCcw,
  UserRound,
} from "lucide-react";
import { SwipeSheet } from "./SwipeSheet";
import type { LightingPreset, DisplayMode, AudioMode } from "../../app/theatre";

type QualityMode = "Performance" | "Adaptive" | "Ultra";

export interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  lightingPreset: LightingPreset;
  onChangeLighting: (preset: LightingPreset) => void;
  displayMode: DisplayMode;
  onChangeDisplayMode: (mode: DisplayMode) => void;
  audioMode: AudioMode;
  onChangeAudioMode: (mode: AudioMode) => void;
  quality: QualityMode;
  onChangeQuality: (q: QualityMode) => void;
  fps: number | null;
  highRefresh: boolean;
  onToggleHighRefresh: (v: boolean) => void;
  reducedMotion: boolean;
  onToggleReducedMotion: (v: boolean) => void;
  volume: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onChangeVolume: (v: number) => void;
  onFullscreen: () => void;
  onResetView: () => void;
  onOpenProfile: () => void;
}

const LIGHT_PRESETS: { id: LightingPreset; title: string; desc: string; icon: React.ReactNode }[] = [
  { id: "Auto", title: "Auto", desc: "Dims smoothly when a film plays.", icon: <Sparkles size={15} /> },
  { id: "Lights On", title: "Lights On", desc: "Bright architectural pre-show.", icon: <SunMedium size={15} /> },
  { id: "Dim", title: "Dim Lounge", desc: "Balanced trailers & aisle glow.", icon: <Lamp size={15} /> },
  { id: "Movie Dark", title: "IMAX Dark", desc: "Pure laser screen dominance.", icon: <Moon size={15} /> },
];

const DISPLAY_MODES: { id: DisplayMode; title: string; desc: string }[] = [
  { id: "Vision HDR", title: "Vision HDR", desc: "Scene-adaptive dynamic HDR & ACES roll-off." },
  { id: "Q-Luxon HDR", title: "Q-Luxon HDR", desc: "True-black MicroLED contrast & HDR punch." },
  { id: "Reference DCI", title: "Reference DCI", desc: "Neutral studio-accurate cinema grade." },
  { id: "Vivid LED", title: "Vivid LED", desc: "High-impact wide-gamut color pop." },
];

const AUDIO_MODES: { id: AudioMode; title: string; desc: string }[] = [
  { id: "Spatial 3D", title: "Spatial 3D", desc: "8-speaker HRTF surround, LFE bass & hall reverb." },
  { id: "Dialogue", title: "Dialogue", desc: "Crisp +5dB vocal clarity with tight acoustics." },
  { id: "Night Mode", title: "Night Mode", desc: "Heavy compression & soft bass for late viewing." },
  { id: "Stereo", title: "Stereo", desc: "Direct unmodified stereo output." },
];

const QUALITY_MODES: { id: QualityMode; desc: string }[] = [
  { id: "Performance", desc: "Smooth battery-friendly rendering." },
  { id: "Adaptive", desc: "Balanced sharpness and frame rate." },
  { id: "Ultra", desc: "High-DPI with soft dynamic shadows." },
];

export function SettingsPanel({
  isOpen,
  onClose,
  lightingPreset,
  onChangeLighting,
  displayMode,
  onChangeDisplayMode,
  audioMode,
  onChangeAudioMode,
  quality,
  onChangeQuality,
  fps,
  highRefresh,
  onToggleHighRefresh,
  reducedMotion,
  onToggleReducedMotion,
  volume,
  isMuted,
  onToggleMute,
  onChangeVolume,
  onFullscreen,
  onResetView,
  onOpenProfile,
}: SettingsPanelProps) {
  return (
    <SwipeSheet
      isOpen={isOpen}
      onClose={onClose}
      eyebrow="Environment"
      title="Lighting & Display"
      subtitle="Tune the auditorium ambiance, sound, and graphics."
    >
      <div className="ed-section-label" style={{ marginTop: 0 }}>
        <span>Auditorium Lighting</span>
      </div>
      <div className="ed-preset-grid" role="radiogroup" aria-label="Lighting preset">
        {LIGHT_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={lightingPreset === p.id}
            className={`ed-preset-card ${lightingPreset === p.id ? "is-active" : ""}`}
            onClick={() => onChangeLighting(p.id)}
          >
            <span style={{ color: lightingPreset === p.id ? "#7cc4ff" : "rgba(218,226,240,0.65)" }}>
              {p.icon}
            </span>
            <strong>{p.title}</strong>
            <span>{p.desc}</span>
          </button>
        ))}
      </div>

      <div className="ed-section-label">
        <span>Vision HDR Calibration</span>
      </div>
      <div className="ed-preset-grid" role="radiogroup" aria-label="Vision HDR calibration">
        {DISPLAY_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={displayMode === m.id}
            className={`ed-preset-card ${displayMode === m.id ? "is-active" : ""}`}
            onClick={() => onChangeDisplayMode(m.id)}
          >
            <strong>{m.title}</strong>
            <span>{m.desc}</span>
          </button>
        ))}
      </div>

      <div className="ed-section-label">
        <span>Spatial Audio Engine</span>
      </div>
      <div className="ed-preset-grid" role="radiogroup" aria-label="Spatial audio engine">
        {AUDIO_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={audioMode === m.id}
            className={`ed-preset-card ${audioMode === m.id ? "is-active" : ""}`}
            onClick={() => onChangeAudioMode(m.id)}
          >
            <strong>{m.title}</strong>
            <span>{m.desc}</span>
          </button>
        ))}
      </div>
      <p style={{ fontSize: 10.5, color: "rgba(186,198,218,0.46)", margin: "8px 0 0", lineHeight: 1.4 }}>
        Simulated via real-time Web Audio HRTF 3D DSP &amp; WebGL dynamic HDR tone mapping (not licensed hardware Dolby decoding).
      </p>

      <div className="ed-section-label">
        <span>Audio Output</span>
      </div>
      <div className="ed-card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button
          type="button"
          className="ed-chip-btn"
          style={{ height: 38, width: 38, padding: 0, justifyContent: "center" }}
          onClick={onToggleMute}
          aria-label={isMuted ? "Unmute" : "Mute"}
        >
          {isMuted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
        <input
          type="range"
          className="ed-slider"
          aria-label="Master volume"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(e) => onChangeVolume(Number(e.target.value))}
        />
        <span style={{ fontSize: 12, color: "rgba(218,226,240,0.68)", width: 36, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
          {isMuted ? "0%" : `${Math.round(volume * 100)}%`}
        </span>
      </div>

      <div className="ed-section-label">
        <span>Render Quality</span>
        <span>{fps === null ? "Measuring…" : `${fps} FPS`}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }} role="radiogroup" aria-label="Render quality">
        {QUALITY_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={quality === m.id}
            className={`ed-preset-card ${quality === m.id ? "is-active" : ""}`}
            onClick={() => onChangeQuality(m.id)}
          >
            <strong>{m.id}</strong>
            <span>{m.desc}</span>
          </button>
        ))}
      </div>

      <div style={{ marginTop: 10 }}>
        <label className="ed-switch-row">
          <span>High refresh target (120Hz+)</span>
          <input
            type="checkbox"
            checked={highRefresh}
            onChange={(e) => onToggleHighRefresh(e.target.checked)}
          />
        </label>
        <label className="ed-switch-row">
          <span>Reduced camera motion</span>
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => onToggleReducedMotion(e.target.checked)}
          />
        </label>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 18 }}>
        <button type="button" className="ed-btn-secondary" style={{ height: 42 }} onClick={onFullscreen}>
          <Maximize size={15} />
          <span>Fullscreen</span>
        </button>
        <button type="button" className="ed-btn-secondary" style={{ height: 42 }} onClick={onResetView}>
          <RefreshCcw size={15} />
          <span>Reset View</span>
        </button>
      </div>

      <button
        type="button"
        className="ed-btn-secondary"
        style={{ width: "100%", marginTop: 8, height: 42 }}
        onClick={onOpenProfile}
      >
        <UserRound size={15} />
        <span>Customize Avatar</span>
      </button>

      <div
        style={{
          marginTop: 22,
          paddingTop: 14,
          borderTop: "1px solid rgba(255,255,255,0.07)",
          textAlign: "center",
          fontSize: 9.5,
          letterSpacing: "0.2em",
          color: "rgba(186,198,218,0.38)",
        }}
      >
        ETERNAL DRAFT STUDIOS · Q-LUXON LED EDITION
      </div>
    </SwipeSheet>
  );
}
