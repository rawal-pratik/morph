"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils } from "three";
import {
  useGalleryStore,
  BLOB_SPACING,
} from "@/stores/useBlobStore";

// ---------------------------------------------------------------------------
// CameraController — horizontal movement, inertia, snap-to-blob
// ---------------------------------------------------------------------------
// Reads gallery store every frame (non-reactive via getState).
// Lerps camera.position.x toward cameraTargetX for smooth motion.
// Also applies a subtle Y parallax based on pointer position.
// ---------------------------------------------------------------------------

// Drag sensitivity: pixels of pointer movement → world units
const DRAG_SENSITIVITY = 0.012;
// Inertia friction — how fast velocity decays per frame
const FRICTION = 0.92;
// Camera lerp speed toward target
const CAMERA_LERP = 4.5;
// How long (seconds) after drag ends before we snap
const SNAP_DELAY = 0.15;

export default function CameraController() {
  const { camera, gl } = useThree();

  const prevPointerX = useRef(0);
  const dragActive = useRef(false);
  const lastDragTime = useRef(0);
  const snapped = useRef(true);

  // Attach pointer listeners to the canvas DOM element
  const domElement = gl.domElement;

  useFrame(({ pointer, clock }) => {
    const store = useGalleryStore.getState();
    const t = clock.getElapsedTime();

    // --- Handle inertia when not dragging ---
    if (!store.isDragging && Math.abs(store.velocity) > 0.001) {
      const newVel = store.velocity * FRICTION;
      const newTarget = store.cameraTargetX + newVel;
      store.setCameraTarget(newTarget);
      store.setVelocity(newVel);
      snapped.current = false;
    }

    // --- Snap after inertia settles ---
    if (
      !store.isDragging &&
      !snapped.current &&
      Math.abs(store.velocity) < 0.08 &&
      t - lastDragTime.current > SNAP_DELAY
    ) {
      store.snapToNearest();
      snapped.current = true;
    }

    // --- Update activeIndex based on proximity ---
    if (!snapped.current || store.isDragging) {
      const count = store.configs.length;
      let closest = 0;
      let minDist = Infinity;
      for (let i = 0; i < count; i++) {
        const dist = Math.abs(i * BLOB_SPACING - store.cameraTargetX);
        if (dist < minDist) {
          minDist = dist;
          closest = i;
        }
      }
      if (closest !== store.activeIndex) {
        store.setActive(closest);
      }
    }

    // --- Smooth camera position ---
    camera.position.x = MathUtils.lerp(
      camera.position.x,
      store.cameraTargetX,
      1 - Math.exp(-CAMERA_LERP * (1 / 60))
    );

    // Expose actual interpolated camera X for UI overlays
    store.setCameraX(camera.position.x);

    // Subtle vertical parallax from pointer
    camera.position.y = MathUtils.lerp(
      camera.position.y,
      0.15 + pointer.y * -0.15,
      0.03
    );
  });

  // --- Pointer event handlers (attached once, no re-renders) ---
  // Using useRef to avoid re-attaching on every frame
  const handlersAttached = useRef(false);
  if (!handlersAttached.current) {
    handlersAttached.current = true;

    const onPointerDown = (e: PointerEvent) => {
      dragActive.current = true;
      prevPointerX.current = e.clientX;
      useGalleryStore.getState().setDragging(true);
      snapped.current = false;
      domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragActive.current) return;
      const dx = e.clientX - prevPointerX.current;
      prevPointerX.current = e.clientX;

      const store = useGalleryStore.getState();
      const worldDx = -dx * DRAG_SENSITIVITY;
      store.setCameraTarget(store.cameraTargetX + worldDx);
      store.setVelocity(worldDx);
    };

    const onPointerUp = () => {
      dragActive.current = false;
      lastDragTime.current = performance.now() / 1000;
      useGalleryStore.getState().setDragging(false);
    };

    const onWheel = (e: WheelEvent) => {
      const store = useGalleryStore.getState();
      const dx = (e.deltaY || e.deltaX) * 0.004;
      store.setCameraTarget(store.cameraTargetX + dx);
      store.setVelocity(dx);
      snapped.current = false;
      lastDragTime.current = performance.now() / 1000;
    };

    domElement.addEventListener("pointerdown", onPointerDown);
    domElement.addEventListener("pointermove", onPointerMove);
    domElement.addEventListener("pointerup", onPointerUp);
    domElement.addEventListener("pointercancel", onPointerUp);
    domElement.addEventListener("wheel", onWheel, { passive: true });
  }

  return null;
}
