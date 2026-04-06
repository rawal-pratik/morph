"use client";

import { memo } from "react";

interface ColorPickerProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
}

export default memo(function ColorPicker({
  label,
  value,
  onChange,
}: ColorPickerProps) {
  return (
    <label className="group flex items-center gap-3 cursor-pointer py-1">
      <div className="relative">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-7 h-7 rounded-full border-0 bg-transparent cursor-pointer
                     [&::-webkit-color-swatch-wrapper]:p-0
                     [&::-webkit-color-swatch]:rounded-full [&::-webkit-color-swatch]:border-2
                     [&::-webkit-color-swatch]:border-white/10"
        />
        <div className="absolute inset-0 rounded-full ring-1 ring-white/10 group-hover:ring-white/25
                        transition-all duration-200 pointer-events-none" />
      </div>
      <span className="text-[11px] font-medium tracking-wide text-white/40 group-hover:text-white/60
                        transition-colors duration-200">
        {label}
      </span>
    </label>
  );
});
