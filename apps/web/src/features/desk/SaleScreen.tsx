"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { RotateCw, TrendingDown, Wallet } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TESTNET, tokenOf } from "@/config/testnet";
import { AssetMark } from "@/features/market";
import { fixedPoint, shortAddress, utcDay, utcTime } from "@/lib/format";
import { historyApi } from "@/lib/history";
import { salePriceAt } from "@/lib/salePrice";
import { build } from "./actions";
import { AddAsset } from "./AddAsset";
import { parseUnits, unitsText } from "./amount";
import { deskKeys, held, readBalances } from "./data";
import { purchase } from "./preview";
import { TxPanel } from "./tx/TxPanel";
import { useTransaction } from "./tx/useTransaction";
import { ICON, Row, Skeleton, Stat, Stats, Tag } from "./ui";
import { useClock } from "./useClock";
import { useConnect } from "./WalletControl";
import { useWallet } from "./wallet/useWallet";

const PRICE_DECIMALS = 14;
const usdc = (value: bigint, places = 2) => `${fixedPoint(value, 7, places)} USDC`;

async function readSale(seriesId: number, saleId: number) {
  const [sales, series] = await Promise.all([historyApi.sales(), historyApi.series(seriesId)]);
  return {
    sale: sales.find((item) => item.seriesId === seriesId && item.saleId === saleId) ?? null,
    series,
  };
}

