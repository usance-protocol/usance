"use client";

import { ReadError } from "@/components/ui/ReadError";

export default function LiquidationsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ReadError what="Collateral sales" reset={reset} />;
}
