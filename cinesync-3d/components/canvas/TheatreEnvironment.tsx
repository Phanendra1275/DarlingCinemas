"use client";

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import * as THREE from "three";
import {
  HALL_DIMENSIONS,
  PROJECTOR_POSITION,
  RISER_CONFIG,
  ROW_LABELS,
  SCREEN_CONFIG,
} from "@/lib/cinemaLayout";
import type { ThemePalette } from "@/lib/themes";
import type { MoodLightState } from "./CurvedScreen";

interface TheatreEnvironmentProps {
  theme: ThemePalette;
  houseLights: number;
  screenBrightness: number;
  isPlaying: boolean;
  moodRef: MutableRefObject<MoodLightState>;
}

const SLAT_Z_POSITIONS = [-8.4, -6.5, -4.6, -2.7, -0.8, 1.1, 3.0, 4.9, 6.8, 8.5];

const SKYLINE_BUILDINGS = [
  { x: -18, w: 4.5, h: 11, z: -26 },
  { x: -13, w: 3.8, h: 15, z: -29 },
  { x: -8.5, w: 4.2, h: 10, z: -25 },
  { x: -3.5, w: 5.0, h: 18, z: -32 },
  { x: 2.8, w: 4.2, h: 13, z: -28 },
  { x: 8.2, w: 4.6, h: 16, z: -31 },
  { x: 13.5, w: 4.0, h: 12, z: -27 },
  { x: 18.2, w: 4.8, h: 14, z: -30 },
  { x: -24, w: 5.2, h: 13, z: -22 },
  { x: 24, w: 5.2, h: 11, z: -22 },
];

