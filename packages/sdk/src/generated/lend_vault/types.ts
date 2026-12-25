import {Address} from '@stellar/stellar-sdk';

    /**
 * Struct: Queued
 */
export interface Queued {
  amount: bigint;
  commitment: Uint8Array;
  sealed: Uint8Array | null;
}

/**
 * Struct: Account
 */
export interface Account {
  b_tokens: bigint;
  blnd: bigint;
  index: bigint;
  orders: number;
  queued: number;
  series: number;
}

/**
 * Struct: Position
 */
export interface Position {
  amount: bigint;
  bond: bigint;
  lender: string;
}

/**
 * Struct: VaultSetup
 */
export interface VaultSetup {
  asset: string;
  auction: string;
  blnd: string;
  cap: bigint;
  pool: string;
}

/**
 * Struct: VaultConfig
 */
export interface VaultConfig {
  asset: string;
  auction: string;
  blnd: string;
  locker: string;
  pool: string;
  reserve_index: number;
}

/**
 * Error Enum: Error
 */
export const Error = {
  1 : { message: "InvalidAmount" },
  2 : { message: "CapReached" },
  3 : { message: "InsufficientBalance" },
  4 : { message: "AlreadyQueued" },
  5 : { message: "NotQueued" },
  6 : { message: "TooManyQueued" },
  7 : { message: "TooManyOpen" },
  8 : { message: "SlotNotOpen" },
  9 : { message: "WrongMarket" },
  10 : { message: "WrongPhase" },
  11 : { message: "PositionNotFound" },
  12 : { message: "NotFinal" },
  13 : { message: "NotOwner" },
  14 : { message: "NoClaims" },
  15 : { message: "Arithmetic" },
  16 : { message: "SealedTooLong" },
  17 : { message: "BlendMismatch" },
  18 : { message: "LockerNotSet" },
  19 : { message: "NothingOwed" },
  20 : { message: "InvalidRecipient" },
  21 : { message: "CommitmentTaken" }
} as const

/**
 * Event: CapSet
 */
export interface CapSetEvent {
  name: "CapSet";
  data: {
    cap?: bigint;
  };
}

/**
 * Event: BlndPaid
 */
export interface BlndPaidEvent {
  name: "BlndPaid";
  data: {
    lender: string;
    to?: string;
    amount?: bigint;
  };
}

/**
 * Event: Redeemed
 */
export interface RedeemedEvent {
  name: "Redeemed";
  data: {
    lender: string;
    series_id?: number;
    claims?: bigint;
    paid?: bigint;
    b_tokens?: bigint;
  };
}

/**
 * Event: Collected
 */
export interface CollectedEvent {
  name: "Collected";
  data: {
    lender: string;
    auction_id?: number;
    commitment?: Uint8Array;
    cash?: bigint;
    b_tokens?: bigint;
    claims?: bigint;
  };
}

/**
 * Event: Deposited
 */
export interface DepositedEvent {
  name: "Deposited";
  data: {
    lender: string;
    amount?: bigint;
    b_tokens?: bigint;
  };
}

/**
 * Event: Withdrawn
 */
export interface WithdrawnEvent {
  name: "Withdrawn";
  data: {
    lender: string;
    to?: string;
    amount?: bigint;
    b_tokens?: bigint;
  };
}

/**
 * Event: ClaimsTaken
 */
export interface ClaimsTakenEvent {
  name: "ClaimsTaken";
  data: {
    lender: string;
    series_id?: number;
    to?: string;
    claims?: bigint;
  };
}

/**
 * Event: OfferQueued
 */
export interface OfferQueuedEvent {
  name: "OfferQueued";
  data: {
    lender: string;
    schedule_id?: number;
    slot?: number;
    amount?: bigint;
  };
}

/**
 * Event: OfferCommitted
 */
export interface OfferCommittedEvent {
  name: "OfferCommitted";
  data: {
    lender: string;
    schedule_id?: number;
    slot?: number;
    auction_id?: number;
    commitment?: Uint8Array;
    amount?: bigint;
    bond?: bigint;
    b_tokens?: bigint;
  };
}

/**
 * Event: QueueCancelled
 */
export interface QueueCancelledEvent {
  name: "QueueCancelled";
  data: {
    lender: string;
    schedule_id?: number;
    slot?: number;
  };
}

/**
 * Event: EmissionsClaimed
 */
export interface EmissionsClaimedEvent {
  name: "EmissionsClaimed";
  data: {
    amount?: bigint;
    index?: bigint;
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
 * Event emitted when the contract is paused.
 */
export interface PausedEvent {
  name: "Paused";
  data: {

  };
}

/**
 * Event emitted when the contract is unpaused.
 */
export interface UnpausedEvent {
  name: "Unpaused";
  data: {

  };
}

/**
 * Error Enum: PausableError
 */
export const PausableError = {
  /**
   * The operation failed because the contract is paused.
   */
  1000 : { message: "EnforcedPause" },
  /**
   * The operation failed because the contract is not paused.
   */
  1001 : { message: "ExpectedPause" }
} as const
    export type ContractEvent = CapSetEvent | BlndPaidEvent | RedeemedEvent | CollectedEvent | DepositedEvent | WithdrawnEvent | ClaimsTakenEvent | OfferQueuedEvent | OfferCommittedEvent | QueueCancelledEvent | EmissionsClaimedEvent | RoleGrantedEvent | RoleRevokedEvent | AdminRenouncedEvent | RoleAdminChangedEvent | AdminTransferCompletedEvent | AdminTransferInitiatedEvent | PausedEvent | UnpausedEvent;
    
export type Error = (typeof Error)[keyof typeof Error];

export type RoleTransferError = (typeof RoleTransferError)[keyof typeof RoleTransferError];

export type AccessControlError = (typeof AccessControlError)[keyof typeof AccessControlError];

export type PausableError = (typeof PausableError)[keyof typeof PausableError];
