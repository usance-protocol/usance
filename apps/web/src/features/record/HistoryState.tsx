"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { formatInteger } from "@/lib/format";
import { Tag } from "./parts";

export function HistoryUnavailable({ what }: { what: string }) {
  const router = useRouter();
  return (
    <div role="alert" className="flex flex-col items-start gap-4 border border-loss/50 p-8">
      <Tag tone="bad">Not read</Tag>
      <p className="font-semibold">{what} could not be read just now.</p>
      <p className="max-w-[40rem] text-small text-ink-2">
        The history API or the Stellar Testnet RPC did not answer. Nothing on chain is affected; try
        again in a moment.
      </p>
      <Button size="sm" tone="outline" onClick={() => router.refresh()}>
        Try again
      </Button>
    </div>
  );
}

export function Freshness({
  currentTo,
  every,
  failing,
}: {
  currentTo: number | null;
  every: string | null;
  failing: boolean;
}) {
  return (
    <p
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-ink-2"
      aria-live="polite"
    >
      <span>
        {currentTo === null
          ? "The history service has not indexed any ledger yet."
          : `History current to ledger ${formatInteger(currentTo)}.`}
      </span>
      {every ? <span>Refreshes every {every} while this tab is open.</span> : null}
      {failing ? <span className="text-warn">The last refresh failed; retrying.</span> : null}
    </p>
  );
}
