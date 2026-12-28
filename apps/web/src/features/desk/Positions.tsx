"use client";

import { useQuery } from "@tanstack/react-query";
import type { Account, AuctionSummary, Series } from "@usance/api-schema";
import { Droplet, Gavel, HandCoins, Landmark, Wallet } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TESTNET, tokenOf } from "@/config/testnet";
import { AssetMark, Countdown } from "@/features/market";
import { fixedPoint, formatInteger, utcDay, utcTime } from "@/lib/format";
import { phaseOf, type Phase } from "@/lib/phase";
import { NotifyCard } from "./notify/NotifyControls";
import { OrderAction } from "./OrderAction";
import { RedeemAction } from "./RedeemAction";
import {
  deskKeys,
  held,
  readAllAuctions,
  readBalances,
  readHistory,
  readLoans,
  readOpenAuctions,
  readSeries,
  type LoanView,
} from "./data";
import { margin } from "./preview";
import { readSecrets, subscribeSecrets, type OrderSecret } from "./secrets";
import { Empty, ICON, Panel, Skeleton, Stat, Stats, Tag, TextLink, type Tone } from "./ui";
import { useClock } from "./useClock";
import { useConnect } from "./WalletControl";
import { useWallet } from "./wallet/useWallet";

const USDC = (value: bigint, places = 2) => `${fixedPoint(value, 7, places)} USDC`;
const NO_SECRETS: readonly OrderSecret[] = [];

const PHASE: Record<Phase, { label: string; tone: Tone }> = {
  Pending: { label: "Opens soon", tone: "plain" },
  Commit: { label: "Taking orders", tone: "accent" },
  Reveal: { label: "Revealing", tone: "warn" },
  Clearable: { label: "Clearing", tone: "warn" },
  Cleared: { label: "Cleared", tone: "good" },
  Failed: { label: "Did not clear", tone: "bad" },
  Cancelled: { label: "Cancelled", tone: "plain" },
};

const ORDER_STATUS: Record<string, string> = {
  Committed: "Sealed",
  Revealed: "Revealed",
  Settled: "Settled",
  Refunded: "Refunded",
  Voided: "Set aside",
  Cancelled: "Cancelled",
};

function timesOf(auction: AuctionSummary) {
  return {
    status: auction.status,
    commitStart: Number(auction.commitStart),
    commitEnd: Number(auction.commitEnd),
    revealEnd: Number(auction.revealEnd),
  };
}

function useSecrets(address: string | null): readonly OrderSecret[] {
  return useSyncExternalStore(
    subscribeSecrets,
    () => (address === null ? NO_SECRETS : readSecrets(address)),
    () => NO_SECRETS
  );
}

function MarketCell({ auction }: { auction: AuctionSummary | undefined }) {
  if (auction === undefined) return <span className="text-ink-2">Unknown auction</span>;
  const collateral = tokenOf(auction.collateralToken);
  return (
    <span className="flex min-w-0 items-center gap-3">
      <AssetMark code={collateral.code} size={28} />
      <span className="flex min-w-0 flex-col">
        <Link
          href={`/desk/history/${auction.id}`}
          className="truncate font-semibold hover:text-link"
        >
          {collateral.code} {auction.termDays}-day
        </Link>
        <span className="mono-87 font-mono text-[11px] text-ink-2">Auction {auction.id}</span>
      </span>
    </span>
  );
}

