import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Keypair } from "@stellar/stellar-sdk";
import { commitment, newSalt, sealRate } from "@usance/sdk";
import { describe, expect, it } from "vitest";
import { TESTNET } from "@/config/testnet";
import { build } from "@/features/desk/actions";
import { readAuctionKey, readBalances, readPrice, held } from "@/features/desk/data";
import { borrowPreview, lendPreview, type Terms } from "@/features/desk/preview";
import { toHex } from "@/features/desk/secrets";
import { historyApi } from "@/lib/history";
import { fund, PASSPHRASE, refused, run, state, UNIT } from "./harness";

async function openTusdm1(): Promise<{
  id: number;
  terms: Terms;
  commitEnd: bigint;
  minOrder: bigint;
}> {
  const now = Math.floor(Date.now() / 1000);
  const auctions = await historyApi.auctions();
  const open = auctions.find(
    (item) =>
      item.status === "Open" &&
      item.collateralToken === TESTNET.collaterals[3].id &&
      Number(item.commitStart) <= now &&
      now < Number(item.commitEnd) - 600
  );
  if (open === undefined)
    throw new Error("no tUSDM1 auction is taking orders for the next ten minutes");
  const detail = await historyApi.auction(open.id);
  if (detail === null) throw new Error("the auction vanished");
  return {
    id: open.id,
    commitEnd: BigInt(detail.commitEnd),
    minOrder: BigInt(detail.config.min_order),
    terms: {
      termDays: detail.config.term_days,
      bondBps: detail.config.bond_bps,
      initialMarginBps: detail.config.initial_margin_bps,
      maintenanceMarginBps: detail.config.maintenance_margin_bps,
      servicingFeeBps: detail.config.servicing_fee_bps,
      rateCapTicks: detail.config.rate_cap_ticks,
    },
  };
}

async function seal(owner: string, auctionId: number, side: "Offer" | "Bid", rateTick: number) {
  const salt = newSalt();
  const key = commitment({
    networkPassphrase: PASSPHRASE,
    auction: TESTNET.contracts.auction,
    key: await readAuctionKey(auctionId),
    owner,
    side,
    rateTick,
    salt,
  });
  return { salt, key };
}

describe("the Desk on Stellar Testnet", () => {
  it("places, checks and cancels real orders with the Desk's own builders", async () => {
    const s = state();
    await fund(s);
    const lender = Keypair.fromSecret(s.lender);
    const borrower = Keypair.fromSecret(s.borrower);
    const market = await openTusdm1();
    const now = Math.floor(Date.now() / 1000);

    const amount = market.minOrder > UNIT * BigInt(100) ? market.minOrder : UNIT * BigInt(100);
    const before = held((await readBalances(lender.publicKey())).usdc);
    const lend = lendPreview(amount, 400, market.terms);
    const offer = await seal(lender.publicKey(), market.id, "Offer", 400);
    const sealed = await sealRate({ rateTick: 400, salt: offer.salt, commitEnd: market.commitEnd });
    await run(
      lender,
      await build.lend(market.id, amount, offer.key, sealed).build(lender.publicKey(), now)
    );
    const after = held((await readBalances(lender.publicKey())).usdc);
    expect(before - after).toBe(lend.total);
    const orders = (await historyApi.account(lender.publicKey())).orders;
    expect(
      orders.some(
        (order) => order.commitment === toHex(offer.key) && BigInt(order.amount) === amount
      )
    ).toBe(true);

    const price = await readPrice(TESTNET.collaterals[3].id);
    if (price === null) throw new Error("the oracle has no tUSDM1 price");
    const borrow = borrowPreview(amount, 600, market.terms, price, { collateral: 7, purchase: 7 });
    const tooLittle = await seal(borrower.publicKey(), market.id, "Bid", 600);
    const short = await refused(
      await build
        .borrow(market.id, amount, borrow.collateral - BigInt(1), tooLittle.key, null)
        .build(borrower.publicKey(), now)
    );
    expect(short).toMatch(/collateral is worth less/);
    const collateralBefore = held(
      (await readBalances(borrower.publicKey())).collateral[TESTNET.collaterals[3].id]
    );
    const bid = await seal(borrower.publicKey(), market.id, "Bid", 600);
    const bidSealed = await sealRate({
      rateTick: 600,
      salt: bid.salt,
      commitEnd: market.commitEnd,
    });
    await run(
      borrower,
      await build
        .borrow(market.id, amount, borrow.collateral, bid.key, bidSealed)
        .build(borrower.publicKey(), now)
    );
    const collateralAfter = held(
      (await readBalances(borrower.publicKey())).collateral[TESTNET.collaterals[3].id]
    );
    expect(collateralBefore - collateralAfter).toBe(borrow.collateral);
    writeFileSync(
      join(tmpdir(), "usance-desk-testnet-orders.json"),
      JSON.stringify({ auction: market.id, lend: toHex(offer.key), borrow: toHex(bid.key) })
    );

    const small = await seal(lender.publicKey(), market.id, "Offer", 400);
    const below = await refused(
      await build
        .lend(market.id, market.minOrder - BigInt(1), small.key, null)
        .build(lender.publicKey(), now)
    );
    expect(below).toMatch(/smallest order/);

    const spare = await seal(lender.publicKey(), market.id, "Offer", 500);
    const spareBefore = held((await readBalances(lender.publicKey())).usdc);
    await run(
      lender,
      await build.lend(market.id, amount, spare.key, null).build(lender.publicKey(), now)
    );
    await run(
      lender,
      await build.cancel(market.id, toHex(spare.key)).build(lender.publicKey(), now)
    );
    expect(held((await readBalances(lender.publicKey())).usdc)).toBe(spareBefore);
  });
});
