import type { ChainEvent, Source } from "../domain/events.js";
import type { Projection } from "./projection.js";

export interface ArchivedEvent {
  id: string;
  ledger: number;
  closedAt: bigint;
  txHash: string;
  contract: string;
  source: Source;
  topics: string[];
  value: string;
  decoded: ChainEvent | undefined;
}

export interface Deployment {
  network: string;
  contracts: Record<string, string>;
}

export interface Window {
  events: ArchivedEvent[];
  next: number;
}

export type Folder = (projection: Projection, event: ChainEvent) => Promise<void>;

export interface Archive {
  open(deployment: Deployment, firstLedger: number): Promise<number>;
  claimTokens(): Promise<string[]>;
  commit(window: Window, folder: Folder): Promise<ArchivedEvent[]>;
  rebuild(
    decode: (event: ArchivedEvent) => ChainEvent | undefined,
    folder: Folder
  ): Promise<number>;
}
