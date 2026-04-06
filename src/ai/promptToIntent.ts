// ---------------------------------------------------------------------------
// promptToIntent — converts a freeform user prompt into a validated
// DesignIntent using an LLM. Retries with corrections on validation failure.
// ---------------------------------------------------------------------------

import {
  type DesignIntent,
  DEFAULT_INTENT,
  validateDesignIntent,
  MATERIALS,
  MOODS,
  MOTIONS,
  SURFACES,
  COLOR_SCHEMES,
  DENSITIES,
  SCALES,
} from "./designIntent";

// ---------------------------------------------------------------------------
// System prompt — instructs the LLM to output strict JSON only
// ---------------------------------------------------------------------------

const SYSTEM_PROMPT = `You are a design-intent classifier for a generative 3D blob art tool.
Given a user's natural-language prompt, extract a structured DesignIntent as JSON.

Output ONLY valid JSON with these exact fields and allowed values:

- material: ${MATERIALS.join(" | ")}
- mood: ${MOODS.join(" | ")}
- motion: ${MOTIONS.join(" | ")}
- surface: ${SURFACES.join(" | ")}
- colorScheme: ${COLOR_SCHEMES.join(" | ")}
- density: ${DENSITIES.join(" | ")}
- scale: ${SCALES.join(" | ")}

Rules:
1. Output ONLY the JSON object, no markdown, no explanation.
2. Every field must use exactly one of the allowed values listed above.
3. If the prompt is vague, choose the most reasonable default.
4. Never invent new enum values.`;

// ---------------------------------------------------------------------------
// LLM abstraction — pluggable provider interface
// ---------------------------------------------------------------------------

export interface LLMProvider {
  /** Send a chat completion and return the raw text response */
  complete(systemPrompt: string, userPrompt: string): Promise<string>;
}

// ---------------------------------------------------------------------------
// Core function
// ---------------------------------------------------------------------------

const MAX_RETRIES = 2;

export async function promptToIntent(
  prompt: string,
  llm: LLMProvider
): Promise<{ intent: DesignIntent; raw: string }> {
  let lastErrors: string[] = [];

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const userMessage =
      attempt === 0
        ? prompt
        : `${prompt}\n\n[RETRY] The previous response had validation errors:\n${lastErrors.join("\n")}\nPlease fix and return valid JSON.`;

    const raw = await llm.complete(SYSTEM_PROMPT, userMessage);

    // Extract JSON from response (handles markdown code fences)
    const jsonStr = extractJson(raw);
    if (!jsonStr) {
      lastErrors = ["Response did not contain valid JSON"];
      continue;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      lastErrors = [`JSON parse error: ${jsonStr.slice(0, 100)}`];
      continue;
    }

    const result = validateDesignIntent(parsed);
    if (result.valid && result.intent) {
      return { intent: result.intent, raw };
    }

    lastErrors = result.errors;
  }

  // All retries exhausted — return safe default
  return { intent: DEFAULT_INTENT, raw: "" };
}

// ---------------------------------------------------------------------------
// JSON extraction — handles raw JSON or ```json code fences
// ---------------------------------------------------------------------------

function extractJson(text: string): string | null {
  // Try code fence first
  const fenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (fenceMatch) return fenceMatch[1].trim();

  // Try raw JSON object
  const braceMatch = text.match(/\{[\s\S]*\}/);
  if (braceMatch) return braceMatch[0].trim();

  return null;
}
