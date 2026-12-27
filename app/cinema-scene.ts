import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const ROOM={width:15.6,depth:15.2,height:5.6,front:-5.2,back:10};
// Floor-to-ceiling IMAX Laser 1.90:1 aspect ratio
export const SCREEN={width:9.8,height:5.15,y:2.93,z:-4.90};

const W = 1.95;
export const THEATRE_CONFIG = {
 seatWidth:W,seatDepth:1.10*W,seatGapX:.25*W,rowPitch:2.25*W,
 riserHeight:.42*W,stairsPerRiser:4,stairRise:.42*W/4,stairDepth:.19*W,
 sideAisleWidth:.85*W,mainAisleWidth:1.10*W,seatCenterSpacingX:1.25*W
};
const NUM_SEATS_PER_ROW=5,NUM_ROWS=2;
const TOTAL_ROW_WIDTH=NUM_SEATS_PER_ROW*W+(NUM_SEATS_PER_ROW-1)*THEATRE_CONFIG.seatGapX;
const START_X=-TOTAL_ROW_WIDTH/2+W/2;
const Z_OFFSET=1;

export type SeatData={id:string;position:T.Vector3;rotation:number;interactionPoint:T.Vector3;sitPosition:T.Vector3;sitRotation:number;cameraPosition:T.Vector3;cameraTarget:T.Vector3;occupancyState:'free'|'occupied'};

export const seats: SeatData[] = Array.from({ length: NUM_SEATS_PER_ROW * NUM_ROWS }, (_, i) => {
  const row = Math.floor(i / NUM_SEATS_PER_ROW);
  const col = i % NUM_SEATS_PER_ROW;

  const x=START_X+col*(THEATRE_CONFIG.seatWidth+THEATRE_CONFIG.seatGapX);
  const y = row * THEATRE_CONFIG.riserHeight;
  const z = Z_OFFSET + row * THEATRE_CONFIG.rowPitch;
  return {
    id: `${String.fromCharCode(65 + row)}${col + 1}`,
    position: new T.Vector3(x, y, z),
    rotation: 0,
    interactionPoint: new T.Vector3(x, y, z - 1.72),
    sitPosition: new T.Vector3(x, y - 0.15, z + 0.16),
    sitRotation: 0,
    cameraPosition: new T.Vector3(x, y + 1.52, z + 0.05),
    cameraTarget: new T.Vector3(0, 2.95, -4.92),
    occupancyState: 'free'
  };
});

export function floorHeight(z: number, x = 6.7) {
  for (let row = NUM_ROWS - 1; row >= 1; row--) {
    const p_start = Z_OFFSET + row * THEATRE_CONFIG.rowPitch - 2.1;
    const p_stairs_start = p_start - THEATRE_CONFIG.stairsPerRiser * THEATRE_CONFIG.stairDepth;
    const p_stairs_end = p_start;

    if (z >= p_stairs_end) return row * THEATRE_CONFIG.riserHeight;
    if (z >= p_stairs_start) {
      const isSideAisle = Math.abs(x) >= TOTAL_ROW_WIDTH / 2;
      if (isSideAisle) {
        const progress = (z - p_stairs_start) / (p_stairs_end - p_stairs_start);
        return (row - 1) * THEATRE_CONFIG.riserHeight + progress * THEATRE_CONFIG.riserHeight;
      }
      return (row - 1) * THEATRE_CONFIG.riserHeight;
    }
  }
  return 0;
}

