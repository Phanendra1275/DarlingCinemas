"use client";
import {useEffect,useRef} from 'react';
import * as T from 'three';
import {
  buildCinema,
  createAvatar,
  createCurvedScreenGeometry,
  floorHeight,
  seats,
  SCREEN,
  RISER_STARTS,
  SEAT_HALF_W,
  WING_FLOOR_Y,
  WING_OBSTACLES,
  SIDE_PORTAL_Z,
  SIDE_PORTAL_HALF_W,
  HALL_WALL_X,
  CAFE_BOUNDS,
  WC_BOUNDS,
  createSnacks,
  type SnackItem,
} from './cinema-scene';
import type { PartyMember, PartyReaction } from '../hooks/use-watch-party';
import { CinemaMultiplayer } from '../src/cinema/CinemaMultiplayer';
import { partyService } from '../src/services/partyService';

export type LightingPreset = 'Auto' | 'Lights On' | 'Dim' | 'Movie Dark';
export type DisplayMode = 'Vision HDR' | 'Q-Luxon HDR' | 'Reference DCI' | 'Vivid LED';
export type AudioMode = 'Spatial 3D' | 'Dialogue' | 'Night Mode' | 'Stereo';
export type ScreenFitMode = 'fit' | 'fill';
export type TheatreZone = 'hall' | 'cafe' | 'restrooms' | 'lounge';

export type CameraSettings={
  fov:number;distance:number;height:number;pitch:number;targetHeight:number;
  sideOffset:number;damping:number;sensitivity:number;
  heroX:number;heroY:number;heroZ:number;
  targetX:number;targetY:number;targetZ:number;
  yaw:number;collisionDistance:number
};

export const defaultCamera:CameraSettings={
  fov:64,distance:3.1,height:.64,pitch:.04,targetHeight:1.35,sideOffset:0,damping:6.5,sensitivity:.003,
  heroX:-5.4,heroY:4.35,heroZ:14.2,
  targetX:0.8,targetY:2.85,targetZ:-4.8,
  yaw:0,collisionDistance:.18
};

export const REFERENCE_GEOMETRY_VIEW:CameraSettings={
  fov:62,distance:0,height:1.2,pitch:0,targetHeight:1.2,sideOffset:0,damping:7,sensitivity:.003,
  heroX:5.5,heroY:1.2,heroZ:4.5,targetX:-1.0,targetY:1.2,targetZ:-2.0,yaw:0,collisionDistance:.18
};

export type TheatreProps={
  seat:string|null;
  video?:HTMLVideoElement|null;
  lite?:boolean;
  members?:PartyMember[];
  reactions?:PartyReaction[];
  service?:number;
  onSeat?:(seat:string)=>void;
  onNearbySeat?:(seat:string|null)=>void;
  onHoverSeat?:(info:{id:string;x:number;y:number}|null)=>void;
  onFps?:(fps:number)=>void;
  onWalk?:()=>void;
  moveRef?:React.MutableRefObject<{x:number;y:number;magnitude:number}>;
  reset?:number;
  zoom?:boolean;
  isTouch?:boolean;
  isLanding?:boolean;
  lightingPreset?:LightingPreset;
  displayMode?:DisplayMode;
  audioMode?:AudioMode;
  screenFitMode?:ScreenFitMode;
  occupiedSeats?:Record<string,{name:string;isMe:boolean;color:string}>;
  localReaction?:{emoji:string;id:string}|null;
  walk?:number;
  jacket?:string;
  cameraSettings?:CameraSettings;
  blocked?:boolean;
  quality?:string;
  reducedMotion?:boolean;
  highRefresh?:boolean;
  destination?:{id:string;request:number}|null;
  reservedSeat?:string|null;
  snackOrder?:{item:SnackItem;id:number}|null;
  faucetOn?:boolean;
  onZoneChange?:(zone:TheatreZone)=>void;
  onRouteCancel?:()=>void;
  onServiceState?:(state:string)=>void;
  onPlayerPresence?:(presence: { position: { x: number; y: number; z: number }; rotation: number; isWalking: boolean }) => void;
  name?:string;
  gender?:string;
  partyCode?:string|null;
  isHost?:boolean;
  onToast?:(msg:string)=>void;
  onTriggerWalkToSeat?:(seatId:string)=>void;
  cinemaMultiplayerRef?:React.MutableRefObject<CinemaMultiplayer|null>;
};

function createEmojiSprite(emoji: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0,0,128,128);
  ctx.font = '68px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(emoji, 64, 64);
  const tex = new T.CanvasTexture(canvas);
  const mat = new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new T.Sprite(mat);
  sprite.scale.set(0.65, 0.65, 1);
  sprite.position.set(0, 2.6, 0);
  sprite.visible = false;
  return { sprite, tex, mat, canvas, ctx };
}

