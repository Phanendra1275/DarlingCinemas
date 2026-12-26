"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SEAT_BY_ID } from "@/lib/cinemaLayout";
import { drawNameTagCanvas } from "@/lib/canvasTextures";
import type { Participant } from "@/lib/types";

interface AvatarGroupProps {
  participants: Participant[];
  myId: string | null;
  viewMode: "seat" | "overview";
}

interface RemoteAvatarProps {
  participant: Participant;
  isSelf: boolean;
}

function RemoteAvatar({ participant, isSelf }: RemoteAvatarProps) {
  const seat = participant.seatId ? SEAT_BY_ID.get(participant.seatId) : null;
  const rootRef = useRef<THREE.Group | null>(null);
  const headRef = useRef<THREE.Group | null>(null);

  const nameTagTexture = useMemo(() => {
    const label = isSelf ? `${participant.name} (You)` : participant.name;
    const canvas = drawNameTagCanvas(
      label,
      participant.avatarColor,
      participant.isHost
    );
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }, [participant.name, participant.avatarColor, participant.isHost, isSelf]);

  useEffect(() => {
    return () => {
      nameTagTexture.dispose();
    };
  }, [nameTagTexture]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const phase = participant.joinedAt % 10;

    if (rootRef.current) {
      // Subtle organic breathing motion
      rootRef.current.position.y = Math.sin(t * 1.45 + phase) * 0.015;
    }

    if (headRef.current) {
      const targetYaw = isSelf ? 0 : participant.lookYaw * 0.65;
      const targetPitch = isSelf ? 0 : -participant.lookPitch * 0.55;
      headRef.current.rotation.y = THREE.MathUtils.lerp(
        headRef.current.rotation.y,
        targetYaw,
        1 - Math.exp(-delta * 6)
      );
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        targetPitch,
        1 - Math.exp(-delta * 6)
      );
    }
  });

  if (!seat) return null;

  return (
    <group
      position={seat.avatarPosition}
      rotation={[0, seat.baseYaw, 0]}
      name={`avatar-${participant.id}`}
    >
      <group ref={rootRef}>
        {/* Seated thighs / lap */}
        <mesh position={[0, 0.06, -0.2]} castShadow>
          <boxGeometry args={[0.42, 0.16, 0.42]} />
          <meshStandardMaterial color="#1f2430" roughness={0.82} />
        </mesh>

        {/* Torso / jacket colored with chosen avatar swatch */}
        <mesh position={[0, 0.37, 0.06]} castShadow>
          <capsuleGeometry args={[0.2, 0.24, 6, 12]} />
          <meshStandardMaterial
            color={participant.avatarColor}
            roughness={0.55}
            metalness={0.12}
          />
        </mesh>

        {/* Shoulder collar accent */}
        <mesh position={[0, 0.58, 0.04]} castShadow>
          <cylinderGeometry args={[0.14, 0.22, 0.08, 12]} />
          <meshStandardMaterial color="#111827" roughness={0.7} />
        </mesh>

        {/* Articulated head */}
        <group ref={headRef} position={[0, 0.77, 0.04]}>
          {/* Stylized matte head sphere */}
          <mesh castShadow>
            <sphereGeometry args={[0.18, 16, 14]} />
            <meshStandardMaterial color="#f1e4d6" roughness={0.62} />
          </mesh>

          {/* Subtle glowing cinema visor / glasses band facing screen (-Z) */}
          <mesh position={[0, 0.02, -0.155]}>
            <boxGeometry args={[0.22, 0.065, 0.05]} />
            <meshStandardMaterial
              color={participant.avatarColor}
              emissive={participant.avatarColor}
              emissiveIntensity={0.65}
              roughness={0.2}
              metalness={0.6}
            />
          </mesh>

          {/* Sleek low-poly hair cap / beanie */}
          <mesh position={[0, 0.075, 0.025]} rotation={[-0.2, 0, 0]}>
            <sphereGeometry args={[0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
            <meshStandardMaterial color="#171923" roughness={0.78} />
          </mesh>

          {/* Tiny golden host crown indicator */}
          {participant.isHost && (
            <mesh position={[0, 0.26, 0]} rotation={[0, Math.PI / 4, 0]}>
              <octahedronGeometry args={[0.07, 0]} />
              <meshStandardMaterial
                color="#fbbf24"
                emissive="#f59e0b"
                emissiveIntensity={0.9}
                metalness={0.8}
                roughness={0.2}
              />
            </mesh>
          )}
        </group>

        {/* Crisp GPU-efficient floating billboard name tag */}
        <sprite position={[0, 1.38, 0.04]} scale={[1.65, 0.36, 1]}>
          <spriteMaterial
            map={nameTagTexture}
            transparent
            depthWrite={false}
          />
        </sprite>
      </group>
    </group>
  );
}

export function AvatarGroup({ participants, myId, viewMode }: AvatarGroupProps) {
  const visibleParticipants = participants.filter((p) => {
    if (!p.seatId) return false;
    // Hide own avatar in first-person seat POV so camera never clips inside head
    if (p.id === myId && viewMode === "seat") return false;
    return true;
  });

  return (
    <group name="theatre-avatars">
      {visibleParticipants.map((participant) => (
        <RemoteAvatar
          key={participant.id}
          participant={participant}
          isSelf={participant.id === myId}
        />
      ))}
    </group>
  );
}