function createImaxWelcomeTexture() {
  const c = document.createElement('canvas');
  c.width = 1920;
  c.height = 1008;
  const ctx = c.getContext('2d')!;

  // Deep matte IMAX obsidian background
  const bg = ctx.createRadialGradient(960, 504, 60, 960, 504, 1180);
  bg.addColorStop(0, '#0d1726');
  bg.addColorStop(0.55, '#070a10');
  bg.addColorStop(1, '#020305');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle horizontal optical lens wash
  const beam = ctx.createRadialGradient(960, 510, 20, 960, 510, 760);
  beam.addColorStop(0, 'rgba(90, 175, 255, 0.20)');
  beam.addColorStop(0.35, 'rgba(60, 130, 220, 0.08)');
  beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = beam;
  ctx.fillRect(0, 0, c.width, c.height);

  // Architectural aspect frame lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(86, 66, 1748, 876);

  // Corner optical ticks
  ctx.strokeStyle = 'rgba(124, 196, 255, 0.55)';
  ctx.lineWidth = 3;
  const m = 86, w = 1748, h = 876, t = 34;
  ctx.beginPath();
  ctx.moveTo(m, 66 + t); ctx.lineTo(m, 66); ctx.lineTo(m + t, 66);
  ctx.moveTo(m + w - t, 66); ctx.lineTo(m + w, 66); ctx.lineTo(m + w, 66 + t);
  ctx.moveTo(m, 66 + h - t); ctx.lineTo(m, 66 + h); ctx.lineTo(m + t, 66 + h);
  ctx.moveTo(m + w - t, 66 + h); ctx.lineTo(m + w, 66 + h); ctx.lineTo(m + w, 66 + h - t);
  ctx.stroke();

  // Subtle laser horizon divider gradient
  const line = ctx.createLinearGradient(520, 0, 1400, 0);
  line.addColorStop(0, 'rgba(124,196,255,0)');
  line.addColorStop(0.5, 'rgba(124,196,255,0.65)');
  line.addColorStop(1, 'rgba(124,196,255,0)');

  // Crisp studio wordmark
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(124, 196, 255, 0.85)';
  ctx.font = '600 22px Arial, Helvetica, sans-serif';
  ctx.fillText('P R I V A T E   I M A X   S C R E E N I N G   R O O M', 960, 418);

  const wordGrad = ctx.createLinearGradient(0, 450, 0, 560);
  wordGrad.addColorStop(0, '#ffffff');
  wordGrad.addColorStop(1, '#bfd8f2');
  ctx.fillStyle = wordGrad;
  ctx.font = '700 88px "Space Grotesk", Arial, Helvetica, sans-serif';
  ctx.fillText('ETERNAL DRAFT', 960, 502);

  ctx.fillStyle = 'rgba(244, 246, 250, 0.72)';
  ctx.font = '500 26px Arial, Helvetica, sans-serif';
  ctx.fillText('S   T   U   D   I   O   S', 960, 564);

  const lineY = 594;
  ctx.fillStyle = line;
  ctx.fillRect(520, lineY, 880, 2);

  ctx.fillStyle = 'rgba(218, 226, 240, 0.44)';
  ctx.font = '500 20px Arial, Helvetica, sans-serif';
  ctx.fillText('1.90 : 1   ·   LASER PROJECTION   ·   BRING YOUR FILM TO BEGIN', 960, 650);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;

  // Stamp Eternal Draft Studios logo cleanly above the wordmark once loaded
  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const sz = 132;
      const lx = 960 - sz / 2;
      const ly = 240;
      ctx.save();
      ctx.shadowColor = 'rgba(88, 175, 255, 0.42)';
      ctx.shadowBlur = 32;
      ctx.drawImage(img, lx, ly, sz, sz);
      ctx.restore();
      tex.needsUpdate = true;
    };
    img.src = '/logo.png';
  }
  return tex;
}

function createMinimalPosterTexture(edition: string, subtitle: string) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 384;
  const cx = cv.getContext('2d')!;
  const grad = cx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, '#10151f');
  grad.addColorStop(1, '#07090d');
  cx.fillStyle = grad;
  cx.fillRect(0, 0, 256, 384);

  const orb = cx.createRadialGradient(128, 152, 8, 128, 152, 92);
  orb.addColorStop(0, 'rgba(124,196,255,0.45)');
  orb.addColorStop(0.5, 'rgba(59,130,246,0.12)');
  orb.addColorStop(1, 'rgba(0,0,0,0)');
  cx.fillStyle = orb;
  cx.beginPath();
  cx.arc(128, 152, 92, 0, Math.PI * 2);
  cx.fill();

  cx.strokeStyle = 'rgba(255,255,255,0.22)';
  cx.lineWidth = 1.5;
  cx.strokeRect(24, 24, 208, 336);

  cx.fillStyle = 'rgba(124,196,255,0.8)';
  cx.textAlign = 'center';
  cx.font = '600 11px Arial, sans-serif';
  cx.fillText(edition, 128, 66);

  cx.strokeStyle = 'rgba(255,255,255,0.35)';
  cx.lineWidth = 1;
  cx.strokeRect(72, 118, 112, 62);

  cx.fillStyle = '#edf2f7';
  cx.font = '700 16px Arial, sans-serif';
  cx.fillText('ETERNAL DRAFT', 128, 286);
  cx.fillStyle = 'rgba(218,226,240,0.52)';
  cx.font = '500 10px Arial, sans-serif';
  cx.fillText(subtitle, 128, 312);

  const tx = new T.CanvasTexture(cv);
  tx.colorSpace = T.SRGBColorSpace;
  return tx;
}

function createLoungeBannerTexture() {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 576;
  const cx = cv.getContext('2d')!;
  const grad = cx.createLinearGradient(0, 0, 1024, 576);
  grad.addColorStop(0, '#070a10');
  grad.addColorStop(0.5, '#0c1320');
  grad.addColorStop(1, '#05070b');
  cx.fillStyle = grad;
  cx.fillRect(0, 0, 1024, 576);

  const glow = cx.createRadialGradient(512, 288, 20, 512, 288, 420);
  glow.addColorStop(0, 'rgba(90,175,255,0.22)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  cx.fillStyle = glow;
  cx.fillRect(0, 0, 1024, 576);

  cx.strokeStyle = 'rgba(255,255,255,0.12)';
  cx.lineWidth = 2;
  cx.strokeRect(48, 48, 928, 480);

  cx.textAlign = 'center';
  cx.textBaseline = 'middle';
  cx.fillStyle = '#f4f6fa';
  cx.font = '700 54px Arial, sans-serif';
  cx.fillText('ETERNAL DRAFT', 512, 316);
  cx.fillStyle = 'rgba(124,196,255,0.85)';
  cx.font = '500 22px Arial, sans-serif';
  cx.fillText('S  T  U  D  I  O  S   ·   L  O  U  N  G  E', 512, 378);

  const tx = new T.CanvasTexture(cv);
  tx.colorSpace = T.SRGBColorSpace;
  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const sz = 112;
      cx.save();
      cx.shadowColor = 'rgba(88,175,255,0.38)';
      cx.shadowBlur = 24;
      cx.drawImage(img, 512 - sz / 2, 146, sz, sz);
      cx.restore();
      tx.needsUpdate = true;
    };
    img.src = '/logo.png';
  }
  return tx;
}

