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
import { useGalleryStore, BLOB_POSITIONS } from "@/stores/useBlobStore";

import "./BlobMaterial";

// Shared geometry — reused by all blobs
const sharedGeometry = new IcosahedronGeometry(1, 5);
sharedGeometry.computeBoundingSphere();

// ---------------------------------------------------------------------------
// Per-blob configuration — each entry defines visual identity
// ---------------------------------------------------------------------------

export interface BlobConfig {
  color: string;
  distortion: number;
  frequency: number;
  speed: number;
  roughness: number;
  metalness: number;
  lightIntensity: number;
  label: string;
  sublabel: string;
}

export const BLOB_CONFIGS: BlobConfig[] = [
  {
    color: "#4466ff",
    distortion: 0.45,
    frequency: 1.3,
    speed: 0.3,
    roughness: 0.1,
    metalness: 0.05,
    lightIntensity: 1.5,
    label: "Liquid Form",
    sublabel: "Glass-like fluid dynamics",
  },
  {
    color: "#ff4070",
    distortion: 0.35,
    frequency: 1.9,
    speed: 0.5,
    roughness: 0.15,
    metalness: 0.8,
    lightIntensity: 1.2,
    label: "Soft Matter",
    sublabel: "Metallic organic structures",
  },
  {
    color: "#20ccbb",
    distortion: 0.55,
    frequency: 1.6,
    speed: 0.2,
    roughness: 0.7,
    metalness: 0.04,
    lightIntensity: 1.1,
    label: "Elastic System",
    sublabel: "Matte elastic deformation",
  },
  {
    color: "#ff9030",
    distortion: 0.3,
    frequency: 2.2,
    speed: 0.55,
    roughness: 0.06,
    metalness: 0.9,
    lightIntensity: 1.0,
    label: "Molten Core",
    sublabel: "High-polish metallic flow",
  },
  {
    color: "#9040ff",
    distortion: 0.5,
    frequency: 1.2,
    speed: 0.15,
    roughness: 0.25,
    metalness: 0.1,
    lightIntensity: 1.3,
    label: "Void Bloom",
    sublabel: "Crystalline light diffusion",
  },
  {
    color: "#ff2090",
    distortion: 0.4,
    frequency: 1.7,
    speed: 0.38,
    roughness: 0.5,
    metalness: 0.35,
    lightIntensity: 1.15,
    label: "Plasma Shell",
    sublabel: "Semi-metallic resonance",
  },
];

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

  const config = BLOB_CONFIGS[index];
  const parsedColor = useMemo(() => new Color(config.color), [config.color]);
  const dimmedColor = useMemo(
    () => new Color(config.color).multiplyScalar(0.3),
    [config.color]
  );

  const phase = index * 2.39996;
  const posX = BLOB_POSITIONS[index];

  // Scratch color for lerping
  const currentColor = useRef(new Color(config.color));

  useFrame(({ clock }, delta) => {
    if (!matRef.current || !meshRef.current) return;

    const u = matRef.current.uniforms;
    const t = clock.getElapsedTime();
    const lf = 1 - Math.exp(-3.0 * delta);

    const { activeIndex } = useGalleryStore.getState();
    const isActive = activeIndex === index;

    // --- Scale ---
    const targetScale = isActive ? SCALE_ACTIVE : SCALE_INACTIVE;
    meshRef.current.scale.setScalar(
      MathUtils.lerp(meshRef.current.scale.x, targetScale, lf)
    );

    // --- Uniforms ---
    u.uTime.value = t;

    const distTarget = isActive
      ? config.distortion
      : config.distortion * DISTORTION_INACTIVE_MULT;
    u.uDistortion.value = MathUtils.lerp(u.uDistortion.value, distTarget, lf);

    const speedTarget = isActive
      ? config.speed
      : config.speed * SPEED_INACTIVE_MULT;
    u.uSpeed.value = MathUtils.lerp(u.uSpeed.value, speedTarget, lf);

    u.uFrequency.value = config.frequency;
    u.uRoughness.value = config.roughness;
    u.uMetalness.value = config.metalness;

    const lightTarget = isActive
      ? config.lightIntensity
      : config.lightIntensity * LIGHT_INACTIVE_MULT;
    u.uLightIntensity.value = MathUtils.lerp(
      u.uLightIntensity.value,
      lightTarget,
      lf
    );

    // Color: bright when active, dimmed when inactive
    const targetCol = isActive ? parsedColor : dimmedColor;
    currentColor.current.lerp(targetCol, lf);
    (u.uColor.value as Color).copy(currentColor.current);

    // --- Idle motion ---
    meshRef.current.position.y = Math.sin(t * 0.45 + phase) * 0.08;
    meshRef.current.rotation.y = Math.sin(t * 0.18 + phase) * 0.3;
    meshRef.current.rotation.x = Math.cos(t * 0.12 + phase * 0.7) * 0.15;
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
