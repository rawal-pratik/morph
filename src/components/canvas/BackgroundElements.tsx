"use client";

import { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  InstancedMesh,
  Object3D,
  MathUtils,
  Color,
  MeshBasicMaterial,
  RingGeometry,
  CircleGeometry,
  PlaneGeometry,
} from "three";
import { useGalleryStore, BLOB_SPACING, BLOB_COUNT } from "@/stores/useBlobStore";

// ---------------------------------------------------------------------------
// Seeded pseudo-random (deterministic layout across loads)
// ---------------------------------------------------------------------------

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807 + 0) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const TOTAL_SPAN = BLOB_SPACING * (BLOB_COUNT - 1); // 25 world units
const DOT_COUNT = 60;
const RING_COUNT = 14;
const LINE_COUNT = 18;

// Parallax depth layers — lower = further back = slower
const LAYERS = [
  { z: -12, speed: 0.15 },
  { z: -8, speed: 0.3 },
  { z: -5, speed: 0.5 },
] as const;

// ---------------------------------------------------------------------------
// Generate deterministic element positions
// ---------------------------------------------------------------------------

interface Element {
  x: number;
  y: number;
  z: number;
  scale: number;
  parallax: number; // fraction of camera movement applied
  rotSpeed: number; // radians per second
  baseRotation: number;
}

function generateElements(
  count: number,
  seed: number,
  opts: { yRange: number; scaleRange: [number, number]; xPadding: number }
): Element[] {
  const rand = seeded(seed);
  const out: Element[] = [];
  for (let i = 0; i < count; i++) {
    const layer = LAYERS[Math.floor(rand() * LAYERS.length)];
    out.push({
      x: -opts.xPadding + rand() * (TOTAL_SPAN + opts.xPadding * 2),
      y: (rand() - 0.5) * opts.yRange,
      z: layer.z + (rand() - 0.5) * 1.5,
      scale: MathUtils.lerp(opts.scaleRange[0], opts.scaleRange[1], rand()),
      parallax: layer.speed,
      rotSpeed: (rand() - 0.5) * 0.3,
      baseRotation: rand() * Math.PI * 2,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Dots — small circles scattered at varying parallax depths
// ---------------------------------------------------------------------------

function Dots() {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);

  const elements = useMemo(
    () => generateElements(DOT_COUNT, 42, { yRange: 6, scaleRange: [0.02, 0.08], xPadding: 6 }),
    []
  );

  const geo = useMemo(() => new CircleGeometry(1, 8), []);
  const mat = useMemo(() => new MeshBasicMaterial({ color: new Color("#ffffff"), transparent: true, opacity: 0.08, depthWrite: false }), []);

  useFrame(() => {
    if (!ref.current) return;
    const camX = useGalleryStore.getState().cameraX;
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      const offsetX = camX * (1 - el.parallax);
      dummy.position.set(el.x - offsetX, el.y, el.z);
      dummy.scale.setScalar(el.scale);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[geo, mat, DOT_COUNT]} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------
// Rings — hollow circles, slowly rotating
// ---------------------------------------------------------------------------

function Rings() {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);

  const elements = useMemo(
    () => generateElements(RING_COUNT, 137, { yRange: 5, scaleRange: [0.1, 0.4], xPadding: 8 }),
    []
  );

  const geo = useMemo(() => new RingGeometry(0.85, 1, 32), []);
  const mat = useMemo(() => new MeshBasicMaterial({ color: new Color("#ffffff"), transparent: true, opacity: 0.04, depthWrite: false }), []);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const camX = useGalleryStore.getState().cameraX;
    const t = clock.getElapsedTime();
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      const offsetX = camX * (1 - el.parallax);
      dummy.position.set(el.x - offsetX, el.y, el.z);
      dummy.rotation.z = el.baseRotation + t * el.rotSpeed;
      dummy.scale.setScalar(el.scale);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[geo, mat, RING_COUNT]} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------
// Lines — thin horizontal / diagonal dashes
// ---------------------------------------------------------------------------

function Lines() {
  const ref = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);

  const elements = useMemo(
    () => generateElements(LINE_COUNT, 271, { yRange: 5.5, scaleRange: [0.2, 0.7], xPadding: 8 }),
    []
  );

  const geo = useMemo(() => new PlaneGeometry(1, 0.008), []);
  const mat = useMemo(() => new MeshBasicMaterial({ color: new Color("#ffffff"), transparent: true, opacity: 0.05, depthWrite: false }), []);

  useFrame(() => {
    if (!ref.current) return;
    const camX = useGalleryStore.getState().cameraX;
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      const offsetX = camX * (1 - el.parallax);
      dummy.position.set(el.x - offsetX, el.y, el.z);
      dummy.rotation.z = el.baseRotation;
      dummy.scale.set(el.scale, 1, 1);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[geo, mat, LINE_COUNT]} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------
// Composite export
// ---------------------------------------------------------------------------

export default function BackgroundElements() {
  return (
    <group>
      <Dots />
      <Rings />
      <Lines />
    </group>
  );
}
