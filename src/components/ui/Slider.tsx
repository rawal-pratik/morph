"use client";

import { memo } from "react";

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}

export default memo(function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: SliderProps) {
  const pct = ((value - min) / (max - min)) * 100;

  return (
    <label className="group flex flex-col gap-1.5 cursor-pointer">
      <span className="flex justify-between text-[11px] font-medium tracking-wide">
        <span className="text-white/50 group-hover:text-white/70 transition-colors duration-200">
          {label}
        </span>
        <span className="tabular-nums text-white/30 group-hover:text-white/50 transition-colors duration-200">
          {value.toFixed(2)}
        </span>
      </span>
      <div className="relative h-1 w-full rounded-full bg-white/[0.06]">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-white/20 group-hover:bg-white/30 transition-colors duration-200"
          style={{ width: `${pct}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.3)]
                     group-hover:scale-125 transition-transform duration-200 pointer-events-none"
          style={{ left: `calc(${pct}% - 5px)` }}
        />
      </div>
    </label>
  );
});
