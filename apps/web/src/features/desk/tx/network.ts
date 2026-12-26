import { rpc, type Transaction } from "@stellar/stellar-sdk";
import { BROWSER_RPC_URL } from "@/config/api";
import { historyApi } from "@/lib/history";
import { failureText, rejectionText } from "./failure";

const server = new rpc.Server(BROWSER_RPC_URL);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

export async function sendSigned(tx: Transaction): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const answer = await server.sendTransaction(tx);
    if (answer.status === "PENDING" || answer.status === "DUPLICATE") return answer.hash;
    if (answer.status === "ERROR") {
      throw new Error(rejectionText(answer.errorResult));
    }
    await pause(1_500 * (attempt + 1));
  }
  throw new Error("the network was too busy to accept the transaction; try again");
}

export async function waitConfirmed(hash: string, timeoutMs = 90_000): Promise<number> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const answer = await server.getTransaction(hash);
    if (answer.status === rpc.Api.GetTransactionStatus.SUCCESS) return answer.ledger;
    if (answer.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new Error(failureText(answer.resultXdr, answer.diagnosticEventsXdr));
    }
    await pause(1_500);
  }
  throw new Error("timed out waiting for a ledger to confirm the transaction");
}

export async function waitRecorded(ledger: number, timeoutMs = 120_000): Promise<boolean> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    try {
      const status = await historyApi.status();
      if (status.nextLedger !== null && status.nextLedger > ledger) return true;
    } catch (error) {
      console.warn("the history API could not be reached while recording a transaction", error);
    }
    await pause(3_000);
  }
  return false;
}
