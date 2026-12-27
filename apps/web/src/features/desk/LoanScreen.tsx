"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, RotateCw, ScrollText } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { tokenOf } from "@/config/testnet";
import { AssetMark, Countdown } from "@/features/market";
import { fixedPoint, utcTime } from "@/lib/format";
import { build } from "./actions";
import { parseUnits, unitsText } from "./amount";
import { deskKeys, held, readBalances, readLoans, readPrice, type LoanView } from "./data";
import { bpsCeil, collateralValue, margin, salePrice } from "./preview";
import { TxPanel } from "./tx/TxPanel";
import { useTransaction } from "./tx/useTransaction";
import { ICON, Change, Row, Skeleton, Stat, Stats, Tag } from "./ui";
import { useClock } from "./useClock";
import { useWallet } from "./wallet/useWallet";

type Mode = "repay" | "add" | "withdraw";

const usdc = (value: bigint, places = 2) => `${fixedPoint(value, 7, places)} USDC`;
const MODES: { value: Mode; label: string }[] = [
  { value: "repay", label: "Repay" },
  { value: "add", label: "Add collateral" },
  { value: "withdraw", label: "Withdraw collateral" },
];

function Manage({ loan, address }: { loan: LoanView; address: string }) {
  const wallet = useWallet();
  const [mode, setMode] = useState<Mode>("repay");
  const [text, setText] = useState("");
  const collateral = tokenOf(loan.series.params.collateral_token);
  const decimals = collateral.decimals ?? 7;
  const balances = useQuery({
    queryKey: deskKeys.balances(address),
    queryFn: () => readBalances(address),
    refetchInterval: 30_000,
  });
  const price = useQuery({
    queryKey: deskKeys.price(collateral.id),
    queryFn: () => readPrice(collateral.id),
    refetchInterval: 30_000,
  });
  const amount = parseUnits(text, mode === "repay" ? 7 : decimals);
  const maintenance = loan.series.params.maintenance_margin_bps;
  const valueOf = (units: bigint) =>
    price.data === null || price.data === undefined
      ? null
      : collateralValue(units, price.data, decimals, 7);

  const nextDebt = mode === "repay" && amount !== null ? loan.debt - amount : loan.debt;
  const nextCollateral =
    mode === "add" && amount !== null
      ? loan.collateral + amount
      : mode === "withdraw" && amount !== null
        ? loan.collateral - amount
        : loan.collateral;
  const nowValue = valueOf(loan.collateral);
  const nextValue = valueOf(nextCollateral);
  const ratioNow = nowValue === null ? null : margin(nowValue, loan.debt);
  const ratioNext =
    nextValue === null || nextDebt <= BigInt(0) ? null : margin(nextValue, nextDebt);
  const freeToWithdraw =
    nowValue === null || price.data === null || price.data === undefined
      ? BigInt(0)
      : (() => {
          const needed = bpsCeil(loan.debt, loan.series.params.initial_margin_bps);
          if (nowValue <= needed) return BigInt(0);
          const spareValue = nowValue - needed;
          const perUnit = collateralValue(BigInt(10) ** BigInt(decimals), price.data, decimals, 7);
          return perUnit === BigInt(0)
            ? BigInt(0)
            : (spareValue * BigInt(10) ** BigInt(decimals)) / perUnit;
        })();

  const usdcHeld = balances.data?.usdc;
  const collateralHeld = balances.data?.collateral[collateral.id];
  const blocker = (() => {
    if (wallet.network === "other") return "Switch your wallet to Testnet";
    if (amount === null || amount === BigInt(0)) return "Enter an amount";
    if (mode === "repay") {
      if (amount > loan.debt) return "That is more than you owe";
      if (usdcHeld === "no-trustline" || held(usdcHeld) < amount)
        return "Not enough USDC in your wallet";
    }
    if (mode === "add" && (collateralHeld === "no-trustline" || held(collateralHeld) < amount)) {
      return `Not enough ${collateral.code} in your wallet`;
    }
    if (mode === "withdraw" && amount > freeToWithdraw)
      return "That would leave too little collateral";
    return null;
  })();

  const label =
    mode === "repay"
      ? `Repay ${usdc(amount ?? BigInt(0))} on loan ${loan.seriesId}`
      : mode === "add"
        ? `Add ${fixedPoint(amount ?? BigInt(0), decimals, 2)} ${collateral.code} to loan ${loan.seriesId}`
        : `Withdraw ${fixedPoint(amount ?? BigInt(0), decimals, 2)} ${collateral.code} from loan ${loan.seriesId}`;
  const action =
    mode === "repay"
      ? build.repay(loan.seriesId, amount ?? BigInt(0))
      : mode === "add"
        ? build.addCollateral(loan.seriesId, amount ?? BigInt(0))
        : build.withdrawCollateral(loan.seriesId, amount ?? BigInt(0));
  const tx = useTransaction(address, { label, ...action, invalidate: [["desk", address]] });
  const editable = tx.state.status === "idle";
  const sellsAt = (debt: bigint, units: bigint) =>
    price.data === null || price.data === undefined || debt <= BigInt(0)
      ? null
      : salePrice(
          debt,
          units,
          maintenance,
          { collateral: decimals, purchase: 7 },
          price.data.decimals
        );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8">
      <section
        aria-labelledby="manage-heading"
        className="flex flex-col gap-6 border border-rule bg-raised p-4 sm:p-6"
      >
        <h2 id="manage-heading" className="sr-only">
          Manage this loan
        </h2>
        <div
          role="tablist"
          aria-label="What to do"
          className="grid grid-cols-3 border border-rule-strong"
        >
          {MODES.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={mode === item.value}
              disabled={!editable}
              onClick={() => {
                setMode(item.value);
                setText("");
              }}
              className={`h-12 px-1 text-[0.8125rem] font-semibold transition-colors sm:text-[0.9375rem] ${mode === item.value ? "bg-ink text-ground" : "text-ink-2 hover:bg-sunken"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="loan-amount" className="text-[0.9375rem] font-semibold">
              {mode === "repay"
                ? "Amount to repay"
                : mode === "add"
                  ? "Collateral to add"
                  : "Collateral to withdraw"}
            </label>
            <button
              type="button"
              disabled={!editable}
              onClick={() =>
                setText(
                  mode === "repay"
                    ? unitsText(loan.debt < held(usdcHeld) ? loan.debt : held(usdcHeld), 7)
                    : mode === "add"
                      ? unitsText(held(collateralHeld), decimals)
                      : unitsText(freeToWithdraw, decimals)
                )
              }
              className="text-small font-semibold text-link hover:underline"
            >
              {mode === "repay" ? "Repay in full" : mode === "add" ? "Use all" : "Most allowed"}
            </button>
          </div>
          <div className="flex h-14 items-center border border-rule-strong bg-ground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
            <input
              id="loan-amount"
              inputMode="decimal"
              autoComplete="off"
              value={text}
              disabled={!editable}
              onChange={(event) => setText(event.target.value)}
              placeholder="0"
              aria-invalid={text !== "" && amount === null}
              className="tabular h-full min-w-0 flex-1 bg-transparent px-4 text-[1.375rem] font-semibold outline-none placeholder:text-ink-3"
            />
            <span className="mono-87 px-4 font-mono text-[12px] tracking-[0.08em] text-ink-2 uppercase">
              {mode === "repay" ? "USDC" : collateral.code}
            </span>
          </div>
          <p className="text-small text-ink-2">
            {mode === "repay"
              ? `You owe ${usdc(loan.debt)} and hold ${usdcHeld === "no-trustline" ? "no USDC trustline" : usdc(held(usdcHeld))}. Repaying is never paused.`
              : mode === "add"
                ? `You hold ${fixedPoint(held(collateralHeld), decimals, 4)} ${collateral.code}. Adding is never paused.`
                : `Up to ${fixedPoint(freeToWithdraw, decimals, 4)} ${collateral.code} can come out while keeping ${loan.series.params.initial_margin_bps / 100}% cover.`}
          </p>
        </div>
        <dl className="flex flex-col border-t border-rule pt-2">
          <Row term="Owed">
            {nextDebt === loan.debt ? (
              usdc(loan.debt)
            ) : (
              <Change
                before={usdc(loan.debt)}
                after={usdc(nextDebt < BigInt(0) ? BigInt(0) : nextDebt)}
              />
            )}
          </Row>
          <Row term="Collateral locked">
            {nextCollateral === loan.collateral ? (
              `${fixedPoint(loan.collateral, decimals, 4)} ${collateral.code}`
            ) : (
              <Change
                before={`${fixedPoint(loan.collateral, decimals, 4)}`}
                after={`${fixedPoint(nextCollateral < BigInt(0) ? BigInt(0) : nextCollateral, decimals, 4)} ${collateral.code}`}
              />
            )}
          </Row>
          <Row term="Collateral covers" strong>
            {ratioNow === null ? (
              "—"
            ) : ratioNext === null || ratioNext === ratioNow ? (
              `${ratioNow.toFixed(1)}%`
            ) : (
              <Change before={`${ratioNow.toFixed(1)}%`} after={`${ratioNext.toFixed(1)}%`} />
            )}
          </Row>
          <Row term={`Could be sold if ${collateral.code} falls below`}>
            {(() => {
              const now = sellsAt(loan.debt, loan.collateral);
              const next = sellsAt(nextDebt, nextCollateral);
              const show = (value: bigint | null) =>
                value === null || price.data === null || price.data === undefined
                  ? "—"
                  : `${fixedPoint(value, price.data.decimals, 4)} USDC`;
              return next === now || next === null ? (
                show(now)
              ) : (
                <Change before={show(now)} after={show(next)} />
              );
            })()}
          </Row>
        </dl>
      </section>
      <div className="flex flex-col gap-6 lg:sticky lg:top-28 lg:self-start">
        <TxPanel
          state={tx.state}
          fee={tx.fee}
          blocker={blocker}
          idleLabel={
            mode === "repay"
              ? "Review repayment"
              : mode === "add"
                ? "Review adding collateral"
                : "Review withdrawal"
          }
          review={
            <dl className="flex flex-col">
              <Row term="Action" strong>
                {label}
              </Row>
            </dl>
          }
          onStart={tx.start}
          onConfirm={tx.confirm}
          onReset={() => {
            tx.reset();
            setText("");
          }}
        />
        <Link
          href={`/desk/history/${loan.seriesId}`}
          className="inline-flex items-center gap-1.5 text-small text-link hover:underline"
        >
          <ScrollText aria-hidden="true" className="size-3.5" {...ICON} />
          Every order and step of auction {loan.seriesId}
        </Link>
      </div>
    </div>
  );
}

export function LoanScreen({ id }: { id: number }) {
  const wallet = useWallet();
  const now = useClock();
  const address = wallet.address;
  const loans = useQuery({
    queryKey: [...deskKeys.loans(address ?? "none"), id],
    queryFn: () => readLoans(address ?? "", [id]),
    enabled: address !== null,
    refetchInterval: 30_000,
  });
  if (wallet.status === "checking" || (address !== null && loans.isPending))
    return <Skeleton className="h-96" />;
  if (address === null) {
    return (
      <div className="flex flex-col items-start gap-4 border border-rule bg-raised p-6">
        <p className="font-semibold">Connect the wallet that borrowed to manage this loan.</p>
        <ButtonLink href="/desk" size="sm" tone="outline">
          <ArrowLeft className="size-4" {...ICON} /> Back to positions
        </ButtonLink>
      </div>
    );
  }
  if (loans.isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-4 border border-loss/50 bg-raised p-6"
      >
        <Tag tone="bad">Not read</Tag>
        <p className="font-semibold">This loan could not be read just now.</p>
        <Button size="sm" tone="outline" onClick={() => void loans.refetch()}>
          <RotateCw className="size-4" {...ICON} /> Try again
        </Button>
      </div>
    );
  }
  const loan = loans.data?.[0];
  if (loan === undefined) {
    return (
      <div className="flex flex-col items-start gap-4 border border-rule bg-raised p-6">
        <p className="font-semibold">This wallet has no open loan from auction {id}.</p>
        <p className="text-small text-ink-2">
          It may be repaid in full, or it belongs to another account.
        </p>
        <ButtonLink href="/desk" size="sm" tone="outline">
          <ArrowLeft className="size-4" {...ICON} /> Back to positions
        </ButtonLink>
      </div>
    );
  }
  const collateral = tokenOf(loan.series.params.collateral_token);
  const maturity = Number(loan.series.params.maturity);
  const windowEnd = Number(loan.series.params.window_end);
  const ratio = margin(loan.collateralValue, loan.debt);
  return (
    <div className="flex flex-col gap-8">
      <nav aria-label="Breadcrumb" className="text-small text-ink-2">
        <Link href="/desk" className="text-link hover:underline">
          Positions
        </Link>
        <span aria-hidden="true"> / </span>
        Loan {id}
      </nav>
      <div className="flex items-center gap-4">
        <AssetMark code={collateral.code} size={48} />
        <div className="flex flex-col gap-2">
          <Tag tone={now >= windowEnd ? "bad" : now >= maturity ? "warn" : "good"}>
            {now >= windowEnd ? "Repayment window closed" : now >= maturity ? "Due now" : "Running"}
          </Tag>
          <h1 className="text-[clamp(1.75rem,3.2vw,2.5rem)] leading-none font-[480] tracking-[-0.03em] [font-stretch:112%]">
            Loan from auction {id}
          </h1>
        </div>
      </div>
      <Stats>
        <Stat label="Owed" value={usdc(loan.debt)} detail="Principal and interest still due" />
        <Stat
          label="Collateral"
          value={`${fixedPoint(loan.collateral, collateral.decimals ?? 7, 2)} ${collateral.code}`}
          detail={`Worth ${usdc(loan.collateralValue)} now`}
        />
        <Stat
          label="Covers"
          value={ratio === null ? "—" : `${ratio.toFixed(1)}%`}
          detail={`A sale can start below ${loan.series.params.maintenance_margin_bps / 100}%`}
        />
        <Stat
          label={now >= maturity ? "Window closes in" : "Due in"}
          emphasis
          value={<Countdown opensAt={now >= maturity ? windowEnd : maturity} done="Closed" />}
          detail={utcTime(now >= maturity ? windowEnd : maturity)}
        />
      </Stats>
      <Manage loan={loan} address={address} />
    </div>
  );
}
