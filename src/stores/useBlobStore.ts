import { create } from "zustand";

// ---------------------------------------------------------------------------
// Gallery state — camera position, active index, drag tracking
// ---------------------------------------------------------------------------

export const BLOB_SPACING = 5;
export const BLOB_COUNT = 6;
export const BLOB_POSITIONS = Array.from({ length: BLOB_COUNT }, (_, i) => i * BLOB_SPACING);
// [0, 5, 10, 15, 20, 25]

export interface GalleryState {
  activeIndex: number;
  cameraTargetX: number;
  cameraX: number;
  isDragging: boolean;
  velocity: number;
}

interface GalleryStore extends GalleryState {
  setActive: (index: number) => void;
  setCameraTarget: (x: number) => void;
  setCameraX: (x: number) => void;
  setDragging: (v: boolean) => void;
  setVelocity: (v: number) => void;
  snapToNearest: () => void;
}

export const useGalleryStore = create<GalleryStore>((set, get) => ({
  activeIndex: 0,
  cameraTargetX: 0,
  cameraX: 0,
  isDragging: false,
  velocity: 0,

  setActive: (index) => set({ activeIndex: index }),

  setCameraTarget: (x) => {
    const clamped = Math.max(0, Math.min(BLOB_POSITIONS[BLOB_COUNT - 1], x));
    set({ cameraTargetX: clamped });
  },

  setCameraX: (x) => set({ cameraX: x }),

  setDragging: (v) => set({ isDragging: v }),
  setVelocity: (v) => set({ velocity: v }),

  snapToNearest: () => {
    const { cameraTargetX, velocity } = get();
    // Project forward based on current velocity for momentum-aware snap
    const projected = cameraTargetX + velocity * 8;
    let closest = 0;
    let minDist = Infinity;
    for (let i = 0; i < BLOB_COUNT; i++) {
      const dist = Math.abs(BLOB_POSITIONS[i] - projected);
      if (dist < minDist) {
        minDist = dist;
        closest = i;
      }
    }
    set({
      activeIndex: closest,
      cameraTargetX: BLOB_POSITIONS[closest],
      velocity: 0,
    });
  },
}));
