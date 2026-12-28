import { Keypair, rpc, TransactionBuilder } from "@stellar/stellar-sdk";
import { commitment, lendVault, locker, sealRate, newSalt } from "@usance/sdk";
import { describe, expect, it } from "vitest";
import { BROWSER_RPC_URL } from "@/config/api";
import { TESTNET } from "@/config/testnet";
import { build } from "@/features/desk/actions";
import { held, readBalances, readCalendars, readLoans, readVaultValue } from "@/features/desk/data";
import { purchase } from "@/features/desk/preview";
import { nextSlot } from "@/features/desk/slots";
import { addTrustlines } from "@/features/desk/wallet/trustline";
import { missingStandIns, requestStandIns, STAND_INS } from "@/features/desk/faucet";
import { waitConfirmed } from "@/features/desk/tx/network";
import { salePriceAt } from "@/lib/salePrice";
import { recheck, waitForStep } from "@/features/desk/tx/useTransaction";
import { historyApi } from "@/lib/history";
import { fund, PASSPHRASE, refused, run, state, UNIT } from "./harness";

const TUSDM1 = TESTNET.collaterals[3].id;

function now() {
  return Math.floor(Date.now() / 1000);
}

async function openLoan(address: string): Promise<number | null> {
  const account = await historyApi.account(address);
  const settled = [
    ...new Set(
      account.orders
        .filter((order) => order.side === "Bid" && order.status === "Settled")
        .map((order) => order.auctionId)
    ),
  ];
  const loans = await readLoans(address, settled);
  return loans[0]?.seriesId ?? null;
}

