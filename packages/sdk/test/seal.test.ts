import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import {
  MAX_SEALED_BYTES,
  QUICKNET,
  openSeal,
  readSeal,
  relaySource,
  revealRound,
  roundOpensAt,
  sealRate,
  type Beacon,
  type BeaconSource,
} from "../src/seal.js";

const fixture = (name: string) => new URL(`./fixtures/${name}`, import.meta.url);
const BEACON: Beacon = JSON.parse(readFileSync(fixture("quicknet-round-1000000.json"), "utf8"));
const GO_SEALED = new Uint8Array(readFileSync(fixture("tle-round-1000000.age")));
const SALT = Uint8Array.from({ length: 32 }, (_, index) => index);
const ROUND = 1_000_000;

const stored: BeaconSource = {
  get: async (round) => {
    if (round !== BEACON.round) throw new Error(`no stored beacon for round ${round}`);
    return BEACON;
  },
};

function answering(byRelay: Record<string, Beacon | number>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    const relay = Object.keys(byRelay).find((name) => url.startsWith(name));
    const answer = relay === undefined ? 404 : byRelay[relay];
    if (typeof answer === "number") return new Response("", { status: answer });
    return new Response(JSON.stringify(answer), { status: 200 });
  }) as typeof fetch;
}

describe("sealed rates", () => {
  it("open a rate drand's own Go tle sealed, checking the beacon against the pinned quicknet key", async () => {
    expect(readSeal(GO_SEALED)).toEqual({ round: ROUND, chainHash: QUICKNET.hash });
    const opened = await openSeal(GO_SEALED, stored);
    expect(opened.rateTick).toBe(412);
    expect(opened.salt).toEqual(SALT);
  });

  it("seal to the first round at or after the commit window ends, within the on-chain cap", async () => {
    const commitEnd = roundOpensAt(ROUND);
    const sealed = await sealRate({ rateTick: 412, salt: SALT, commitEnd });
    expect(sealed.length).toBeLessThanOrEqual(MAX_SEALED_BYTES);
    expect(readSeal(sealed)).toEqual({ round: ROUND, chainHash: QUICKNET.hash });
    expect(await openSeal(sealed, stored)).toEqual({ rateTick: 412, salt: SALT });
    for (const end of [commitEnd - 2, commitEnd - 1, commitEnd, commitEnd + 1, 1_800_000_000]) {
      const round = revealRound(end);
      expect(roundOpensAt(round)).toBeGreaterThanOrEqual(end);
      expect(roundOpensAt(round - 1)).toBeLessThan(end);
    }
  });

  it("refuse a forged beacon, a foreign chain and a payload that is not a rate", async () => {
    const forged: BeaconSource = {
      get: async () => ({ ...BEACON, signature: BEACON.signature.replace(/^83/, "84") }),
    };
    await expect(openSeal(GO_SEALED, forged)).rejects.toThrow(/not valid/);

    const text = new TextDecoder().decode(GO_SEALED);
    const body = text.split("\n").slice(1, -2).join("");
    const header = Buffer.from(body, "base64")
      .toString("latin1")
      .replace(QUICKNET.hash, "7".repeat(64));
    const foreign = `-----BEGIN AGE ENCRYPTED FILE-----\n${Buffer.from(header, "latin1").toString("base64")}\n-----END AGE ENCRYPTED FILE-----\n`;
    await expect(openSeal(new TextEncoder().encode(foreign), stored)).rejects.toThrow(/quicknet/);

    await expect(
      sealRate({ rateTick: 1.5, salt: SALT, commitEnd: roundOpensAt(ROUND) })
    ).rejects.toThrow(RangeError);
    await expect(
      sealRate({ rateTick: 1, salt: new Uint8Array(31), commitEnd: roundOpensAt(ROUND) })
    ).rejects.toThrow(RangeError);
    expect(() => readSeal(new TextEncoder().encode("hello"))).toThrow();
  });

  it("trust a beacon only when two relays give the same one", async () => {
    const relays = ["https://a", "https://b", "https://c"];
    const forgedBeacon = { ...BEACON, signature: "00".repeat(48) };
    const twoAgree = relaySource(
      relays,
      2,
      answering({ "https://a": BEACON, "https://b": 502, "https://c": BEACON })
    );
    expect(await twoAgree.get(ROUND)).toEqual(BEACON);
    const split = relaySource(
      relays,
      2,
      answering({ "https://a": BEACON, "https://b": forgedBeacon, "https://c": 502 })
    );
    await expect(split.get(ROUND)).rejects.toThrow(/agreed/);
    const wrongRound = relaySource(
      relays,
      2,
      answering({ "https://a": { ...BEACON, round: 7 }, "https://b": BEACON, "https://c": 404 })
    );
    await expect(wrongRound.get(ROUND)).rejects.toThrow(/agreed/);
    expect(() => relaySource(relays, 1)).toThrow(RangeError);
  });
});
