import {Address} from '@stellar/stellar-sdk';

    /**
 * Struct: Sale
 */
export interface Sale {
  borrower: string;
  debt: bigint;
  lot: bigint;
  price_decimals: number;
  started: bigint;
  starter: string;
  starter_share: bigint;
  target: bigint;
  top: bigint;
}

/**
 * Struct: Health
 */
export interface Health {
  collateral_value: bigint;
  maintenance_required: bigint;
}

/**
 * Struct: Series
 */
export interface Series {
  borrowed: bigint;
  claim_token: string;
  claims: bigint;
  collected: bigint;
  debt: bigint;
  lent: bigint;
  next_sale_id: number;
  on_sale: bigint;
  open_sales: number;
  params: SeriesParams;
  recovered_cash: bigint;
  recovered_claims: bigint;
}

/**
 * Struct: Purchase
 */
export interface Purchase {
  collateral: bigint;
  paid: bigint;
}

/**
 * Struct: SalePrice
 */
export interface SalePrice {
  decimals: number;
  needs_restart: boolean;
  value: bigint;
}

/**
 * Struct: Obligation
 */
export interface Obligation {
  collateral: bigint;
  debt: bigint;
}

/**
 * Error Enum: Error
 */
export const Error = {
  1 : { message: "SeriesNotFound" },
  2 : { message: "SeriesExists" },
  3 : { message: "ObligationNotFound" },
  4 : { message: "InvalidAmount" },
  5 : { message: "RepayAboveDebt" },
  6 : { message: "WindowClosed" },
  7 : { message: "WindowOpen" },
  8 : { message: "InsufficientCollateral" },
  9 : { message: "OracleFailed" },
  10 : { message: "SeriesNotResolved" },
  11 : { message: "Arithmetic" },
  12 : { message: "Healthy" },
  13 : { message: "SaleCapReached" },
  14 : { message: "SalesStopped" },
  15 : { message: "SaleNotFound" },
  16 : { message: "RestartNeeded" },
  17 : { message: "RestartNotNeeded" },
  18 : { message: "PriceTooHigh" },
  19 : { message: "LeavesDust" },
  20 : { message: "InvalidLevel" },
  21 : { message: "NothingOwed" },
  22 : { message: "InsufficientReserve" },
  23 : { message: "CollateralShort" },
  24 : { message: "CollateralLeft" }
} as const

/**
 * Event: Repaid
 */
export interface RepaidEvent {
  name: "Repaid";
  data: {
    series_id: number;
    borrower: string;
    payer?: string;
    amount?: bigint;
    debt_left?: bigint;
    collateral_returned?: bigint;
  };
}

/**
 * Event: Redeemed
 */
export interface RedeemedEvent {
  name: "Redeemed";
  data: {
    series_id: number;
    holder: string;
    amount?: bigint;
    paid?: bigint;
  };
}

/**
 * Event: SaleTaken
 */
export interface SaleTakenEvent {
  name: "SaleTaken";
  data: {
    series_id: number;
    buyer: string;
    sale_id?: number;
    collateral?: bigint;
    paid?: bigint;
    target_left?: bigint;
    lot_left?: bigint;
  };
}

/**
 * Event: SaleClosed
 */
export interface SaleClosedEvent {
  name: "SaleClosed";
  data: {
    series_id: number;
    borrower: string;
    sale_id?: number;
    surplus?: bigint;
    shortfall?: bigint;
  };
}

/**
 * Event: ClaimMinted
 */
export interface ClaimMintedEvent {
  name: "ClaimMinted";
  data: {
    series_id: number;
    to: string;
    face?: bigint;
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
 * Event: SaleStarted
 */
export interface SaleStartedEvent {
  name: "SaleStarted";
  data: {
    series_id: number;
    borrower: string;
    sale_id?: number;
    starter?: string;
    debt?: bigint;
    target?: bigint;
    lot?: bigint;
    top?: bigint;
  };
}

/**
 * Event: SeriesOpened
 */
export interface SeriesOpenedEvent {
  name: "SeriesOpened";
  data: {
    series_id: number;
    claim_token?: string;
    params?: SeriesParams;
  };
}

/**
 * Event: SaleRestarted
 */
export interface SaleRestartedEvent {
  name: "SaleRestarted";
  data: {
    series_id: number;
    sale_id?: number;
    top?: bigint;
  };
}

/**
 * Event: SaleBreakerSet
 */
export interface SaleBreakerSetEvent {
  name: "SaleBreakerSet";
  data: {
    level?: number;
  };
}

/**
 * Event: CollateralAdded
 */
export interface CollateralAddedEvent {
  name: "CollateralAdded";
  data: {
    series_id: number;
    borrower: string;
    from?: string;
    amount?: bigint;
  };
}

/**
 * Event: ObligationOpened
 */
export interface ObligationOpenedEvent {
  name: "ObligationOpened";
  data: {
    series_id: number;
    borrower: string;
    debt?: bigint;
    collateral?: bigint;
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
 * Event: CollateralWithdrawn
 */
export interface CollateralWithdrawnEvent {
  name: "CollateralWithdrawn";
  data: {
    series_id: number;
    borrower: string;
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
 * Struct: Backing
 */
export interface Backing {
  balance: bigint;
  recorded: bigint;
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
 * Struct: SeriesParams
 */
export interface SeriesParams {
  collateral_decimals: number;
  collateral_token: string;
  initial_margin_bps: number;
  liquidation: LiquidationParams;
  maintenance_margin_bps: number;
  maturity: bigint;
  oracle: string;
  principal: bigint;
  purchase_decimals: number;
  purchase_token: string;
  window_end: bigint;
}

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
    export type ContractEvent = RepaidEvent | RedeemedEvent | SaleTakenEvent | SaleClosedEvent | ClaimMintedEvent | PaymentHeldEvent | SaleStartedEvent | SeriesOpenedEvent | SaleRestartedEvent | SaleBreakerSetEvent | CollateralAddedEvent | ObligationOpenedEvent | ReserveWithdrawnEvent | CollateralWithdrawnEvent | HeldPaymentWithdrawnEvent | RoleGrantedEvent | RoleRevokedEvent | AdminRenouncedEvent | RoleAdminChangedEvent | AdminTransferCompletedEvent | AdminTransferInitiatedEvent;
    
export type Error = (typeof Error)[keyof typeof Error];

export type RoleTransferError = (typeof RoleTransferError)[keyof typeof RoleTransferError];

export type AccessControlError = (typeof AccessControlError)[keyof typeof AccessControlError];
