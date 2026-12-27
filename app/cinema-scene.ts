import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  buildFoyer,
  WING_FLOOR_Y,
  WING_OBSTACLES,
  SIDE_PORTAL_Z,
  SIDE_PORTAL_HALF_W,
  SIDE_PORTAL_HEIGHT,
  HALL_WALL_X,
  CAFE_BOUNDS,
  WC_BOUNDS,
  type FoyerBundle,
} from './cinema-foyer';

export {
  WING_FLOOR_Y,
  WING_OBSTACLES,
  SIDE_PORTAL_Z,
  SIDE_PORTAL_HALF_W,
  HALL_WALL_X,
  CAFE_BOUNDS,
  WC_BOUNDS,
};
export type { FoyerBundle };
export type SnackItem = 'popcorn' | 'latte' | 'nachos' | 'soda' | 'combo';

// 19 atmospheric seated moviegoers strictly at outer corners (3–4 per row; center 48 seats stay open!)
export const NPC_SEAT_IDS = [
  'A1', 'A2', 'A12',
  'B1', 'B11', 'B12',
  'C1', 'C2', 'C12',
  'D1', 'D11', 'D12',
  'E1', 'E2', 'E11', 'E12',
  'F1', 'F11', 'F12',
] as const;

// Grand cathedral-scale Q-Luxon Direct-View Cinema LED Auditorium
export const ROOM = { width: 22.0, depth: 22.2, height: 8.2, front: -6.2, back: 16.0 };

// Curved wall-to-wall Q-Luxon LED wall framing the front of the hall
export const ARC_CENTER_Z = 22.0;
export const SCREEN_RADIUS = 27.5;
export const SCREEN = {
  width: 18.6,
  height: 7.45,
  y: 4.02,
  z: ARC_CENTER_Z - SCREEN_RADIUS, // -5.50 at center, sweeping forward to -3.88 at edges
  curve: 1.62,
};

// Organized military-precision straight stadium seating: 6 rows (A..F) × 12 complete recliners = 72 seats
const W = 1.06;
export const NUM_SEATS_PER_ROW = 12;
export const NUM_ROWS = 6;
export const THEATRE_CONFIG = {
  seatWidth: W,
  seatDepth: 1.02,
  seatGapX: 0.14,
  rowPitch: 2.15,
  riserHeight: 0.46,
  stairsPerRiser: 3,
  stairRise: 0.46 / 3,
  stairDepth: 0.22,
  sideAisleWidth: 2.35,
  mainAisleWidth: 0,
  seatCenterSpacingX: W + 0.14,
};

export const TOTAL_ROW_WIDTH = NUM_SEATS_PER_ROW * W + (NUM_SEATS_PER_ROW - 1) * THEATRE_CONFIG.seatGapX; // 14.26m
export const SEAT_HALF_W = TOTAL_ROW_WIDTH / 2; // 7.13m (wide 3.87m side aisles on left & right!)
const START_X = -SEAT_HALF_W + W / 2;
export const Z_OFFSET = 1.05; // Row A center (+3.88m..0.00m wide blue-lit front promenade!)

export const RISER_STARTS = Array.from(
  { length: NUM_ROWS - 1 },
  (_, i) => Z_OFFSET + (i + 1) * THEATRE_CONFIG.rowPitch - 1.08
);

export type SeatData = {
  id: string;
  row: number;
  col: number;
  position: T.Vector3;
  rotation: number;
  interactionPoint: T.Vector3;
  sitPosition: T.Vector3;
  sitRotation: number;
  cameraPosition: T.Vector3;
  cameraTarget: T.Vector3;
  occupancyState: 'free' | 'occupied';
};

export const seats: SeatData[] = [];
for (let row = 0; row < NUM_ROWS; row++) {
  for (let col = 0; col < NUM_SEATS_PER_ROW; col++) {
    const x = START_X + col * THEATRE_CONFIG.seatCenterSpacingX;
    const y = row * THEATRE_CONFIG.riserHeight;
    const z = Z_OFFSET + row * THEATRE_CONFIG.rowPitch;
    seats.push({
      id: `${String.fromCharCode(65 + row)}${col + 1}`,
      row,
      col,
      position: new T.Vector3(x, y, z),
      rotation: 0,
      interactionPoint: new T.Vector3(x, y, z - 0.8),
      sitPosition: new T.Vector3(x, y - 0.12, z + 0.08),
      sitRotation: 0,
      cameraPosition: new T.Vector3(x, y + 1.18, z + 0.04),
      cameraTarget: new T.Vector3(0, SCREEN.y, SCREEN.z),
      occupancyState: 'free',
    });
  }
}

