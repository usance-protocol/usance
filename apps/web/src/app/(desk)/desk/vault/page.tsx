import type { Metadata } from "next";
import { PageHead, VaultScreen } from "@/features/desk";

export const metadata: Metadata = { title: "Lend vault" };

export default function DeskVault() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        title="Lend vault"
        lead="Deposit USDC once. It earns in Blend while it waits, and your queued sealed offers are committed for you when each auction opens."
      />
      <VaultScreen />
    </div>
  );
}
