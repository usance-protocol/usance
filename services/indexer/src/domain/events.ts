import type {
  auction,
  claimToken,
  lendVault,
  locker,
  oracleGuard,
  rateFeed,
  timelock,
} from "@usance/sdk";

export type Complete<E> = E extends { name: infer N; data: infer D }
  ? { name: N; data: { [K in keyof D]-?: Exclude<D[K], undefined> } }
  : never;

export type Decoded =
  | { source: "auction"; event: Complete<auction.ContractEvent> }
  | { source: "locker"; event: Complete<locker.ContractEvent> }
  | { source: "claim"; event: Complete<claimToken.ContractEvent> }
  | { source: "rateFeed"; event: Complete<rateFeed.ContractEvent> }
  | { source: "oracleGuard"; event: Complete<oracleGuard.ContractEvent> }
  | { source: "timelock"; event: Complete<timelock.ContractEvent> }
  | { source: "lendVault"; event: Complete<lendVault.ContractEvent> };

export type Source = Decoded["source"];

export interface ChainEvent {
  id: string;
  ledger: number;
  closedAt: bigint;
  txHash: string;
  contract: string;
  decoded: Decoded;
}