export function floorHeight(z: number, x = 0) {
  if (Math.abs(x) > ROOM.width / 2 - 0.05) return WING_FLOOR_Y;
  for (let row = NUM_ROWS - 1; row >= 1; row--) {
    const p_start = RISER_STARTS[row - 1];
    const p_stairs_start = p_start - THEATRE_CONFIG.stairsPerRiser * THEATRE_CONFIG.stairDepth;
    if (z >= p_start) return row * THEATRE_CONFIG.riserHeight;
    if (z >= p_stairs_start) {
      if (Math.abs(x) >= SEAT_HALF_W) {
        const progress = (z - p_stairs_start) / (p_start - p_stairs_start);
        return (row - 1) * THEATRE_CONFIG.riserHeight + progress * THEATRE_CONFIG.riserHeight;
      }
      return (row - 1) * THEATRE_CONFIG.riserHeight;
    }
  }
  return 0;
}

/**
 * Generates a smooth concave cylindrical LED screen geometry wrapping around (0, ARC_CENTER_Z).
 */
export function createCurvedScreenGeometry(
  width: number,
  height: number,
  radiusOffset = 0,
  segX = 64,
  segY = 12
) {
  const r = SCREEN_RADIUS + radiusOffset;
  const halfAngle = Math.asin(Math.min(0.95, (width * 0.5) / SCREEN_RADIUS));
  const geo = new T.PlaneGeometry(1, height, segX, segY);
  const pos = geo.getAttribute('position') as T.BufferAttribute;
  const uv = geo.getAttribute('uv') as T.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const theta = (u - 0.5) * 2.0 * halfAngle;
    const x = r * Math.sin(theta);
    const z = ARC_CENTER_Z - r * Math.cos(theta) - SCREEN.z;
    pos.setX(i, x);
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCeilingTileTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#0c1017';
  ctx.fillRect(0, 0, 512, 512);
  for (let gx = 0; gx < 8; gx++) {
    for (let gy = 0; gy < 8; gy++) {
      const shade = 11 + ((gx * 5 + gy * 9) % 6);
      ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 8})`;
      ctx.fillRect(gx * 64 + 1, gy * 64 + 1, 62, 62);
    }
  }
  ctx.strokeStyle = 'rgba(2, 4, 8, 0.85)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function createCarpetTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#0e182b';
  ctx.fillRect(0, 0, 256, 256);
  // Subtle geometric chevron weave matching modern cinema carpet
  ctx.fillStyle = 'rgba(6, 10, 18, 0.55)';
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 32, y + 18);
      ctx.lineTo(x + 48, y + 40);
      ctx.lineTo(x + 32, y + 34);
      ctx.lineTo(x + 16, y + 40);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 151) % 256;
    const v = 14 + (i % 14);
    ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 24})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(9, 9);
  return tex;
}

function createSoftGlowSpriteTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 128);
  g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 224, 168, 0.7)');
  g.addColorStop(0.55, 'rgba(255, 196, 120, 0.16)');
  g.addColorStop(1, 'rgba(255, 196, 120, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * Iconic geometric diagonal blue neon wall signage (inspired by the reference photo).
 */
function createSideWallFeatureTexture() {
  const cv = document.createElement('canvas');
  cv.width = 1280;
  cv.height = 720;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#060910';
  ctx.fillRect(0, 0, 1280, 720);

  // Subtle ambient royal-blue glow behind the diagonal frame
  const aura = ctx.createRadialGradient(640, 360, 40, 640, 360, 620);
  aura.addColorStop(0, 'rgba(32, 92, 255, 0.34)');
  aura.addColorStop(0.6, 'rgba(18, 46, 145, 0.18)');
  aura.addColorStop(1, 'rgba(6, 9, 16, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 1280, 720);

  // Outer angled hexagonal LED neon perimeter frame
  const drawFrame = (stroke: string, lw: number, blur: number) => {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.shadowColor = '#2563eb';
    ctx.shadowBlur = blur;
    ctx.beginPath();
    ctx.moveTo(140, 690);
    ctx.lineTo(310, 80);
    ctx.lineTo(950, 80);
    ctx.lineTo(1160, 310);
    ctx.lineTo(930, 690);
    ctx.stroke();
    ctx.restore();
  };
  drawFrame('rgba(56, 120, 255, 0.55)', 14, 34);
  drawFrame('#60a5ff', 5, 16);

  // Crisp parallel diagonal light accent louvers
  ctx.save();
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.72)';
  ctx.shadowColor = '#3b82f6';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 4;
  for (const dx of [250, 400, 550, 700, 850]) {
    ctx.beginPath();
    ctx.moveTo(dx - 80, 680);
    ctx.lineTo(dx + 115, 86);
    ctx.stroke();
  }
  ctx.restore();

  // Backlit Q-LUXON architectural wall sign
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 132px "Space Grotesk", Arial, Helvetica, sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#60a5ff';
  ctx.shadowColor = '#3b82f6';
  ctx.shadowBlur = 32;
  ctx.strokeText('Q-LUXON', 640, 355);
  ctx.fillStyle = '#070b14';
  ctx.shadowBlur = 0;
  ctx.fillText('Q-LUXON', 640, 355);

  ctx.font = '600 22px Arial, Helvetica, sans-serif';
  ctx.fillStyle = 'rgba(191, 219, 254, 0.85)';
  ctx.fillText('E T E R N A L   D R A F T   S T U D I O S', 640, 448);
  ctx.restore();

  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createQluxonWelcomeTexture() {
  const c = document.createElement('canvas');
  c.width = 1920;
  c.height = 770;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 1920, 770);
  bg.addColorStop(0, '#071c4a');
  bg.addColorStop(0.28, '#0c46b0');
  bg.addColorStop(0.5, '#1b82ff');
  bg.addColorStop(0.76, '#0a3a98');
  bg.addColorStop(1, '#051436');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  const centerGlow = ctx.createRadialGradient(960, 395, 40, 960, 395, 820);
  centerGlow.addColorStop(0, 'rgba(145, 224, 255, 0.78)');
  centerGlow.addColorStop(0.35, 'rgba(46, 152, 255, 0.38)');
  centerGlow.addColorStop(1, 'rgba(6, 20, 62, 0.0)');
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, c.width, c.height);

  const drawShard = (pts: [number, number][], c1: string, c2: string, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    const g = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(205, 242, 255, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  };

  drawShard([[110, 800], [500, -40], [660, -40], [320, 800]], '#0b2f7d', '#58c9ff', 0.68);
  drawShard([[255, 800], [725, -40], [825, -40], [405, 800]], '#7be2ff', '#1658cf', 0.45);
  drawShard([[1130, -40], [1660, 800], [1460, 800], [1000, -40]], '#0b358f', '#42beff', 0.58);
  drawShard([[1310, 800], [1860, 110], [1940, 270], [1490, 800]], '#63dbff', '#0c2f78', 0.5);
  drawShard([[720, 800], [1280, -40], [1390, -40], [860, 800]], '#1245a8', '#7ce7ff', 0.4);

  for (let i = 0; i < 200; i++) {
    const sx = (i * 197 + 31) % 1920;
    const sy = (i * 113 + 47) % 770;
    const sr = i % 4 === 0 ? 2.5 : 1.3;
    ctx.fillStyle = `rgba(220, 244, 255, ${0.22 + (i % 5) * 0.14})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const vig = ctx.createRadialGradient(960, 385, 380, 960, 385, 1180);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2, 8, 24, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = 'rgba(0, 20, 65, 0.65)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 8;
  const chrome = ctx.createLinearGradient(0, 300, 0, 460);
  chrome.addColorStop(0, '#ffffff');
  chrome.addColorStop(0.45, '#eef5fc');
  chrome.addColorStop(0.55, '#9ab2cc');
  chrome.addColorStop(1, '#e6eef7');
  ctx.fillStyle = chrome;
  ctx.font = '800 138px "Space Grotesk", Arial, Helvetica, sans-serif';
  ctx.fillText('Q-LUXON', 960, 384);
  ctx.restore();

  ctx.fillStyle = 'rgba(240, 248, 255, 0.92)';
  ctx.font = '600 22px Arial, Helvetica, sans-serif';
  ctx.fillText('E T E R N A L   D R A F T   S T U D I O S   ·   L E D   H D R', 960, 492);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const sz = 92;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 25, 80, 0.6)';
      ctx.shadowBlur = 22;
      ctx.drawImage(img, 960 - sz / 2, 186, sz, sz);
      ctx.restore();
      tex.needsUpdate = true;
    };
    img.src = '/logo.png';
  }
  return tex;
}