export function TheatreEnvironment({
  theme,
  houseLights,
  screenBrightness,
  isPlaying,
  moodRef,
}: TheatreEnvironmentProps) {
  const { scene } = useThree();

  const ambientRef = useRef<THREE.AmbientLight | null>(null);
  const hemiRef = useRef<THREE.HemisphereLight | null>(null);
  const houseLightLeftRef = useRef<THREE.PointLight | null>(null);
  const houseLightRightRef = useRef<THREE.PointLight | null>(null);
  const houseLightBackRef = useRef<THREE.PointLight | null>(null);

  const moodLightLeftRef = useRef<THREE.PointLight | null>(null);
  const moodLightCenterRef = useRef<THREE.PointLight | null>(null);
  const moodLightRightRef = useRef<THREE.PointLight | null>(null);
  const spotLeftRef = useRef<THREE.SpotLight | null>(null);
  const spotRightRef = useRef<THREE.SpotLight | null>(null);

  const beamMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  // Shared materials ensure every wall, riser, strip, slat, sconce, and cove morphs together smoothly
  const mats = useMemo(
    () => ({
      wall: new THREE.MeshStandardMaterial({
        color: theme.wall,
        roughness: 0.88,
        metalness: 0.08,
      }),
      slat: new THREE.MeshStandardMaterial({
        color: theme.slat,
        roughness: 0.78,
        metalness: 0.14,
      }),
      floor: new THREE.MeshStandardMaterial({
        color: theme.floor,
        roughness: 0.86,
        metalness: 0.08,
      }),
      riser: new THREE.MeshStandardMaterial({
        color: theme.riser,
        roughness: 0.88,
        metalness: 0.06,
      }),
      ceiling: new THREE.MeshStandardMaterial({
        color: theme.ceiling,
        roughness: 0.94,
        metalness: 0.04,
      }),
      strip: new THREE.MeshStandardMaterial({
        color: theme.aisleStrip,
        emissive: theme.aisleStrip,
        emissiveIntensity: 0.9,
        toneMapped: false,
      }),
      cove: new THREE.MeshStandardMaterial({
        color: theme.coveLight,
        emissive: theme.coveLight,
        emissiveIntensity: 0.75,
        toneMapped: false,
      }),
      sconce: new THREE.MeshStandardMaterial({
        color: theme.sconceGlow,
        emissive: theme.sconceGlow,
        emissiveIntensity: 0.8,
        toneMapped: false,
      }),
      proscenium: new THREE.MeshStandardMaterial({
        color: theme.proscenium,
        roughness: 0.34,
        metalness: 0.28,
      }),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  // Reusable color targets so useFrame never allocates
  const targets = useMemo(
    () => ({
      bg: new THREE.Color(theme.background),
      fog: new THREE.Color(theme.fogColor),
      wall: new THREE.Color(theme.wall),
      slat: new THREE.Color(theme.slat),
      floor: new THREE.Color(theme.floor),
      riser: new THREE.Color(theme.riser),
      ceiling: new THREE.Color(theme.ceiling),
      strip: new THREE.Color(theme.aisleStrip),
      cove: new THREE.Color(theme.coveLight),
      sconce: new THREE.Color(theme.sconceGlow),
      proscenium: new THREE.Color(theme.proscenium),
      ambient: new THREE.Color(theme.ambientColor),
      hemiSky: new THREE.Color(theme.hemiSky),
      hemiGround: new THREE.Color(theme.hemiGround),
      house: new THREE.Color(theme.houseLightColor),
    }),
    // Only allocate once
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // SpotLight target object pointing slightly down & backward into auditorium seating
  const spotTargetLeft = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(-4.5, 1.2, 2.0);
    return o;
  }, []);
  const spotTargetRight = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(4.5, 1.2, 2.0);
    return o;
  }, []);

  useEffect(() => {
    targets.bg.set(theme.background);
    targets.fog.set(theme.fogColor);
    targets.wall.set(theme.wall);
    targets.slat.set(theme.slat);
    targets.floor.set(theme.floor);
    targets.riser.set(theme.riser);
    targets.ceiling.set(theme.ceiling);
    targets.strip.set(theme.aisleStrip);
    targets.cove.set(theme.coveLight);
    targets.sconce.set(theme.sconceGlow);
    targets.proscenium.set(theme.proscenium);
    targets.ambient.set(theme.ambientColor);
    targets.hemiSky.set(theme.hemiSky);
    targets.hemiGround.set(theme.hemiGround);
    targets.house.set(theme.houseLightColor);
  }, [theme, targets]);

  useEffect(() => {
    scene.background = new THREE.Color(theme.background);
    scene.fog = new THREE.FogExp2(theme.fogColor, theme.fogDensity);
    // Keep background/fog updated live in useFrame instead of recreating
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  useFrame((state, rawDelta) => {
    const t = 1 - Math.exp(-Math.min(rawDelta, 0.05) * 4.5);
    const dimmer = THREE.MathUtils.clamp(houseLights, 0, 1);

    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(targets.bg, t);
    }
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(targets.fog, t);
      scene.fog.density = THREE.MathUtils.lerp(
        scene.fog.density,
        theme.fogDensity,
        t
      );
    }

    mats.wall.color.lerp(targets.wall, t);
    mats.slat.color.lerp(targets.slat, t);
    mats.floor.color.lerp(targets.floor, t);
    mats.riser.color.lerp(targets.riser, t);
    mats.ceiling.color.lerp(targets.ceiling, t);
    mats.proscenium.color.lerp(targets.proscenium, t);

    mats.strip.color.lerp(targets.strip, t);
    mats.strip.emissive.lerp(targets.strip, t);
    mats.strip.emissiveIntensity = 0.55 + dimmer * 0.95;

    mats.cove.color.lerp(targets.cove, t);
    mats.cove.emissive.lerp(targets.cove, t);
    mats.cove.emissiveIntensity = 0.3 + dimmer * 1.1;

    mats.sconce.color.lerp(targets.sconce, t);
    mats.sconce.emissive.lerp(targets.sconce, t);
    mats.sconce.emissiveIntensity = 0.15 + dimmer * 1.65;

    // House light dimmer rig (0% dark screening -> 100% intermission)
    if (ambientRef.current) {
      ambientRef.current.color.lerp(targets.ambient, t);
      ambientRef.current.intensity = THREE.MathUtils.lerp(
        ambientRef.current.intensity,
        theme.ambientBaseIntensity * (0.28 + dimmer * 1.55),
        t
      );
    }
    if (hemiRef.current) {
      hemiRef.current.color.lerp(targets.hemiSky, t);
      hemiRef.current.groundColor.lerp(targets.hemiGround, t);
      hemiRef.current.intensity = THREE.MathUtils.lerp(
        hemiRef.current.intensity,
        theme.hemiBaseIntensity * (0.3 + dimmer * 1.4),
        t
      );
    }

    const pointLevel = theme.houseLightMaxIntensity * dimmer * dimmer;
    if (houseLightLeftRef.current) {
      houseLightLeftRef.current.color.lerp(targets.house, t);
      houseLightLeftRef.current.intensity = THREE.MathUtils.lerp(
        houseLightLeftRef.current.intensity,
        pointLevel,
        t
      );
    }
    if (houseLightRightRef.current) {
      houseLightRightRef.current.color.lerp(targets.house, t);
      houseLightRightRef.current.intensity = THREE.MathUtils.lerp(
        houseLightRightRef.current.intensity,
        pointLevel,
        t
      );
    }
    if (houseLightBackRef.current) {
      houseLightBackRef.current.color.lerp(targets.house, t);
      houseLightBackRef.current.intensity = THREE.MathUtils.lerp(
        houseLightBackRef.current.intensity,
        pointLevel * 0.72,
        t
      );
    }

    // Dynamic ambient mood spotlights reflecting live video colors
    const moodPower =
      (16 + moodRef.current.intensity * 32) * THREE.MathUtils.clamp(screenBrightness, 0.35, 2.0);
    if (moodLightLeftRef.current) {
      moodLightLeftRef.current.color.copy(moodRef.current.left);
      moodLightLeftRef.current.intensity = moodPower;
    }
    if (moodLightCenterRef.current) {
      moodLightCenterRef.current.color.copy(moodRef.current.center);
      moodLightCenterRef.current.intensity = moodPower * 1.15;
    }
    if (moodLightRightRef.current) {
      moodLightRightRef.current.color.copy(moodRef.current.right);
      moodLightRightRef.current.intensity = moodPower;
    }
    if (spotLeftRef.current) {
      spotLeftRef.current.color.copy(moodRef.current.left);
      spotLeftRef.current.intensity = moodPower * 1.35;
    }
    if (spotRightRef.current) {
      spotRightRef.current.color.copy(moodRef.current.right);
      spotRightRef.current.intensity = moodPower * 1.35;
    }

    // Subtle breathing projector beam cone when video is actively playing
    if (beamMatRef.current) {
      beamMatRef.current.color.copy(moodRef.current.center);
      const pulse = 0.85 + 0.15 * Math.sin(state.clock.elapsedTime * 3.1);
      const targetOpacity = isPlaying
        ? Math.min(0.11, 0.055 * screenBrightness * pulse * (1 - dimmer * 0.5))
        : 0.015;
      beamMatRef.current.opacity = THREE.MathUtils.lerp(
        beamMatRef.current.opacity,
        targetOpacity,
        t
      );
    }
  });

  const halfW = HALL_DIMENSIONS.width / 2;
  const wallHeight = theme.isOpenAir ? 2.8 : HALL_DIMENSIONS.height;
  const wallCenterY = wallHeight / 2;

  // Compute volumetric projector beam cone transform from booth lens to screen center
  const beamProps = useMemo(() => {
    const start = new THREE.Vector3(...PROJECTOR_POSITION);
    const end = new THREE.Vector3(0, SCREEN_CONFIG.centerY, SCREEN_CONFIG.centerZ + 0.25);
    const dir = end.clone().sub(start);
    const length = dir.length();
    const mid = start.clone().addScaledVector(dir, 0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, -1, 0),
      dir.clone().normalize()
    );
    return {
      position: [mid.x, mid.y, mid.z] as [number, number, number],
      quaternion: quat,
      length,
    };
  }, []);

  // Catenary string light bulb positions for Starlight Rooftop
  const stringLightBulbs = useMemo(() => {
    const bulbs: [number, number, number][] = [];
    const spans = [-4.2, -0.4, 3.4, 7.0];
    for (const z of spans) {
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        const x = THREE.MathUtils.lerp(-halfW + 0.8, halfW - 0.8, u);
        const sag = 1.0 - Math.pow(u * 2 - 1, 2);
        bulbs.push([x, 6.4 - sag * 0.75, z]);
      }
    }
    return bulbs;
  }, [halfW]);

  return (
    <group name="theatre-environment">
      {/* Base Lighting Rig */}
      <ambientLight ref={ambientRef} color={theme.ambientColor} intensity={0.28} />
      <hemisphereLight
        ref={hemiRef}
        color={theme.hemiSky}
        groundColor={theme.hemiGround}
        intensity={0.38}
      />

      {/* Dimmable House Lights */}
      <pointLight
        ref={houseLightLeftRef}
        position={[-6.8, 6.2, 2.2]}
        distance={24}
        decay={2}
      />
      <pointLight
        ref={houseLightRightRef}
        position={[6.8, 6.2, 2.2]}
        distance={24}
        decay={2}
      />
      <pointLight
        ref={houseLightBackRef}
        position={[0, 6.8, 7.8]}
        distance={22}
        decay={2}
      />

      {/* Dynamic Screen-Mood Bounce Lights */}
      <pointLight
        ref={moodLightLeftRef}
        position={[-5.4, 4.4, -6.2]}
        distance={22}
        decay={2}
      />
      <pointLight
        ref={moodLightCenterRef}
        position={[0, 4.8, -5.8]}
        distance={26}
        decay={2}
      />
      <pointLight
        ref={moodLightRightRef}
        position={[5.4, 4.4, -6.2]}
        distance={22}
        decay={2}
      />

      {/* Dynamic Ambient Spotlights sweeping over seating & side walls */}
      <primitive object={spotTargetLeft} />
      <primitive object={spotTargetRight} />
      <spotLight
        ref={spotLeftRef}
        position={[-6.8, 6.8, -8.2]}
        target={spotTargetLeft}
        angle={0.78}
        penumbra={0.92}
        distance={28}
        decay={2}
      />
      <spotLight
        ref={spotRightRef}
        position={[6.8, 6.8, -8.2]}
        target={spotTargetRight}
        angle={0.78}
        penumbra={0.92}
        distance={28}
        decay={2}
      />

      {/* Main Hall Floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, -0.5]}
        receiveShadow
        material={mats.floor}
      >
        <planeGeometry args={[HALL_DIMENSIONS.width + 4, HALL_DIMENSIONS.depth + 4]} />
      </mesh>

      {/* Tiered Seating Risers + Glowing LED Aisle Strips */}
      {ROW_LABELS.map((row, idx) => {
        if (idx === 0) return null;
        const topY = idx * RISER_CONFIG.riserHeight;
        const frontZ =
          RISER_CONFIG.firstRowZ + idx * RISER_CONFIG.rowDepth - RISER_CONFIG.rowDepth * 0.45;
        const depth = HALL_DIMENSIONS.backWallZ - frontZ;
        const centerZ = frontZ + depth / 2;

        return (
          <group key={row}>
            <mesh
              position={[0, topY / 2, centerZ]}
              receiveShadow
              castShadow
              material={mats.riser}
            >
              <boxGeometry args={[RISER_CONFIG.riserWidth, topY, depth]} />
            </mesh>

            {/* Recessed glowing riser edge strip */}
            <mesh position={[0, topY - 0.015, frontZ - 0.01]} material={mats.strip}>
              <boxGeometry args={[RISER_CONFIG.riserWidth - 0.2, 0.032, 0.04]} />
            </mesh>
          </group>
        );
      })}

      {/* Center aisle vertical runner strips flanking the walkway */}
      {[-0.64, 0.64].map((x) => (
        <mesh
          key={`aisle-rail-${x}`}
          position={[x, 0.02, -4.4]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={mats.strip}
        >
          <planeGeometry args={[0.045, 3.6]} />
        </mesh>
      ))}

      {/* Subtle elevated stage apron / proscenium beneath the curved screen */}
      <mesh
        position={[0, HALL_DIMENSIONS.stageTopY / 2, -8.8]}
        receiveShadow
        material={mats.proscenium}
      >
        <boxGeometry args={[HALL_DIMENSIONS.width - 0.8, HALL_DIMENSIONS.stageTopY, 4.2]} />
      </mesh>
      {/* Glowing stage lip */}
      <mesh position={[0, HALL_DIMENSIONS.stageTopY, -6.71]} material={mats.cove}>
        <boxGeometry args={[17.2, 0.045, 0.05]} />
      </mesh>

      {/* Left, Right & Back Auditorium Walls (lower parapet in Starlight Rooftop!) */}
      <mesh position={[-halfW, wallCenterY, -0.5]} receiveShadow material={mats.wall}>
        <boxGeometry args={[0.45, wallHeight, HALL_DIMENSIONS.depth]} />
      </mesh>
      <mesh position={[halfW, wallCenterY, -0.5]} receiveShadow material={mats.wall}>
        <boxGeometry args={[0.45, wallHeight, HALL_DIMENSIONS.depth]} />
      </mesh>
      <mesh position={[0, wallCenterY, HALL_DIMENSIONS.backWallZ]} receiveShadow material={mats.wall}>
        <boxGeometry args={[HALL_DIMENSIONS.width, wallHeight, 0.45]} />
      </mesh>

      {/* Front screen support wall */}
      <mesh position={[0, 4.8, HALL_DIMENSIONS.frontWallZ]} receiveShadow material={mats.wall}>
        <boxGeometry args={[HALL_DIMENSIONS.width, 9.6, 0.5]} />
      </mesh>

      {/* Acoustic Vertical Slats & Glowing Wall Sconces (enclosed themes) */}
      {!theme.isOpenAir &&
        SLAT_Z_POSITIONS.map((z, i) => (
          <group key={`slat-${z}`}>
            <mesh position={[-halfW + 0.34, 4.7, z]} material={mats.slat}>
              <boxGeometry args={[0.24, 9.4, 0.62]} />
            </mesh>
            <mesh position={[halfW - 0.34, 4.7, z]} material={mats.slat}>
              <boxGeometry args={[0.24, 9.4, 0.62]} />
            </mesh>

            {i % 2 === 1 && (
              <>
                <mesh position={[-halfW + 0.5, 4.4, z]} material={mats.sconce}>
                  <boxGeometry args={[0.08, 1.35, 0.14]} />
                </mesh>
                <mesh position={[halfW - 0.5, 4.4, z]} material={mats.sconce}>
                  <boxGeometry args={[0.08, 1.35, 0.14]} />
                </mesh>
              </>
            )}
          </group>
        ))}

      {/* Ceiling Slab + Acoustic Baffle Covings (enclosed themes) */}
      {!theme.isOpenAir && (
        <group>
          <mesh position={[0, HALL_DIMENSIONS.height, -0.5]} material={mats.ceiling}>
            <boxGeometry args={[HALL_DIMENSIONS.width + 0.8, 0.4, HALL_DIMENSIONS.depth]} />
          </mesh>

          {[-5.4, -1.8, 1.8, 5.4].map((z) => (
            <group key={`cove-${z}`}>
              <mesh position={[0, HALL_DIMENSIONS.height - 0.42, z]} material={mats.slat}>
                <boxGeometry args={[14.8, 0.18, 0.72]} />
              </mesh>
              <mesh position={[0, HALL_DIMENSIONS.height - 0.53, z]} material={mats.cove}>
                <boxGeometry args={[13.6, 0.04, 0.12]} />
              </mesh>
            </group>
          ))}

          {/* Rear Projection Booth Window */}
          <mesh position={[0, 6.95, HALL_DIMENSIONS.backWallZ - 0.25]}>
            <boxGeometry args={[2.8, 1.15, 0.1]} />
            <meshStandardMaterial
              color="#111827"
              emissive={theme.coveLight}
              emissiveIntensity={0.38}
              roughness={0.18}
              metalness={0.85}
            />
          </mesh>
        </group>
      )}

      {/* Subtle volumetric projector beam cone */}
      {theme.showProjectorBeam && (
        <mesh
          position={beamProps.position}
          quaternion={beamProps.quaternion}
        >
          <cylinderGeometry args={[0.14, 5.6, beamProps.length, 20, 1, true]} />
          <meshBasicMaterial
            ref={beamMatRef}
            color={theme.defaultSpotColor}
            transparent
            opacity={0.045}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Cyberpunk Neon Special: wall neon edge bars & perspective grid strips */}
      {theme.showNeonGrid && (
        <group name="cyberpunk-neon-accents">
          {[-halfW + 0.28, halfW - 0.28].map((x) => (
            <group key={`neon-rail-${x}`}>
              <mesh position={[x, 2.2, -0.5]}>
                <boxGeometry args={[0.06, 0.06, HALL_DIMENSIONS.depth - 1]} />
                <meshBasicMaterial color="#22d3ee" toneMapped={false} />
              </mesh>
              <mesh position={[x, 6.6, -0.5]}>
                <boxGeometry args={[0.06, 0.06, HALL_DIMENSIONS.depth - 1]} />
                <meshBasicMaterial color="#e879f9" toneMapped={false} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Starlight Rooftop Special: twinkling stars, skyline silhouettes & string lights */}
      {theme.showStars && (
        <Stars
          radius={65}
          depth={45}
          count={2600}
          factor={4.2}
          saturation={0.25}
          fade
          speed={0.45}
        />
      )}

      {theme.showSkyline && (
        <group name="rooftop-skyline">
          {SKYLINE_BUILDINGS.map((b, i) => (
            <group key={`bldg-${i}`} position={[b.x, b.h / 2 - 2, b.z]}>
              <mesh>
                <boxGeometry args={[b.w, b.h, 3.6]} />
                <meshStandardMaterial color="#0b1120" roughness={0.9} metalness={0.2} />
              </mesh>
              {/* Distant warm skyline crown strip */}
              <mesh position={[0, b.h / 2 - 0.3, 1.85]}>
                <planeGeometry args={[b.w * 0.72, 0.14]} />
                <meshBasicMaterial
                  color={i % 2 === 0 ? "#fde68a" : "#7dd3fc"}
                  transparent
                  opacity={0.7}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {theme.showStringLights && (
        <group name="rooftop-string-lights">
          {stringLightBulbs.map((pos, i) => (
            <mesh key={`bulb-${i}`} position={pos}>
              <sphereGeometry args={[0.085, 8, 8]} />
              <meshBasicMaterial color="#fde68a" toneMapped={false} />
            </mesh>
          ))}
        </group>
      )}

      {/* Classic illuminated EXIT sign flanking the front proscenium */}
      <group position={[halfW - 0.35, 3.1, -6.4]}>
        <mesh>
          <boxGeometry args={[0.08, 0.38, 0.85]} />
          <meshStandardMaterial
            color="#064e3b"
            emissive="#10b981"
            emissiveIntensity={0.45 + houseLights * 0.35}
          />
        </mesh>
      </group>
    </group>
  );
}