export function SaleScreen({ seriesId, saleId }: { seriesId: number; saleId: number }) {
  const wallet = useWallet();
  const connect = useConnect();
  const now = useClock();
  const address = wallet.address;
  const [text, setText] = useState("");
  const data = useQuery({
    queryKey: ["desk", "sale", seriesId, saleId],
    queryFn: () => readSale(seriesId, saleId),
    refetchInterval: 5_000,
  });
  const balances = useQuery({
    queryKey: deskKeys.balances(address ?? "none"),
    queryFn: () => readBalances(address ?? ""),
    enabled: address !== null,
    refetchInterval: 15_000,
  });
  const sale = data.data?.sale ?? null;
  const series = data.data?.series ?? null;
  const collateral = tokenOf(series?.params.collateral_token ?? "");
  const decimals = collateral.decimals ?? 7;
  const amount = parseUnits(text, decimals);
  const ours = series !== null && series.params.oracle === TESTNET.contracts.oracleGuard;
  const price =
    sale !== null && series !== null && ours && now > 0
      ? salePriceAt(
          { top: BigInt(sale.top), started: Number(sale.started) },
          {
            cutBps: series.params.liquidation.cut_bps,
            step: BigInt(series.params.liquidation.step),
            tail: BigInt(series.params.liquidation.tail),
            cuspBps: series.params.liquidation.cusp_bps,
          },
          now
        )
      : null;
  const lot = sale === null ? BigInt(0) : BigInt(sale.lot);
  const deal =
    price === null || amount === null || amount === BigInt(0) || sale === null || series === null
      ? null
      : purchase(
          { target: BigInt(sale.target), lot },
          { value: price.value, decimals: PRICE_DECIMALS },
          { collateral: decimals, purchase: series.params.purchase_decimals },
          amount,
          BigInt(series.params.liquidation.dust)
        );
  const most =
    price === null || sale === null || series === null
      ? null
      : purchase(
          { target: BigInt(sale.target), lot },
          { value: price.value, decimals: PRICE_DECIMALS },
          { collateral: decimals, purchase: series.params.purchase_decimals },
          lot,
          BigInt(series.params.liquidation.dust)
        );
  const cost = deal !== null && deal.ok ? deal.paid : null;
  const gets = deal !== null && deal.ok ? deal.collateral : null;
  const usdcHeld = balances.data?.usdc;
  const blocker = (() => {
    if (wallet.network === "other") return "Switch your wallet to Testnet";
    if (sale === null || !sale.open) return "This sale has ended";
    if (price === null) return "The price cannot be worked out here";
    if (price.needsRestart) return "This sale needs a restart before anyone can buy";
    if (amount === null || amount === BigInt(0)) return "Enter an amount";
    if (amount > lot) return "More than is on sale";
    if (deal !== null && !deal.ok)
      return deal.reason === "LeavesDust"
        ? "Too small: it would leave less than the sale's minimum"
        : "Enter a larger amount";
    if (balances.data?.collateral[collateral.id] === "no-trustline")
      return `Add ${collateral.code} to your wallet first`;
    if (usdcHeld === "no-trustline" || cost === null || held(usdcHeld) < cost)
      return "Not enough USDC in your wallet";
    return null;
  })();
  const tx = useTransaction(address, {
    label: `Buy ${fixedPoint(amount ?? BigInt(0), decimals, 2)} ${collateral.code} from sale ${saleId} of auction ${seriesId}`,
    ...build.buy(seriesId, saleId, amount ?? BigInt(0), price?.value ?? BigInt(0)),
    priceStep:
      sale === null || series === null
        ? undefined
        : { started: Number(sale.started), step: Number(series.params.liquidation.step) },
    invalidate: [
      ["desk", address ?? "none"],
      ["desk", "sale", seriesId, saleId],
    ],
  });

  if (data.isPending) return <Skeleton className="h-96" />;
  if (data.isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-4 border border-loss/50 bg-raised p-6"
      >
        <Tag tone="bad">Not read</Tag>
        <p className="font-semibold">This sale could not be read just now.</p>
        <Button size="sm" tone="outline" onClick={() => void data.refetch()}>
          <RotateCw className="size-4" {...ICON} /> Try again
        </Button>
      </div>
    );
  }
  if (sale === null || series === null) {
    return (
      <div className="flex flex-col items-start gap-4 border border-rule bg-raised p-6">
        <p className="font-semibold">
          There is no sale {saleId} on auction {seriesId}.
        </p>
        <ButtonLink href="/desk/liquidations" size="sm" tone="outline">
          <TrendingDown className="size-4" {...ICON} /> See collateral sales
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <nav aria-label="Breadcrumb" className="text-small text-ink-2">
        <Link href="/desk/liquidations" className="text-link hover:underline">
          Liquidations
        </Link>
        <span aria-hidden="true"> / </span>Sale {saleId} of auction {seriesId}
      </nav>
      <div className="flex items-center gap-4">
        <AssetMark code={collateral.code} size={48} />
        <div className="flex flex-col gap-2">
          <Tag tone={sale.open ? (price?.needsRestart ? "warn" : "accent") : "plain"}>
            {sale.open ? (price?.needsRestart ? "Needs a restart" : "On sale") : "Ended"}
          </Tag>
          <h1 className="text-[clamp(1.75rem,3.2vw,2.5rem)] leading-none font-[480] tracking-[-0.03em] [font-stretch:112%]">
            {fixedPoint(lot, decimals, 2)} {collateral.code} on sale
          </h1>
        </div>
      </div>
      <Stats>
        <Stat
          label="Price now"
          emphasis
          value={price === null ? "—" : `${fixedPoint(price.value, PRICE_DECIMALS, 4)}`}
          detail={`USDC per ${collateral.code}; steps down every ${series.params.liquidation.step} seconds`}
        />
        <Stat
          label="Debt to cover"
          value={usdc(BigInt(sale.target))}
          detail="Paid to the loan's lenders"
        />
        <Stat
          label="Borrower"
          value={shortAddress(sale.borrower, 4, 4)}
          detail="Whose collateral this is"
        />
        <Stat
          label="Started"
          value={utcDay(Number(sale.started))}
          detail={utcTime(Number(sale.started))}
        />
      </Stats>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-8">
        <section
          aria-labelledby="buy-heading"
          className="flex flex-col gap-5 border border-rule bg-raised p-4 sm:p-6"
        >
          <h2 id="buy-heading" className="font-semibold">
            Buy collateral
          </h2>
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <label htmlFor="buy-amount" className="font-semibold">
                Amount
              </label>
              <button
                type="button"
                onClick={() =>
                  setText(unitsText(most !== null && most.ok ? most.collateral : lot, decimals))
                }
                className="text-small font-semibold text-link hover:underline"
              >
                Buy the most it sells
              </button>
            </div>
            <div className="flex h-14 items-center border border-rule-strong bg-ground focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
              <input
                id="buy-amount"
                inputMode="decimal"
                autoComplete="off"
                value={text}
                disabled={tx.state.status !== "idle"}
                onChange={(event) => setText(event.target.value)}
                placeholder="0"
                className="tabular h-full min-w-0 flex-1 bg-transparent px-4 text-[1.375rem] font-semibold outline-none placeholder:text-ink-3"
              />
              <span className="mono-87 px-4 font-mono text-[12px] tracking-[0.08em] text-ink-2 uppercase">
                {collateral.code}
              </span>
            </div>
            <p className="text-small text-ink-2">
              The price falls one step every {series.params.liquidation.step} seconds. When you
              confirm, the Desk checks the sale again at that moment, so your wallet signs the
              current price; you never pay more than the price shown when you confirm.
            </p>
          </div>
          <dl className="flex flex-col border-t border-rule pt-2">
            <Row term="You get">
              {gets === null ? "—" : `${fixedPoint(gets, decimals, 4)} ${collateral.code}`}
            </Row>
            <Row term="You pay, at most" strong>
              {cost === null ? "—" : usdc(cost)}
            </Row>
            <Row term="Still to raise">{sale === null ? "—" : usdc(BigInt(sale.target))}</Row>
            <Row term="Your price limit">
              {price === null ? "—" : `${fixedPoint(price.value, PRICE_DECIMALS, 4)} USDC`}
            </Row>
          </dl>
        </section>
        <div className="lg:sticky lg:top-28 lg:self-start">
          {address === null ? (
            <div className="flex flex-col gap-3 border border-rule bg-raised p-5">
              <p className="text-small text-ink-2">
                Connect a wallet to buy. Nothing is sent until you confirm.
              </p>
              <Button size="lg" full onClick={connect}>
                <Wallet className="size-4" {...ICON} /> Connect wallet
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {balances.data?.collateral[collateral.id] === "no-trustline" ? (
                <div className="flex flex-wrap items-center justify-between gap-3 border border-warn bg-raised p-4 text-small">
                  <span>Your wallet needs {collateral.code} added before it can receive it.</span>
                  <AddAsset
                    address={address}
                    code={collateral.code}
                    issuer={
                      TESTNET.collaterals.find((item) => item.id === collateral.id)?.issuer ?? ""
                    }
                  />
                </div>
              ) : null}
              <TxPanel
                state={tx.state}
                fee={tx.fee}
                blocker={blocker}
                idleLabel="Review purchase"
                review={
                  <dl className="flex flex-col">
                    <Row term="You get">
                      {gets === null ? "—" : `${fixedPoint(gets, decimals, 4)} ${collateral.code}`}
                    </Row>
                    <Row term="You pay, at most" strong>
                      {cost === null ? "—" : usdc(cost)}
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
