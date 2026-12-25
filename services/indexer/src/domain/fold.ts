import type { Projection } from "../ports/projection.js";
import type { ChainEvent, Decoded } from "./events.js";
import type { Market, ObligationRow, OrderRow, SaleRow, SeriesRow } from "./rows.js";

const BPS = 10_000n;

type EventOf<S extends Decoded["source"]> = Extract<Decoded, { source: S }>["event"];

export class FoldError extends Error {
  constructor(
    readonly eventId: string,
    reason: string
  ) {
    super(`event ${eventId}: ${reason}`);
    this.name = "FoldError";
  }
}

export async function fold(store: Projection, event: ChainEvent): Promise<void> {
  const decoded = event.decoded;
  switch (decoded.source) {
    case "auction":
      return foldAuction(store, event, decoded.event);
    case "locker":
      return foldLocker(store, event, decoded.event);
    case "claim":
      return foldClaim(store, event, decoded.event);
    case "rateFeed":
      return foldRate(store, event, decoded.event);
    case "lendVault":
      return foldVault(store, event, decoded.event);
    case "oracleGuard":
    case "timelock":
      return;
  }
}

async function account(store: Projection, lender: string) {
  return (await store.vaultAccount(lender)) ?? { lender, bTokens: 0n, blndPaid: 0n };
}

async function moveBTokens(store: Projection, event: ChainEvent, lender: string, change: bigint) {
  const row = await account(store, lender);
  const bTokens =
    change < 0n ? minus(event, row.bTokens, -change, `${lender}'s b-tokens`) : row.bTokens + change;
  await store.putVaultAccount({ ...row, bTokens });
}

async function foldVault(store: Projection, event: ChainEvent, decoded: EventOf<"lendVault">) {
  switch (decoded.name) {
    case "Deposited":
      return moveBTokens(store, event, decoded.data.lender, decoded.data.b_tokens);
    case "Withdrawn":
      return moveBTokens(store, event, decoded.data.lender, -decoded.data.b_tokens);
    case "OfferQueued": {
      const { lender, schedule_id, slot, amount } = decoded.data;
      if (await store.queuedOpen(lender, schedule_id, slot)) {
        throw new FoldError(
          event.id,
          `${lender} already has an offer queued for ${schedule_id}/${slot}`
        );
      }
      await store.putQueued({
        queuedEvent: event.id,
        lender,
        scheduleId: schedule_id,
        slot,
        amount,
        status: "Queued",
        auctionId: null,
        commitment: null,
      });
      return;
    }
    case "QueueCancelled": {
      const { lender, schedule_id, slot } = decoded.data;
      const row = present(
        event,
        await store.queuedOpen(lender, schedule_id, slot),
        "the queued offer"
      );
      await store.putQueued({ ...row, status: "Cancelled" });
      return;
    }
    case "OfferCommitted": {
      const data = decoded.data;
      const row = present(
        event,
        await store.queuedOpen(data.lender, data.schedule_id, data.slot),
        "the queued offer"
      );
      if (row.amount !== data.amount) {
        throw new FoldError(event.id, "the committed amount differs from the queued amount");
      }
      await store.putQueued({
        ...row,
        status: "Committed",
        auctionId: data.auction_id,
        commitment: hex(data.commitment),
      });
      await moveBTokens(store, event, data.lender, -data.b_tokens);
      if (await store.vaultPosition(data.auction_id, hex(data.commitment))) {
        throw new FoldError(
          event.id,
          `position ${data.auction_id}/${hex(data.commitment)} already exists`
        );
      }
      await store.putVaultPosition({
        auctionId: data.auction_id,
        commitment: hex(data.commitment),
        lender: data.lender,
        amount: data.amount,
        bond: data.bond,
        status: "Open",
        cash: null,
        claims: null,
      });
      return;
    }
    case "Collected": {
      const data = decoded.data;
      const row = present(
        event,
        await store.vaultPosition(data.auction_id, hex(data.commitment)),
        `position ${data.auction_id}/${hex(data.commitment)}`
      );
      if (row.status !== "Open" || row.lender !== data.lender) {
        throw new FoldError(
          event.id,
          `position ${data.auction_id}/${hex(data.commitment)} is not open for ${data.lender}`
        );
      }
      await store.putVaultPosition({
        ...row,
        status: "Collected",
        cash: data.cash,
        claims: data.claims,
      });
      await moveBTokens(store, event, data.lender, data.b_tokens);
      if (data.claims > 0n) {
        const held = await store.vaultClaim(data.lender, data.auction_id);
        await store.putVaultClaim({
          lender: data.lender,
          seriesId: data.auction_id,
          claims: (held?.claims ?? 0n) + data.claims,
        });
      }
      return;
    }
    case "Redeemed": {
      const { lender, series_id, claims, b_tokens } = decoded.data;
      const held = present(event, await store.vaultClaim(lender, series_id), "the lender's claims");
      if (held.claims !== claims) {
        throw new FoldError(
          event.id,
          "a redemption takes every claim the lender holds in the series"
        );
      }
      await store.putVaultClaim({ ...held, claims: 0n });
      await moveBTokens(store, event, lender, b_tokens);
      return;
    }
    case "ClaimsTaken": {
      const { lender, series_id, claims } = decoded.data;
      const held = present(event, await store.vaultClaim(lender, series_id), "the lender's claims");
      if (held.claims !== claims) {
        throw new FoldError(
          event.id,
          "taking claims takes every claim the lender holds in the series"
        );
      }
      await store.putVaultClaim({ ...held, claims: 0n });
      return;
    }
    case "BlndPaid": {
      const row = await account(store, decoded.data.lender);
      await store.putVaultAccount({ ...row, blndPaid: row.blndPaid + decoded.data.amount });
      return;
    }
    case "EmissionsClaimed":
    case "CapSet":
      return;
  }
}

