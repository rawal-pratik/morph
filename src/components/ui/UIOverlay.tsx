"use client";

import { useState, useEffect, useRef } from "react";
import { useGalleryStore } from "@/stores/useBlobStore";

// ---------------------------------------------------------------------------
// UIOverlay — displays the AI explanation for the active blob.
// Positioned bottom-left to avoid blocking the blob center.
// Fades in/out when activeIndex changes.
// ---------------------------------------------------------------------------

const FIELDS = ["material", "mood", "motion", "surface", "colorScheme"] as const;
const LABELS: Record<(typeof FIELDS)[number], string> = {
  material: "Material",
  mood: "Mood",
  motion: "Motion",
  surface: "Surface",
  colorScheme: "Color",
};

export default function UIOverlay() {
  const activeIndex = useGalleryStore((s) => s.activeIndex);
  const explanation = useGalleryStore((s) => s.explanations[s.activeIndex]);

  const [visible, setVisible] = useState(false);
  const [displayedExplanation, setDisplayedExplanation] =
    useState(explanation);
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Animate on activeIndex or explanation change
  useEffect(() => {
    // Fade out
    setVisible(false);

    // After fade-out, swap content and fade in
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      setDisplayedExplanation(explanation);
      if (explanation && Object.keys(explanation).length > 0) {
        setVisible(true);
      }
    }, 220);

    return () => clearTimeout(timeoutRef.current);
  }, [activeIndex, explanation]);

  // Nothing to show
  if (!displayedExplanation || Object.keys(displayedExplanation).length === 0) {
    return null;
  }

  return (
    <div
      className="absolute bottom-[72px] sm:bottom-24 left-4 sm:left-8 md:left-14 z-20 pointer-events-none select-none hidden sm:block"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(6px)",
        transition: "opacity 0.3s ease, transform 0.3s ease",
      }}
    >
      <ul className="flex flex-col gap-1.5">
        {FIELDS.map((key) => {
          const value = displayedExplanation[key];
          if (!value || value.startsWith("[corrected")) return null;
          return (
            <li key={key} className="flex items-baseline gap-2">
              <span className="text-[9px] tracking-[0.12em] uppercase text-white/20 w-14 shrink-0">
                {LABELS[key]}
              </span>
              <span className="text-[10px] 2xl:text-xs text-white/35 font-light leading-snug max-w-[160px] sm:max-w-[200px] 2xl:max-w-[280px] truncate">
                {value}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
