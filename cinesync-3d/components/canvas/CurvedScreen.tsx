"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SCREEN_CONFIG, getScreenTargetWidth } from "@/lib/cinemaLayout";
import { drawStandbyScreen } from "@/lib/canvasTextures";
import type { ThemePalette } from "@/lib/themes";
import type { ScreenAspectRatio, VideoSourceType } from "@/lib/types";
import { VideoMoodSampler } from "@/lib/videoMood";

export interface MoodLightState {
  left: THREE.Color;
  center: THREE.Color;
  right: THREE.Color;
  intensity: number;
}

interface CurvedScreenProps {
  videoElement: HTMLVideoElement | null;
  sourceType: VideoSourceType;
  roomCode: string;
  aspectRatio: ScreenAspectRatio;
  screenBrightness: number;
  isPlaying: boolean;
  theme: ThemePalette;
  moodRef: MutableRefObject<MoodLightState>;
}

const SEGMENTS = SCREEN_CONFIG.horizontalSegments;
const RADIUS = SCREEN_CONFIG.curveRadius;
const HEIGHT = SCREEN_CONFIG.height;
const CENTER_Y = SCREEN_CONFIG.centerY;
const CENTER_Z = SCREEN_CONFIG.centerZ;
const ARC_CENTER_Z = CENTER_Z + RADIUS;

/** Updates curved cylinder-arc vertices in place so there is zero GC and zero UV distortion. */
function updateCurvedGeometry(geometry: THREE.BufferGeometry, arcWidth: number) {
  const posAttr = geometry.getAttribute("position") as THREE.BufferAttribute;
  const normAttr = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const totalAngle = arcWidth / RADIUS;
  const halfAngle = totalAngle / 2;
  const halfH = HEIGHT / 2;

  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS;
    const theta = -halfAngle + u * totalAngle;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    const x = RADIUS * sinT;
    const z = ARC_CENTER_Z - RADIUS * cosT;
    const nx = -sinT;
    const nz = cosT;

    // Top row vertex (i)
    posAttr.setXYZ(i, x, CENTER_Y + halfH, z);
    normAttr.setXYZ(i, nx, 0, nz);

    // Bottom row vertex (i + SEGMENTS + 1)
    const bIdx = i + SEGMENTS + 1;
    posAttr.setXYZ(bIdx, x, CENTER_Y - halfH, z);
    normAttr.setXYZ(bIdx, nx, 0, nz);
  }

  posAttr.needsUpdate = true;
  normAttr.needsUpdate = true;
  geometry.computeBoundingSphere();
}

