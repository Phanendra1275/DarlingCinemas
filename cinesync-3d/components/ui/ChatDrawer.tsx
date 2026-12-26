"use client";

import { useEffect, useRef, useState } from "react";
import { Armchair, Crown, MessageSquare, Send, Users, X } from "lucide-react";
import { REACTION_EMOJIS } from "@/lib/constants";
import type { ChatMessage, Participant, ReactionEmoji } from "@/lib/types";

interface ChatDrawerProps {
  open: boolean;
  messages: ChatMessage[];
  participants: Participant[];
  myId: string | null;
  onClose: () => void;
  onSendMessage: (text: string) => void;
  onSendReaction: (emoji: ReactionEmoji) => void;
}

function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ChatDrawer({
  open,
  messages,
  participants,
  myId,
  onClose,
  onSendMessage,
  onSendReaction,
}: ChatDrawerProps) {
  const [tab, setTab] = useState<"chat" | "audience">("chat");
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && tab === "chat") {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, open, tab]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onSendMessage(cleaned);
    setDraft("");
  };

  return (
    <aside
      aria-label="Theatre Chat and Audience"
      className="pointer-events-auto fixed top-20 right-4 z-30 flex h-[calc(100vh-11rem)] w-[332px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-white/12 bg-neutral-950/78 text-white shadow-2xl shadow-black/60 backdrop-blur-xl sm:right-5"
    >
      {/* Header + tabs */}
      <div className="border-b border-white/10 px-4 pt-3.5 pb-3">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-cyan-300" />
            <h2 className="text-sm font-semibold">Lounge &amp; Presence</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat drawer"
            className="rounded-lg p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1">
          <button
            type="button"
            onClick={() => setTab("chat")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
              tab === "chat"
                ? "bg-white/15 text-white"
                : "text-white/55 hover:text-white"
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </button>
          <button
            type="button"
            onClick={() => setTab("audience")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium transition ${
              tab === "audience"
                ? "bg-white/15 text-white"
                : "text-white/55 hover:text-white"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Audience ({participants.length})
          </button>
        </div>
      </div>

      {/* Body */}
      {tab === "chat" ? (
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-xs text-white/40">
              No messages yet. Say hello to the theatre!
            </div>
          ) : (
            messages.map((msg) => {
              if (msg.kind === "system") {
                return (
                  <div
                    key={msg.id}
                    className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-1.5 text-center text-[11px] text-white/55"
                  >
                    {msg.text}
                  </div>
                );
              }
              const mine = msg.senderId === myId;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                >
                  <div className="mb-1 flex items-center gap-1.5 text-[11px]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: msg.senderColor }}
                    />
                    <span className="font-medium text-white/80">
                      {msg.senderName}
                    </span>
                    {msg.isHost && (
                      <Crown className="h-3 w-3 text-amber-400" aria-label="Host" />
                    )}
                    <span className="text-[10px] text-white/35">
                      {formatClock(msg.timestamp)}
                    </span>
                  </div>
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed break-words ${
                      mine
                        ? "bg-amber-400/20 text-amber-50 border border-amber-400/30"
                        : "bg-white/[0.07] text-white/90 border border-white/[0.08]"
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>
      ) : (
        <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
          {participants.map((p) => {
            const isMe = p.id === myId;
            return (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.04] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="h-8 w-8 shrink-0 rounded-full border border-white/20 shadow-inner"
                    style={{ backgroundColor: p.avatarColor }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 truncate text-xs font-semibold text-white">
                      <span className="truncate">{p.name}</span>
                      {isMe && (
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-medium uppercase text-white/60">
                          You
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[10px] text-white/50">
                      {p.isHost && (
                        <span className="flex items-center gap-0.5 font-medium text-amber-300">
                          <Crown className="h-2.5 w-2.5" />
                          Host
                        </span>
                      )}
                      {p.seatId && (
                        <span className="flex items-center gap-0.5 font-mono text-white/60">
                          <Armchair className="h-2.5 w-2.5" />
                          {p.seatId}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              </div>
            );
          })}
        </div>
      )}

      {/* Footer: quick reactions + message input */}
      <div className="border-t border-white/10 px-3.5 py-3">
        <div className="mb-2.5 flex items-center justify-between gap-1.5">
          {REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onSendReaction(emoji)}
              title={`React with ${emoji}`}
              className="flex-1 rounded-xl border border-white/[0.07] bg-white/[0.04] py-1.5 text-base transition hover:scale-105 hover:bg-white/10 active:scale-95"
            >
              {emoji}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            maxLength={400}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Message the theatre…"
            className="min-w-0 flex-1 rounded-xl border border-white/12 bg-white/[0.06] px-3.5 py-2.5 text-xs text-white placeholder-white/35 outline-none focus:border-cyan-400/60"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-400 text-neutral-950 transition hover:brightness-110 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </aside>
  );
}
