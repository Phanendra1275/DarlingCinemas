"use client";

import React, { useState, useEffect } from "react";
import {
  Users,
  Sparkles,
  Copy,
  Check,
  Crown,
  Volume2,
  VolumeX,
  Film,
  Armchair,
  LogOut,
  MessageSquare,
} from "lucide-react";
import { partyService, CINEMA_SEAT_IDS } from "../services/partyService";
import type { RoomMeta, RoomMember, RoomSeats } from "../types/party";
import { SwipeSheet } from "./SwipeSheet";

interface WatchPartyDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentMediaTitle: string;
  userName: string;
  userColor: string;
  gender: string;
  currentSeat: string | null;
  onSelectSeat: (seatId: string) => void;
  onOpenChat: () => void;
  onChangeMovie?: () => void;
  onToast: (msg: string) => void;
  onRoomChange?: (roomCode: string | null) => void;
}

export function WatchPartyDrawer({
  isOpen,
  onClose,
  currentMediaTitle,
  userName,
  userColor,
  gender,
  onSelectSeat,
  onOpenChat,
  onChangeMovie,
  onToast,
  onRoomChange,
}: WatchPartyDrawerProps) {
  const [activeTab, setActiveTab] = useState<"create" | "join">("create");
  const [roomTitle, setRoomTitle] = useState("IMAX Screening Night");
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [displayNameInput, setDisplayNameInput] = useState(userName);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [activeCode, setActiveCode] = useState<string | null>(() => partyService.getActiveRoom());
  const [roomMeta, setRoomMeta] = useState<RoomMeta | null>(null);
  const [members, setMembers] = useState<Record<string, RoomMember>>({});
  const [seats, setSeats] = useState<RoomSeats>({});
  const [roomAudioMuted, setRoomAudioMuted] = useState(false);

  const localUid = partyService.getUid();
  const isHost = partyService.getIsHost();

  useEffect(() => {
    const unsub = partyService.onRoomChange((code) => setActiveCode(code));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!activeCode || !isOpen) return;
    const unsub = partyService.subscribeToRoom({
      onMeta: (meta) => {
        setRoomMeta(meta);
        setRoomAudioMuted(Boolean((meta as RoomMeta & { roomAudioMuted?: boolean }).roomAudioMuted));
      },
      onMembers: (m) => setMembers(m || {}),
      onSeats: (s) => setSeats(s || {}),
    });
    return () => unsub();
  }, [activeCode, isOpen]);

  const handleCreateParty = async () => {
    setIsLoading(true);
    try {
      const code = await partyService.createRoom(
        roomTitle,
        { name: displayNameInput || userName, color: userColor, gender: gender as "Male" | "Female" },
        { title: currentMediaTitle || "Eternal Draft Screening" }
      );
      setActiveCode(code);
      onRoomChange?.(code);
      onToast(`Screening room ready · Code ${code}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to create room.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinParty = async () => {
    const cleanCode = joinCodeInput.trim().toUpperCase();
    if (cleanCode.length !== 6) {
      onToast("Enter a valid 6-character room code.");
      return;
    }
    setIsLoading(true);
    try {
      const res = await partyService.joinRoom(cleanCode, {
        name: displayNameInput || userName,
        color: userColor,
        gender: gender as "Male" | "Female",
      });
      if (res.success) {
        setActiveCode(cleanCode);
        onRoomChange?.(cleanCode);
        onToast(`Joined screening room ${cleanCode}`);
      } else {
        onToast(res.error || "Could not join room.");
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Error connecting to room.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLeaveParty = async () => {
    await partyService.leaveRoom();
    setActiveCode(null);
    setRoomMeta(null);
    setMembers({});
    setSeats({});
    onRoomChange?.(null);
    onToast("Left the screening room.");
  };

  const handleCopyLink = () => {
    if (!activeCode) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?party=1&room=${activeCode}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopiedLink(true);
      onToast(`Invite link copied · ${activeCode}`);
      setTimeout(() => setCopiedLink(false), 3000);
    });
  };

  const handleToggleRoomAudio = async () => {
    if (!isHost) return;
    const next = !roomAudioMuted;
    setRoomAudioMuted(next);
    await partyService.setMuteRoomAudio(next);
    onToast(next ? "Room audio muted for all guests." : "Room audio unmuted.");
  };

  const memberList = Object.values(members);

  return (
    <SwipeSheet
      isOpen={isOpen}
      onClose={onClose}
      eyebrow="Synchronized Screening"
      title={activeCode ? `Room ${activeCode}` : "Watch Party"}
      subtitle={
        activeCode
          ? isHost
            ? "You are hosting this IMAX screening."
            : "Connected to host playback stream."
          : "Watch in sync with up to 72 guests in 3D."
      }
      zIndex={85}
    >
      {activeCode ? (
        <>
          <div className="ed-card" style={{ textAlign: "center", padding: "20px 16px" }}>
            <div style={{ fontSize: 10, letterSpacing: "0.22em", color: "#7cc4ff", fontWeight: 600 }}>
              INVITE CODE
            </div>
            <div className="ed-party-code">{activeCode}</div>
            <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
              <button type="button" className="ed-btn-primary" style={{ flex: "0 1 auto", height: 40, padding: "0 16px", fontSize: 12.5 }} onClick={handleCopyLink}>
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedLink ? "Copied" : "Copy Invite"}</span>
              </button>
              <button
                type="button"
                className="ed-btn-secondary"
                style={{ height: 40, padding: "0 16px", fontSize: 12.5 }}
                onClick={() => {
                  onOpenChat();
                  onClose();
                }}
              >
                <MessageSquare size={14} />
                <span>Live Chat</span>
              </button>
            </div>
          </div>

          <div className="ed-section-label">
            <span>Seat Occupancy</span>
            <span>{memberList.length} / 72 Guests</span>
          </div>
          <div className="ed-seat-scroll" style={{ maxHeight: 176, overflowY: "auto", marginBottom: 14 }}>
            <div className="ed-seat-map-inner is-12">
              {["A", "B", "C", "D", "E", "F"].map((row) => (
                <div className="ed-seat-row" key={row} style={{ marginBottom: 5 }}>
                  <span className="ed-seat-row-label">{row}</span>
                  <div className="ed-seat-grid-12">
                    {CINEMA_SEAT_IDS.filter((sid) => sid.startsWith(row)).map((sid) => {
                      const occupantUid = seats[sid];
                      const isOther = Boolean(occupantUid && occupantUid !== localUid);
                      const isMe = occupantUid === localUid;
                      const occupant = occupantUid ? members[occupantUid] : null;
                      return (
                        <button
                          key={sid}
                          type="button"
                          onClick={() => onSelectSeat(sid)}
                          className={`ed-seat-tile is-compact ${isMe ? "is-selected" : ""} ${isOther ? "is-occupied" : ""}`}
                          title={isMe ? `Your seat (${sid})` : occupant ? `Occupied by ${occupant.name}` : `Take ${sid}`}
                        >
                          <Armchair size={10} />
                          <span className="ed-seat-tile-id">{sid}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="ed-section-label">
            <span>In the Room</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 170, overflowY: "auto" }}>
            {memberList.map((mem) => {
              const isMemHost = roomMeta?.hostId === mem.id;
              const isMe = mem.id === localUid;
              return (
                <div key={mem.id} className="ed-member-row">
                  <div className="ed-member-info">
                    <span
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: "50%",
                        background: mem.color || "#cfd6e0",
                        flexShrink: 0,
                      }}
                    />
                    <span className="ed-member-name">
                      {mem.name} {isMe ? "(You)" : ""}
                    </span>
                    {isMemHost && (
                      <span style={{ fontSize: 9.5, color: "#f5b963", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 3, flexShrink: 0 }}>
                        <Crown size={11} /> HOST
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      fontSize: 10.5,
                      padding: "3px 8px",
                      borderRadius: 999,
                      background: mem.seatId ? "rgba(59,158,255,0.14)" : "rgba(255,255,255,0.05)",
                      color: mem.seatId ? "#7cc4ff" : "rgba(218,226,240,0.5)",
                      border: "1px solid rgba(255,255,255,0.08)",
                      flexShrink: 0,
                    }}
                  >
                    {mem.seatId ? `Seat ${mem.seatId}` : "Roaming"}
                  </span>
                </div>
              );
            })}
          </div>

          {isHost && (
            <div className="ed-card" style={{ marginTop: 16 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#f5b963", letterSpacing: "0.14em", marginBottom: 10 }}>
                HOST CONTROLS
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="ed-btn-secondary" style={{ flex: "1 1 140px", height: 40, fontSize: 12 }} onClick={handleToggleRoomAudio}>
                  {roomAudioMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  <span>{roomAudioMuted ? "Unmute Room" : "Mute Room"}</span>
                </button>
                {onChangeMovie && (
                  <button
                    type="button"
                    className="ed-btn-secondary"
                    style={{ flex: "1 1 140px", height: 40, fontSize: 12 }}
                    onClick={() => {
                      onChangeMovie();
                      onClose();
                    }}
                  >
                    <Film size={14} />
                    <span>Change Film</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <button type="button" className="ed-btn-danger" style={{ width: "100%", marginTop: 16 }} onClick={handleLeaveParty}>
            <LogOut size={15} />
            <span>Leave Screening Room</span>
          </button>
        </>
      ) : (
        <>
          <div className="ed-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={activeTab === "create"} className={activeTab === "create" ? "is-active" : ""} onClick={() => setActiveTab("create")}>
              Host Room
            </button>
            <button type="button" role="tab" aria-selected={activeTab === "join"} className={activeTab === "join" ? "is-active" : ""} onClick={() => setActiveTab("join")}>
              Join with Code
            </button>
          </div>

          {activeTab === "create" ? (
            <>
              <label className="ed-field">
                <span className="ed-field-label">Room Title</span>
                <input
                  type="text"
                  className="ed-input"
                  value={roomTitle}
                  maxLength={40}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder="IMAX Screening Night"
                />
              </label>

              <div className="ed-card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Film size={19} color="#7cc4ff" style={{ flexShrink: 0 }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 10, color: "#7cc4ff", letterSpacing: "0.14em" }}>SCREEN MEDIA</div>
                  <div style={{ fontSize: 13.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {currentMediaTitle || "Ready for screening"}
                  </div>
                </div>
              </div>

              <button type="button" className="ed-btn-accent" style={{ width: "100%" }} disabled={isLoading} onClick={handleCreateParty}>
                <Sparkles size={15} />
                <span>{isLoading ? "Creating Room…" : "Create Watch Party"}</span>
              </button>
            </>
          ) : (
            <>
              <label className="ed-field">
                <span className="ed-field-label">6-Character Room Code</span>
                <input
                  type="text"
                  className="ed-input"
                  value={joinCodeInput}
                  maxLength={6}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                  placeholder="AFX7B2"
                  style={{
                    fontFamily: "var(--ed-font-display)",
                    letterSpacing: "0.24em",
                    fontSize: 18,
                    fontWeight: 700,
                    textAlign: "center",
                  }}
                />
              </label>

              <label className="ed-field">
                <span className="ed-field-label">Display Name</span>
                <input
                  type="text"
                  className="ed-input"
                  value={displayNameInput}
                  maxLength={24}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  placeholder="Guest"
                />
              </label>

              <button
                type="button"
                className="ed-btn-accent"
                style={{ width: "100%" }}
                disabled={isLoading || joinCodeInput.length !== 6}
                onClick={handleJoinParty}
              >
                <Users size={15} />
                <span>{isLoading ? "Connecting…" : "Join Screening Room"}</span>
              </button>
            </>
          )}
        </>
      )}
    </SwipeSheet>
  );
}
