import type { ReactNode } from "react";

const TONES = {
  neutral: "border-ink-2 text-ink-2",
  warn: "border-warn text-warn",
  gain: "border-gain text-gain",
  loss: "border-loss text-loss",
  accent: "border-link text-link",
} as const;

export function Tag({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
}) {
  return (
    <span
      className={`mono-87 inline-flex h-7 shrink-0 items-center border whitespace-nowrap px-2.5 font-mono text-label font-medium tracking-[0.08em] uppercase ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