export function buildCinema(scene:T.Scene){
  const materials:T.Material[]=[];
  const geometries=new Map<string,T.BufferGeometry>();
  const mat=(color:string,roughness=.7,metalness=0)=>{
    const m=new T.MeshStandardMaterial({color,roughness,metalness});
    materials.push(m);
    return m;
  };

  // Architectural IMAX acoustic obsidian, graphite & anodized slate palette
  const wall=mat('#14171d', .92, .05);
  const panel=mat('#1a1e26', .84, .08);
  const trim=mat('#0b0d12', .42, .62);
  const titanium=mat('#525c6b', .32, .8);
  const seatVelvet=mat('#202530', .68, .06);
  const seatCushion=mat('#29303e', .62, .08);
  const base=mat('#0a0c10', .55, .35);
  const floor=mat('#111419', .96, .02);
  const leaf=mat('#1e2d28', .9);

  // Dynamic dimmable emissive strips
  const glow=new T.MeshBasicMaterial({color:'#c8ddf7'});
  const stepGlow=new T.MeshBasicMaterial({color:'#58a6ff'});
  const screenBackGlowMat=new T.MeshBasicMaterial({color:'#2d6cb5', transparent:true, opacity:0.22, depthWrite:false});
  materials.push(glow, stepGlow, screenBackGlowMat);

  function box(parent:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material,r=0){
    const key=[w,h,d,r].join('/');
    let geo=geometries.get(key);
    if(!geo){
      geo=r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d);
      geometries.set(key,geo);
    }
    const mesh=new T.Mesh(geo,m);
    mesh.position.set(x,y,z);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }

  const collision:T.Object3D[]=[];

  // Main floor
  box(scene,15.6,.2,18,0,-.1,1,floor);

  // Tiered riser + recessed cool-blue LED stair safety strips
  for (let row = 1; row < NUM_ROWS; row++) {
    const p_start = Z_OFFSET + row * THEATRE_CONFIG.rowPitch - 2.1;
    const p_stairs_start = p_start - THEATRE_CONFIG.stairsPerRiser * THEATRE_CONFIG.stairDepth;
    const p_stairs_end = p_start;
    const depth = ROOM.back - p_start;
    const y_center = (row * THEATRE_CONFIG.riserHeight) / 2;

    collision.push(box(scene,TOTAL_ROW_WIDTH,row*THEATRE_CONFIG.riserHeight,depth,0,y_center,p_start+depth/2,floor));
    box(scene,TOTAL_ROW_WIDTH,.018,.025,0,row*THEATRE_CONFIG.riserHeight+.009,p_start+.018,stepGlow);
    const sideDepth=ROOM.back-p_stairs_end;
    const sideCenterX=TOTAL_ROW_WIDTH/2+THEATRE_CONFIG.sideAisleWidth/2;
    for (const side of [-1, 1]) {
      collision.push(box(scene, THEATRE_CONFIG.sideAisleWidth, row * THEATRE_CONFIG.riserHeight, sideDepth, side * sideCenterX, y_center, p_stairs_end + sideDepth / 2, floor));

      for (let s = 0; s < THEATRE_CONFIG.stairsPerRiser; s++) {
        const stairY = (row - 1) * THEATRE_CONFIG.riserHeight + (s + 1) * THEATRE_CONFIG.stairRise;
        const stairZ = p_stairs_start + s * THEATRE_CONFIG.stairDepth + THEATRE_CONFIG.stairDepth / 2;
        collision.push(box(scene, THEATRE_CONFIG.sideAisleWidth, stairY, THEATRE_CONFIG.stairDepth, side * sideCenterX, stairY / 2, stairZ, floor));
        box(scene, THEATRE_CONFIG.sideAisleWidth, 0.016, 0.022, side * sideCenterX, stairY + 0.008, stairZ - THEATRE_CONFIG.stairDepth / 2 + 0.016, stepGlow);
      }
    }
  }

  // Front & rear walls
  collision.push(
    box(scene,15.6,5.6,.25,0,2.8,-5.2,wall),
    box(scene,13.35,5.6,.25,-1.125,2.8,10,wall),
    box(scene,2.25,2.6,.25,6.675,4.3,10,wall)
  );

  // Subtle modern EXIT sign
  const exitC=document.createElement('canvas');exitC.width=256;exitC.height=128;
  const ex=exitC.getContext('2d')!;
  ex.fillStyle='#06080b';ex.fillRect(0,0,256,128);
  ex.fillStyle='#34d399';ex.font='bold 46px Arial, sans-serif';ex.textAlign='center';ex.textBaseline='middle';
  ex.fillText('EXIT',128,64);
  const exT=new T.CanvasTexture(exitC);exT.colorSpace=T.SRGBColorSpace;
  const exMesh=new T.Mesh(new T.PlaneGeometry(0.95,.46),new T.MeshBasicMaterial({map:exT}));
  exMesh.position.set(6.675,3.3,9.87);exMesh.rotation.y=Math.PI;scene.add(exMesh);

  // Side walls: ribbed matte acoustic baffles + recessed linear LED sconces
  for(const s of [-1,1]){
    collision.push(box(scene,.25,5.6,18,s*7.8,2.8,1,wall));
    for(const z of [-5.4,-1.7,2,5.7,9.1]){
      box(scene,.08,4.6,2.95,s*7.64,2.8,z,panel);
      for(const dz of [-1.48,1.48]) box(scene,.12,4.68,.045,s*7.56,2.8,z+dz,trim);
      for(const y of [.48,5.12]) box(scene,.12,.045,3.05,s*7.56,y,z,trim);
      // Minimal vertical acoustic rib + slim linear LED strip
      box(scene,.14,4.2,.06,s*7.51,2.8,z+1.73,trim);
      box(scene,.035,3.4,.025,s*7.41,2.8,z+1.73,glow);
    }
    // Continuous recessed floor aisle guide strip
    box(scene,.03,.022,17.2,s*7.5,.16,1,stepGlow);

    // Minimalist monochrome edition posters
    for(const [idx, z] of ([-2.4,5.7] as const).entries()){
      const art=new T.Group();art.position.set(s*7.46,2.7,z);art.rotation.y=-s*Math.PI/2;scene.add(art);
      box(art,1.22,1.82,.06,0,0,0,titanium);
      box(art,1.15,1.75,.08,0,0,.02,base);
      const tx = createMinimalPosterTexture(idx === 0 ? 'EDITION 01' : 'EDITION 02', idx === 0 ? 'IMAX LASER SERIES' : 'PRIVATE SCREENING');
      const am=new T.MeshStandardMaterial({map:tx,roughness:.78});materials.push(am);
      const ap=new T.Mesh(new T.PlaneGeometry(1.08,1.64),am);ap.position.z=.07;art.add(ap);
    }
  }

  // Ceiling with dark architectural acoustic ribs & minimal light coves
  box(scene,15.6,.22,18,0,5.65,1,base);
  for(const s of [-1,1]){
    box(scene,.72,.24,18,s*7.14,5.36,1,panel);
    box(scene,.022,.02,17,s*6.78,5.23,1,stepGlow);
  }
  for(const z of [-6.8,3,8.8]){
    box(scene,14.3,.2,.42,0,5.34,z,trim);
    box(scene,13.6,.02,.018,0,5.23,z-.2,titanium);
  }

  // Colossal IMAX Laser Screen with razor-thin bezel + subtle backlit optical halo
  // Strictly separated Z layers to prevent depth-buffer z-fighting / flickering:
  // wall front: -5.075 | glow: -5.055 | outer frame: -4.97 | trim: -4.95 | matte back: -4.935 | screen: -4.90 | video: -4.87
  const screenBackGlow = new T.Mesh(new T.PlaneGeometry(SCREEN.width + 1.4, SCREEN.height + 0.9), screenBackGlowMat);
  screenBackGlow.position.set(0, SCREEN.y, -5.055);
  scene.add(screenBackGlow);

  box(scene, SCREEN.width + 0.34, SCREEN.height + 0.28, 0.08, 0, SCREEN.y, -5.01, base, 0.02);
  box(scene, SCREEN.width + 0.10, SCREEN.height + 0.08, 0.03, 0, SCREEN.y, -4.965, titanium);
  box(scene, SCREEN.width + 0.02, SCREEN.height + 0.02, 0.02, 0, SCREEN.y, -4.945, base);
  // Low sleek front speaker apron
  box(scene, 8.8, .26, .58, 0, .13, -4.46, trim, .02);
  for(let x=-3.6;x<3.7;x+=1.2) box(scene,.014,.22,.012,x,.14,-4.16,titanium);

  const welcome = createImaxWelcomeTexture();
  const screen = new T.Mesh(new T.PlaneGeometry(SCREEN.width, SCREEN.height), new T.MeshBasicMaterial({map:welcome, toneMapped:false}));
  screen.position.set(0, SCREEN.y, SCREEN.z);
  scene.add(screen);

  // Flanking IMAX Line-Array Speaker Towers & minimal planters
  for(const s of [-1,1]){
    const speaker=new T.Group();speaker.position.set(s*6.15,0,-4.22);scene.add(speaker);
    box(speaker,.68,2.55,.56,0,1.275,0,base,.02);
    box(speaker,.70,.02,.58,0,2.56,0,titanium);
    for(const [y,r] of [[.52,.22],[1.24,.21],[1.92,.15],[2.32,.1]]){
      const ring=new T.Mesh(new T.CylinderGeometry(r,r,.03,24),titanium);
      ring.rotation.x=Math.PI/2;ring.position.set(0,y,.295);speaker.add(ring);
      const cone=new T.Mesh(new T.SphereGeometry(r*.68,16,8),base);
      cone.scale.z=.2;cone.position.set(0,y,.32);speaker.add(cone);
    }
    const plant=new T.Group();plant.position.set(s*7.08,0,-3.35);scene.add(plant);
    const pot=new T.Mesh(new T.CylinderGeometry(.29,.22,.56,16),trim);pot.position.y=.28;plant.add(pot);
    for(let i=0;i<11;i++){
      const angle=i*2.4,h=.76+(i%4)*.24;
      const stem=new T.Mesh(new T.CylinderGeometry(.014,.02,h,5),leaf);
      stem.position.set(Math.sin(angle)*.12,.48+h/2,Math.cos(angle)*.12);plant.add(stem);
      const l=new T.Mesh(new T.SphereGeometry(1,8,5),leaf);
      l.scale.set(.09,.44,.05);l.position.set(Math.sin(angle)*.26,h+.44,Math.cos(angle)*.26);
      l.rotation.set(Math.cos(angle)*.48,angle,Math.sin(angle)*.6);plant.add(l);
    }
  }

  // Tailored Midnight Slate Recliners + Interactive Halo Rings
  const chairs:T.Group[]=[];
  const seatHalos: Record<string, T.MeshBasicMaterial> = {};
  const haloGeo = new T.RingGeometry(1.03, 1.11, 36);
  for(const seat of seats){
    const c=new T.Group();
    c.position.copy(seat.position);
    c.userData.seat=seat.id;
    c.scale.y=.85;
    scene.add(c);
    chairs.push(c);

    // Subtle interactive glow halo around base (hover / nearby / occupancy)
    const haloMat = new T.MeshBasicMaterial({color:'#7cc4ff', transparent:true, opacity:0, side:T.DoubleSide, depthWrite:false});
    materials.push(haloMat);
    seatHalos[seat.id] = haloMat;
    const halo = new T.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(0, 0.035, -0.05);
    c.add(halo);

    box(c,1.89,.16,1.98,0,.12,0,base,.055);
    box(c,1.82,.28,1.82,0,.33,0,seatVelvet,.095);
    box(c,1.23,.23,1.23,0,.58,-.15,seatCushion,.085);
    const back=box(c,1.4,1.65,.34,0,1.28,.64,seatVelvet,.13);
    back.rotation.x=-.07;
    box(c,1.17,.46,.14,0,1.8,.41,seatCushion,.08);
    box(c,1.18,.72,.1,0,1.17,.4,seatVelvet,.06);
    for(const s of [-1,1]){
      box(c,.3,.6,1.74,s*.8,.6,-.02,seatVelvet,.11);
      box(c,.35,.19,1.62,s*.8,.94,-.07,seatCushion,.085);
      const ring=new T.Mesh(new T.CylinderGeometry(.105,.105,.022,20),titanium);
      ring.position.set(s*.8,1.046,-.52);c.add(ring);
      const well=new T.Mesh(new T.CylinderGeometry(.079,.079,.025,20),base);
      well.position.set(s*.8,1.048,-.52);c.add(well);
    }
    box(c,1.2,.17,.56,0,.32,-1.1,seatCushion,.065);
    box(c,.16,.14,.022,0,1.07,.842,titanium,.014);
    box(c,.06,.055,.025,0,1.07,.86,base);
  }

  // Balanced minimal IMAX architectural lighting
  const hemi=new T.HemisphereLight('#c9dbf5','#131822',0.9);scene.add(hemi);
  const key=new T.DirectionalLight('#e6f0ff',1.35);
  key.position.set(0,5.2,3.5);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  key.shadow.camera.left=-9;key.shadow.camera.right=9;key.shadow.camera.top=10;key.shadow.camera.bottom=-10;
  key.shadow.bias=-.001;
  scene.add(key);

  const lamps:T.PointLight[]=[];
  for(const s of [-1,1]){
    for(const z of [-3.72,3.68,7.38]){
      const l=new T.PointLight('#b8d7ff',5.5,6.5,2);
      l.position.set(s*6.9,3,z);
      scene.add(l);
      lamps.push(l);
    }
  }
  const leftSpill=new T.PointLight('#4c8ad9',4.5,14,2);leftSpill.position.set(-3.8,2.6,-3.2);scene.add(leftSpill);
  const centerSpill=new T.PointLight('#74b3ff',7.5,18,2);centerSpill.position.set(0,2.7,-2.6);scene.add(centerSpill);
  const rightSpill=new T.PointLight('#4c8ad9',4.5,14,2);rightSpill.position.set(3.8,2.6,-3.2);scene.add(rightSpill);

  // Rear minimalist lounge bar (matte obsidian & brushed titanium)
  const loungeFloor=(NUM_ROWS - 1) * THEATRE_CONFIG.riserHeight;
  const slateWall=mat('#1b2029', .88, .08);
  const counterMat=mat('#14171d', .5, .3);
  const bottle=mat('#1f3340', .28, .2);
  box(scene,15.6,.3,7,0,loungeFloor-.15,13.5,floor);
  collision.push(box(scene,15.6,5.6,.25,0,2.8,17,slateWall));
  for(const side of [-1,1]) collision.push(box(scene,.25,5.6,7,side*7.8,2.8,13.5,slateWall));
  box(scene,15.6,.2,7,0,5.6,13.5,base);

  const bannerTex=createLoungeBannerTexture();
  const promoGroup=new T.Group();promoGroup.position.set(-1.125,2.95,10.126);scene.add(promoGroup);
  box(promoGroup,8.2,4.7,.1,0,0,-.05,trim);
  box(promoGroup,8.2,.08,.12,0,2.3,0,titanium);box(promoGroup,8.2,.08,.12,0,-2.3,0,titanium);
  box(promoGroup,.08,4.5,.12,-4.05,0,0,titanium);box(promoGroup,.08,4.5,.12,4.05,0,0,titanium);
  const banner=new T.Mesh(new T.PlaneGeometry(8.0,4.5),new T.MeshBasicMaterial({map:bannerTex}));
  banner.position.set(0,0,.01);promoGroup.add(banner);

  const loungeLamp=new T.PointLight('#b8d7ff',20,12,2);loungeLamp.position.set(0,4.5,13);scene.add(loungeLamp);
  const counterGroup=new T.Group();counterGroup.position.set(1,loungeFloor,14.5);scene.add(counterGroup);
  box(counterGroup,6.2,1.15,1,0,.575,0,counterMat);
  box(counterGroup,6.45,.12,1.25,0,1.2,0,base,.025);
  box(counterGroup,6.2,.025,.02,0,1.12,-.53,stepGlow);
  for(let x=-3;x<=3;x+=.18) box(counterGroup,.035,1.06,.025,x,.56,-.52,titanium);
  for(const x of [-1.9,1.9]) for(const y of [1.3,2.1,2.9]){
    box(scene,1.6,.06,.34,x+1,y+loungeFloor,16.5,base);
    for(let i=0;i<4;i++){
      const b=new T.Mesh(new T.CylinderGeometry(.055,.07,.28,8),bottle);
      b.position.set(x+.45+i*.27,y+loungeFloor+.17,16.5);scene.add(b);
    }
  }
  const menuTex=new T.TextureLoader().load('/menu-card.jpg');menuTex.colorSpace=T.SRGBColorSpace;
  const menuGroup=new T.Group();menuGroup.position.set(1,3.0,16.87);menuGroup.rotation.y=Math.PI;scene.add(menuGroup);
  box(menuGroup,2.0,2.7,.1,0,0,-.05,trim);
  box(menuGroup,2.0,.08,.12,0,1.3,0,titanium);box(menuGroup,2.0,.08,.12,0,-1.3,0,titanium);
  box(menuGroup,.08,2.5,.12,-.95,0,0,titanium);box(menuGroup,.08,2.5,.12,.95,0,0,titanium);
  const menu=new T.Mesh(new T.PlaneGeometry(1.8,2.5),new T.MeshBasicMaterial({map:menuTex}));
  menu.position.set(0,0,.01);menuGroup.add(menu);

  for(const x of [-5,-2.8]){
    const table=new T.Mesh(new T.CylinderGeometry(.65,.65,.08,24),counterMat);
    table.position.set(x,loungeFloor+.95,11.8);scene.add(table);
    box(scene,.1,.85,.1,x,loungeFloor+.45,11.8,base);
    for(const dz of [-.95,.95]){
      box(scene,.65,.1,.65,x,loungeFloor+.58,11.8+dz,seatVelvet,.03);
      for(const dx of [-.24,.24]) box(scene,.06,.55,.06,x+dx,loungeFloor+.3,11.8+dz,base);
    }
  }
  for(const x of [-.8,1,2.8]){
    box(scene,.6,.12,.6,x,loungeFloor+.65,13.3,seatVelvet,.04);
    box(scene,.1,.6,.1,x,loungeFloor+.3,13.3,base);
  }
  for(const x of [-1.5, -0.2, 1.2, 2.5]){
    const snack=createSnacks();
    snack.position.set(x,loungeFloor+1.31,14.4);
    scene.add(snack);
  }
  const waiter1=createAvatar('#2a313d');waiter1.root.position.set(-0.5,loungeFloor,15.6);waiter1.root.rotation.y=Math.PI;scene.add(waiter1.root);
  const waiter2=createAvatar('#2a313d');waiter2.root.position.set(2.5,loungeFloor,15.6);waiter2.root.rotation.y=Math.PI;scene.add(waiter2.root);

  // IMAX Dual-Laser Projection Booth Window & Optical Volumetric Beam
  const boothGroup = new T.Group();
  boothGroup.position.set(0, 4.56, 9.85);
  scene.add(boothGroup);
  // Recessed anodized booth frame + smoked optical port glass
  box(boothGroup, 2.35, 0.72, 0.14, 0, 0, 0, trim, 0.02);
  box(boothGroup, 2.24, 0.62, 0.08, 0, 0, -0.04, base);
  const portGlassMat = new T.MeshStandardMaterial({ color: '#09111f', roughness: 0.12, metalness: 0.72 });
  materials.push(portGlassMat);
  const portGlass = new T.Mesh(new T.PlaneGeometry(2.08, 0.48), portGlassMat);
  portGlass.position.set(0, 0, -0.085);
  portGlass.rotation.y = Math.PI;
  boothGroup.add(portGlass);
  // Subtle booth frame accent hairline
  box(boothGroup, 2.1, 0.014, 0.018, 0, 0.31, -0.08, titanium);
  box(boothGroup, 2.1, 0.014, 0.018, 0, -0.31, -0.08, titanium);

  // Dual IMAX Laser projector lens barrels & glowing aperture cores
  const lensGlowMat = new T.MeshBasicMaterial({ color: '#8acbff', transparent: true, opacity: 0.9, toneMapped: false });
  materials.push(lensGlowMat);
  const lensTilt = Math.atan2(4.56 - SCREEN.y, 9.72 - SCREEN.z);
  for (const side of [-1, 1]) {
    const lensAssembly = new T.Group();
    lensAssembly.position.set(side * 0.28, -0.02, -0.085);
    lensAssembly.rotation.x = -lensTilt;
    boothGroup.add(lensAssembly);
    const barrel = new T.Mesh(new T.CylinderGeometry(0.11, 0.13, 0.16, 24), titanium);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -0.04;
    lensAssembly.add(barrel);
    const collar = new T.Mesh(new T.CylinderGeometry(0.095, 0.095, 0.03, 24), base);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = -0.115;
    lensAssembly.add(collar);
    const aperture = new T.Mesh(new T.CircleGeometry(0.072, 24), lensGlowMat);
    aperture.position.z = -0.132;
    aperture.rotation.y = Math.PI;
    lensAssembly.add(aperture);
  }
  const projectorLight = new T.PointLight('#7cc4ff', 2.4, 4.5, 2);
  projectorLight.position.set(0, 4.52, 9.45);
  scene.add(projectorLight);

  // Volumetric IMAX Projection Frustum (exact rectangular beam from dual lenses to screen)
  const portZ = 9.65;
  const scrZ = SCREEN.z + 0.16; // stop cleanly in front of videoMesh (-4.87)
  const pHW = 0.42, pHH = 0.14, pY = 4.54;
  const sHW = SCREEN.width * 0.485, sHH = SCREEN.height * 0.475, sY = SCREEN.y;

  const pTL = [-pHW, pY + pHH, portZ];
  const pTR = [pHW, pY + pHH, portZ];
  const pBR = [pHW, pY - pHH, portZ];
  const pBL = [-pHW, pY - pHH, portZ];
  const sTL = [-sHW, sY + sHH, scrZ];
  const sTR = [sHW, sY + sHH, scrZ];
  const sBR = [sHW, sY - sHH, scrZ];
  const sBL = [-sHW, sY - sHH, scrZ];

  const frustumPositions = new Float32Array([
    ...pTL, ...pTR, ...sTR, ...pTL, ...sTR, ...sTL, // top
    ...pBR, ...pBL, ...sBL, ...pBR, ...sBL, ...sBR, // bottom
    ...pBL, ...pTL, ...sTL, ...pBL, ...sTL, ...sBL, // left
    ...pTR, ...pBR, ...sBR, ...pTR, ...sBR, ...sTR, // right
  ]);
  const frustumUVs = new Float32Array([
    0,0, 1,0, 1,1, 0,0, 1,1, 0,1,
    0,0, 1,0, 1,1, 0,0, 1,1, 0,1,
    0,0, 1,0, 1,1, 0,0, 1,1, 0,1,
    0,0, 1,0, 1,1, 0,0, 1,1, 0,1,
  ]);
  const beamGeo = new T.BufferGeometry();
  beamGeo.setAttribute('position', new T.BufferAttribute(frustumPositions, 3));
  beamGeo.setAttribute('uv', new T.BufferAttribute(frustumUVs, 2));
  beamGeo.computeVertexNormals();

  const beamUniforms = {
    uColor: { value: new T.Color('#7cc4ff') },
    uIntensity: { value: 0.22 },
    uTime: { value: 0 },
  };
  const beamMat = new T.ShaderMaterial({
    uniforms: beamUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        // Soft edges across each face so frustum corners vanish cleanly
        float edgeX = pow(max(0.0, sin(vUv.x * 3.14159265)), 1.55);
        // Smooth entry from aperture + exponential decay toward the giant screen
        float along = smoothstep(0.0, 0.04, vUv.y) * exp(-vUv.y * 1.85) * smoothstep(1.0, 0.72, vUv.y);
        // Signature dual-laser split intensity near the projection port
        float dual = mix(1.0, 0.65 + 0.55 * (exp(-pow((vUv.x - 0.32) * 5.2, 2.0)) + exp(-pow((vUv.x - 0.68) * 5.2, 2.0))), smoothstep(0.28, 0.0, vUv.y));
        // View-dependent volumetric falloff
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 1.15);
        // Subtle drifting optical haze shimmer
        float shimmer = 0.88 + 0.12 * sin(vUv.y * 18.0 - uTime * 0.9 + sin(vUv.x * 9.0 + uTime * 0.35));
        float alpha = edgeX * along * dual * (0.28 + 0.72 * fresnel) * shimmer * uIntensity;
        gl_FragColor = vec4(uColor * (1.0 + (1.0 - vUv.y) * 0.45), clamp(alpha, 0.0, 0.42));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  });
  materials.push(beamMat);
  const projectorBeam = new T.Mesh(beamGeo, beamMat);
  projectorBeam.renderOrder = 4;
  projectorBeam.frustumCulled = false;
  scene.add(projectorBeam);

  // Subtle floating dust motes strictly inside the projection beam volume
  const moteCount = 150;
  const motePositions = new Float32Array(moteCount * 3);
  const moteBaseT = new Float32Array(moteCount);
  const moteUV = new Float32Array(moteCount * 2);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const t = Math.pow(Math.random(), 1.35) * 0.88 + 0.04;
    const ux = (Math.random() - 0.5) * 1.7;
    const uy = (Math.random() - 0.5) * 1.5;
    moteBaseT[i] = t;
    moteUV[i * 2] = ux;
    moteUV[i * 2 + 1] = uy;
    motePhase[i] = Math.random() * Math.PI * 2;
    const hw = T.MathUtils.lerp(pHW, sHW, t);
    const hh = T.MathUtils.lerp(pHH, sHH, t);
    motePositions[i * 3] = ux * hw;
    motePositions[i * 3 + 1] = T.MathUtils.lerp(pY, sY, t) + uy * hh;
    motePositions[i * 3 + 2] = T.MathUtils.lerp(portZ, scrZ, t);
  }
  const moteGeo = new T.BufferGeometry();
  moteGeo.setAttribute('position', new T.BufferAttribute(motePositions, 3));
  const moteCv = document.createElement('canvas');
  moteCv.width = 32; moteCv.height = 32;
  const mctx = moteCv.getContext('2d')!;
  const mg = mctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  mg.addColorStop(0, 'rgba(255,255,255,0.95)');
  mg.addColorStop(0.4, 'rgba(220,240,255,0.4)');
  mg.addColorStop(1, 'rgba(255,255,255,0)');
  mctx.fillStyle = mg;
  mctx.fillRect(0, 0, 32, 32);
  const moteTex = new T.CanvasTexture(moteCv);
  const moteMat = new T.PointsMaterial({
    map: moteTex,
    color: '#9fd0ff',
    size: 0.085,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
    blending: T.AdditiveBlending,
    sizeAttenuation: true,
  });
  materials.push(moteMat);
  const beamMotes = new T.Points(moteGeo, moteMat);
  beamMotes.renderOrder = 5;
  scene.add(beamMotes);

  return {
    screen,
    welcome,
    chairs,
    collision,
    hemi,
    key,
    lamps,
    leftSpill,
    centerSpill,
    rightSpill,
    glow,
    stepGlow,
    screenBackGlow,
    screenBackGlowMat,
    loungeLamp,
    seatHalos,
    projectorBeam,
    beamUniforms,
    lensGlowMat,
    projectorLight,
    beamMotes,
    moteMat,
    moteTex,
    moteBaseT,
    moteUV,
    motePhase,
    moteParams: { pHW, pHH, pY, portZ, sHW, sHH, sY, scrZ },
  };
}

