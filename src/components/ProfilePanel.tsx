"use client";

import React from "react";
import { SwipeSheet } from "./SwipeSheet";

export const JACKET_OPTIONS = [
  ["Slate", "#5d6b7a"],
  ["Ice", "#cfd6e0"],
  ["Cobalt", "#3b6ba5"],
  ["Forest", "#4d6b5e"],
  ["Obsidian", "#262b34"],
] as const;

export interface ProfilePanelProps {
  isOpen: boolean;
  onClose: () => void;
  name: string;
  onChangeName: (v: string) => void;
  gender: string;
  onChangeGender: (v: "Male" | "Female") => void;
  jacket: string;
  onChangeJacket: (color: string) => void;
  onSave: () => void;
  onResetProfile: () => void;
}

export function ProfilePanel({
  isOpen,
  onClose,
  name,
  onChangeName,
  gender,
  onChangeGender,
  jacket,
  onChangeJacket,
  onSave,
  onResetProfile,
}: ProfilePanelProps) {
  return (
    <SwipeSheet
      isOpen={isOpen}
      onClose={onClose}
      eyebrow="Your Presence"
      title="Customize Avatar"
      subtitle="Saved locally in this browser. No account required."
    >
      <div className="ed-avatar-stage" style={{ "--jacket": jacket } as React.CSSProperties}>
        <div className="avatar-head" />
        <div className="avatar-body" />
        <div className="avatar-legs" />
      </div>

      <label className="ed-field">
        <span className="ed-field-label">Display Name</span>
        <input
          type="text"
          className="ed-input"
          maxLength={24}
          value={name}
          onChange={(e) => onChangeName(e.target.value)}
          placeholder="Guest"
        />
      </label>

      <div className="ed-field">
        <span className="ed-field-label">Silhouette</span>
        <div className="ed-tabs" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={gender === "Male" ? "is-active" : ""}
            onClick={() => onChangeGender("Male")}
          >
            Classic A
          </button>
          <button
            type="button"
            className={gender === "Female" ? "is-active" : ""}
            onClick={() => onChangeGender("Female")}
          >
            Classic B
          </button>
        </div>
      </div>

      <div className="ed-section-label">
        <span>Jacket Tone</span>
      </div>
      <div className="ed-swatches" role="radiogroup" aria-label="Jacket tone">
        {JACKET_OPTIONS.map(([label, color]) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={jacket === color}
            className="ed-swatch-btn"
            onClick={() => onChangeJacket(color)}
          >
            <i style={{ background: color }} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        className="ed-btn-primary"
        style={{ width: "100%", marginTop: 22 }}
        onClick={onSave}
      >
        Save Preferences
      </button>

      <button
        type="button"
        className="ed-btn-danger"
        style={{ width: "100%", marginTop: 10 }}
        onClick={onResetProfile}
      >
        Clear Local Profile
      </button>
    </SwipeSheet>
  );
}
