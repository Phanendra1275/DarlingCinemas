"use client";

import React from "react";

export interface FloatingReaction {
  id: string;
  emoji: string;
  offsetX: number;
}

export function ReactionOverlay({ reactions }: { reactions: FloatingReaction[] }) {
  if (!reactions.length) return null;
  return (
    <div className="ed-reaction-layer" aria-hidden="true">
      {reactions.map((r) => (
        <span
          key={r.id}
          className="ed-floating-emoji"
          style={{ right: `${r.offsetX}px` }}
        >
          {r.emoji}
        </span>
      ))}
    </div>
  );
}
