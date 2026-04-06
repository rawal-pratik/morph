// ---------------------------------------------------------------------------
// DesignIntent — structured semantic representation of a user's design idea.
// Captures high-level meaning without raw numeric parameters.
// ---------------------------------------------------------------------------

// Strict enum definitions — no freeform strings allowed

export const MATERIALS = ["metal", "glass", "liquid", "rubber", "crystal", "ceramic"] as const;
export type Material = (typeof MATERIALS)[number];

export const MOODS = ["calm", "aggressive", "energetic", "mysterious", "playful", "elegant"] as const;
export type Mood = (typeof MOODS)[number];

export const MOTIONS = ["still", "slow", "dynamic", "chaotic", "pulsing", "flowing"] as const;
export type Motion = (typeof MOTIONS)[number];

export const SURFACES = ["smooth", "rough", "spiky", "bumpy", "faceted", "organic"] as const;
export type Surface = (typeof SURFACES)[number];

export const COLOR_SCHEMES = ["warm", "cool", "monochrome", "neon", "pastel", "dark"] as const;
export type ColorScheme = (typeof COLOR_SCHEMES)[number];

export const DENSITIES = ["sparse", "balanced", "dense"] as const;
export type Density = (typeof DENSITIES)[number];

export const SCALES = ["tiny", "small", "medium", "large", "massive"] as const;
export type Scale = (typeof SCALES)[number];

export interface DesignIntent {
  material: Material;
  mood: Mood;
  motion: Motion;
  surface: Surface;
  colorScheme: ColorScheme;
  density: Density;
  scale: Scale;
}

// ---------------------------------------------------------------------------
// Validation — runtime type-checking for LLM outputs
// ---------------------------------------------------------------------------

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

export interface ValidationResult {
  valid: boolean;
  intent: DesignIntent | null;
  errors: string[];
}

export function validateDesignIntent(raw: unknown): ValidationResult {
  const errors: string[] = [];

  if (typeof raw !== "object" || raw === null) {
    return { valid: false, intent: null, errors: ["Input must be a non-null object"] };
  }

  const obj = raw as Record<string, unknown>;

  const checks: { field: keyof DesignIntent; allowed: readonly string[] }[] = [
    { field: "material", allowed: MATERIALS },
    { field: "mood", allowed: MOODS },
    { field: "motion", allowed: MOTIONS },
    { field: "surface", allowed: SURFACES },
    { field: "colorScheme", allowed: COLOR_SCHEMES },
    { field: "density", allowed: DENSITIES },
    { field: "scale", allowed: SCALES },
  ];

  for (const { field, allowed } of checks) {
    if (!(field in obj)) {
      errors.push(`Missing field: "${field}"`);
    } else if (!isOneOf(obj[field], allowed)) {
      errors.push(
        `Invalid "${field}": got "${String(obj[field])}", expected one of [${allowed.join(", ")}]`
      );
    }
  }

  if (errors.length > 0) {
    return { valid: false, intent: null, errors };
  }

  return {
    valid: true,
    intent: {
      material: obj.material as Material,
      mood: obj.mood as Mood,
      motion: obj.motion as Motion,
      surface: obj.surface as Surface,
      colorScheme: obj.colorScheme as ColorScheme,
      density: obj.density as Density,
      scale: obj.scale as Scale,
    },
    errors: [],
  };
}

// ---------------------------------------------------------------------------
// Default intent — used as fallback when LLM fails
// ---------------------------------------------------------------------------

export const DEFAULT_INTENT: DesignIntent = {
  material: "glass",
  mood: "calm",
  motion: "slow",
  surface: "smooth",
  colorScheme: "cool",
  density: "balanced",
  scale: "medium",
};

// ---------------------------------------------------------------------------
// validateIntent — sanitizing validator that ALWAYS returns a valid intent.
// Invalid or missing fields are replaced with defaults rather than rejected.
// ---------------------------------------------------------------------------

export interface ValidateIntentResult {
  intent: DesignIntent;
  /** Fields that were corrected (field → original invalid value) */
  corrections: Record<string, string>;
  /** True if no corrections were needed */
  clean: boolean;
}

function coerce<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): { value: T; corrected: boolean } {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) {
    return { value: value as T, corrected: false };
  }
  return { value: fallback, corrected: true };
}

export function validateIntent(data: unknown): ValidateIntentResult {
  const corrections: Record<string, string> = {};
  const obj = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;

  function field<T extends string>(
    key: keyof DesignIntent,
    allowed: readonly T[],
    fallback: T
  ): T {
    const result = coerce(obj[key], allowed, fallback);
    if (result.corrected) {
      corrections[key] = String(obj[key] ?? "(missing)");
    }
    return result.value;
  }

  const intent: DesignIntent = {
    material:    field("material", MATERIALS, DEFAULT_INTENT.material),
    mood:        field("mood", MOODS, DEFAULT_INTENT.mood),
    motion:      field("motion", MOTIONS, DEFAULT_INTENT.motion),
    surface:     field("surface", SURFACES, DEFAULT_INTENT.surface),
    colorScheme: field("colorScheme", COLOR_SCHEMES, DEFAULT_INTENT.colorScheme),
    density:     field("density", DENSITIES, DEFAULT_INTENT.density),
    scale:       field("scale", SCALES, DEFAULT_INTENT.scale),
  };

  return {
    intent,
    corrections,
    clean: Object.keys(corrections).length === 0,
  };
}
