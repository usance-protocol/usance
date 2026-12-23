"use client";

import { Container } from "@/components/ui/Container";

export default function StatusError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Container className="flex flex-col items-start gap-6 py-28">
      <h1 className="stretch-112 text-h1">The status could not be read.</h1>
      <p className="max-w-xl text-ink-2">
        The API or the Stellar RPC did not answer in time. Nothing on chain is affected.
      </p>
      <button
        type="button"
        onClick={reset}
        className="h-11 bg-accent px-5 text-small font-semibold text-on-accent"
      >
        Try again
      </button>
    </Container>
  );
}
