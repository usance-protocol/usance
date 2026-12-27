"use client";

import { useQuery } from "@tanstack/react-query";
import type { AuctionDetail } from "@usance/api-schema";
import {
  auction as auctionContract,
  commitment as commitmentOf,
  newSalt,
  sealRate,
} from "@usance/sdk";
import { Download, Gavel, LayoutDashboard, Plus, RotateCw, ScrollText, Wallet } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TESTNET, tokenOf } from "@/config/testnet";
import { AssetMark, Countdown } from "@/features/market";
import { fixedPoint, utcTime } from "@/lib/format";
import { phaseOf, type Phase } from "@/lib/phase";
import { build, refusalOf } from "./actions";
import { parseRate, parseUnits, unitsText } from "./amount";
import {
  deskKeys,
  held,
  readAuction,
  readAuctionKey,
  readBalances,
  readPrice,
  type Holding,
} from "./data";
import { borrowPreview, collateralValue, lendPreview, type Price, type Terms } from "./preview";
import { downloadSecret, saveSecret, toHex, type OrderSecret } from "./secrets";
import { TxPanel } from "./tx/TxPanel";
import { useTransaction } from "./tx/useTransaction";
import { days, ICON, Row, Skeleton, Tag, type Tone } from "./ui";
import { useClock } from "./useClock";
import { useConnect } from "./WalletControl";
import { useWallet } from "./wallet/useWallet";

type Side = "lend" | "borrow";

const PHASE: Record<Phase, { label: string; tone: Tone }> = {
  Pending: { label: "Opens soon", tone: "plain" },
  Commit: { label: "Taking orders", tone: "accent" },
  Reveal: { label: "Revealing", tone: "warn" },
  Clearable: { label: "Clearing", tone: "warn" },
  Cleared: { label: "Cleared", tone: "good" },
  Failed: { label: "Did not clear", tone: "bad" },
  Cancelled: { label: "Cancelled", tone: "plain" },
};

const usdc = (value: bigint, places = 2) => `${fixedPoint(value, 7, places)} USDC`;
const pct = (ticks: number) => `${(ticks / 100).toFixed(2)}%`;
const bps = (value: number) =>
  value % 100 === 0 ? `${value / 100}%` : `${(value / 100).toFixed(2)}%`;

function termsOf(detail: AuctionDetail): Terms {
  return {
    termDays: detail.config.term_days,
    bondBps: detail.config.bond_bps,
    initialMarginBps: detail.config.initial_margin_bps,
    maintenanceMarginBps: detail.config.maintenance_margin_bps,
    servicingFeeBps: detail.config.servicing_fee_bps,
    rateCapTicks: detail.config.rate_cap_ticks,
  };
}

function Field({
  id,
  label,
  hint,
  suffix,
  value,
  onChange,
  invalid,
  action,
}: {
  id: string;
  label: string;
  hint: ReactNode;
  suffix: string;
  value: string;
  onChange: (value: string) => void;
  invalid: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[0.9375rem] font-semibold">
          {label}
        </label>
        {action}
      </div>
      <div
        className={`flex h-14 items-center border bg-ground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus ${invalid ? "border-loss" : "border-rule-strong"}`}
      >
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={invalid}
          aria-describedby={`${id}-hint`}
          placeholder="0"
          className="tabular h-full min-w-0 flex-1 bg-transparent px-4 text-[1.375rem] font-semibold outline-none placeholder:text-ink-3"
        />
        <span className="mono-87 shrink-0 px-4 font-mono text-[12px] tracking-[0.08em] text-ink-2 uppercase">
          {suffix}
        </span>
      </div>
      <p id={`${id}-hint`} className={`text-small ${invalid ? "text-loss" : "text-ink-2"}`}>
        {hint}
      </p>
    </div>
  );
}

function MaxButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-small font-semibold text-link underline-offset-4 hover:underline"
    >
      {children}
    </button>
  );
}

