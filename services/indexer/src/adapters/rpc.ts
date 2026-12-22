import { rpc } from "@stellar/stellar-sdk";

import type { EventSource, Health, SourceEvent } from "../ports/source.js";

const FILTERS_PER_REQUEST = 5;
const CONTRACTS_PER_FILTER = 5;
const PAGE = 10_000;

export class RpcFault extends Error {
  override name = "RpcFault";
}

function groups(contracts: readonly string[]): string[][][] {
  const filters: string[][] = [];
  for (let i = 0; i < contracts.length; i += CONTRACTS_PER_FILTER) {
    filters.push(contracts.slice(i, i + CONTRACTS_PER_FILTER));
  }
  const requests: string[][][] = [];
  for (let i = 0; i < filters.length; i += FILTERS_PER_REQUEST) {
    requests.push(filters.slice(i, i + FILTERS_PER_REQUEST));
  }
  return requests;
}

function sourceEvent(event: rpc.Api.EventResponse): SourceEvent {
  if (event.type !== "contract" || event.contractId === undefined) {
    throw new RpcFault(`event ${event.id} is not a contract event`);
  }
  return {
    id: event.id,
    ledger: event.ledger,
    closedAt: BigInt(Math.floor(Date.parse(event.ledgerClosedAt) / 1000)),
    txHash: event.txHash,
    contract: event.contractId.contractId(),
    topics: event.topic.map((topic) => topic.toXDR("base64")),
    value: event.value.toXDR("base64"),
  };
}

export class RpcSource implements EventSource {
  private readonly server: rpc.Server;

  constructor(url: string) {
    this.server = new rpc.Server(url, { allowHttp: url.startsWith("http://localhost") });
  }

  async health(): Promise<Health> {
    const health = await this.server.getHealth();
    if (health.status !== "healthy") {
      throw new RpcFault(`the RPC reports ${String(health.status)}`);
    }
    return { oldestLedger: health.oldestLedger, latestLedger: health.latestLedger };
  }

  async events(from: number, to: number, contracts: readonly string[]): Promise<SourceEvent[]> {
    const found = new Map<string, SourceEvent>();
    for (const request of groups(contracts)) {
      const filters = request.map((contractIds) => ({ type: "contract" as const, contractIds }));
      let page = await this.server.getEvents({
        startLedger: from,
        endLedger: to,
        filters,
        limit: PAGE,
      });
      for (;;) {
        for (const event of page.events) {
          if (event.ledger < to) {
            found.set(event.id, sourceEvent(event));
          }
        }
        const last = page.events.at(-1);
        if (last === undefined || page.cursor !== last.id || last.ledger >= to) {
          break;
        }
        page = await this.server.getEvents({ cursor: page.cursor, filters, limit: PAGE });
      }
    }
    return [...found.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }
}
