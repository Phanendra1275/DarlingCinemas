"use client";

import { useState } from "react";
import { ArrowRight, Clapperboard } from "lucide-react";
import { AVATAR_COLORS } from "@/lib/constants";
import type { UserProfile } from "@/lib/types";

interface RoomJoinModalProps {
  roomCode: string;
  onSubmit: (profile: UserProfile) => void;
}

export function RoomJoinModal({ roomCode, onSubmit }: RoomJoinModalProps) {
  const [name, setName] = useState("");
  const [avatarColor, setAvatarColor] = useState<string>(AVATAR_COLORS[1].hex);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim().slice(0, 24) || "Guest";
    onSubmit({ name: cleaned, avatarColor });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xl">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border border-white/15 bg-neutral-950/90 p-7 text-white shadow-2xl"
      >
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
            <Clapperboard className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-white/50">
              Invited to Room
            </div>
            <div className="font-mono text-lg font-bold tracking-[0.2em] text-amber-300">
              {roomCode}
            </div>
          </div>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-white/55">
            Display Name
          </span>
          <input
            autoFocus
            required
            type="text"
            maxLength={24}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Pick your cinema name…"
            className="w-full rounded-xl border border-white/12 bg-white/[0.06] px-4 py-3 text-sm text-white placeholder-white/30 outline-none focus:border-amber-400/60"
          />
        </label>

        <div className="mt-5">
          <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-white/55">
            Avatar Color
          </span>
          <div className="grid grid-cols-8 gap-2">
            {AVATAR_COLORS.map((swatch) => (
              <button
                key={swatch.hex}
                type="button"
                aria-label={swatch.name}
                onClick={() => setAvatarColor(swatch.hex)}
                className={`h-8 rounded-full transition-transform ${
                  avatarColor === swatch.hex
                    ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-neutral-950"
                    : "opacity-75 hover:opacity-100"
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 px-5 py-3 text-sm font-semibold text-neutral-950 transition hover:brightness-110"
        >
          Enter Theatre
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
