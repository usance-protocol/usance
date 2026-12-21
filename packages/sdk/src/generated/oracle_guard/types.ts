import {Address} from '@stellar/stellar-sdk';

    /**
 * Struct: Cap
 */
export interface Cap {
  growth_bps: number;
  price: bigint;
}

/**
 * Struct: Band
 */
export interface Band {
  discount_bps: number;
  growth_bps: number;
  tolerance_bps: number;
  value: bigint;
}

/**
 * Union: Feed
 */
 export type Feed =
  { tag: "Sep40"; values: readonly [Asset] } |
  { tag: "Chainlink"; values: readonly [Uint8Array] } |
  { tag: "RedStone"; values: void };

/**
 * Union: Limit
 */
 export type Limit =
  { tag: "Cap"; values: readonly [Cap] } |
  { tag: "Band"; values: readonly [Band] };

/**
 * Struct: Source
 */
export interface Source {
  contract: string;
  decimals: number;
  feed: Feed;
  max_age: bigint;
}

/**
 * Struct: PriceConfig
 */
export interface PriceConfig {
  limit: Limit;
  max_spread_bps: number;
  quorum: number;
  sources: Array<Source>;
}

/**
 * Struct: PriceRecord
 */
export interface PriceRecord {
  config: PriceConfig;
  since: bigint;
}

/**
 * Error Enum: Error
 */
export const Error = {
  10 : { message: "InvalidConfig" },
  11 : { message: "SourceUnusable" },
  12 : { message: "SourcesDisagree" },
  13 : { message: "PriceOutsideLimit" },
  14 : { message: "PriceJump" }
} as const

/**
 * Event: PausedSet
 */
export interface PausedSetEvent {
  name: "PausedSet";
  data: {
    token: string;
    paused?: boolean;
  };
}

/**
 * Event: SourcesSet
 */
export interface SourcesSetEvent {
  name: "SourcesSet";
  data: {
    token: string;
    config?: PriceConfig;
    previous?: bigint | null;
  };
}

/**
 * Error Enum: RoleTransferError
 */
export const RoleTransferError = {
  2200 : { message: "NoPendingTransfer" },
  2201 : { message: "InvalidLiveUntilLedger" },
  2202 : { message: "InvalidPendingAccount" },
  2203 : { message: "TransferExpired" }
} as const

/**
 * Event emitted when a role is granted.
 */
export interface RoleGrantedEvent {
  name: "RoleGranted";
  data: {
    role: string;
    account: string;
    caller?: string;
  };
}

/**
 * Event emitted when a role is revoked.
 */
export interface RoleRevokedEvent {
  name: "RoleRevoked";
  data: {
    role: string;
    account: string;
    caller?: string;
  };
}

/**
 * Event emitted when the admin role is renounced.
 */
export interface AdminRenouncedEvent {
  name: "AdminRenounced";
  data: {
    admin: string;
  };
}

/**
 * Event emitted when a role admin is changed.
 */
export interface RoleAdminChangedEvent {
  name: "RoleAdminChanged";
  data: {
    role: string;
    previous_admin_role?: string;
    new_admin_role?: string;
  };
}

/**
 * Error Enum: AccessControlError
 */
export const AccessControlError = {
  2000 : { message: "Unauthorized" },
  2001 : { message: "AdminNotSet" },
  2002 : { message: "IndexOutOfBounds" },
  2003 : { message: "AdminRoleNotFound" },
  2004 : { message: "RoleCountIsNotZero" },
  2005 : { message: "RoleNotFound" },
  2006 : { message: "AdminAlreadySet" },
  2007 : { message: "RoleNotHeld" },
  2008 : { message: "RoleIsEmpty" },
  2009 : { message: "TransferInProgress" },
  2010 : { message: "MaxRolesExceeded" }
} as const

/**
 * Event emitted when an admin transfer is completed.
 */
export interface AdminTransferCompletedEvent {
  name: "AdminTransferCompleted";
  data: {
    new_admin: string;
    previous_admin?: string;
  };
}

/**
 * Event emitted when an admin transfer is initiated.
 */
export interface AdminTransferInitiatedEvent {
  name: "AdminTransferInitiated";
  data: {
    current_admin: string;
    new_admin?: string;
    live_until_ledger?: number;
  };
}

/**
 * Union: Asset
 */
 export type Asset =
  { tag: "Stellar"; values: readonly [string] } |
  { tag: "Other"; values: readonly [string] };

/**
 * Struct: Price
 */
export interface Price {
  decimals: number;
  value: bigint;
}

/**
 * Error Enum: OracleError
 */
export const OracleError = {
  1 : { message: "Unavailable" },
  4 : { message: "Deviated" },
  5 : { message: "Paused" }
} as const
    export type ContractEvent = PausedSetEvent | SourcesSetEvent | RoleGrantedEvent | RoleRevokedEvent | AdminRenouncedEvent | RoleAdminChangedEvent | AdminTransferCompletedEvent | AdminTransferInitiatedEvent;
    
export type Error = (typeof Error)[keyof typeof Error];

export type RoleTransferError = (typeof RoleTransferError)[keyof typeof RoleTransferError];

export type AccessControlError = (typeof AccessControlError)[keyof typeof AccessControlError];

export type OracleError = (typeof OracleError)[keyof typeof OracleError];
