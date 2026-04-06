"use client";

import { useEffect, useRef } from "react";
import { useGalleryStore } from "@/stores/useBlobStore";

// ---------------------------------------------------------------------------
// CursorTrail — canvas overlay that renders a fading trail of soft dots
// behind the mouse pointer, tinted to the active blob's colour.
// ---------------------------------------------------------------------------

const TRAIL_LENGTH = 20;
const BASE_RADIUS = 6;
const LERP = 0.35;

interface Point {
  x: number;
  y: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.replace("#", ""), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export default function CursorTrail() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouse = useRef<Point>({ x: -100, y: -100 });
  const trail = useRef<Point[]>(
    Array.from({ length: TRAIL_LENGTH }, () => ({ x: -100, y: -100 }))
  );
  const raf = useRef<number>(0);
  const colorRef = useRef<[number, number, number]>(hexToRgb(useGalleryStore.getState().configs[0].color));
  const isTouchDevice = useRef(false);

  useEffect(() => {
    // Skip cursor trail on touch-primary devices (phones, tablets)
    isTouchDevice.current =
      "ontouchstart" in window || navigator.maxTouchPoints > 0;
    if (isTouchDevice.current) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    // Resize canvas to window
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    // Track mouse
    const onMove = (e: PointerEvent) => {
      mouse.current.x = e.clientX;
      mouse.current.y = e.clientY;
    };
    window.addEventListener("pointermove", onMove);

    // Subscribe to active blob colour changes
    const unsub = useGalleryStore.subscribe((state) => {
      const cfg = state.configs[state.activeIndex];
      if (cfg) colorRef.current = hexToRgb(cfg.color);
    });

    // Animation loop
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Lerp each trail point toward the one ahead (index 0 = head → mouse)
      const pts = trail.current;
      pts[0].x += (mouse.current.x - pts[0].x) * LERP;
      pts[0].y += (mouse.current.y - pts[0].y) * LERP;

      for (let i = 1; i < TRAIL_LENGTH; i++) {
        pts[i].x += (pts[i - 1].x - pts[i].x) * LERP;
        pts[i].y += (pts[i - 1].y - pts[i].y) * LERP;
      }

      // Draw trail dots — oldest first so newest renders on top
      const [r, g, b] = colorRef.current;
      for (let i = TRAIL_LENGTH - 1; i >= 0; i--) {
        const t = 1 - i / TRAIL_LENGTH; // 1 at head, 0 at tail
        const radius = BASE_RADIUS * t;
        const alpha = 0.35 * t * t; // quadratic falloff

        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r},${g},${b},${alpha})`;
        ctx.fill();
      }

      // Soft glow at cursor position
      const gradient = ctx.createRadialGradient(
        pts[0].x, pts[0].y, 0,
        pts[0].x, pts[0].y, 28
      );
      gradient.addColorStop(0, `rgba(${r},${g},${b},0.12)`);
      gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, 28, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();

      raf.current = requestAnimationFrame(animate);
    };

    raf.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      unsub();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 z-20 pointer-events-none"
      style={{ mixBlendMode: "screen" }}
    />
  );
}
