# Morph

**Type what you imagine - watch a living 3D blob become it.**

Morph is a generative 3D art tool: describe something in plain language ("molten lava flowing down", "chrome robot", "whisper in fog") and an LLM translates that description into a shader-driven blob - its material, mood, motion, surface texture, color, density, and scale - rendered live with real-time GLSL vertex displacement, bloom, and a cinematic vignette. Blobs live in a horizontally-scrolling 3D gallery you drag or scroll through, and every design you generate is saved to a remixable history.

## How it works

1. **Prompt → structured intent** - your text prompt is sent to an LLM (via OpenRouter) with a strict system instruction and few-shot examples, and comes back as a validated `DesignIntent`: one enum value each for material, mood, motion, surface, color scheme, density, and scale - plus a one-sentence explanation for every field
2. **Intent → shader config** - a deterministic, weighted-blending pipeline (no randomness) maps each intent dimension to shader parameters (roughness, metalness, intensity, speed, distortion, frequency). Every dimension contributes to its own params with an explicit weight, so the same intent always produces the exact same blob
3. **Config → render** - a custom GLSL vertex shader displaces the sphere's surface using 2-octave simplex noise (fractional Brownian motion) driven by those parameters, with recomputed normals for correct lighting, plus bloom and vignette post-processing
4. **Refinement** - follow-up prompts ("make it more aggressive", "smoother") are sent back with the previous intent so the LLM only shifts the fields that actually changed, preserving everything else
5. **Offline fallback** - if no LLM is reachable, a keyword-matching local resolver scores the prompt against curated keyword tables per dimension, so the tool still works without an API key

## Features

- **Natural-language blob generation** - describe a material, feeling, or scene; get back a deterministic 3D shader identity
- **Iterative refinement** - chain follow-up prompts onto a previous design without losing unrelated attributes
- **Horizontally-scrollable gallery** - drag or scroll through your blobs with inertia and snap-to-nearest camera behavior; ships with six hand-crafted default blobs
- **Design history & remix** - every generation is saved as a session (prompt, resolved intent, configs, timestamp) that can be replayed or remixed later
- **Live "why" panel** - the LLM's one-sentence justification for each attribute is shown alongside the active blob
- **Graceful degradation** - validation always sanitizes malformed LLM output back to safe defaults rather than failing; a local keyword resolver keeps the tool usable with no API key at all
- **Real-time GLSL shaders** - hand-written vertex/fragment shaders (fractional Brownian motion noise, finite-difference normal recomputation) rather than a pre-built shader library

## Architecture

```
┌───────────────────────────┐   POST /api/generate   ┌───────────────────────────┐
│  Prompt Input / Gallery UI │ ─────────────────────▶ │  Next.js API route         │
│  (React Three Fiber scene) │ ◀───────────────────── │  (OpenRouter, LLM prompt)   │
└──────────────┬────────────┘   {intent, explanation}  └───────────────────────────┘
               │
               ▼
     intentToConfig() - deterministic
     weighted-blend layers per dimension
               │
               ▼
      BlobConfig (color, roughness,
      metalness, distortion, speed...)
               │
               ▼
     Custom GLSL vertex/fragment shaders
     (simplex noise displacement, bloom,
      vignette) - rendered per blob in the
      scrollable gallery
```

## Getting Started

```bash
npm install

# Enables LLM-driven generation; without it, the app falls back to the
# local keyword-based resolver
export OPENROUTER_API_KEY="your-key-here"

npm run dev
# App now running at http://localhost:3000
```

Try prompts like:
- `"molten lava flowing down"`
- `"calm ocean at dawn"`
- `"neon rave party"`
- Then refine with `"make it more aggressive"` or `"smoother"`

## Project Structure

```
src/
├── ai/
│   ├── designIntent.ts        # DesignIntent schema, enums, validation & sanitization
│   ├── promptToIntent.ts       # Pluggable-LLM prompt→intent resolver with retry-on-invalid
│   ├── intentToConfig.ts       # Deterministic weighted-blend mapping: intent → shader config
│   ├── localIntentResolver.ts  # Offline keyword-matching fallback resolver
│   └── styleSystem.ts          # Shared style/theming helpers
├── app/
│   ├── page.tsx                 # Main scene composition (gallery, overlays, prompt input)
│   └── api/generate/route.ts    # POST /api/generate - calls OpenRouter, validates, returns intent
├── shaders/
│   ├── vertex.ts                # Blob displacement (FBM noise) + normal recomputation
│   ├── fragment.ts               # Surface shading
│   └── noise.ts                  # GLSL simplex noise implementation
├── components/
│   ├── canvas/                  # Scene, Blob mesh/material, camera controller, post-effects
│   └── ui/                      # Prompt input, design history, color picker, overlays
└── stores/
    ├── useBlobStore.ts           # Gallery state: configs, camera position, drag/inertia
    └── useDesignHistory.ts       # Persisted design sessions (prompt, intent, configs)
```

## Tech Stack

Next.js · React · TypeScript · [React Three Fiber](https://r3f.docs.pmnd.rs/) / drei / postprocessing · Three.js · Zustand · Tailwind CSS · OpenRouter (LLM) · custom GLSL shaders
