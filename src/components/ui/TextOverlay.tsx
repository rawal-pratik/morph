"use client";

import { useRef, useEffect } from "react";
import {
  useGalleryStore,
  BLOB_SPACING,
  BLOB_COUNT,
  BLOB_POSITIONS,
} from "@/stores/useBlobStore";
import { BLOB_CONFIGS } from "@/components/canvas/Blob";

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
      const { cameraX } = state;
      // Distance to the nearest blob position
      let minDist = Infinity;
      for (let i = 0; i < BLOB_COUNT; i++) {
        const d = Math.abs(BLOB_POSITIONS[i] - cameraX);
        if (d < minDist) minDist = d;
      }
      const opacity = Math.max(0, 1 - minDist / halfSpacing);
      textRef.current.style.opacity = String(opacity);
    });
    return unsub;
  }, []);

  const config = BLOB_CONFIGS[activeIndex];

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none flex items-center justify-center">
      <div ref={textRef} className="flex flex-col items-center text-center" style={{ opacity: 1 }}>
        {/* Main label */}
        <h2
          className="text-[clamp(3rem,8vw,7rem)] leading-[0.9] tracking-[-0.03em] text-white uppercase"
          style={{ fontFamily: "var(--font-display), system-ui, sans-serif", fontWeight: 900 }}
        >
          {config.label}
        </h2>

        {/* Sublabel */}
        <p className="mt-3 text-sm md:text-base text-white/25 font-light tracking-[0.08em] uppercase">
          {config.sublabel}
        </p>
      </div>

      {/* Dot navigation */}
      <div className="absolute bottom-8 flex gap-2">
        {Array.from({ length: BLOB_COUNT }, (_, i) => (
          <div
            key={i}
            className="transition-all duration-400 rounded-full"
            style={{
              width: i === activeIndex ? 20 : 6,
              height: 6,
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
