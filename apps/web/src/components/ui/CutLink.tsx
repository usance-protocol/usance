import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const TONES = {
  cobalt: "bg-cobalt text-white",
  light: "border border-white/25 text-stone hover:border-white/60",
  ink: "bg-ink text-ground",
  outline: "border border-ink/25 text-ink hover:border-ink/60",
} as const;

export function CutLink({
  href,
  children,
  tone = "cobalt",
  arrow = true,
}: {
  href: string;
  children: ReactNode;
  tone?: keyof typeof TONES;
  arrow?: boolean;
}) {
  const sweep =
    tone === "cobalt"
      ? "bg-[#1f46e0]"
      : tone === "ink"
        ? "bg-graphite"
        : tone === "light"
          ? "bg-white/[0.07]"
          : "bg-ink/[0.06]";
  return (
    <Link
      href={href}
      className={`group relative inline-flex h-[3.25rem] items-center gap-3 overflow-hidden px-6 text-[0.9375rem] font-medium tracking-[-0.005em] ${TONES[tone]}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-0 transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:w-[calc(100%-0.5rem)] ${sweep}`}
      />
      <span
        aria-hidden="true"
        className="absolute top-1/2 left-0 size-1.5 -translate-y-1/2 bg-cobalt opacity-0 transition-[left,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:left-[calc(100%-0.5rem)] group-hover:opacity-100 data-[tone=cobalt]:bg-white"
        data-tone={tone}
      />
      <span className="relative">{children}</span>
      {arrow ? (
        <ArrowRight
          className="relative size-4 transition-transform duration-300 group-hover:translate-x-1"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      ) : null}
    </Link>
  );
}
