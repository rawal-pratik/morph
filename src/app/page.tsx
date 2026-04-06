"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import TextOverlay from "@/components/ui/TextOverlay";
import CursorTrail from "@/components/ui/CursorTrail";
import PromptInput from "@/components/ui/PromptInput";
import DesignHistory from "@/components/ui/DesignHistory";
import UIOverlay from "@/components/ui/UIOverlay";
import { useGalleryStore, BLOB_SPACING } from "@/stores/useBlobStore";

const Scene = dynamic(() => import("@/components/canvas/Scene"), { ssr: false });

function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.replace("#", ""), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export default function Home() {
  const gradientRef = useRef<HTMLDivElement>(null);

  // Imperatively update the gradient overlay color every frame
  useEffect(() => {
    const unsub = useGalleryStore.subscribe((state) => {
      if (!gradientRef.current) return;
      const { configs } = state;
      const count = configs.length;
      const maxX = (count - 1) * BLOB_SPACING;
      const camX = Math.max(0, Math.min(maxX, state.cameraX));
      const segment = camX / BLOB_SPACING;
      const i = Math.min(Math.floor(segment), Math.max(count - 2, 0));
      const t = segment - i;

      const [r1, g1, b1] = hexToRgb(configs[i].color);
      const [r2, g2, b2] = hexToRgb(configs[i + 1]?.color ?? configs[i].color);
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
      <UIOverlay />
      <CursorTrail />
      <PromptInput />
      <DesignHistory
        onRemix={(session) => {
          const remix = (window as unknown as Record<string, Function>).__blobmixerRemix;
          if (remix) remix(session.prompt, session.id);
        }}
      />

      {/* Top-left branding */}
      <div className="absolute top-4 left-4 sm:top-7 sm:left-8 md:left-14 z-10 animate-fade-in pointer-events-none select-none">
        <span className="text-[9px] sm:text-[10px] 2xl:text-xs tracking-[0.25em] uppercase text-white/20 font-semibold">
          Pratik
        </span>
      </div>

      {/* Hint — bottom right (hidden on mobile to avoid clutter) */}
      <div className="hidden sm:block absolute bottom-8 right-8 md:right-14 z-10 animate-fade-in pointer-events-none select-none">
        <span className="text-[10px] 2xl:text-xs tracking-[0.12em] text-white/15 font-medium">
          Drag or scroll to explore
        </span>
      </div>
    </main>
  );
}
