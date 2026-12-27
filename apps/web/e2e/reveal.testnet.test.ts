import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Asset, Keypair, Operation } from "@stellar/stellar-sdk";
import { commitment, newSalt, sealRate } from "@usance/sdk";
import { describe, expect, it } from "vitest";
import { TESTNET } from "@/config/testnet";
import { build } from "@/features/desk/actions";
import { held, readAuctionKey, readBalances, readPrice } from "@/features/desk/data";
import { borrowPreview } from "@/features/desk/preview";
import { toHex } from "@/features/desk/secrets";
import { historyApi } from "@/lib/history";
import { classic, fund, PASSPHRASE, run, state } from "./harness";

const PENDING = join(tmpdir(), "usance-desk-manual-reveal.json");

interface Pending {
  auctionId: number;
  commitEnd: number;
  revealEnd: number;
  commitment: string;
  salt: string;
  rateTick: number;
}

const now = () => Math.floor(Date.now() / 1000);

describe("a manual reveal on Stellar Testnet", () => {
  it("seals an offer to reveal by hand, beside a borrower who reveals automatically", async () => {
    if (existsSync(PENDING)) return;
    const s = state();
    await fund(s);
    const lender = Keypair.fromSecret(s.lender);
    const borrower = Keypair.fromSecret(s.borrower);
    const auctions = await historyApi.auctions();
    const open = auctions.find(
      (item) =>
        item.status === "Open" &&
        item.collateralToken === TESTNET.collaterals[3].id &&
        Number(item.commitStart) <= now() &&
        now() < Number(item.commitEnd) - 600
    );
    if (open === undefined) throw new Error("no tUSDM1 auction is taking orders for ten minutes");
    const detail = await historyApi.auction(open.id);
    if (detail === null) throw new Error("the auction vanished");
    const amount = BigInt(detail.config.min_funding);
    const needed = amount + amount / BigInt(10);
    const lenderUsdc = held((await readBalances(lender.publicKey())).usdc);
    if (lenderUsdc < needed) {
      const short = needed - lenderUsdc;
      await classic(borrower, [
        Operation.payment({
          destination: lender.publicKey(),
          asset: new Asset("USDC", TESTNET.usdcIssuer),
          amount: `${short / BigInt(10_000_000)}.${(short % BigInt(10_000_000)).toString().padStart(7, "0")}`,
        }),
      ]);
    }

    const offerSalt = newSalt();
    const key = await readAuctionKey(open.id);
    const offerKey = commitment({
      networkPassphrase: PASSPHRASE,
      auction: TESTNET.contracts.auction,
      key,
      owner: lender.publicKey(),
      side: "Offer",
      rateTick: 400,
      salt: offerSalt,
    });
    await run(
      lender,
      await build.lend(open.id, amount, offerKey, null).build(lender.publicKey(), now())
    );
    const pending: Pending = {
      auctionId: open.id,
      commitEnd: Number(detail.commitEnd),
      revealEnd: Number(detail.revealEnd),
      commitment: toHex(offerKey),
      salt: toHex(offerSalt),
      rateTick: 400,
    };
    writeFileSync(PENDING, JSON.stringify(pending), { mode: 0o600 });

    const price = await readPrice(TESTNET.collaterals[3].id);
    if (price === null) throw new Error("the oracle has no tUSDM1 price");
    const terms = {
      termDays: detail.config.term_days,
      bondBps: detail.config.bond_bps,
      initialMarginBps: detail.config.initial_margin_bps,
      maintenanceMarginBps: detail.config.maintenance_margin_bps,
      servicingFeeBps: detail.config.servicing_fee_bps,
      rateCapTicks: detail.config.rate_cap_ticks,
    };
    const borrow = borrowPreview(amount, 600, terms, price, { collateral: 7, purchase: 7 });
    const bidSalt = newSalt();
    const bidKey = commitment({
      networkPassphrase: PASSPHRASE,
      auction: TESTNET.contracts.auction,
      key,
      owner: borrower.publicKey(),
      side: "Bid",
      rateTick: 600,
      salt: bidSalt,
    });
    const sealed = await sealRate({
      rateTick: 600,
      salt: bidSalt,
      commitEnd: BigInt(detail.commitEnd),
    });
    await run(
      borrower,
      await build
        .borrow(open.id, amount, borrow.collateral, bidKey, sealed)
        .build(borrower.publicKey(), now())
    );
    const orders = (await historyApi.auction(open.id))?.orders ?? [];
    expect(orders.some((order) => order.commitment === pending.commitment)).toBe(true);
    expect(orders.some((order) => order.commitment === toHex(bidKey))).toBe(true);
  });

  it("reveals the sealed offer by hand once reveals open", async () => {
    if (!existsSync(PENDING)) throw new Error("run the first step while orders are open");
    const pending = JSON.parse(readFileSync(PENDING, "utf8")) as Pending;
    if (now() >= pending.revealEnd) throw new Error("the reveal window has closed");
    while (now() < pending.commitEnd + 10) {
      await new Promise((done) => setTimeout(done, 15_000));
    }
    const lender = Keypair.fromSecret(state().lender);
    await run(
      lender,
      await build
        .reveal(pending.auctionId, pending.commitment, pending.rateTick, pending.salt)
        .build(lender.publicKey(), now())
    );
    const order = (await historyApi.auction(pending.auctionId))?.orders.find(
      (item) => item.commitment === pending.commitment
    );
    expect(order?.rateTick).toBe(pending.rateTick);
    expect(order?.status).toBe("Revealed");
  });
});
