import {Address} from '@stellar/stellar-sdk';

    /**
 * Struct: Entry
 */
export interface Entry {
  auction_id: number;
  matched: bigint;
  rate_tick: number;
  reveal_end: bigint;
}

/**
 * Struct: Index
 */
export interface Index {
  auction: string;
  collaterals: Array<string>;
  lookback: bigint;
  min_auctions: number;
  min_volume: bigint;
  purchase_token: string;
  weight_cap: bigint;
}

/**
 * Struct: TermRate
 */
export interface TermRate {
  auctions: number;
  latest: bigint;
  rate_tick: number;
  volume: bigint;
}

/**
 * Error Enum: Error
 */
export const Error = {
  10 : { message: "InvalidIndex" },
  11 : { message: "NotCleared" },
  12 : { message: "WrongMarket" },
  13 : { message: "AlreadyRecorded" },
  14 : { message: "TooOld" },
  15 : { message: "ThinWindow" }
} as const

/**
 * Event: Recorded
 */
export interface RecordedEvent {
  name: "Recorded";
  data: {
    term_days: number;
    auction_id?: number;
    rate_tick?: number;
    matched?: bigint;
    reveal_end?: bigint;
  };
}
    export type ContractEvent = RecordedEvent;
    
export type Error = (typeof Error)[keyof typeof Error];