function present<T>(event: ChainEvent, row: T | undefined, what: string): T {
  if (row === undefined) {
    throw new FoldError(event.id, `${what} is not in the projection`);
  }
  return row;
}

function minus(event: ChainEvent, from: bigint, amount: bigint, what: string): bigint {
  if (amount < 0n || amount > from) {
    throw new FoldError(event.id, `${what} would go below zero`);
  }
  return from - amount;
}

function min(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}

async function addHeld(
  store: Projection,
  market: Market,
  token: string,
  owner: string,
  amount: bigint
) {
  const row = await store.held(market, token, owner);
  await store.putHeld({ market, token, owner, amount: (row?.amount ?? 0n) + amount });
}

async function addReserve(store: Projection, market: Market, token: string, amount: bigint) {
  const row = await store.reserve(market, token);
  await store.putReserve({ market, token, amount: (row?.amount ?? 0n) + amount });
}

async function takeReserve(
  store: Projection,
  event: ChainEvent,
  market: Market,
  token: string,
  amount: bigint
) {
  const row = present(event, await store.reserve(market, token), "the reserve");
  await store.putReserve({ ...row, amount: minus(event, row.amount, amount, "the reserve") });
}

function hex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex");
}

async function order(
  store: Projection,
  event: ChainEvent,
  data: { auction_id: number; owner: string; commitment: Uint8Array }
) {
  const commitment = hex(data.commitment);
  return present(
    event,
    await store.order(data.auction_id, data.owner, commitment),
    `order ${data.auction_id}/${data.owner}/${commitment}`
  );
}

async function series(store: Projection, event: ChainEvent, seriesId: number) {
  return present(event, await store.series(seriesId), `series ${seriesId}`);
}

