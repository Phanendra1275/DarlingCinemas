"use client";

import React, { useState } from "react";
import { Armchair, ArrowRight } from "lucide-react";
import { SwipeSheet } from "./SwipeSheet";
import { seats } from "../../app/cinema-scene";

export interface SeatPickerPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentSeat: string | null;
  occupiedSeats: Record<string, { name: string; isMe: boolean; color: string }>;
  onSelectSeat: (seatId: string) => void;
}

function getSightlineLabel(seatId: string) {
  const row = seatId.startsWith("B") ? "Raised rear row" : "Front immersive row";
  const col = seatId.endsWith("3")
    ? "Center sweet spot"
    : seatId.endsWith("2") || seatId.endsWith("4")
    ? "Prime inner view"
    : "Wide aisle view";
  return `${row} · ${col}`;
}

export function SeatPickerPanel({
  isOpen,
  onClose,
  currentSeat,
  occupiedSeats,
  onSelectSeat,
}: SeatPickerPanelProps) {
  const [picked, setPicked] = useState<string>(currentSeat || "B3");

  const activeSelection = picked;
  const occ = occupiedSeats[activeSelection];
  const isBlocked = !!occ && !occ.isMe;
  const freeCount = seats.filter((s) => {
    const o = occupiedSeats[s.id];
    return !o || o.isMe;
  }).length;

  return (
    <SwipeSheet
      isOpen={isOpen}
      onClose={onClose}
      eyebrow="Auditorium Layout"
      title="Select Your Seat"
      subtitle={`${freeCount} of 10 IMAX recliners available.`}
    >
      <div className="ed-card" style={{ padding: "20px 14px 16px" }}>
        <div className="ed-imax-arc">IMAX SCREEN · 1.90 : 1</div>

        {["A", "B"].map((row) => (
          <div className="ed-seat-row" key={row}>
            <span className="ed-seat-row-label">{row}</span>
            <div className="ed-seat-grid-row">
              {seats
                .filter((s) => s.id.startsWith(row))
                .map((s) => {
                  const occupant = occupiedSeats[s.id];
                  const isOther = !!occupant && !occupant.isMe;
                  const isMine = occupant?.isMe || currentSeat === s.id;
                  const isSel = activeSelection === s.id;

                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Seat ${s.id}${isOther ? `, occupied by ${occupant.name}` : isMine ? ", your seat" : ", available"}`}
                      aria-pressed={isSel}
                      className={`ed-seat-tile ${isSel ? "is-selected" : ""} ${isOther ? "is-occupied" : ""}`}
                      onClick={() => setPicked(s.id)}
                    >
                      <Armchair size={16} />
                      <span className="ed-seat-tile-id">{s.id}</span>
                      <span className="ed-seat-tile-meta">
                        {isMine ? "You" : isOther ? occupant.name : "Free"}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        ))}

        <div className="ed-legend">
          <span><i style={{ background: "rgba(255,255,255,0.2)" }} /> Available</span>
          <span><i style={{ background: "#3b9eff" }} /> Selected / You</span>
          <span><i style={{ background: "#f5b963" }} /> Occupied</span>
        </div>
      </div>

      <div className="ed-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <div>
            <div style={{ fontFamily: "var(--ed-font-display)", fontSize: 18, fontWeight: 600 }}>
              Seat {activeSelection}
            </div>
            <div style={{ fontSize: 12, color: "rgba(218,226,240,0.58)", marginTop: 2 }}>
              {isBlocked ? `Occupied by ${occ.name}` : getSightlineLabel(activeSelection)}
            </div>
          </div>
          {currentSeat === activeSelection && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                padding: "4px 9px",
                borderRadius: 999,
                background: "rgba(59,158,255,0.16)",
                color: "#7cc4ff",
                border: "1px solid rgba(124,196,255,0.34)",
              }}
            >
              SEATED
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        className="ed-btn-primary"
        style={{ width: "100%" }}
        disabled={isBlocked || currentSeat === activeSelection}
        onClick={() => onSelectSeat(activeSelection)}
      >
        <span>
          {currentSeat === activeSelection
            ? `Already in ${activeSelection}`
            : isBlocked
            ? `Seat ${activeSelection} is Taken`
            : currentSeat
            ? `Switch to ${activeSelection}`
            : `Take Seat ${activeSelection}`}
        </span>
        {!isBlocked && currentSeat !== activeSelection && <ArrowRight size={16} />}
      </button>

      <p style={{ fontSize: 11.5, color: "rgba(186,198,218,0.45)", textAlign: "center", marginTop: 12 }}>
        Tip: You can also click any recliner directly inside the 3D auditorium.
      </p>
    </SwipeSheet>
  );
}
