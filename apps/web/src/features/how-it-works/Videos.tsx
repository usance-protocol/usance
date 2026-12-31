import { Section } from "@/components/ui/Section";
import { VideoCard } from "@/components/ui/VideoCard";

export function Videos() {
  return (
    <Section
      id="videos"
      tone="raised"
      layout="stacked"
      label="Video guides"
      title="Watch it end to end."
      lead="Two short videos cover the same ground as this page: a plain explainer, and a technical walkthrough with sources cited."
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <VideoCard
          videoId="zIJgMmz6_nE"
          kind="Explainer"
          title="How Usance works"
          summary="A borrower and a lender: sealed bids, one rate, the term, the lend vault, AI agents, USDC from other chains and the safeguards."
          length="3:35"
        />
        <VideoCard
          videoId="eR_4JE4F9Wk"
          kind="Technical overview"
          title="Usance under the hood"
          summary="Contracts, services, clearing, settlement, the standards behind each, the live Desk, agents and CCTP."
          length="7:03"
        />
      </div>
    </Section>
  );
}
