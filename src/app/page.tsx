"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import TextOverlay from "@/components/ui/TextOverlay";
import CursorTrail from "@/components/ui/CursorTrail";
import { useGalleryStore, BLOB_SPACING, BLOB_COUNT, BLOB_POSITIONS } from "@/stores/useBlobStore";
import { BLOB_CONFIGS } from "@/components/canvas/Blob";

const Scene = dynamic(() => import("@/components/canvas/Scene"), { ssr: false });

// Pre-compute per-blob gradient colors (blob color at low opacity)
function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.replace("#", ""), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

const BLOB_RGBS = BLOB_CONFIGS.map((c) => hexToRgb(c.color));

export default function Home() {
  const gradientRef = useRef<HTMLDivElement>(null);

  // Imperatively update the gradient overlay color every frame
  useEffect(() => {
    const unsub = useGalleryStore.subscribe((state) => {
      if (!gradientRef.current) return;
      const camX = Math.max(0, Math.min(BLOB_POSITIONS[BLOB_COUNT - 1], state.cameraX));
      const segment = camX / BLOB_SPACING;
      const i = Math.min(Math.floor(segment), BLOB_COUNT - 2);
      const t = segment - i;

      const [r1, g1, b1] = BLOB_RGBS[i];
      const [r2, g2, b2] = BLOB_RGBS[i + 1];
      const r = Math.round(r1 + (r2 - r1) * t);
      const g = Math.round(g1 + (g2 - g1) * t);
      const b = Math.round(b1 + (b2 - b1) * t);

      gradientRef.current.style.background =
        `radial-gradient(ellipse 80% 65% at 50% 48%, rgba(${r},${g},${b},0.08) 0%, rgba(${r},${g},${b},0.03) 50%, transparent 75%)`;
    });
    return unsub;
  }, []);

  return (
    <main className="relative w-full h-screen overflow-hidden bg-[#0a0a1a]">
      {/* Color-themed radial gradient — shifts per blob */}
      <div
        ref={gradientRef}
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse 80% 65% at 50% 48%, rgba(68,102,255,0.08) 0%, rgba(68,102,255,0.03) 50%, transparent 75%)",
        }}
      />
      <Scene />
      <TextOverlay />
      <CursorTrail />

      {/* Top-left branding */}
      <div className="absolute top-7 left-8 md:left-14 z-10 animate-fade-in pointer-events-none select-none">
        <span className="text-[10px] tracking-[0.25em] uppercase text-white/20 font-semibold">
          Pratik
        </span>
      </div>

      {/* Hint — bottom right */}
      <div className="absolute bottom-8 right-8 md:right-14 z-10 animate-fade-in pointer-events-none select-none">
        <span className="text-[10px] tracking-[0.12em] text-white/15 font-medium">
          Drag or scroll to explore
        </span>
      </div>
    </main>
  );
}
