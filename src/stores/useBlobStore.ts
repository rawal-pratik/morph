import { create } from "zustand";
import type { DesignIntent } from "@/ai/designIntent";

// ---------------------------------------------------------------------------
// BlobConfig — each blob's visual identity. Mutating these at runtime
// updates the scene in real time via ref-based uniform reads in useFrame.
// ---------------------------------------------------------------------------

export type BlobConfig = {
  id: string;
  prompt: string;
  color: string;
  intensity: number;
  frequency: number;
  roughness: number;
  metalness: number;
  speed: number;
  /** Vertex displacement amplitude */
  distortion: number;
  /** Display label */
  label: string;
  /** Display sublabel */
  sublabel: string;
};

export const DEFAULT_CONFIGS: BlobConfig[] = [
  {
    id: "liquid-form",
    prompt: "Glass-like fluid dynamics",
    color: "#4466ff",
    intensity: 1.5,
    frequency: 1.3,
    roughness: 0.1,
    metalness: 0.05,
    speed: 0.3,
    distortion: 0.45,
    label: "Liquid Form",
    sublabel: "Glass-like fluid dynamics",
  },
  {
    id: "soft-matter",
    prompt: "Metallic organic structures",
    color: "#ff4070",
    intensity: 1.2,
    frequency: 1.9,
    roughness: 0.15,
    metalness: 0.8,
    speed: 0.5,
    distortion: 0.35,
    label: "Soft Matter",
    sublabel: "Metallic organic structures",
  },
  {
    id: "elastic-system",
    prompt: "Matte elastic deformation",
    color: "#20ccbb",
    intensity: 1.1,
    frequency: 1.6,
    roughness: 0.7,
    metalness: 0.04,
    speed: 0.2,
    distortion: 0.55,
    label: "Elastic System",
    sublabel: "Matte elastic deformation",
  },
  {
    id: "molten-core",
    prompt: "High-polish metallic flow",
    color: "#ff9030",
    intensity: 1.0,
    frequency: 2.2,
    roughness: 0.06,
    metalness: 0.9,
    speed: 0.55,
    distortion: 0.3,
    label: "Molten Core",
    sublabel: "High-polish metallic flow",
  },
  {
    id: "void-bloom",
    prompt: "Crystalline light diffusion",
    color: "#9040ff",
    intensity: 1.3,
    frequency: 1.2,
    roughness: 0.25,
    metalness: 0.1,
    speed: 0.15,
    distortion: 0.5,
    label: "Void Bloom",
    sublabel: "Crystalline light diffusion",
  },
  {
    id: "plasma-shell",
    prompt: "Semi-metallic resonance",
    color: "#ff2090",
    intensity: 1.15,
    frequency: 1.7,
    roughness: 0.5,
    metalness: 0.35,
    speed: 0.38,
    distortion: 0.4,
    label: "Plasma Shell",
    sublabel: "Semi-metallic resonance",
  },
];

// ---------------------------------------------------------------------------
// Gallery state — camera position, active index, drag tracking, configs
// ---------------------------------------------------------------------------

export const BLOB_SPACING = 5;

/** Per-blob explanation keyed by blob index */
export type BlobExplanation = Record<string, string>;

export interface GalleryState {
  configs: BlobConfig[];
  /** Explanations per blob index — each is a key→description map */
  explanations: Record<number, BlobExplanation>;
  /** Last resolved base intent — used for iterative refinement */
  lastIntent: DesignIntent | null;
  activeIndex: number;
  cameraTargetX: number;
  cameraX: number;
  isDragging: boolean;
  velocity: number;
}

// Derived constants — recomputed when configs change
export function getBlobCount(state: GalleryState) {
  return state.configs.length;
}
export function getBlobPositions(state: GalleryState) {
  return state.configs.map((_, i) => i * BLOB_SPACING);
}

interface GalleryStore extends GalleryState {
  setActive: (index: number) => void;
  setCameraTarget: (x: number) => void;
  setCameraX: (x: number) => void;
  setDragging: (v: boolean) => void;
  setVelocity: (v: number) => void;
  snapToNearest: () => void;
  updateConfig: (index: number, partial: Partial<BlobConfig>) => void;
  setConfigs: (configs: BlobConfig[]) => void;
  setLastIntent: (intent: DesignIntent | null) => void;
  setExplanations: (explanations: Record<number, BlobExplanation>) => void;
  setExplanation: (index: number, explanation: BlobExplanation) => void;
}

export const useGalleryStore = create<GalleryStore>((set, get) => ({
  configs: DEFAULT_CONFIGS,
  explanations: {},
  lastIntent: null,
  activeIndex: 0,
  cameraTargetX: 0,
  cameraX: 0,
  isDragging: false,
  velocity: 0,

  setActive: (index) => set({ activeIndex: index }),

  setCameraTarget: (x) => {
    const { configs } = get();
    const maxX = (configs.length - 1) * BLOB_SPACING;
    const clamped = Math.max(0, Math.min(maxX, x));
    set({ cameraTargetX: clamped });
  },

  setCameraX: (x) => set({ cameraX: x }),

  setDragging: (v) => set({ isDragging: v }),
  setVelocity: (v) => set({ velocity: v }),

  snapToNearest: () => {
    const { cameraTargetX, velocity, configs } = get();
    const count = configs.length;
    const projected = cameraTargetX + velocity * 8;
    let closest = 0;
    let minDist = Infinity;
    for (let i = 0; i < count; i++) {
      const dist = Math.abs(i * BLOB_SPACING - projected);
      if (dist < minDist) {
        minDist = dist;
        closest = i;
      }
    }
    set({
      activeIndex: closest,
      cameraTargetX: closest * BLOB_SPACING,
      velocity: 0,
    });
  },

  updateConfig: (index, partial) => {
    const configs = [...get().configs];
    configs[index] = { ...configs[index], ...partial };
    set({ configs });
  },

  setConfigs: (configs) => set({ configs, explanations: {} }),

  setLastIntent: (intent) => set({ lastIntent: intent }),

  setExplanations: (explanations) => set({ explanations }),

  setExplanation: (index, explanation) => {
    const explanations = { ...get().explanations, [index]: explanation };
    set({ explanations });
  },
}));
