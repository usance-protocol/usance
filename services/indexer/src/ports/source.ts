export interface SourceEvent {
  id: string;
  ledger: number;
  closedAt: bigint;
  txHash: string;
  contract: string;
  topics: string[];
  value: string;
}

export interface Health {
  oldestLedger: number;
  latestLedger: number;
}

export interface EventSource {
  health(): Promise<Health>;
  events(from: number, to: number, contracts: readonly string[]): Promise<SourceEvent[]>;
}
