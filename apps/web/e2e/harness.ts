import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  Asset,
  contract,
  Horizon,
  Keypair,
  Operation,
  TransactionBuilder,
  rpc,
} from "@stellar/stellar-sdk";
import { auction as auctionContract } from "@usance/sdk";
import { expect } from "vitest";
import { TESTNET } from "@/config/testnet";
import { explain } from "@/features/desk/tx/errors";
import { simulationText } from "@/features/desk/tx/failure";
import { sendSigned, waitConfirmed, waitRecorded } from "@/features/desk/tx/network";

export const PASSPHRASE = TESTNET.networkPassphrase;
export const STATE = join(tmpdir(), "usance-desk-testnet.json");
const BLEND_FAUCET = "https://ewqw4hx7oa.execute-api.us-east-1.amazonaws.com/getAssets";
export const ISSUER = Keypair.fromSecret(
  execFileSync("stellar", ["keys", "secret", "usance-tusdm1-issuer"], { encoding: "utf8" }).trim()
);
export const TUSDM1 = new Asset("tUSDM1", ISSUER.publicKey());
export const UNIT = BigInt(10_000_000);
export const horizon = new Horizon.Server("https://horizon-testnet.stellar.org");
export const server = new rpc.Server("https://soroban-testnet.stellar.org");

export interface State {
  lender: string;
  borrower: string;
  funded: boolean;
}

export function state(): State {
  if (existsSync(STATE)) return JSON.parse(readFileSync(STATE, "utf8")) as State;
  const fresh = {
    lender: Keypair.random().secret(),
    borrower: Keypair.random().secret(),
    funded: false,
  };
  writeFileSync(STATE, JSON.stringify(fresh), { mode: 0o600 });
  return fresh;
}

export async function classic(signer: Keypair, operations: ReturnType<typeof Operation.payment>[]) {
  const account = await horizon.loadAccount(signer.publicKey());
  const builder = new TransactionBuilder(account, {
    fee: "1000",
    networkPassphrase: PASSPHRASE,
  }).setTimeout(120);
  for (const op of operations) builder.addOperation(op);
  const tx = builder.build();
  tx.sign(signer);
  await horizon.submitTransaction(tx);
}

export async function faucet(signer: Keypair) {
  const response = await fetch(`${BLEND_FAUCET}?userId=${signer.publicKey()}`);
  if (!response.ok) throw new Error(`the Blend faucet answered ${response.status}`);
  const tx = TransactionBuilder.fromXDR(await response.text(), PASSPHRASE);
  tx.sign(signer);
  const sent = await server.sendTransaction(tx);
  if (sent.status === "ERROR") throw new Error("the faucet transaction was refused");
  const result = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (result.status !== "SUCCESS") throw new Error("the faucet transaction failed");
}

export async function fund(s: State) {
  if (s.funded) return;
  for (const secret of [s.lender, s.borrower]) {
    const signer = Keypair.fromSecret(secret);
    const answer = await fetch(`https://friendbot.stellar.org?addr=${signer.publicKey()}`);
    if (!answer.ok) throw new Error("friendbot refused");
    await faucet(signer);
  }
  const borrower = Keypair.fromSecret(s.borrower);
  await classic(borrower, [Operation.changeTrust({ asset: TUSDM1 })]);
  await classic(ISSUER, [
    Operation.payment({ destination: borrower.publicKey(), asset: TUSDM1, amount: "3000" }),
  ]);
  writeFileSync(STATE, JSON.stringify({ ...s, funded: true }), { mode: 0o600 });
}

export async function run<T>(signer: Keypair, made: contract.AssembledTransaction<T>) {
  await made.simulate({ restore: false });
  const simulation = made.simulation;
  if (simulation !== undefined && rpc.Api.isSimulationError(simulation))
    throw new Error(simulation.error);
  await made.sign({
    signTransaction: contract.basicNodeSigner(signer, PASSPHRASE).signTransaction,
  });
  if (made.signed === undefined) throw new Error("not signed");
  const hash = await sendSigned(made.signed);
  const ledger = await waitConfirmed(hash);
  expect(await waitRecorded(ledger)).toBe(true);
  return { hash, ledger };
}

export async function refused<T>(
  made: contract.AssembledTransaction<T>,
  table: Parameters<typeof explain>[1] = auctionContract.Error
): Promise<string> {
  try {
    await made.simulate({ restore: false });
  } catch (error) {
    return explain(error, table);
  }
  const simulation = made.simulation;
  if (simulation !== undefined && rpc.Api.isSimulationError(simulation))
    return explain(simulationText(simulation), table);
  throw new Error("expected the contract to refuse this order");
}
