import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { TESTNET } from "@/config/testnet";
import { AssetMark, Countdown } from "@/features/market";
import { explorerContractUrl, shortAddress, utcDay, utcTime } from "@/lib/format";
import { DeskAction } from "./DeskAction";
import { bpsText, marketName, nextDeadline, phaseInfo, timeline, type StepState } from "./describe";
import {
  amount,
  Heading,
  PhaseTag,
  rate,
  SkeletonRows,
  SkeletonVitals,
  Tag,
  Vital,
  Vitals,
} from "./parts";
import { OrdersTable, Transactions } from "./AuctionOrders";
import type { AuctionDetail, Phase } from "./types";

type Detailed = AuctionDetail & { phase: Phase };

const STEP_TAG: Record<StepState, { label: string; tone: "good" | "accent" | "plain" | "bad" }> = {
  done: { label: "Done", tone: "good" },
  now: { label: "Next", tone: "accent" },
  next: { label: "Later", tone: "plain" },
  skipped: { label: "Not reached", tone: "plain" },
};

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-rule py-4">
      <dt className="text-ink-2">{term}</dt>
      <dd className="tabular text-right font-semibold">{children}</dd>
    </div>
  );
}

function Explorer({ id, label }: { id: string; label: string }) {
  return (
    <a
      href={explorerContractUrl("testnet", id)}
      className="mono-87 font-mono text-[12px] text-link underline-offset-4 hover:underline"
    >
      {shortAddress(id)}
      <span className="sr-only">, {label} in the block explorer</span>
    </a>
  );
}

function Lead({ auction }: { auction: Detailed }) {
  const info = phaseInfo(auction.phase);
  return (
    <>
      A {auction.termDays}-day loan market in {auction.purchase.code}, secured by{" "}
      {auction.collateral.code}. {info.note}
      {auction.listed ? "" : " This was a short test run, outside the listed loan lengths."}
    </>
  );
}

export function AuctionHero({ auction }: { auction: Detailed }) {
  const deadline = nextDeadline(auction);
  const takingOrders = auction.phase === "Commit" || auction.phase === "Pending";
  return (
    <section aria-labelledby="auction-heading" className="bg-ground">
      <Container className="flex flex-col gap-12 pt-[clamp(3rem,8vh,6rem)] pb-[clamp(3rem,6vw,5rem)]">
        <nav aria-label="Breadcrumb" className="text-small text-ink-2">
          <Link href="/auctions" className="text-link underline-offset-4 hover:underline">
            Auctions
          </Link>
          <span aria-hidden="true"> / </span>
          <span>Auction {auction.id}</span>
        </nav>
        <div className="flex flex-col gap-7">
          <div className="flex flex-wrap items-center gap-4">
            <AssetMark code={auction.collateral.code} size={40} />
            <PhaseTag phase={auction.phase} />
            {auction.listed ? null : <Tag tone="plain">Test run</Tag>}
          </div>
          <h1
            id="auction-heading"
            className="display-1 max-w-[18ch] text-[clamp(2.4rem,4.4vw,4.2rem)]"
          >
            {marketName(auction)} auction {auction.id}
          </h1>
          <p className="max-w-[42rem] text-[1.1875rem] leading-[1.6] text-ink-2">
            <Lead auction={auction} />
          </p>
          {takingOrders ? (
            <div className="flex flex-wrap gap-3">
              <DeskAction href={`/desk/lend/${auction.id}`} label="Lend on the Desk" />
              <DeskAction
                href={`/desk/borrow/${auction.id}`}
                label="Borrow on the Desk"
                tone="outline"
              />
            </div>
          ) : null}
        </div>
        <Vitals>
          <Vital
            label={deadline ? deadline.label : "Phase"}
            value={
              deadline ? (
                <Countdown opensAt={deadline.at} done="Moving to the next step" />
              ) : (
                phaseInfo(auction.phase).label
              )
            }
            detail={
              deadline ? utcTime(deadline.at) : "From the auction's status and its window times"
            }
          />
          <Vital
            label="Clearing rate"
            value={auction.rateBp === null ? "Not set" : rate(auction.rateBp)}
            detail={
              auction.rateBp === null
                ? "One rate for everyone, set when reveals close"
                : "A year, on a 360-day count, for every matched order"
            }
          />
          <Vital
            label="Matched"
            value={
              auction.matched === null ? "None yet" : amount(auction.matched, auction.purchase)
            }
            detail={`Needs at least ${amount(auction.terms.minFunding, auction.purchase)} to clear`}
          />
          <Vital
            label="Loans end"
            value={
              auction.phase === "Failed" || auction.phase === "Cancelled"
                ? "No loans"
                : utcDay(auction.maturity)
            }
            detail={`${auction.termDays} ${auction.termDays === 1 ? "day" : "days"} after reveals close`}
          />
        </Vitals>
      </Container>
    </section>
  );
}