describe("the Desk's loan and vault actions on Stellar Testnet", () => {
  it("adds and withdraws collateral, repays part, then all, and returns the collateral", async () => {
    const s = state();
    await fund(s);
    const borrower = Keypair.fromSecret(s.borrower);
    const me = borrower.publicKey();
    const found = await openLoan(me);
    if (found === null)
      throw new Error(
        "the test borrower has no open loan: run desk.testnet.test.ts and wait for its auction to clear"
      );
    const LOAN = found;
    const loanOf = async (address: string) => (await readLoans(address, [LOAN]))[0] ?? null;
    const start = await loanOf(me);
    if (start === null) throw new Error(`loan ${LOAN} closed while the test started`);
    const wallet = await readBalances(me);

    await run(borrower, await build.addCollateral(LOAN, UNIT).build(me, now()));
    const added = await loanOf(me);
    expect(added?.collateral).toBe(start.collateral + UNIT);
    expect(held((await readBalances(me)).collateral[TUSDM1])).toBe(
      held(wallet.collateral[TUSDM1]) - UNIT
    );

    await run(borrower, await build.withdrawCollateral(LOAN, UNIT).build(me, now()));
    expect((await loanOf(me))?.collateral).toBe(start.collateral);

    const tooMuch = await refused(
      await build.repay(LOAN, start.debt + BigInt(1)).build(me, now()),
      locker.Error
    );
    expect(tooMuch).toBe("That is more than the loan owes. Repay at most the amount owed.");

    const part = BigInt(10) * UNIT;
    await run(borrower, await build.repay(LOAN, part).build(me, now()));
    const after = await loanOf(me);
    expect(after?.debt).toBe(start.debt - part);
    expect(held((await readBalances(me)).usdc)).toBe(held(wallet.usdc) - part);

    await run(borrower, await build.repay(LOAN, start.debt - part).build(me, now()));
    expect(await loanOf(me)).toBeNull();
    const end = await readBalances(me);
    expect(held(end.usdc)).toBe(held(wallet.usdc) - start.debt);
    expect(held(end.collateral[TUSDM1])).toBe(held(wallet.collateral[TUSDM1]) + start.collateral);
  });

  it("deposits into the vault, queues and cancels an offer, and withdraws everything", async () => {
    const s = state();
    await fund(s);
    const lender = Keypair.fromSecret(s.lender);
    const me = lender.publicKey();
    const usdcBefore = held((await readBalances(me)).usdc);
    const valueBefore = await readVaultValue(me);
    const deposit = BigInt(20) * UNIT;

    const { ledger } = await run(lender, await build.deposit(deposit).build(me, now()));
    const value = await readVaultValue(me);
    expect(value).toBeGreaterThanOrEqual(valueBefore + deposit - BigInt(2));
    expect(value).toBeLessThanOrEqual(valueBefore + deposit + deposit / BigInt(100_000));
    expect(held((await readBalances(me)).usdc)).toBe(usdcBefore - deposit);

    const calendars = await readCalendars();
    const choice = calendars
      .map((calendar) => ({ calendar, slot: nextSlot(calendar, now()) }))
      .find((item) => item.slot !== null && item.slot.commitStart > now() + 600);
    if (choice === undefined || choice.slot === null)
      throw new Error("no calendar has an auction far enough ahead to queue for");
    const { calendar, slot } = choice;
    const salt = newSalt();
    const rateTick = 450;
    const key = commitment({
      networkPassphrase: PASSPHRASE,
      auction: TESTNET.contracts.auction,
      key: { scheduleId: calendar.scheduleId, slot: slot.slot },
      owner: TESTNET.contracts.lendVault,
      side: "Offer",
      rateTick,
      salt,
    });
    const sealed = await sealRate({ rateTick, salt, commitEnd: slot.commitEnd });
    const amount = BigInt(10) * UNIT;
    await run(
      lender,
      await build.queue(calendar.scheduleId, slot.slot, amount, key, sealed).build(me, now())
    );
    const vault = new lendVault.Client({
      rpcUrl: BROWSER_RPC_URL,
      networkPassphrase: PASSPHRASE,
      contractId: TESTNET.contracts.lendVault,
    });
    const queued = async () =>
      (
        await vault.queued({
          lender: me,
          schedule_id: calendar.scheduleId,
          slot: slot.slot,
        })
      ).result;
    expect((await queued())?.amount).toBe(amount);

    await run(lender, await build.cancelQueued(calendar.scheduleId, slot.slot).build(me, now()));
    expect((await queued()) ?? null).toBeNull();

    const position = await historyApi.vaultLender(me);
    if (position === null)
      throw new Error(`the history API has no vault position after ledger ${ledger}`);
    await run(lender, await build.withdraw(BigInt(position.bTokens)).build(me, now()));
    expect(await readVaultValue(me)).toBe(BigInt(0));
    const back = held((await readBalances(me)).usdc);
    expect(back).toBeGreaterThanOrEqual(usdcBefore + valueBefore - BigInt(2));

    const emissions = await vault.emissions();
    const owed = await refused(await build.claimBlnd().build(me, now()), lendVault.Error).catch(
      (error: unknown) => (error instanceof Error ? error.message : String(error))
    );
    if (owed === "expected the contract to refuse this order")
      await run(lender, await build.claimBlnd().build(me, now()));
    else expect(owed, JSON.stringify(emissions.result.map(String))).toBe("Nothing is owed here.");
  });

  it("buys collateral from an open sale at no more than the price the Desk shows", async () => {
    const s = state();
    await fund(s);
    const buyer = Keypair.fromSecret(s.borrower);
    const me = buyer.publicKey();
    const sales = await historyApi.sales();
    const sale = sales.find((item) => item.open && item.borrower !== me && BigInt(item.lot) > UNIT);
    if (sale === undefined) throw new Error("no collateral sale is open on Testnet right now");
    const series = await historyApi.series(sale.seriesId);
    if (series === null) throw new Error(`series ${sale.seriesId} is missing`);
    const token = series.params.collateral_token;
    const step = { started: Number(sale.started), step: Number(series.params.liquidation.step) };
    await new Promise((done) => setTimeout(done, waitForStep(step, now())));
    const price = salePriceAt(
      { top: BigInt(sale.top), started: Number(sale.started) },
      {
        cutBps: series.params.liquidation.cut_bps,
        step: BigInt(series.params.liquidation.step),
        tail: BigInt(series.params.liquidation.tail),
        cuspBps: series.params.liquidation.cusp_bps,
      },
      now()
    );
    expect(price.needsRestart).toBe(false);
    const before = await readBalances(me);
    const amount = UNIT / BigInt(2);
    const expected = purchase(
      { target: BigInt(sale.target), lot: BigInt(sale.lot) },
      { value: price.value, decimals: 14 },
      { collateral: series.params.collateral_decimals, purchase: series.params.purchase_decimals },
      amount,
      BigInt(series.params.liquidation.dust)
    );
    if (!expected.ok) throw new Error(`the Desk would refuse this purchase: ${expected.reason}`);

    await run(
      buyer,
      await build.buy(sale.seriesId, sale.saleId, amount, price.value).build(me, now())
    );
    const after = await readBalances(me);
    expect(held(after.collateral[token])).toBe(
      held(before.collateral[token]) + expected.collateral
    );
    expect(held(before.usdc) - held(after.usdc)).toBe(expected.paid);
  });

  it("checks a purchase again after the sale price steps down, so the wallet signs the current price", async () => {
    const s = state();
    await fund(s);
    const me = Keypair.fromSecret(s.borrower).publicKey();
    const sales = await historyApi.sales();
    const sale = sales.find((item) => item.open && item.borrower !== me && BigInt(item.lot) > UNIT);
    if (sale === undefined) throw new Error("no collateral sale is open on Testnet right now");
    const series = await historyApi.series(sale.seriesId);
    if (series === null) throw new Error(`series ${sale.seriesId} is missing`);
    const step = { started: Number(sale.started), step: Number(series.params.liquidation.step) };
    const priceAt = (at: number) =>
      salePriceAt(
        { top: BigInt(sale.top), started: Number(sale.started) },
        {
          cutBps: series.params.liquidation.cut_bps,
          step: BigInt(series.params.liquidation.step),
          tail: BigInt(series.params.liquidation.tail),
          cuspBps: series.params.liquidation.cusp_bps,
        },
        at
      );
    await new Promise((done) => setTimeout(done, waitForStep(step, now())));
    const reviewed = priceAt(now());
    expect(reviewed.needsRestart).toBe(false);
    const spec = {
      label: "buy",
      invalidate: [],
      ...build.buy(sale.seriesId, sale.saleId, UNIT / BigInt(2), reviewed.value),
    };
    const stale = await spec.build(me, now());
    await stale.simulate({ restore: false });
    expect(stale.simulation !== undefined && !rpc.Api.isSimulationError(stale.simulation)).toBe(
      true
    );
    const left = step.step - ((now() - step.started) % step.step);
    await new Promise((done) => setTimeout(done, (left + 3) * 1000));
    expect(priceAt(now()).value).toBeLessThan(reviewed.value);

    await stale.simulate({ restore: false });
    expect(
      stale.simulation !== undefined && rpc.Api.isSimulationError(stale.simulation)
        ? stale.simulation.error
        : ""
    ).toContain("Error(Auth, InvalidAction)");

    const fresh = await recheck(spec, me, now());
    expect(fresh.simulation !== undefined && !rpc.Api.isSimulationError(fresh.simulation)).toBe(
      true
    );
    expect(fresh.built?.toXDR()).not.toBe(stale.built?.toXDR());
  });

  it("adds an asset to a new wallet the way the Desk's Add button does", async () => {
    const fresh = Keypair.random();
    const answer = await fetch(`https://friendbot.stellar.org?addr=${fresh.publicKey()}`);
    expect(answer.ok).toBe(true);
    const before = await readBalances(fresh.publicKey());
    expect(before.collateral[TUSDM1]).toBe("no-trustline");
    const stand = TESTNET.collaterals[3];
    await addTrustlines(fresh.publicKey(), [stand], async (xdr) => {
      const tx = TransactionBuilder.fromXDR(xdr, PASSPHRASE);
      tx.sign(fresh);
      return tx.toXDR();
    });
    expect((await readBalances(fresh.publicKey())).collateral[TUSDM1]).toBe(BigInt(0));
  });

  it("gives a brand-new tester collateral through the faucet, once every 24 hours", async () => {
    const fresh = Keypair.random();
    expect((await fetch(`https://friendbot.stellar.org?addr=${fresh.publicKey()}`)).ok).toBe(true);
    const sign = async (xdr: string) => {
      const tx = TransactionBuilder.fromXDR(xdr, PASSPHRASE);
      tx.sign(fresh);
      return tx.toXDR();
    };
    const missing = missingStandIns(await readBalances(fresh.publicKey()));
    expect(missing.map((item) => item.code)).toEqual(["tUSDY", "tBENJI", "tUSDM1"]);
    await addTrustlines(fresh.publicKey(), missing, sign);

    const grant = await requestStandIns(fresh.publicKey());
    await waitConfirmed(grant.hash);
    const after = await readBalances(fresh.publicKey());
    for (const item of STAND_INS) {
      expect(held(after.collateral[item.id])).toBe(BigInt(1_000) * UNIT);
    }

    const second = Keypair.random();
    expect((await fetch(`https://friendbot.stellar.org?addr=${second.publicKey()}`)).ok).toBe(true);
    await addTrustlines(second.publicKey(), STAND_INS, async (xdr) => {
      const tx = TransactionBuilder.fromXDR(xdr, PASSPHRASE);
      tx.sign(second);
      return tx.toXDR();
    });
    await expect(requestStandIns(second.publicKey())).rejects.toThrow(
      "this address or IP address already received test collateral in the last 24 hours"
    );
  });
});