function Disconnected() {
  const connect = useConnect();
  const open = useQuery({
    queryKey: deskKeys.auctions(),
    queryFn: readOpenAuctions,
    refetchInterval: 30_000,
  });
  const now = useClock();
  return (
    <div className="flex flex-col gap-8">
      <Stats>
        <Stat label="USDC in wallet" value="—" detail="Connect to see your balance" />
        <Stat label="Lent" value="—" detail="Claims you hold, at face value" />
        <Stat label="Owed" value="—" detail="Debt across your loans" />
        <Stat label="Next deadline" value="—" detail="Reveals, maturities and windows" emphasis />
      </Stats>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section
          aria-labelledby="connect-heading"
          data-tour="positions"
          className="flex flex-col items-start gap-6 border border-rule bg-raised p-6 sm:p-8"
        >
          <span className="grid size-12 place-items-center bg-ink text-ground">
            <Wallet aria-hidden="true" className="size-5" {...ICON} />
          </span>
          <div className="flex flex-col gap-3">
            <h2
              id="connect-heading"
              className="text-[1.5rem] font-[480] tracking-[-0.02em] [font-stretch:112%]"
            >
              Connect a wallet to see your positions
            </h2>
            <p className="max-w-[34rem] leading-[1.6] text-ink-2">
              Your orders, the loans you hold and owe, what each will repay and when, and every
              transaction you send from here. Usance never holds your keys; your wallet signs
              everything.
            </p>
          </div>
          <ul className="grid w-full grid-cols-1 gap-px border border-rule bg-rule sm:grid-cols-3">
            {[
              ["Orders", "Sealed, revealed and settled, with the next step for each"],
              ["Loans", "What you lent, what you owe, and the safety margin"],
              ["Activity", "Each transaction tracked from signature to record"],
            ].map(([title, body]) => (
              <li key={title} className="flex flex-col gap-1.5 bg-ground p-4">
                <span className="font-semibold">{title}</span>
                <span className="text-small leading-[1.5] text-ink-2">{body}</span>
              </li>
            ))}
          </ul>
          <div className="flex w-full flex-col gap-3 sm:flex-row">
            <Button size="lg" onClick={connect}>
              <Wallet className="size-4" {...ICON} /> Connect wallet
            </Button>
            <ButtonLink href="/desk/testnet" size="lg" tone="outline">
              <Droplet className="size-4" {...ICON} /> Get Testnet funds first
            </ButtonLink>
          </div>
        </section>
        <Panel
          id="open-heading"
          title="Taking orders now"
          note="Read live from the history API"
          action={<TextLink href="/desk/lend">All auctions</TextLink>}
        >
          {open.isPending ? (
            <div className="flex flex-col gap-2 p-5">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : open.isError ? (
            <Empty title="Auctions could not be read just now.">
              The history API did not answer. It will retry by itself.
            </Empty>
          ) : open.data.auctions.length === 0 ? (
            <Empty title="No auction is open right now.">
              New auctions open on each market&apos;s calendar.
            </Empty>
          ) : (
            <ul className="flex flex-col">
              {open.data.auctions.slice(0, 6).map((auction) => {
                const phase = phaseOf(timesOf(auction), now);
                return (
                  <li
                    key={auction.id}
                    className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3 last:border-b-0 sm:px-5"
                  >
                    <MarketCell auction={auction} />
                    <span className="flex shrink-0 items-center gap-3">
                      <Tag tone={PHASE[phase].tone}>{PHASE[phase].label}</Tag>
                      <Link
                        href={`/desk/lend/${auction.id}`}
                        className="hidden text-small font-semibold text-link hover:underline sm:inline"
                      >
                        Open
                      </Link>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}

function nextDeadline(
  account: Account,
  auctions: Map<number, AuctionSummary>,
  loans: readonly LoanView[],
  now: number
): { at: number; what: string } | null {
  const candidates: { at: number; what: string }[] = [];
  for (const order of account.orders) {
    const auction = auctions.get(order.auctionId);
    if (auction === undefined || order.status !== "Committed") continue;
    const times = timesOf(auction);
    if (now < times.commitEnd)
      candidates.push({ at: times.commitEnd, what: `Orders close in auction ${auction.id}` });
    else if (now < times.revealEnd)
      candidates.push({ at: times.revealEnd, what: `Reveals close in auction ${auction.id}` });
  }
  for (const loan of loans) {
    const maturity = Number(loan.series.params.maturity);
    if (now < maturity) candidates.push({ at: maturity, what: `Loan ${loan.seriesId} is due` });
  }
  return candidates.reduce<{ at: number; what: string } | null>(
    (best, item) => (best === null || item.at < best.at ? item : best),
    null
  );
}

function OrdersPanel({
  account,
  auctions,
  secrets,
  now,
}: {
  account: Account;
  auctions: Map<number, AuctionSummary>;
  secrets: readonly OrderSecret[];
  now: number;
}) {
  const orders = [...account.orders].sort((a, b) => b.auctionId - a.auctionId);
  const live = orders.filter(
    (order) => order.status === "Committed" || order.status === "Revealed"
  );
  const done = orders.filter((order) => !live.includes(order));
  return (
    <Panel
      id="orders-heading"
      title="Orders"
      note={`${live.length} open, ${done.length} finished`}
      action={
        <span className="flex items-center gap-4">
          <TextLink href="/desk/lend">Lend</TextLink>
          <TextLink href="/desk/borrow">Borrow</TextLink>
        </span>
      }
    >
      {orders.length === 0 ? (
        <Empty
          icon={Gavel}
          title="No orders yet."
          action={
            <span className="flex flex-wrap justify-center gap-2">
              <ButtonLink href="/desk/lend" size="sm">
                <HandCoins className="size-4" {...ICON} /> Lend USDC
              </ButtonLink>
              <ButtonLink href="/desk/borrow" size="sm" tone="outline">
                <Landmark className="size-4" {...ICON} /> Borrow USDC
              </ButtonLink>
            </span>
          }
        >
          Place a sealed order to lend or borrow at a fixed rate. It shows here with its phase and
          the one step it needs next.
        </Empty>
      ) : (
        <ul className="flex flex-col">
          {[...live, ...done].map((order) => {
            const auction = auctions.get(order.auctionId);
            const phase = auction === undefined ? null : phaseOf(timesOf(auction), now);
            const secret = secrets.find((item) => item.commitment === order.commitment) ?? null;
            const usdc = tokenOf(TESTNET.usdc);
            return (
              <li
                key={`${order.auctionId}-${order.commitment}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 border-b border-rule px-4 py-4 last:border-b-0 sm:px-5"
              >
                <MarketCell auction={auction} />
                <div className="flex justify-end">
                  {auction !== undefined && phase !== null ? (
                    <OrderAction order={order} auction={auction} phase={phase} secret={secret} />
                  ) : null}
                </div>
                <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-small">
                  <Tag tone={order.side === "Offer" ? "accent" : "plain"}>
                    {order.side === "Offer" ? "Lend" : "Borrow"}
                  </Tag>
                  <span className="tabular font-semibold">
                    {fixedPoint(BigInt(order.amount), usdc.decimals ?? 7, 2)} USDC
                  </span>
                  <span className="text-ink-2">
                    {order.rateTick !== null
                      ? `at ${(order.rateTick / 100).toFixed(2)}%`
                      : secret?.automatic
                        ? "Sealed, reveals automatically"
                        : "Sealed"}
                  </span>
                  <span className="text-ink-2">{ORDER_STATUS[order.status] ?? order.status}</span>
                  {phase !== null &&
                  (order.status === "Committed" || order.status === "Revealed") ? (
                    <Tag tone={PHASE[phase].tone}>{PHASE[phase].label}</Tag>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function LendingPanel({
  account,
  series,
  now,
}: {
  account: Account;
  series: Series[];
  now: number;
}) {
  const claims = account.claims.filter((claim) => BigInt(claim.balance) > BigInt(0));
  return (
    <Panel
      id="lending-heading"
      title="Lending"
      note="Claims repaid at face value when each loan ends"
    >
      {claims.length === 0 ? (
        <Empty title="No claims held.">
          When an auction you lent in clears, its claims appear here with their face value and the
          day they repay.
        </Empty>
      ) : (
        <ul className="flex flex-col">
          {claims.map((claim) => {
            const loan = series.find((item) => item.id === claim.seriesId);
            const maturity = loan === undefined ? null : Number(loan.params.maturity);
            const due = maturity !== null && now >= maturity;
            return (
              <li
                key={claim.seriesId}
                className="flex flex-col gap-3 border-b border-rule px-4 py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex items-center gap-3">
                  <AssetMark code={tokenOf(loan?.params.collateral_token ?? "").code} size={28} />
                  <div className="flex flex-col">
                    <span className="tabular font-semibold">{USDC(BigInt(claim.balance))}</span>
                    <span className="text-small text-ink-2">
                      Auction {claim.seriesId}
                      {maturity !== null
                        ? ` · ${due ? "matured" : "repays"} ${utcDay(maturity)}`
                        : ""}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {maturity !== null && !due ? (
                    <span className="text-small text-ink-2">
                      <Countdown opensAt={maturity} done="Matured" />
                    </span>
                  ) : null}
                  <RedeemAction
                    seriesId={claim.seriesId}
                    balance={BigInt(claim.balance)}
                    ready={due}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function marginTone(ratio: number | null, maintenanceBps: number): Tone {
  if (ratio === null) return "plain";
  const floor = maintenanceBps / 100;
  if (ratio < floor) return "bad";
  if (ratio < floor + 10) return "warn";
  return "good";
}

function BorrowingPanel({ loans }: { loans: readonly LoanView[] }) {
  return (
    <Panel
      id="borrowing-heading"
      title="Borrowing"
      note="Keep collateral above the maintenance level"
    >
      {loans.length === 0 ? (
        <Empty title="No loans.">
          When a borrow order clears, the loan appears here with what you owe and its safety margin.
        </Empty>
      ) : (
        <ul className="flex flex-col">
          {loans.map((loan) => {
            const ratio = margin(loan.collateralValue, loan.debt);
            const maintenance = loan.series.params.maintenance_margin_bps;
            const tone = marginTone(ratio, maintenance);
            const fill =
              ratio === null ? 0 : Math.min(100, (ratio / ((maintenance / 100) * 1.6)) * 100);
            const collateral = tokenOf(loan.series.params.collateral_token);
            return (
              <li
                key={loan.seriesId}
                className="flex flex-col gap-3 border-b border-rule px-4 py-4 last:border-b-0 sm:px-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <AssetMark code={collateral.code} size={28} />
                    <div className="flex min-w-0 flex-col">
                      <span className="tabular font-semibold">{USDC(loan.debt)} owed</span>
                      <span className="text-small text-ink-2">
                        {fixedPoint(loan.collateral, collateral.decimals ?? 7, 2)} {collateral.code}{" "}
                        locked · due {utcDay(Number(loan.series.params.maturity))}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0">
                    <ButtonLink
                      href={`/desk/loans/${loan.seriesId}`}
                      size="sm"
                      tone="outline"
                      arrow
                    >
                      Manage
                    </ButtonLink>
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="relative h-2 bg-sunken" aria-hidden="true">
                    <span
                      className={`absolute inset-y-0 left-0 ${tone === "bad" ? "bg-loss" : tone === "warn" ? "bg-warn" : "bg-gain"}`}
                      style={{ width: `${fill}%` }}
                    />
                    <span
                      className="absolute inset-y-[-3px] w-0.5 bg-ink"
                      style={{ left: `${Math.min(100, 100 / 1.6)}%` }}
                    />
                  </div>
                  <p className="text-small text-ink-2">
                    Collateral covers{" "}
                    <span
                      className={`tabular font-semibold ${tone === "bad" ? "text-loss" : tone === "warn" ? "text-warn" : "text-ink"}`}
                    >
                      {ratio === null ? "—" : `${ratio.toFixed(1)}%`}
                    </span>{" "}
                    of the debt; a sale can start below {maintenance / 100}%.
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function VaultPanel({
  vault,
}: {
  vault: { bTokens: string; queued: unknown[]; claims: unknown[] } | null;
}) {
  const shares = vault === null ? BigInt(0) : BigInt(vault.bTokens);
  return (
    <Panel
      id="vault-heading"
      title="Lend vault"
      note="Idle USDC earns in Blend until an offer is matched"
      action={<TextLink href="/desk/vault">Open vault</TextLink>}
    >
      {vault === null ||
      (shares === BigInt(0) && vault.queued.length === 0 && vault.claims.length === 0) ? (
        <Empty title="Nothing in the vault.">
          Deposit USDC once, then queue sealed offers for coming auctions. It earns in Blend while
          it waits.
        </Empty>
      ) : (
        <dl className="grid grid-cols-3 gap-px bg-rule">
          {[
            ["Vault shares", fixedPoint(shares, 7, 2)],
            ["Queued offers", formatInteger(vault.queued.length)],
            ["Claim series", formatInteger(vault.claims.length)],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col gap-1 bg-raised px-4 py-4 sm:px-5">
              <dt className="text-small text-ink-2">{label}</dt>
              <dd className="tabular text-[1.25rem] font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  );
}

function Connected({ address }: { address: string }) {
  const now = useClock();
  const secrets = useSecrets(address);
  const balances = useQuery({
    queryKey: deskKeys.balances(address),
    queryFn: () => readBalances(address),
    refetchInterval: 30_000,
  });
  const history = useQuery({
    queryKey: deskKeys.history(address),
    queryFn: () => readHistory(address),
    refetchInterval: 15_000,
  });
  const auctions = useQuery({
    queryKey: deskKeys.allAuctions(),
    queryFn: readAllAuctions,
    refetchInterval: 30_000,
  });
  const obligationIds = (history.data?.account.obligations ?? [])
    .filter((item) => BigInt(item.debt) > BigInt(0))
    .map((item) => item.seriesId);
  const claimIds = (history.data?.account.claims ?? []).map((item) => item.seriesId);
  const loans = useQuery({
    queryKey: [...deskKeys.loans(address), ...obligationIds],
    queryFn: () => readLoans(address, obligationIds),
    enabled: history.isSuccess,
    refetchInterval: 30_000,
  });
  const claimSeries = useQuery({
    queryKey: deskKeys.series(claimIds),
    queryFn: () => readSeries(claimIds),
    enabled: history.isSuccess && claimIds.length > 0,
  });

  if (history.isPending || auctions.isPending) {
    return (
      <div className="flex flex-col gap-8" aria-busy="true" aria-label="Reading your positions">
        <div className="grid grid-cols-2 gap-px border border-rule bg-rule lg:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <div key={key} className="flex flex-col gap-3 bg-raised p-5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-3 w-32" />
            </div>
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }
  if (history.isError || auctions.isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-4 border border-loss/50 bg-raised p-6"
      >
        <Tag tone="bad">Not read</Tag>
        <p className="font-semibold">Your positions could not be read just now.</p>
        <p className="text-small text-ink-2">
          The history API or Testnet did not answer. Nothing on chain is affected.
        </p>
        <Button
          size="sm"
          tone="outline"
          onClick={() => void Promise.all([history.refetch(), auctions.refetch()])}
        >
          Try again
        </Button>
      </div>
    );
  }

  const byId = new Map(auctions.data.map((item) => [item.id, item]));
  const account = history.data.account;
  const loanList = loans.data ?? [];
  const lent = account.claims.reduce((sum, claim) => sum + BigInt(claim.balance), BigInt(0));
  const owed = loanList.reduce((sum, loan) => sum + loan.debt, BigInt(0));
  const deadline = nextDeadline(account, byId, loanList, now);
  const usdc = balances.data?.usdc;
  const ledger = history.data.status.nextLedger;

  return (
    <div className="flex flex-col gap-6 sm:gap-8">
      <NotifyCard address={address} />
      <Stats>
        <Stat
          label="USDC in wallet"
          value={
            balances.isPending ? "…" : usdc === "no-trustline" ? "No trustline" : USDC(held(usdc))
          }
          detail={
            usdc === "no-trustline" ? (
              <Link href="/desk/testnet" className="text-link underline">
                Add a USDC trustline
              </Link>
            ) : (
              "Ready to lend or repay"
            )
          }
        />
        <Stat
          label="Lent"
          value={USDC(lent)}
          detail={`${account.claims.length} claim series, at face value`}
        />
        <Stat
          label="Owed"
          value={USDC(owed)}
          detail={
            loans.isPending
              ? "Reading your loans…"
              : `${loanList.length} open ${loanList.length === 1 ? "loan" : "loans"}`
          }
        />
        <Stat
          label="Next deadline"
          emphasis
          value={deadline === null ? "None" : <Countdown opensAt={deadline.at} done="Now" />}
          detail={
            deadline === null
              ? "Nothing is waiting on you"
              : `${deadline.what}, ${utcTime(deadline.at)}`
          }
        />
      </Stats>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6" data-tour="positions">
          <OrdersPanel account={account} auctions={byId} secrets={secrets} now={now} />
          <LendingPanel account={account} series={claimSeries.data ?? []} now={now} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <BorrowingPanel loans={loanList} />
          <VaultPanel vault={history.data.vault} />
        </div>
      </div>
      <p className="text-small text-ink-2" aria-live="polite">
        {ledger === null
          ? "The history service has not indexed a ledger yet."
          : `History current to ledger ${formatInteger(ledger - 1)}; refreshes every 15 seconds while this tab is open.`}
      </p>
    </div>
  );
}

export function Positions() {
  const wallet = useWallet();
  if (wallet.status === "checking") {
    return <Skeleton className="h-96" />;
  }
  return wallet.address === null ? <Disconnected /> : <Connected address={wallet.address} />;
}
