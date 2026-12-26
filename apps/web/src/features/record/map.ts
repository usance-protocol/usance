import type { AuctionDetail as ApiDetail, AuctionSummary, Series } from "@usance/api-schema";
import { isListed, tokenOf } from "@/config/testnet";
import type { AuctionDetail, AuctionRow, OrderRow, SeriesTotals } from "./types";

export { phaseOf } from "@/lib/phase";

const DAY = 86_400;

export function toRow(summary: AuctionSummary): AuctionRow {
  return {
    id: summary.id,
    termDays: summary.termDays,
    listed: isListed(summary.collateralToken, summary.termDays),
    collateral: tokenOf(summary.collateralToken),
    purchase: tokenOf(summary.purchaseToken),
    status: summary.status,
    commitStart: Number(summary.commitStart),
    commitEnd: Number(summary.commitEnd),
    revealEnd: Number(summary.revealEnd),
    rateBp: summary.rateTick,
    matched: summary.matched === null ? null : BigInt(summary.matched),
  };
}

function order(item: ApiDetail["orders"][number]): OrderRow {
  return {
    owner: item.owner,
    commitment: item.commitment,
    side: item.side,
    amount: BigInt(item.amount),
    collateral: BigInt(item.collateral),
    status: item.status,
    rateBp: item.rateTick,
    fill: item.fill === null ? null : BigInt(item.fill),
  };
}

export function seriesTotals(series: Series): SeriesTotals {
  return {
    lent: BigInt(series.lent),
    borrowed: BigInt(series.borrowed),
    debt: BigInt(series.debt),
    collected: BigInt(series.collected),
    claims: BigInt(series.claims),
    salesStarted: series.nextSaleId,
    openSales: series.openSales,
  };
}

export function revealedTotals(orders: readonly OrderRow[]): { offers: bigint; bids: bigint } {
  return orders.reduce(
    (sum, item) =>
      item.rateBp === null
        ? sum
        : item.side === "Offer"
          ? { ...sum, offers: sum.offers + item.amount }
          : { ...sum, bids: sum.bids + item.amount },
    { offers: BigInt(0), bids: BigInt(0) }
  );
}

export function toDetail(detail: ApiDetail, series: Series | null): AuctionDetail {
  const row = toRow(detail);
  const { config } = detail;
  const orders = detail.orders.map(order);
  return {
    ...row,
    terms: {
      initialMarginBps: config.initial_margin_bps,
      maintenanceMarginBps: config.maintenance_margin_bps,
      bondBps: config.bond_bps,
      servicingFeeBps: config.servicing_fee_bps,
      penaltyBps: config.liquidation.penalty_bps,
      minOrder: BigInt(config.min_order),
      minFunding: BigInt(config.min_funding),
      rateCapBp: config.rate_cap_ticks,
    },
    orders,
    revealed: revealedTotals(orders),
    transactions: detail.transactions.map((item) => ({
      event: item.event,
      hash: item.txHash,
      ledger: item.ledger,
      closedAt: Number(item.closedAt),
    })),
    maturity: row.revealEnd + config.term_days * DAY,
    series: series === null ? null : seriesTotals(series),
  };
}

export { salePriceAt, stairstepPrice } from "@/lib/salePrice";
