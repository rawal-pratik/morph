"use client";

import { useFrame } from "@react-three/fiber";
import { Color } from "three";
import { useGalleryStore, BLOB_SPACING } from "@/stores/useBlobStore";

// ---------------------------------------------------------------------------
// BackgroundTheme — smoothly lerps the scene background color based on
// camera position, blending between per-blob tints.
// ---------------------------------------------------------------------------

const BASE = new Color("#0a0a1a");
const current = new Color().copy(BASE);
const target = new Color();
const tmpColor = new Color();

export default function BackgroundTheme() {
  useFrame(({ scene }) => {
    const { cameraX, configs } = useGalleryStore.getState();
    const count = configs.length;
    const maxX = (count - 1) * BLOB_SPACING;

    const clampedX = Math.max(0, Math.min(maxX, cameraX));
    const segment = clampedX / BLOB_SPACING;
    const i = Math.min(Math.floor(segment), Math.max(count - 2, 0));
    const t = segment - i;

    // Build tinted backgrounds on the fly from live config colors
    const c1 = tmpColor.set(configs[i].color);
    const bg1 = new Color().copy(BASE).lerp(c1, 0.08);
    const c2 = configs[i + 1] ? tmpColor.set(configs[i + 1].color) : c1;
    const bg2 = new Color().copy(BASE).lerp(c2, 0.08);

    target.copy(bg1).lerp(bg2, t);
    current.lerp(target, 0.06);

    if (scene.background && (scene.background as Color).isColor) {
      (scene.background as Color).copy(current);
    }
  });

  return null;
}
