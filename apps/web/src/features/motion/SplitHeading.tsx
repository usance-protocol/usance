"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, type ReactNode } from "react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type Part = { text: string; muted?: boolean; line?: number };

export function SplitHeading({
  parts,
  as = "h2",
  className = "",
  mutedClassName = "text-ink-2",
  immediate = false,
  stretch = false,
  lines = false,
  wrap = false,
  id,
}: {
  parts: Part[];
  as?: "h1" | "h2" | "h3";
  className?: string;
  mutedClassName?: string;
  immediate?: boolean;
  stretch?: boolean;
  lines?: boolean;
  wrap?: boolean;
  id?: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  const label = parts.map((part) => part.text).join(" ");

  useGSAP(
    () => {
      const words = ref.current?.querySelectorAll<HTMLElement>("[data-word]");
      if (!words || words.length === 0) return;
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        if (stretch)
          gsap.from(words, {
            fontStretch: "75%",
            duration: 1.8,
            ease: "expo.out",
            stagger: 0.06,
            delay: 0.25,
          });
        gsap.from(words, {
          yPercent: 110,
          opacity: 0,
          duration: 0.9,
          ease: "expo.out",
          stagger: 0.06,
          delay: immediate ? 0.15 : 0,
          scrollTrigger: immediate
            ? undefined
            : { trigger: ref.current, start: "top 85%", once: true },
        });
      });
      return () => media.revert();
    },
    { scope: ref }
  );

  const rows: ReactNode[][] = [];
  parts.forEach((part, partIndex) => {
    const row = part.line ?? partIndex;
    const words: ReactNode[] = rows[row] ?? [];
    rows[row] = words;
    const split = part.text.split(" ");
    const next = parts[partIndex + 1];
    const endsRow = lines ? next === undefined || (next.line ?? partIndex + 1) !== row : !next;
    split.forEach((word, wordIndex) => {
      const last = endsRow && wordIndex === split.length - 1;
      words.push(
        <span
          key={`${partIndex}-${wordIndex}`}
          className="inline-block overflow-hidden pb-[0.08em] align-bottom"
        >
          <span data-word className={`inline-block ${part.muted ? mutedClassName : ""}`}>
            {word}
          </span>
        </span>
      );
      if (!last) words.push(" ");
    });
  });

  const Tag = as;
  return (
    <Tag ref={ref} id={id} className={className} aria-label={label}>
      <span aria-hidden="true">
        {lines
          ? rows.map((row, index) => (
              <span
                key={index}
                className={wrap ? "block text-balance" : "block sm:whitespace-nowrap"}
              >
                {row}
              </span>
            ))
          : rows}
      </span>
    </Tag>
  );
}