export function createAvatar(color='#cfd6e0', gender='Male'){
  const root=new T.Group();
  const jacket=new T.MeshStandardMaterial({color,roughness:.82});
  const skin=new T.MeshStandardMaterial({color:'#c99e74',roughness:.78});
  const pants=new T.MeshStandardMaterial({color:'#1d222a'});
  const hair=new T.MeshStandardMaterial({color:'#1f1c1a'});
  function part(parent:T.Object3D,w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material,r=.025){
    const mesh=new T.Mesh(new RoundedBoxGeometry(w,h,d,2,r),m);
    mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh;
  }
  part(root,.55,.67,.29,0,1.12,0,jacket);part(root,.42,.42,.38,0,1.69,0,skin,.04);
  part(root,.44,.16,.4,0,1.9,.015,hair,.025);
  if(gender==='Female')part(root,.46,.55,.2,0,1.6,.18,hair);else part(root,.44,.24,.12,0,1.74,.16,hair);
  for(const s of [-1,1])part(root,.027,.027,.012,s*.09,1.72,-.195,hair,.002);part(root,.055,.06,.04,0,1.64,-.202,skin,.008);
  const arms:T.Group[]=[],legs:T.Group[]=[],knees:T.Group[]=[];
  for(const s of [-1,1]){
    const arm=new T.Group();arm.position.set(s*.365,1.41,0);
    part(arm,.17,.5,.2,0,-.23,0,jacket);part(arm,.15,.16,.18,0,-.55,0,skin);
    root.add(arm);arms.push(arm);
    const leg=new T.Group();leg.position.set(s*.145,.8,0);
    part(leg,.22,.34,.25,0,-.17,0,pants);
    const knee=new T.Group();knee.position.y=-.34;
    part(knee,.21,.35,.24,0,-.175,0,pants);part(knee,.24,.1,.37,0,-.38,-.06,hair);
    leg.add(knee);knees.push(knee);root.add(leg);legs.push(leg);
  }
  return{root,jacket,arms,legs,knees};
}

export function createSnacks(){
  const group=new T.Group();
  const tubMat=new T.MeshStandardMaterial({color:'#1d222c', roughness:.48, metalness:.3});
  const white=new T.MeshStandardMaterial({color:'#e5e9f0'});
  const cupMat=new T.MeshStandardMaterial({color:'#2c384a', roughness:.35, metalness:.5});
  const tub=new T.Mesh(new T.CylinderGeometry(.18,.13,.3,12),tubMat);tub.position.y=.15;group.add(tub);
  for(let i=0;i<16;i++){
    const kernel=new T.Mesh(new T.IcosahedronGeometry(.058,0),white);
    kernel.position.set(Math.sin(i*2.4)*.12,.3+Math.floor(i/7)*.038,Math.cos(i*2.4)*.12);
    group.add(kernel);
  }
  const drink=new T.Mesh(new T.CylinderGeometry(.09,.07,.3,12),cupMat);drink.position.set(.36,.15,0);group.add(drink);
  const straw=new T.Mesh(new T.CylinderGeometry(.009,.009,.25,5),white);straw.position.set(.36,.36,0);group.add(straw);
  return group;
}
