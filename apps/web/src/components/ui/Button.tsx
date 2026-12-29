import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

const TONES = {
  primary: {
    base: "bg-accent text-on-accent",
    sweep: "bg-[color-mix(in_oklab,var(--color-accent)_78%,black)]",
    dot: "bg-on-accent",
  },
  ink: {
    base: "bg-ink text-ground",
    sweep: "bg-[color-mix(in_oklab,var(--color-ink)_80%,var(--color-ground))]",
    dot: "bg-accent",
  },
  outline: {
    base: "border border-ink/25 text-ink hover:border-ink/60",
    sweep: "bg-ink/[0.06]",
    dot: "bg-accent",
  },
  light: {
    base: "border border-white/30 text-white hover:border-white/70",
    sweep: "bg-white/[0.08]",
    dot: "bg-white",
  },
} as const;

const SIZES = {
  sm: "h-10 gap-2 px-4 text-[0.875rem]",
  md: "h-11 gap-2.5 px-5 text-[0.9375rem]",
  lg: "h-[3.25rem] gap-3 px-6 text-[0.9375rem]",
} as const;

type Tone = keyof typeof TONES;
type Size = keyof typeof SIZES;

type Look = {
  tone?: Tone;
  size?: Size;
  arrow?: boolean;
  full?: boolean;
  className?: string;
};

function frame({ tone = "primary", size = "lg", full = false, className = "" }: Look) {
  return `group relative inline-flex items-center overflow-hidden font-medium tracking-[-0.005em] transition-colors disabled:pointer-events-none disabled:opacity-60 ${full ? "w-full min-w-0 justify-center" : "shrink-0"} ${SIZES[size]} ${TONES[tone].base} ${className}`;
}

function Inside({ tone = "primary", arrow = false, children }: Look & { children: ReactNode }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-0 transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:w-[calc(100%-0.5rem)] group-focus-visible:w-[calc(100%-0.5rem)] ${TONES[tone].sweep}`}
      />
      <span
        aria-hidden="true"
        className={`absolute top-1/2 left-0 size-1.5 -translate-y-1/2 opacity-0 transition-[left,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:left-[calc(100%-0.5rem)] group-hover:opacity-100 group-focus-visible:left-[calc(100%-0.5rem)] group-focus-visible:opacity-100 ${TONES[tone].dot}`}
      />
      <span className="relative inline-flex items-center gap-[inherit]">{children}</span>
      {arrow ? (
        <ArrowRight
          aria-hidden="true"
          className="relative size-4 transition-transform duration-300 group-hover:translate-x-1 group-focus-visible:translate-x-1"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
      ) : null}
    </>
  );
}

export function ButtonLink({
  href,
  children,
  onClick,
  ...look
}: Look & { href: string; children: ReactNode; onClick?: () => void }) {
  return (
    <Link href={href} onClick={onClick} className={frame(look)}>
      <Inside {...look}>{children}</Inside>
    </Link>
  );
}

export function Button({
  children,
  tone,
  size,
  arrow,
  full,
  className,
  type = "button",
  ...rest
}: Look & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">) {
  return (
    <button type={type} className={frame({ tone, size, full, className })} {...rest}>
      <Inside tone={tone} arrow={arrow}>
        {children}
      </Inside>
    </button>
  );
}
