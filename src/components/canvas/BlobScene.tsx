"use client";

import { memo, Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, OrbitControls, Float } from "@react-three/drei";
import { ACESFilmicToneMapping, SRGBColorSpace } from "three";
import BlobMesh from "./BlobMesh";

const SceneContents = memo(function SceneContents() {
  return (
    <>
      {/* Key light — warm, top-right, dominant shadow caster */}
      <directionalLight
        position={[4, 5, 4]}
        intensity={1.8}
        color="#fff0dd"
      />

      {/* Fill light — cool, left side, softer */}
      <directionalLight
        position={[-5, 1, -3]}
        intensity={0.5}
        color="#b8ccff"
      />

      {/* Back/rim light — creates edge separation against dark bg */}
      <directionalLight
        position={[0, -2, -6]}
        intensity={0.8}
        color="#6644cc"
      />

      {/* Subtle ambient to lift shadows */}
      <ambientLight intensity={0.12} color="#ffffff" />

      {/* HDR environment — drives realistic reflections on the blob */}
      <Environment preset="city" background={false} />

      {/* Float wrapper adds gentle idle bob (amplitude, rotation, speed) */}
      <Float
        speed={1.2}
        rotationIntensity={0.15}
        floatIntensity={0.3}
        floatingRange={[-0.05, 0.05]}
      >
        <BlobMesh />
      </Float>

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={Math.PI / 1.6}
        dampingFactor={0.03}
        enableDamping
        rotateSpeed={0.4}
      />
    </>
  );
});

export default function BlobScene() {
  return (
    <Canvas
      gl={{
        antialias: true,
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1.1,
        outputColorSpace: SRGBColorSpace,
        powerPreference: "high-performance",
      }}
      dpr={[1, 2]}
      camera={{ position: [0, 0.3, 4.8], fov: 35, near: 0.1, far: 100 }}
      style={{ position: "absolute", inset: 0 }}
      frameloop="always"
    >
      <Suspense fallback={null}>
        <SceneContents />
      </Suspense>
    </Canvas>
  );
}