function Timeline({ auction }: { auction: Detailed }) {
  return (
    <ol className="grid grid-cols-1 gap-px border border-rule bg-rule md:grid-cols-4">
      {timeline(auction, auction.maturity).map((step) => (
        <li key={step.label} className="flex flex-col gap-3 bg-raised p-6">
          <Tag tone={STEP_TAG[step.state].tone}>{STEP_TAG[step.state].label}</Tag>
          <p className="font-semibold">{step.label}</p>
          <p className="text-small text-ink-2">
            <time dateTime={new Date(step.at * 1000).toISOString()}>{utcTime(step.at)}</time>
          </p>
        </li>
      ))}
    </ol>
  );
}

function revealedOpen(auction: Detailed): boolean {
  return auction.phase !== "Pending" && auction.phase !== "Commit";
}

export function AuctionBody({ auction }: { auction: Detailed }) {
  const { terms, purchase } = auction;
  return (
    <Container className="flex flex-col gap-20 pb-24">
      <section aria-labelledby="timeline-heading" className="flex flex-col gap-6">
        <Heading
          id="timeline-heading"
          title="Timeline"
          note="Each step happens at a fixed time set when the auction was created. Times in UTC."
        />
        <Timeline auction={auction} />
      </section>

      <div className="grid grid-cols-1 gap-16 lg:grid-cols-2">
        <section aria-labelledby="orders-heading" className="flex flex-col gap-6">
          <Heading id="orders-heading" title="Orders" />
          <dl>
            <Row term="Lenders' offers revealed">
              {revealedOpen(auction)
                ? amount(auction.revealed.offers, purchase)
                : "After orders close"}
            </Row>
            <Row term="Borrowers' bids revealed">
              {revealedOpen(auction)
                ? amount(auction.revealed.bids, purchase)
                : "After orders close"}
            </Row>
            <Row term="Clearing rate">
              {auction.rateBp === null ? "Not set" : rate(auction.rateBp)}
            </Row>
            <Row term="Matched">
              {auction.matched === null ? "None" : amount(auction.matched, purchase)}
            </Row>
          </dl>
        </section>

        <section aria-labelledby="terms-heading" className="flex flex-col gap-6">
          <Heading id="terms-heading" title="Market terms" />
          <dl>
            <Row term="Collateral to open a loan">
              {bpsText(terms.initialMarginBps)} of the debt
            </Row>
            <Row term="Collateral to keep it open">
              {bpsText(terms.maintenanceMarginBps)} of the debt
            </Row>
            <Row term="Reveal bond">{bpsText(terms.bondBps)} of the order</Row>
            <Row term="Servicing fee">{bpsText(terms.servicingFeeBps)} a year</Row>
            <Row term="Liquidation penalty">{bpsText(terms.penaltyBps)}</Row>
            <Row term="Smallest order">{amount(terms.minOrder, purchase)}</Row>
            <Row term="Highest rate allowed">{rate(terms.rateCapBp)}</Row>
          </dl>
        </section>
      </div>

      <section aria-labelledby="order-list-heading" className="flex flex-col gap-6">
        <Heading
          id="order-list-heading"
          title="Every order"
          note="Amounts are public when an order is placed; each rate shows once it is revealed."
        />
        <OrdersTable orders={auction.orders} purchase={purchase} />
      </section>

      {auction.series ? (
        <section aria-labelledby="loans-heading" className="flex flex-col gap-6">
          <Heading
            id="loans-heading"
            title="Loans from this auction"
            note="Read from the claim locker, which holds the collateral and pays lenders at the end."
          />
          <Vitals>
            <Vital
              label="Lent"
              value={amount(auction.series.lent, purchase)}
              detail="Paid to borrowers at clearing"
            />
            <Vital
              label="Owed back"
              value={amount(auction.series.debt, purchase)}
              detail="Principal plus interest still due"
            />
            <Vital
              label="Held for lenders"
              value={amount(auction.series.collected, purchase)}
              detail="Repaid or recovered, not yet redeemed"
            />
            <Vital
              label="Collateral sales"
              value={auction.series.salesStarted}
              detail={`Started on loans from this auction; ${auction.series.openSales} open now`}
            />
          </Vitals>
        </section>
      ) : null}

      <Transactions transactions={auction.transactions} />

      <section aria-labelledby="contracts-heading" className="flex flex-col gap-4">
        <Heading id="contracts-heading" title="On chain" />
        <dl className="grid grid-cols-1 gap-x-10 sm:grid-cols-3">
          <Row term="Auction contract">
            <Explorer id={TESTNET.contracts.auction} label="the auction contract" />
          </Row>
          <Row term={auction.collateral.code}>
            <Explorer id={auction.collateral.id} label={auction.collateral.code} />
          </Row>
          <Row term={auction.purchase.code}>
            <Explorer id={auction.purchase.id} label={auction.purchase.code} />
          </Row>
        </dl>
      </section>
    </Container>
  );
}

export function AuctionSkeleton() {
  return (
    <Container className="py-24">
      <div
        className="flex flex-col gap-14"
        aria-busy="true"
        aria-label="Reading the auction from Testnet"
      >
        <span className="block h-14 w-2/3 bg-sunken" />
        <SkeletonVitals />
        <SkeletonRows rows={4} />
      </div>
    </Container>
  );
}
