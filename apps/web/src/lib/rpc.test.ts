import { describe, expect, it } from "vitest";
import { patiently } from "./rpc";

describe("reading from a busy RPC", () => {
  const busy = Object.assign(new Error("preflight queue full; retry later"), { code: -32004 });
  const instant = async () => undefined;

  it("waits and asks again when the RPC says it is busy", async () => {
    let calls = 0;
    const read = async () => {
      calls += 1;
      if (calls < 3) throw busy;
      return "answer";
    };
    expect(await patiently(read, instant)).toBe("answer");
    expect(calls).toBe(3);
  });

  it("passes any other error straight on, and gives up after the last retry", async () => {
    const broken = new Error("the contract refused");
    await expect(patiently(async () => Promise.reject(broken), instant)).rejects.toBe(broken);
    let calls = 0;
    await expect(
      patiently(async () => {
        calls += 1;
        throw busy;
      }, instant)
    ).rejects.toBe(busy);
    expect(calls).toBe(4);
  });
});
