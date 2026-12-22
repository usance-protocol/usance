import type { EventSource, Health, SourceEvent } from "../../src/ports/source.js";
import { rawEvents } from "./fixture.js";

export class FixtureSource implements EventSource {
  readonly requests: { from: number; to: number; contracts: readonly string[] }[] = [];
  latest: number;

  constructor(
    private readonly all: readonly SourceEvent[] = rawEvents,
    private readonly oldest = Math.min(...rawEvents.map((event) => event.ledger)),
    readonly extra: (from: number, to: number) => SourceEvent[] = () => []
  ) {
    this.latest = Math.max(...all.map((event) => event.ledger));
  }

  async health(): Promise<Health> {
    return { oldestLedger: this.oldest, latestLedger: this.latest };
  }

  async events(from: number, to: number, contracts: readonly string[]): Promise<SourceEvent[]> {
    this.requests.push({ from, to, contracts });
    const asked = new Set(contracts);
    return [
      ...this.all.filter(
        (event) => asked.has(event.contract) && event.ledger >= from && event.ledger < to
      ),
      ...this.extra(from, to),
    ];
  }
}
