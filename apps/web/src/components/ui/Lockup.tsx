import {
  LOCKUP_MARK_TRANSFORM,
  LOCKUP_VIEWBOX,
  LOCKUP_WORD_TRANSFORM,
  MARK_PATH,
  MARK_SQUARE,
  WORDMARK_PATH,
} from "./logo";

export function Lockup({ className, title = "Usance" }: { className?: string; title?: string }) {
  return (
    <svg viewBox={LOCKUP_VIEWBOX} className={className} role="img" aria-label={title}>
      <g transform={LOCKUP_MARK_TRANSFORM}>
        <path d={MARK_PATH} fill="currentColor" />
        <rect
          x={MARK_SQUARE.x}
          y={MARK_SQUARE.y}
          width={MARK_SQUARE.size}
          height={MARK_SQUARE.size}
          fill="var(--color-cobalt)"
        />
      </g>
      <path transform={LOCKUP_WORD_TRANSFORM} d={WORDMARK_PATH} fill="currentColor" />
    </svg>
  );
}
