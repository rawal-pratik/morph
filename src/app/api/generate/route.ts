import { NextRequest, NextResponse } from "next/server";
import {
  MATERIALS,
  MOODS,
  MOTIONS,
  SURFACES,
  COLOR_SCHEMES,
  DENSITIES,
  SCALES,
  DEFAULT_INTENT,
  validateIntent,
  type DesignIntent,
} from "@/ai/designIntent";

// ---------------------------------------------------------------------------
// POST /api/generate
//
// Accepts { prompt: string, previousIntent?: DesignIntent }.
// Calls OpenRouter (Llama 3 8B) with strict system instruction.
// Returns { intent: DesignIntent, explanation: Record<string, string> }.
// Falls back to DEFAULT_INTENT on any failure.
// ---------------------------------------------------------------------------

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = "qwen/qwen3.6-plus:free";

const SYSTEM_INSTRUCTION = `You are a deterministic design-intent classifier.

Your job: convert a user's natural-language prompt into a structured design intent using ONLY the enums below. Be consistent — similar prompts must produce identical outputs.

Output format (JSON only, no markdown, no extra text, no code fences):

{
  "intent": {
    "material": "${MATERIALS.join(" | ")}",
    "mood": "${MOODS.join(" | ")}",
    "motion": "${MOTIONS.join(" | ")}",
    "surface": "${SURFACES.join(" | ")}",
    "colorScheme": "${COLOR_SCHEMES.join(" | ")}",
    "density": "${DENSITIES.join(" | ")}",
    "scale": "${SCALES.join(" | ")}"
  },
  "explanation": {
    "material": "1-sentence reason",
    "mood": "1-sentence reason",
    "motion": "1-sentence reason",
    "surface": "1-sentence reason",
    "colorScheme": "1-sentence reason",
    "density": "1-sentence reason",
    "scale": "1-sentence reason"
  }
}

Decision rules:
1. Each field must be EXACTLY one of its listed enum values — no synonyms, no variations.
2. Prioritize the most literal interpretation of the prompt.
3. When the prompt is ambiguous, default to: glass / calm / slow / smooth / cool / balanced / medium.
4. Related prompts must converge. "Lava", "magma", "molten rock" all map to the same intent.
5. Mood follows the emotional tone. Aggression, anger, intensity → aggressive. Peace, serenity, zen → calm.

Examples:

Prompt: "molten lava flowing down"
{"intent":{"material":"liquid","mood":"aggressive","motion":"flowing","surface":"organic","colorScheme":"warm","density":"dense","scale":"large"},"explanation":{"material":"Lava is a viscous liquid","mood":"Lava is destructive and intense","motion":"The prompt says flowing","surface":"Lava has irregular organic forms","colorScheme":"Lava glows red/orange — warm palette","density":"Lava is heavy and thick","scale":"Lava flows are large-scale"}}

Prompt: "calm ocean at dawn"
{"intent":{"material":"glass","mood":"calm","motion":"slow","surface":"smooth","colorScheme":"cool","density":"balanced","scale":"large"},"explanation":{"material":"Still water has glass-like reflections","mood":"Dawn ocean evokes tranquility","motion":"Gentle waves move slowly","surface":"Calm water is smooth","colorScheme":"Ocean blues are cool tones","density":"Water has uniform density","scale":"Ocean is vast"}}

Prompt: "chrome robot"
{"intent":{"material":"metal","mood":"elegant","motion":"still","surface":"smooth","colorScheme":"monochrome","density":"dense","scale":"medium"},"explanation":{"material":"Chrome is polished metal","mood":"Robots are precise and refined","motion":"A standing robot is still","surface":"Chrome finish is smooth","colorScheme":"Chrome is monochromatic silver","density":"Metal is dense","scale":"A humanoid robot is medium-scale"}}

Prompt: "neon rave party"
{"intent":{"material":"glass","mood":"energetic","motion":"chaotic","surface":"faceted","colorScheme":"neon","density":"dense","scale":"large"},"explanation":{"material":"Neon lights have a glass-like glow","mood":"Raves are high-energy","motion":"Strobes and movement feel chaotic","surface":"Light refractions create faceted patterns","colorScheme":"Neon is explicitly stated","density":"Packed rave environment","scale":"Large crowd and venue"}}

Prompt: "whisper in fog"
{"intent":{"material":"glass","mood":"mysterious","motion":"slow","surface":"smooth","colorScheme":"pastel","density":"sparse","scale":"small"},"explanation":{"material":"Fog has translucent glass-like quality","mood":"Whispers in fog are mysterious","motion":"Fog drifts slowly","surface":"Fog is smooth and diffuse","colorScheme":"Muted fog tones map to pastel","density":"Fog is thin and sparse","scale":"A whisper is intimate and small"}}

Now classify the user's prompt. Return ONLY the JSON object, no other text.`;

