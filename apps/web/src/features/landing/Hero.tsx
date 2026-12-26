import Link from "next/link";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { Container } from "@/components/ui/Container";
import { ButtonLink } from "@/components/ui/Button";
import { VideoLink } from "@/components/ui/VideoDialog";
import { Countdown, type NextAuction } from "@/features/market";
import { SplitHeading } from "@/features/motion";
import { MarkScene } from "./MarkScene";

export function Hero({ next }: { next: NextAuction | null }) {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden bg-ground">
      <Container className="grid grid-cols-1 gap-14 pt-[clamp(3rem,9vh,6.5rem)] pb-[clamp(3rem,8vh,5.5rem)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-[clamp(3rem,6vw,7rem)]">
        <div className="flex flex-col gap-8">
          <SplitHeading
            id="hero-heading"
            as="h1"
            immediate
            stretch
            lines
            className="display-1 text-[clamp(2.6rem,4.6vw,4.4rem)]"
            mutedClassName="text-link"
            parts={[
              { text: "Fixed-rate loans,", line: 0 },
              { text: "set by a", line: 1 },
              { text: "fair", line: 1, muted: true },
              { text: "auction.", line: 2, muted: true },
            ]}
          />
          <p className="max-w-[28rem] text-[1.1875rem] leading-[1.6] text-ink-2">
            Borrow or lend USDC on Stellar at one rate, fixed until the loan ends.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <ButtonLink href="/desk" arrow>
              Launch app
            </ButtonLink>
            <ButtonLink href="/how-it-works" tone="outline">
              How it works
            </ButtonLink>
          </div>
          <VideoLink videoId="qqXx-rpBMJA" title="How Usance works">
            See how it works
          </VideoLink>
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-rule pt-5 text-small text-ink-3">
            <li className="flex items-center gap-2">
              <BrandIcon brand="stellar" className="size-3.5" />
              Built on Stellar
            </li>
            <li className="flex items-center gap-2">
              <span className="size-1.5 bg-ink-3" />
              <Link href="/live" className="hover:text-ink">
                Contracts on Stellar Testnet
              </Link>
            </li>
            <li className="flex items-center gap-2">
              <span className="size-1.5 bg-cobalt" />
              {next === null ? (
                "Live on Stellar Testnet"
              ) : (
                <span>
                  Next {next.termDays}-day auction on Testnet in{" "}
                  <span className="font-semibold text-ink">
                    <Countdown opensAt={next.opensAt} />
                  </span>
                </span>
              )}
            </li>
          </ul>
        </div>
        <div className="relative mx-auto w-full max-w-[38rem] lg:mr-0">
          <div
            aria-hidden="true"
            className="absolute inset-[8%] bg-[radial-gradient(closest-side,rgb(214_204_182/0.55),transparent)] dark:bg-[radial-gradient(closest-side,rgb(47_91_255/0.16),transparent)]"
          />
          <MarkScene />
        </div>
      </Container>
    </section>
  );
}
