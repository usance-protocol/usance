"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

export function CopyButton({
  value,
  label,
  size = "md",
}: {
  value: string;
  label: string;
  size?: "sm" | "md";
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch (error) {
      console.warn("copy refused", error);
    }
  }

  const box =
    size === "sm"
      ? "size-6 text-ink-2 hover:bg-sunken hover:text-ink"
      : "size-8 border border-rule-strong text-ink-2 hover:bg-sunken hover:text-ink";
  const icon = size === "sm" ? "size-3" : "size-4";
  return (
    <button
      type="button"
      onClick={copy}
      title={copied ? "Copied" : `Copy ${label}`}
      className={`relative inline-grid ${box} shrink-0 place-items-center transition-colors duration-[var(--duration-quick)] ${copied ? "border-gain text-gain" : ""}`}
    >
      {copied ? (
        <Check
          aria-hidden="true"
          className={icon}
          strokeLinecap="square"
          strokeLinejoin="miter"
          strokeWidth={2}
        />
      ) : (
        <Copy
          aria-hidden="true"
          className={icon}
          strokeLinecap="square"
          strokeLinejoin="miter"
          strokeWidth={1.75}
        />
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? `Copied ${label}` : `Copy ${label}`}
      </span>
    </button>
  );
}
