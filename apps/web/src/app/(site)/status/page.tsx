import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { Governance, Status, StatusSkeleton } from "@/features/status";

export const metadata: Metadata = {
  title: "Contracts and status",
  description:
    "Usance's contracts on Stellar, whether the market is open, the latest ledger and how far the indexer has read. Stellar Testnet.",
  alternates: { canonical: "/status" },
};

export default function StatusPage() {
  return (
    <>
      <Container className="flex flex-col gap-16 pt-20 pb-28 md:pt-28">
        <header className="flex max-w-4xl flex-col gap-6">
          <h1 className="stretch-118 text-display">
            Contracts <span className="text-ink-2">and status.</span>
          </h1>
          <p className="max-w-2xl text-[1.1875rem] text-ink-2">
            What Usance runs on right now: the contracts, whether the market is open, and how
            closely the public record follows the chain.
          </p>
        </header>
        <Suspense fallback={<StatusSkeleton />}>
          <Status />
        </Suspense>
      </Container>
      <Governance />
    </>
  );
}
