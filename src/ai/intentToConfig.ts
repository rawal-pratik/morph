// ---------------------------------------------------------------------------
// intentToConfig — deterministic mapping engine
//
// Architecture:
//   1. Each DesignIntent dimension has its own MapLayer that outputs
//      partial shader parameters with explicit weights.
//   2. Layers are composed via a blending pipeline — each output param
//      is a weighted average of all layers that contribute to it.
//   3. Final values are clamped to safe shader ranges.
//
// To extend: add a new MapLayer or add entries to existing lookup tables.
// No randomness. Same intent always produces the same config.
// ---------------------------------------------------------------------------

import type {
  DesignIntent,
  Material,
  Mood,
  Motion,
  Surface,
  ColorScheme,
  Density,
  Scale,
} from "./designIntent";
import type { BlobConfig } from "@/stores/useBlobStore";

// ---------------------------------------------------------------------------
// Layer output — a partial set of numeric shader params, each with a weight
// that controls its influence during blending.
// ---------------------------------------------------------------------------

type ShaderParam = "roughness" | "metalness" | "intensity" | "speed" | "distortion" | "frequency";

interface WeightedValue {
  value: number;
  /** Blend weight (0–1). Higher = more influence. */
  weight: number;
}

type LayerOutput = Partial<Record<ShaderParam, WeightedValue>>;

// ---------------------------------------------------------------------------
// Helper — shorthand for creating a weighted value
// ---------------------------------------------------------------------------

function w(value: number, weight: number): WeightedValue {
  return { value, weight };
}

// ---------------------------------------------------------------------------
// MAP LAYERS — each dimension owns specific params
// ---------------------------------------------------------------------------

// Layer 1: Material → roughness, metalness (primary authority)
const MATERIAL_LAYER: Record<Material, LayerOutput> = {
  metal:   { roughness: w(0.05, 1.0), metalness: w(0.95, 1.0) },
  glass:   { roughness: w(0.08, 1.0), metalness: w(0.05, 1.0) },
  liquid:  { roughness: w(0.12, 1.0), metalness: w(0.02, 1.0) },
  rubber:  { roughness: w(0.85, 1.0), metalness: w(0.00, 1.0) },
  crystal: { roughness: w(0.02, 1.0), metalness: w(0.15, 1.0) },
  ceramic: { roughness: w(0.55, 1.0), metalness: w(0.00, 1.0) },
};

// Layer 2: Mood → intensity (primary), speed (secondary influence)
const MOOD_LAYER: Record<Mood, LayerOutput> = {
  calm:       { intensity: w(0.9,  1.0), speed: w(0.15, 0.6) },
  aggressive: { intensity: w(1.6,  1.0), speed: w(0.60, 0.6) },
  energetic:  { intensity: w(1.4,  1.0), speed: w(0.50, 0.6) },
  mysterious: { intensity: w(0.8,  1.0), speed: w(0.20, 0.6) },
  playful:    { intensity: w(1.2,  1.0), speed: w(0.40, 0.6) },
  elegant:    { intensity: w(1.0,  1.0), speed: w(0.25, 0.6) },
};

// Layer 3: Motion → speed (primary), distortion (secondary)
const MOTION_LAYER: Record<Motion, LayerOutput> = {
  still:   { speed: w(0.02, 1.0), distortion: w(0.10, 0.4) },
  slow:    { speed: w(0.15, 1.0), distortion: w(0.25, 0.4) },
  dynamic: { speed: w(0.40, 1.0), distortion: w(0.45, 0.4) },
  chaotic: { speed: w(0.70, 1.0), distortion: w(0.65, 0.4) },
  pulsing: { speed: w(0.35, 1.0), distortion: w(0.35, 0.4) },
  flowing: { speed: w(0.30, 1.0), distortion: w(0.40, 0.4) },
};

// Layer 4: Surface → frequency (primary), distortion (primary)
const SURFACE_LAYER: Record<Surface, LayerOutput> = {
  smooth:  { frequency: w(0.8, 1.0), distortion: w(0.15, 0.8) },
  rough:   { frequency: w(1.8, 1.0), distortion: w(0.40, 0.8) },
  spiky:   { frequency: w(2.5, 1.0), distortion: w(0.60, 0.8) },
  bumpy:   { frequency: w(2.0, 1.0), distortion: w(0.35, 0.8) },
  faceted: { frequency: w(1.4, 1.0), distortion: w(0.30, 0.8) },
  organic: { frequency: w(1.2, 1.0), distortion: w(0.45, 0.8) },
};

// Layer 5: Density → frequency (secondary modifier)
const DENSITY_LAYER: Record<Density, LayerOutput> = {
  sparse:   { frequency: w(0.7, 0.5) },
  balanced: { frequency: w(1.3, 0.5) },
  dense:    { frequency: w(2.2, 0.5) },
};

