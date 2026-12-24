import type { ReactNode } from "react";
import { SplitHeading } from "@/features/motion";
import { Container } from "./Container";

type Layout = "split" | "stacked" | "centered";

export function Section({
  id,
  label,
  title,
  muted,
  lead,
  aside,
  children,
  tone = "ground",
  layout = "split",
}: {
  id: string;
  label?: string;
  title: string;
  muted?: string;
  lead?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  tone?: "ground" | "raised" | "dark";
  layout?: Layout;
}) {
  const dark = tone === "dark";
  const background = dark
    ? "bg-[#121319] text-stone"
    : tone === "raised"
      ? "bg-raised"
      : "bg-ground";
  const soft = dark ? "text-stone/60" : "text-ink-2";
  const heading = (
    <SplitHeading
      id={`${id}-heading`}
      className={`display-2 ${layout === "centered" ? "mx-auto max-w-4xl text-center" : "max-w-[18ch]"}`}
      mutedClassName={dark ? "text-stone/40" : "text-ink-3"}
      parts={muted ? [{ text: title }, { text: muted, muted: true }] : [{ text: title }]}
    />
  );
  const kicker = label ? (
    <p className={`text-[0.9375rem] font-medium ${dark ? "text-cobalt-soft" : "text-link"}`}>
      {label}
    </p>
  ) : null;
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className={`scroll-mt-24 ${background}`}>
      <Container className="flex flex-col gap-[clamp(3rem,6vw,5rem)] py-[clamp(6rem,12vw,10rem)]">
        {layout === "split" ? (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end">
            <div className="flex flex-col gap-6">
              {kicker}
              {heading}
            </div>
            {lead || aside ? (
              <div className="flex flex-col gap-6">
                {lead ? (
                  <p className={`max-w-[30rem] text-[1.0625rem] leading-[1.65] ${soft}`}>{lead}</p>
                ) : null}
                {aside}
              </div>
            ) : null}
          </div>
        ) : (
          <div
            className={`flex flex-col gap-6 ${layout === "centered" ? "items-center text-center" : ""}`}
          >
            {kicker}
            {heading}
            {lead ? (
              <p className={`max-w-[36rem] text-[1.125rem] leading-[1.65] ${soft}`}>{lead}</p>
            ) : null}
            {aside}
          </div>
        )}
        {children}
      </Container>
    </section>
  );
}
