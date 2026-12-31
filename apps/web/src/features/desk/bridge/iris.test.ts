import { afterEach, describe, expect, it, vi } from "vitest";
import { readAttestation } from "./iris";

const HASH = "0x7e18b39d6f2d73c35c76a8c90cbddd285778ef879f51450a6cff1da6830fed3d";

function answer(status: number, body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(body), { status }))
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("readAttestation", () => {
  it("waits while Circle still confirms, when it sends no message yet", async () => {
    answer(200, {
      messages: [
        {
          attestation: "PENDING",
          message: null,
          eventNonce: "0xc6bb",
          cctpVersion: 2,
          status: "pending_confirmations",
          delayReason: null,
        },
      ],
    });
    expect(await readAttestation(6, HASH)).toEqual({ state: "waiting" });
  });

  it("waits while Circle has not seen the burn", async () => {
    answer(404, { error: "Message not found for provided parameters" });
    expect(await readAttestation(6, HASH)).toEqual({ state: "waiting" });
  });

  it("returns the message and attestation once complete", async () => {
    answer(200, { messages: [{ status: "complete", message: "0xabcd", attestation: "0x1234" }] });
    expect(await readAttestation(6, HASH)).toEqual({
      state: "ready",
      message: "0xabcd",
      attestation: "0x1234",
    });
  });

  it("reports any other answer as an error", async () => {
    answer(500, {});
    await expect(readAttestation(6, HASH)).rejects.toThrow(/500/);
  });
});
