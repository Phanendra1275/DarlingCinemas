"use client";
import {useEffect,useRef} from 'react';
import * as T from 'three';
import {buildCinema,createAvatar,floorHeight,seats,SCREEN,THEATRE_CONFIG,createSnacks} from './cinema-scene';
import type { PartyMember, PartyReaction } from '../hooks/use-watch-party';
import { CinemaMultiplayer } from '../src/cinema/CinemaMultiplayer';
import { partyService } from '../src/services/partyService';

export type LightingPreset = 'Auto' | 'Lights On' | 'Dim' | 'Movie Dark';

export type CameraSettings={
  fov:number;distance:number;height:number;pitch:number;targetHeight:number;
  sideOffset:number;damping:number;sensitivity:number;
  heroX:number;heroY:number;heroZ:number;
  targetX:number;targetY:number;targetZ:number;
  yaw:number;collisionDistance:number
};

export const defaultCamera:CameraSettings={
  fov:62,distance:3.2,height:.65,pitch:.04,targetHeight:1.35,sideOffset:0,damping:6.5,sensitivity:.003,
  heroX:5.4,heroY:3.55,heroZ:7.6,
  targetX:-0.25,targetY:2.25,targetZ:-4.9,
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
  showProjectorBeam?:boolean;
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

    const listener=new T.AudioListener();
    camera.add(listener);
    const speakers: { audio: T.PositionalAudio, role: string }[] = [];
    const createSpeaker = (x:number, y:number, z:number, refD:number, roll:number, cone?:[number,number,number], role:string='main') => {
      const audio = new T.PositionalAudio(listener);
      audio.setRefDistance(refD);
      audio.setRolloffFactor(roll);
      audio.setDistanceModel('exponential');
      if (cone) audio.setDirectionalCone(cone[0], cone[1], cone[2]);
      audio.position.set(x, y, z);
      scene.add(audio);
      speakers.push({audio, role});
    };
    createSpeaker(0, 2, 0, 12, 1, [180, 230, 0.1], 'center');
    createSpeaker(-6.5, 3, 12, 8, 2, undefined, 'surround');
    createSpeaker(6.5, 3, 12, 8, 2, undefined, 'surround');
    createSpeaker(0, 0.1, 1, 15, 0.8, undefined, 'lfe');

    const player=new T.Vector3(6.45,.32,5.9),velocity=new T.Vector2(),desired=new T.Vector3(),focus=new T.Vector3(),direction=new T.Vector3(),orbitRay=new T.Raycaster(),hoverRay=new T.Raycaster();
    let overview=true,yaw=0,pitch=defaultCamera.pitch,distance=defaultCamera.distance,lastSeat:string|null=null,lastNearby:string|null=null,lastReset=latest.current.reset,lastWalk=latest.current.walk,lastDpr=0,lastFov=0,elapsed=0;
    let hoveredSeatId:string|null=null;
    let lastHoverEmit=0;
    let pointer:number|null=null,px=0,py=0,dragged=false,pinchDist:number|null=null;
    const activePointers=new Map<number,{x:number;y:number}>();
    const keys=new Set<string>();

    let video:HTMLVideoElement|null=null,texture:T.VideoTexture|null=null,lastVideoSrc:unknown=null;
    const videoMaterial=new T.MeshBasicMaterial({toneMapped:false});
    const videoMesh=new T.Mesh(new T.PlaneGeometry(SCREEN.width,SCREEN.height),videoMaterial);
    videoMesh.position.z=.03;
    videoMesh.visible=false;
    room.screen.add(videoMesh);

    const lightCfgDefault = {samplingFPS:6,blendWithWhite:.15,minLuminance:.02,intensityMul:32,attack:6.0,release:2.5};
    const sample=document.createElement('canvas');sample.width=24;sample.height=14;
    const context=sample.getContext('2d',{willReadFrequently:true});
    let sampled=0,sampleFailed=false;
    let previousMap:T.Texture|null=room.welcome;
    const tL=new T.Color('#4c8ad9'),tC=new T.Color('#74b3ff'),tR=new T.Color('#4c8ad9');
    let iL=4.5,iC=7.5,iR=4.5;

    let route:T.Vector3[]=[];let destinationRequest=0;let routeSeat:string|null=null;
    let lastService=0,serviceStarted=0;
    const server=createAvatar('#d8dee9');server.root.visible=false;scene.add(server.root);
    const snacks=createSnacks();snacks.visible=false;scene.add(snacks);

    const startWalk=()=>{if(overview){overview=false;latest.current.onWalk?.();}};
    function blocked(x:number,z:number){
      return (z>14.1&&x>-2.5&&x<4.6)||(z>9.7&&z<10.3&&x<5.6)||seats.some(s=>Math.abs(x-s.position.x)<1.19&&z>s.position.z-1.55&&z<s.position.z+1.17);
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

      const baseFov=p.zoom&&p.seat?42:cfg.fov;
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

      if(p.reset!==lastReset){lastReset=p.reset;overview=true;player.set(6.45,.32,5.9);yaw=0;pitch=cfg.pitch;distance=cfg.distance;velocity.set(0,0);}
      if(p.walk!==lastWalk){lastWalk=p.walk;startWalk();}
      if(p.seat!==lastSeat){
        if(p.seat){overview=false;velocity.set(0,0);yaw=0;pitch=0;}
        else if(lastSeat){const s=seats.find(s=>s.id===lastSeat)!;player.copy(s.interactionPoint);player.z-=.12;overview=false;pitch=cfg.pitch;}
        lastSeat=p.seat;
      }
      if(p.destination&&p.destination.request!==destinationRequest){
        destinationRequest=p.destination.request;
        const dest=seats.find(s=>s.id===p.destination!.id)??{id:'CANTEEN',interactionPoint:new T.Vector3(1,THEATRE_CONFIG.riserHeight,12.8)};
        const side=player.x<0?-6.75:6.75;
        route=[new T.Vector3(side,0,player.z),new T.Vector3(side,0,dest.interactionPoint.z),dest.interactionPoint.clone()];
        routeSeat=dest.id;
        startWalk();
      }else if(!p.destination&&routeSeat){
        route=[];routeSeat=null;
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
          if(ss){snacks.position.set(ss.position.x+.8,ss.position.y+1.07,ss.position.z-.3);snacks.visible=true;}
        }
      }

      const selected=seats.find(s=>s.id===p.seat);
      let isMoving = false;
      if(p.isLanding){
        avatar.root.visible=false;
        const drift=p.reducedMotion?0:Math.sin(elapsed*0.22)*1.6;
        const lift=p.reducedMotion?0:Math.cos(elapsed*0.18)*0.16;
        desired.set(cfg.heroX*0.55+drift, cfg.heroY+lift, cfg.heroZ+0.6);
        focus.set(0, 2.55, -4.92);
      }else if(selected){
        avatar.root.position.lerp(selected.sitPosition,blend);
        avatar.root.rotation.y=0;
        avatar.legs.forEach(l=>l.rotation.x=T.MathUtils.lerp(l.rotation.x,1.4,blend));
        avatar.knees.forEach(k=>k.rotation.x=T.MathUtils.lerp(k.rotation.x,-1.4,blend));
        avatar.arms.forEach(a=>a.rotation.x=-.35);
        desired.copy(selected.cameraPosition);
        focus.copy(selected.cameraTarget);
        focus.x+=Math.sin(yaw)*4;
        focus.y-=pitch*4;
        avatar.root.visible=camera.position.distanceTo(selected.cameraPosition)>.8;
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
          if(d<.09){
            route.shift();
            if(!route.length&&routeSeat){
              if(routeSeat==='CANTEEN'){yaw=Math.PI;p.onRouteCancel?.();}
              else p.onSeat?.(routeSeat);
              routeSeat=null;
            }
          }else velocity.set(dx/d*2.6,dz/d*2.6);
        }
        const nx=T.MathUtils.clamp(player.x+velocity.x*dt,-7.05,7.05);
        const nz=T.MathUtils.clamp(player.z+velocity.y*dt,-5.5,16.4);
        if(!blocked(nx,player.z))player.x=nx;
        const riserZ=seats[5].position.z-2.1;
        const crossesRiser=Math.abs(player.x)<5.85&&((player.z<riserZ&&nz>=riserZ)||(player.z>=riserZ&&nz<riserZ));
        if(!blocked(player.x,nz)&&!crossesRiser)player.z=nz;
        player.y=floorHeight(player.z,player.x);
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
        for(const s of seats){const d=player.distanceTo(s.interactionPoint);if(d<best){best=d;nearest=s.id;}}
        if(nearest!==lastNearby){lastNearby=nearest;p.onNearbySeat?.(nearest);}
        if(overview){
          desired.set(cfg.heroX,cfg.heroY,cfg.heroZ);
          focus.set(cfg.targetX,cfg.targetY,cfg.targetZ);
        }else{
          focus.copy(player);focus.y+=cfg.targetHeight;
          desired.copy(focus);
          desired.x+=Math.sin(yaw)*distance+Math.cos(yaw)*cfg.sideOffset;
          desired.z+=Math.cos(yaw)*distance-Math.sin(yaw)*cfg.sideOffset;
          desired.y+=cfg.height+Math.sin(pitch)*distance;
          direction.copy(desired).sub(focus);
          const max=direction.length();
          orbitRay.set(focus,direction.normalize());
          orbitRay.far=max;
          const hits=orbitRay.intersectObjects([...room.collision,...room.chairs],true);
          if(hits.length&&hits[0].distance<max)desired.copy(focus).addScaledVector(direction,Math.max(.35,hits[0].distance-cfg.collisionDistance));
          desired.y=Math.max(floorHeight(desired.z,desired.x)+.5,Math.min(desired.y,5.25));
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
          else if(hoveredSeatId === s.id){hm.color.lerp(occ && !occ.isMe ? haloAmber : haloCyan, haloLerp); targetOp = 0.65;}
          else if(lastNearby === s.id){hm.color.lerp(haloCyan, haloLerp); targetOp = 0.35 + Math.sin(elapsed*4)*0.12;}
          else if(occ && !occ.isMe){hm.color.lerp(haloAmber, haloLerp); targetOp = 0.28;}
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

      const localState = selected ? 'seated' : (isMoving ? 'walking' : 'standing');
      multiplayer.update(dt, elapsed, player, avatar.root.rotation.y, pitch, localState);
      if (video) multiplayer.syncVideoElement(video, latest.current.isHost ?? false);

      const currentSrc = p.video ? (p.video.src || p.video.srcObject) : null;
      if(p.video!==video || currentSrc !== lastVideoSrc){
        texture?.dispose();
        video=p.video??null;
        lastVideoSrc=currentSrc;
        texture=video?new T.VideoTexture(video):null;
        if(texture){
          texture.colorSpace=T.SRGBColorSpace;
          texture.minFilter=T.LinearFilter;
          texture.magFilter=T.LinearFilter;
          texture.generateMipmaps=false;
        }
        videoMaterial.map=texture;
        videoMaterial.needsUpdate=true;
        sampleFailed=false;
        if(video){
          const vAny = video as HTMLVideoElement & { _spatialSource?: AudioNode; _audioNodes?: {center: AudioNode; surround: AudioNode; lfe: AudioNode} };
          if(!vAny._spatialSource){
            try{
              const ctx=listener.context;
              const stream=video.srcObject instanceof MediaStream ? video.srcObject : null;
              if(!stream||stream.getAudioTracks().length>0){
                const src=(stream && 'createMediaStreamSource' in ctx)
                  ? ctx.createMediaStreamSource(stream)
                  : ctx.createMediaElementSource(video);
                vAny._spatialSource=src;
                const clarityEQ=ctx.createBiquadFilter();clarityEQ.type='highshelf';clarityEQ.frequency.value=3000;clarityEQ.gain.value=4;
                const surroundDelay=ctx.createDelay();surroundDelay.delayTime.value=0.035;
                const surroundFilter=ctx.createBiquadFilter();surroundFilter.type='highpass';surroundFilter.frequency.value=400;
                const surroundGain=ctx.createGain();surroundGain.gain.value=0.25;
                const lfeFilter=ctx.createBiquadFilter();lfeFilter.type='lowpass';lfeFilter.frequency.value=120;
                const lfeGain=ctx.createGain();lfeGain.gain.value=0.6;
                src.connect(clarityEQ);
                src.connect(surroundDelay);surroundDelay.connect(surroundFilter);surroundFilter.connect(surroundGain);
                src.connect(lfeFilter);lfeFilter.connect(lfeGain);
                vAny._audioNodes={center:clarityEQ,surround:surroundGain,lfe:lfeGain};
              }
            }catch(e){console.warn('Spatial audio error:',e);}
          }
          const nodes=vAny._audioNodes;
          if(nodes){
            speakers.forEach(s=>{
              try{s.audio.disconnect();}catch{}
              if(s.role==='surround')s.audio.setNodeSource(nodes.surround);
              else if(s.role==='lfe')s.audio.setNodeSource(nodes.lfe);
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
        videoMesh.scale.set(ratio<screenRatio?ratio/screenRatio:1,ratio>screenRatio?screenRatio/ratio:1,1);
        const screenMat=room.screen.material as T.MeshBasicMaterial;
        if(screenMat.map!==null){screenMat.map=null;screenMat.color.set('#020305');screenMat.needsUpdate=true;}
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
          ? { hemi: 0.08, key: 0.05, lamp: 0.22, lounge: 5, glow: '#1b2d47', step: '#1e5b96', back: '#1d4f8a', backOp: 0.14 }
          : mode === 'Dim'
          ? { hemi: 0.42, key: 0.48, lamp: 2.4, lounge: 12, glow: '#7aa9de', step: '#3b9eff', back: '#2d6cb5', backOp: 0.24 }
          : { hemi: 1.12, key: 1.45, lamp: 7.5, lounge: 24, glow: '#dce8ff', step: '#7cc4ff', back: '#4d92e0', backOp: 0.20 };

      room.glow.color.lerp(targetGlowCol.set(targets.glow), lb);
      room.stepGlow.color.lerp(targetStepCol.set(targets.step), lb);
      room.screenBackGlowMat.color.lerp(targetBackCol.set(ready && !video!.paused ? tC.getStyle() : targets.back), lb);
      room.screenBackGlowMat.opacity = T.MathUtils.lerp(room.screenBackGlowMat.opacity, targets.backOp, lb);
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
        const idleMul = mode === 'Movie Dark' ? 0.45 : mode === 'Dim' ? 0.9 : 0.7;
        room.leftSpill.color.lerp(targetBackCol.set('#4c8ad9'), lb);
        room.centerSpill.color.lerp(targetBackCol.set('#74b3ff'), lb);
        room.rightSpill.color.lerp(targetBackCol.set('#4c8ad9'), lb);
        room.leftSpill.intensity = T.MathUtils.lerp(room.leftSpill.intensity, 4.5 * idleMul, lb);
        room.centerSpill.intensity = T.MathUtils.lerp(room.centerSpill.intensity, 7.5 * idleMul, lb);
        room.rightSpill.intensity = T.MathUtils.lerp(room.rightSpill.intensity, 4.5 * idleMul, lb);
      }

      // Drive IMAX Dual-Laser Projector Beam, Lens Glow & Floating Dust Motes
      const beamEnabled = p.showProjectorBeam ?? true;
      const isPlayingVideo = ready && !video!.paused;
      const beamTarget = !beamEnabled
        ? 0
        : isPlayingVideo
        ? mode === 'Movie Dark' ? 0.24 : mode === 'Dim' ? 0.16 : 0.055
        : mode === 'Movie Dark' ? 0.15 : mode === 'Dim' ? 0.105 : 0.025;
      const beamColorTarget = isPlayingVideo ? tC : targetBackCol.set('#7cc4ff');
      room.beamUniforms.uColor.value.lerp(beamColorTarget, lb);
      room.beamUniforms.uIntensity.value = T.MathUtils.lerp(room.beamUniforms.uIntensity.value, beamTarget, lb);
      room.beamUniforms.uTime.value = p.reducedMotion ? 0 : elapsed;
      room.projectorBeam.visible = room.beamUniforms.uIntensity.value > 0.004;

      room.lensGlowMat.color.lerp(beamColorTarget, lb);
      room.lensGlowMat.opacity = T.MathUtils.lerp(room.lensGlowMat.opacity, beamEnabled ? (isPlayingVideo ? 0.98 : 0.72) : 0.18, lb);
      room.projectorLight.color.lerp(beamColorTarget, lb);
      room.projectorLight.intensity = T.MathUtils.lerp(room.projectorLight.intensity, beamEnabled ? (isPlayingVideo ? 3.2 : 1.8) : 0.2, lb);

      room.moteMat.color.lerp(beamColorTarget, lb);
      room.moteMat.opacity = T.MathUtils.lerp(room.moteMat.opacity, beamTarget * 1.45, lb);
      room.beamMotes.visible = room.moteMat.opacity > 0.01 && !p.lite;
      if (room.beamMotes.visible && !p.reducedMotion) {
        const posAttr = room.beamMotes.geometry.getAttribute('position') as T.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const mp = room.moteParams;
        for (let i = 0; i < room.moteBaseT.length; i++) {
          const ph = room.motePhase[i];
          const tShift = (room.moteBaseT[i] + elapsed * 0.006 * (0.6 + (i % 5) * 0.12)) % 0.88 + 0.04;
          const hw = T.MathUtils.lerp(mp.pHW, mp.sHW, tShift);
          const hh = T.MathUtils.lerp(mp.pHH, mp.sHH, tShift);
          arr[i * 3] = room.moteUV[i * 2] * hw + Math.sin(elapsed * 0.35 + ph) * 0.08;
          arr[i * 3 + 1] = T.MathUtils.lerp(mp.pY, mp.sY, tShift) + room.moteUV[i * 2 + 1] * hh + Math.cos(elapsed * 0.28 + ph) * 0.06;
          arr[i * 3 + 2] = T.MathUtils.lerp(mp.portZ, mp.scrZ, tShift);
        }
        posAttr.needsUpdate = true;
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
      gs.forEach(g=>g.dispose());
      ms.forEach(m=>m.dispose());
      ts.add(room.welcome);
      ts.add(room.moteTex);
      room.beamMotes.geometry.dispose();
      room.moteMat.dispose();
      if(texture)ts.add(texture);
      ts.forEach(tx=>tx.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  },[]);

  return <div className="three-host ed-viewport" ref={host} aria-label="Interactive 3D IMAX cinema. WASD or thumbstick to walk, drag to look, click a seat to sit."/>;
}
