import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { SplitHeading } from "@/features/motion";
import { fixedPoint } from "@/lib/format";
import { phaseInfo, type Tone } from "./describe";
import type { Phase } from "./types";

const TONE: Record<Tone, string> = {
  accent: "border-accent text-link",
  good: "border-gain text-gain",
  warn: "border-warn text-warn",
  bad: "border-loss text-loss",
  plain: "border-rule-strong text-ink-2",
};

export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={`mono-87 inline-flex w-fit border px-2 py-0.5 font-mono text-label tracking-[0.08em] whitespace-nowrap uppercase ${TONE[tone]}`}
    >
      {children}
    </span>
  );
}

export function PhaseTag({ phase }: { phase: Phase }) {
  const info = phaseInfo(phase);
  return <Tag tone={info.tone}>{info.label}</Tag>;
}

export function amount(
  value: bigint,
  token: { decimals: number | null; code: string },
  places = 2
): string {
  return token.decimals === null
    ? `${value.toString()} base units of ${token.code}`
    : `${fixedPoint(value, token.decimals, places)} ${token.code}`;
}

export const rate = (bp: number) => `${(bp / 100).toFixed(2)}%`;

export function RecordHero({
  id,
  kicker,
  title,
  lead,
  children,
}: {
  id: string;
  kicker: ReactNode;
  title: string;
  lead: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="bg-ground">
      <Container className="flex flex-col gap-14 pt-[clamp(4rem,10vh,7rem)] pb-[clamp(3rem,6vw,5rem)]">
        <div className="flex flex-col gap-8">
          <div className="text-[0.9375rem] font-medium text-link">{kicker}</div>
          <SplitHeading
            id={id}
            as="h1"
            immediate
            className="display-1 max-w-[18ch] text-[clamp(2.6rem,4.6vw,4.4rem)]"
            parts={[{ text: title }]}
          />
          <p className="max-w-[42rem] text-[1.1875rem] leading-[1.6] text-ink-2">{lead}</p>
        </div>
        {children}
      </Container>
    </section>
  );
}

export function Vitals({ children, columns = 4 }: { children: ReactNode; columns?: 3 | 4 }) {
  return (
    <dl
      className={`grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 ${columns === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
    >
      {children}
    </dl>
  );
}

export function Vital({
  label,
  value,
  detail,
}: {
  label: string;
  value: ReactNode;
  detail: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 bg-raised p-6">
      <dt className="mono-87 font-mono text-label tracking-[0.08em] text-ink-2 uppercase">
        {label}
      </dt>
      <dd className="tabular text-[1.75rem] leading-none font-[480] tracking-[-0.02em] [font-stretch:112%]">
        {value}
      </dd>
      <dd className="text-small text-ink-2">{detail}</dd>
    </div>
  );
}

export function SkeletonVitals({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex flex-col gap-3 bg-raised p-6">
          <span className="block h-3 w-24 bg-sunken" />
          <span className="block h-7 w-32 bg-sunken" />
          <span className="block h-3 w-40 bg-sunken" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} className="block h-14 w-full bg-sunken" />
      ))}
    </div>
  );
}

export function Heading({ id, title, note }: { id: string; title: string; note?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h2 id={id} className="stretch-108 text-h2">
        {title}
      </h2>
      {note ? <p className="max-w-[32rem] text-small text-ink-2">{note}</p> : null}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border border-dashed border-rule-strong p-8">
      <p className="font-semibold">{title}</p>
      <div className="max-w-[40rem] text-small leading-[1.6] text-ink-2">{children}</div>
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-medium text-link underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}
