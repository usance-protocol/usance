import type { contract } from "@stellar/stellar-sdk";
import {
  auction,
  claimToken,
  lendVault,
  locker,
  oracleGuard,
  rateFeed,
  timelock,
} from "@usance/sdk";

import type { Complete, Decoded, Source } from "../domain/events.js";

export interface Network {
  passphrase: string;
  rpcUrl: string;
}

export interface RawEvent {
  contract: string;
  topics: string[];
  value: string;
}

export type Decoder = (source: Source, raw: RawEvent) => Decoded | undefined;

type Parse = (topics: string[], value: string) => Decoded | undefined;

const MAY_BE_ABSENT: ReadonlySet<string> = new Set([
  "scSpecTypeOption",
  "scSpecTypeVoid",
  "scSpecTypeVal",
]);

function isComplete<E extends { name: string; data: object }>(
  spec: contract.Spec,
  event: E
): event is E & Complete<E> {
  const declared = spec.events().find((entry) => entry.name.toString() === event.name);
  if (declared === undefined) {
    return false;
  }
  for (const param of declared.params) {
    const key = param.name.toString();
    if (Reflect.get(event.data, key) !== undefined) {
      continue;
    }
    if (!MAY_BE_ABSENT.has(param.type.type)) {
      return false;
    }
    Reflect.set(event.data, key, null);
  }
  return true;
}

export function decoder(network: Network): Decoder {
  const parsers = new Map<string, Parse>();
  const parser = (source: Source, contractId: string): Parse => {
    const options = { contractId, networkPassphrase: network.passphrase, rpcUrl: network.rpcUrl };
    switch (source) {
      case "auction": {
        const client = new auction.Client(options);
        return (topics, value) => {
          const event = client.parseEvent(topics, value);
          return event && isComplete(client.spec, event) ? { source, event } : undefined;
        };
      }
      case "locker": {
        const client = new locker.Client(options);
        return (topics, value) => {
          const event = client.parseEvent(topics, value);
          return event && isComplete(client.spec, event) ? { source, event } : undefined;
        };
      }
      case "claim": {
        const client = new claimToken.Client(options);
        return (topics, value) => {
          const event = client.parseEvent(topics, value);
          return event && isComplete(client.spec, event) ? { source, event } : undefined;
        };
      }
      case "rateFeed": {
        const client = new rateFeed.Client(options);
        return (topics, value) => {
          const event = client.parseEvent(topics, value);
          return event && isComplete(client.spec, event) ? { source, event } : undefined;
        };
      }
      case "oracleGuard": {
        const client = new oracleGuard.Client(options);
        return (topics, value) => {
          const event = client.parseEvent(topics, value);
          return event && isComplete(client.spec, event) ? { source, event } : undefined;
        };
      }
      case "timelock": {
        const client = new timelock.Client(options);
        return (topics, value) => {
          const event = client.parseEvent(topics, value);
          return event && isComplete(client.spec, event) ? { source, event } : undefined;
        };
      }
      case "lendVault": {
        const client = new lendVault.Client(options);
        return (topics, value) => {
          const event = client.parseEvent(topics, value);
          return event && isComplete(client.spec, event) ? { source, event } : undefined;
        };
      }
    }
  };
  return (source, raw) => {
    const key = `${source}:${raw.contract}`;
    let parse = parsers.get(key);
    if (parse === undefined) {
      parse = parser(source, raw.contract);
      parsers.set(key, parse);
    }
    return parse(raw.topics, raw.value);
  };
}
