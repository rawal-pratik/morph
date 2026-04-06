"use client";

import { useRef, useEffect } from "react";
import {
  useGalleryStore,
  BLOB_SPACING,
} from "@/stores/useBlobStore";

// ---------------------------------------------------------------------------
// TextOverlay — centered label whose opacity is driven by camera proximity.
// Imperatively updates opacity from the Zustand store subscription so
// there are zero React re-renders per frame.
// ---------------------------------------------------------------------------

export default function TextOverlay() {
  // React-level subscription — only re-renders when active blob changes
  const activeIndex = useGalleryStore((s) => s.activeIndex);
  const textRef = useRef<HTMLDivElement>(null);

  // Imperative opacity sync — runs on every store change (every frame)
  useEffect(() => {
    const halfSpacing = BLOB_SPACING / 2;
    const unsub = useGalleryStore.subscribe((state) => {
      if (!textRef.current) return;
      const { cameraX, configs } = state;
      const count = configs.length;
      let minDist = Infinity;
      for (let i = 0; i < count; i++) {
        const d = Math.abs(i * BLOB_SPACING - cameraX);
        if (d < minDist) minDist = d;
      }
      const opacity = Math.max(0, 1 - minDist / halfSpacing);
      textRef.current.style.opacity = String(opacity);
    });
    return unsub;
  }, []);

  const configs = useGalleryStore((s) => s.configs);
  const explanation = useGalleryStore((s) => s.explanations[s.activeIndex]);
  const config = configs[activeIndex];

  // Build a short explanation string from the top entries
  const explainText = explanation
    ? Object.entries(explanation)
        .filter(([, v]) => v && !v.startsWith("[corrected"))
        .slice(0, 3)
        .map(([, v]) => v)
        .join(" · ")
    : null;

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none flex items-center justify-center">
      <div ref={textRef} className="flex flex-col items-center text-center px-4" style={{ opacity: 1 }}>
        {/* Main label */}
        <h2
          className="text-[clamp(2rem,8vw,7rem)] 2xl:text-[clamp(5rem,6vw,9rem)] leading-[0.9] tracking-[-0.03em] text-white uppercase"
          style={{ fontFamily: "var(--font-display), system-ui, sans-serif", fontWeight: 900 }}
        >
          {config.label}
        </h2>

        {/* Sublabel */}
        <p className="mt-2 sm:mt-3 text-xs sm:text-sm md:text-base 2xl:text-lg text-white/25 font-light tracking-[0.08em] uppercase">
          {config.sublabel}
        </p>

        {/* AI explanation */}
        {explainText && (
          <p className="mt-1.5 sm:mt-2 max-w-[200px] sm:max-w-xs text-[9px] sm:text-[10px] 2xl:text-xs text-white/15 font-light tracking-[0.04em] leading-relaxed text-center">
            {explainText}
          </p>
        )}
      </div>

      {/* Dot navigation */}
      <div className="absolute bottom-28 sm:bottom-8 flex gap-1.5 sm:gap-2">
        {configs.map((_, i) => (
          <div
            key={i}
            className="transition-all duration-400 rounded-full"
            style={{
              width: i === activeIndex ? 16 : 5,
              height: 5,
              backgroundColor:
                i === activeIndex
                  ? "rgba(255,255,255,0.7)"
                  : "rgba(255,255,255,0.15)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
