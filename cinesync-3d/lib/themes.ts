import type { ThemePresetId } from "./types";

export interface ThemePalette {
  id: ThemePresetId;
  name: string;
  tagline: string;
  previewGradient: string;
  swatchPrimary: string;
  swatchAccent: string;
  /** Structural surfaces */
  background: string;
  fogColor: string;
  fogDensity: number;
  wall: string;
  wallAccent: string;
  slat: string;
  floor: string;
  riser: string;
  ceiling: string;
  /** Glowing architectural trims */
  aisleStrip: string;
  coveLight: string;
  sconceGlow: string;
  /** Seating & proscenium */
  seatFabric: string;
  seatFabricHover: string;
  seatFabricSelected: string;
  seatTrim: string;
  seatFrame: string;
  seatMetalness: number;
  seatRoughness: number;
  curtain: string;
  proscenium: string;
  screenFrame: string;
  /** Lighting rig */
  ambientColor: string;
  ambientBaseIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiBaseIntensity: number;
  houseLightColor: string;
  houseLightMaxIntensity: number;
  defaultSpotColor: string;
  /** Environment toggles */
  isOpenAir: boolean;
  showStars: boolean;
  showSkyline: boolean;
  showStringLights: boolean;
  showNeonGrid: boolean;
  showProjectorBeam: boolean;
}

