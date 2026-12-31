import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { createPublicClient, createWalletClient, erc20Abi, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { describe, expect, it } from "vitest";
import { CIRCLE, DEFAULT_SOURCE } from "@/features/desk/bridge/config";
import { maxFeeFor, stellarUnits } from "@/features/desk/bridge/encode";
import { burnWith } from "@/features/desk/bridge/evm";
import { readAttestation, readStandardFeeBps } from "@/features/desk/bridge/iris";
import { readTransfer } from "@/features/desk/bridge/message";
import { mintSpec } from "@/features/desk/bridge/mint";
import { readHolding } from "@/features/desk/data";
import { addTrustlines } from "@/features/desk/wallet/trustline";
import { PASSPHRASE, run } from "./harness";

const KEY = process.env.BRIDGE_EVM_KEY;
const AMOUNT = BigInt(process.env.BRIDGE_AMOUNT ?? "1000000");
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

function privateKey(value: string): `0x${string}` {
  if (!/^0x[0-9a-fA-F]{64}$/.test(value))
    throw new Error("BRIDGE_EVM_KEY must be a 0x-prefixed 32-byte key");
  return `0x${value.slice(2)}`;
}

describe.skipIf(KEY === undefined)("Bring USDC from Base Sepolia to Stellar Testnet", () => {
  it("burns on Base Sepolia, waits for Circle, and delivers through the forwarder", async () => {
    const account = privateKeyToAccount(privateKey(KEY ?? ""));
    const transport = http();
    const reader = createPublicClient({ chain: DEFAULT_SOURCE.chain, transport });
    const writer = createWalletClient({ account, chain: DEFAULT_SOURCE.chain, transport });
    const held = await reader.readContract({
      address: DEFAULT_SOURCE.usdc,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [account.address],
    });
    expect(held >= AMOUNT, `the Base Sepolia account holds ${held} USDC units`).toBe(true);

    const stellar = Keypair.random();
    const friendbot = await fetch(`https://friendbot.stellar.org?addr=${stellar.publicKey()}`);
    expect(friendbot.ok).toBe(true);
    await addTrustlines(stellar.publicKey(), [CIRCLE.usdc], async (xdr) => {
      const tx = TransactionBuilder.fromXDR(xdr, PASSPHRASE);
      tx.sign(stellar);
      return tx.toXDR();
    });
    expect(await readHolding(CIRCLE.usdc.contract, stellar.publicKey())).toBe(BigInt(0));

    const maxFee = maxFeeFor(AMOUNT, await readStandardFeeBps(DEFAULT_SOURCE.domain));
    const burnHash = await burnWith(
      { writer, reader },
      {
        source: DEFAULT_SOURCE,
        owner: account.address,
        amount: AMOUNT,
        maxFee,
        stellarRecipient: stellar.publicKey(),
        onStep: (step) => console.info(`base sepolia: ${step}`),
      }
    );
    console.info(`burn ${burnHash}`);

    let ready = await readAttestation(DEFAULT_SOURCE.domain, burnHash);
    const deadline = Date.now() + 40 * 60_000;
    while (ready.state !== "ready" && Date.now() < deadline) {
      await pause(15_000);
      ready = await readAttestation(DEFAULT_SOURCE.domain, burnHash);
    }
    if (ready.state !== "ready") throw new Error("Circle did not attest within 40 minutes");

    const transfer = readTransfer(ready.message);
    expect(transfer.recipient).toBe(stellar.publicKey());
    expect(transfer.amount).toBe(AMOUNT);

    const minted = await run(
      stellar,
      await mintSpec(ready.message, ready.attestation).build(stellar.publicKey(), 0)
    );
    console.info(`mint ${minted.hash}`);
    expect(await readHolding(CIRCLE.usdc.contract, stellar.publicKey())).toBe(
      stellarUnits(transfer.amount - transfer.fee)
    );
  });
});
