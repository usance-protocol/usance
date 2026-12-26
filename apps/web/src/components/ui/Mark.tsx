import { MARK_PATH, MARK_SQUARE } from "./logo";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d={MARK_PATH} fill="currentColor" />
      <rect
        x={MARK_SQUARE.x}
        y={MARK_SQUARE.y}
        width={MARK_SQUARE.size}
        height={MARK_SQUARE.size}
        fill="var(--color-cobalt)"
      />
    </svg>
  );
}