export const THEATRE_THEMES: Record<ThemePresetId, ThemePalette> = {
  "classic-velvet": {
    id: "classic-velvet",
    name: "Classic Red Velvet",
    tagline: "Grand velvet auditorium & warm brass sconces",
    previewGradient: "linear-gradient(135deg, #2d0b14 0%, #7f1d2d 55%, #d4a056 100%)",
    swatchPrimary: "#881337",
    swatchAccent: "#eab308",
    background: "#090608",
    fogColor: "#0c0709",
    fogDensity: 0.022,
    wall: "#1d1014",
    wallAccent: "#2e161d",
    slat: "#3a1e21",
    floor: "#150a0d",
    riser: "#1e0d12",
    ceiling: "#0e080a",
    aisleStrip: "#f59e0b",
    coveLight: "#d97706",
    sconceGlow: "#fbbf24",
    seatFabric: "#6d172b",
    seatFabricHover: "#9f233f",
    seatFabricSelected: "#d97706",
    seatTrim: "#c89d54",
    seatFrame: "#1b1416",
    seatMetalness: 0.08,
    seatRoughness: 0.88,
    curtain: "#4f0d1c",
    proscenium: "#2a1a12",
    screenFrame: "#090809",
    ambientColor: "#ffdfb8",
    ambientBaseIntensity: 0.22,
    hemiSky: "#ffdfb8",
    hemiGround: "#280b12",
    hemiBaseIntensity: 0.35,
    houseLightColor: "#ffd199",
    houseLightMaxIntensity: 28,
    defaultSpotColor: "#f59e0b",
    isOpenAir: false,
    showStars: false,
    showSkyline: false,
    showStringLights: false,
    showNeonGrid: false,
    showProjectorBeam: true,
  },
  "cyberpunk-neon": {
    id: "cyberpunk-neon",
    name: "Cyberpunk Neon",
    tagline: "Synthwave cyan/magenta strips & dark grid walls",
    previewGradient: "linear-gradient(135deg, #070517 0%, #0e7490 50%, #db2777 100%)",
    swatchPrimary: "#06b6d4",
    swatchAccent: "#ec4899",
    background: "#05040d",
    fogColor: "#09061a",
    fogDensity: 0.028,
    wall: "#0d0f1f",
    wallAccent: "#181433",
    slat: "#1b2440",
    floor: "#080914",
    riser: "#101228",
    ceiling: "#060612",
    aisleStrip: "#22d3ee",
    coveLight: "#e879f9",
    sconceGlow: "#06b6d4",
    seatFabric: "#18182b",
    seatFabricHover: "#2a2050",
    seatFabricSelected: "#06b6d4",
    seatTrim: "#ec4899",
    seatFrame: "#090b14",
    seatMetalness: 0.32,
    seatRoughness: 0.45,
    curtain: "#170c2e",
    proscenium: "#0c1428",
    screenFrame: "#04060d",
    ambientColor: "#a5b4fc",
    ambientBaseIntensity: 0.24,
    hemiSky: "#67e8f9",
    hemiGround: "#3b0764",
    hemiBaseIntensity: 0.42,
    houseLightColor: "#c084fc",
    houseLightMaxIntensity: 26,
    defaultSpotColor: "#22d3ee",
    isOpenAir: false,
    showStars: false,
    showSkyline: false,
    showStringLights: false,
    showNeonGrid: true,
    showProjectorBeam: true,
  },
  "starlight-rooftop": {
    id: "starlight-rooftop",
    name: "Starlight Rooftop",
    tagline: "Open-air night sky, skyline & warm string lights",
    previewGradient: "linear-gradient(135deg, #070d1f 0%, #1e3a5f 55%, #f59e0b 100%)",
    swatchPrimary: "#38bdf8",
    swatchAccent: "#fcd34d",
    background: "#050914",
    fogColor: "#091226",
    fogDensity: 0.015,
    wall: "#151a26",
    wallAccent: "#202736",
    slat: "#2d3548",
    floor: "#171c26",
    riser: "#222938",
    ceiling: "#050914",
    aisleStrip: "#fde68a",
    coveLight: "#7dd3fc",
    sconceGlow: "#fbbf24",
    seatFabric: "#293344",
    seatFabricHover: "#3b4c68",
    seatFabricSelected: "#f59e0b",
    seatTrim: "#94a3b8",
    seatFrame: "#10141c",
    seatMetalness: 0.12,
    seatRoughness: 0.78,
    curtain: "#172030",
    proscenium: "#1c2230",
    screenFrame: "#0c1018",
    ambientColor: "#93c5fd",
    ambientBaseIntensity: 0.34,
    hemiSky: "#7dd3fc",
    hemiGround: "#1e1b26",
    hemiBaseIntensity: 0.55,
    houseLightColor: "#ffe4b5",
    houseLightMaxIntensity: 24,
    defaultSpotColor: "#60a5fa",
    isOpenAir: true,
    showStars: true,
    showSkyline: true,
    showStringLights: true,
    showNeonGrid: false,
    showProjectorBeam: true,
  },
  "minimalist-imax": {
    id: "minimalist-imax",
    name: "Minimalist IMAX",
    tagline: "Architectural graphite monolith & cool linear strips",
    previewGradient: "linear-gradient(135deg, #0b0c0e 0%, #272b33 55%, #e2e8f0 100%)",
    swatchPrimary: "#334155",
    swatchAccent: "#f1f5f9",
    background: "#07080a",
    fogColor: "#0a0c0f",
    fogDensity: 0.018,
    wall: "#15171b",
    wallAccent: "#1f2228",
    slat: "#292d35",
    floor: "#101114",
    riser: "#17191d",
    ceiling: "#0c0d10",
    aisleStrip: "#e2e8f0",
    coveLight: "#cbd5e1",
    sconceGlow: "#f8fafc",
    seatFabric: "#22262e",
    seatFabricHover: "#39414f",
    seatFabricSelected: "#e2e8f0",
    seatTrim: "#64748b",
    seatFrame: "#0e1013",
    seatMetalness: 0.18,
    seatRoughness: 0.62,
    curtain: "#111317",
    proscenium: "#131519",
    screenFrame: "#050507",
    ambientColor: "#e2e8f0",
    ambientBaseIntensity: 0.25,
    hemiSky: "#e2e8f0",
    hemiGround: "#18181b",
    hemiBaseIntensity: 0.36,
    houseLightColor: "#f1f5f9",
    houseLightMaxIntensity: 32,
    defaultSpotColor: "#cbd5e1",
    isOpenAir: false,
    showStars: false,
    showSkyline: false,
    showStringLights: false,
    showNeonGrid: false,
    showProjectorBeam: true,
  },
};

export const THEME_LIST: ThemePalette[] = [
  THEATRE_THEMES["classic-velvet"],
  THEATRE_THEMES["cyberpunk-neon"],
  THEATRE_THEMES["starlight-rooftop"],
  THEATRE_THEMES["minimalist-imax"],
];