async function foldAuction(store: Projection, event: ChainEvent, decoded: EventOf<"auction">) {
  switch (decoded.name) {
    case "AuctionCreated": {
      const { auction_id, config } = decoded.data;
      if (await store.auction(auction_id)) {
        throw new FoldError(event.id, `auction ${auction_id} already exists`);
      }
      await store.putAuction({
        auctionId: auction_id,
        config,
        status: "Open",
        rateTick: null,
        matched: null,
        createdLedger: event.ledger,
      });
      return;
    }
    case "Committed": {
      const data = decoded.data;
      present(event, await store.auction(data.auction_id), `auction ${data.auction_id}`);
      const commitment = hex(data.commitment);
      const existing = await store.order(data.auction_id, data.owner, commitment);
      if (existing !== undefined && existing.status !== "Cancelled") {
        throw new FoldError(
          event.id,
          `order ${data.auction_id}/${data.owner}/${commitment} is already committed`
        );
      }
      await store.putOrder({
        auctionId: data.auction_id,
        owner: data.owner,
        commitment,
        side: data.side.tag,
        amount: data.amount,
        collateral: data.collateral,
        bond: data.bond,
        status: "Committed",
        rateTick: null,
        fill: null,
        obligation: null,
        fee: null,
        bondForfeited: null,
        sealed: data.sealed === null ? null : Buffer.from(data.sealed).toString("hex"),
      });
      return;
    }
    case "CommitCancelled": {
      const row = await order(store, event, decoded.data);
      await store.putOrder({ ...row, status: "Cancelled" });
      return;
    }
    case "Revealed": {
      const row = await order(store, event, decoded.data);
      await store.putOrder({ ...row, status: "Revealed", rateTick: decoded.data.rate_tick });
      return;
    }
    case "Voided": {
      const row = await order(store, event, decoded.data);
      await store.putOrder({ ...row, status: "Voided" });
      return;
    }
    case "AuctionCleared": {
      const { auction_id, rate_tick, matched } = decoded.data;
      const row = present(event, await store.auction(auction_id), `auction ${auction_id}`);
      await store.putAuction({ ...row, status: "Cleared", rateTick: rate_tick, matched });
      return;
    }
    case "AuctionFailed": {
      const { auction_id, matched } = decoded.data;
      const row = present(event, await store.auction(auction_id), `auction ${auction_id}`);
      await store.putAuction({ ...row, status: "Failed", matched });
      return;
    }
    case "AuctionCancelled": {
      const row = present(event, await store.auction(decoded.data.auction_id), "the auction");
      await store.putAuction({ ...row, status: "Cancelled" });
      return;
    }
    case "Settled": {
      const data = decoded.data;
      const row = await order(store, event, data);
      const settled: OrderRow = {
        ...row,
        status: "Settled",
        fill: data.fill,
        obligation: data.obligation,
        fee: data.fee,
      };
      await store.putOrder(settled);
      const market = present(event, await store.auction(data.auction_id), "the auction");
      if (data.fee > 0n) {
        await addReserve(store, "auction", market.config.purchase_token, data.fee);
      }
      if (data.fill > 0n) {
        const owed = await series(store, event, data.auction_id);
        await store.putSeries(
          data.side.tag === "Offer"
            ? { ...owed, lent: owed.lent + data.fill }
            : { ...owed, borrowed: owed.borrowed + data.fill }
        );
      }
      return;
    }
    case "Refunded": {
      const data = decoded.data;
      const row = await order(store, event, data);
      await store.putOrder({ ...row, status: "Refunded", bondForfeited: data.bond_forfeited });
      if (data.bond_forfeited > 0n) {
        const market = present(event, await store.auction(data.auction_id), "the auction");
        await addReserve(store, "auction", market.config.purchase_token, data.bond_forfeited);
      }
      return;
    }
    case "PaymentHeld":
      return addHeld(store, "auction", decoded.data.token, decoded.data.owner, decoded.data.amount);
    case "HeldPaymentWithdrawn": {
      const { token, owner } = decoded.data;
      const row = present(event, await store.held("auction", token, owner), "the held payment");
      await store.putHeld({ ...row, amount: 0n });
      return;
    }
    case "ReserveWithdrawn":
      return takeReserve(store, event, "auction", decoded.data.token, decoded.data.amount);
    case "MarketSet": {
      const { terms } = decoded.data;
      const known = await store.marketTerms(
        terms.purchase_token,
        terms.collateral_token,
        terms.term_days
      );
      await store.putMarketTerms({
        purchase: terms.purchase_token,
        collateral: terms.collateral_token,
        termDays: terms.term_days,
        terms,
        paused: known?.paused ?? false,
      });
      return;
    }
    case "MarketPaused": {
      const { purchase_token, collateral_token, term_days, paused } = decoded.data;
      const row = present(
        event,
        await store.marketTerms(purchase_token, collateral_token, term_days),
        `market ${purchase_token}/${collateral_token}/${term_days}`
      );
      await store.putMarketTerms({ ...row, paused });
      return;
    }
    case "ScheduleAdded": {
      const { schedule_id, schedule } = decoded.data;
      if (await store.calendar(schedule_id)) {
        throw new FoldError(event.id, `calendar ${schedule_id} already exists`);
      }
      await store.putCalendar({ scheduleId: schedule_id, schedule, ended: false });
      return;
    }
    case "ScheduleEnded": {
      const { schedule_id } = decoded.data;
      const row = present(event, await store.calendar(schedule_id), `calendar ${schedule_id}`);
      await store.putCalendar({ ...row, ended: true });
      return;
    }
    case "ScheduledAuctionOpened": {
      const { schedule_id, slot, auction_id } = decoded.data;
      present(event, await store.calendar(schedule_id), `calendar ${schedule_id}`);
      present(event, await store.auction(auction_id), `auction ${auction_id}`);
      if (await store.slot(schedule_id, slot)) {
        throw new FoldError(event.id, `slot ${slot} of calendar ${schedule_id} opened twice`);
      }
      await store.addSlot({ scheduleId: schedule_id, slot, auctionId: auction_id });
      return;
    }
    default:
      return;
  }
}