// Layer 6: Scale → distortion (tertiary modifier)
const SCALE_LAYER: Record<Scale, LayerOutput> = {
  tiny:    { distortion: w(0.10, 0.3) },
  small:   { distortion: w(0.20, 0.3) },
  medium:  { distortion: w(0.35, 0.3) },
  large:   { distortion: w(0.50, 0.3) },
  massive: { distortion: w(0.65, 0.3) },
};

// ---------------------------------------------------------------------------
// COLOR PALETTE — deterministic per-scheme, with accent variants
// ---------------------------------------------------------------------------

interface ColorPalette {
  primary: string;
  accent: string;
}

const COLOR_PALETTES: Record<ColorScheme, ColorPalette> = {
  warm:       { primary: "#ff6030", accent: "#ff9040" },
  cool:       { primary: "#4466ff", accent: "#66aaff" },
  monochrome: { primary: "#aaaacc", accent: "#ccccdd" },
  neon:       { primary: "#00ff88", accent: "#44ffaa" },
  pastel:     { primary: "#c4a0e8", accent: "#e8c4f0" },
  dark:       { primary: "#2a1848", accent: "#4a2868" },
};

// ---------------------------------------------------------------------------
// BLENDING PIPELINE
// ---------------------------------------------------------------------------

function blendLayers(layers: LayerOutput[]): Record<ShaderParam, number> {
  const sums: Record<ShaderParam, number> = {
    roughness: 0, metalness: 0, intensity: 0,
    speed: 0, distortion: 0, frequency: 0,
  };
  const weights: Record<ShaderParam, number> = {
    roughness: 0, metalness: 0, intensity: 0,
    speed: 0, distortion: 0, frequency: 0,
  };

  for (const layer of layers) {
    for (const key of Object.keys(layer) as ShaderParam[]) {
      const entry = layer[key]!;
      sums[key] += entry.value * entry.weight;
      weights[key] += entry.weight;
    }
  }

  const result = { ...sums };
  for (const key of Object.keys(result) as ShaderParam[]) {
    result[key] = weights[key] > 0 ? sums[key] / weights[key] : 0;
  }

  return result;
}

// ---------------------------------------------------------------------------
// OUTPUT RANGES — safe shader bounds per parameter
// ---------------------------------------------------------------------------

const PARAM_RANGES: Record<ShaderParam, [min: number, max: number]> = {
  roughness:  [0.0,  1.0],
  metalness:  [0.0,  1.0],
  intensity:  [0.5,  2.0],
  speed:      [0.02, 0.8],
  distortion: [0.05, 0.7],
  frequency:  [0.5,  3.0],
};

function clampAll(params: Record<ShaderParam, number>): Record<ShaderParam, number> {
  const out = { ...params };
  for (const key of Object.keys(out) as ShaderParam[]) {
    const [min, max] = PARAM_RANGES[key];
    out[key] = Math.min(max, Math.max(min, out[key]));
  }
  return out;
}

// ---------------------------------------------------------------------------
// PUBLIC API
// ---------------------------------------------------------------------------

let idCounter = 0;

/**
 * Convert a validated DesignIntent into a BlobConfig.
 * Deterministic: same intent + prompt always returns the same output.
 */
export function intentToConfig(intent: DesignIntent, prompt: string): BlobConfig {
  // 1. Collect layer outputs from each intent dimension
  const layers: LayerOutput[] = [
    MATERIAL_LAYER[intent.material],
    MOOD_LAYER[intent.mood],
    MOTION_LAYER[intent.motion],
    SURFACE_LAYER[intent.surface],
    DENSITY_LAYER[intent.density],
    SCALE_LAYER[intent.scale],
  ];

  // 2. Blend via weighted average
  const blended = blendLayers(layers);

  // 3. Clamp to safe ranges
  const params = clampAll(blended);

  // 4. Resolve color from scheme
  const palette = COLOR_PALETTES[intent.colorScheme];

  // 5. Build deterministic ID
  const id = `gen-${++idCounter}-${intent.material}-${intent.mood}`;

  // 6. Label
  const label = `${capitalize(intent.mood)} ${capitalize(intent.material)}`;
  const sublabel = prompt.length > 50 ? prompt.slice(0, 47) + "..." : prompt;

  return {
    id,
    prompt,
    color: palette.primary,
    intensity:  params.intensity,
    frequency:  params.frequency,
    roughness:  params.roughness,
    metalness:  params.metalness,
    speed:      params.speed,
    distortion: params.distortion,
    label,
    sublabel,
  };
}

/**
 * Resolve the full color palette for an intent (useful for theming UI).
 */
export function intentToColorPalette(intent: DesignIntent): ColorPalette {
  return COLOR_PALETTES[intent.colorScheme];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
