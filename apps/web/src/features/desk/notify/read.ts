import { historyApi } from "@/lib/history";
import type { Snapshot, WatchAuction } from "./events";

export async function readWatch(address: string): Promise<Snapshot> {
  const [account, auctions, sales] = await Promise.all([
    historyApi.account(address),
    historyApi.auctions(),
    historyApi.sales(),
  ]);
  const owed = account.obligations
    .filter((item) => BigInt(item.debt) > BigInt(0))
    .map((item) => item.seriesId);
  const held = account.claims
    .filter((item) => BigInt(item.balance) > BigInt(0))
    .map((item) => item.seriesId);
  const ids = [...new Set([...owed, ...held])];
  const series = (await Promise.all(ids.map((id) => historyApi.series(id)))).filter(
    (item) => item !== null
  );
  const windowEnd = new Map(series.map((item) => [item.id, Number(item.params.window_end)]));
  const mine = new Set(account.orders.map((order) => order.auctionId));
  const watched: Record<number, WatchAuction> = {};
  for (const auction of auctions) {
    if (!mine.has(auction.id)) continue;
    watched[auction.id] = {
      id: auction.id,
      status: auction.status,
      commitEnd: Number(auction.commitEnd),
      revealEnd: Number(auction.revealEnd),
      rateTick: auction.rateTick,
    };
  }
  const due = (seriesId: number) => {
    const end = windowEnd.get(seriesId);
    return end === undefined ? [] : [{ seriesId, windowEnd: end }];
  };
  return {
    at: Math.floor(Date.now() / 1000),
    orders: account.orders.map((order) => ({
      auctionId: order.auctionId,
      commitment: order.commitment,
      status: order.status,
      fill: order.fill,
      amount: order.amount,
      bondForfeited: order.bondForfeited,
      automatic: order.sealed !== null,
    })),
    auctions: watched,
    loans: owed.flatMap(due),
    claims: held.flatMap(due),
    sales: sales
      .filter((sale) => sale.open && sale.borrower === address)
      .map((sale) => ({ seriesId: sale.seriesId, saleId: sale.saleId })),
  };
}
