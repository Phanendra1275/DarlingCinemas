"use client";

import React, { useState, useEffect, useRef } from "react";
import { MessageSquare, Send, X, ChevronDown, ChevronUp } from "lucide-react";
import { partyService } from "../services/partyService";
import type { ChatMessage } from "../types/party";

interface TheatreChatHudProps {
  isOpen: boolean;
  onToggle: () => void;
  onToast: (msg: string) => void;
  activeRoomCode?: string | null;
  onUnreadChange?: (count: number) => void;
  onReaction?: (emoji: string) => void;
}

const QUICK_EMOJIS = ["🍿", "❤️", "😂", "👏", "😮", "🔥"];

export function TheatreChatHud({
  isOpen,
  onToggle,
  onToast,
  activeRoomCode: propRoomCode,
  onUnreadChange,
  onReaction,
}: TheatreChatHudProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);
  const activeRoomCode = propRoomCode !== undefined ? propRoomCode : partyService.getActiveRoom();
  const localUid = partyService.getUid();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const visibleUnread = isOpen && !isMinimized ? 0 : unreadCount;

  useEffect(() => {
    onUnreadChange?.(visibleUnread);
  }, [visibleUnread, onUnreadChange]);

  useEffect(() => {
    if (!activeRoomCode) {
      return;
    }

    const unsub = partyService.subscribeToRoom({
      onChat: (chatList) => {
        setMessages(chatList);
        if (!isOpen || isMinimized) {
          const lastMsg = chatList[chatList.length - 1];
          if (lastMsg && Date.now() - lastMsg.ts < 4000) {
            setUnreadCount((c) => c + 1);
          }
        }
      },
    });

    return () => {
      unsub();
    };
  }, [activeRoomCode, isOpen, isMinimized]);

  useEffect(() => {
    if (isOpen && !isMinimized && messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isMinimized]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim()) return;
    const text = inputText.trim();
    setInputText("");
    try {
      await partyService.sendChatMessage(text);
    } catch {
      onToast("Failed to send message.");
    }
  };

  const handleQuickEmoji = async (emoji: string) => {
    onReaction?.(emoji);
    try {
      if (activeRoomCode) await partyService.sendChatMessage(emoji);
    } catch {
      onToast("Failed to send reaction.");
    }
  };

  if (!isOpen) return null;

  const displayedMessages = activeRoomCode ? messages : [];

  return (
    <>
      <div className="ed-chat-backdrop" data-ui-control onClick={onToggle} />
      <div
        className={`ed-chat-window ${isMinimized ? "is-minimized" : ""}`}
        data-ui-control
        role="dialog"
        aria-label="Live Screening Chat"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="ed-chat-header">
          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            <MessageSquare size={15} color="#7cc4ff" />
            <span
              style={{
                fontFamily: "var(--ed-font-display)",
                fontSize: 13.5,
                fontWeight: 600,
                color: "#f4f6fa",
                whiteSpace: "nowrap",
              }}
            >
              Screening Chat
            </span>
            {activeRoomCode && (
              <span
                style={{
                  fontSize: 9.5,
                  background: "rgba(59,158,255,0.16)",
                  color: "#7cc4ff",
                  border: "1px solid rgba(124,196,255,0.3)",
                  padding: "2px 6px",
                  borderRadius: 999,
                  fontWeight: 700,
                  letterSpacing: "0.06em",
                }}
              >
                {activeRoomCode}
              </span>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 2 }}>
            <button
              type="button"
              className="ed-sheet-close"
              style={{ width: 32, height: 32 }}
              onClick={() => {
                const next = !isMinimized;
                setIsMinimized(next);
                if (!next) setUnreadCount(0);
              }}
              aria-label={isMinimized ? "Expand chat" : "Minimize chat"}
            >
              {isMinimized ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
            <button
              type="button"
              className="ed-sheet-close"
              style={{ width: 32, height: 32 }}
              onClick={() => {
                setUnreadCount(0);
                onToggle();
              }}
              aria-label="Close chat"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {!isMinimized && (
          <>
            <div className="ed-chat-emojis">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`React ${emoji}`}
                  onClick={() => handleQuickEmoji(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="ed-chat-messages">
              {displayedMessages.length === 0 ? (
                <div
                  style={{
                    margin: "auto",
                    textAlign: "center",
                    fontSize: 12,
                    color: "rgba(186,198,218,0.5)",
                    lineHeight: 1.55,
                    padding: "0 14px",
                  }}
                >
                  {activeRoomCode ? (
                    <>
                      Screening room is quiet.
                      <br />
                      Say hello or drop a reaction.
                    </>
                  ) : (
                    <>
                      Join or host a Watch Party to chat live with friends.
                      <br />
                      Emoji reactions still float inside the hall.
                    </>
                  )}
                </div>
              ) : (
                displayedMessages.map((msg) => {
                  const isSystem = msg.sender === "System";
                  if (isSystem) {
                    return (
                      <div key={msg.id} className="ed-chat-system">
                        {msg.text}
                      </div>
                    );
                  }
                  const timeStr = new Date(msg.ts).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const isMe = (msg as { uid?: string; senderId?: string }).uid === localUid || (msg as { uid?: string; senderId?: string }).senderId === localUid;
                  return (
                    <div key={msg.id} className={`ed-chat-bubble ${isMe ? "is-me" : ""}`}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          marginBottom: 3,
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 600,
                              color: isMe ? "#9fd0ff" : "#f4f6fa",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {msg.sender}
                          </span>
                          {msg.seatId && (
                            <span
                              style={{
                                fontSize: 9,
                                background: "rgba(59,158,255,0.16)",
                                color: "#7cc4ff",
                                padding: "1px 5px",
                                borderRadius: 999,
                                fontWeight: 700,
                                flexShrink: 0,
                              }}
                            >
                              {msg.seatId}
                            </span>
                          )}
                        </div>
                        <span style={{ fontSize: 9.5, color: "rgba(186,198,218,0.4)", flexShrink: 0 }}>
                          {timeStr}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: "#eef2f8", lineHeight: 1.4, wordBreak: "break-word" }}>
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form className="ed-chat-form" onSubmit={handleSend}>
              <input
                type="text"
                placeholder={activeRoomCode ? "Message the room…" : "Start a party to chat…"}
                value={inputText}
                maxLength={200}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
              />
              <button
                type="submit"
                className="ed-chat-send"
                disabled={!inputText.trim() || !activeRoomCode}
                aria-label="Send message"
              >
                <Send size={15} />
              </button>
            </form>
          </>
        )}
      </div>
    </>
  );
}
