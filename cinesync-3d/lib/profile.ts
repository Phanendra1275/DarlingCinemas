import { AVATAR_COLORS, PROFILE_STORAGE_KEY } from "./constants";
import type { UserProfile } from "./types";

export function loadStoredProfile(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    // Prefer sessionStorage so opening two browser tabs lets testers use distinct identities
    const raw =
      window.sessionStorage.getItem(PROFILE_STORAGE_KEY) ??
      window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (typeof parsed.name === "string" && parsed.name.trim()) {
      return {
        name: parsed.name.trim().slice(0, 24),
        avatarColor:
          typeof parsed.avatarColor === "string" &&
          /^#[0-9a-fA-F]{6}$/.test(parsed.avatarColor)
            ? parsed.avatarColor
            : AVATAR_COLORS[0].hex,
      };
    }
  } catch {
    // Ignore storage read errors (e.g. private mode restrictions)
  }
  return null;
}

export function saveStoredProfile(profile: UserProfile): void {
  if (typeof window === "undefined") return;
  const clean: UserProfile = {
    name: profile.name.trim().slice(0, 24) || "Guest",
    avatarColor: profile.avatarColor,
  };
  try {
    window.sessionStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(clean));
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
}
