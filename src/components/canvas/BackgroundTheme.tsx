"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Color } from "three";
import { useGalleryStore, BLOB_POSITIONS, BLOB_SPACING, BLOB_COUNT } from "@/stores/useBlobStore";
import { BLOB_CONFIGS } from "./Blob";

// ---------------------------------------------------------------------------
// BackgroundTheme — smoothly lerps the scene background color based on
// camera position, blending between per-blob tints.
// ---------------------------------------------------------------------------

// Pre-compute dark tinted backgrounds per blob (blob color at ~8% mixed into base)
const BASE = new Color("#0a0a1a");
const BLOB_BG_COLORS = BLOB_CONFIGS.map((cfg) => {
  const c = new Color(cfg.color);
  return new Color().copy(BASE).lerp(c, 0.08);
});

const current = new Color().copy(BASE);
const target = new Color();

export default function BackgroundTheme() {
  const bgRef = useRef<Color>(null);

  useFrame(({ scene }) => {
    const camX = useGalleryStore.getState().cameraX;

    // Find the two nearest blobs and interpolate
    const clampedX = Math.max(0, Math.min(BLOB_POSITIONS[BLOB_COUNT - 1], camX));
    const segment = clampedX / BLOB_SPACING;
    const i = Math.min(Math.floor(segment), BLOB_COUNT - 2);
    const t = segment - i;

    target.copy(BLOB_BG_COLORS[i]).lerp(BLOB_BG_COLORS[i + 1], t);

    // Smooth lerp the current color
    current.lerp(target, 0.06);

    // Apply to scene background (set via <color attach="background">)
    if (scene.background && (scene.background as Color).isColor) {
      (scene.background as Color).copy(current);
    }
  });

  return null;
}