const REFINE_INSTRUCTION = `You are a deterministic design-intent refiner.

You will receive a PREVIOUS INTENT (JSON) and a FOLLOW-UP PROMPT. Apply the requested change to the previous intent. ONLY modify fields the follow-up explicitly or implicitly affects. Keep all other fields UNCHANGED.

Output format (JSON only, no markdown, no extra text, no code fences):

{
  "intent": {
    "material": "${MATERIALS.join(" | ")}",
    "mood": "${MOODS.join(" | ")}",
    "motion": "${MOTIONS.join(" | ")}",
    "surface": "${SURFACES.join(" | ")}",
    "colorScheme": "${COLOR_SCHEMES.join(" | ")}",
    "density": "${DENSITIES.join(" | ")}",
    "scale": "${SCALES.join(" | ")}"
  },
  "explanation": {
    "material": "1-sentence reason (say 'unchanged' if kept)",
    "mood": "1-sentence reason",
    "motion": "1-sentence reason",
    "surface": "1-sentence reason",
    "colorScheme": "1-sentence reason",
    "density": "1-sentence reason",
    "scale": "1-sentence reason"
  }
}

Refinement rules:
1. PRESERVE fields the user did NOT mention. Copy them exactly from the previous intent.
2. Only shift fields that the follow-up prompt directly relates to.
3. "more aggressive" → mood toward aggressive, possibly motion toward chaotic. Do NOT change material, colorScheme, density, scale unless implied.
4. "smoother" → surface toward smooth, possibly motion toward slow. Do NOT change unrelated fields.
5. "bigger" → scale up. "smaller" → scale down. Nothing else changes.
6. If ambiguous, change the minimum number of fields.

Examples:

Previous: {"material":"glass","mood":"calm","motion":"slow","surface":"smooth","colorScheme":"cool","density":"balanced","scale":"medium"}
Follow-up: "make it more aggressive"
Result: mood → aggressive, motion → dynamic. All other fields unchanged.

Previous: {"material":"metal","mood":"aggressive","motion":"chaotic","surface":"rough","colorScheme":"warm","density":"dense","scale":"large"}
Follow-up: "make it smoother and calmer"
Result: mood → calm, motion → slow, surface → smooth. All other fields unchanged.

Return ONLY the JSON object, no other text.`;

type Explanation = Record<string, string>;

const FALLBACK_EXPLANATION: Explanation = {
  material: "Fallback — could not parse AI response",
  mood: "Fallback",
  motion: "Fallback",
  surface: "Fallback",
  colorScheme: "Fallback",
  density: "Fallback",
  scale: "Fallback",
};

// ---------------------------------------------------------------------------
// Extract JSON from potentially messy LLM output
// ---------------------------------------------------------------------------

function extractJson(text: string): string | null {
  const fenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)\n?```/);
  if (fenceMatch) return fenceMatch[1].trim();

  const braceMatch = text.match(/\{[\s\S]*\}/);
  if (braceMatch) return braceMatch[0].trim();

  return null;
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  // 1. Validate API key
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "OPENROUTER_API_KEY not configured" },
      { status: 500 }
    );
  }

  // 2. Parse request body
  let prompt: string;
  let previousIntent: DesignIntent | undefined;
  try {
    const body = await request.json();
    prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (body.previousIntent && typeof body.previousIntent === "object") {
      previousIntent = body.previousIntent;
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  if (!prompt || prompt.length > 500) {
    return NextResponse.json(
      { error: "Prompt must be 1–500 characters" },
      { status: 400 }
    );
  }

  // 3. Call OpenRouter
  const isRefinement = !!previousIntent;
  let intent: DesignIntent = previousIntent ?? DEFAULT_INTENT;
  let explanation: Explanation = FALLBACK_EXPLANATION;

  try {
    const systemMessage = isRefinement ? REFINE_INSTRUCTION : SYSTEM_INSTRUCTION;
    const userMessage = isRefinement
      ? `Previous intent: ${JSON.stringify(previousIntent)}\n\nFollow-up: ${prompt}`
      : prompt;

    const res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.05,
        top_k: 1,
        max_tokens: 512,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemMessage },
          { role: "user", content: userMessage },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenRouter ${res.status}: ${errText}`);
    }

    const data = await res.json();
    const rawText = data.choices?.[0]?.message?.content ?? "";

    // 4. Parse response safely
    const jsonStr = extractJson(rawText) ?? rawText;
    const parsed = JSON.parse(jsonStr);

    // 5. Validate intent — sanitize invalid fields with defaults
    const { intent: validatedIntent, corrections, clean } = validateIntent(
      parsed.intent ?? parsed
    );
    intent = validatedIntent;

    // Extract explanation if present
    if (parsed.explanation && typeof parsed.explanation === "object") {
      explanation = {};
      for (const key of Object.keys(intent)) {
        explanation[key] =
          typeof parsed.explanation[key] === "string"
            ? parsed.explanation[key]
            : "";
      }
    }

    // Attach corrections info to explanation if any fields were fixed
    if (!clean) {
      for (const [field, original] of Object.entries(corrections)) {
        explanation[field] = `[corrected from "${original}"] ${explanation[field] ?? ""}`;
      }
    }
  } catch (err) {
    // OpenRouter call or parse failed — fallback intent is already set
    console.error("[generate] OpenRouter error:", err);
  }

  return NextResponse.json({ intent, explanation });
}
