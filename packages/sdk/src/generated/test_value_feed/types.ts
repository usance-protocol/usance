import {Address} from '@stellar/stellar-sdk';

    /**
 * Error Enum: Error
 */
export const Error = {
  1 : { message: "TestnetOnly" },
  2 : { message: "InvalidPrice" }
} as const

/**
 * Event: PriceSet
 */
export interface PriceSetEvent {
  name: "PriceSet";
  data: {
    asset?: Asset;
    price?: bigint;
  };
}

/**
 * Union: Asset
 */
 export type Asset =
  { tag: "Stellar"; values: readonly [string] } |
  { tag: "Other"; values: readonly [string] };

/**
 * Struct: PriceData
 */
export interface PriceData {
  price: bigint;
  timestamp: bigint;
}
    export type ContractEvent = PriceSetEvent;
    
export type Error = (typeof Error)[keyof typeof Error];
