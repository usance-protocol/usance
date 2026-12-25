import {Address} from '@stellar/stellar-sdk';

    /**
 * Struct: Terms
 */
export interface Terms {
  bond_bps: number;
  collateral_token: string;
  initial_margin_bps: number;
  liquidation: LiquidationParams;
  maintenance_margin_bps: number;
  min_funding: bigint;
  min_order: bigint;
  purchase_token: string;
  rate_cap_ticks: number;
  repurchase_window: bigint;
  servicing_fee_bps: number;
  term_days: number;
}

/**
 * Struct: Market
 */
export interface Market {
  paused: boolean;
  terms: Terms;
}

/**
 * Struct: Window
 */
export interface Window {
  commit_end: bigint;
  commit_start: bigint;
  reveal_end: bigint;
}

/**
 * Struct: Calendar
 */
export interface Calendar {
  ended: boolean;
  schedule: Schedule;
}

/**
 * Struct: Schedule
 */
export interface Schedule {
  collateral_token: string;
  every: bigint;
  first: Window;
  open_ahead: bigint;
  purchase_token: string;
  slots: number;
  term_days: number;
}

/**
 * Error Enum: Error
 */
export const Error = {
  1 : { message: "AuctionNotFound" },
  2 : { message: "InvalidSchedule" },
  3 : { message: "InvalidRateCap" },
  4 : { message: "InvalidTerm" },
  5 : { message: "InvalidLimits" },
  6 : { message: "InvalidBond" },
  7 : { message: "InvalidMargin" },
  8 : { message: "SameToken" },
  9 : { message: "WrongPhase" },
  10 : { message: "AmountTooSmall" },
  11 : { message: "InsufficientCollateral" },
  12 : { message: "OracleFailed" },
  13 : { message: "OrderNotFound" },
  14 : { message: "Arithmetic" },
  15 : { message: "WrongOrderStatus" },
  16 : { message: "RateAboveCap" },
  17 : { message: "CommitmentMismatch" },
  18 : { message: "NotRefundable" },
  19 : { message: "InsufficientReserve" },
  20 : { message: "InvalidFee" },
  21 : { message: "LockerNotSet" },
  22 : { message: "LockerAlreadySet" },
  23 : { message: "InvalidLiquidation" },
  24 : { message: "NothingOwed" },
  25 : { message: "TokenRoleTaken" },
  26 : { message: "WrongLocker" },
  27 : { message: "MarketNotFound" },
  28 : { message: "MarketPaused" },
  29 : { message: "ScheduleNotFound" },
  30 : { message: "ScheduleEnded" },
  31 : { message: "SlotOutOfRange" },
  32 : { message: "SlotOpened" },
  33 : { message: "SlotNotDue" },
  34 : { message: "SlotMissed" },
  35 : { message: "InvalidCalendar" },
  36 : { message: "SealedTooLong" },
  37 : { message: "DuplicateOrder" }
} as const

/**
 * Event: Voided
 */
export interface VoidedEvent {
  name: "Voided";
  data: {
    auction_id: number;
    owner: string;
    commitment?: Uint8Array;
  };
}

/**
 * Event: Settled
 */
export interface SettledEvent {
  name: "Settled";
  data: {
    auction_id: number;
    owner: string;
    commitment?: Uint8Array;
    side?: Side;
    fill?: bigint;
    obligation?: bigint;
    fee?: bigint;
  };
}

/**
 * Event: Refunded
 */
export interface RefundedEvent {
  name: "Refunded";
  data: {
    auction_id: number;
    owner: string;
    commitment?: Uint8Array;
    bond_forfeited?: bigint;
  };
}

/**
 * Event: Revealed
 */
export interface RevealedEvent {
  name: "Revealed";
  data: {
    auction_id: number;
    owner: string;
    commitment?: Uint8Array;
    side?: Side;
    rate_tick?: number;
    amount?: bigint;
  };
}

/**
 * Event: Committed
 */
export interface CommittedEvent {
  name: "Committed";
  data: {
    auction_id: number;
    owner: string;
    commitment?: Uint8Array;
    side?: Side;
    amount?: bigint;
    collateral?: bigint;
    bond?: bigint;
    sealed?: Uint8Array | null;
  };
}

/**
 * Event: LockerSet
 */
export interface LockerSetEvent {
  name: "LockerSet";
  data: {
    locker?: string;
  };
}

/**
 * Event: MarketSet
 */
export interface MarketSetEvent {
  name: "MarketSet";
  data: {
    purchase_token: string;
    collateral_token: string;
    terms?: Terms;
  };
}

/**
 * Event: PaymentHeld
 */
export interface PaymentHeldEvent {
  name: "PaymentHeld";
  data: {
    token: string;
    owner: string;
    amount?: bigint;
  };
}

/**
 * Event: MarketPaused
 */
export interface MarketPausedEvent {
  name: "MarketPaused";
  data: {
    purchase_token: string;
    collateral_token: string;
    term_days?: number;
    paused?: boolean;
  };
}

/**
 * Event: AuctionFailed
 */
export interface AuctionFailedEvent {
  name: "AuctionFailed";
  data: {
    auction_id: number;
    matched?: bigint;
  };
}

/**
 * Event: ScheduleAdded
 */
export interface ScheduleAddedEvent {
  name: "ScheduleAdded";
  data: {
    schedule_id: number;
    schedule?: Schedule;
  };
}

/**
 * Event: ScheduleEnded
 */
export interface ScheduleEndedEvent {
  name: "ScheduleEnded";
  data: {
    schedule_id: number;
  };
}

/**
 * Event: AuctionCleared
 */
