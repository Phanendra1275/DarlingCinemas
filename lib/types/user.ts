export type DarlingUserProfile = {
    id: string;
    name: string;
    gender: "Male" | "Female";
    avatarType: "Male" | "Female";
    jacket?: string;
    createdAt: string;
    lastSeenAt: string;
};

export type DarlingSession = {
    userId: string;
    remembered: boolean;
    createdAt: string;
};

export type DarlingPreferences = {
    quality?: "Performance" | "Adaptive" | "Ultra";
    reducedMotion?: boolean;
    highRefresh?: boolean;
    lightingPreset?: "Auto" | "Lights On" | "Dim" | "Movie Dark";
    displayMode?: "Vision HDR" | "Q-Luxon HDR" | "Reference DCI" | "Vivid LED";
    audioMode?: "Spatial 3D" | "Dialogue" | "Night Mode" | "Stereo";
};
