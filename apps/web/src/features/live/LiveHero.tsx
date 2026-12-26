import { Container } from "@/components/ui/Container";
import { SplitHeading } from "@/features/motion";
import { LEDGER, tally, type LiveState } from "./parts";
import { StateTag } from "./StateTag";

const NOTE: Record<LiveState, string> = {
  live: "Deployed or working against Stellar Testnet now",
  built: "Written and tested, not yet running for the public",
  planned: "Still to come, or waiting on outside work",
};

export function LiveHero() {
  const counts = tally(LEDGER);
  return (
    <section aria-labelledby="live-heading" className="bg-ground">
      <Container className="flex flex-col gap-14 pt-[clamp(4rem,10vh,7rem)] pb-[clamp(3rem,6vw,5rem)]">
        <div className="flex flex-col gap-8">
          <p className="text-[0.9375rem] font-medium text-link">What is live</p>
          <SplitHeading
            id="live-heading"
            as="h1"
            immediate
            className="display-1 max-w-[16ch] text-[clamp(2.6rem,4.6vw,4.4rem)]"
            parts={[{ text: "What runs today, and what does not yet." }]}
          />
          <p className="max-w-[40rem] text-[1.1875rem] leading-[1.6] text-ink-2">
            The protocol&apos;s state, read live from Stellar Testnet, and every part of Usance
            sorted by whether it runs today, is built but not yet running, or is still to come.
            Nothing here uses real money.
          </p>
        </div>
        <dl className="grid grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-3">
          {(["live", "built", "planned"] as const).map((state) => (
            <div key={state} className="flex flex-col gap-3 bg-raised p-6">
              <dt>
                <StateTag state={state} />
              </dt>
              <dd className="tabular text-[2.5rem] leading-none font-[480] tracking-[-0.03em] [font-stretch:112%]">
                {counts[state]}
              </dd>
              <dd className="text-small text-ink-2">{NOTE[state]}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
