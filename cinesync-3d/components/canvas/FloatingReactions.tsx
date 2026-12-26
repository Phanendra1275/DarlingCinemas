"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SEAT_BY_ID } from "@/lib/cinemaLayout";
import { REACTION_EMOJIS } from "@/lib/constants";
import { createEmojiTextureDataUrl } from "@/lib/canvasTextures";
import type { ReactionEmoji, ReactionEvent } from "@/lib/types";

interface FloatingReactionsProps {
  reactions: ReactionEvent[];
}

const LIFETIME_MS = 3400;

interface SingleReactionProps {
  reaction: ReactionEvent;
  texture: THREE.Texture | null;
}

function SingleReaction({ reaction, texture }: SingleReactionProps) {
  const spriteRef = useRef<THREE.Sprite | null>(null);
  const matRef = useRef<THREE.SpriteMaterial | null>(null);

  const seed = useMemo(() => {
    let hash = 0;
    for (let i = 0; i < reaction.id.length; i++) {
      hash = (hash * 31 + reaction.id.charCodeAt(i)) | 0;
    }
    return ((Math.abs(hash) % 100) / 100) * Math.PI * 2;
  }, [reaction.id]);

  const basePosition = useMemo<[number, number, number]>(() => {
    const seat = SEAT_BY_ID.get(reaction.seatId);
    if (!seat) return [0, 2.2, 0];
    return [seat.position[0], seat.position[1] + 1.85, seat.position[2]];
  }, [reaction.seatId]);

  useFrame(() => {
    if (!spriteRef.current || !matRef.current) return;
    const elapsed = Date.now() - reaction.createdAt;
    const t = THREE.MathUtils.clamp(elapsed / LIFETIME_MS, 0, 1);

    // Smooth ease-out climb with organic sine sway
    const rise = 2.85 * (1 - Math.pow(1 - t, 1.8));
    const sway = Math.sin(t * Math.PI * 2.5 + seed) * 0.28;
    spriteRef.current.position.set(
      basePosition[0] + sway,
      basePosition[1] + rise,
      basePosition[2]
    );

    // Elastic pop-in scale, gentle taper at end
    let scale = 0.72;
    if (t < 0.14) {
      scale = THREE.MathUtils.lerp(0.15, 0.92, t / 0.14);
    } else if (t < 0.28) {
      scale = THREE.MathUtils.lerp(0.92, 0.72, (t - 0.14) / 0.14);
    } else {
      scale = THREE.MathUtils.lerp(0.72, 0.88, (t - 0.28) / 0.72);
    }
    spriteRef.current.scale.set(scale, scale, 1);

    // Fade in fast, fade out smoothly over final 35%
    const opacity = t < 0.08 ? t / 0.08 : t > 0.65 ? 1 - (t - 0.65) / 0.35 : 1;
    matRef.current.opacity = Math.max(0, opacity);
  });

  if (!texture) return null;

  return (
    <sprite ref={spriteRef} position={basePosition} scale={[0.72, 0.72, 1]}>
      <spriteMaterial
        ref={matRef}
        map={texture}
        transparent
        depthWrite={false}
        depthTest={false}
      />
    </sprite>
  );
}

export function FloatingReactions({ reactions }: FloatingReactionsProps) {
  // Pre-generate and cache one high-DPI canvas texture per emoji reaction
  const textures = useMemo(() => {
    const map = new Map<ReactionEmoji, THREE.Texture>();
    const loader = new THREE.TextureLoader();

    for (const emoji of REACTION_EMOJIS) {
      const dataUrl = createEmojiTextureDataUrl(emoji);
      if (!dataUrl) continue;
      const tex = loader.load(dataUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      map.set(emoji, tex);
    }
    return map;
  }, []);

  useEffect(() => {
    return () => {
      textures.forEach((t) => t.dispose());
    };
  }, [textures]);

  return (
    <group name="floating-reactions">
      {reactions.map((reaction) => (
        <SingleReaction
          key={reaction.id}
          reaction={reaction}
          texture={textures.get(reaction.emoji) ?? null}
        />
      ))}
    </group>
  );
}
