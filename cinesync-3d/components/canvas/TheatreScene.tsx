"use client";

import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OVERVIEW_CAMERA, SEAT_BY_ID } from "@/lib/cinemaLayout";
import { THEATRE_THEMES } from "@/lib/themes";
import type {
  EnvironmentState,
  Participant,
  ReactionEvent,
  VideoSourceType,
} from "@/lib/types";
import { AvatarGroup } from "./AvatarGroup";
import { CurvedScreen, type MoodLightState } from "./CurvedScreen";
import { FloatingReactions } from "./FloatingReactions";
import { TheatreEnvironment } from "./TheatreEnvironment";
import { TheatreSeats } from "./TheatreSeats";

export interface TheatreSceneProps {
  roomCode: string;
  environment: EnvironmentState;
  videoElement: HTMLVideoElement | null;
  sourceType: VideoSourceType;
  isPlaying: boolean;
  participants: Participant[];
  myId: string | null;
  mySeatId: string | null;
  reactions: ReactionEvent[];
  viewMode: "seat" | "overview";
  resetCameraSignal: number;
  onSelectSeat: (seatId: string) => void;
  onSeatClickBlocked?: (seatId: string, occupantName: string) => void;
  onLookChange?: (lookYaw: number, lookPitch: number) => void;
}

interface CameraRigProps {
  mySeatId: string | null;
  viewMode: "seat" | "overview";
  resetCameraSignal: number;
  onLookChange?: (lookYaw: number, lookPitch: number) => void;
  dragDistanceRef: React.MutableRefObject<number>;
}

const MAX_YAW = 1.25;
const MIN_PITCH = -0.52;
const MAX_PITCH = 0.68;
const DEFAULT_FOV = 54;