export function buildCinema(scene: T.Scene) {
  const materials: T.Material[] = [];
  const geometries = new Map<string, T.BufferGeometry>();
  const mat = (color: string, roughness = 0.7, metalness = 0) => {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness });
    materials.push(m);
    return m;
  };

  const wall = mat('#060910', 0.95, 0.04);
  const trim = mat('#05070b', 0.45, 0.58);
  const steel = mat('#4b5a70', 0.28, 0.88);
  const ceilingTex = createCeilingTileTexture();
  const ceilingMat = new T.MeshStandardMaterial({ map: ceilingTex, roughness: 0.92, metalness: 0.06 });
  materials.push(ceilingMat);

  const carpetTex = createCarpetTexture();
  const floor = new T.MeshStandardMaterial({ map: carpetTex, roughness: 0.94, metalness: 0.04 });
  materials.push(floor);

  // Plush deep slate-navy/charcoal theatre recliners matching Photo 2!
  const seatLeather = mat('#1d2638', 0.42, 0.16);
  const seatCushion = mat('#283349', 0.38, 0.18);
  const seatRim = mat('#364460', 0.24, 0.35);
  const base = mat('#0b0e15', 0.52, 0.35);

  const glow = new T.MeshBasicMaterial({ color: '#ffd996' });
  const stepGlow = new T.MeshBasicMaterial({ color: '#2563ff' });
  const screenBackGlowMat = new T.MeshBasicMaterial({ color: '#1b6be8', transparent: true, opacity: 0.34, depthWrite: false });
  const sconceGlowTex = createSoftGlowSpriteTexture();
  const sconceGlowMat = new T.MeshBasicMaterial({ map: sconceGlowTex, color: '#ffd28a', transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false });
  const downlightMat = new T.MeshBasicMaterial({ color: '#ffe4b0', transparent: true, opacity: 0.92 });
  materials.push(glow, stepGlow, screenBackGlowMat, sconceGlowMat, downlightMat);

  function box(parent: T.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, m: T.Material, r = 0) {
    const key = [w, h, d, r].join('/');
    let geo = geometries.get(key);
    if (!geo) {
      geo = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d);
      geometries.set(key, geo);
    }
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const collision: T.Object3D[] = [];

  // Sweeping dark royal-blue carpet floor across entire auditorium
  box(scene, ROOM.width + 2, 0.2, ROOM.depth + 2, 0, -0.1, 4.8, floor);

  // Clean curved front stage lip with thin blue LED edge strip (matches right edge of Photo 2!)
  const stageLipGeo = createCurvedScreenGeometry(SCREEN.width + 0.8, 0.28, -0.02, 56, 1);
  const stageLip = new T.Mesh(stageLipGeo, trim);
  stageLip.position.set(0, 0.14, SCREEN.z);
  scene.add(stageLip);
  const stageLedGeo = createCurvedScreenGeometry(SCREEN.width + 0.8, 0.03, -0.05, 56, 1);
  const stageLed = new T.Mesh(stageLedGeo, stepGlow);
  stageLed.position.set(0, 0.04, SCREEN.z);
  scene.add(stageLed);

  // Crisp straight stadium tiers (Rows B..F) + glowing royal-blue stepped side aisles!
  const riserWidth = ROOM.width - 0.3;
  for (let row = 1; row < NUM_ROWS; row++) {
    const p_start = RISER_STARTS[row - 1];
    const p_stairs_start = p_start - THEATRE_CONFIG.stairsPerRiser * THEATRE_CONFIG.stairDepth;
    const depth = ROOM.back - p_start;
    const tierH = row * THEATRE_CONFIG.riserHeight;
    const y_center = tierH / 2;

    // Flat solid stadium platform running cleanly wall-to-wall under the seats
    collision.push(box(scene, riserWidth, tierH, depth, 0, y_center, p_start + depth / 2, floor));

    // Crisp recessed royal-blue LED nose strip along the exact front edge of each row tier
    box(scene, TOTAL_ROW_WIDTH + 0.2, 0.026, 0.03, 0, tierH - 0.013, p_start - 0.012, stepGlow);
    // Brushed steel divider rail edging the step corner
    box(scene, 0.035, 0.022, depth, -SEAT_HALF_W - 0.04, tierH + 0.011, p_start + depth / 2, steel);
    box(scene, 0.035, 0.022, depth, SEAT_HALF_W + 0.04, tierH + 0.011, p_start + depth / 2, steel);

    // Glowing blue side aisle steps on BOTH left and right (3 crisp intermediate steps per row!)
    const stairCenterX = SEAT_HALF_W + THEATRE_CONFIG.sideAisleWidth / 2;
    for (const s of [-1, 1]) {
      for (let st = 0; st < THEATRE_CONFIG.stairsPerRiser; st++) {
        const sy = (row - 1) * THEATRE_CONFIG.riserHeight + (st + 1) * THEATRE_CONFIG.stairRise;
        const sz = p_stairs_start + st * THEATRE_CONFIG.stairDepth + THEATRE_CONFIG.stairDepth / 2;
        box(scene, THEATRE_CONFIG.sideAisleWidth, sy, THEATRE_CONFIG.stairDepth, s * stairCenterX, sy / 2, sz, floor);
        // Electric blue step LED strip glowing brilliantly underneath each tread (exact Photo 2 look!)
        box(scene, THEATRE_CONFIG.sideAisleWidth - 0.04, 0.038, 0.026, s * stairCenterX, sy - 0.022, sz - THEATRE_CONFIG.stairDepth / 2 - 0.01, stepGlow);
        box(scene, THEATRE_CONFIG.sideAisleWidth, 0.018, 0.03, s * stairCenterX, sy + 0.009, sz - THEATRE_CONFIG.stairDepth / 2 + 0.015, steel);
      }
      // Side blue stair edge guide strip running cleanly along outer carpet edge
      box(scene, 0.03, 0.022, THEATRE_CONFIG.stairsPerRiser * THEATRE_CONFIG.stairDepth, s * (SEAT_HALF_W + THEATRE_CONFIG.sideAisleWidth), tierH - 0.14, p_stairs_start + (THEATRE_CONFIG.stairsPerRiser * THEATRE_CONFIG.stairDepth) / 2, stepGlow);
    }
  }

  // Front & rear cathedral acoustic walls (rear wall is COMPLETELY CLOSED)
  collision.push(
    box(scene, ROOM.width + 1, ROOM.height, 0.3, 0, ROOM.height / 2, ROOM.front, wall),
    box(scene, ROOM.width + 1, ROOM.height, 0.3, 0, ROOM.height / 2, ROOM.back, wall)
  );

  // Side matte obsidian walls split cleanly around the Left (Café) & Right (Restrooms) front exit portals
  const wallFeatureTex = createSideWallFeatureTexture();
  const wallFeatureMat = new T.MeshBasicMaterial({ map: wallFeatureTex, toneMapped: false });
  materials.push(wallFeatureMat);

  const frontSegD = (SIDE_PORTAL_Z - SIDE_PORTAL_HALF_W) - (ROOM.front - 0.15); // 2.60m
  const frontSegZ = (SIDE_PORTAL_Z - SIDE_PORTAL_HALF_W + ROOM.front - 0.15) / 2;
  const rearSegD = (ROOM.back + 0.2) - (SIDE_PORTAL_Z + SIDE_PORTAL_HALF_W); // 17.55m
  const rearSegZ = (ROOM.back + 0.2 + SIDE_PORTAL_Z + SIDE_PORTAL_HALF_W) / 2;
  const sideLintelH = ROOM.height - SIDE_PORTAL_HEIGHT;
  const sideLintelY = SIDE_PORTAL_HEIGHT + sideLintelH / 2;

  for (const s of [-1, 1]) {
    const wx = s * (ROOM.width / 2);
    collision.push(
      box(scene, 0.3, ROOM.height, frontSegD, wx, ROOM.height / 2, frontSegZ, wall),
      box(scene, 0.3, ROOM.height, rearSegD, wx, ROOM.height / 2, rearSegZ, wall),
      box(scene, 0.3, sideLintelH, SIDE_PORTAL_HALF_W * 2, wx, sideLintelY, SIDE_PORTAL_Z, wall)
    );

    // Giant backlit diagonal neon-blue Q-LUXON feature spanning the angled stadium rake
    const feat = new T.Mesh(new T.PlaneGeometry(11.4, 6.2), wallFeatureMat);
    feat.position.set(s * (ROOM.width / 2 - 0.18), 4.35, 5.2);
    feat.rotation.y = (-s * Math.PI) / 2;
    scene.add(feat);
  }

  // Acoustic tiled ceiling + warm-amber recessed ceiling spotlights (warm vs electric-blue contrast!)
  const ceilMesh = new T.Mesh(new T.PlaneGeometry(ROOM.width + 2, ROOM.depth + 2), ceilingMat);
  ceilMesh.rotation.x = Math.PI / 2;
  ceilMesh.position.set(0, ROOM.height - 0.05, 4.9);
  scene.add(ceilMesh);

  const downGeo = new T.CircleGeometry(0.065, 14);
  for (const x of [-6.8, -2.3, 2.3, 6.8]) {
    for (const z of [-1.8, 3.2, 8.2]) {
      const dot = new T.Mesh(downGeo, downlightMat);
      dot.rotation.x = Math.PI / 2;
      dot.position.set(x, ROOM.height - 0.075, z);
      scene.add(dot);
      const halo = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), sconceGlowMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.set(x, ROOM.height - 0.09, z);
      scene.add(halo);
    }
  }

  // Colossal Wall-to-Wall Curved Q-Luxon Direct-View Cinema LED Wall
  const screenBackGlow = new T.Mesh(new T.PlaneGeometry(SCREEN.width + 3.0, SCREEN.height + 1.6), screenBackGlowMat);
  screenBackGlow.position.set(0, SCREEN.y, SCREEN.z - 0.18);
  scene.add(screenBackGlow);

  const backingGeo = createCurvedScreenGeometry(SCREEN.width + 0.18, SCREEN.height + 0.14, 0.09, 64, 12);
  const backingMesh = new T.Mesh(backingGeo, trim);
  backingMesh.position.set(0, SCREEN.y, SCREEN.z);
  scene.add(backingMesh);

  const screenGeo = createCurvedScreenGeometry(SCREEN.width, SCREEN.height, 0, 64, 12);
  const welcome = createQluxonWelcomeTexture();
  const screen = new T.Mesh(screenGeo, new T.MeshBasicMaterial({ map: welcome, toneMapped: false }));
  screen.position.set(0, SCREEN.y, SCREEN.z);
  scene.add(screen);

  // Subtle Q-LUXON hairline plaque on stage apron
  const badgeCv = document.createElement('canvas');
  badgeCv.width = 512; badgeCv.height = 64;
  const bctx = badgeCv.getContext('2d')!;
  bctx.fillStyle = '#06090f'; bctx.fillRect(0, 0, 512, 64);
  bctx.fillStyle = '#7cc4ff'; bctx.beginPath(); bctx.arc(82, 32, 5, 0, Math.PI * 2); bctx.fill();
  bctx.fillStyle = '#e6f1ff'; bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
  bctx.font = '700 20px "Space Grotesk", Arial, sans-serif';
  bctx.fillText('Q-LUXON  LED  ·  HDR', 274, 33);
  const badgeTex = new T.CanvasTexture(badgeCv);
  badgeTex.colorSpace = T.SRGBColorSpace;
  const badgeMat = new T.MeshBasicMaterial({ map: badgeTex, toneMapped: false });
  materials.push(badgeMat);
  const badgeMesh = new T.Mesh(new T.PlaneGeometry(1.16, 0.145), badgeMat);
  badgeMesh.position.set(0, 0.145, SCREEN.z + 0.12);
  scene.add(badgeMesh);

  // 72 COMPLETE, IDENTICAL, PLUSH STADIUM RECLINERS (grounded, padded arms, cupholders — zero floating pieces!)
  const chairs: T.Group[] = [];
  const seatHalos: Record<string, T.MeshBasicMaterial> = {};
  const haloGeo = new T.RingGeometry(0.51, 0.56, 28);
  const pedGeo = new T.BoxGeometry(0.76, 0.24, 0.72);
  const cushionGeo = new RoundedBoxGeometry(0.78, 0.2, 0.74, 2, 0.06);
  const backGeo = new RoundedBoxGeometry(0.8, 0.78, 0.22, 2, 0.07);
  const crownGeo = new RoundedBoxGeometry(0.76, 0.2, 0.16, 2, 0.065);
  const armGeo = new RoundedBoxGeometry(0.16, 0.42, 0.84, 2, 0.05);
  const cupGeo = new T.CylinderGeometry(0.05, 0.048, 0.02, 14);
  const wellGeo = new T.CylinderGeometry(0.038, 0.038, 0.022, 14);

  for (const seat of seats) {
    const c = new T.Group();
    c.position.copy(seat.position);
    c.userData.seat = seat.id;
    scene.add(c);
    chairs.push(c);

    // Subtle interactive floor halo ring
    const haloMat = new T.MeshBasicMaterial({ color: '#7cc4ff', transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false });
    materials.push(haloMat);
    seatHalos[seat.id] = haloMat;
    const halo = new T.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(0, 0.02, 0);
    c.add(halo);

    // Solid pedestal + seat + reclined back + plush headrest + thick cupholder armrests
    const ped = new T.Mesh(pedGeo, base); ped.position.set(0, 0.12, 0); c.add(ped);
    const cush = new T.Mesh(cushionGeo, seatCushion); cush.position.set(0, 0.33, -0.05); c.add(cush);
    const back = new T.Mesh(backGeo, seatLeather); back.position.set(0, 0.72, 0.3); back.rotation.x = -0.14; c.add(back);
    const crown = new T.Mesh(crownGeo, seatRim); crown.position.set(0, 1.07, 0.34); crown.rotation.x = -0.12; c.add(crown);
    for (const s of [-1, 1]) {
      const arm = new T.Mesh(armGeo, seatLeather); arm.position.set(s * 0.45, 0.43, -0.02); c.add(arm);
      const cup = new T.Mesh(cupGeo, steel); cup.position.set(s * 0.45, 0.642, -0.31); c.add(cup);
      const well = new T.Mesh(wellGeo, base); well.position.set(s * 0.45, 0.644, -0.31); c.add(well);
    }
  }

  // Balanced lighting: electric-blue stair/wall bounce + subtle warm ceiling accent + strong screen wash
  const hemi = new T.HemisphereLight('#7ab6ff', '#0b162d', 0.92); scene.add(hemi);
  const key = new T.DirectionalLight('#b9dcff', 0.9);
  key.position.set(0, 6.8, -3.5);
  scene.add(key);

  const lamps: T.PointLight[] = [];
  for (const s of [-1, 1]) {
    for (const z of [2.5, 7.5]) {
      const l = new T.PointLight('#2b6dff', 18, 13, 1.8);
      l.position.set(s * 8.6, 2.2, z);
      scene.add(l);
      lamps.push(l);
    }
    // Subtle warm ceiling accent right above the side aisles
    const warmL = new T.PointLight('#ffd28a', 7, 10, 2);
    warmL.position.set(s * 6.5, 6.8, 3.0);
    scene.add(warmL);
  }

  const leftSpill = new T.PointLight('#1470ff', 24, 28, 1.5); leftSpill.position.set(-6.8, 3.6, -2.2); scene.add(leftSpill);
  const centerSpill = new T.PointLight('#289eff', 42, 36, 1.4); centerSpill.position.set(0, 3.8, -1.6); scene.add(centerSpill);
  const rightSpill = new T.PointLight('#1470ff', 24, 28, 1.5); rightSpill.position.set(6.8, 3.6, -2.2); scene.add(rightSpill);
  const ceilWash = new T.PointLight('#2a94ff', 20, 24, 1.6); ceilWash.position.set(0, 6.9, -2.6); scene.add(ceilWash);

  const loungeLamp = new T.PointLight('#8ac4ff', 10, 14, 2);
  loungeLamp.position.set(0, 6.2, 13.8);
  scene.add(loungeLamp);

  const foyer = buildFoyer(scene, welcome);
  collision.push(...foyer.collision);

  // Spawn 19 atmospheric seated moviegoers at outer corners of every row (A–F, 3–4/row)
  const npcColors = ['#334155', '#7c2d12', '#1e3a5f', '#4c1d95', '#14532d', '#831843', '#3f3f46', '#0f766e', '#6b21a8', '#713f12'];
  const npcAudience: Array<{ root: T.Group; baseY: number; arms: T.Group[]; phase: number }> = [];
  NPC_SEAT_IDS.forEach((seatId, idx) => {
    const s = seats.find((item) => item.id === seatId);
    if (!s) return;
    const npc = createAvatar(npcColors[idx % npcColors.length], idx % 2 === 0 ? 'Male' : 'Female');
    npc.root.position.copy(s.sitPosition);
    npc.root.rotation.y = s.sitRotation;
    npc.legs.forEach((l) => { l.rotation.x = 1.4; });
    npc.knees.forEach((k) => { k.rotation.x = -1.4; });
    npc.arms.forEach((a) => { a.rotation.x = -0.35; });
    scene.add(npc.root);
    npcAudience.push({ root: npc.root, baseY: s.sitPosition.y, arms: npc.arms, phase: idx * 0.9 });

    // A few guests already enjoying popcorn/drinks in their recliner tray
    if (idx % 4 === 1) {
      const tray = createSnacks(idx % 8 === 1 ? 'popcorn' : 'soda');
      tray.scale.setScalar(0.5);
      tray.position.set(s.position.x + 0.44, s.position.y + 0.66, s.position.z - 0.18);
      scene.add(tray);
    }
  });

  // Spawn 2 café barista staff behind the Draft Espresso & Snack Bar (inside westGroup so hidden when door closed!)
  const apronMat = mat('#11141c', 0.85, 0.05);
  const collarMat = mat('#f4f6fa', 0.6, 0.05);
  const tagMat = mat('#cfa15e', 0.3, 0.78);
  const tabletMat = mat('#0e1522', 0.28, 0.55);
  const cafeWorkers: Array<{ root: T.Group; arms: T.Group[]; phase: number; role: 'espresso' | 'counter' }> = [];

  const workerSpecs: Array<{ z: number; color: string; gender: 'Male' | 'Female'; role: 'espresso' | 'counter' }> = [
    { z: -3.45, color: '#2b3d35', gender: 'Male', role: 'espresso' },
    { z: -0.45, color: '#5c2832', gender: 'Female', role: 'counter' },
  ];
  workerSpecs.forEach((spec, idx) => {
    const w = createAvatar(spec.color, spec.gender);
    w.root.position.set(-17.82, 0, spec.z);
    w.root.rotation.y = -Math.PI / 2; // face +X east straight across bar counter toward guests!
    // Barista apron + white shirt collar + brass name tag
    box(w.root, 0.48, 0.66, 0.05, 0, 0.88, -0.155, apronMat, 0.01);
    box(w.root, 0.24, 0.09, 0.05, 0, 1.44, -0.152, collarMat, 0.008);
    box(w.root, 0.1, 0.045, 0.02, -0.12, 1.24, -0.185, tagMat, 0.004);
    if (spec.role === 'counter') {
      // Dark POS order tablet held cleanly in right hand
      box(w.arms[1], 0.22, 0.16, 0.022, 0, -0.52, -0.12, tabletMat, 0.008);
    }
    foyer.westGroup.add(w.root);
    cafeWorkers.push({ root: w.root, arms: w.arms, phase: idx * 2.1, role: spec.role });
  });

  return {
    screen,
    welcome,
    badgeTex,
    ceilingTex,
    carpetTex,
    sconceGlowTex,
    sconceGlowMat,
    wallFeatureTex,
    downlightMat,
    chairs,
    collision,
    hemi,
    key,
    lamps,
    leftSpill,
    centerSpill,
    rightSpill,
    ceilWash,
    glow,
    stepGlow,
    screenBackGlow,
    screenBackGlowMat,
    loungeLamp,
    seatHalos,
    foyer,
    npcAudience,
    cafeWorkers,
  };
}

