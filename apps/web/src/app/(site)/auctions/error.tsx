"use client";

import { ReadError } from "@/components/ui/ReadError";

export default function AuctionsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ReadError what="The auctions" reset={reset} />;
}
