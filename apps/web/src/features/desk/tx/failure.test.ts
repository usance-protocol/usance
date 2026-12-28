import { xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { explain } from "./errors";
import { failureText, rejectionText } from "./failure";

const RESULT = xdr.TransactionResult.fromXDR(
  "AAAAAAAAPwX/////AAAAAQAAAAAAAAAY/////gAAAAA=",
  "base64"
);
const AUTH_EVENT = xdr.DiagnosticEvent.fromXDR(
  "AAAAAAAAAAAAAAABICLVbgq6ZFFvbmJgTSliMr6GT/37hNWGE+dCPKzgKygAAAACAAAAAAAAAAIAAAAPAAAABWVycm9yAAAAAAAAAgAAAAkAAAAGAAAAEAAAAAEAAAACAAAADgAAACZVbmF1dGhvcml6ZWQgZnVuY3Rpb24gY2FsbCBmb3IgYWRkcmVzcwAAAAAAEgAAAAAAAAAAiXnVN5H1ULbUKziQ2/ROih1cG1oa73BaAlet0xwhU6k=",
  "base64"
);

function contractEvent(code: number) {
  return {
    event: {
      body: {
        v0: {
          topics: [xdr.ScVal.scvSymbol("error"), xdr.ScVal.scvError(xdr.ScError.sceContract(code))],
        },
      },
    },
  };
}

const AUTH_CHANGED =
  "The figures changed after you reviewed them, so the network refused the transaction and nothing moved. On a collateral sale this happens when the price steps down. Start again to review the current figures.";

describe("failureText", () => {
  it("names the failed operation from a real Testnet result", () => {
    expect(failureText(RESULT, [])).toBe(
      "the transaction failed on chain: txFailed invokeHostFunctionTrapped"
    );
    expect(rejectionText(RESULT)).toBe(
      "the network rejected the transaction: txFailed invokeHostFunctionTrapped"
    );
  });

  it("explains the authorization mismatch from the real diagnostic event", () => {
    const text = failureText(RESULT, [AUTH_EVENT]);
    expect(text).toContain("(sceAuth scecInvalidAction)");
    expect(explain(new Error(text), null)).toBe(AUTH_CHANGED);
  });

  it("explains the authorization mismatch a re-check reports before anything is sent", () => {
    expect(explain(new Error("HostError: Error(Auth, InvalidAction)"), null)).toBe(AUTH_CHANGED);
  });

  it("carries a contract error code through to the contract's own wording", () => {
    const text = failureText(RESULT, [AUTH_EVENT, contractEvent(3)]);
    expect(text).toContain("(Error(Contract, #3))");
    expect(explain(new Error(text), { 3: { message: "RepayAboveDebt" } })).toBe(
      "That is more than the loan owes. Repay at most the amount owed."
    );
  });
});

describe("simulationText", () => {
  it("names a missing trustline instead of mislabelling the token's error #13", async () => {
    const { simulationText } = await import("./failure");
    const simulation = {
      error: "HostError: Error(Contract, #13)",
      events: [
        {
          event: {
            body: {
              v0: {
                topics: [{ symbol: "error" }, { error: { contract: 13 } }],
                data: { vec: [{ string: "trustline entry is missing for account" }] },
              },
            },
          },
        },
      ],
    };
    const text = simulationText(simulation);
    expect(explain(new Error(text), { 13: { message: "SaleCapReached" } })).toBe(
      "Your wallet has not added this asset yet. Add it by its code and issuer (see the Testnet guide), then try again."
    );
  });

  it("leaves a contract's own refusal to its error table", async () => {
    const { simulationText } = await import("./failure");
    const text = simulationText({ error: "HostError: Error(Contract, #5)", events: [] });
    expect(explain(new Error(text), { 5: { message: "RepayAboveDebt" } })).toBe(
      "That is more than the loan owes. Repay at most the amount owed."
    );
  });
});
