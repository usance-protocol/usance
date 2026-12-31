import { Address, hash, Keypair, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { agentSignature, authDigest, contractErrors, ruleIdsFor } from "../src/account.js";

const AUCTION = "CD3GLZ3CVZRWWFF4GXASVITFDK3CTHARDCDQLWZN5STXJX43MZFSCX73";
const USDC = "CAQCFVLOBK5GIULPNZRGATJJMIZL5BSP7X5YJVMGCPTUEPFM4AVSRCJU";
const XLM = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
const ACCOUNT = "CB2C6M5EKN65IDVHDEX3QT55LUKUOFX4ZW45ZK4MFGKIEWG625UQTFYP";
const VERIFIER = "CB6DU3IVIJZAT7XX6MHVEBFN3NKJV7MPVQ6VWF6CPYJUUX7LKFOH3XRB";

function call(contract: string, fn: string, sub: xdr.SorobanAuthorizedInvocation[] = []) {
  return new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
      new xdr.InvokeContractArgs({
        contractAddress: new Address(contract).toScAddress(),
        functionName: fn,
        args: [],
      })
    ),
    subInvocations: sub,
  });
}

const rules = new Map([
  [AUCTION, 1],
  [USDC, 4],
]);

describe("ruleIdsFor", () => {
  it("gives one rule per call, in the order the account sees them", () => {
    expect(ruleIdsFor(call(AUCTION, "commit_offer", [call(USDC, "transfer")]), rules)).toEqual([
      1, 4,
    ]);
  });

  it("will not sign a call to a contract the agent has no rule for", () => {
    expect(() => ruleIdsFor(call(AUCTION, "commit_bid", [call(XLM, "transfer")]), rules)).toThrow(
      /no rule for CDLZ/
    );
  });
});

describe("the account signature", () => {
  it("signs the SHA-256 of the sorted account, rule ids and payload", () => {
    const payload = Buffer.alloc(32, 7);
    const expected = hash(
      xdr.ScVal.scvMap([
        new xdr.ScMapEntry({
          key: xdr.ScVal.scvSymbol("account"),
          val: new Address(ACCOUNT).toScVal(),
        }),
        new xdr.ScMapEntry({
          key: xdr.ScVal.scvSymbol("context_rule_ids"),
          val: xdr.ScVal.scvVec([xdr.ScVal.scvU32(1), xdr.ScVal.scvU32(4)]),
        }),
        new xdr.ScMapEntry({
          key: xdr.ScVal.scvSymbol("signature_payload"),
          val: xdr.ScVal.scvBytes(payload),
        }),
      ]).toXdr()
    );
    expect(Buffer.from(authDigest(ACCOUNT, payload, [1, 4]))).toEqual(Buffer.from(expected));
  });

  it("carries the rule ids and one External signer whose signature verifies", () => {
    const keypair = Keypair.random();
    const payload = Buffer.alloc(32, 9);
    const signed = agentSignature(
      { account: ACCOUNT, verifier: VERIFIER, keypair, rules },
      payload,
      [1, 4]
    );
    if (signed.type !== "scvMap" || signed.map === null) throw new Error("not a map");
    expect(
      signed.map.map((entry) => (entry.key.type === "scvSymbol" ? String(entry.key.sym) : ""))
    ).toEqual(["context_rule_ids", "signers"]);
    const signers = signed.map[1]?.val;
    if (signers?.type !== "scvMap" || signers.map === null) throw new Error("no signers");
    const signature = signers.map[0]?.val;
    if (signature?.type !== "scvBytes") throw new Error("no signature");
    expect(
      keypair.verify(
        Buffer.from(authDigest(ACCOUNT, payload, [1, 4])),
        Buffer.from(signature.bytes.value)
      )
    ).toBe(true);
  });
});

describe("contractErrors", () => {
  it("finds each contract error code in the diagnostic events, once", () => {
    const events = [
      { toXdrObject: () => ({ data: { error: { contractCode: 3245 } } }) },
      {
        toXdrObject: () => ({
          data: { error: { contractCode: 3245 } },
          more: { contractCode: 3002 },
        }),
      },
    ];
    expect(contractErrors(events)).toEqual([3245, 3002]);
    expect(contractErrors([])).toEqual([]);
  });
});