export function createAvatar(color = '#cfd6e0', gender = 'Male') {
  const root = new T.Group();
  const jacket = new T.MeshStandardMaterial({ color, roughness: 0.82 });
  const skin = new T.MeshStandardMaterial({ color: '#c99e74', roughness: 0.78 });
  const pants = new T.MeshStandardMaterial({ color: '#1d222a' });
  const hair = new T.MeshStandardMaterial({ color: '#1f1c1a' });
  function part(parent: T.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, m: T.Material, r = 0.025) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  part(root, 0.55, 0.67, 0.29, 0, 1.12, 0, jacket);
  part(root, 0.42, 0.42, 0.38, 0, 1.69, 0, skin, 0.04);
  part(root, 0.44, 0.16, 0.4, 0, 1.9, 0.015, hair, 0.025);
  if (gender === 'Female') part(root, 0.46, 0.55, 0.2, 0, 1.6, 0.18, hair);
  else part(root, 0.44, 0.24, 0.12, 0, 1.74, 0.16, hair);
  for (const s of [-1, 1]) part(root, 0.027, 0.027, 0.012, s * 0.09, 1.72, -0.195, hair, 0.002);
  part(root, 0.055, 0.06, 0.04, 0, 1.64, -0.202, skin, 0.008);
  const arms: T.Group[] = [], legs: T.Group[] = [], knees: T.Group[] = [];
  for (const s of [-1, 1]) {
    const arm = new T.Group(); arm.position.set(s * 0.365, 1.41, 0);
    part(arm, 0.17, 0.5, 0.2, 0, -0.23, 0, jacket);
    part(arm, 0.15, 0.16, 0.18, 0, -0.55, 0, skin);
    root.add(arm); arms.push(arm);
    const leg = new T.Group(); leg.position.set(s * 0.145, 0.8, 0);
    part(leg, 0.22, 0.34, 0.25, 0, -0.17, 0, pants);
    const knee = new T.Group(); knee.position.y = -0.34;
    part(knee, 0.21, 0.35, 0.24, 0, -0.175, 0, pants);
    part(knee, 0.24, 0.1, 0.37, 0, -0.38, -0.06, hair);
    leg.add(knee); knees.push(knee); root.add(leg); legs.push(leg);
  }
  return { root, jacket, arms, legs, knees };
}