function CameraRig({
  mySeatId,
  viewMode,
  resetCameraSignal,
  onLookChange,
  dragDistanceRef,
}: CameraRigProps) {
  const { camera, gl } = useThree();

  const desiredPosRef = useRef(new THREE.Vector3(...OVERVIEW_CAMERA.position));
  const targetFovRef = useRef(DEFAULT_FOV);
  const yawOffsetRef = useRef(0);
  const pitchOffsetRef = useRef(0);
  const smoothYawRef = useRef(0);
  const smoothPitchRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const eulerRef = useRef(new THREE.Euler(0, 0, 0, "YXZ"));

  // Re-center free-look smoothly whenever seat, viewMode, or reset signal changes
  useEffect(() => {
    yawOffsetRef.current = 0;
    pitchOffsetRef.current = 0;
    targetFovRef.current = DEFAULT_FOV;
  }, [mySeatId, viewMode, resetCameraSignal]);

  // Smooth mouse/touch drag free-look + subtle scroll FOV zoom
  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      isDraggingRef.current = true;
      dragDistanceRef.current = 0;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - lastPointerRef.current.x;
      const dy = e.clientY - lastPointerRef.current.y;
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      dragDistanceRef.current += Math.hypot(dx, dy);

      const sensitivity = 0.0042;
      yawOffsetRef.current = THREE.MathUtils.clamp(
        yawOffsetRef.current + dx * sensitivity,
        -MAX_YAW,
        MAX_YAW
      );
      pitchOffsetRef.current = THREE.MathUtils.clamp(
        pitchOffsetRef.current + dy * sensitivity,
        MIN_PITCH,
        MAX_PITCH
      );
      onLookChange?.(yawOffsetRef.current, pitchOffsetRef.current);
    };

    const onPointerUp = () => {
      isDraggingRef.current = false;
    };

    const onWheel = (e: WheelEvent) => {
      targetFovRef.current = THREE.MathUtils.clamp(
        targetFovRef.current + e.deltaY * 0.018,
        40,
        70
      );
    };

    const onDoubleClick = () => {
      yawOffsetRef.current = 0;
      pitchOffsetRef.current = 0;
      targetFovRef.current = DEFAULT_FOV;
      onLookChange?.(0, 0);
    };

    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    dom.addEventListener("wheel", onWheel, { passive: true });
    dom.addEventListener("dblclick", onDoubleClick);

    return () => {
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      dom.removeEventListener("wheel", onWheel);
      dom.removeEventListener("dblclick", onDoubleClick);
    };
  }, [gl.domElement, onLookChange, dragDistanceRef]);

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const seat = viewMode === "seat" && mySeatId ? SEAT_BY_ID.get(mySeatId) : null;

    if (seat) {
      desiredPosRef.current.set(...seat.eyePosition);
    } else {
      desiredPosRef.current.set(...OVERVIEW_CAMERA.position);
    }

    // Smooth camera position lerp between seats & hall overview
    const posT = 1 - Math.exp(-delta * 4.2);
    camera.position.lerp(desiredPosRef.current, posT);

    // Base yaw/pitch points directly at curved screen center from current seat
    const baseYaw = seat ? seat.baseYaw : 0;
    const basePitch = seat ? 0.145 - seat.rowIndex * 0.032 : -0.04;

    const rotT = 1 - Math.exp(-delta * 10);
    smoothYawRef.current = THREE.MathUtils.lerp(
      smoothYawRef.current,
      baseYaw + yawOffsetRef.current,
      rotT
    );
    smoothPitchRef.current = THREE.MathUtils.lerp(
      smoothPitchRef.current,
      basePitch + pitchOffsetRef.current,
      rotT
    );

    eulerRef.current.set(smoothPitchRef.current, smoothYawRef.current, 0, "YXZ");
    camera.quaternion.setFromEuler(eulerRef.current);

    if (camera instanceof THREE.PerspectiveCamera) {
      const nextFov = THREE.MathUtils.lerp(camera.fov, targetFovRef.current, posT);
      if (Math.abs(nextFov - camera.fov) > 0.02) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-neutral-950 p-6 text-center text-white/80">
          <div>
            <h2 className="mb-2 text-lg font-semibold text-white">
              3D Theatre Renderer Unavailable
            </h2>
            <p className="max-w-md text-sm text-white/60">
              WebGL could not initialize on this device or browser tab. Enable hardware
              acceleration or reload the page.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function TheatreScene({
  roomCode,
  environment,
  videoElement,
  sourceType,
  isPlaying,
  participants,
  myId,
  mySeatId,
  reactions,
  viewMode,
  resetCameraSignal,
  onSelectSeat,
  onSeatClickBlocked,
  onLookChange,
}: TheatreSceneProps) {
  const [contextLost, setContextLost] = useState(false);
  const dragDistanceRef = useRef(0);
  const theme = THEATRE_THEMES[environment.theme] ?? THEATRE_THEMES["classic-velvet"];

  // Shared mutable mood light ref updated by CurvedScreen without React re-renders
  const moodRef = useRef<MoodLightState>({
    left: new THREE.Color(theme.defaultSpotColor),
    center: new THREE.Color(theme.coveLight),
    right: new THREE.Color(theme.aisleStrip),
    intensity: 0.65,
  });

  const shouldTreatAsClick = useCallback(() => dragDistanceRef.current < 8, []);

  return (
    <SceneErrorBoundary>
      <div className="relative h-full w-full overflow-hidden bg-black">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{
            position: OVERVIEW_CAMERA.position,
            fov: DEFAULT_FOV,
            near: 0.1,
            far: 160,
          }}
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const handleLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            const handleRestored = () => {
              setContextLost(false);
            };
            canvas.addEventListener("webglcontextlost", handleLost);
            canvas.addEventListener("webglcontextrestored", handleRestored);
          }}
        >
          <CameraRig
            mySeatId={mySeatId}
            viewMode={viewMode}
            resetCameraSignal={resetCameraSignal}
            onLookChange={onLookChange}
            dragDistanceRef={dragDistanceRef}
          />

          <TheatreEnvironment
            theme={theme}
            houseLights={environment.houseLights}
            screenBrightness={environment.screenBrightness}
            isPlaying={isPlaying}
            moodRef={moodRef}
          />

          <CurvedScreen
            videoElement={videoElement}
            sourceType={sourceType}
            roomCode={roomCode}
            aspectRatio={environment.aspectRatio}
            screenBrightness={environment.screenBrightness}
            isPlaying={isPlaying}
            theme={theme}
            moodRef={moodRef}
          />

          <TheatreSeats
            theme={theme}
            participants={participants}
            myId={myId}
            mySeatId={mySeatId}
            onSelectSeat={onSelectSeat}
            onSeatClickBlocked={onSeatClickBlocked}
            shouldTreatAsClick={shouldTreatAsClick}
          />

          <AvatarGroup
            participants={participants}
            myId={myId}
            viewMode={viewMode}
          />

          <FloatingReactions reactions={reactions} />
        </Canvas>

        {contextLost && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/85 text-center text-white">
            <div>
              <p className="text-base font-medium">WebGL context lost</p>
              <p className="mt-1 text-sm text-white/60">Attempting to restore 3D cinema…</p>
            </div>
          </div>
        )}
      </div>
    </SceneErrorBoundary>
  );
}