export interface AuctionClearedEvent {
  name: "AuctionCleared";
  data: {
    auction_id: number;
    rate_tick?: number;
    matched?: bigint;
  };
}

/**
 * Event: AuctionCreated
 */
export interface AuctionCreatedEvent {
  name: "AuctionCreated";
  data: {
    auction_id: number;
    config?: AuctionConfig;
  };
}

/**
 * Event: CommitCancelled
 */
export interface CommitCancelledEvent {
  name: "CommitCancelled";
  data: {
    auction_id: number;
    owner: string;
    commitment?: Uint8Array;
  };
}

/**
 * Event: AuctionCancelled
 */
export interface AuctionCancelledEvent {
  name: "AuctionCancelled";
  data: {
    auction_id: number;
  };
}

/**
 * Event: ReserveWithdrawn
 */
export interface ReserveWithdrawnEvent {
  name: "ReserveWithdrawn";
  data: {
    token: string;
    to?: string;
    amount?: bigint;
  };
}

/**
 * Event: HeldPaymentWithdrawn
 */
export interface HeldPaymentWithdrawnEvent {
  name: "HeldPaymentWithdrawn";
  data: {
    token: string;
    owner: string;
    to?: string;
    amount?: bigint;
  };
}

/**
 * Event: ScheduledAuctionOpened
 */
export interface ScheduledAuctionOpenedEvent {
  name: "ScheduledAuctionOpened";
  data: {
    schedule_id: number;
    slot?: number;
    auction_id?: number;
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

/**
 * Struct: LiquidationParams
 */
export interface LiquidationParams {
  buf_bps: number;
  cap: bigint;
  cusp_bps: number;
  cut_bps: number;
  dust: bigint;
  penalty_bps: number;
  starter_share_bps: number;
  step: bigint;
  tail: bigint;
}

/**
 * Union: Side
 */
 export type Side =
  { tag: "Offer"; values: void } |
  { tag: "Bid"; values: void };

/**
 * Struct: Order
 */
export interface Order {
  amount: bigint;
  bond: bigint;
  collateral: bigint;
  commitment: Uint8Array;
  owner: string;
  rate_tick: number;
  side: Side;
  status: OrderStatus;
  tick_offset: bigint;
}

/**
 * Union: Phase
 */
 export type Phase =
  { tag: "Pending"; values: void } |
  { tag: "Commit"; values: void } |
  { tag: "Reveal"; values: void } |
  { tag: "Clearable"; values: void } |
  { tag: "Cleared"; values: void } |
  { tag: "Failed"; values: void } |
  { tag: "Cancelled"; values: void };

/**
 * Union: Origin
 */
 export type Origin =
  { tag: "Single"; values: void } |
  { tag: "Slot"; values: readonly [number, number] };

/**
 * Struct: Auction
 */
export interface Auction {
  collateral_decimals: number;
  config: AuctionConfig;
  origin: Origin;
  purchase_decimals: number;
  status: AuctionStatus;
}

/**
 * Struct: OrderKey
 */
export interface OrderKey {
  commitment: Uint8Array;
  owner: string;
}

/**
 * Struct: Observation
 */
export interface Observation {
  collateral_token: string;
  matched: bigint;
  purchase_token: string;
  rate_tick: number;
  reveal_end: bigint;
  term_days: number;
}

/**
 * Union: OrderStatus
 */
 export type OrderStatus =
  { tag: "Committed"; values: void } |
  { tag: "Revealed"; values: void } |
  { tag: "Voided"; values: void } |
  { tag: "Refunded"; values: void } |
  { tag: "Settled"; values: void };

/**
 * Struct: AuctionConfig
 */
export interface AuctionConfig {
  bond_bps: number;
  collateral_token: string;
  commit_end: bigint;
  commit_start: bigint;
  initial_margin_bps: number;
  liquidation: LiquidationParams;
  maintenance_margin_bps: number;
  min_funding: bigint;
  min_order: bigint;
  oracle: string;
  purchase_token: string;
  rate_cap_ticks: number;
  repurchase_window: bigint;
  reveal_end: bigint;
  servicing_fee_bps: number;
  term_days: number;
}

/**
 * Union: AuctionStatus
 */
 export type AuctionStatus =
  { tag: "Open"; values: void } |
  { tag: "Cleared"; values: void } |
  { tag: "Failed"; values: void } |
  { tag: "Cancelled"; values: void };

/**
 * Struct: ClearingResult
 */
export interface ClearingResult {
  bid_fill: bigint;
  bid_tick: number;
  bid_total: bigint;
  matched: bigint;
  offer_fill: bigint;
  offer_tick: number;
  offer_total: bigint;
  rate_tick: number;
}
    export type ContractEvent = VoidedEvent | SettledEvent | RefundedEvent | RevealedEvent | CommittedEvent | LockerSetEvent | MarketSetEvent | PaymentHeldEvent | MarketPausedEvent | AuctionFailedEvent | ScheduleAddedEvent | ScheduleEndedEvent | AuctionClearedEvent | AuctionCreatedEvent | CommitCancelledEvent | AuctionCancelledEvent | ReserveWithdrawnEvent | HeldPaymentWithdrawnEvent | ScheduledAuctionOpenedEvent | RoleGrantedEvent | RoleRevokedEvent | AdminRenouncedEvent | RoleAdminChangedEvent | AdminTransferCompletedEvent | AdminTransferInitiatedEvent | PausedEvent | UnpausedEvent;
    
export type Error = (typeof Error)[keyof typeof Error];

export type RoleTransferError = (typeof RoleTransferError)[keyof typeof RoleTransferError];

export type AccessControlError = (typeof AccessControlError)[keyof typeof AccessControlError];

export type PausableError = (typeof PausableError)[keyof typeof PausableError];
