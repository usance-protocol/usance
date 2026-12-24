"use client";

import { useFlickeringGrid } from "./useFlickeringGrid";

export function FlickeringGrid({ className }: { className?: string }) {
  const canvas = useFlickeringGrid(0.14);
  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className={`pointer-events-none size-full text-ink-3 ${className ?? ""}`}
    />
  );
}