function createCurvedScreenGeometry(initialWidth: number): THREE.BufferGeometry {
  const vertCount = (SEGMENTS + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= SEGMENTS; i++) {
    const u = i / SEGMENTS;
    // Top row: v = 1
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = 1;
    // Bottom row: v = 0
    const bIdx = i + SEGMENTS + 1;
    uvs[bIdx * 2] = u;
    uvs[bIdx * 2 + 1] = 0;
  }

  // Winding ordered so front face normals point toward +Z (toward the seated audience)
  for (let i = 0; i < SEGMENTS; i++) {
    const topLeft = i;
    const topRight = i + 1;
    const botLeft = i + SEGMENTS + 1;
    const botRight = i + SEGMENTS + 2;
    indices.push(botLeft, botRight, topRight);
    indices.push(botLeft, topRight, topLeft);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  updateCurvedGeometry(geom, initialWidth);
  return geom;
}

export function CurvedScreen({
  videoElement,
  sourceType,
  roomCode,
  aspectRatio,
  screenBrightness,
  isPlaying,
  theme,
  moodRef,
}: CurvedScreenProps) {
  const screenMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const leftCurtainRef = useRef<THREE.Mesh | null>(null);
  const rightCurtainRef = useRef<THREE.Mesh | null>(null);
  const leftBorderRef = useRef<THREE.Mesh | null>(null);
  const rightBorderRef = useRef<THREE.Mesh | null>(null);
  const topBorderRef = useRef<THREE.Mesh | null>(null);
  const bottomBorderRef = useRef<THREE.Mesh | null>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const curtainMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: theme.curtain,
        roughness: 0.92,
        metalness: 0.04,
      }),
    // Initial theme only; live morphing runs in useFrame
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const frameMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: theme.screenFrame,
        roughness: 0.94,
        metalness: 0.05,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const currentWidthRef = useRef(getScreenTargetWidth(aspectRatio));
  const lastStandbyDrawRef = useRef(0);
  const lastMoodSampleRef = useRef(0);

  // Reusable colors so useFrame creates zero garbage
  const targetLeftRef = useRef(new THREE.Color(theme.defaultSpotColor));
  const targetCenterRef = useRef(new THREE.Color(theme.coveLight));
  const targetRightRef = useRef(new THREE.Color(theme.aisleStrip));
  const targetCurtainColorRef = useRef(new THREE.Color(theme.curtain));

  const geometry = useMemo(
    () => createCurvedScreenGeometry(getScreenTargetWidth("16:9")),
    []
  );

  // Offscreen standby canvas texture (shown whenever no video is loaded)
  const standbyBundle = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    return { canvas, ctx, texture };
  }, []);

  // VideoTexture bound directly to the HTML5 <video> element
  const videoTexture = useMemo(() => {
    if (!videoElement) return null;
    const tex = new THREE.VideoTexture(videoElement);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }, [videoElement]);

  const moodSampler = useMemo(() => new VideoMoodSampler(), []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useEffect(() => {
    return () => {
      standbyBundle.texture.dispose();
    };
  }, [standbyBundle]);

  useEffect(() => {
    return () => {
      videoTexture?.dispose();
    };
  }, [videoTexture]);

  useEffect(() => {
    return () => {
      curtainMat.dispose();
      frameMat.dispose();
    };
  }, [curtainMat, frameMat]);

  const targetFrameColorRef = useRef(new THREE.Color(theme.screenFrame));
  useEffect(() => {
    targetCurtainColorRef.current.set(theme.curtain);
    targetFrameColorRef.current.set(theme.screenFrame);
  }, [theme.curtain, theme.screenFrame]);

  const hasLiveVideo = sourceType !== "none" && Boolean(videoTexture);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const nowSec = state.clock.elapsedTime;
    const targetWidth = getScreenTargetWidth(aspectRatio);

    // 1. Smoothly animate curved screen width & physical masking curtains (16:9 <-> 21:9)
    if (Math.abs(currentWidthRef.current - targetWidth) > 0.004) {
      currentWidthRef.current = THREE.MathUtils.lerp(
        currentWidthRef.current,
        targetWidth,
        1 - Math.exp(-delta * 6.5)
      );
      updateCurvedGeometry(geometry, currentWidthRef.current);
    } else if (currentWidthRef.current !== targetWidth) {
      currentWidthRef.current = targetWidth;
      updateCurvedGeometry(geometry, targetWidth);
    }

    const w = currentWidthRef.current;
    const halfAngle = w / (2 * RADIUS);
    const edgeX = RADIUS * Math.sin(halfAngle);
    const edgeZ = ARC_CENTER_Z - RADIUS * Math.cos(halfAngle);

    // Position sliding velvet masking curtains & matte black bezels along exact arc edges
    if (leftBorderRef.current) {
      leftBorderRef.current.position.set(-edgeX - 0.14, CENTER_Y, edgeZ + 0.04);
      leftBorderRef.current.rotation.y = halfAngle;
    }
    if (rightBorderRef.current) {
      rightBorderRef.current.position.set(edgeX + 0.14, CENTER_Y, edgeZ + 0.04);
      rightBorderRef.current.rotation.y = -halfAngle;
    }
    if (topBorderRef.current) {
      topBorderRef.current.scale.x = w + 0.56;
    }
    if (bottomBorderRef.current) {
      bottomBorderRef.current.scale.x = w + 0.56;
    }
    if (leftCurtainRef.current) {
      const curtainWidth = 3.2;
      leftCurtainRef.current.position.set(
        -edgeX - curtainWidth * 0.5 - 0.22,
        CENTER_Y - 0.1,
        edgeZ + 0.16
      );
      leftCurtainRef.current.rotation.y = halfAngle * 0.85;
    }
    if (rightCurtainRef.current) {
      const curtainWidth = 3.2;
      rightCurtainRef.current.position.set(
        edgeX + curtainWidth * 0.5 + 0.22,
        CENTER_Y - 0.1,
        edgeZ + 0.16
      );
      rightCurtainRef.current.rotation.y = -halfAngle * 0.85;
    }

    // 2. Smooth curtain & bezel color morphing
    const colorT = 1 - Math.exp(-delta * 4.5);
    curtainMat.color.lerp(targetCurtainColorRef.current, colorT);
    frameMat.color.lerp(targetFrameColorRef.current, colorT);

    // 3. Redraw standby animated screen at ~15 fps when idle
    if (!hasLiveVideo && standbyBundle.ctx && nowSec - lastStandbyDrawRef.current > 0.065) {
      lastStandbyDrawRef.current = nowSec;
      drawStandbyScreen(
        standbyBundle.ctx,
        standbyBundle.canvas.width,
        standbyBundle.canvas.height,
        nowSec,
        roomCode,
        theme.aisleStrip
      );
      standbyBundle.texture.needsUpdate = true;
    }

    // 4. Update screen material brightness multiplier
    if (screenMatRef.current) {
      const b = THREE.MathUtils.clamp(screenBrightness, 0.35, 2.0);
      screenMatRef.current.color.setRGB(b, b, b);
    }

    // 5. Sample video mood colors at ~8 Hz to drive dynamic ambient spotlights
    if (nowSec - lastMoodSampleRef.current > 0.125) {
      lastMoodSampleRef.current = nowSec;
      if (hasLiveVideo && videoElement && videoElement.readyState >= 2) {
        const sample = moodSampler.sample(videoElement);
        if (sample) {
          targetLeftRef.current.setRGB(sample.left[0], sample.left[1], sample.left[2]);
          targetCenterRef.current.setRGB(
            sample.center[0],
            sample.center[1],
            sample.center[2]
          );
          targetRightRef.current.setRGB(
            sample.right[0],
            sample.right[1],
            sample.right[2]
          );
          moodRef.current.intensity = THREE.MathUtils.lerp(
            moodRef.current.intensity,
            (isPlaying ? 0.85 : 0.48) + sample.brightness * 0.9,
            0.35
          );
        } else {
          // Graceful fallback when cross-origin video taints canvas
          targetLeftRef.current.set(theme.defaultSpotColor);
          targetCenterRef.current.set(theme.coveLight);
          targetRightRef.current.set(theme.aisleStrip);
          moodRef.current.intensity = isPlaying ? 0.95 : 0.52;
        }
      } else {
        targetLeftRef.current.set(theme.defaultSpotColor);
        targetCenterRef.current.set(theme.aisleStrip);
        targetRightRef.current.set(theme.coveLight);
        moodRef.current.intensity = 0.55;
      }
    }

    const moodLerp = 1 - Math.exp(-delta * 3.8);
    moodRef.current.left.lerp(targetLeftRef.current, moodLerp);
    moodRef.current.center.lerp(targetCenterRef.current, moodLerp);
    moodRef.current.right.lerp(targetRightRef.current, moodLerp);

    if (haloMatRef.current) {
      haloMatRef.current.color.copy(moodRef.current.center);
      haloMatRef.current.opacity = Math.min(
        0.42,
        (0.14 + moodRef.current.intensity * 0.14) * screenBrightness
      );
    }
  });

  const activeMap = hasLiveVideo ? videoTexture : standbyBundle.texture;

  return (
    <group name="curved-cinema-screen">
      {/* Curved screen emissive/unlit surface */}
      <mesh geometry={geometry} frustumCulled={false}>
        <meshBasicMaterial
          ref={screenMatRef}
          map={activeMap ?? undefined}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Soft ambient light halo directly behind the curved screen */}
      <mesh position={[0, CENTER_Y, CENTER_Z - 0.38]}>
        <planeGeometry args={[18.8, 9.2]} />
        <meshBasicMaterial
          ref={haloMatRef}
          color={theme.defaultSpotColor}
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Top & bottom matte black cinema masking bars */}
      <mesh ref={topBorderRef} position={[0, CENTER_Y + HEIGHT / 2 + 0.16, CENTER_Z + 0.16]} material={frameMat}>
        <boxGeometry args={[1, 0.32, 0.34]} />
      </mesh>
      <mesh ref={bottomBorderRef} position={[0, CENTER_Y - HEIGHT / 2 - 0.16, CENTER_Z + 0.16]} material={frameMat}>
        <boxGeometry args={[1, 0.32, 0.34]} />
      </mesh>

      {/* Left & right vertical masking bezels */}
      <mesh ref={leftBorderRef} material={frameMat}>
        <boxGeometry args={[0.28, HEIGHT + 0.64, 0.28]} />
      </mesh>
      <mesh ref={rightBorderRef} material={frameMat}>
        <boxGeometry args={[0.28, HEIGHT + 0.64, 0.28]} />
      </mesh>

      {/* Motorized side masking curtains that glide open/closed for 16:9 vs 21:9 */}
      <mesh ref={leftCurtainRef} receiveShadow material={curtainMat}>
        <boxGeometry args={[3.2, HEIGHT + 1.5, 0.18]} />
      </mesh>
      <mesh ref={rightCurtainRef} receiveShadow material={curtainMat}>
        <boxGeometry args={[3.2, HEIGHT + 1.5, 0.18]} />
      </mesh>
    </group>
  );
}
