// ---------------------------------------------------------------------------
// styleSystem — generates a cohesive set of BlobConfigs from a single prompt.
//
// Flow:
//   1. Resolve a base DesignIntent from the prompt
//   2. Generate N variations by walking along enum "neighbor" rings
//   3. Convert each variation to BlobConfig via the mapping engine
//
// Every output is deterministic: same prompt + same count = same configs.
// Variations share core identity (material, mood, colorScheme) and diverge
// on secondary axes (motion, surface, density, scale) to maintain family
// cohesion while adding visual variety.
// ---------------------------------------------------------------------------

import type { DesignIntent, Material, Mood, Motion, Surface, ColorScheme, Density, Scale } from "./designIntent";
import { MATERIALS, MOODS, MOTIONS, SURFACES, COLOR_SCHEMES, DENSITIES, SCALES } from "./designIntent";
import { resolveIntentLocally } from "./localIntentResolver";
import { intentToConfig, intentToColorPalette } from "./intentToConfig";
import type { BlobConfig } from "@/stores/useBlobStore";

// ---------------------------------------------------------------------------
// Neighbor rings — enum values arranged by affinity so adjacent entries
// are visually compatible. Walking +1/−1 gives controlled variation.
// ---------------------------------------------------------------------------

const MOTION_RING: Motion[]       = ["still", "slow", "flowing", "pulsing", "dynamic", "chaotic"];
const SURFACE_RING: Surface[]     = ["smooth", "organic", "bumpy", "faceted", "rough", "spiky"];
const DENSITY_RING: Density[]     = ["sparse", "balanced", "dense"];
const SCALE_RING: Scale[]         = ["tiny", "small", "medium", "large", "massive"];
const MOOD_RING: Mood[]           = ["calm", "elegant", "mysterious", "playful", "energetic", "aggressive"];
const MATERIAL_RING: Material[]   = ["glass", "crystal", "liquid", "ceramic", "rubber", "metal"];
const COLOR_RING: ColorScheme[]   = ["cool", "pastel", "monochrome", "warm", "neon", "dark"];

// ---------------------------------------------------------------------------
// Variation recipe — defines which axes vary and how much per blob slot.
// Each slot has deterministic offsets from the base intent.
//
// Core axes (material, mood, colorScheme) stay the same or shift by ±1.
// Secondary axes (motion, surface, density, scale) shift more freely.
// ---------------------------------------------------------------------------

interface VariationSlot {
  label: string;
  /** Offsets into the neighbor rings. 0 = same as base. */
  motion: number;
  surface: number;
  density: number;
  scale: number;
  mood: number;
  material: number;
  colorScheme: number;
}

// Up to 6 slots — deterministic, no randomness
const VARIATION_SLOTS: VariationSlot[] = [
  { label: "Core",        motion: 0,  surface: 0,  density: 0,  scale: 0,  mood: 0,  material: 0, colorScheme: 0 },
  { label: "Companion",   motion: 1,  surface: 1,  density: 0,  scale: 0,  mood: 0,  material: 0, colorScheme: 0 },
  { label: "Contrast",    motion: -1, surface: -1, density: 1,  scale: 1,  mood: 1,  material: 0, colorScheme: 0 },
  { label: "Echo",        motion: 2,  surface: 0,  density: -1, scale: -1, mood: 0,  material: 1, colorScheme: 0 },
  { label: "Drift",       motion: -2, surface: 2,  density: 0,  scale: 2,  mood: -1, material: 0, colorScheme: 1 },
  { label: "Edge",        motion: 3,  surface: -2, density: 1,  scale: -2, mood: 1,  material: -1, colorScheme: -1 },
];

// ---------------------------------------------------------------------------
// Ring walker — step along a ring by offset, wrapping around
// ---------------------------------------------------------------------------

function walk<T>(ring: T[], base: T, offset: number): T {
  const idx = ring.indexOf(base);
  if (idx === -1) return base;
  const len = ring.length;
  return ring[((idx + offset) % len + len) % len];
}

// ---------------------------------------------------------------------------
// Vary a base intent by a slot recipe
// ---------------------------------------------------------------------------

function applyVariation(base: DesignIntent, slot: VariationSlot): DesignIntent {
  return {
    material:    walk(MATERIAL_RING, base.material, slot.material),
    mood:        walk(MOOD_RING, base.mood, slot.mood),
    motion:      walk(MOTION_RING, base.motion, slot.motion),
    surface:     walk(SURFACE_RING, base.surface, slot.surface),
    colorScheme: walk(COLOR_RING, base.colorScheme, slot.colorScheme),
    density:     walk(DENSITY_RING, base.density, slot.density),
    scale:       walk(SCALE_RING, base.scale, slot.scale),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export interface StyleSheet {
  prompt: string;
  baseIntent: DesignIntent;
  variations: DesignIntent[];
  configs: BlobConfig[];
}

/**
 * Generate a full set of blob configs from a single user prompt.
 * @param prompt      — natural-language description
 * @param count       — number of blobs to generate (1–6, default 6)
 * @param baseOverride — optional pre-resolved intent (skips local resolution)
 * @returns StyleSheet with base intent, variations, and ready-to-use configs
 */
export function generateStyleSheet(prompt: string, count: number = 6, baseOverride?: DesignIntent): StyleSheet {
  const clamped = Math.max(1, Math.min(count, VARIATION_SLOTS.length));

  // 1. Resolve base intent from prompt (or use provided override)
  const baseIntent = baseOverride ?? resolveIntentLocally(prompt);

  // 2. Generate variation intents
  const variations: DesignIntent[] = [];
  for (let i = 0; i < clamped; i++) {
    variations.push(applyVariation(baseIntent, VARIATION_SLOTS[i]));
  }

  // 3. Convert each to BlobConfig
  const configs: BlobConfig[] = variations.map((intent, i) => {
    const slot = VARIATION_SLOTS[i];
    const cfg = intentToConfig(intent, prompt);
    // Override label with slot name + base identity
    return {
      ...cfg,
      id: `style-${i}-${baseIntent.material}-${baseIntent.mood}`,
      label: slot.label,
      sublabel: `${intent.mood} ${intent.material} · ${intent.surface}`,
    };
  });

  return { prompt, baseIntent, variations, configs };
}

/**
 * Apply a generated style sheet to the gallery store.
 * Replaces all blob configs — transitions animate smoothly via useFrame lerps.
 */
export function applyStyleSheet(
  sheet: StyleSheet,
  setConfigs: (configs: BlobConfig[]) => void
): void {
  setConfigs(sheet.configs);
}
