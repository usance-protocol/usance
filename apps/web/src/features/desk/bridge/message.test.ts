import { describe, expect, it } from "vitest";
import { CIRCLE, STELLAR_DOMAIN } from "./config";
import { forwarderHookData, toBytes32 } from "./encode";
import { readTransfer } from "./message";

const RECIPIENT = "GB2Z4S56QGENTQJFIQM7OVSE466YJY3TW7HY3ARZB2P5NZTRFXL2BDTR";

const word = (hex: string) => hex.replace(/^0x/, "").padStart(64, "0");
const u32 = (n: number) => n.toString(16).padStart(8, "0");
const u256 = (n: bigint) => n.toString(16).padStart(64, "0");

function message(options: {
  domain?: number;
  caller?: string;
  mintRecipient?: string;
  hook?: string;
}) {
  const forwarder = toBytes32(CIRCLE.forwarder);
  const header =
    u32(1) +
    u32(6) +
    u32(options.domain ?? STELLAR_DOMAIN) +
    word("ab") +
    word("01") +
    word("02") +
    word(options.caller ?? forwarder) +
    u32(2000) +
    u32(2000);
  const body =
    u32(1) +
    word("036cbd53842c5426634e7929541ec2318f3dcf7e") +
    word(options.mintRecipient ?? forwarder) +
    u256(BigInt(5_000_000)) +
    word("03") +
    u256(BigInt(0)) +
    u256(BigInt(1_500)) +
    u256(BigInt(0)) +
    (options.hook ?? forwarderHookData(RECIPIENT)).slice(2);
  return `0x${header}${body}`;
}

describe("readTransfer", () => {
  it("reads the amount, Circle's fee and the Stellar recipient of a transfer to the forwarder", () => {
    expect(readTransfer(message({}))).toEqual({
      amount: BigInt(5_000_000),
      fee: BigInt(1_500),
      recipient: RECIPIENT,
    });
  });

  it("refuses a message bound for another chain", () => {
    expect(() => readTransfer(message({ domain: 6 }))).toThrow(/Stellar/);
  });

  it("refuses a message not locked to Circle's forwarder", () => {
    expect(() => readTransfer(message({ caller: "0x01" }))).toThrow(/forwarder/);
    expect(() => readTransfer(message({ mintRecipient: "0x01" }))).toThrow(/forwarder/);
  });

  it("refuses a message without a readable Stellar recipient", () => {
    expect(() => readTransfer(message({ hook: "0x" }))).toThrow(/recipient/);
    expect(() => readTransfer("0x1234")).toThrow();
  });
});
