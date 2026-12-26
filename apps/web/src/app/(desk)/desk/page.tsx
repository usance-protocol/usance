import type { Metadata } from "next";
import { PageHead, Positions } from "@/features/desk";

export const metadata: Metadata = { title: "Positions" };

export default function DeskHome() {
  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <PageHead
        learn="/docs/concepts/settlement"
        title="Your positions"
        lead="Orders, the loans you hold and owe, and what each needs next. Read live from Stellar Testnet and the history API."
      />
      <Positions />
    </div>
  );
}
