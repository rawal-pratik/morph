"use client";

import { memo, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { ACESFilmicToneMapping, SRGBColorSpace } from "three";
import Blob from "./Blob";
import CameraController from "./CameraController";
import BackgroundElements from "./BackgroundElements";
import BackgroundTheme from "./BackgroundTheme";
import PostEffects from "./PostEffects";
import { useGalleryStore } from "@/stores/useBlobStore";

// ---------------------------------------------------------------------------
// Scene contents — horizontal blob line + lighting + background + FX
// ---------------------------------------------------------------------------

function BlobGroup() {
  const configs = useGalleryStore((s) => s.configs);
  return (
    <>
      {configs.map((_, i) => (
        <Blob key={i} index={i} />
      ))}
    </>
  );
}

const SceneContents = memo(function SceneContents() {
  return (
    <>
      {/* Per-blob background color blending */}
      <BackgroundTheme />

      {/* Key light — warm, top-right */}
      <directionalLight position={[5, 5, 5]} intensity={1.6} color="#fff0dd" />

      {/* Fill light — cool, left */}
      <directionalLight position={[-6, 2, -3]} intensity={0.5} color="#b8ccff" />

      {/* Back/rim light — purple edge separation */}
      <directionalLight position={[0, -2, -6]} intensity={0.6} color="#6644cc" />

      {/* Ambient baseline */}
      <ambientLight intensity={0.1} color="#ffffff" />

      {/* Parallax background elements */}
      <BackgroundElements />

      {/* Horizontal blob array — reads configs from store */}
      <BlobGroup />

      {/* Camera horizontal movement + snap */}
      <CameraController />

      {/* Post-processing — bloom + vignette */}
      <PostEffects />
    </>
  );
});

// ---------------------------------------------------------------------------
// Canvas wrapper
// ---------------------------------------------------------------------------

export default function Scene() {
  return (
    <Canvas
      gl={{
        antialias: true,
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
        outputColorSpace: SRGBColorSpace,
        powerPreference: "high-performance",
      }}
      dpr={[1, 2]}
      camera={{ position: [0, 0.15, 5], fov: 38, near: 0.1, far: 100 }}
      style={{ position: "absolute", inset: 0, cursor: "grab" }}
      frameloop="always"
    >
      <color attach="background" args={["#0a0a1a"]} />
      <Suspense fallback={null}>
        <SceneContents />
      </Suspense>
    </Canvas>
  );
}
