"use client";

import { ReadError } from "@/components/ui/ReadError";

export default function AuctionError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ReadError what="This auction" reset={reset} />;
}
