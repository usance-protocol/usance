"use client";

import { Button } from "./Button";
import { Container } from "./Container";

export function ReadError({ what, reset }: { what: string; reset: () => void }) {
  return (
    <Container className="flex flex-col items-start gap-6 py-28">
      <h1 className="stretch-112 text-h1">{what} could not be read just now.</h1>
      <p className="max-w-xl text-ink-2">
        The Stellar Testnet RPC did not answer in time. Nothing on chain is affected; try again in a
        moment.
      </p>
      <Button size="md" onClick={reset}>
        Try again
      </Button>
    </Container>
  );
}
