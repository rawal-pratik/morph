"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import { useGalleryStore } from "@/stores/useBlobStore";
import { generateStyleSheet } from "@/ai/styleSystem";
import { useDesignHistory } from "@/stores/useDesignHistory";
import type { DesignIntent } from "@/ai/designIntent";

// ---------------------------------------------------------------------------
// PromptInput — floating input field that converts a text prompt into
// a DesignIntent → BlobConfig and applies it to the active blob.
// Auto-saves each generation to design history.
// Supports remix: pre-fills prompt from a previous session.
// ---------------------------------------------------------------------------

export default function PromptInput() {
  const [value, setValue] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState<string | null>(null);
  const [lastIntent, setLastIntent] = useState<string | null>(null);
  const [remixSourceId, setRemixSourceId] = useState<string | undefined>();
  const inputRef = useRef<HTMLInputElement>(null);

  // Expose a remix handler that parent can call via ref
  const handleRemix = useCallback((prompt: string, sourceId: string) => {
    setValue(prompt);
    setRemixSourceId(sourceId);
    // Focus the input so user can modify before submitting
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  // Attach remix handler to window for cross-component access
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__blobmixerRemix = handleRemix;
    return () => {
      delete (window as unknown as Record<string, unknown>).__blobmixerRemix;
    };
  }, [handleRemix]);

  const handleSubmit = useCallback(async () => {
    const prompt = value.trim();
    if (!prompt || isProcessing) return;

    setIsProcessing(true);
    setLoadingLabel("Generating…");

    try {
      const store = useGalleryStore.getState();
      const previousIntent = store.lastIntent;

      // 1. Call API to resolve intent via LLM
      let intent: DesignIntent | undefined;
      let explanation: Record<string, string> | undefined;

      try {
        setLoadingLabel(previousIntent ? "Refining…" : "Thinking…");
        const body: Record<string, unknown> = { prompt };
        if (previousIntent) {
          body.previousIntent = previousIntent;
        }

        const res = await fetch("/api/generate", {
          method: "POST",
          body: JSON.stringify(body),
        });

        if (res.ok) {
          const data = await res.json();
          intent = data.intent;
          explanation = data.explanation;
        }
      } catch {
        // API unavailable — fall through to local generation
      }

      setLoadingLabel("Applying…");

      // 2. Generate style sheet — use API intent if available, else local fallback
      const blobCount = useGalleryStore.getState().configs.length;
      const sheet = generateStyleSheet(prompt, blobCount, intent);

      // 3. Apply all configs to the store — blobs transition smoothly via useFrame lerps
      useGalleryStore.getState().setConfigs(sheet.configs);

      // 3b. Store the resolved base intent for future refinements
      useGalleryStore.getState().setLastIntent(sheet.baseIntent);

      // 3c. Store per-blob explanations if we got them from the API
      if (explanation) {
        const explanations: Record<number, Record<string, string>> = {};
        for (let i = 0; i < sheet.configs.length; i++) {
          explanations[i] = explanation;
        }
        useGalleryStore.getState().setExplanations(explanations);
      }

      // 4. Auto-save to design history
      useDesignHistory.getState().save({
        prompt,
        baseIntent: sheet.baseIntent,
        configs: sheet.configs,
        remixedFrom: remixSourceId,
      });

      // Show resolved base intent as feedback
      const bi = sheet.baseIntent;
      setLastIntent(
        `${bi.mood} ${bi.material} · ${bi.surface} · ${bi.motion} · ${bi.colorScheme}`
      );

      setValue("");
      setRemixSourceId(undefined);
    } finally {
      setIsProcessing(false);
      setLoadingLabel(null);
    }
  }, [value, isProcessing, remixSourceId]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  const hasLastIntent = useGalleryStore((s) => s.lastIntent !== null);

  return (
    <div className="absolute bottom-6 sm:bottom-20 left-1/2 -translate-x-1/2 z-30 w-full max-w-[calc(100%-2rem)] sm:max-w-md px-2 sm:px-4">
      {/* Remix indicator */}
      {remixSourceId && (
        <div className="mb-1.5 flex justify-center">
          <span className="text-[9px] tracking-[0.1em] uppercase text-white/20 bg-white/5 rounded-full px-2.5 py-0.5 backdrop-blur-sm flex items-center gap-1.5">
            Remixing
            <button
              onClick={() => { setRemixSourceId(undefined); setValue(""); }}
              className="text-white/30 hover:text-white/60 transition-colors"
            >
              ✕
            </button>
          </span>
        </div>
      )}
      {/* Intent feedback pill */}
      {(lastIntent || loadingLabel) && (
        <div className="mb-2 flex justify-center">
          <span className="text-[10px] tracking-[0.1em] uppercase text-white/30 bg-white/5 rounded-full px-3 py-1 backdrop-blur-sm">
            {loadingLabel ?? lastIntent}
          </span>
        </div>
      )}

      {/* Input container */}
      <div
        className="flex items-center gap-2 sm:gap-3 rounded-full px-4 sm:px-6 py-2.5 sm:py-3 backdrop-blur-xl"
        style={{
          background: "rgba(255,255,255,0.04)",
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
        }}
      >
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={hasLastIntent
            ? "Refine... e.g. \"make it more aggressive\""
            : "Describe a blob... e.g. \"aggressive molten metal\""
          }
          disabled={isProcessing}
          className="flex-1 bg-transparent text-white/80 text-xs sm:text-sm placeholder:text-white/20
                     outline-none caret-white/50 disabled:opacity-50"
          style={{ paddingLeft: 12, paddingRight: 12 }}
          autoComplete="off"
          spellCheck={false}
        />
        <button
          onClick={handleSubmit}
          disabled={!value.trim() || isProcessing}
          className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center
                     transition-all duration-200
                     disabled:opacity-20 disabled:cursor-default
                     hover:bg-white/10 active:scale-90"
          style={{
            background: value.trim() ? "rgba(255,255,255,0.08)" : "transparent",
          }}
        >
          {isProcessing ? (
            <span className="block w-3 h-3 border-2 border-white/40 border-t-white/80 rounded-full animate-spin" />
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-white/50">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
