import {
  Buffer,
  timelockDecrypt,
  timelockEncrypt,
  type ChainClient,
  type ChainInfo,
} from "tlock-js";

export interface Beacon {
  round: number;
  randomness: string;
  signature: string;
}

export const QUICKNET: ChainInfo = {
  public_key:
    "83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a",
  period: 3,
  genesis_time: 1692803367,
  hash: "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971",
  groupHash: "f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e",
  schemeID: "bls-unchained-g1-rfc9380",
  metadata: { beaconID: "quicknet" },
};

export const QUICKNET_RELAYS = [
  "https://api.drand.sh",
  "https://api2.drand.sh",
  "https://api3.drand.sh",
  "https://drand.cloudflare.com",
];

export const MAX_SEALED_BYTES = 1_024;
const SALT_LENGTH = 32;
const PAYLOAD_LENGTH = 4 + SALT_LENGTH;
const ARMOR_BEGIN = "-----BEGIN AGE ENCRYPTED FILE-----";
const ARMOR_END = "-----END AGE ENCRYPTED FILE-----";

export interface SealedRate {
  rateTick: number;
  salt: Uint8Array;
}

export interface SealHeader {
  round: number;
  chainHash: string;
}

export interface BeaconSource {
  get(round: number): Promise<Beacon>;
}

export function revealRound(commitEnd: bigint | number): number {
  const end = Number(commitEnd);
  if (!Number.isSafeInteger(end) || end < QUICKNET.genesis_time) {
    throw new RangeError("commitEnd must be a whole number of seconds after quicknet began");
  }
  return Math.ceil((end - QUICKNET.genesis_time) / QUICKNET.period) + 1;
}

export function roundOpensAt(round: number): number {
  return QUICKNET.genesis_time + (round - 1) * QUICKNET.period;
}

export function quicknetClient(source: BeaconSource): ChainClient {
  return {
    options: { disableBeaconVerification: false, noCache: true },
    chain: () => ({ baseUrl: "pinned:quicknet", info: async () => QUICKNET }),
    latest: () => Promise.reject(new Error("a sealed rate is opened only at its own round")),
    get: (round) => source.get(round),
  };
}

const noBeacons: BeaconSource = {
  get: () => Promise.reject(new Error("sealing needs no beacon")),
};

export async function sealRate(
  rate: SealedRate & { commitEnd: bigint | number }
): Promise<Uint8Array> {
  const payload = new Uint8Array(PAYLOAD_LENGTH);
  new DataView(payload.buffer).setUint32(0, checkedTick(rate.rateTick), false);
  payload.set(checkedSalt(rate.salt), 4);
  const round = revealRound(rate.commitEnd);
  const armored = await timelockEncrypt(round, Buffer.from(payload), quicknetClient(noBeacons));
  const sealed = new TextEncoder().encode(armored);
  const header = readSeal(sealed);
  if (header.round !== round || header.chainHash !== QUICKNET.hash) {
    throw new Error("the sealed rate does not open at the round it was sealed for");
  }
  if (sealed.length > MAX_SEALED_BYTES) {
    throw new RangeError(`a sealed rate is at most ${MAX_SEALED_BYTES} bytes`);
  }
  return sealed;
}

export function readSeal(sealed: Uint8Array): SealHeader {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(sealed).trim();
  if (!text.startsWith(ARMOR_BEGIN) || !text.endsWith(ARMOR_END)) {
    throw new Error("a sealed rate is an armored age file");
  }
  const body = text.slice(ARMOR_BEGIN.length, text.length - ARMOR_END.length).replace(/\s+/g, "");
  const lines = new TextDecoder("latin1").decode(Buffer.from(body, "base64")).split("\n");
  if (lines[0] !== "age-encryption.org/v1") {
    throw new Error("a sealed rate is an age v1 file");
  }
  const stanzas = lines.filter((line) => line.startsWith("-> "));
  const [stanza] = stanzas;
  if (stanzas.length !== 1 || stanza === undefined) {
    throw new Error("a sealed rate has exactly one recipient");
  }
  const [arrow, kind, round, chainHash, ...rest] = stanza.split(" ");
  if (arrow !== "->" || kind !== "tlock" || rest.length > 0 || !/^[1-9][0-9]*$/.test(round ?? "")) {
    throw new Error("a sealed rate has one tlock recipient naming a round");
  }
  return { round: Number(round), chainHash: chainHash ?? "" };
}

export async function openSeal(sealed: Uint8Array, source: BeaconSource): Promise<SealedRate> {
  const header = readSeal(sealed);
  if (header.chainHash !== QUICKNET.hash) {
    throw new Error("a sealed rate must be sealed to drand quicknet");
  }
  const payload = await timelockDecrypt(new TextDecoder().decode(sealed), quicknetClient(source));
  if (payload.length !== PAYLOAD_LENGTH) {
    throw new Error(`a sealed rate holds ${PAYLOAD_LENGTH} bytes`);
  }
  const bytes = Uint8Array.from(payload);
  return {
    rateTick: new DataView(bytes.buffer).getUint32(0, false),
    salt: bytes.slice(4),
  };
}

export function relaySource(
  relays: string[],
  agreement = 2,
  fetcher: typeof fetch = globalThis.fetch
): BeaconSource {
  if (!Number.isInteger(agreement) || agreement < 2 || agreement > relays.length) {
    throw new RangeError("at least two relays must agree on a beacon");
  }
  return {
    async get(round) {
      const answers = await Promise.allSettled(
        relays.map(async (relay) => {
          const response = await fetcher(`${relay}/${QUICKNET.hash}/public/${round}`, {
            signal: AbortSignal.timeout(10_000),
          });
          if (!response.ok) throw new Error(`${relay} answered ${response.status}`);
          return beaconOf(await response.json(), round);
        })
      );
      const beacons = answers.flatMap((answer) =>
        answer.status === "fulfilled" ? [answer.value] : []
      );
      for (const beacon of beacons) {
        const agreeing = beacons.filter((other) => other.signature === beacon.signature).length;
        if (agreeing >= agreement) return beacon;
      }
      throw new Error(`fewer than ${agreement} drand relays agreed on round ${round}`);
    },
  };
}

function beaconOf(value: unknown, round: number): Beacon {
  if (typeof value !== "object" || value === null) throw new Error("a beacon is an object");
  const { round: got, randomness, signature } = value as Record<string, unknown>;
  if (got !== round || typeof randomness !== "string" || typeof signature !== "string") {
    throw new Error(`not a beacon for round ${round}`);
  }
  return { round, randomness, signature };
}

function checkedTick(rateTick: number): number {
  if (!Number.isInteger(rateTick) || rateTick < 0 || rateTick > 0xffff_ffff) {
    throw new RangeError("rateTick must be an integer from 0 to 4294967295");
  }
  return rateTick;
}

function checkedSalt(salt: Uint8Array): Uint8Array {
  if (salt.length !== SALT_LENGTH) throw new RangeError(`salt must be ${SALT_LENGTH} bytes`);
  return salt;
}
