import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Side-Exit Concourse wings flanking the front screen promenade (floor level y = 0.0m, zero stairs!)
export const WING_FLOOR_Y = 0;
export const SIDE_PORTAL_Z = -2.55;
export const SIDE_PORTAL_HALF_W = 1.2; // 2.4m wide opening: z ∈ [-3.75, -1.35]
export const SIDE_PORTAL_HEIGHT = 3.05; // y = 0.0 -> 3.05m
export const HALL_WALL_X = 11.0;

export const CAFE_BOUNDS = { minX: -19.4, maxX: -11.0, minZ: -5.8, maxZ: 4.2, ceilH: 4.4 };
export const WC_BOUNDS = { minX: 11.0, maxX: 20.2, minZ: -5.8, maxZ: 5.5, ceilH: 3.85 };

export type ObstacleBox = { minX: number; maxX: number; minZ: number; maxZ: number };

// Solid obstacle AABBs in world XZ coordinates (padded by player radius in isWalkable)
export const WING_OBSTACLES: ReadonlyArray<ObstacleBox> = [
  // ---- WEST WING: Draft Espresso & Snack Café ----
  { minX: -17.45, maxX: -16.05, minZ: -4.6, maxZ: 1.2 }, // Main bar counter
  { minX: -19.4, maxX: -18.4, minZ: -5.0, maxZ: 1.8 }, // Rear espresso credenza & menu wall
  { minX: -13.95, maxX: -12.95, minZ: 1.0, maxZ: 2.0 }, // Bistro high-top table 1
  { minX: -15.75, maxX: -14.75, minZ: 2.25, maxZ: 3.25 }, // Bistro high-top table 2
  { minX: -18.5, maxX: -14.6, minZ: 3.2, maxZ: 4.2 }, // South velvet banquette lounge

  // ---- EAST WING: Detailed Boutique Restrooms Suite ----
  { minX: 12.6, maxX: 12.95, minZ: -3.25, maxZ: -1.85 }, // Entry privacy slat baffle
  { minX: 17.85, maxX: 20.2, minZ: -1.15, maxZ: 1.05 }, // Accessible all-gender suite
  { minX: 14.3, maxX: 17.85, minZ: -1.35, maxZ: -1.05 }, // Men's / center spine wall
  { minX: 14.3, maxX: 17.85, minZ: 0.9, maxZ: 1.2 }, // Women's / center spine wall
  { minX: 14.4, maxX: 17.7, minZ: -5.75, maxZ: -4.78 }, // Men's north vanity counter
  { minX: 18.45, maxX: 20.2, minZ: -5.7, maxZ: -1.3 }, // Men's far-east closed stalls bank
  { minX: 14.75, maxX: 17.15, minZ: -1.9, maxZ: -1.3 }, // Men's wall-hung urinals
  { minX: 14.5, maxX: 18.2, minZ: 1.15, maxZ: 1.98 }, // Women's triple-basin vanity counter
  { minX: 14.1, maxX: 20.2, minZ: 3.8, maxZ: 5.5 }, // Women's south closed stalls bank
];

export type DoorRig = {
  northPivot: T.Group;
  southPivot: T.Group;
  openAmount: number;
};

export type FoyerBundle = {
  westGroup: T.Group;
  eastGroup: T.Group;
  westDoors: DoorRig;
  eastDoors: DoorRig;
  collision: T.Object3D[];
  westLights: T.PointLight[];
  eastLights: T.PointLight[];
  lobbyScreen: T.Mesh;
  faucetStreams: T.Mesh[];
  stallLatchMats: T.MeshBasicMaterial[];
  textures: T.Texture[];
  materials: T.Material[];
  geometries: T.BufferGeometry[];
};

function createMenuBoardTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 460;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0e0b09';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = 'rgba(245, 185, 99, 0.42)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, c.width - 36, c.height - 36);

  ctx.fillStyle = '#f5b963';
  ctx.font = '700 28px "Space Grotesk", Arial, sans-serif';
  ctx.fillText('DRAFT ESPRESSO & SNACK BAR', 56, 76);
  ctx.fillStyle = 'rgba(245, 232, 210, 0.56)';
  ctx.font = '600 15px Arial, sans-serif';
  ctx.fillText('LEFT EXIT CONCOURSE  ·  FRESH INTERMISSION BAR', 56, 108);

  ctx.strokeStyle = 'rgba(245, 185, 99, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(56, 132);
  ctx.lineTo(968, 132);
  ctx.stroke();

  const items: Array<[string, string, string]> = [
    ['BUTTER POPCORN', 'Warm sea salt kettle batch', 'FREE'],
    ['ICED LATTE', 'Double espresso over oat milk', 'FREE'],
    ['CHEDDAR NACHOS', 'Crisp tortilla · warm cheese dip', 'FREE'],
    ['CRAFT SODA', 'Chilled citrus cola · crushed ice', 'FREE'],
    ['PREMIERE COMBO', 'Large popcorn + two cold drinks', 'FREE'],
    ['HOT ESPRESSO', 'Single-origin roasted pull', 'FREE'],
  ];
  items.forEach(([name, desc, tag], idx) => {
    const col = idx < 3 ? 0 : 1;
    const row = idx % 3;
    const x = col === 0 ? 56 : 536;
    const y = 186 + row * 82;
    ctx.fillStyle = '#fff6e8';
    ctx.font = '700 22px "Space Grotesk", Arial, sans-serif';
    ctx.fillText(name, x, y);
    ctx.fillStyle = 'rgba(245, 185, 99, 0.92)';
    ctx.font = '700 15px "Space Grotesk", Arial, sans-serif';
    ctx.fillText(tag, x + 360, y);
    ctx.fillStyle = 'rgba(220, 212, 198, 0.62)';
    ctx.font = '400 15px Arial, sans-serif';
    ctx.fillText(desc, x, y + 25);
  });

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSignTexture(text: string, sub: string, accent: string, bg = '#090c12') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.48;
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = '700 40px "Space Grotesk", Arial, sans-serif';
  ctx.fillText(text, 256, 58);
  ctx.fillStyle = 'rgba(244, 246, 250, 0.72)';
  ctx.font = '600 16px Arial, sans-serif';
  ctx.fillText(sub, 256, 102);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createTileFloorTexture(base: string, grout: string, repeatX: number, repeatY: number, speck = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = grout;
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
  }
  if (speck) {
    const colors = ['#38322c', '#574636', '#252934', '#72604c'];
    for (let i = 0; i < 480; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect((i * 97 + 13) % 256, (i * 149 + 29) % 256, (i % 3) + 1, (i % 2) + 1);
    }
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function buildFoyer(scene: T.Scene, welcomeTex: T.Texture): FoyerBundle {
  const westGroup = new T.Group();
  const eastGroup = new T.Group();
  scene.add(westGroup);
  scene.add(eastGroup);

  const materials: T.Material[] = [];
  const geometries: T.BufferGeometry[] = [];
  const textures: T.Texture[] = [];
  const collision: T.Object3D[] = [];
  const westLights: T.PointLight[] = [];
  const eastLights: T.PointLight[] = [];
  const faucetStreams: T.Mesh[] = [];
  const stallLatchMats: T.MeshBasicMaterial[] = [];

  const trackMat = <M extends T.Material>(m: M) => { materials.push(m); return m; };
  const trackGeo = <G extends T.BufferGeometry>(g: G) => { geometries.push(g); return g; };
  const trackTex = <X extends T.Texture>(t: X) => { textures.push(t); return t; };

  // Shared luxury architectural PBR palette
  const terrazzoTex = trackTex(createTileFloorTexture('#181920', 'rgba(255,255,255,0.05)', 4, 5, true));
  const slateFloorTex = trackTex(createTileFloorTexture('#171c24', 'rgba(255,255,255,0.07)', 5, 5, false));
  const wallTileTex = trackTex(createTileFloorTexture('#1e242e', 'rgba(255,255,255,0.06)', 6, 3, false));
  const warmTileTex = trackTex(createTileFloorTexture('#2c2724', 'rgba(255,235,205,0.07)', 5, 3, false));

  const cafeFloorMat = trackMat(new T.MeshStandardMaterial({ map: terrazzoTex, roughness: 0.72, metalness: 0.08 }));
  const wcFloorMat = trackMat(new T.MeshStandardMaterial({ map: slateFloorTex, roughness: 0.34, metalness: 0.14 }));
  const wcWallMenMat = trackMat(new T.MeshStandardMaterial({ map: wallTileTex, roughness: 0.42, metalness: 0.12 }));
  const wcWallWomenMat = trackMat(new T.MeshStandardMaterial({ map: warmTileTex, roughness: 0.44, metalness: 0.1 }));
  const wallMat = trackMat(new T.MeshStandardMaterial({ color: '#11141c', roughness: 0.88, metalness: 0.06 }));
  const walnutMat = trackMat(new T.MeshStandardMaterial({ color: '#422c1d', roughness: 0.48, metalness: 0.06 }));
  const oakMat = trackMat(new T.MeshStandardMaterial({ color: '#6b4d35', roughness: 0.56, metalness: 0.04 }));
  const marbleMat = trackMat(new T.MeshStandardMaterial({ color: '#e3dcd2', roughness: 0.24, metalness: 0.06 }));
  const darkStoneMat = trackMat(new T.MeshStandardMaterial({ color: '#1c2129', roughness: 0.26, metalness: 0.18 }));
  const ceramicMat = trackMat(new T.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.18, metalness: 0.08 }));
  const brassMat = trackMat(new T.MeshStandardMaterial({ color: '#cfa15e', roughness: 0.26, metalness: 0.86 }));
  const chromeMat = trackMat(new T.MeshStandardMaterial({ color: '#9ba9bc', roughness: 0.18, metalness: 0.92 }));
  const stallMenMat = trackMat(new T.MeshStandardMaterial({ color: '#17202e', roughness: 0.55, metalness: 0.2 }));
  const stallWomenMat = trackMat(new T.MeshStandardMaterial({ color: '#2b2424', roughness: 0.55, metalness: 0.16 }));
  const velvetMat = trackMat(new T.MeshStandardMaterial({ color: '#21324f', roughness: 0.84, metalness: 0.05 }));
  const glassMat = trackMat(new T.MeshStandardMaterial({ color: '#cfe8ff', roughness: 0.08, metalness: 0.12, transparent: true, opacity: 0.26 }));
  const mirrorMat = trackMat(new T.MeshStandardMaterial({ color: '#e1ecf8', roughness: 0.04, metalness: 0.95 }));
  const leafMat = trackMat(new T.MeshStandardMaterial({ color: '#2d5c40', roughness: 0.72, metalness: 0.04 }));
  const ceilMat = trackMat(new T.MeshStandardMaterial({ color: '#0d1018', roughness: 0.92, metalness: 0.04 }));
  const warmGlowMat = trackMat(new T.MeshBasicMaterial({ color: '#ffd38d', toneMapped: false }));
  const cyanGlowMat = trackMat(new T.MeshBasicMaterial({ color: '#7cc4ff', toneMapped: false }));
  const waterMat = trackMat(new T.MeshBasicMaterial({ color: '#9bd8ff', transparent: true, opacity: 0.65, depthWrite: false }));
  const exitGreenMat = trackMat(new T.MeshBasicMaterial({ color: '#22c55e', toneMapped: false }));
  const pastryMat = trackMat(new T.MeshStandardMaterial({ color: '#d49a5a', roughness: 0.65 }));
  const sodaRedMat = trackMat(new T.MeshStandardMaterial({ color: '#dc2626', roughness: 0.28, metalness: 0.4 }));
  const sodaBlueMat = trackMat(new T.MeshStandardMaterial({ color: '#2563eb', roughness: 0.28, metalness: 0.4 }));
  const sodaLimeMat = trackMat(new T.MeshStandardMaterial({ color: '#16a34a', roughness: 0.28, metalness: 0.4 }));

  const addBox = (
    parent: T.Object3D,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    m: T.Material,
    r = 0,
    solid = false
  ) => {
    const geo = trackGeo(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d));
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    if (solid) collision.push(mesh);
    return mesh;
  };

  const addPlanter = (parent: T.Object3D, x: number, z: number, scale = 1) => {
    const pot = new T.Mesh(trackGeo(new T.CylinderGeometry(0.24 * scale, 0.18 * scale, 0.46 * scale, 14)), darkStoneMat);
    pot.position.set(x, 0.23 * scale, z);
    parent.add(pot);
    const stem = new T.Mesh(trackGeo(new T.CylinderGeometry(0.03 * scale, 0.04 * scale, 0.65 * scale, 8)), oakMat);
    stem.position.set(x, 0.72 * scale, z);
    parent.add(stem);
    for (let i = 0; i < 4; i++) {
      const puff = new T.Mesh(trackGeo(new T.IcosahedronGeometry((0.26 - i * 0.03) * scale, 0)), leafMat);
      puff.position.set(x + Math.sin(i * 1.9) * 0.1 * scale, (1.0 + i * 0.14) * scale, z + Math.cos(i * 1.9) * 0.1 * scale);
      parent.add(puff);
    }
  };

  // =====================================================================
  // FRONT SIDE EXIT PORTAL FRAMES (x = ±11.0, z = -2.55, flat y = 0.0m)
  // =====================================================================
  const cafeHallTex = trackTex(createSignTexture('CAFÉ & LOUNGE', 'LEFT EXIT  ·  ESPRESSO BAR', '#f5b963'));
  const wcHallTex = trackTex(createSignTexture('RESTROOMS', 'RIGHT EXIT  ·  MEN · WOMEN · ♿', '#7cc4ff'));
  const returnTex = trackTex(createSignTexture('HALL 01', 'Q-LUXON LED  ·  RETURN', '#7cc4ff'));
  const portalSignGeo = trackGeo(new T.PlaneGeometry(2.18, 0.56));

  const doorRigs: DoorRig[] = [];
  const doorLeafMat = trackMat(new T.MeshStandardMaterial({ color: '#0b0e15', roughness: 0.46, metalness: 0.35 }));
  const sealMat = trackMat(new T.MeshStandardMaterial({ color: '#050609', roughness: 0.85, metalness: 0.1 }));

  for (const s of [-1, 1]) {
    const px = s * HALL_WALL_X;
    addBox(scene, 0.36, SIDE_PORTAL_HEIGHT, 0.16, px, SIDE_PORTAL_HEIGHT / 2, SIDE_PORTAL_Z - SIDE_PORTAL_HALF_W, walnutMat);
    addBox(scene, 0.36, SIDE_PORTAL_HEIGHT, 0.16, px, SIDE_PORTAL_HEIGHT / 2, SIDE_PORTAL_Z + SIDE_PORTAL_HALF_W, walnutMat);
    addBox(scene, 0.38, 0.16, SIDE_PORTAL_HALF_W * 2 + 0.18, px, SIDE_PORTAL_HEIGHT + 0.08, SIDE_PORTAL_Z, brassMat);
    addBox(scene, 0.36, 0.02, SIDE_PORTAL_HALF_W * 2, px, 0.01, SIDE_PORTAL_Z, s === -1 ? warmGlowMat : cyanGlowMat);

    // Light-tight heavy acoustic double doors (default CLOSED; auto-swing outward on approach!)
    const leafW = SIDE_PORTAL_HALF_W - 0.01;
    const leafH = SIDE_PORTAL_HEIGHT - 0.04;
    const northPivot = new T.Group();
    northPivot.position.set(px, 0, SIDE_PORTAL_Z - SIDE_PORTAL_HALF_W + 0.01);
    scene.add(northPivot);
    addBox(northPivot, 0.11, leafH, leafW, 0, leafH / 2 + 0.01, leafW / 2, doorLeafMat, 0.008);
    // Vertical acoustic meeting gasket + slim dark inset frame
    addBox(northPivot, 0.13, leafH - 0.06, 0.03, 0, leafH / 2 + 0.01, leafW - 0.01, sealMat);
    // Brushed steel pull handles on BOTH hall & wing faces
    addBox(northPivot, 0.04, 0.56, 0.045, -s * 0.085, 1.15, leafW - 0.18, chromeMat, 0.008);
    addBox(northPivot, 0.04, 0.56, 0.045, s * 0.085, 1.15, leafW - 0.18, chromeMat, 0.008);
    // Subtle dark-tinted acoustic vision slit bar near top (non-emissive so zero movie glare)
    addBox(northPivot, 0.125, 0.03, leafW * 0.55, 0, 2.35, leafW * 0.5, brassMat);

    const southPivot = new T.Group();
    southPivot.position.set(px, 0, SIDE_PORTAL_Z + SIDE_PORTAL_HALF_W - 0.01);
    scene.add(southPivot);
    addBox(southPivot, 0.11, leafH, leafW, 0, leafH / 2 + 0.01, -leafW / 2, doorLeafMat, 0.008);
    addBox(southPivot, 0.13, leafH - 0.06, 0.03, 0, leafH / 2 + 0.01, -leafW + 0.01, sealMat);
    addBox(southPivot, 0.04, 0.56, 0.045, -s * 0.085, 1.15, -(leafW - 0.18), chromeMat, 0.008);
    addBox(southPivot, 0.04, 0.56, 0.045, s * 0.085, 1.15, -(leafW - 0.18), chromeMat, 0.008);
    addBox(southPivot, 0.125, 0.03, leafW * 0.55, 0, 2.35, -leafW * 0.5, brassMat);

    doorRigs.push({ northPivot, southPivot, openAmount: 0 });

    const hallSign = new T.Mesh(portalSignGeo, trackMat(new T.MeshBasicMaterial({ map: s === -1 ? cafeHallTex : wcHallTex, toneMapped: false })));
    hallSign.position.set(px - s * 0.21, SIDE_PORTAL_HEIGHT + 0.52, SIDE_PORTAL_Z);
    hallSign.rotation.y = (-s * Math.PI) / 2;
    scene.add(hallSign);
    const exitBar = new T.Mesh(trackGeo(new T.PlaneGeometry(0.42, 0.14)), exitGreenMat);
    exitBar.position.set(px - s * 0.21, SIDE_PORTAL_HEIGHT + 0.96, SIDE_PORTAL_Z);
    exitBar.rotation.y = (-s * Math.PI) / 2;
    scene.add(exitBar);

    const backSign = new T.Mesh(portalSignGeo, trackMat(new T.MeshBasicMaterial({ map: returnTex, toneMapped: false })));
    backSign.position.set(px + s * 0.21, SIDE_PORTAL_HEIGHT + 0.52, SIDE_PORTAL_Z);
    backSign.rotation.y = (s * Math.PI) / 2;
    scene.add(backSign);
  }
  const [westDoors, eastDoors] = doorRigs;

  // =====================================================================
  // WEST WING (LEFT EXIT): DRAFT ESPRESSO & SNACK CAFÉ + LOUNGE
  // =====================================================================
  const cW = CAFE_BOUNDS.maxX - CAFE_BOUNDS.minX;
  const cD = CAFE_BOUNDS.maxZ - CAFE_BOUNDS.minZ;
  const cX = (CAFE_BOUNDS.minX + CAFE_BOUNDS.maxX) / 2;
  const cZ = (CAFE_BOUNDS.minZ + CAFE_BOUNDS.maxZ) / 2;
  const cH = CAFE_BOUNDS.ceilH;

  addBox(westGroup, cW + 0.2, 0.2, cD + 0.2, cX, -0.1, cZ, cafeFloorMat);
  addBox(westGroup, cW + 0.2, 0.18, cD + 0.2, cX, cH + 0.09, cZ, ceilMat);
  addBox(westGroup, 0.26, cH, cD + 0.2, CAFE_BOUNDS.minX, cH / 2, cZ, wallMat, 0, true);
  addBox(westGroup, cW + 0.2, cH, 0.26, cX, cH / 2, CAFE_BOUNDS.minZ, wallMat, 0, true);
  addBox(westGroup, cW + 0.2, cH, 0.26, cX, cH / 2, CAFE_BOUNDS.maxZ, wallMat, 0, true);

  for (let i = 0; i < 18; i++) {
    addBox(westGroup, 0.08, cH - 0.5, 0.07, CAFE_BOUNDS.minX + 0.5 + i * 0.44, cH / 2, CAFE_BOUNDS.maxZ - 0.18, oakMat);
  }

  // Main espresso & snack counter facing east (right toward the left-exit doorway)
  addBox(westGroup, 1.18, 1.06, 5.6, -16.75, 0.53, -1.7, walnutMat, 0.04, true);
  addBox(westGroup, 1.38, 0.1, 5.82, -16.72, 1.08, -1.7, marbleMat, 0.02);
  addBox(westGroup, 1.22, 0.09, 5.64, -16.74, 0.045, -1.7, brassMat);
  addBox(westGroup, 0.03, 0.028, 5.4, -16.12, 1.0, -1.7, warmGlowMat);
  const cafeSlatGeo = trackGeo(new T.BoxGeometry(0.04, 0.9, 0.08));
  for (let i = 0; i < 24; i++) {
    const slat = new T.Mesh(cafeSlatGeo, oakMat);
    slat.position.set(-16.14, 0.54, -4.35 + i * 0.23);
    westGroup.add(slat);
  }

  // Rear espresso credenza + illuminated menu board
  addBox(westGroup, 0.72, 0.96, 6.6, -18.92, 0.48, -1.6, walnutMat, 0.02, true);
  addBox(westGroup, 0.8, 0.07, 6.7, -18.9, 0.98, -1.6, marbleMat);
  const menuTex = trackTex(createMenuBoardTexture());
  const menuBoard = new T.Mesh(
    trackGeo(new T.PlaneGeometry(5.8, 2.3)),
    trackMat(new T.MeshBasicMaterial({ map: menuTex, toneMapped: false }))
  );
  menuBoard.position.set(-19.22, 2.6, -1.6);
  menuBoard.rotation.y = Math.PI / 2;
  westGroup.add(menuBoard);

  // Dual-group espresso machine + stacked ceramic cups
  addBox(westGroup, 0.56, 0.48, 0.88, -16.75, 1.36, -3.55, chromeMat, 0.03);
  addBox(westGroup, 0.26, 0.14, 0.72, -16.5, 1.24, -3.55, darkStoneMat);
  for (let i = 0; i < 4; i++) {
    const cup = new T.Mesh(trackGeo(new T.CylinderGeometry(0.045, 0.036, 0.08, 12)), ceramicMat);
    cup.position.set(-16.75 + (i % 2 ? 0.1 : -0.1), 1.64, -3.72 + Math.floor(i / 2) * 0.16);
    westGroup.add(cup);
  }

  // Glass popcorn kettle
  addBox(westGroup, 0.58, 0.76, 0.62, -16.75, 1.5, -1.85, glassMat);
  addBox(westGroup, 0.62, 0.08, 0.66, -16.75, 1.9, -1.85, brassMat);
  addBox(westGroup, 0.62, 0.06, 0.66, -16.75, 1.15, -1.85, brassMat);
  addBox(westGroup, 0.36, 0.24, 0.38, -16.75, 1.3, -1.85, trackMat(new T.MeshBasicMaterial({ color: '#ffdf8c' })), 0.04);

  // Glass pastry display vitrine with croissants/muffins
  addBox(westGroup, 0.58, 0.52, 1.48, -16.75, 1.38, 0.05, glassMat);
  addBox(westGroup, 0.62, 0.04, 1.52, -16.75, 1.15, 0.05, chromeMat);
  addBox(westGroup, 0.44, 0.03, 1.38, -16.75, 1.38, 0.05, chromeMat);
  for (let i = 0; i < 4; i++) {
    const p = new T.Mesh(trackGeo(new T.SphereGeometry(0.08, 10, 8)), pastryMat);
    p.scale.set(1.1, 0.68, 1.25);
    p.position.set(-16.72, 1.23, -0.45 + i * 0.32);
    westGroup.add(p);
    const p2 = new T.Mesh(trackGeo(new T.SphereGeometry(0.075, 10, 8)), pastryMat);
    p2.scale.set(1.0, 0.72, 1.0);
    p2.position.set(-16.72, 1.45, -0.36 + i * 0.26);
    westGroup.add(p2);
  }

  // Cold beverage chiller fridge with colorful soda cans
  addBox(westGroup, 0.66, 1.95, 1.2, -18.88, 1.95, 1.05, darkStoneMat, 0.03);
  addBox(westGroup, 0.06, 1.55, 1.02, -18.54, 1.95, 1.05, glassMat);
  const sodaMats = [sodaRedMat, sodaBlueMat, sodaLimeMat];
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 4; k++) {
      const can = new T.Mesh(trackGeo(new T.CylinderGeometry(0.042, 0.042, 0.14, 10)), sodaMats[(r + k) % 3]);
      can.position.set(-18.66, 1.45 + r * 0.42, 0.68 + k * 0.24);
      westGroup.add(can);
    }
  }

  // 3 suspended brass pendant lamps over counter
  const stemGeo = trackGeo(new T.CylinderGeometry(0.014, 0.014, 1.35, 8));
  const shadeGeo = trackGeo(new T.ConeGeometry(0.28, 0.22, 18, 1, true));
  const bulbGeo = trackGeo(new T.SphereGeometry(0.07, 10, 10));
  for (const pz of [-3.5, -1.65, 0.1]) {
    const stem = new T.Mesh(stemGeo, brassMat); stem.position.set(-16.72, cH - 0.68, pz); westGroup.add(stem);
    const shade = new T.Mesh(shadeGeo, brassMat); shade.position.set(-16.72, cH - 1.34, pz); westGroup.add(shade);
    const bulb = new T.Mesh(bulbGeo, warmGlowMat); bulb.position.set(-16.72, cH - 1.42, pz); westGroup.add(bulb);
  }

  // Two marble bistro high-tops + 4 velvet stools
  const tableTopGeo = trackGeo(new T.CylinderGeometry(0.48, 0.48, 0.05, 22));
  const tablePostGeo = trackGeo(new T.CylinderGeometry(0.045, 0.055, 0.98, 12));
  const tableBaseGeo = trackGeo(new T.CylinderGeometry(0.3, 0.32, 0.04, 18));
  const stoolTopGeo = trackGeo(new T.CylinderGeometry(0.2, 0.18, 0.08, 16));
  const stoolPostGeo = trackGeo(new T.CylinderGeometry(0.032, 0.038, 0.7, 10));
  const bistroCoords: Array<[number, number]> = [[-13.45, 1.5], [-15.25, 2.75]];
  bistroCoords.forEach(([tx, tz]) => {
    const top = new T.Mesh(tableTopGeo, marbleMat); top.position.set(tx, 1.0, tz); westGroup.add(top);
    const post = new T.Mesh(tablePostGeo, brassMat); post.position.set(tx, 0.5, tz); westGroup.add(post);
    const b = new T.Mesh(tableBaseGeo, brassMat); b.position.set(tx, 0.02, tz); westGroup.add(b);
    for (const sx of [-0.66, 0.66]) {
      const seat = new T.Mesh(stoolTopGeo, velvetMat); seat.position.set(tx + sx, 0.72, tz); westGroup.add(seat);
      const sp = new T.Mesh(stoolPostGeo, brassMat); sp.position.set(tx + sx, 0.35, tz); westGroup.add(sp);
    }
  });

  // South velvet banquette + North Live Screen mirroring Hall 01
  addBox(westGroup, 3.8, 0.44, 0.92, -16.55, 0.22, 3.68, walnutMat, 0.02, true);
  addBox(westGroup, 3.74, 0.14, 0.86, -16.55, 0.5, 3.65, velvetMat, 0.04);
  addBox(westGroup, 3.74, 0.66, 0.2, -16.55, 0.86, 4.02, velvetMat, 0.05);

  addBox(westGroup, 3.35, 1.52, 0.12, -13.55, 2.4, -5.62, darkStoneMat);
  const lobbyScreen = new T.Mesh(
    trackGeo(new T.PlaneGeometry(3.12, 1.28)),
    trackMat(new T.MeshBasicMaterial({ map: welcomeTex, toneMapped: false }))
  );
  lobbyScreen.position.set(-13.55, 2.4, -5.54);
  westGroup.add(lobbyScreen);
  const liveTagTex = trackTex(createSignTexture('LIVE SCREEN', 'HALL 01 FEED', '#7cc4ff'));
  const liveTag = new T.Mesh(trackGeo(new T.PlaneGeometry(1.9, 0.42)), trackMat(new T.MeshBasicMaterial({ map: liveTagTex, toneMapped: false })));
  liveTag.position.set(-13.55, 3.44, -5.6);
  westGroup.add(liveTag);

  addPlanter(westGroup, -11.75, -5.1, 1.1);
  addPlanter(westGroup, -11.75, 3.55, 1.0);
  addPlanter(westGroup, -18.7, 3.45, 0.95);

  const addWingLight = (arr: T.PointLight[], parent: T.Group, color: string, intensity: number, dist: number, x: number, y: number, z: number) => {
    const l = new T.PointLight(color, intensity, dist, 1.5);
    l.position.set(x, y, z);
    parent.add(l);
    arr.push(l);
  };
  addWingLight(westLights, westGroup, '#ffcb7a', 26, 16, -14.8, 3.2, -1.5);
  addWingLight(westLights, westGroup, '#ffba5c', 18, 12, -17.2, 2.7, -3.2);
  addWingLight(westLights, westGroup, '#ffba5c', 18, 12, -17.2, 2.7, 0.2);
  addWingLight(westLights, westGroup, '#93c8ff', 13, 12, -13.6, 3.0, -3.6);
  addWingLight(westLights, westGroup, '#ffd69a', 14, 12, -16.0, 2.9, 2.8);

  // =====================================================================
  // EAST WING (RIGHT EXIT): ULTRA-DETAILED BOUTIQUE RESTROOMS SUITE
  // =====================================================================
  const wW = WC_BOUNDS.maxX - WC_BOUNDS.minX;
  const wD = WC_BOUNDS.maxZ - WC_BOUNDS.minZ;
  const wX = (WC_BOUNDS.minX + WC_BOUNDS.maxX) / 2;
  const wZ = (WC_BOUNDS.minZ + WC_BOUNDS.maxZ) / 2;
  const wH = WC_BOUNDS.ceilH;

  addBox(eastGroup, wW + 0.2, 0.2, wD + 0.2, wX, -0.1, wZ, wcFloorMat);
  addBox(eastGroup, wW + 0.2, 0.18, wD + 0.2, wX, wH + 0.09, wZ, ceilMat);
  addBox(eastGroup, 0.26, wH, wD + 0.2, WC_BOUNDS.maxX, wH / 2, wZ, wcWallMenMat, 0, true);
  addBox(eastGroup, wW + 0.2, wH, 0.26, wX, wH / 2, WC_BOUNDS.minZ, wcWallMenMat, 0, true);
  addBox(eastGroup, wW + 0.2, wH, 0.26, wX, wH / 2, WC_BOUNDS.maxZ, wcWallWomenMat, 0, true);

  // Baseboard warm LED cove strips
  addBox(eastGroup, 8.6, 0.03, 0.03, 15.6, 0.04, WC_BOUNDS.minZ + 0.15, warmGlowMat);
  addBox(eastGroup, 8.6, 0.03, 0.03, 15.6, 0.04, WC_BOUNDS.maxZ - 0.15, warmGlowMat);

  // Entry acoustic wood-slat privacy baffle
  addBox(eastGroup, 0.24, wH, 1.38, 12.78, wH / 2, -2.55, darkStoneMat, 0.02, true);
  for (let i = 0; i < 6; i++) {
    addBox(eastGroup, 0.3, wH - 0.18, 0.06, 12.78, wH / 2, -3.12 + i * 0.23, walnutMat);
  }
  const suiteDirTex = trackTex(createSignTexture('← MEN   ·   WOMEN →', 'ACCESSIBLE SUITE AHEAD', '#a8d8ff'));
  const suiteDir = new T.Mesh(trackGeo(new T.PlaneGeometry(1.18, 0.36)), trackMat(new T.MeshBasicMaterial({ map: suiteDirTex, toneMapped: false })));
  suiteDir.position.set(12.64, 2.35, -2.55);
  suiteDir.rotation.y = -Math.PI / 2;
  eastGroup.add(suiteDir);

  // Full-length illuminated grooming mirror on inner (east) face of baffle
  const groomHalo = new T.Mesh(trackGeo(new T.PlaneGeometry(0.92, 2.08)), warmGlowMat);
  groomHalo.position.set(12.95, 1.25, -2.55);
  groomHalo.rotation.y = Math.PI / 2;
  eastGroup.add(groomHalo);
  const groomMirror = new T.Mesh(trackGeo(new T.PlaneGeometry(0.82, 1.98)), mirrorMat);
  groomMirror.position.set(12.96, 1.25, -2.55);
  groomMirror.rotation.y = Math.PI / 2;
  eastGroup.add(groomMirror);

  // Center corridor spine walls separating Men (north), Accessible (east), Women (south)
  addBox(eastGroup, 3.55, wH, 0.22, 16.08, wH / 2, -1.2, wcWallMenMat, 0, true);
  addBox(eastGroup, 3.55, wH, 0.22, 16.08, wH / 2, 1.05, wcWallWomenMat, 0, true);

  // Accessible All-Gender Suite (center-east wall)
  addBox(eastGroup, 2.35, wH, 0.18, 19.02, wH / 2, -1.12, darkStoneMat, 0, true);
  addBox(eastGroup, 2.35, wH, 0.18, 19.02, wH / 2, 1.02, darkStoneMat, 0, true);
  addBox(eastGroup, 0.14, wH, 2.15, 17.92, wH / 2, -0.05, stallMenMat, 0, true);
  addBox(eastGroup, 0.08, 2.28, 1.24, 17.84, 1.14, -0.05, walnutMat, 0.01);
  addBox(eastGroup, 0.06, 0.42, 0.05, 17.78, 1.04, 0.42, chromeMat);
  const adaLatch = trackMat(new T.MeshBasicMaterial({ color: '#34d399', toneMapped: false }));
  stallLatchMats.push(adaLatch);
  addBox(eastGroup, 0.04, 0.06, 0.22, 17.8, 2.48, -0.05, adaLatch);
  const adaSignTex = trackTex(createSignTexture('♿ SUITE', 'ALL-GENDER  ·  FREE', '#34d399'));
  const adaSign = new T.Mesh(trackGeo(new T.PlaneGeometry(0.92, 0.28)), trackMat(new T.MeshBasicMaterial({ map: adaSignTex, toneMapped: false })));
  adaSign.position.set(17.78, 1.72, -0.05);
  adaSign.rotation.y = -Math.PI / 2;
  eastGroup.add(adaSign);

  // Filtered water refill station + recessed waste bin inside vestibule corridor
  addBox(eastGroup, 0.62, 1.32, 0.48, 15.85, 0.66, -0.84, chromeMat, 0.03);
  addBox(eastGroup, 0.44, 0.36, 0.1, 15.85, 0.88, -0.58, darkStoneMat);
  addBox(eastGroup, 0.26, 0.035, 0.04, 15.85, 1.06, -0.57, cyanGlowMat);
  addBox(eastGroup, 0.42, 0.72, 0.36, 15.05, 0.36, -0.86, darkStoneMat, 0.03);
  addBox(eastGroup, 0.44, 0.06, 0.38, 15.05, 0.73, -0.86, brassMat, 0.01);

  // Detailed vanity station: basin + chrome gooseneck faucet + animated water stream + soap + backlit oval mirror
  const addVanityStation = (
    parent: T.Group,
    x: number,
    z: number,
    wallDirZ: -1 | 1 // -1 means wall is on the -Z side (so mirror faces +Z south)
  ) => {
    const basin = new T.Mesh(trackGeo(new T.CylinderGeometry(0.24, 0.18, 0.08, 20)), darkStoneMat);
    basin.position.set(x, 0.91, z);
    parent.add(basin);
    // Chrome gooseneck stem + spout reaching forward from the wall side
    addBox(parent, 0.045, 0.24, 0.045, x, 1.04, z + wallDirZ * 0.26, chromeMat, 0.01);
    addBox(parent, 0.045, 0.04, 0.24, x, 1.15, z + wallDirZ * 0.14, chromeMat, 0.01);
    // Toggleable translucent water stream straight down into basin
    const stream = new T.Mesh(trackGeo(new T.CylinderGeometry(0.016, 0.022, 0.26, 8)), waterMat);
    stream.position.set(x, 1.01, z + wallDirZ * 0.03);
    stream.visible = false;
    parent.add(stream);
    faucetStreams.push(stream);
    // Brass soap pump dispenser
    addBox(parent, 0.075, 0.15, 0.075, x + 0.3, 1.0, z + wallDirZ * 0.22, brassMat, 0.018);
    // Backlit oval LED mirror flush on the wall behind the basin (always faces +Z when wallDirZ = -1)
    const halo = new T.Mesh(trackGeo(new T.CircleGeometry(0.45, 28)), warmGlowMat);
    halo.position.set(x, 1.9, z + wallDirZ * 0.42);
    halo.rotation.y = wallDirZ === -1 ? 0 : Math.PI;
    halo.scale.set(0.84, 1.24, 1);
    parent.add(halo);
    const mirror = new T.Mesh(trackGeo(new T.CircleGeometry(0.41, 28)), mirrorMat);
    mirror.position.set(x, 1.9, z + wallDirZ * 0.4);
    mirror.rotation.y = wallDirZ === -1 ? 0 : Math.PI;
    mirror.scale.set(0.82, 1.2, 1);
    parent.add(mirror);
  };

  // ---- MEN'S BAY (North: z ∈ [-5.6, -1.2], cool slate + walnut + chrome) ----
  const menHeaderTex = trackTex(createSignTexture('MEN', '02 STALLS · 02 URINALS', '#7cc4ff'));
  const menHeader = new T.Mesh(trackGeo(new T.PlaneGeometry(1.9, 0.46)), trackMat(new T.MeshBasicMaterial({ map: menHeaderTex, toneMapped: false })));
  menHeader.position.set(13.6, 3.05, -4.6);
  menHeader.rotation.y = -Math.PI / 2;
  eastGroup.add(menHeader);

  addBox(eastGroup, 3.2, 0.34, 0.78, 16.05, 0.68, -5.24, walnutMat, 0.03, true);
  addBox(eastGroup, 3.3, 0.08, 0.86, 16.05, 0.89, -5.2, marbleMat, 0.02);
  addBox(eastGroup, 3.1, 0.024, 0.024, 16.05, 0.5, -4.85, warmGlowMat);
  addVanityStation(eastGroup, 15.25, -5.18, -1);
  addVanityStation(eastGroup, 16.85, -5.18, -1);
  addBox(eastGroup, 0.28, 0.36, 0.14, 17.95, 1.18, -5.56, chromeMat, 0.03); // hand dryer
  addBox(eastGroup, 0.22, 0.1, 0.14, 16.05, 0.96, -5.42, chromeMat, 0.015); // tissue box
  addBox(eastGroup, 0.38, 0.56, 0.38, 14.18, 0.28, -5.22, darkStoneMat, 0.02);
  addBox(eastGroup, 0.4, 0.05, 0.4, 14.18, 0.57, -5.22, chromeMat, 0.01);

  // 2 ceramic wall-hung urinals + slate privacy fins
  for (const ux of [15.25, 16.65]) {
    addBox(eastGroup, 0.38, 0.62, 0.34, ux, 0.74, -1.52, ceramicMat, 0.09);
    addBox(eastGroup, 0.12, 0.14, 0.04, ux, 1.26, -1.33, chromeMat, 0.01);
    addBox(eastGroup, 0.06, 1.25, 0.55, ux - 0.55, 0.96, -1.58, stallMenMat, 0.01);
  }
  addBox(eastGroup, 0.06, 1.25, 0.55, 17.2, 0.96, -1.58, stallMenMat, 0.01);

  // 2 closed Men's stalls along far-east wall (facing -X)
  for (let i = 0; i < 2; i++) {
    const sz = -4.55 + i * 1.85;
    addBox(eastGroup, 1.65, 2.55, 0.08, 19.3, 1.4, sz - 0.9, stallMenMat);
    addBox(eastGroup, 0.08, 2.28, 1.56, 18.48, 1.32, sz, stallMenMat, 0.01, true);
    addBox(eastGroup, 0.05, 0.38, 0.04, 18.42, 1.05, sz + 0.52, chromeMat);
    const lMat = trackMat(new T.MeshBasicMaterial({ color: i === 1 ? '#f5b963' : '#34d399', toneMapped: false }));
    stallLatchMats.push(lMat);
    addBox(eastGroup, 0.04, 0.055, 0.16, 18.44, 2.58, sz, lMat);
    const stTex = trackTex(createSignTexture(`0${i + 1}`, i === 1 ? 'OCCUPIED' : 'FREE', i === 1 ? '#f5b963' : '#34d399'));
    const stBadge = new T.Mesh(trackGeo(new T.PlaneGeometry(0.46, 0.22)), trackMat(new T.MeshBasicMaterial({ map: stTex, toneMapped: false })));
    stBadge.position.set(18.43, 1.68, sz);
    stBadge.rotation.y = -Math.PI / 2;
    eastGroup.add(stBadge);
  }

  // ---- WOMEN'S BAY (South: z ∈ [+1.05, +5.4], warm travertine + champagne brass) ----
  const womenHeaderTex = trackTex(createSignTexture('WOMEN', '03 VANITIES · 03 STALLS', '#f5b963'));
  const womenHeader = new T.Mesh(trackGeo(new T.PlaneGeometry(1.9, 0.46)), trackMat(new T.MeshBasicMaterial({ map: womenHeaderTex, toneMapped: false })));
  womenHeader.position.set(13.6, 3.05, 2.85);
  womenHeader.rotation.y = -Math.PI / 2;
  eastGroup.add(womenHeader);

  addBox(eastGroup, 3.85, 0.34, 0.78, 16.38, 0.68, 1.54, walnutMat, 0.03, true);
  addBox(eastGroup, 3.95, 0.08, 0.86, 16.38, 0.89, 1.56, marbleMat, 0.02);
  addBox(eastGroup, 3.75, 0.024, 0.024, 16.38, 0.5, 1.93, warmGlowMat);
  // Wall is at z = 1.15 (-Z behind vanity), so wallDirZ = -1 makes mirrors face +Z straight into Women's bay!
  addVanityStation(eastGroup, 15.1, 1.56, -1);
  addVanityStation(eastGroup, 16.38, 1.56, -1);
  addVanityStation(eastGroup, 17.66, 1.56, -1);
  addBox(eastGroup, 0.28, 0.36, 0.14, 18.7, 1.18, 1.24, brassMat, 0.03); // brass hand dryer
  addBox(eastGroup, 0.38, 0.56, 0.38, 19.35, 0.28, 1.54, darkStoneMat, 0.02);
  addBox(eastGroup, 0.4, 0.05, 0.4, 19.35, 0.57, 1.54, brassMat, 0.01);
  addPlanter(eastGroup, 19.55, 2.55, 0.78);

  // 3 closed Women's stalls along south wall (z = 3.8..5.4, facing -Z)
  for (let i = 0; i < 3; i++) {
    const sx = 15.05 + i * 1.72;
    addBox(eastGroup, 0.08, 2.55, 1.55, sx - 0.84, 1.4, 4.6, stallWomenMat);
    addBox(eastGroup, 1.54, 2.28, 0.08, sx, 1.32, 3.82, stallWomenMat, 0.01, true);
    addBox(eastGroup, 0.04, 0.38, 0.05, sx + 0.54, 1.05, 3.76, brassMat);
    const lMat = trackMat(new T.MeshBasicMaterial({ color: i === 0 ? '#f5b963' : '#34d399', toneMapped: false }));
    stallLatchMats.push(lMat);
    addBox(eastGroup, 0.16, 0.055, 0.04, sx, 2.58, 3.77, lMat);
    const stTex = trackTex(createSignTexture(`0${i + 1}`, i === 0 ? 'OCCUPIED' : 'FREE', i === 0 ? '#f5b963' : '#34d399'));
    const stBadge = new T.Mesh(trackGeo(new T.PlaneGeometry(0.46, 0.22)), trackMat(new T.MeshBasicMaterial({ map: stTex, toneMapped: false })));
    stBadge.position.set(sx, 1.68, 3.76);
    stBadge.rotation.y = Math.PI;
    eastGroup.add(stBadge);
  }
  addBox(eastGroup, 0.08, 2.55, 1.55, 19.35, 1.4, 4.6, stallWomenMat);

  addPlanter(eastGroup, 11.75, 4.65, 0.95);

  // Luxury washroom lighting
  addWingLight(eastLights, eastGroup, '#ffe2bd', 20, 12, 12.2, 3.0, -2.5); // Entry vestibule
  addWingLight(eastLights, eastGroup, '#d6ebff', 24, 14, 16.0, 3.0, -3.5); // Men's bay
  addWingLight(eastLights, eastGroup, '#ffdeb0', 26, 14, 16.4, 3.0, 2.8); // Women's bay
  addWingLight(eastLights, eastGroup, '#fff0d6', 16, 10, 16.0, 2.6, 0.0); // Accessible corridor

  return {
    westGroup,
    eastGroup,
    westDoors,
    eastDoors,
    collision,
    westLights,
    eastLights,
    lobbyScreen,
    faucetStreams,
    stallLatchMats,
    textures,
    materials,
    geometries,
  };
}
