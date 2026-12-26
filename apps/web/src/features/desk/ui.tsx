import { ArrowRight, CircleHelp } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export const ICON = {
  strokeLinecap: "square" as const,
  strokeLinejoin: "miter" as const,
  strokeWidth: 1.75,
};

export function days(count: number): string {
  return count === 1 ? "1 day" : `${count} days`;
}

export type Tone = "accent" | "good" | "warn" | "bad" | "plain";

const TONE: Record<Tone, string> = {
  accent: "border-accent text-link",
  good: "border-gain text-gain",
  warn: "border-warn text-warn",
  bad: "border-loss text-loss",
  plain: "border-rule-strong text-ink-2",
};

export function Tag({ tone = "plain", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`mono-87 inline-flex w-fit items-center gap-1.5 border px-2 py-0.5 font-mono text-label tracking-[0.08em] whitespace-nowrap uppercase ${TONE[tone]}`}
    >
      {children}
    </span>
  );
}

export function PageHead({
  title,
  lead,
  actions,
  learn,
}: {
  title: string;
  lead: ReactNode;
  actions?: ReactNode;
  learn?: string;
}) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex max-w-[44rem] flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-[clamp(1.75rem,3.2vw,2.5rem)] leading-[1.05] font-[480] tracking-[-0.03em] [font-stretch:112%]">
            {title}
          </h1>
          {learn ? (
            <Link
              href={learn}
              className="inline-flex items-center gap-1.5 text-small font-medium text-link underline-offset-4 hover:underline"
            >
              <CircleHelp aria-hidden="true" className="size-3.5" {...ICON} /> Learn
              <span className="sr-only"> how this works</span>
            </Link>
          ) : null}
        </div>
        <p className="text-[1rem] leading-[1.55] text-ink-2">{lead}</p>
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </div>
  );
}

export function Stats({ children }: { children: ReactNode }) {
  return (
    <dl className="grid grid-cols-2 gap-px border border-rule bg-rule lg:grid-cols-4">
      {children}
    </dl>
  );
}

export function Stat({
  label,
  value,
  detail,
  emphasis,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  emphasis?: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-2 p-4 sm:p-5 ${emphasis ? "bg-ink text-ground" : "bg-raised"}`}
    >
      <dt
        className={`mono-87 font-mono text-label tracking-[0.08em] uppercase ${emphasis ? "text-ground/70" : "text-ink-2"}`}
      >
        {label}
      </dt>
      <dd className="tabular text-[clamp(1.0625rem,2.2vw,1.75rem)] leading-[1.1] font-[480] tracking-[-0.02em] break-words [font-stretch:112%]">
        {value}
      </dd>
      {detail ? (
        <dd
          className={`text-[12.5px] leading-[1.45] sm:text-small ${emphasis ? "text-ground/70" : "text-ink-2"}`}
        >
          {detail}
        </dd>
      ) : null}
    </div>
  );
}

export function Panel({
  id,
  title,
  note,
  action,
  children,
}: {
  id: string;
  title: string;
  note?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col border border-rule bg-raised">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={id} className="text-[1.0625rem] font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          {note ? <p className="text-small text-ink-2">{note}</p> : null}
        </div>
        {action}
      </header>
      <div className="flex min-w-0 flex-col">{children}</div>
    </section>
  );
}

export function Empty({
  title,
  children,
  action,
  icon: Icon,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  icon?: typeof ArrowRight;
}) {
  if (Icon === undefined) {
    return (
      <div className="flex flex-col items-start gap-3 px-4 py-8 sm:px-5">
        <p className="font-semibold">{title}</p>
        <p className="max-w-[34rem] text-small leading-[1.6] text-ink-2">{children}</p>
        {action}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="mb-1 grid size-12 place-items-center border border-rule-strong bg-sunken text-link">
        <Icon aria-hidden="true" className="size-5" {...ICON} />
      </span>
      <p className="font-semibold">{title}</p>
      <p className="max-w-[30rem] text-small leading-[1.6] text-ink-2">{children}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 text-small font-semibold text-link underline-offset-4 hover:underline"
    >
      {children}
      <ArrowRight aria-hidden="true" className="size-3.5" {...ICON} />
    </Link>
  );
}

export function Row({
  term,
  children,
  strong,
}: {
  term: ReactNode;
  children: ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-rule py-2.5 last:border-b-0">
      <dt className="text-small text-ink-2">{term}</dt>
      <dd className={`tabular text-right text-[0.9375rem] ${strong ? "font-semibold" : ""}`}>
        {children}
      </dd>
    </div>
  );
}

export function Change({ before, after }: { before: ReactNode; after: ReactNode }) {
  return (
    <span className="inline-flex flex-wrap items-baseline justify-end gap-x-2">
      <span className="text-ink-2 line-through decoration-ink-3">{before}</span>
      <ArrowRight aria-hidden="true" className="size-3 self-center text-ink-3" {...ICON} />
      <span className="font-semibold">{after}</span>
      <span className="sr-only">
        , from {before} to {after}
      </span>
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`block bg-sunken motion-safe:animate-pulse ${className}`} />
  );
}
