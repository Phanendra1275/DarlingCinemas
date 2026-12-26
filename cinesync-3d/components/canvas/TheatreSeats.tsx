"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { SEATS, type SeatSpec } from "@/lib/cinemaLayout";
import type { ThemePalette } from "@/lib/themes";
import type { Participant } from "@/lib/types";

interface TheatreSeatsProps {
  theme: ThemePalette;
  participants: Participant[];
  myId: string | null;
  mySeatId: string | null;
  onSelectSeat: (seatId: string) => void;
  onSeatClickBlocked?: (seatId: string, occupantName: string) => void;
  shouldTreatAsClick: () => boolean;
}

export function TheatreSeats({
  theme,
  participants,
  myId,
  mySeatId,
  onSelectSeat,
  onSeatClickBlocked,
  shouldTreatAsClick,
}: TheatreSeatsProps) {
  const [hoveredSeatId, setHoveredSeatId] = useState<string | null>(null);

  // Shared geometries across all 32 seats to keep GPU memory & draw cost tiny
  const geometries = useMemo(() => {
    const pedestal = new THREE.BoxGeometry(0.46, 0.3, 0.42);
    const cushion = new THREE.BoxGeometry(0.84, 0.2, 0.72);
    const backrest = new THREE.BoxGeometry(0.86, 0.88, 0.2);
    const headrest = new THREE.BoxGeometry(0.76, 0.26, 0.22);
    const armrest = new THREE.BoxGeometry(0.14, 0.12, 0.72);
    const cupRing = new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14);
    const selectRing = new THREE.RingGeometry(0.46, 0.56, 28);
    return { pedestal, cushion, backrest, headrest, armrest, cupRing, selectRing };
  }, []);

  // Shared base materials that smoothly lerp colors on theme switch
  const materials = useMemo(() => {
    return {
      fabric: new THREE.MeshStandardMaterial({
        color: theme.seatFabric,
        roughness: theme.seatRoughness,
        metalness: theme.seatMetalness,
      }),
      fabricHover: new THREE.MeshStandardMaterial({
        color: theme.seatFabricHover,
        roughness: Math.max(0.3, theme.seatRoughness - 0.12),
        metalness: theme.seatMetalness + 0.06,
        emissive: theme.aisleStrip,
        emissiveIntensity: 0.22,
      }),
      fabricMine: new THREE.MeshStandardMaterial({
        color: theme.seatFabricSelected,
        roughness: 0.52,
        metalness: 0.16,
        emissive: theme.seatFabricSelected,
        emissiveIntensity: 0.18,
      }),
      frame: new THREE.MeshStandardMaterial({
        color: theme.seatFrame,
        roughness: 0.6,
        metalness: 0.42,
      }),
      trim: new THREE.MeshStandardMaterial({
        color: theme.seatTrim,
        roughness: 0.36,
        metalness: 0.68,
      }),
      ringHover: new THREE.MeshBasicMaterial({
        color: theme.aisleStrip,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      }),
      ringMine: new THREE.MeshBasicMaterial({
        color: theme.seatFabricSelected,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      }),
    };
    // Initial theme only; live theme updates happen via smooth lerp below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const targetFabricRef = useRef(new THREE.Color(theme.seatFabric));
  const targetHoverRef = useRef(new THREE.Color(theme.seatFabricHover));
  const targetMineRef = useRef(new THREE.Color(theme.seatFabricSelected));
  const targetFrameRef = useRef(new THREE.Color(theme.seatFrame));
  const targetTrimRef = useRef(new THREE.Color(theme.seatTrim));
  const targetStripRef = useRef(new THREE.Color(theme.aisleStrip));

  useEffect(() => {
    targetFabricRef.current.set(theme.seatFabric);
    targetHoverRef.current.set(theme.seatFabricHover);
    targetMineRef.current.set(theme.seatFabricSelected);
    targetFrameRef.current.set(theme.seatFrame);
    targetTrimRef.current.set(theme.seatTrim);
    targetStripRef.current.set(theme.aisleStrip);
  }, [theme]);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((g) => g.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [geometries, materials]);

  useEffect(() => {
    if (!hoveredSeatId) {
      document.body.style.cursor = "auto";
      return;
    }
    const occupiedByOther = participants.some(
      (p) => p.seatId === hoveredSeatId && p.id !== myId
    );
    document.body.style.cursor = occupiedByOther ? "not-allowed" : "pointer";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hoveredSeatId, participants, myId]);

  useFrame((_, rawDelta) => {
    const t = 1 - Math.exp(-Math.min(rawDelta, 0.05) * 5.0);
    materials.fabric.color.lerp(targetFabricRef.current, t);
    materials.fabric.roughness = THREE.MathUtils.lerp(
      materials.fabric.roughness,
      theme.seatRoughness,
      t
    );
    materials.fabric.metalness = THREE.MathUtils.lerp(
      materials.fabric.metalness,
      theme.seatMetalness,
      t
    );

    materials.fabricHover.color.lerp(targetHoverRef.current, t);
    materials.fabricHover.emissive.lerp(targetStripRef.current, t);

    materials.fabricMine.color.lerp(targetMineRef.current, t);
    materials.fabricMine.emissive.lerp(targetMineRef.current, t);

    materials.frame.color.lerp(targetFrameRef.current, t);
    materials.trim.color.lerp(targetTrimRef.current, t);
    materials.ringHover.color.lerp(targetStripRef.current, t);
    materials.ringMine.color.lerp(targetMineRef.current, t);
  });

  const occupantBySeat = useMemo(() => {
    const map = new Map<string, Participant>();
    for (const p of participants) {
      if (p.seatId) map.set(p.seatId, p);
    }
    return map;
  }, [participants]);

  const handleSeatClick = (seat: SeatSpec, event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (!shouldTreatAsClick()) return;
    const occupant = occupantBySeat.get(seat.id);
    if (occupant && occupant.id !== myId) {
      onSeatClickBlocked?.(seat.id, occupant.name);
      return;
    }
    onSelectSeat(seat.id);
  };

  return (
    <group name="theatre-seats">
      {SEATS.map((seat) => {
        const occupant = occupantBySeat.get(seat.id);
        const isMine = seat.id === mySeatId;
        const isOccupiedByOther = Boolean(occupant && occupant.id !== myId);
        const isHovered = hoveredSeatId === seat.id;

        const fabricMat =
          isHovered && !isOccupiedByOther
            ? materials.fabricHover
            : isMine
              ? materials.fabricMine
              : materials.fabric;

        return (
          <group
            key={seat.id}
            position={seat.position}
            rotation={[0, seat.baseYaw, 0]}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoveredSeatId(seat.id);
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              setHoveredSeatId((prev) => (prev === seat.id ? null : prev));
            }}
            onClick={(e) => handleSeatClick(seat, e)}
          >
            {/* Base pedestal */}
            <mesh
              geometry={geometries.pedestal}
              material={materials.frame}
              position={[0, 0.15, 0.04]}
              castShadow
              receiveShadow
            />

            {/* Plush seat cushion */}
            <mesh
              geometry={geometries.cushion}
              material={fabricMat}
              position={[0, 0.36, 0]}
              castShadow
              receiveShadow
            />

            {/* Reclined backrest */}
            <mesh
              geometry={geometries.backrest}
              material={fabricMat}
              position={[0, 0.82, 0.31]}
              rotation={[-0.18, 0, 0]}
              castShadow
              receiveShadow
            />

            {/* Contoured headrest bolster */}
            <mesh
              geometry={geometries.headrest}
              material={fabricMat}
              position={[0, 1.24, 0.38]}
              rotation={[-0.08, 0, 0]}
              castShadow
            />

            {/* Side armrests */}
            <mesh
              geometry={geometries.armrest}
              material={materials.frame}
              position={[-0.48, 0.56, 0.04]}
              castShadow
            />
            <mesh
              geometry={geometries.armrest}
              material={materials.frame}
              position={[0.48, 0.56, 0.04]}
              castShadow
            />

            {/* Metallic piping trim & cup holders */}
            <mesh
              geometry={geometries.cupRing}
              material={materials.trim}
              position={[0.48, 0.63, -0.22]}
            />
            <mesh
              geometry={geometries.cupRing}
              material={materials.trim}
              position={[-0.48, 0.63, -0.22]}
            />

            {/* Subtle illuminated floor ring when hovered or actively selected */}
            {(isHovered || isMine) && (
              <mesh
                geometry={geometries.selectRing}
                material={isHovered && !isOccupiedByOther ? materials.ringHover : materials.ringMine}
                rotation={[-Math.PI / 2, 0, 0]}
                position={[0, 0.02, 0]}
              />
            )}

            {/* Single lightweight tooltip ONLY for the currently hovered seat */}
            {isHovered && (
              <Html
                position={[0, 1.68, 0]}
                center
                distanceFactor={12}
                style={{ pointerEvents: "none" }}
              >
                <div className="whitespace-nowrap rounded-full border border-white/20 bg-neutral-950/90 px-3 py-1 text-xs font-medium text-white shadow-xl backdrop-blur-md">
                  <span className="font-mono text-amber-300">{seat.id}</span>
                  <span className="mx-1.5 text-white/35">·</span>
                  {isMine ? (
                    <span className="text-emerald-300">Your seat</span>
                  ) : isOccupiedByOther && occupant ? (
                    <span className="text-rose-300">{occupant.name}</span>
                  ) : (
                    <span className="text-white/85">Click to sit</span>
                  )}
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}
