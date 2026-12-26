"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import {
  ArrowRight,
  Clapperboard,
  Film,
  Loader2,
  MonitorUp,
  Palette,
  Radio,
  Sparkles,
  Users,
} from "lucide-react";
import {
  AVATAR_COLORS,
  SOCKET_URL_DEFAULT,
  sanitizeRoomCode,
} from "@/lib/constants";
import { loadStoredProfile, saveStoredProfile } from "@/lib/profile";
import type { ClientToServerEvents, ServerToClientEvents } from "@/lib/types";
import type { Socket } from "socket.io-client";

export function LobbyView() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [avatarColor, setAvatarColor] = useState<string>(AVATAR_COLORS[0].hex);
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [busyAction, setBusyAction] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);

  useEffect(() => {
    const saved = loadStoredProfile();
    if (saved) {
      setName(saved.name);
      setAvatarColor(saved.avatarColor);
    }

    let cancelled = false;
    const checkHealth = async () => {
      try {
        const res = await fetch(`${SOCKET_URL_DEFAULT}/health`, {
          cache: "no-store",
        });
        if (!cancelled) setServerOnline(res.ok);
      } catch {
        if (!cancelled) setServerOnline(false);
      }
    };
    void checkHealth();
    const timer = setInterval(checkHealth, 10000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const ensureProfile = (): { name: string; avatarColor: string } | null => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Please enter a display name before entering the theatre.");
      return null;
    }
    const profile = { name: trimmed.slice(0, 24), avatarColor };
    saveStoredProfile(profile);
    return profile;
  };

  const handleCreateRoom = async () => {
    setError(null);
    const profile = ensureProfile();
    if (!profile) return;

    setBusyAction("create");
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
      SOCKET_URL_DEFAULT,
      {
        transports: ["websocket", "polling"],
        timeout: 5000,
      }
    );

    const fail = (msg: string) => {
      socket.disconnect();
      setBusyAction(null);
      setError(msg);
    };

    const timer = setTimeout(() => {
      fail(
        `Could not reach the Socket.io sync server at ${SOCKET_URL_DEFAULT}. Make sure it is running (npm run dev:server).`
      );
    }, 5500);

    socket.on("connect_error", () => {
      clearTimeout(timer);
      fail(
        `Cannot connect to sync server (${SOCKET_URL_DEFAULT}). Start it with "npm run dev".`
      );
    });

    socket.on("connect", () => {
      socket.emit("room:create", profile, (res) => {
        clearTimeout(timer);
        if (res.ok && res.data) {
          const code = res.data.code;
          // Disconnect lobby socket cleanly; room page establishes its live session
          // within the 2-minute empty-room grace window.
          socket.disconnect();
          router.push(`/room/${code}`);
        } else {
          fail(res.error ?? "Failed to create room.");
        }
      });
    });
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const profile = ensureProfile();
    if (!profile) return;

    const code = sanitizeRoomCode(roomCodeInput);
    if (code.length !== 6) {
      setError("Enter a valid 6-character room code.");
      return;
    }

    setBusyAction("join");
    try {
      const res = await fetch(`${SOCKET_URL_DEFAULT}/api/rooms/${code}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setBusyAction(null);
        setError("Sync server returned an unexpected response.");
        return;
      }
      const data = (await res.json()) as { exists: boolean };
      if (!data.exists) {
        setBusyAction(null);
        setError(`Room "${code}" was not found. Verify the code or create a new theatre.`);
        return;
      }
      router.push(`/room/${code}`);
    } catch {
      setBusyAction(null);
      setError(
        `Cannot reach sync server at ${SOCKET_URL_DEFAULT}. Run "npm run dev" to start both services.`
      );
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#06060a] text-white">
      {/* Ambient cinematic light orbs */}
      <div
        className="pointer-events-none fixed inset-0 opacity-60"
        style={{
          background: `radial-gradient(circle at 18% 22%, ${avatarColor}28 0%, transparent 45%),
                       radial-gradient(circle at 82% 78%, rgba(245, 158, 11, 0.16) 0%, transparent 48%),
                       radial-gradient(circle at 50% 0%, rgba(139, 92, 246, 0.14) 0%, transparent 42%)`,
        }}
      />
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
        }}
      />

      <main className="relative z-10 mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8 md:px-10">
        {/* Top bar */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/30 bg-gradient-to-br from-amber-500/20 to-rose-600/20 text-amber-300 shadow-lg shadow-amber-500/10">
              <Clapperboard className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-white">
                CineSync <span className="text-amber-400">3D</span>
              </div>
              <div className="text-[11px] uppercase tracking-[0.2em] text-white/45">
                Real-Time Virtual Cinema
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs backdrop-blur-md">
            <span
              className={`h-2 w-2 rounded-full ${
                serverOnline === true
                  ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                  : serverOnline === false
                    ? "bg-rose-400"
                    : "animate-pulse bg-amber-300"
              }`}
            />
            <span className="text-white/75">
              {serverOnline === true
                ? "Sync Server Online"
                : serverOnline === false
                  ? "Sync Server Offline"
                  : "Checking Sync Server…"}
            </span>
          </div>
        </header>

        {/* Main hero split */}
        <div className="my-auto grid gap-12 py-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          {/* Left hero copy */}
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-400/10 px-3.5 py-1 text-xs font-medium text-amber-200">
              <Sparkles className="h-3.5 w-3.5" />
              Three.js · Socket.io · WebRTC Screen Share
            </div>

            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Watch together in a{" "}
              <span className="bg-gradient-to-r from-amber-300 via-rose-300 to-cyan-300 bg-clip-text text-transparent">
                live 3D theatre
              </span>
              .
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/65 sm:text-lg">
              Create an instant room, pick your seat across tiered auditorium rows, stream
              MP4, HLS, or your screen in frame-tight sync, and transform the theatre&apos;s
              theme, lighting, and aspect ratio live for everyone.
            </p>

            {/* Feature grid */}
            <div className="mt-9 grid gap-3 sm:grid-cols-2">
              {[
                {
                  icon: Film,
                  title: "Curved 3D Screen",
                  desc: "16:9 ↔ 21:9 motorized masking & dynamic mood lighting",
                },
                {
                  icon: Radio,
                  title: "Sub-100ms Sync",
                  desc: "0.95×–1.05× drift smoothing & latency calibration",
                },
                {
                  icon: Palette,
                  title: "4 Live Themes",
                  desc: "Velvet, Cyberpunk Neon, Starlight Rooftop & IMAX",
                },
                {
                  icon: MonitorUp,
                  title: "MP4, HLS & Screen Share",
                  desc: "Direct streams or live WebRTC getDisplayMedia broadcast",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 backdrop-blur-sm transition hover:border-white/15 hover:bg-white/[0.05]"
                >
                  <item.icon className="mb-2 h-4 w-4 text-amber-300" />
                  <div className="text-sm font-semibold text-white">{item.title}</div>
                  <div className="mt-0.5 text-xs text-white/55">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right glassmorphism lobby card */}
          <div className="rounded-3xl border border-white/12 bg-neutral-950/75 p-6 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-8">
            {/* Live Avatar Preview */}
            <div className="mb-6 flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
              <div className="relative flex h-16 w-16 shrink-0 flex-col items-center justify-end overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-b from-neutral-800/80 to-neutral-950">
                <div
                  className="absolute inset-0 opacity-30"
                  style={{
                    background: `radial-gradient(circle at 50% 45%, ${avatarColor}, transparent 68%)`,
                  }}
                />
                {/* Head */}
                <div className="relative z-10 mb-0.5 h-6 w-6 rounded-full bg-[#f1e4d6] shadow">
                  <div
                    className="absolute top-2 left-1 right-1 h-1.5 rounded-sm"
                    style={{
                      backgroundColor: avatarColor,
                      boxShadow: `0 0 8px ${avatarColor}`,
                    }}
                  />
                </div>
                {/* Shoulders */}
                <div
                  className="relative z-10 h-5 w-10 rounded-t-2xl transition-colors duration-200"
                  style={{ backgroundColor: avatarColor }}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-medium uppercase tracking-wider text-white/45">
                  Your Audience Avatar
                </div>
                <div className="mt-0.5 truncate text-lg font-semibold text-white">
                  {name.trim() || "Cinema Guest"}
                </div>
                <div className="text-xs text-white/50">
                  {AVATAR_COLORS.find((c) => c.hex === avatarColor)?.name ?? "Custom"}
                </div>
              </div>
            </div>

            {/* Display name */}
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-white/55">
                Display Name
              </span>
              <input
                type="text"
                maxLength={24}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. Alex, Maya, Jordan…"
                className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-4 py-3 text-sm text-white placeholder-white/30 outline-none transition focus:border-amber-400/60 focus:bg-white/[0.08]"
              />
            </label>

            {/* Avatar color swatches */}
            <div className="mt-5">
              <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-white/55">
                Avatar Color
              </span>
              <div className="grid grid-cols-8 gap-2">
                {AVATAR_COLORS.map((swatch) => {
                  const selected = avatarColor === swatch.hex;
                  return (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.name}
                      aria-label={`Select ${swatch.name}`}
                      onClick={() => setAvatarColor(swatch.hex)}
                      className={`h-8 w-full rounded-full transition-transform ${
                        selected
                          ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-neutral-950"
                          : "opacity-80 hover:scale-105 hover:opacity-100"
                      }`}
                      style={{
                        backgroundColor: swatch.hex,
                        boxShadow: selected ? `0 0 14px ${swatch.hex}90` : undefined,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            {/* Create room CTA */}
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleCreateRoom}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-rose-500 px-5 py-3.5 text-sm font-semibold text-neutral-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 disabled:opacity-60"
            >
              {busyAction === "create" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating Theatre Room…
                </>
              ) : (
                <>
                  Create Theatre Room
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>

            {/* Divider */}
            <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-widest text-white/35">
              <div className="h-px flex-1 bg-white/10" />
              or join an existing room
              <div className="h-px flex-1 bg-white/10" />
            </div>

            {/* Join room form */}
            <form onSubmit={handleJoinRoom} className="flex gap-2">
              <input
                type="text"
                inputMode="text"
                maxLength={6}
                value={roomCodeInput}
                onChange={(e) => {
                  setRoomCodeInput(sanitizeRoomCode(e.target.value));
                  if (error) setError(null);
                }}
                placeholder="ABC123"
                aria-label="6-character room code"
                className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-4 py-3 text-center font-mono text-sm font-semibold tracking-[0.28em] text-white placeholder-white/25 outline-none transition focus:border-cyan-400/60 focus:bg-white/[0.08]"
              />
              <button
                type="submit"
                disabled={busyAction !== null}
                className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
              >
                {busyAction === "join" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Users className="h-4 w-4" />
                    Join
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
