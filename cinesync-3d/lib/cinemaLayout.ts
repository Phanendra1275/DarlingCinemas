import type { ScreenAspectRatio } from "./types";

export interface SeatSpec {
  id: string;
  row: string;
  rowIndex: number;
  column: number;
  /** World-space position at the base of the seat on its riser floor */
  position: [number, number, number];
  /** World-space eye POV when seated */
  eyePosition: [number, number, number];
  /** World-space cushion anchor where avatars sit */
  avatarPosition: [number, number, number];
  /** Default horizontal yaw (radians) turning the seated viewer slightly toward screen center */
  baseYaw: number;
}

export const HALL_DIMENSIONS = {
  width: 19.6,
  depth: 20.5,
  height: 10.2,
  frontWallZ: -10.8,
  backWallZ: 9.7,
  stageTopY: 0.52,
  stageFrontZ: -6.2,
} as const;

export const SCREEN_CONFIG = {
  /** Z-coordinate of the center of the curved screen arc */
  centerZ: -9.55,
  centerY: 4.45,
  /** Curvature radius; center of curvature lies behind audience at z = centerZ + radius */
  curveRadius: 24,
  /** Constant Image Height (CIH) cinema screen height */
  height: 6.75,
  widthByAspect: {
    "16:9": 12.0,
    "21:9": 15.75,
  } satisfies Record<ScreenAspectRatio, number>,
  horizontalSegments: 48,
} as const;

export const ROW_LABELS = ["A", "B", "C", "D"] as const;
export const SEAT_X_POSITIONS = [
  -5.0, -3.78, -2.56, -1.34, 1.34, 2.56, 3.78, 5.0,
] as const;

export const RISER_CONFIG = {
  firstRowZ: -1.75,
  rowDepth: 2.15,
  riserHeight: 0.44,
  riserWidth: 16.4,
  riserPaddingBack: 1.4,
} as const;

export const SEATS: SeatSpec[] = ROW_LABELS.flatMap((row, rowIndex) => {
  const floorY = rowIndex * RISER_CONFIG.riserHeight;
  const seatZ = RISER_CONFIG.firstRowZ + rowIndex * RISER_CONFIG.rowDepth;

  return SEAT_X_POSITIONS.map((x, idx) => {
    const column = idx + 1;
    const dx = -x;
    const dz = SCREEN_CONFIG.centerZ - seatZ;
    // Camera looks down -Z when yaw = 0; positive yaw turns left (+CCW around Y)
    const baseYaw = Math.atan2(-dx, -dz) * 0.65;

    return {
      id: `${row}${column}`,
      row,
      rowIndex,
      column,
      position: [x, floorY, seatZ],
      eyePosition: [x, floorY + 1.24, seatZ - 0.04],
      avatarPosition: [x, floorY + 0.44, seatZ + 0.04],
      baseYaw,
    };
  });
});

export const SEAT_BY_ID: ReadonlyMap<string, SeatSpec> = new Map(
  SEATS.map((seat) => [seat.id, seat])
);

/** Priority order when auto-assigning a new participant the best open seat */
export const PREFERRED_SEAT_ORDER: readonly string[] = [
  "B4", "B5", "C4", "C5", "B3", "B6", "C3", "C6",
  "A4", "A5", "D4", "D5", "B2", "B7", "C2", "C7",
  "A3", "A6", "D3", "D6", "B1", "B8", "C1", "C8",
  "A2", "A7", "D2", "D7", "A1", "A8", "D1", "D8",
];

export const OVERVIEW_CAMERA = {
  position: [0, 4.3, 8.2] as [number, number, number],
  target: [0, 3.85, -9.55] as [number, number, number],
} as const;

export const PROJECTOR_POSITION: [number, number, number] = [0, 6.95, 9.25];

export function isValidSeatId(seatId: string): boolean {
  return SEAT_BY_ID.has(seatId);
}

export function getScreenTargetWidth(aspectRatio: ScreenAspectRatio): number {
  return SCREEN_CONFIG.widthByAspect[aspectRatio];
}

export function pickFirstAvailableSeat(occupiedIds: Set<string>): string | null {
  for (const candidate of PREFERRED_SEAT_ORDER) {
    if (!occupiedIds.has(candidate)) {
      return candidate;
    }
  }
  return null;
}
