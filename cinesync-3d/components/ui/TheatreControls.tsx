"use client";

import { Crown, Lightbulb, Maximize2, Palette, Sun, X } from "lucide-react";
import { THEME_LIST } from "@/lib/themes";
import type { EnvironmentState, ScreenAspectRatio } from "@/lib/types";

interface TheatreControlsProps {
  open: boolean;
  isHost: boolean;
  environment: EnvironmentState;
  onClose: () => void;
  onChange: (patch: Partial<EnvironmentState>) => void;
}

export function TheatreControls({
  open,
  isHost,
  environment,
  onClose,
  onChange,
}: TheatreControlsProps) {
  if (!open) return null;

  const brightnessPct = Math.round(environment.screenBrightness * 100);
  const housePct = Math.round(environment.houseLights * 100);

  return (
    <aside
      aria-label="Theatre Controls"
      className="pointer-events-auto fixed top-20 left-4 z-30 flex max-h-[calc(100vh-11rem)] w-[308px] flex-col overflow-hidden rounded-3xl border border-white/12 bg-neutral-950/78 text-white shadow-2xl shadow-black/60 backdrop-blur-xl sm:left-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
            <Palette className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold leading-none">Theatre Controls</h2>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-white/50">
              {isHost ? (
                <>
                  <Crown className="h-3 w-3 text-amber-400" />
                  Live for all viewers
                </>
              ) : (
                "Controlled by Room Host"
              )}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close theatre controls"
          className="rounded-lg p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-6 overflow-y-auto px-5 py-5">
        {/* Theme Presets */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
              Theme Presets
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {THEME_LIST.map((preset) => {
              const active = environment.theme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onChange({ theme: preset.id })}
                  className={`group overflow-hidden rounded-2xl border text-left transition ${
                    active
                      ? "border-amber-400/80 bg-white/[0.08] ring-1 ring-amber-400/40"
                      : "border-white/10 bg-white/[0.03] hover:border-white/25"
                  } ${!isHost ? "cursor-default opacity-85" : ""}`}
                >
                  <div
                    className="h-11 w-full transition-transform duration-300 group-hover:scale-105"
                    style={{ background: preset.previewGradient }}
                  />
                  <div className="p-2.5">
                    <div className="text-[11px] font-semibold leading-tight text-white">
                      {preset.name}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Lighting Controls */}
        <section className="space-y-4">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-white/55">
            Lighting Controls
          </span>

          {/* Screen Brightness */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-white/80">
                <Sun className="h-3.5 w-3.5 text-amber-300" />
                Screen Brightness &amp; Glow
              </span>
              <span className="font-mono text-[11px] text-amber-300">
                {brightnessPct}%
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.05}
              disabled={!isHost}
              value={environment.screenBrightness}
              onChange={(e) =>
                onChange({ screenBrightness: Number(e.target.value) })
              }
              aria-label="Screen brightness intensity"
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-amber-400 disabled:cursor-default disabled:opacity-50"
            />
          </div>

          {/* House Lights Dimmer */}
          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-white/80">
                <Lightbulb className="h-3.5 w-3.5 text-cyan-300" />
                House Lights Dimmer
              </span>
              <span className="font-mono text-[11px] text-cyan-300">
                {housePct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              disabled={!isHost}
              value={environment.houseLights}
              onChange={(e) =>
                onChange({ houseLights: Number(e.target.value) })
              }
              aria-label="House lights dimmer"
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-cyan-400 disabled:cursor-default disabled:opacity-50"
            />
            <div className="mt-1.5 flex justify-between text-[10px] text-white/40">
              <span>Dark</span>
              <span>Dim</span>
              <span>Intermission</span>
            </div>
          </div>
        </section>

        {/* Screen Aspect Ratio */}
        <section>
          <span className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/55">
            <Maximize2 className="h-3 w-3" />
            Screen Aspect Ratio
          </span>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-1">
            {(["16:9", "21:9"] as ScreenAspectRatio[]).map((ratio) => {
              const active = environment.aspectRatio === ratio;
              return (
                <button
                  key={ratio}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onChange({ aspectRatio: ratio })}
                  className={`rounded-lg py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-amber-400 text-neutral-950 shadow"
                      : "text-white/65 hover:text-white"
                  } disabled:cursor-default`}
                >
                  {ratio === "16:9" ? "16:9 Standard" : "21:9 Ultrawide"}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
}