function RevealChoice({
  automatic,
  onChange,
}: {
  automatic: boolean;
  onChange: (automatic: boolean) => void;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2">
      <legend className="mb-2 text-[0.9375rem] font-semibold">How your rate is revealed</legend>
      {[
        {
          value: true,
          title: "Automatically",
          body: "Your rate is sealed to a public time-lock that opens when orders close; the keeper then reveals it for you. The service can read your rate from that moment.",
        },
        {
          value: false,
          title: "By me",
          body: "You reveal it yourself during the reveal window, from this browser or the secret file. Miss the window and the bond is lost.",
        },
      ].map((option) => (
        <label
          key={option.title}
          className={`flex cursor-pointer gap-3 border p-4 transition-colors ${automatic === option.value ? "border-accent bg-raised" : "border-rule-strong hover:bg-sunken"}`}
        >
          <input
            type="radio"
            name="reveal"
            checked={automatic === option.value}
            onChange={() => onChange(option.value)}
            className="mt-1 size-4 accent-[var(--color-accent)]"
          />
          <span className="flex flex-col gap-1">
            <span className="font-semibold">{option.title}</span>
            <span className="text-small leading-[1.5] text-ink-2">{option.body}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function Header({ detail, phase, side }: { detail: AuctionDetail; phase: Phase; side: Side }) {
  const collateral = tokenOf(detail.collateralToken);
  const deadline =
    phase === "Pending"
      ? { label: "Orders open in", at: Number(detail.commitStart) }
      : phase === "Commit"
        ? { label: "Orders close in", at: Number(detail.commitEnd) }
        : phase === "Reveal"
          ? { label: "Reveals close in", at: Number(detail.revealEnd) }
          : null;
  return (
    <section aria-labelledby="order-heading" className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-small text-ink-2">
        <Link href={`/desk/${side}`} className="text-link hover:underline">
          {side === "lend" ? "Lend" : "Borrow"}
        </Link>
        <span aria-hidden="true"> / </span>
        Auction {detail.id}
      </nav>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-4">
          <AssetMark code={collateral.code} size={48} />
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Tag tone={PHASE[phase].tone}>{PHASE[phase].label}</Tag>
              <span className="text-small text-ink-2">
                {side === "lend" ? `Secured by ${collateral.code}` : `${detail.termDays}-day loan`}{" "}
                · Auction {detail.id}
              </span>
            </div>
            <h1
              id="order-heading"
              className="text-[clamp(1.75rem,3.2vw,2.5rem)] leading-none font-[480] tracking-[-0.03em] [font-stretch:112%]"
            >
              {side === "lend"
                ? `Lend USDC for ${days(detail.termDays)}`
                : `Borrow USDC against ${collateral.code}`}
            </h1>
          </div>
        </div>
        {deadline !== null ? (
          <div className="flex flex-col gap-1 border-l-2 border-accent pl-4">
            <span className="text-small text-ink-2">{deadline.label}</span>
            <span className="text-[1.75rem] leading-none font-[480] [font-stretch:112%]">
              <Countdown opensAt={deadline.at} done="Moving on" />
            </span>
            <span className="text-small text-ink-2">{utcTime(deadline.at)}</span>
          </div>
        ) : null}
      </div>
      <dl className="grid grid-cols-2 gap-px border border-rule bg-rule sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["Smallest order", usdc(BigInt(detail.config.min_order))],
          ["Highest rate", pct(detail.config.rate_cap_ticks)],
          ["Reveal bond", bps(detail.config.bond_bps)],
          ["Collateral to open", bps(detail.config.initial_margin_bps)],
          ["Collateral to keep", bps(detail.config.maintenance_margin_bps)],
          ["Servicing fee", `${bps(detail.config.servicing_fee_bps)} a year`],
        ].map(([term, value]) => (
          <div key={term} className="flex flex-col gap-1 bg-raised px-4 py-3">
            <dt className="text-[12px] text-ink-2">{term}</dt>
            <dd className="tabular font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function blockerFor({
  connected,
  wrongNetwork,
  phase,
  amount,
  rate,
  minOrder,
  rateCap,
  usdcHolding,
  needUsdc,
  collateralHolding,
  collateral,
  collateralNeeded,
  side,
}: {
  connected: boolean;
  wrongNetwork: boolean;
  phase: Phase;
  amount: bigint | null;
  rate: number | null;
  minOrder: bigint;
  rateCap: number;
  usdcHolding: Holding | undefined;
  needUsdc: bigint;
  collateralHolding: Holding | undefined;
  collateral: bigint | null;
  collateralNeeded: bigint | null;
  side: Side;
}): string | null {
  if (!connected) return "Connect a wallet to order";
  if (wrongNetwork) return "Switch your wallet to Testnet";
  if (phase !== "Commit")
    return phase === "Pending" ? "Orders are not open yet" : "This auction no longer takes orders";
  if (amount === null || amount === BigInt(0)) return "Enter an amount";
  if (amount < minOrder) return `The smallest order is ${usdc(minOrder)}`;
  if (rate === null || rate < 1) return "Enter a rate";
  if (rate > rateCap) return `The highest rate is ${pct(rateCap)}`;
  if (usdcHolding === "no-trustline") return "Add a USDC trustline first";
  if (held(usdcHolding) < needUsdc) return "Not enough USDC in your wallet";
  if (side === "borrow") {
    if (collateralHolding === "no-trustline") return "Add a trustline for the collateral";
    if (collateral === null || collateral === BigInt(0)) return "Enter the collateral";
    if (collateralNeeded !== null && collateral < collateralNeeded)
      return "Not enough collateral for this amount";
    if (held(collateralHolding) < collateral) return "Not enough collateral in your wallet";
  }
  return null;
}

function OrderForm({
  detail,
  phase,
  initialSide,
}: {
  detail: AuctionDetail;
  phase: Phase;
  initialSide: Side;
}) {
  const wallet = useWallet();
  const connect = useConnect();
  const address = wallet.address;
  const side = initialSide;
  const [amountText, setAmountText] = useState("");
  const [rateText, setRateText] = useState("");
  const [collateralText, setCollateralText] = useState("");
  const [automatic, setAutomatic] = useState(true);
  const [salt, setSalt] = useState<Uint8Array>(() => newSalt());
  const [downloaded, setDownloaded] = useState(false);
  const terms = termsOf(detail);
  const collateralToken = tokenOf(detail.collateralToken);
  const collateralDecimals = collateralToken.decimals ?? 7;

  const balances = useQuery({
    queryKey: deskKeys.balances(address ?? "none"),
    queryFn: () => readBalances(address ?? ""),
    enabled: address !== null,
    refetchInterval: 30_000,
  });
  const scope = useQuery({
    queryKey: deskKeys.auctionKey(detail.id),
    queryFn: () => readAuctionKey(detail.id),
    staleTime: Number.POSITIVE_INFINITY,
  });
  const price = useQuery({
    queryKey: deskKeys.price(detail.collateralToken),
    queryFn: () => readPrice(detail.collateralToken),
    refetchInterval: 30_000,
  });

  const amount = parseUnits(amountText, 7);
  const rate = parseRate(rateText);
  const collateral = parseUnits(collateralText, collateralDecimals);
  const lend = amount !== null && rate !== null ? lendPreview(amount, rate, terms) : null;
  const oracle: Price | null = price.data ?? null;
  const borrow =
    amount !== null && rate !== null && oracle !== null
      ? borrowPreview(amount, rate, terms, oracle, { collateral: collateralDecimals, purchase: 7 })
      : null;
  const usdcHolding = balances.data?.usdc;
  const collateralHolding = balances.data?.collateral[detail.collateralToken];
  const needUsdc = side === "lend" ? (lend?.total ?? BigInt(0)) : (borrow?.bond ?? BigInt(0));
  const ruled = blockerFor({
    connected: address !== null,
    wrongNetwork: wallet.network === "other",
    phase,
    amount,
    rate,
    minOrder: BigInt(detail.config.min_order),
    rateCap: terms.rateCapTicks,
    usdcHolding,
    needUsdc,
    collateralHolding,
    collateral,
    collateralNeeded: borrow?.collateral ?? null,
    side,
  });
  const blocker =
    ruled ??
    (scope.isPending
      ? "Reading the auction…"
      : scope.isError
        ? "The auction could not be read; refresh"
        : null);

  const secret = (owner: string, at: number): { secret: OrderSecret; commitment: Uint8Array } => {
    const commitment = commitmentOf({
      networkPassphrase: TESTNET.networkPassphrase,
      auction: TESTNET.contracts.auction,
      key: scope.data ?? { auctionId: detail.id },
      owner,
      side: side === "lend" ? "Offer" : "Bid",
      rateTick: rate ?? 0,
      salt,
    });
    return {
      commitment,
      secret: {
        commitment: toHex(commitment),
        auctionId: detail.id,
        side: side === "lend" ? "Offer" : "Bid",
        rateTick: rate ?? 0,
        salt: toHex(salt),
        automatic,
        amount: (amount ?? BigInt(0)).toString(),
        at,
      },
    };
  };

  const label =
    side === "lend"
      ? `Lend ${usdc(amount ?? BigInt(0))} in auction ${detail.id}`
      : `Borrow ${usdc(amount ?? BigInt(0))} in auction ${detail.id}`;

  const tx = useTransaction(address, {
    label,
    errors: auctionContract.Error,
    build: async (owner, at) => {
      const made = secret(owner, at);
      const sealed = automatic
        ? await sealRate({ rateTick: rate ?? 0, salt, commitEnd: BigInt(detail.commitEnd) })
        : null;
      const action =
        side === "lend"
          ? build.lend(detail.id, amount ?? BigInt(0), made.commitment, sealed)
          : build.borrow(
              detail.id,
              amount ?? BigInt(0),
              collateral ?? BigInt(0),
              made.commitment,
              sealed
            );
      return action.build(owner, at);
    },
    refusal: refusalOf,
    beforeSign: (owner, at) => saveSecret(owner, secret(owner, at).secret),
    invalidate: [["desk", address ?? "none"], deskKeys.auction(detail.id)],
  });

  function restart() {
    tx.reset();
    setSalt(newSalt());
    setDownloaded(false);
  }

  const reviewing = tx.state.step === "review" && tx.state.status === "waiting";
  const editable = tx.state.status === "idle";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8">
      <section
        aria-labelledby="form-heading"
        className="flex flex-col gap-6 border border-rule bg-raised p-4 sm:p-6"
      >
        <h2 id="form-heading" className="sr-only">
          Your order
        </h2>
        <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-6 disabled:opacity-70">
          <Field
            id="amount"
            label={side === "lend" ? "Amount to lend" : "Amount to borrow"}
            suffix="USDC"
            value={amountText}
            onChange={setAmountText}
            invalid={amountText !== "" && amount === null}
            hint={
              amountText !== "" && amount === null
                ? "Use digits, up to 7 decimal places."
                : address === null
                  ? `At least ${usdc(BigInt(detail.config.min_order))}.`
                  : usdcHolding === "no-trustline"
                    ? "This account has no USDC trustline yet."
                    : `You have ${usdc(held(usdcHolding))}. At least ${usdc(BigInt(detail.config.min_order))}.`
            }
            action={
              side === "lend" && typeof usdcHolding === "bigint" && usdcHolding > BigInt(0) ? (
                <MaxButton
                  onClick={() => {
                    const room = (usdcHolding * BigInt(10_000)) / BigInt(10_000 + terms.bondBps);
                    setAmountText(unitsText(room, 7));
                  }}
                >
                  Use most
                </MaxButton>
              ) : null
            }
          />
          <Field
            id="rate"
            label={side === "lend" ? "Lowest rate you accept" : "Highest rate you accept"}
            suffix="% a year"
            value={rateText}
            onChange={setRateText}
            invalid={rateText !== "" && rate === null}
            hint={
              side === "lend"
                ? "You lend at the clearing rate if it is at or above this; it stays sealed until the reveal."
                : `You borrow at the clearing rate if it is at or below this, up to ${pct(terms.rateCapTicks)}.`
            }
          />
          {side === "borrow" ? (
            <Field
              id="collateral"
              label={`Collateral to lock`}
              suffix={collateralToken.code}
              value={collateralText}
              onChange={setCollateralText}
              invalid={collateralText !== "" && collateral === null}
              hint={
                oracle === null
                  ? price.isPending
                    ? "Reading today's price…"
                    : "The oracle has no fresh price right now, so collateral cannot be valued."
                  : collateral !== null
                    ? `Worth ${usdc(collateralValue(collateral, oracle, collateralDecimals, 7))} today. You hold ${fixedPoint(held(collateralHolding), collateralDecimals, 2)} ${collateralToken.code}.`
                    : `You hold ${fixedPoint(held(collateralHolding), collateralDecimals, 2)} ${collateralToken.code}.`
              }
              action={
                borrow !== null ? (
                  <MaxButton
                    onClick={() =>
                      setCollateralText(unitsText(borrow.collateral, collateralDecimals))
                    }
                  >
                    Use the minimum
                  </MaxButton>
                ) : null
              }
            />
          ) : null}
          <RevealChoice automatic={automatic} onChange={setAutomatic} />
        </fieldset>
      </section>

      <div className="flex flex-col gap-6 lg:sticky lg:top-28 lg:self-start">
        <section
          aria-labelledby="preview-heading"
          className="flex flex-col gap-3 border border-rule bg-raised p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <h2 id="preview-heading" className="font-semibold">
              What happens
            </h2>
            <Tag>Live preview</Tag>
          </div>
          {side === "lend" ? (
            <dl className="flex flex-col">
              <Row term="You lend">{lend === null ? "—" : usdc(lend.total - lend.bond)}</Row>
              <Row term={`Reveal bond (${bps(terms.bondBps)})`}>
                {lend === null ? "—" : usdc(lend.bond)}
              </Row>
              <Row term="Taken from your wallet now" strong>
                {lend === null ? "—" : usdc(lend.total)}
              </Row>
              <Row term={`Back after maturity, at least (${days(detail.termDays)})`} strong>
                {lend === null ? "—" : usdc(lend.faceAtMin)}
              </Row>
              <Row term="If you are not matched">Everything back, bond included</Row>
            </dl>
          ) : (
            <dl className="flex flex-col">
              <Row term="You receive at clearing">
                {borrow === null ? "—" : usdc(borrow.receive)}
              </Row>
              <Row term={`Servicing fee (${bps(terms.servicingFeeBps)} a year)`}>
                {borrow === null ? "—" : usdc(borrow.fee)}
              </Row>
              <Row term={`Collateral needed at ${pct(terms.rateCapTicks)} cap`}>
                {borrow === null
                  ? "—"
                  : `${fixedPoint(borrow.collateral, collateralDecimals, 4)} ${collateralToken.code}`}
              </Row>
              <Row term={`Reveal bond (${bps(terms.bondBps)})`}>
                {borrow === null ? "—" : usdc(borrow.bond)}
              </Row>
              <Row term="The most you could repay" strong>
                {borrow === null ? "—" : usdc(borrow.owedAtMax)}
              </Row>
              <Row term="If you are not matched">Collateral and bond back</Row>
            </dl>
          )}
        </section>

        {address === null ? (
          <div className="flex flex-col gap-3 border border-rule bg-raised p-5">
            <p className="text-small text-ink-2">
              Connect a wallet to place this order. Nothing is sent until you confirm.
            </p>
            <Button size="lg" full onClick={connect}>
              <Wallet className="size-4" {...ICON} /> Connect wallet
            </Button>
          </div>
        ) : (
          <TxPanel
            state={tx.state}
            fee={tx.fee}
            blocker={blocker}
            confirmBlocker={
              !automatic && reviewing && !downloaded ? "Download your secret first" : null
            }
            idleLabel={side === "lend" ? "Review lending order" : "Review borrowing order"}
            review={
              <div className="flex flex-col gap-3">
                <dl className="flex flex-col">
                  <Row term="Order">
                    {side === "lend" ? "Lend" : "Borrow"} {usdc(amount ?? BigInt(0))}
                  </Row>
                  <Row term={side === "lend" ? "Lowest rate" : "Highest rate"}>
                    {rate === null ? "—" : pct(rate)}
                  </Row>
                  <Row term="Reveal">
                    {automatic ? "Automatic, by the keeper" : "By you, in the reveal window"}
                  </Row>
                </dl>
                {!automatic ? (
                  <Button
                    size="md"
                    tone={downloaded ? "outline" : "ink"}
                    onClick={() => {
                      if (address === null) return;
                      downloadSecret(
                        address,
                        secret(address, Math.floor(Date.now() / 1000)).secret
                      );
                      setDownloaded(true);
                    }}
                  >
                    <Download className="size-4" {...ICON} />{" "}
                    {downloaded ? "Secret downloaded" : "Download your secret"}
                  </Button>
                ) : null}
              </div>
            }
            onStart={tx.start}
            onConfirm={tx.confirm}
            onReset={restart}
            doneAction={
              <div className="flex w-full flex-col gap-2 sm:flex-row">
                <ButtonLink href="/desk" size="lg" full>
                  <LayoutDashboard className="size-4" {...ICON} /> See it in your positions
                </ButtonLink>
                <Button size="lg" tone="outline" onClick={restart}>
                  <Plus className="size-4" {...ICON} /> Another order
                </Button>
              </div>
            }
          />
        )}
        <Link
          href={`/desk/history/${detail.id}`}
          className="inline-flex items-center gap-1.5 text-small text-link hover:underline"
        >
          <ScrollText aria-hidden="true" className="size-3.5" {...ICON} />
          Every order and step of this auction
        </Link>
      </div>
    </div>
  );
}

export function OrderScreen({ id, side }: { id: number; side: Side }) {
  const now = useClock();
  const detail = useQuery({
    queryKey: deskKeys.auction(id),
    queryFn: () => readAuction(id),
    refetchInterval: 15_000,
  });
  if (detail.isPending) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true" aria-label="Reading the auction">
        <Skeleton className="h-24" />
        <Skeleton className="h-[28rem]" />
      </div>
    );
  }
  if (detail.isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-4 border border-loss/50 bg-raised p-6"
      >
        <Tag tone="bad">Not read</Tag>
        <p className="font-semibold">This auction could not be read just now.</p>
        <Button size="sm" tone="outline" onClick={() => void detail.refetch()}>
          <RotateCw className="size-4" {...ICON} /> Try again
        </Button>
      </div>
    );
  }
  if (detail.data === null) {
    return (
      <div className="flex flex-col items-start gap-4 border border-rule bg-raised p-6">
        <p className="font-semibold">There is no auction {id}.</p>
        <ButtonLink href={`/desk/${side}`} size="sm" tone="outline">
          <Gavel className="size-4" {...ICON} /> See open auctions
        </ButtonLink>
      </div>
    );
  }
  const times = {
    status: detail.data.status,
    commitStart: Number(detail.data.commitStart),
    commitEnd: Number(detail.data.commitEnd),
    revealEnd: Number(detail.data.revealEnd),
  };
  const phase = phaseOf(times, now === 0 ? times.commitStart : now);
  return (
    <div className="flex flex-col gap-8">
      <Header detail={detail.data} phase={phase} side={side} />
      <OrderForm detail={detail.data} phase={phase} initialSide={side} />
    </div>
  );
}