export default function Theatre(props:TheatreProps){
  const host=useRef<HTMLDivElement>(null);
  const latest=useRef(props);
  useEffect(()=>{latest.current=props;});

  useEffect(()=>{
    if(!host.current)return;
    const el=host.current;
    el.style.backgroundColor='#050608';
    let renderer:T.WebGLRenderer;
    try{
      renderer=new T.WebGLRenderer({antialias:true, alpha:true, powerPreference:'high-performance', stencil:false, precision:'highp'});
    }catch{
      el.textContent='This device could not start the 3D cinema. Please enable WebGL.';
      return;
    }
    renderer.setClearColor('#050608', 1);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.08;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFShadowMap;
    renderer.domElement.style.position='absolute';
    renderer.domElement.style.top='0';
    renderer.domElement.style.left='0';
    renderer.domElement.style.pointerEvents='auto';
    el.appendChild(renderer.domElement);

    const scene=new T.Scene();
    scene.fog=new T.FogExp2('#07090e', 0.018);
    const room=buildCinema(scene);
    const avatar=createAvatar(latest.current.jacket??'#cfd6e0', latest.current.gender??'Male');
    scene.add(avatar.root);

    const nameCanvas=document.createElement('canvas');nameCanvas.width=256;nameCanvas.height=64;
    const nctx=nameCanvas.getContext('2d')!;
    const nameTex=new T.CanvasTexture(nameCanvas);
    const nameMat=new T.SpriteMaterial({map:nameTex,transparent:true,opacity:1,depthTest:false});
    const nameSprite=new T.Sprite(nameMat);
    nameSprite.scale.set(0.9,0.9*(64/256),1);
    nameSprite.position.set(0,2.05,0);
    nameSprite.visible=false;
    avatar.root.add(nameSprite);

    const localEmoji = createEmojiSprite('🍿');
    avatar.root.add(localEmoji.sprite);
    let localReactionStart = 0;
    let lastLocalReactionId = '';

    let lastName='';
    const camera=new T.PerspectiveCamera(62,1,.12,60);
    camera.position.set(defaultCamera.heroX, defaultCamera.heroY, defaultCamera.heroZ);

    // Cinema-grade procedural hall impulse response for damped auditorium acoustics (~0.42s RT60)
    const createHallImpulse = (ctx: BaseAudioContext, seconds = 0.42, decay = 3.2) => {
      const len = Math.floor(ctx.sampleRate * seconds);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      let seed = 1337;
      const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 * 2 - 1; };
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const env = Math.pow(1 - i / len, decay);
          data[i] = rand() * env * (i < 60 ? i / 60 : 1);
        }
      }
      return buf;
    };

    const listener=new T.AudioListener();
    camera.add(listener);
    const speakers: { audio: T.PositionalAudio, role: string }[] = [];
    const createSpeaker = (x:number, y:number, z:number, refD:number, roll:number, cone?:[number,number,number], role:string='main') => {
      const audio = new T.PositionalAudio(listener);
      audio.panner.panningModel = 'HRTF';
      audio.setRefDistance(refD);
      audio.setRolloffFactor(roll);
      audio.setDistanceModel('exponential');
      if (cone) audio.setDirectionalCone(cone[0], cone[1], cone[2]);
      audio.position.set(x, y, z);
      scene.add(audio);
      speakers.push({audio, role});
    };
    // 8 virtual positional speakers wrapping the 22m hall (Front L/C/R, Side L/R, Rear L/R, LFE sub)
    createSpeaker(-5.6, 3.8, -5.2, 14, 0.9, [160, 220, 0.25], 'front');
    createSpeaker(0, 3.8, -5.4, 16, 0.85, [150, 210, 0.2], 'center');
    createSpeaker(5.6, 3.8, -5.2, 14, 0.9, [160, 220, 0.25], 'front');
    createSpeaker(-10.2, 3.2, 4.0, 10, 1.4, undefined, 'surround');
    createSpeaker(10.2, 3.2, 4.0, 10, 1.4, undefined, 'surround');
    createSpeaker(-7.8, 3.6, 13.5, 10, 1.5, undefined, 'rear');
    createSpeaker(7.8, 3.6, 13.5, 10, 1.5, undefined, 'rear');
    createSpeaker(0, 0.3, -4.5, 18, 0.65, undefined, 'lfe');

    const player=new T.Vector3(8.5,0,-1.2),velocity=new T.Vector2(),desired=new T.Vector3(),focus=new T.Vector3(),direction=new T.Vector3(),orbitRay=new T.Raycaster(),hoverRay=new T.Raycaster();
    let overview=true,yaw=0,pitch=defaultCamera.pitch,distance=defaultCamera.distance,lastSeat:string|null=null,lastNearby:string|null=null,lastReset=latest.current.reset,lastWalk=latest.current.walk,lastDpr=0,lastFov=0,elapsed=0;
    let hoveredSeatId:string|null=null;
    let lastHoverEmit=0;
    let pointer:number|null=null,px=0,py=0,dragged=false,pinchDist:number|null=null;
    const activePointers=new Map<number,{x:number;y:number}>();
    const keys=new Set<string>();

    let video:HTMLVideoElement|null=null,texture:T.VideoTexture|null=null,lastVideoSrc:unknown=null;
    const qluxonUniforms = {
      uMap: { value: null as T.Texture | null },
      uContrast: { value: 1.12 },
      uSaturation: { value: 1.1 },
      uBlackFloor: { value: 0.006 },
      uExposure: { value: 1.05 },
      uDynamicVision: { value: 0.0 },
      uSceneLuma: { value: 0.35 },
      uCameraDist: { value: 8.0 },
      uAspect: { value: new T.Vector2(SCREEN.width, SCREEN.height) },
      uVideoScale: { value: new T.Vector2(1, 1) },
    };
    const videoMaterial = new T.ShaderMaterial({
      uniforms: qluxonUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uContrast;
        uniform float uSaturation;
        uniform float uBlackFloor;
        uniform float uExposure;
        uniform float uDynamicVision;
        uniform float uSceneLuma;
        uniform float uCameraDist;
        uniform vec2 uAspect;
        uniform vec2 uVideoScale;
        varying vec2 vUv;

        // Soft ACES-inspired highlight roll-off to preserve sky & neon detail
        vec3 highlightRolloff(vec3 x) {
          return (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
        }

        void main() {
          // Aspect-preserving UV mapping directly on the curved Q-Luxon wall
          vec2 vidUv = (vUv - 0.5) / max(uVideoScale, vec2(0.001)) + 0.5;
          if (vidUv.x < 0.0 || vidUv.x > 1.0 || vidUv.y < 0.0 || vidUv.y > 1.0) {
            gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
            return;
          }
          vec3 col = texture2D(uMap, vidUv).rgb;
          // True-black MicroLED floor crush for infinite Q-Luxon contrast
          col = max(vec3(0.0), (col - vec3(uBlackFloor)) / max(0.001, 1.0 - uBlackFloor));

          // Scene-adaptive Dynamic Vision HDR tone mapping
          if (uDynamicVision > 0.01) {
            float darkScene = smoothstep(0.32, 0.08, uSceneLuma);
            // Lift dark shadow detail gently in night scenes without raising true zero black
            vec3 lifted = pow(max(col, vec3(0.0)), vec3(mix(1.0, 0.84, darkScene)));
            float brightBoost = mix(1.08, 1.24, darkScene);
            vec3 hdr = highlightRolloff(lifted * brightBoost * 1.12);
            col = mix(col, clamp(hdr * 1.04, 0.0, 1.0), uDynamicVision);
          }

          // Gentle HDR highlight-preserving S-curve contrast
          col = clamp(col * uExposure, 0.0, 1.0);
          vec3 curved = mix(col, pow(max(col, vec3(0.0)), vec3(uContrast)), 0.85);
          // Balanced luminance-preserving wide-gamut saturation
          float luma = dot(curved, vec3(0.2126, 0.7152, 0.0722));
          vec3 graded = clamp(mix(vec3(luma), curved, uSaturation), 0.0, 1.0);
          // Subtle close-up direct-view LED pitch shimmer (< 3.8m only; pure glass from all seats)
          float pitchMix = smoothstep(3.8, 1.4, uCameraDist);
          if (pitchMix > 0.001) {
            vec2 px = vidUv * uAspect * 120.0;
            float gridX = 0.94 + 0.06 * sin(px.x * 6.2831853);
            float gridY = 0.94 + 0.06 * sin(px.y * 6.2831853);
            graded *= mix(1.0, gridX * gridY, pitchMix * 0.42);
          }
          gl_FragColor = vec4(graded, 1.0);
        }
      `,
      toneMapped: false,
    });
    const videoMesh=new T.Mesh(createCurvedScreenGeometry(SCREEN.width,SCREEN.height,-0.06,64,12),videoMaterial);
    videoMesh.position.z=0;
    videoMesh.visible=false;
    room.screen.add(videoMesh);

    const lightCfgDefault = {samplingFPS:8,blendWithWhite:.12,minLuminance:.02,intensityMul:34,attack:8.0,release:3.5};
    const sample=document.createElement('canvas');sample.width=24;sample.height=14;
    const context=sample.getContext('2d',{willReadFrequently:true});
    let sampled=0,sampleFailed=false;
    let previousMap:T.Texture|null=room.welcome;
    const tL=new T.Color('#4c8ad9'),tC=new T.Color('#74b3ff'),tR=new T.Color('#4c8ad9');
    let iL=4.5,iC=7.5,iR=4.5;

    let route:T.Vector3[]=[];let destinationRequest=0;let routeSeat:string|null=null;
    let lastService=0,serviceStarted=0,lastSnackOrderId=0;
    let currentZone:TheatreZone='hall';
    let faucetGainNode:GainNode|null=null;
    let faucetNoiseNode:AudioBufferSourceNode|null=null;
    const server=createAvatar('#d8dee9');server.root.visible=false;scene.add(server.root);
    let snacks=createSnacks('popcorn');snacks.visible=false;scene.add(snacks);

    const startWalk=()=>{if(overview){overview=false;latest.current.onWalk?.();}};
    function blocked(x:number,z:number){
      if(Math.abs(x) < HALL_WALL_X - 0.35){
        return seats.some(s => Math.abs(x - s.position.x) < 0.56 && z > s.position.z - 0.52 && z < s.position.z + 0.52);
      }
      const r = 0.32;
      return WING_OBSTACLES.some(b => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r);
    }
    function isWalkable(x:number,z:number){
      // Side exit doorway portals at x = ±11.0, z = -2.55
      if(Math.abs(x) >= HALL_WALL_X - 0.45 && Math.abs(x) <= HALL_WALL_X + 0.45){
        return Math.abs(z - SIDE_PORTAL_Z) < SIDE_PORTAL_HALF_W - 0.32;
      }
      // Inside main Q-Luxon auditorium (closed rear wall at z = 16.0)
      if(Math.abs(x) < HALL_WALL_X - 0.45){
        return z >= -3.35 && z <= 14.9 && !blocked(x, z);
      }
      // Inside West Café & Lounge Wing (left exit)
      if(x < -HALL_WALL_X){
        return x >= CAFE_BOUNDS.minX + 0.5 && z >= CAFE_BOUNDS.minZ + 0.5 && z <= CAFE_BOUNDS.maxZ - 0.5 && !blocked(x, z);
      }
      // Inside East Detailed Restrooms Suite (right exit)
      return x <= WC_BOUNDS.maxX - 0.5 && z >= WC_BOUNDS.minZ + 0.5 && z <= WC_BOUNDS.maxZ - 0.5 && !blocked(x, z);
    }
    function getZone(x:number,z:number):TheatreZone{
      if(x < -HALL_WALL_X){
        return z > 2.0 ? 'lounge' : 'cafe';
      }
      if(x > HALL_WALL_X) return 'restrooms';
      return 'hall';
    }

    const pickSeat=(clientX:number,clientY:number)=>{
      const bounds=renderer.domElement.getBoundingClientRect();
      if(!bounds.width||!bounds.height)return null;
      hoverRay.setFromCamera(new T.Vector2((clientX-bounds.left)/bounds.width*2-1,-(clientY-bounds.top)/bounds.height*2+1),camera);
      const hit=hoverRay.intersectObjects(room.chairs,true)[0];
      if(!hit)return null;
      let item:T.Object3D|null=hit.object;
      while(item&&!item.userData.seat)item=item.parent;
      return (item?.userData.seat as string|undefined)??null;
    };

    const getPinchDistance=()=>{
      const pts=Array.from(activePointers.values());
      return pts.length>=2?Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y):0;
    };

    const down=(e:PointerEvent)=>{
      if(listener.context.state==='suspended')listener.context.resume();
      if(latest.current.blocked)return;
      if(activePointers.size>=2)return;
      activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      try{renderer.domElement.setPointerCapture(e.pointerId);}catch{}
      if(activePointers.size===1){pointer=e.pointerId;px=e.clientX;py=e.clientY;dragged=false;pinchDist=null;}
      else if(activePointers.size===2){dragged=true;pinchDist=getPinchDistance();}
    };

    const move=(e:PointerEvent)=>{
      if(activePointers.has(e.pointerId)){
        activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(activePointers.size===2){
          const curr=getPinchDistance();
          if(pinchDist!==null&&curr>0){startWalk();distance=T.MathUtils.clamp(distance+(pinchDist-curr)*.012,1.8,6);}
          pinchDist=curr;dragged=true;return;
        }
        if(pointer!==e.pointerId)return;
        const dx=e.clientX-px,dy=e.clientY-py;
        const tapSlop=e.pointerType==='touch'?9:3;
        dragged=dragged||Math.abs(dx)+Math.abs(dy)>tapSlop;
        if(dragged){
          startWalk();
          const cfg=latest.current.cameraSettings??defaultCamera;
          yaw-=dx*cfg.sensitivity;
          pitch=T.MathUtils.clamp(pitch+dy*cfg.sensitivity,-.25,.7);
        }
        px=e.clientX;py=e.clientY;
        return;
      }
      // Desktop hover raycasting for seat glow & tooltip
      if(e.pointerType==='mouse' && !latest.current.blocked && !latest.current.isLanding){
        const now=performance.now();
        if(now-lastHoverEmit<45)return;
        lastHoverEmit=now;
        const hitSeat=pickSeat(e.clientX,e.clientY);
        if(hitSeat){
          hoveredSeatId=hitSeat;
          renderer.domElement.style.cursor='pointer';
          latest.current.onHoverSeat?.({id:hitSeat,x:e.clientX,y:e.clientY});
        }else if(hoveredSeatId){
          hoveredSeatId=null;
          renderer.domElement.style.cursor='';
          latest.current.onHoverSeat?.(null);
        }
      }
    };

    const leavePointer=()=>{
      if(hoveredSeatId){
        hoveredSeatId=null;
        renderer.domElement.style.cursor='';
        latest.current.onHoverSeat?.(null);
      }
    };

    const up=(e:PointerEvent)=>{
      if(!activePointers.has(e.pointerId))return;
      activePointers.delete(e.pointerId);
      if(renderer.domElement.hasPointerCapture(e.pointerId))renderer.domElement.releasePointerCapture(e.pointerId);
      const wasSingleTap=activePointers.size===0&&pointer===e.pointerId&&!dragged;
      if(activePointers.size===1){
        const [nextId,nextPos]=Array.from(activePointers.entries())[0];
        pointer=nextId;px=nextPos.x;py=nextPos.y;pinchDist=null;dragged=true;
      }else if(activePointers.size===0){
        pointer=null;pinchDist=null;
      }
      if(wasSingleTap && !latest.current.isLanding){
        const clickedSeat=pickSeat(e.clientX,e.clientY);
        if(clickedSeat && clickedSeat!==latest.current.seat){
          const occ=latest.current.occupiedSeats?.[clickedSeat];
          if(occ && !occ.isMe){
            latest.current.onToast?.(`Seat ${clickedSeat} is occupied by ${occ.name}.`);
          }else if(clickedSeat===lastNearby){
            if(partyService.getActiveRoom()) multiplayer.requestSeatReservation(clickedSeat);
            else latest.current.onSeat?.(clickedSeat);
          }else if(latest.current.onTriggerWalkToSeat){
            latest.current.onTriggerWalkToSeat(clickedSeat);
          }else{
            latest.current.onSeat?.(clickedSeat);
          }
        }
      }
    };

    const keydown=(e:KeyboardEvent)=>{
      if(listener.context.state==='suspended')listener.context.resume();
      if(latest.current.blocked||(e.target as HTMLElement).closest('input,textarea,select,button,[role="dialog"]'))return;
      const k=e.key.toLowerCase();
      if(['w','a','s','d'].includes(k)){e.preventDefault();keys.add(k);if(!latest.current.seat)startWalk();}
    };
    const keyup=(e:KeyboardEvent)=>keys.delete(e.key.toLowerCase());
    const blur=()=>{keys.clear();velocity.set(0,0);};
    const wheel=(e:WheelEvent)=>{
      if(latest.current.blocked||latest.current.isLanding)return;
      e.preventDefault();
      distance=T.MathUtils.clamp(distance+e.deltaY*.004,1.8,6);
    };

    renderer.domElement.addEventListener('pointerdown',down);
    renderer.domElement.addEventListener('pointermove',move);
    renderer.domElement.addEventListener('pointerup',up);
    renderer.domElement.addEventListener('pointercancel',up);
    renderer.domElement.addEventListener('pointerleave',leavePointer);
    renderer.domElement.addEventListener('wheel',wheel,{passive:false});
    window.addEventListener('keydown',keydown);
    window.addEventListener('keyup',keyup);
    window.addEventListener('blur',blur);
    const resumeAudio=()=>{if(listener.context.state==='suspended')void listener.context.resume();};
    window.addEventListener('touchstart',resumeAudio,{passive:true});
    window.addEventListener('click',resumeAudio,{passive:true});

    const resize=()=>{
      const w=el.clientWidth,h=el.clientHeight;
      if(!w||!h)return;
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
      renderer.setSize(w,h);
    };
    const observer=new ResizeObserver(resize);
    observer.observe(el);
    resize();

    const multiplayer = new CinemaMultiplayer({
      scene,
      onToast: (msg) => latest.current.onToast?.(msg),
      onTriggerWalkToSeat: (seatId) => {
        if (latest.current.onTriggerWalkToSeat) latest.current.onTriggerWalkToSeat(seatId);
        else latest.current.onSeat?.(seatId);
      },
      onSitConfirmed: (seatId) => latest.current.onSeat?.(seatId)
    });
    if (latest.current.cinemaMultiplayerRef) latest.current.cinemaMultiplayerRef.current = multiplayer;
    multiplayer.attachToRoom();

    let id=0,last=performance.now(),fpsAt=last,count=0,previousSettings=latest.current.cameraSettings,lastPresencePush=0;
    const targetGlowCol = new T.Color();
    const targetStepCol = new T.Color();
    const targetBackCol = new T.Color();
    const haloCyan = new T.Color('#7cc4ff');
    const haloActive = new T.Color('#38bdf8');
    const haloAmber = new T.Color('#f5b963');

    function frame(t:number){
      id=requestAnimationFrame(frame);
      if(!latest.current.highRefresh&&t-last<1000/60-.5)return;
      const dt=Math.min((t-last)/1000,.08);
      last=t;
      elapsed+=dt;
      const p=latest.current;
      const cfg=p.cameraSettings??defaultCamera;
      const blend=1-Math.exp(-dt*(p.reducedMotion?20:cfg.damping));

      const dpr=p.quality==='Ultra'?Math.min(devicePixelRatio,2):p.lite?1:Math.min(devicePixelRatio,p.isTouch?1.25:1.5);
      renderer.shadowMap.enabled=!p.lite;
      if(dpr!==lastDpr){renderer.setPixelRatio(dpr);lastDpr=dpr;resize();}

      const baseFov=p.zoom&&p.seat?38:cfg.fov;
      const aspect=camera.aspect||1;
      const fov=aspect<1?Math.min(92,baseFov/Math.pow(aspect,0.35)):baseFov;
      if(Math.abs(fov-lastFov)>0.05){camera.fov=fov;camera.updateProjectionMatrix();lastFov=fov;}

      if(previousSettings!==p.cameraSettings){distance=cfg.distance;pitch=cfg.pitch;yaw=cfg.yaw;previousSettings=p.cameraSettings;}

      if(p.name!==lastName){
        lastName=p.name??'Guest';
        nctx.clearRect(0,0,256,64);
        nctx.fillStyle='rgba(7,10,16,0.65)';
        nctx.beginPath();nctx.roundRect(32,16,192,32,16);nctx.fill();
        nctx.fillStyle='rgba(244,246,250,0.9)';
        nctx.font='600 13px "Inter", Arial, sans-serif';
        nctx.textAlign='center';nctx.textBaseline='middle';
        nctx.fillText(lastName.toUpperCase(),128,32);
        nameTex.needsUpdate=true;
      }
      nameMat.opacity=T.MathUtils.lerp(nameMat.opacity,(p.seat||p.isLanding)?0:1,blend);
      avatar.jacket.color.set(p.jacket??'#cfd6e0');

      if(p.reset!==lastReset){lastReset=p.reset;overview=true;player.set(8.5,0,-1.2);yaw=0;pitch=cfg.pitch;distance=cfg.distance;velocity.set(0,0);}
      if(p.walk!==lastWalk){lastWalk=p.walk;startWalk();}
      if(p.seat!==lastSeat){
        if(p.seat){overview=false;velocity.set(0,0);yaw=0;pitch=0;}
        else if(lastSeat){const s=seats.find(s=>s.id===lastSeat)!;player.copy(s.interactionPoint);overview=false;pitch=cfg.pitch;}
        lastSeat=p.seat;
      }
      if(p.destination&&p.destination.request!==destinationRequest){
        destinationRequest=p.destination.request;
        const rawId=p.destination.id;
        const seatMatch=seats.find(s=>s.id===rawId);
        const nearestAisleX = player.x < 0 ? -8.6 : 8.6;
        const toHallFront = Math.abs(player.x) <= HALL_WALL_X
          ? [
              new T.Vector3(nearestAisleX, floorHeight(player.z, nearestAisleX), player.z),
              new T.Vector3(nearestAisleX, WING_FLOOR_Y, SIDE_PORTAL_Z),
            ]
          : [];
        const exitToHall = player.x < -HALL_WALL_X
          ? [new T.Vector3(-12.2,WING_FLOOR_Y,SIDE_PORTAL_Z), new T.Vector3(-8.6,WING_FLOOR_Y,SIDE_PORTAL_Z)]
          : player.x > HALL_WALL_X
          ? [new T.Vector3(12.0,WING_FLOOR_Y,-4.35), new T.Vector3(12.0,WING_FLOOR_Y,SIDE_PORTAL_Z), new T.Vector3(8.6,WING_FLOOR_Y,SIDE_PORTAL_Z)]
          : toHallFront;
        const fromSideX = exitToHall.length ? exitToHall[exitToHall.length - 1].x : player.x;
        if(rawId==='CAFE'||rawId==='CANTEEN'){
          const enterCafe = [new T.Vector3(-8.6,WING_FLOOR_Y,SIDE_PORTAL_Z), new T.Vector3(-12.2,WING_FLOOR_Y,SIDE_PORTAL_Z), new T.Vector3(-14.95,WING_FLOOR_Y,-1.7)];
          route = player.x < -HALL_WALL_X
            ? [new T.Vector3(-14.95,WING_FLOOR_Y,-1.7)]
            : [...exitToHall, ...(fromSideX > 0 ? [new T.Vector3(0,WING_FLOOR_Y,SIDE_PORTAL_Z)] : []), ...enterCafe];
          routeSeat='CAFE';
        }else if(rawId==='LOUNGE'){
          const enterLounge = [new T.Vector3(-8.6,WING_FLOOR_Y,SIDE_PORTAL_Z), new T.Vector3(-12.2,WING_FLOOR_Y,SIDE_PORTAL_Z), new T.Vector3(-13.6,WING_FLOOR_Y,-2.7)];
          route = player.x < -HALL_WALL_X
            ? [new T.Vector3(-13.6,WING_FLOOR_Y,-2.7)]
            : [...exitToHall, ...(fromSideX > 0 ? [new T.Vector3(0,WING_FLOOR_Y,SIDE_PORTAL_Z)] : []), ...enterLounge];
          routeSeat='LOUNGE';
        }else if(rawId==='RESTROOMS'){
          const enterWc = [new T.Vector3(8.6,WING_FLOOR_Y,SIDE_PORTAL_Z), new T.Vector3(12.0,WING_FLOOR_Y,SIDE_PORTAL_Z), new T.Vector3(12.1,WING_FLOOR_Y,-4.35), new T.Vector3(15.65,WING_FLOOR_Y,-4.05)];
          route = player.x > HALL_WALL_X
            ? [new T.Vector3(12.1,WING_FLOOR_Y,-4.35), new T.Vector3(15.65,WING_FLOOR_Y,-4.05)]
            : [...exitToHall, ...(fromSideX < 0 ? [new T.Vector3(0,WING_FLOOR_Y,SIDE_PORTAL_Z)] : []), ...enterWc];
          routeSeat='RESTROOMS';
        }else if(seatMatch){
          const aisleX = Math.abs(player.x) > HALL_WALL_X ? fromSideX : nearestAisleX;
          route = [
            ...(Math.abs(player.x) > HALL_WALL_X ? exitToHall : [new T.Vector3(aisleX, floorHeight(player.z, aisleX), player.z)]),
            new T.Vector3(aisleX, floorHeight(seatMatch.interactionPoint.z, aisleX), seatMatch.interactionPoint.z),
            seatMatch.interactionPoint.clone(),
          ];
          routeSeat=seatMatch.id;
        }
        startWalk();
      }else if(!p.destination&&routeSeat){
        route=[];routeSeat=null;
      }
      if(p.snackOrder && p.snackOrder.id !== lastSnackOrderId){
        lastSnackOrderId = p.snackOrder.id;
        scene.remove(snacks);
        snacks.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();if(o.material instanceof T.Material)o.material.dispose();}});
        snacks = createSnacks(p.snackOrder.item);
        const targetSeat = seats.find(s=>s.id===(p.seat??p.reservedSeat));
        if(targetSeat){
          snacks.scale.setScalar(0.55);
          snacks.position.set(targetSeat.position.x+.44,targetSeat.position.y+0.66,targetSeat.position.z-.18);
          snacks.visible = true;
        }else{
          snacks.scale.setScalar(0.65);
          snacks.position.set(-16.5, 1.15, -1.7);
          snacks.visible = true;
        }
        scene.add(snacks);
      }
      if(p.service&&p.service!==lastService){lastService=p.service;serviceStarted=t;server.root.visible=true;p.onServiceState?.('Server on the way');}
      if(serviceStarted){
        const ss=seats.find(s=>s.id===p.seat);
        const elapsedService=(t-serviceStarted)/1000;
        const sx=ss?.position.x??player.x,sz=ss?.position.z??player.z;
        const progress=Math.min(elapsedService/4,1);
        server.root.position.set(6.7+(sx+.95-6.7)*progress,floorHeight(sz,6.7),8+(sz-8)*progress);
        server.arms[0].rotation.x=-1;
        if(elapsedService>6){
          server.root.visible=false;serviceStarted=0;
          p.onServiceState?.('Order delivered');
          if(ss){snacks.scale.setScalar(0.55);snacks.position.set(ss.position.x+.44,ss.position.y+0.66,ss.position.z-.18);snacks.visible=true;}
        }
      }

      const selected=seats.find(s=>s.id===p.seat);
      let isMoving = false;
      if(p.isLanding){
        avatar.root.visible=false;
        const drift=p.reducedMotion?0:Math.sin(elapsed*0.18)*1.15;
        const lift=p.reducedMotion?0:Math.cos(elapsed*0.15)*0.15;
        desired.set(cfg.heroX+drift, cfg.heroY+lift, cfg.heroZ);
        focus.set(cfg.targetX, cfg.targetY, cfg.targetZ);
      }else if(selected){
        avatar.root.position.lerp(selected.sitPosition,blend);
        avatar.root.rotation.y=selected.sitRotation;
        avatar.legs.forEach(l=>l.rotation.x=T.MathUtils.lerp(l.rotation.x,1.4,blend));
        avatar.knees.forEach(k=>k.rotation.x=T.MathUtils.lerp(k.rotation.x,-1.4,blend));
        avatar.arms.forEach(a=>a.rotation.x=-.35);
        desired.copy(selected.cameraPosition);
        focus.copy(selected.cameraTarget);
        focus.x+=Math.sin(yaw)*4;
        focus.y-=pitch*4;
        // Always hide local avatar while seated so your head never blocks the screen
        avatar.root.visible=false;
      }else{
        avatar.root.visible=true;
        avatar.knees.forEach(k=>k.rotation.x=T.MathUtils.lerp(k.rotation.x,0,blend));
        const joy=p.moveRef?.current;
        let x=p.blocked?0:(keys.has('d')?1:0)-(keys.has('a')?1:0)+(joy?.x??0);
        let z=p.blocked?0:(keys.has('s')?1:0)-(keys.has('w')?1:0)+(joy?.y??0);
        const len=Math.hypot(x,z);
        if(len>1){x/=len;z/=len;}
        if(len>.05)startWalk();
        const vx=(x*Math.cos(yaw)+z*Math.sin(yaw))*2.65,vz=(-x*Math.sin(yaw)+z*Math.cos(yaw))*2.65;
        velocity.x=T.MathUtils.lerp(velocity.x,vx,1-Math.exp(-dt*(len?9:12)));
        velocity.y=T.MathUtils.lerp(velocity.y,vz,1-Math.exp(-dt*(len?9:12)));
        if(len>.05&&route.length){route=[];routeSeat=null;p.onRouteCancel?.();}
        if(route.length&&!p.blocked){
          const waypoint=route[0];
          const dx=waypoint.x-player.x,dz=waypoint.z-player.z,d=Math.hypot(dx,dz);
          if(d<.18){
            route.shift();
            if(!route.length&&routeSeat){
              if(routeSeat==='CAFE'){yaw=Math.PI/2;p.onRouteCancel?.();}
              else if(routeSeat==='RESTROOMS'){yaw=0;p.onRouteCancel?.();}
              else if(routeSeat==='LOUNGE'){yaw=0;p.onRouteCancel?.();}
              else p.onSeat?.(routeSeat);
              routeSeat=null;
            }
          }else velocity.set(dx/d*2.85,dz/d*2.85);
        }
        const nx=player.x+velocity.x*dt;
        const nz=player.z+velocity.y*dt;
        if(route.length || isWalkable(nx,player.z)) player.x=T.MathUtils.clamp(nx,CAFE_BOUNDS.minX+0.5,WC_BOUNDS.maxX-0.5);
        const crossesRiser = Math.abs(player.x) < SEAT_HALF_W && RISER_STARTS.some(rz => (player.z < rz && nz >= rz) || (player.z >= rz && nz < rz));
        if((route.length || isWalkable(player.x,nz)) && !crossesRiser) player.z=T.MathUtils.clamp(nz,CAFE_BOUNDS.minZ+0.5,14.9);
        player.y=floorHeight(player.z,player.x);
        const nextZone = getZone(player.x, player.z);
        if(nextZone !== currentZone){
          currentZone = nextZone;
          p.onZoneChange?.(nextZone);
        }
        avatar.root.position.copy(player);
        const speed=velocity.length();
        isMoving = speed > 0.1;
        if(speed>.1){
          const targetAngle=Math.atan2(-velocity.x,-velocity.y);
          avatar.root.rotation.y+=Math.atan2(Math.sin(targetAngle-avatar.root.rotation.y),Math.cos(targetAngle-avatar.root.rotation.y))*blend;
        }
        avatar.arms.forEach((a,i)=>a.rotation.x=Math.sin(elapsed*8+i*Math.PI)*Math.min(speed*.25,.6));
        avatar.legs.forEach((l,i)=>l.rotation.x=Math.sin(elapsed*8+i*Math.PI+Math.PI)*Math.min(speed*.22,.55));
        let nearest:string|null=null,best=1.3;
        if(currentZone==='hall'){
          for(const s of seats){const d=player.distanceTo(s.interactionPoint);if(d<best){best=d;nearest=s.id;}}
        }
        if(nearest!==lastNearby){lastNearby=nearest;p.onNearbySeat?.(nearest);}
        if(overview){
          desired.set(cfg.heroX,cfg.heroY,cfg.heroZ);
          focus.set(cfg.targetX,cfg.targetY,cfg.targetZ);
        }else{
          const zoneMaxDist = currentZone==='restrooms' ? 1.95 : currentZone==='hall' ? distance : Math.min(distance, 2.7);
          focus.copy(player);focus.y+=cfg.targetHeight;
          desired.copy(focus);
          desired.x+=Math.sin(yaw)*zoneMaxDist+Math.cos(yaw)*cfg.sideOffset;
          desired.z+=Math.cos(yaw)*zoneMaxDist-Math.sin(yaw)*cfg.sideOffset;
          desired.y+=cfg.height+Math.sin(pitch)*zoneMaxDist;
          direction.copy(desired).sub(focus);
          const max=direction.length();
          orbitRay.set(focus,direction.normalize());
          orbitRay.far=max;
          const hits=orbitRay.intersectObjects([...room.collision,...room.chairs],true);
          if(hits.length&&hits[0].distance<max)desired.copy(focus).addScaledVector(direction,Math.max(.35,hits[0].distance-cfg.collisionDistance));
          const maxCeil = currentZone==='hall' ? 7.6 : currentZone==='restrooms' ? WC_BOUNDS.ceilH - 0.3 : CAFE_BOUNDS.ceilH - 0.3;
          desired.y=Math.max(floorHeight(desired.z,desired.x)+.5,Math.min(desired.y,maxCeil));
        }
      }
      camera.position.lerp(desired,blend);
      camera.lookAt(focus);

      // Update interactive seat floor halo glow
      const haloLerp = 1 - Math.exp(-dt * 8);
      for(const s of seats){
        const hm = room.seatHalos[s.id];
        if(!hm)continue;
        const occ = p.occupiedSeats?.[s.id];
        let targetOp = 0;
        if(!p.isLanding){
          if(p.seat === s.id){hm.color.lerp(haloActive, haloLerp); targetOp = 0.55;}
          else if(p.reservedSeat === s.id){hm.color.lerp(haloAmber, haloLerp); targetOp = 0.42 + Math.sin(elapsed*3.2)*0.12;}
          else if(hoveredSeatId === s.id){hm.color.lerp(occ && !occ.isMe ? haloAmber : haloCyan, haloLerp); targetOp = 0.65;}
          else if(lastNearby === s.id){hm.color.lerp(haloCyan, haloLerp); targetOp = 0.35 + Math.sin(elapsed*4)*0.12;}
          else if(occ && !occ.isMe && occ.name !== 'Audience Guest'){hm.color.lerp(haloAmber, haloLerp); targetOp = 0.28;}
        }
        hm.opacity = T.MathUtils.lerp(hm.opacity, targetOp, haloLerp);
      }

      if(t - lastPresencePush > 200){
        lastPresencePush = t;
        p.onPlayerPresence?.({
          position: { x: player.x, y: player.y, z: player.z },
          rotation: avatar.root.rotation.y,
          isWalking: isMoving,
        });
      }

      // Animate local floating emoji reaction over avatar
      if(p.localReaction && p.localReaction.id !== lastLocalReactionId){
        lastLocalReactionId = p.localReaction.id;
        localReactionStart = t;
        localEmoji.ctx.clearRect(0,0,128,128);
        localEmoji.ctx.fillText(p.localReaction.emoji, 64, 64);
        localEmoji.tex.needsUpdate = true;
        localEmoji.sprite.visible = true;
      }else if(p.reactions && p.reactions.length > 0){
        const latestReaction = p.reactions[p.reactions.length - 1];
        if(latestReaction && latestReaction.from === (p.name || 'Guest') && latestReaction.id !== lastLocalReactionId){
          lastLocalReactionId = latestReaction.id;
          localReactionStart = t;
          localEmoji.ctx.clearRect(0,0,128,128);
          localEmoji.ctx.fillText(latestReaction.emoji, 64, 64);
          localEmoji.tex.needsUpdate = true;
          localEmoji.sprite.visible = true;
        }
      }
      if(localReactionStart > 0){
        const progress = (t - localReactionStart) / 2200;
        if(progress <= 1){
          localEmoji.sprite.visible = true;
          localEmoji.sprite.position.y = 2.2 + progress * 0.9;
          localEmoji.sprite.scale.setScalar(0.72 * Math.sin(progress * Math.PI));
          localEmoji.mat.opacity = 1 - Math.pow(progress, 2);
        }else{
          localEmoji.sprite.visible = false;
          localReactionStart = 0;
        }
      }

      const localState: 'seated' | 'walking' | 'standing' | 'cafe' | 'restroom' | 'lounge' =
        selected ? 'seated' : (isMoving ? 'walking' : (currentZone === 'cafe' ? 'cafe' : currentZone === 'restrooms' ? 'restroom' : currentZone === 'lounge' ? 'lounge' : 'standing'));
      multiplayer.update(dt, elapsed, player, avatar.root.rotation.y, pitch, localState);
      if (video) multiplayer.syncVideoElement(video, latest.current.isHost ?? false);

      const currentSrc = p.video ? (p.video.src || p.video.srcObject) : null;
      if(p.video!==video || currentSrc !== lastVideoSrc){
        texture?.dispose();
        video=p.video??null;
        lastVideoSrc=currentSrc;
        texture=video?new T.VideoTexture(video):null;
        if(texture){
          texture.colorSpace=T.NoColorSpace;
          texture.minFilter=T.LinearFilter;
          texture.magFilter=T.LinearFilter;
          texture.generateMipmaps=false;
        }
        qluxonUniforms.uMap.value=texture;
        sampleFailed=false;
        if(video){
          type AudioNodesBundle = {
            front: AudioNode;
            center: AudioNode;
            surround: AudioNode;
            rear: AudioNode;
            lfe: AudioNode;
            comp: DynamicsCompressorNode;
            doorFilter: BiquadFilterNode;
            dialogue: BiquadFilterNode;
            clarity: BiquadFilterNode;
            lfeGain: GainNode;
            reverbGain: GainNode;
            surroundGain: GainNode;
            rearGain: GainNode;
          };
          const vAny = video as HTMLVideoElement & { _spatialSource?: AudioNode; _audioNodes?: AudioNodesBundle };
          if(!vAny._spatialSource){
            try{
              const ctx=listener.context;
              const stream=video.srcObject instanceof MediaStream ? video.srcObject : null;
              if(!stream||stream.getAudioTracks().length>0){
                const src=(stream && 'createMediaStreamSource' in ctx)
                  ? ctx.createMediaStreamSource(stream)
                  : ctx.createMediaElementSource(video);
                vAny._spatialSource=src;

                // Cinema mastering dynamics compressor / limiter + acoustic door low-pass muffle
                const comp=ctx.createDynamicsCompressor();
                comp.threshold.value=-18; comp.knee.value=14; comp.ratio.value=3.5; comp.attack.value=0.008; comp.release.value=0.18;
                const doorFilter=ctx.createBiquadFilter();
                doorFilter.type='lowpass'; doorFilter.frequency.value=20000; doorFilter.Q.value=0.7;
                src.connect(comp);
                comp.connect(doorFilter);

                // Dialogue presence band (~2.6kHz) + airy high-end clarity shelf
                const dialogue=ctx.createBiquadFilter();dialogue.type='peaking';dialogue.frequency.value=2600;dialogue.Q.value=0.9;dialogue.gain.value=2.5;
                const clarity=ctx.createBiquadFilter();clarity.type='highshelf';clarity.frequency.value=4800;clarity.gain.value=2.5;
                doorFilter.connect(dialogue);
                dialogue.connect(clarity);

                // Front stereo L/R clean feed
                const frontGain=ctx.createGain();frontGain.gain.value=0.85;
                doorFilter.connect(frontGain);

                // Procedural hall convolution reverb feeding surround ambience
                const reverb=ctx.createConvolver();
                reverb.buffer=createHallImpulse(ctx, 0.42, 3.2);
                const reverbHP=ctx.createBiquadFilter();reverbHP.type='highpass';reverbHP.frequency.value=320;
                const reverbGain=ctx.createGain();reverbGain.gain.value=0.26;
                doorFilter.connect(reverb); reverb.connect(reverbHP); reverbHP.connect(reverbGain);

                // Side surround subtle Haas delay + bandpass
                const sideDelay=ctx.createDelay();sideDelay.delayTime.value=0.028;
                const sideHP=ctx.createBiquadFilter();sideHP.type='highpass';sideHP.frequency.value=380;
                const surroundGain=ctx.createGain();surroundGain.gain.value=0.3;
                doorFilter.connect(sideDelay); sideDelay.connect(sideHP); sideHP.connect(surroundGain);
                reverbGain.connect(surroundGain);

                // Rear surround wider Haas delay
                const rearDelay=ctx.createDelay();rearDelay.delayTime.value=0.048;
                const rearLP=ctx.createBiquadFilter();rearLP.type='lowpass';rearLP.frequency.value=6500;
                const rearGain=ctx.createGain();rearGain.gain.value=0.22;
                sideHP.connect(rearDelay); rearDelay.connect(rearLP); rearLP.connect(rearGain);
                reverbGain.connect(rearGain);

                // Subwoofer LFE low-pass (<110Hz) with warm punch
                const lfeFilter=ctx.createBiquadFilter();lfeFilter.type='lowpass';lfeFilter.frequency.value=110;
                const lfeGain=ctx.createGain();lfeGain.gain.value=0.68;
                doorFilter.connect(lfeFilter); lfeFilter.connect(lfeGain);

                vAny._audioNodes={
                  front: frontGain,
                  center: clarity,
                  surround: surroundGain,
                  rear: rearGain,
                  lfe: lfeGain,
                  comp,
                  doorFilter,
                  dialogue,
                  clarity,
                  lfeGain,
                  reverbGain,
                  surroundGain,
                  rearGain,
                };
              }
            }catch(e){console.warn('Spatial audio error:',e);}
          }
          const nodes=vAny._audioNodes;
          if(nodes){
            speakers.forEach(s=>{
              try{s.audio.disconnect();}catch{}
              if(s.role==='surround')s.audio.setNodeSource(nodes.surround);
              else if(s.role==='rear')s.audio.setNodeSource(nodes.rear);
              else if(s.role==='lfe')s.audio.setNodeSource(nodes.lfe);
              else if(s.role==='front')s.audio.setNodeSource(nodes.front);
              else s.audio.setNodeSource(nodes.center);
            });
          }
        }
      }

      const isStream=!!video&&(video.srcObject instanceof MediaStream);
      const ready=!!video&&(isStream?(video.readyState>=1||!video.paused):(video.readyState>=2&&video.videoWidth>0));
      videoMesh.visible=ready;
      if(ready&&video){
        if(texture)texture.needsUpdate=true;
        const vw=video.videoWidth>0?video.videoWidth:16,vh=video.videoHeight>0?video.videoHeight:9;
        const ratio=vw/vh,screenRatio=SCREEN.width/SCREEN.height;
        if(p.screenFitMode==='fill'){
          qluxonUniforms.uVideoScale.value.set(ratio>screenRatio?ratio/screenRatio:1,ratio<screenRatio?screenRatio/ratio:1);
        }else{
          qluxonUniforms.uVideoScale.value.set(ratio<screenRatio?ratio/screenRatio:1,ratio>screenRatio?screenRatio/ratio:1);
        }
        const screenMat=room.screen.material as T.MeshBasicMaterial;
        if(screenMat.map!==null){screenMat.map=null;screenMat.color.set('#000000');screenMat.needsUpdate=true;}
        if(context&&!sampleFailed&&t-sampled>1000/lightCfgDefault.samplingFPS){
          sampled=t;
          try{
            context.drawImage(video,0,0,24,14);
            const data=context.getImageData(0,0,24,14).data;
            let rL=0,gL=0,bL=0,cL=0, rC=0,gC=0,bC=0,cC=0, rR=0,gR=0,bR=0,cR=0;
            for(let y=0;y<14;y++){
              for(let x=0;x<24;x++){
                const i=(y*24+x)*4, r=data[i],g=data[i+1],b=data[i+2], lum=(0.299*r+0.587*g+0.114*b)/255;
                if(lum<lightCfgDefault.minLuminance)continue;
                const w=0.1+lum;
                if(x<8){rL+=r*w;gL+=g*w;bL+=b*w;cL+=w;}
                else if(x<16){rC+=r*w;gC+=g*w;bC+=b*w;cC+=w;}
                else{rR+=r*w;gR+=g*w;bR+=b*w;cR+=w;}
              }
            }
            const blendW=lightCfgDefault.blendWithWhite;
            const setZone=(tc:T.Color, sums:[number,number,number,number])=>{
              if(sums[3]>0.01){
                const r=sums[0]/sums[3]/255, g=sums[1]/sums[3]/255, b=sums[2]/sums[3]/255;
                const lum = 0.299*r + 0.587*g + 0.114*b;
                tc.setRGB(r*(1-blendW)+lum*blendW, g*(1-blendW)+lum*blendW, b*(1-blendW)+lum*blendW, T.SRGBColorSpace);
                return Math.min(1.0, lum);
              }
              tc.setRGB(0,0,0);return 0;
            };
            const lumL=setZone(tL,[rL,gL,bL,cL]), lumC=setZone(tC,[rC,gC,bC,cC]), lumR=setZone(tR,[rR,gR,bR,cR]);
            const avgLum=(lumL+lumC+lumR)/3;
            qluxonUniforms.uSceneLuma.value=T.MathUtils.lerp(qluxonUniforms.uSceneLuma.value, avgLum, 0.25);
            iL=Math.min(1.0, lumL<0.05?lumL*2:0.1+(lumL-0.05)*1.2)*lightCfgDefault.intensityMul;
            iC=Math.min(1.0, lumC<0.05?lumC*2:0.1+(lumC-0.05)*1.2)*lightCfgDefault.intensityMul;
            iR=Math.min(1.0, lumR<0.05?lumR*2:0.1+(lumR-0.05)*1.2)*lightCfgDefault.intensityMul;
          }catch{sampleFailed=true;}
        }
      }else{
        (room.screen.material as T.MeshBasicMaterial).map=room.welcome;
        (room.screen.material as T.MeshBasicMaterial).color.set('#fff');
      }
      if(previousMap!==(room.screen.material as T.MeshBasicMaterial).map){
        previousMap=(room.screen.material as T.MeshBasicMaterial).map;
        (room.screen.material as T.MeshBasicMaterial).needsUpdate=true;
      }
      // Mirror live film (or welcome frame) onto the West Lounge mini-screen
      const lobbyMat = room.foyer.lobbyScreen.material as T.MeshBasicMaterial;
      const desiredLobbyMap = (ready && texture) ? texture : room.welcome;
      if(lobbyMat.map !== desiredLobbyMap){
        lobbyMat.map = desiredLobbyMap;
        lobbyMat.needsUpdate = true;
      }

      // Resolve lighting preset (Auto reacts smoothly to playing/seated state)
      const preset = p.lightingPreset ?? 'Auto';
      let mode: 'Lights On' | 'Dim' | 'Movie Dark';
      if(preset !== 'Auto'){
        mode = preset;
      }else if(p.isLanding){
        mode = 'Dim';
      }else if(selected && ready && !video!.paused){
        mode = 'Movie Dark';
      }else if(ready && video!.paused){
        mode = 'Dim';
      }else{
        mode = 'Lights On';
      }

      const lb = 1 - Math.exp(-dt * 2.2);
      const targets =
        mode === 'Movie Dark'
          ? { hemi: 0.16, key: 0.08, lamp: 1.5, sconce: 0.14, down: 0.22, lounge: 5, glow: '#4f5e78', step: '#1d4ed8', back: '#1458c4', backOp: 0.18 }
          : mode === 'Dim'
          ? { hemi: 0.65, key: 0.6, lamp: 14, sconce: 0.72, down: 0.85, lounge: 12, glow: '#ffd996', step: '#2563ff', back: '#1e74f0', backOp: 0.34 }
          : { hemi: 1.15, key: 1.35, lamp: 22, sconce: 0.95, down: 1.0, lounge: 22, glow: '#ffe9be', step: '#3b82f6', back: '#3896ff', backOp: 0.28 };

      room.glow.color.lerp(targetGlowCol.set(targets.glow), lb);
      room.stepGlow.color.lerp(targetStepCol.set(targets.step), lb);
      room.sconceGlowMat.opacity = T.MathUtils.lerp(room.sconceGlowMat.opacity, targets.sconce, lb);
      room.downlightMat.opacity = T.MathUtils.lerp(room.downlightMat.opacity, targets.down, lb);
      // Drive Dynamic Vision HDR / Q-Luxon LED calibration & close-up micro-pixel pitch distance
      const dMode = p.displayMode ?? 'Vision HDR';
      const grade =
        dMode === 'Vision HDR'
          ? { contrast: 1.06, sat: 1.14, floor: 0.005, exp: 1.03, dyn: 0.85 }
          : dMode === 'Reference DCI'
          ? { contrast: 1.0, sat: 1.0, floor: 0.0, exp: 1.0, dyn: 0.0 }
          : dMode === 'Vivid LED'
          ? { contrast: 1.18, sat: 1.24, floor: 0.012, exp: 1.08, dyn: 0.45 }
          : { contrast: 1.12, sat: 1.1, floor: 0.006, exp: 1.05, dyn: 0.0 };
      const gl = 1 - Math.exp(-dt * 6);
      qluxonUniforms.uContrast.value = T.MathUtils.lerp(qluxonUniforms.uContrast.value, grade.contrast, gl);
      qluxonUniforms.uSaturation.value = T.MathUtils.lerp(qluxonUniforms.uSaturation.value, grade.sat, gl);
      qluxonUniforms.uBlackFloor.value = T.MathUtils.lerp(qluxonUniforms.uBlackFloor.value, grade.floor, gl);
      qluxonUniforms.uExposure.value = T.MathUtils.lerp(qluxonUniforms.uExposure.value, grade.exp, gl);
      qluxonUniforms.uDynamicVision.value = T.MathUtils.lerp(qluxonUniforms.uDynamicVision.value, grade.dyn, gl);
      qluxonUniforms.uCameraDist.value = camera.position.distanceTo(room.screen.position);

      // Dynamically tune real-time Web Audio Spatial DSP + acoustic door low-pass muffle
      const activeNodes = (video as (HTMLVideoElement & { _audioNodes?: {
        comp: DynamicsCompressorNode; doorFilter: BiquadFilterNode; dialogue: BiquadFilterNode; clarity: BiquadFilterNode;
        lfeGain: GainNode; reverbGain: GainNode; surroundGain: GainNode; rearGain: GainNode;
      } }) | null)?._audioNodes;
      const inFoyer = currentZone !== 'hall';
      if (activeNodes) {
        const aMode = p.audioMode ?? 'Spatial 3D';
        const ap =
          aMode === 'Dialogue'
            ? { thr: -22, ratio: 4.5, dlg: 5.5, clr: 3.5, lfe: 0.35, rev: 0.08, sur: 0.14, rear: 0.08 }
            : aMode === 'Night Mode'
            ? { thr: -30, ratio: 8.0, dlg: 3.0, clr: 1.0, lfe: 0.2, rev: 0.05, sur: 0.12, rear: 0.06 }
            : aMode === 'Stereo'
            ? { thr: -6, ratio: 1.0, dlg: 0.0, clr: 0.0, lfe: 0.0, rev: 0.0, sur: 0.0, rear: 0.0 }
            : { thr: -18, ratio: 3.5, dlg: 2.5, clr: 2.5, lfe: 0.72, rev: 0.28, sur: 0.34, rear: 0.24 };
        const nowA = listener.context.currentTime;
        activeNodes.comp.threshold.setTargetAtTime(ap.thr, nowA, 0.08);
        activeNodes.comp.ratio.setTargetAtTime(ap.ratio, nowA, 0.08);
        activeNodes.doorFilter.frequency.setTargetAtTime(inFoyer ? 780 : 20000, nowA, 0.14);
        activeNodes.dialogue.gain.setTargetAtTime(inFoyer ? 0 : ap.dlg, nowA, 0.1);
        activeNodes.clarity.gain.setTargetAtTime(inFoyer ? -2 : ap.clr, nowA, 0.1);
        activeNodes.lfeGain.gain.setTargetAtTime(inFoyer ? ap.lfe * 0.65 : ap.lfe, nowA, 0.12);
        activeNodes.reverbGain.gain.setTargetAtTime(inFoyer ? ap.rev * 0.35 : ap.rev, nowA, 0.12);
        activeNodes.surroundGain.gain.setTargetAtTime(inFoyer ? ap.sur * 0.25 : ap.sur, nowA, 0.12);
        activeNodes.rearGain.gain.setTargetAtTime(inFoyer ? ap.rear * 0.2 : ap.rear, nowA, 0.12);
      }

      // Soft optional faucet ambient noise inside restroom foyer
      const faucetActive = Boolean(p.faucetOn && currentZone === 'restrooms');
      if (faucetActive && !faucetNoiseNode && listener.context.state === 'running') {
        try {
          const ctx = listener.context;
          const len = ctx.sampleRate * 2;
          const nBuf = ctx.createBuffer(1, len, ctx.sampleRate);
          const ch = nBuf.getChannelData(0);
          for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
          const src = ctx.createBufferSource();
          src.buffer = nBuf;
          src.loop = true;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1850;
          bp.Q.value = 0.65;
          const g = ctx.createGain();
          g.gain.value = 0.0;
          src.connect(bp); bp.connect(g); g.connect(ctx.destination);
          src.start();
          faucetNoiseNode = src;
          faucetGainNode = g;
        } catch {}
      }
      if (faucetGainNode) {
        faucetGainNode.gain.setTargetAtTime(faucetActive ? 0.045 : 0.0, listener.context.currentTime, 0.12);
      }

      // Toggle visible water streams from washroom gooseneck faucets
      room.foyer.faucetStreams.forEach((st) => { st.visible = faucetActive; });

      // Smooth self-closing acoustic exit double doors (stay strictly CLOSED unless passing through!)
      const nearWestDoor = Math.hypot(player.x - (-HALL_WALL_X), player.z - SIDE_PORTAL_Z) < 2.25;
      const nearEastDoor = Math.hypot(player.x - HALL_WALL_X, player.z - SIDE_PORTAL_Z) < 2.25;
      const doorLerp = 1 - Math.exp(-dt * 6.5);
      room.foyer.westDoors.openAmount = T.MathUtils.lerp(room.foyer.westDoors.openAmount, nearWestDoor ? 1 : 0, doorLerp);
      room.foyer.eastDoors.openAmount = T.MathUtils.lerp(room.foyer.eastDoors.openAmount, nearEastDoor ? 1 : 0, doorLerp);
      room.foyer.westDoors.northPivot.rotation.y = -room.foyer.westDoors.openAmount * 1.38;
      room.foyer.westDoors.southPivot.rotation.y = room.foyer.westDoors.openAmount * 1.38;
      room.foyer.eastDoors.northPivot.rotation.y = room.foyer.eastDoors.openAmount * 1.38;
      room.foyer.eastDoors.southPivot.rotation.y = -room.foyer.eastDoors.openAmount * 1.38;

      // Subtle living idle breathing for seated corner audience NPCs
      if (!p.reducedMotion) {
        room.npcAudience.forEach((npc) => {
          npc.root.position.y = npc.baseY + Math.sin(elapsed * 1.5 + npc.phase) * 0.008;
          npc.arms[0].rotation.x = -0.35 + Math.sin(elapsed * 0.9 + npc.phase) * 0.03;
          npc.arms[1].rotation.x = -0.35 + Math.cos(elapsed * 0.8 + npc.phase) * 0.025;
        });
      }

      // Strict light-tight wing visibility: wings stay hidden when exit doors are closed from inside hall
      const inCafeWing = currentZone === 'cafe' || currentZone === 'lounge';
      room.foyer.westGroup.visible = inCafeWing || room.foyer.westDoors.openAmount > 0.02;
      room.foyer.eastGroup.visible = currentZone === 'restrooms' || room.foyer.eastDoors.openAmount > 0.02;
      if (room.foyer.westGroup.visible && !p.reducedMotion) {
        room.cafeWorkers.forEach((w) => {
          if (w.role === 'espresso') {
            w.arms[0].rotation.x = -0.65 + Math.sin(elapsed * 2.4 + w.phase) * 0.16;
            w.arms[1].rotation.x = -0.5 + Math.cos(elapsed * 2.0 + w.phase) * 0.12;
          } else {
            const greet = inCafeWing && player.distanceTo(w.root.position) < 4.2 ? -0.95 + Math.sin(elapsed * 4.5) * 0.14 : -0.42;
            w.arms[0].rotation.x = T.MathUtils.lerp(w.arms[0].rotation.x, greet, dt * 4);
            w.arms[1].rotation.x = -0.82; // holding POS tablet
          }
        });
      }
      const westScale = inCafeWing ? 1.0 : room.foyer.westDoors.openAmount * 0.55;
      const eastScale = currentZone === 'restrooms' ? 1.0 : room.foyer.eastDoors.openAmount * 0.55;
      room.foyer.westLights.forEach((fl, idx) => {
        const baseI = idx === 0 ? 26 : idx === 3 ? 13 : idx === 4 ? 14 : 18;
        fl.intensity = T.MathUtils.lerp(fl.intensity, baseI * westScale, lb);
      });
      room.foyer.eastLights.forEach((fl, idx) => {
        const baseI = idx === 0 ? 20 : idx === 1 ? 24 : idx === 2 ? 26 : 16;
        fl.intensity = T.MathUtils.lerp(fl.intensity, baseI * eastScale, lb);
      });

      room.screenBackGlowMat.color.lerp(targetBackCol.set(ready && !video!.paused ? tC.getStyle() : targets.back), lb);
      room.screenBackGlowMat.opacity = T.MathUtils.lerp(room.screenBackGlowMat.opacity, targets.backOp, lb);
      room.ceilWash.color.lerp(ready && !video!.paused ? tC : targetBackCol.set('#2b8fff'), lb);
      room.ceilWash.intensity = T.MathUtils.lerp(room.ceilWash.intensity, ready && !video!.paused ? Math.max(8, iC * 0.55) : (mode === 'Movie Dark' ? 7 : 18), lb);
      room.hemi.intensity = T.MathUtils.lerp(room.hemi.intensity, targets.hemi, lb);
      room.key.intensity = T.MathUtils.lerp(room.key.intensity, targets.key, lb);
      room.loungeLamp.intensity = T.MathUtils.lerp(room.loungeLamp.intensity, targets.lounge, lb);
      room.lamps.forEach(l => l.intensity = T.MathUtils.lerp(l.intensity, targets.lamp, lb));

      if(ready && !video!.paused){
        const rL=room.leftSpill,rC=room.centerSpill,rR=room.rightSpill;
        rL.color.lerp(tL, 1-Math.exp(-dt*(iL>rL.intensity?lightCfgDefault.attack:lightCfgDefault.release)));
        rL.intensity=T.MathUtils.lerp(rL.intensity,iL,1-Math.exp(-dt*(iL>rL.intensity?lightCfgDefault.attack:lightCfgDefault.release)));
        rC.color.lerp(tC, 1-Math.exp(-dt*(iC>rC.intensity?lightCfgDefault.attack:lightCfgDefault.release)));
        rC.intensity=T.MathUtils.lerp(rC.intensity,iC,1-Math.exp(-dt*(iC>rC.intensity?lightCfgDefault.attack:lightCfgDefault.release)));
        rR.color.lerp(tR, 1-Math.exp(-dt*(iR>rR.intensity?lightCfgDefault.attack:lightCfgDefault.release)));
        rR.intensity=T.MathUtils.lerp(rR.intensity,iR,1-Math.exp(-dt*(iR>rR.intensity?lightCfgDefault.attack:lightCfgDefault.release)));
      }else{
        const idleMul = mode === 'Movie Dark' ? 0.52 : mode === 'Dim' ? 1.0 : 0.85;
        room.leftSpill.color.lerp(targetBackCol.set('#1470ff'), lb);
        room.centerSpill.color.lerp(targetBackCol.set('#289eff'), lb);
        room.rightSpill.color.lerp(targetBackCol.set('#1470ff'), lb);
        room.leftSpill.intensity = T.MathUtils.lerp(room.leftSpill.intensity, 28 * idleMul, lb);
        room.centerSpill.intensity = T.MathUtils.lerp(room.centerSpill.intensity, 46 * idleMul, lb);
        room.rightSpill.intensity = T.MathUtils.lerp(room.rightSpill.intensity, 28 * idleMul, lb);
      }

      renderer.render(scene,camera);
      count++;
      if(t-fpsAt>1000){p.onFps?.(Math.round(count*1000/(t-fpsAt)));count=0;fpsAt=t;}
    }
    id=requestAnimationFrame(frame);

    return()=>{
      cancelAnimationFrame(id);
      observer.disconnect();
      window.removeEventListener('keydown',keydown);
      window.removeEventListener('keyup',keyup);
      window.removeEventListener('blur',blur);
      window.removeEventListener('touchstart',resumeAudio);
      window.removeEventListener('click',resumeAudio);
      renderer.domElement.removeEventListener('pointerdown',down);
      renderer.domElement.removeEventListener('pointermove',move);
      renderer.domElement.removeEventListener('pointerup',up);
      renderer.domElement.removeEventListener('pointercancel',up);
      renderer.domElement.removeEventListener('pointerleave',leavePointer);
      renderer.domElement.removeEventListener('wheel',wheel);
      try { faucetNoiseNode?.stop(); faucetNoiseNode?.disconnect(); faucetGainNode?.disconnect(); } catch {}
      multiplayer.dispose();
      if (latest.current.cinemaMultiplayerRef) latest.current.cinemaMultiplayerRef.current = null;
      const gs=new Set<T.BufferGeometry>(),ms=new Set<T.Material>(),ts=new Set<T.Texture>();
      scene.traverse(o=>{
        if(o instanceof T.Mesh){
          gs.add(o.geometry);
          for(const m of Array.isArray(o.material)?o.material:[o.material]){
            ms.add(m);
            if('map'in m&&m.map)ts.add(m.map as T.Texture);
          }
        }
      });
      room.foyer.geometries.forEach(g=>gs.add(g));
      room.foyer.materials.forEach(m=>ms.add(m));
      room.foyer.textures.forEach(tx=>ts.add(tx));
      gs.forEach(g=>g.dispose());
      ms.forEach(m=>m.dispose());
      ts.add(room.welcome);
      ts.add(room.badgeTex);
      ts.add(room.ceilingTex);
      ts.add(room.carpetTex);
      ts.add(room.sconceGlowTex);
      ts.add(room.wallFeatureTex);
      if(texture)ts.add(texture);
      ts.forEach(tx=>tx.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  },[]);

  return <div className="three-host ed-viewport" ref={host} aria-label="Interactive 3D IMAX cinema. WASD or thumbstick to walk, drag to look, click a seat to sit."/>;
}