async function obligation(
  store: Projection,
  event: ChainEvent,
  seriesId: number,
  borrower: string
) {
  const row = await store.obligation(seriesId, borrower);
  if (row === undefined || row.status !== "Open") {
    throw new FoldError(event.id, `no open obligation for ${borrower} in series ${seriesId}`);
  }
  return row;
}

async function openSale(store: Projection, event: ChainEvent, seriesId: number, saleId: number) {
  const row = await store.sale(seriesId, saleId);
  if (row === undefined || !row.open) {
    throw new FoldError(event.id, `sale ${seriesId}/${saleId} is not open`);
  }
  return row;
}

async function foldLocker(store: Projection, event: ChainEvent, decoded: EventOf<"locker">) {
  switch (decoded.name) {
    case "SeriesOpened": {
      const { series_id, claim_token, params } = decoded.data;
      if (await store.series(series_id)) {
        throw new FoldError(event.id, `series ${series_id} already exists`);
      }
      const row: SeriesRow = {
        seriesId: series_id,
        claimToken: claim_token,
        params,
        lent: 0n,
        borrowed: 0n,
        debt: 0n,
        collected: 0n,
        claims: 0n,
        onSale: 0n,
        openSales: 0,
        nextSaleId: 0,
        recoveredCash: 0n,
        recoveredClaims: 0n,
      };
      await store.putSeries(row);
      await store.addClaimToken({ contract: claim_token, seriesId: series_id, addedBy: event.id });
      return;
    }
    case "ObligationOpened": {
      const { series_id, borrower, debt, collateral } = decoded.data;
      const owed = await series(store, event, series_id);
      const row = await store.obligation(series_id, borrower);
      const open = row?.status === "Open" ? row : undefined;
      await store.putObligation({
        seriesId: series_id,
        borrower,
        debt: (open?.debt ?? 0n) + debt,
        collateral: (open?.collateral ?? 0n) + collateral,
        status: "Open",
      });
      await store.putSeries({ ...owed, debt: owed.debt + debt });
      return;
    }
    case "ClaimMinted": {
      const owed = await series(store, event, decoded.data.series_id);
      await store.putSeries({ ...owed, claims: owed.claims + decoded.data.face });
      return;
    }
    case "Repaid": {
      const { series_id, borrower, amount, debt_left } = decoded.data;
      const row = await obligation(store, event, series_id, borrower);
      const left = minus(event, row.debt, amount, "the debt");
      if (left !== debt_left) {
        throw new FoldError(event.id, `debt left ${debt_left} does not match ${left}`);
      }
      const owed = await series(store, event, series_id);
      await store.putObligation({ ...row, debt: left, status: left === 0n ? "Repaid" : "Open" });
      await store.putSeries({
        ...owed,
        debt: minus(event, owed.debt, amount, "the series debt"),
        collected: owed.collected + amount,
      });
      return;
    }
    case "CollateralAdded": {
      const row = await obligation(store, event, decoded.data.series_id, decoded.data.borrower);
      await store.putObligation({ ...row, collateral: row.collateral + decoded.data.amount });
      return;
    }
    case "CollateralWithdrawn": {
      const { series_id, borrower, amount } = decoded.data;
      const row = await obligation(store, event, series_id, borrower);
      await store.putObligation({
        ...row,
        collateral: minus(event, row.collateral, amount, "the collateral"),
      });
      return;
    }
    case "SaleStarted": {
      const data = decoded.data;
      const owed = await series(store, event, data.series_id);
      const row = await obligation(store, event, data.series_id, data.borrower);
      if (data.sale_id !== owed.nextSaleId) {
        throw new FoldError(event.id, `sale ${data.sale_id} arrived out of sequence`);
      }
      if (row.debt !== data.debt || row.collateral !== data.lot) {
        throw new FoldError(event.id, "the sale does not match the obligation it sells");
      }
      const penalty = minus(event, data.target, data.debt, "the penalty");
      const sale: SaleRow = {
        seriesId: data.series_id,
        saleId: data.sale_id,
        borrower: data.borrower,
        starter: data.starter,
        debt: data.debt,
        target: data.target,
        starterShare: (penalty * BigInt(owed.params.liquidation.starter_share_bps)) / BPS,
        lot: data.lot,
        top: data.top,
        started: event.closedAt,
        open: true,
        surplus: null,
        shortfall: null,
      };
      await store.putSale(sale);
      await store.putObligation({ ...row, status: "Liquidated" } satisfies ObligationRow);
      await store.putSeries({
        ...owed,
        debt: minus(event, owed.debt, data.debt, "the series debt"),
        onSale: owed.onSale + data.target,
        openSales: owed.openSales + 1,
        nextSaleId: owed.nextSaleId + 1,
      });
      return;
    }
    case "SaleRestarted": {
      const row = await openSale(store, event, decoded.data.series_id, decoded.data.sale_id);
      await store.putSale({ ...row, top: decoded.data.top, started: event.closedAt });
      return;
    }
    case "SaleTaken": {
      const data = decoded.data;
      const row = await openSale(store, event, data.series_id, data.sale_id);
      const owed = await series(store, event, data.series_id);
      const toLenders = min(data.paid, row.debt);
      const toStarter = min(data.paid - toLenders, row.starterShare);
      const toReserve = data.paid - toLenders - toStarter;
      if (minus(event, row.target, data.paid, "the sale target") !== data.target_left) {
        throw new FoldError(event.id, "the sale target left does not match");
      }
      await store.putSale({
        ...row,
        debt: row.debt - toLenders,
        starterShare: row.starterShare - toStarter,
        target: data.target_left,
        lot: data.lot_left,
      });
      await store.putSeries({
        ...owed,
        collected: owed.collected + toLenders,
        onSale: minus(event, owed.onSale, data.paid, "the amount on sale"),
      });
      if (toReserve > 0n) {
        await addReserve(store, "locker", owed.params.purchase_token, toReserve);
      }
      return;
    }
    case "SaleClosed": {
      const data = decoded.data;
      const row = await openSale(store, event, data.series_id, data.sale_id);
      const owed = await series(store, event, data.series_id);
      await store.putSale({
        ...row,
        open: false,
        surplus: data.surplus,
        shortfall: data.shortfall,
      });
      await store.putSeries({
        ...owed,
        onSale: minus(event, owed.onSale, row.target, "the amount on sale"),
        openSales: owed.openSales - 1,
      });
      return;
    }
    case "Redeemed": {
      const { series_id, amount, paid } = decoded.data;
      const owed = await series(store, event, series_id);
      let { recoveredCash, recoveredClaims } = owed;
      if (recoveredClaims === 0n && owed.collected < owed.claims) {
        recoveredCash = owed.collected;
        recoveredClaims = owed.claims;
      }
      await store.putSeries({
        ...owed,
        claims: minus(event, owed.claims, amount, "the claims"),
        collected: minus(event, owed.collected, paid, "the collected cash"),
        recoveredCash,
        recoveredClaims,
      });
      return;
    }
    case "PaymentHeld":
      return addHeld(store, "locker", decoded.data.token, decoded.data.owner, decoded.data.amount);
    case "HeldPaymentWithdrawn": {
      const { token, owner } = decoded.data;
      const row = present(event, await store.held("locker", token, owner), "the held payment");
      await store.putHeld({ ...row, amount: 0n });
      return;
    }
    case "ReserveWithdrawn":
      return takeReserve(store, event, "locker", decoded.data.token, decoded.data.amount);
    default:
      return;
  }
}

