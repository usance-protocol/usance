import { readFileSync } from "node:fs";
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk";
import { createPublicClient, createWalletClient, erc20Abi, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { describe, expect, it } from "vitest";
import { TESTNET } from "@/config/testnet";
import { CIRCLE, DEFAULT_SOURCE, chainByKey } from "@/features/desk/bridge/config";
import { isStellarRecipient, maxFeeFor, stellarUnits } from "@/features/desk/bridge/encode";
import { burnWith } from "@/features/desk/bridge/evm";
import { readAttestation, readStandardFeeBps } from "@/features/desk/bridge/iris";
import { readTransfer } from "@/features/desk/bridge/message";
import { mintSpec } from "@/features/desk/bridge/mint";
import { held, readHolding } from "@/features/desk/data";
import { addTrustlines } from "@/features/desk/wallet/trustline";
import { PASSPHRASE, run } from "./harness";

const KEY_FILE = process.env.BRIDGE_EVM_KEY_FILE;
const SOURCE = chainByKey(process.env.BRIDGE_SOURCE ?? DEFAULT_SOURCE.key);
const RECIPIENT = process.env.BRIDGE_RECIPIENT;
const AMOUNT = BigInt(process.env.BRIDGE_AMOUNT ?? "1000000");
const RESUME = process.env.BRIDGE_BURN_HASH;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

function privateKey(path: string): `0x${string}` {
  const value = readFileSync(path, "utf8").trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(value)) {
    throw new Error("the key file must hold a 0x-prefixed 32-byte key");
  }
  return `0x${value.slice(2)}`;
}

async function funded(): Promise<Keypair> {
  const signer = Keypair.random();
  const answer = await fetch(`https://friendbot.stellar.org?addr=${signer.publicKey()}`);
  if (!answer.ok) throw new Error("friendbot refused");
  return signer;
}

describe.skipIf(KEY_FILE === undefined)("Bring USDC from another chain to Stellar Testnet", () => {
  it(
    "burns on the source chain, waits for Circle, and delivers through the forwarder",
    async () => {
      if (SOURCE === undefined)
        throw new Error(`unknown BRIDGE_SOURCE ${process.env.BRIDGE_SOURCE}`);
      const account = privateKeyToAccount(privateKey(KEY_FILE ?? ""));
      const transport = http();
      const reader = createPublicClient({ chain: SOURCE.chain, transport });
      const writer = createWalletClient({ account, chain: SOURCE.chain, transport });
      const balance = await reader.readContract({
        address: SOURCE.usdc,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [account.address],
      });
      if (RESUME === undefined) {
        expect(balance >= AMOUNT, `${account.address} holds ${balance} USDC units`).toBe(true);
      }

      const submitter = await funded();
      let recipient: string;
      if (RECIPIENT === undefined) {
        recipient = submitter.publicKey();
        await addTrustlines(recipient, [CIRCLE.usdc], async (xdr) => {
          const tx = TransactionBuilder.fromXDR(xdr, PASSPHRASE);
          tx.sign(submitter);
          return tx.toXDR();
        });
      } else {
        if (!isStellarRecipient(RECIPIENT))
          throw new Error("BRIDGE_RECIPIENT is not a Stellar address");
        recipient = RECIPIENT;
      }
      const before = await readHolding(CIRCLE.usdc.contract, recipient);
      expect(before, `${recipient} needs a trustline to Circle's USDC`).not.toBe("no-trustline");

      const maxFee = maxFeeFor(AMOUNT, await readStandardFeeBps(SOURCE.domain));
      if (RESUME !== undefined && !/^0x[0-9a-fA-F]{64}$/.test(RESUME)) {
        throw new Error("BRIDGE_BURN_HASH must be a 0x-prefixed transaction hash");
      }
      const burnHash =
        RESUME !== undefined
          ? RESUME
          : await burnWith(
              { writer, reader },
              {
                source: SOURCE,
                owner: account.address,
                amount: AMOUNT,
                maxFee,
                stellarRecipient: recipient,
                onStep: (step) => console.info(`${SOURCE.name}: ${step}`),
              }
            );
      const explorer = SOURCE.chain.blockExplorers?.default.url ?? "";
      console.info(`burn on ${SOURCE.name}: ${explorer}/tx/${burnHash}`);

      let ready = await readAttestation(SOURCE.domain, burnHash);
      const deadline = Date.now() + 40 * 60_000;
      while (ready.state !== "ready" && Date.now() < deadline) {
        await pause(10_000);
        ready = await readAttestation(SOURCE.domain, burnHash);
      }
      if (ready.state !== "ready") throw new Error("Circle did not attest within 40 minutes");

      const transfer = readTransfer(ready.message);
      expect(transfer.recipient).toBe(recipient);
      expect(transfer.amount).toBe(AMOUNT);

      const minted = await run(
        submitter,
        await mintSpec(ready.message, ready.attestation).build(submitter.publicKey(), 0)
      );
      console.info(`mint on Stellar: ${TESTNET.explorer}/tx/${minted.hash}`);
      const after = await readHolding(CIRCLE.usdc.contract, recipient);
      expect(held(after) - held(before)).toBe(stellarUnits(transfer.amount - transfer.fee));
      console.info(
        `delivered ${stellarUnits(transfer.amount - transfer.fee)} units of USDC to ${recipient}`
      );
    },
    45 * 60_000
  );
});
