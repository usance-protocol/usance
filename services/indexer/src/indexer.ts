import type { Decoder } from "./adapters/decode.js";
import type { Source } from "./domain/events.js";
import { fold } from "./domain/fold.js";
import type { Archive, ArchivedEvent } from "./ports/archive.js";
import type { EventSource, SourceEvent } from "./ports/source.js";

export const WINDOW_LEDGERS = 10_000;

export interface Contracts {
  auction: string;
  locker: string;
  rateFeed: string;
  oracleGuard: string;
  timelock: string;
  lendVault: string;
}

export class IndexerStop extends Error {
  override name = "IndexerStop";
}

export type Step =
  | { kind: "idle"; next: number }
  | {
      kind: "stored";
      from: number;
      next: number;
      stored: ArchivedEvent[];
      undecoded: ArchivedEvent[];
    };

export class Indexer {
  private constructor(
    private readonly source: EventSource,
    private readonly archive: Archive,
    private readonly decode: Decoder,
    private readonly contracts: Contracts,
    private next: number
  ) {}

  static async open(
    source: EventSource,
    archive: Archive,
    decode: Decoder,
    network: string,
    contracts: Contracts,
    firstLedger: number
  ): Promise<Indexer> {
    const next = await archive.open({ network, contracts: { ...contracts } }, firstLedger);
    return new Indexer(source, archive, decode, contracts, next);
  }

  get position(): number {
    return this.next;
  }

  async step(): Promise<Step> {
    const health = await this.source.health();
    const from = this.next;
    if (from < health.oldestLedger) {
      throw new IndexerStop(
        `the next ledger ${from} is older than the RPC's oldest ledger ${health.oldestLedger}; events in between are lost to this RPC`
      );
    }
    if (from > health.latestLedger) {
      return { kind: "idle", next: from };
    }
    const to = Math.min(health.latestLedger + 1, from + WINDOW_LEDGERS);
    const watched = new Map<string, Source>([
      [this.contracts.auction, "auction"],
      [this.contracts.locker, "locker"],
      [this.contracts.rateFeed, "rateFeed"],
      [this.contracts.oracleGuard, "oracleGuard"],
      [this.contracts.timelock, "timelock"],
      [this.contracts.lendVault, "lendVault"],
    ]);
    for (const token of await this.archive.claimTokens()) {
      watched.set(token, "claim");
    }

    for (;;) {
      const raw = await this.source.events(from, to, [...watched.keys()]);
      const events = raw.map((event) => this.archived(event, watched, from, to));
      const discovered = this.firstNewClaimToken(events, watched);
      if (discovered === undefined) {
        return this.store(from, to, events);
      }
      if (discovered.ledger > from) {
        return this.store(
          from,
          discovered.ledger,
          events.filter((event) => event.ledger < discovered.ledger)
        );
      }
      watched.set(discovered.contract, "claim");
    }
  }

  private archived(
    event: SourceEvent,
    watched: ReadonlyMap<string, Source>,
    from: number,
    to: number
  ): ArchivedEvent {
    const source = watched.get(event.contract);
    if (source === undefined) {
      throw new IndexerStop(
        `the RPC returned event ${event.id} from ${event.contract}, which was not asked for`
      );
    }
    if (event.ledger < from || event.ledger >= to) {
      throw new IndexerStop(
        `the RPC returned event ${event.id} from ledger ${event.ledger}, outside ${from}..${to}`
      );
    }
    const decoded = this.decode(source, event);
    return {
      ...event,
      source,
      decoded: decoded && {
        id: event.id,
        ledger: event.ledger,
        closedAt: event.closedAt,
        txHash: event.txHash,
        contract: event.contract,
        decoded,
      },
    };
  }

  private firstNewClaimToken(
    events: readonly ArchivedEvent[],
    watched: ReadonlyMap<string, Source>
  ): { contract: string; ledger: number } | undefined {
    for (const event of [...events].sort((a, b) => (a.id < b.id ? -1 : 1))) {
      const decoded = event.decoded?.decoded;
      if (
        decoded?.source === "locker" &&
        decoded.event.name === "SeriesOpened" &&
        event.contract === this.contracts.locker &&
        !watched.has(decoded.event.data.claim_token)
      ) {
        return { contract: decoded.event.data.claim_token, ledger: event.ledger };
      }
    }
    return undefined;
  }

  private async store(from: number, next: number, events: ArchivedEvent[]): Promise<Step> {
    const stored = await this.archive.commit({ events, next }, fold);
    this.next = next;
    return {
      kind: "stored",
      from,
      next,
      stored,
      undecoded: stored.filter((event) => event.decoded === undefined),
    };
  }

  async rebuild(): Promise<number> {
    return this.archive.rebuild((event) => {
      const decoded = this.decode(event.source, event);
      return (
        decoded && {
          id: event.id,
          ledger: event.ledger,
          closedAt: event.closedAt,
          txHash: event.txHash,
          contract: event.contract,
          decoded,
        }
      );
    }, fold);
  }
}
