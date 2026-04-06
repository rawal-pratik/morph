// ---------------------------------------------------------------------------
// localIntentResolver — keyword-based DesignIntent extraction that works
// offline without an LLM. Scans the prompt for known keywords and maps
// them to enum values. Deterministic: same prompt → same output.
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
import { DEFAULT_INTENT, MATERIALS, MOODS, MOTIONS, SURFACES, COLOR_SCHEMES, DENSITIES, SCALES } from "./designIntent";

// ---------------------------------------------------------------------------
// Keyword tables — each enum value has associated trigger words
// ---------------------------------------------------------------------------

const MATERIAL_KEYWORDS: Record<Material, string[]> = {
  metal:   ["metal", "steel", "iron", "chrome", "titanium", "aluminum", "silver", "gold", "copper", "bronze", "metallic", "shiny"],
  glass:   ["glass", "transparent", "clear", "see-through", "translucent", "window", "ice", "frozen"],
  liquid:  ["liquid", "water", "fluid", "wet", "ocean", "sea", "rain", "drip", "splash", "aqua", "mercury", "oil"],
  rubber:  ["rubber", "matte", "soft", "bounce", "elastic", "silicone", "clay", "foam", "squishy", "dough"],
  crystal: ["crystal", "gem", "diamond", "prism", "jewel", "quartz", "facet", "prismatic", "sparkle"],
  ceramic: ["ceramic", "porcelain", "pottery", "stone", "marble", "concrete", "chalk", "muted"],
};

const MOOD_KEYWORDS: Record<Mood, string[]> = {
  calm:       ["calm", "peaceful", "serene", "quiet", "gentle", "soft", "zen", "tranquil", "still", "relaxed", "soothing"],
  aggressive: ["aggressive", "angry", "fierce", "violent", "intense", "rage", "fury", "sharp", "harsh", "brutal", "wild"],
  energetic:  ["energetic", "lively", "vibrant", "dynamic", "active", "electric", "hyper", "power", "strong", "bold"],
  mysterious: ["mysterious", "dark", "shadow", "enigma", "noir", "cryptic", "hidden", "deep", "occult", "void", "unknown"],
  playful:    ["playful", "fun", "happy", "joy", "cute", "silly", "bouncy", "whimsical", "cheerful", "bubbly", "light"],
  elegant:    ["elegant", "refined", "luxury", "premium", "classy", "sophisticated", "graceful", "sleek", "minimal", "clean"],
};

const MOTION_KEYWORDS: Record<Motion, string[]> = {
  still:   ["still", "static", "frozen", "motionless", "fixed", "solid", "stable", "stationary"],
  slow:    ["slow", "gentle", "drift", "lazy", "gradual", "ease", "subtle", "smooth"],
  dynamic: ["dynamic", "moving", "flow", "wave", "motion", "active", "animate", "alive"],
  chaotic: ["chaotic", "chaos", "wild", "crazy", "turbulent", "storm", "erratic", "glitch", "noise", "random"],
  pulsing: ["pulse", "pulsing", "throb", "heartbeat", "beat", "rhythm", "breathe", "breathing", "expand"],
  flowing: ["flowing", "stream", "river", "current", "pour", "cascade", "silk", "ribbon", "wind"],
};

const SURFACE_KEYWORDS: Record<Surface, string[]> = {
  smooth:  ["smooth", "flat", "polished", "sleek", "gloss", "mirror", "clean", "even"],
  rough:   ["rough", "texture", "grit", "sand", "coarse", "raw", "uneven", "grainy"],
  spiky:   ["spiky", "spike", "thorn", "sharp", "jagged", "pointy", "prickly", "needle", "barb"],
  bumpy:   ["bumpy", "bump", "lumpy", "knobby", "dimpled", "pebble", "wart", "nodule"],
  faceted: ["faceted", "geometric", "polygon", "angular", "crystal", "low-poly", "edge", "cut"],
  organic: ["organic", "natural", "blob", "amoeba", "biological", "coral", "cellular", "living", "morph"],
};

const COLOR_KEYWORDS: Record<ColorScheme, string[]> = {
  warm:       ["warm", "fire", "flame", "red", "orange", "yellow", "sunset", "hot", "magma", "lava", "ember", "amber"],
  cool:       ["cool", "blue", "cyan", "cold", "ice", "arctic", "frost", "winter", "ocean", "sky", "aqua", "teal"],
  monochrome: ["monochrome", "black", "white", "gray", "grey", "grayscale", "neutral", "bw", "silver"],
  neon:       ["neon", "glow", "fluorescent", "bright", "vivid", "electric", "laser", "synthwave", "cyber", "punk", "green", "lime"],
  pastel:     ["pastel", "soft", "pink", "lavender", "peach", "mint", "baby", "light", "delicate", "rose", "blush"],
  dark:       ["dark", "shadow", "night", "midnight", "void", "abyss", "deep", "purple", "indigo", "obsidian"],
};

const DENSITY_KEYWORDS: Record<Density, string[]> = {
  sparse:   ["sparse", "minimal", "simple", "clean", "few", "bare", "empty", "subtle"],
  balanced: ["balanced", "medium", "moderate", "normal", "default", "standard", "even"],
  dense:    ["dense", "complex", "detailed", "intricate", "rich", "heavy", "thick", "full", "busy"],
};

const SCALE_KEYWORDS: Record<Scale, string[]> = {
  tiny:    ["tiny", "miniature", "micro", "small", "little", "nano", "dot", "particle"],
  small:   ["small", "compact", "petite", "modest"],
  medium:  ["medium", "moderate", "average", "normal", "regular"],
  large:   ["large", "big", "grand", "wide", "expansive", "broad"],
  massive: ["massive", "huge", "giant", "enormous", "colossal", "vast", "monumental", "epic"],
};

// ---------------------------------------------------------------------------
// Resolver
// ---------------------------------------------------------------------------

function matchBest<T extends string>(
  prompt: string,
  keywords: Record<T, string[]>,
  fallback: T
): T {
  const lower = prompt.toLowerCase();
  let bestMatch: T = fallback;
  let bestScore = 0;

  for (const [value, words] of Object.entries(keywords) as [T, string[]][]) {
    let score = 0;
    for (const word of words) {
      if (lower.includes(word)) {
        // Longer keyword matches are worth more
        score += word.length;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatch = value;
    }
  }

  return bestMatch;
}

export function resolveIntentLocally(prompt: string): DesignIntent {
  return {
    material:    matchBest(prompt, MATERIAL_KEYWORDS, DEFAULT_INTENT.material),
    mood:        matchBest(prompt, MOOD_KEYWORDS, DEFAULT_INTENT.mood),
    motion:      matchBest(prompt, MOTION_KEYWORDS, DEFAULT_INTENT.motion),
    surface:     matchBest(prompt, SURFACE_KEYWORDS, DEFAULT_INTENT.surface),
    colorScheme: matchBest(prompt, COLOR_KEYWORDS, DEFAULT_INTENT.colorScheme),
    density:     matchBest(prompt, DENSITY_KEYWORDS, DEFAULT_INTENT.density),
    scale:       matchBest(prompt, SCALE_KEYWORDS, DEFAULT_INTENT.scale),
  };
}
