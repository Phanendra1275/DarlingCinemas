"use client";

import { Volume2 } from "lucide-react";

interface AutoplayOverlayProps {
  visible: boolean;
  title?: string;
  onUnlock: () => void;
}

export function AutoplayOverlay({ visible, title, onUnlock }: AutoplayOverlayProps) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-6 backdrop-blur-md">
      <div className="flex max-w-md flex-col items-center rounded-3xl border border-white/15 bg-neutral-950/85 px-8 py-8 text-center text-white shadow-2xl">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-amber-400/40 bg-amber-400/15 text-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.35)]">
          <Volume2 className="h-6 w-6 animate-pulse" />
        </div>
        <h2 className="text-xl font-bold tracking-tight">Screening in Progress</h2>
        <p className="mt-2 text-sm text-white/65">
          {title ? (
            <>
              Now playing <span className="font-medium text-white">{title}</span>.{" "}
            </>
          ) : null}
          Browsers pause audio until you interact with the theatre.
        </p>
        <button
          type="button"
          onClick={onUnlock}
          className="mt-6 flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 px-7 py-3 text-sm font-semibold text-neutral-950 shadow-lg shadow-amber-500/25 transition hover:scale-[1.03] hover:brightness-110"
        >
          <Volume2 className="h-4 w-4" />
          Click to Join &amp; Unmute
        </button>
      </div>
    </div>
  );
}
