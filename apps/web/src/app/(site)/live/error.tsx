"use client";

import { ReadError } from "@/components/ui/ReadError";

export default function LiveError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ReadError what="Testnet" reset={reset} />;
}