function amountOf(event: ChainEvent, amount: bigint | undefined): bigint {
  if (amount === undefined) {
    throw new FoldError(event.id, "a token event has no amount");
  }
  return amount;
}

async function moveClaims(
  store: Projection,
  event: ChainEvent,
  seriesId: number,
  holder: string,
  change: bigint
) {
  const row = await store.claimBalance(seriesId, holder);
  const balance = (row?.balance ?? 0n) + change;
  if (balance < 0n) {
    throw new FoldError(event.id, `claims of ${holder} would go below zero`);
  }
  await store.putClaimBalance({ seriesId, holder, balance });
}

async function foldClaim(store: Projection, event: ChainEvent, decoded: EventOf<"claim">) {
  const token = present(event, await store.claimToken(event.contract), "the claim token");
  switch (decoded.name) {
    case "Mint":
      return moveClaims(
        store,
        event,
        token.seriesId,
        decoded.data.to,
        amountOf(event, decoded.data.amount)
      );
    case "Burn":
      return moveClaims(
        store,
        event,
        token.seriesId,
        decoded.data.from,
        -amountOf(event, decoded.data.amount)
      );
    case "Transfer":
    case "MuxedTransfer": {
      const amount = amountOf(event, decoded.data.amount);
      await moveClaims(store, event, token.seriesId, decoded.data.from, -amount);
      await moveClaims(store, event, token.seriesId, decoded.data.to, amount);
      return;
    }
    default:
      return;
  }
}

async function foldRate(store: Projection, event: ChainEvent, decoded: EventOf<"rateFeed">) {
  if (decoded.name !== "Recorded") {
    return;
  }
  const { term_days, auction_id, rate_tick, matched, reveal_end } = decoded.data;
  await store.addRate({
    termDays: term_days,
    auctionId: auction_id,
    rateTick: rate_tick,
    matched,
    revealEnd: reveal_end,
    ledger: event.ledger,
  });
}
