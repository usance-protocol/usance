"use client";

import { ReadError } from "@/components/ui/ReadError";

export default function RatesError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ReadError what="The rates" reset={reset} />;
}