export function createSnacks(item: SnackItem = 'popcorn') {
  const group = new T.Group();
  const tubMat = new T.MeshStandardMaterial({ color: '#1d222c', roughness: 0.48, metalness: 0.3 });
  const white = new T.MeshStandardMaterial({ color: '#f3efe4' });
  const butter = new T.MeshStandardMaterial({ color: '#f5d27a', roughness: 0.65 });
  const latteMat = new T.MeshStandardMaterial({ color: '#d7b48a', roughness: 0.38 });
  const cupMat = new T.MeshStandardMaterial({ color: '#2c384a', roughness: 0.35, metalness: 0.5 });
  const cheeseMat = new T.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.32 });
  const chipMat = new T.MeshStandardMaterial({ color: '#e6b85c', roughness: 0.72 });

  const addPopcorn = (x = 0) => {
    const tub = new T.Mesh(new T.CylinderGeometry(0.18, 0.13, 0.3, 12), tubMat);
    tub.position.set(x, 0.15, 0);
    group.add(tub);
    for (let i = 0; i < 14; i++) {
      const kernel = new T.Mesh(new T.IcosahedronGeometry(0.056, 0), i % 3 === 0 ? butter : white);
      kernel.position.set(x + Math.sin(i * 2.4) * 0.11, 0.3 + Math.floor(i / 6) * 0.036, Math.cos(i * 2.4) * 0.11);
      group.add(kernel);
    }
  };
  const addDrink = (x: number, mat: T.Material, tall = true) => {
    const h = tall ? 0.3 : 0.24;
    const drink = new T.Mesh(new T.CylinderGeometry(0.088, 0.068, h, 12), mat);
    drink.position.set(x, h / 2, 0);
    group.add(drink);
    const lid = new T.Mesh(new T.CylinderGeometry(0.092, 0.092, 0.025, 12), white);
    lid.position.set(x, h + 0.01, 0);
    group.add(lid);
    const straw = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 0.22, 5), white);
    straw.position.set(x, h + 0.1, 0);
    group.add(straw);
  };
  const addNachos = (x = 0) => {
    const tray = new T.Mesh(new T.BoxGeometry(0.38, 0.07, 0.26), tubMat);
    tray.position.set(x, 0.035, 0);
    group.add(tray);
    for (let i = 0; i < 6; i++) {
      const chip = new T.Mesh(new T.ConeGeometry(0.075, 0.03, 3), chipMat);
      chip.position.set(x - 0.1 + (i % 3) * 0.09, 0.09, -0.05 + Math.floor(i / 3) * 0.1);
      chip.rotation.z = (i % 2 ? 0.25 : -0.22);
      group.add(chip);
    }
    const dip = new T.Mesh(new T.CylinderGeometry(0.055, 0.048, 0.06, 10), cheeseMat);
    dip.position.set(x + 0.12, 0.09, 0.05);
    group.add(dip);
  };

  if (item === 'latte') {
    addDrink(0, latteMat, false);
  } else if (item === 'soda') {
    addDrink(0, cupMat, true);
  } else if (item === 'nachos') {
    addNachos(0);
    addDrink(0.34, cupMat, true);
  } else if (item === 'combo') {
    addPopcorn(-0.14);
    addDrink(0.22, cupMat, true);
    addDrink(0.42, latteMat, false);
  } else {
    addPopcorn(0);
    addDrink(0.34, cupMat, true);
  }
  return group;
}
