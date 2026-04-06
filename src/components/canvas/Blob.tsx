"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  IcosahedronGeometry,
  MathUtils,
  type Mesh,
  type ShaderMaterial,
} from "three";
import { useGalleryStore, BLOB_SPACING } from "@/stores/useBlobStore";

import "./BlobMaterial";

// Shared geometry — reused by all blobs
const sharedGeometry = new IcosahedronGeometry(1, 5);
sharedGeometry.computeBoundingSphere();

// ---------------------------------------------------------------------------
// Active vs. inactive visual targets
// ---------------------------------------------------------------------------
const SCALE_ACTIVE = 1.4;
const SCALE_INACTIVE = 0.7;
const DISTORTION_INACTIVE_MULT = 0.35;
const LIGHT_INACTIVE_MULT = 0.45;
const SPEED_INACTIVE_MULT = 0.4;

interface BlobProps {
  index: number;
}

export default function Blob({ index }: BlobProps) {
  const meshRef = useRef<Mesh>(null);
  const matRef = useRef<ShaderMaterial>(null);

  const phase = index * 2.39996;
  const posX = index * BLOB_SPACING;

  // Scratch color for lerping — initialised lazily on first frame
  const currentColor = useRef<Color | null>(null);
  const dimmedColor = useRef(new Color());
  // Smooth local rotation angles — accumulated per-frame, never jump
  const rotY = useRef(0);
  const rotX = useRef(0);
  const bobY = useRef(0);
  // Local animation time — accumulated using current speed so changes never cause jumps
  const localTime = useRef(0);
  // Tracked effective speed — lerped independently, drives time accumulation
  const effectiveSpeed = useRef(0.4);

  useFrame((_, delta) => {
    if (!matRef.current || !meshRef.current) return;

    const state = useGalleryStore.getState();
    const config = state.configs[index];
    if (!config) return;

    // Lazy-init scratch colors from live config
    if (!currentColor.current) {
      currentColor.current = new Color(config.color);
    }

    const u = matRef.current.uniforms;
    const lf = 1 - Math.exp(-3.0 * delta);      // visual props (scale, color, light)
    const lfSlow = 1 - Math.exp(-1.0 * delta);   // motion props (speed, distortion, freq)

    const isActive = state.activeIndex === index;

    // --- Scale ---
    const targetScale = isActive ? SCALE_ACTIVE : SCALE_INACTIVE;
    meshRef.current.scale.setScalar(
      MathUtils.lerp(meshRef.current.scale.x, targetScale, lf)
    );

    // --- Uniforms — all driven by config, nothing hardcoded ---
    // Lerp the effective speed toward target, then accumulate local time.
    // This means speed changes only affect future frames — no surface jump.
    const speedTarget = isActive
      ? config.speed
      : config.speed * SPEED_INACTIVE_MULT;
    effectiveSpeed.current = MathUtils.lerp(effectiveSpeed.current, speedTarget, lfSlow);

    const cDelta = Math.min(delta, 0.1);
    localTime.current += cDelta * effectiveSpeed.current;
    u.uTime.value = localTime.current;
    // Shader computes t = uTime * uSpeed. Since speed is already baked into
    // the accumulated uTime, pin uSpeed to 1.0 so the shader uses it directly.
    u.uSpeed.value = 1.0;

    const distTarget = isActive
      ? config.distortion
      : config.distortion * DISTORTION_INACTIVE_MULT;
    u.uDistortion.value = MathUtils.lerp(u.uDistortion.value, distTarget, lfSlow);

    u.uFrequency.value = MathUtils.lerp(u.uFrequency.value, config.frequency, lfSlow);
    u.uRoughness.value = MathUtils.lerp(u.uRoughness.value, config.roughness, lf);
    u.uMetalness.value = MathUtils.lerp(u.uMetalness.value, config.metalness, lf);

    const lightTarget = isActive
      ? config.intensity
      : config.intensity * LIGHT_INACTIVE_MULT;
    u.uLightIntensity.value = MathUtils.lerp(
      u.uLightIntensity.value,
      lightTarget,
      lf
    );

    // Color: bright when active, dimmed when inactive
    const parsedColor = currentColor.current;
    // Update parsed from config each frame (handles runtime config changes)
    parsedColor.set(config.color);
    dimmedColor.current.copy(parsedColor).multiplyScalar(0.3);

    const targetCol = isActive ? parsedColor : dimmedColor.current;
    const uCol = u.uColor.value as Color;
    uCol.lerp(targetCol, lf);

    // --- Idle motion (accumulated, never jumps) ---
    const clamped = Math.min(delta, 0.1); // guard against large delta spikes
    rotY.current += 0.18 * clamped;
    rotX.current += 0.12 * clamped;
    bobY.current += 0.45 * clamped;
    meshRef.current.position.y = Math.sin(bobY.current + phase) * 0.08;
    meshRef.current.rotation.y = Math.sin(rotY.current + phase) * 0.3;
    meshRef.current.rotation.x = Math.cos(rotX.current + phase * 0.7) * 0.15;
  });

  return (
    <group position={[posX, 0, 0]}>
      <mesh
        ref={meshRef}
        geometry={sharedGeometry}
        frustumCulled={false}
      >
        <blobMaterial ref={matRef} />
      </mesh>
    </group>
  );
}
