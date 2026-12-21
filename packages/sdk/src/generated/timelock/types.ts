import {Address, xdr} from '@stellar/stellar-sdk';

    /**
 * Error Enum: Error
 */
export const Error = {
  1 : { message: "DelayBelowFloor" },
  2 : { message: "DelayAboveMaximum" },
  3 : { message: "Stale" },
  4 : { message: "NotAllowedToCancel" },
  5 : { message: "NoProposer" },
  6 : { message: "NoCanceller" },
  7 : { message: "ContextMismatch" },
  8 : { message: "NotSelf" }
} as const

/**
 * Struct: OperationMeta
 */
export interface OperationMeta {
  predecessor: Uint8Array;
  salt: Uint8Array;
}

/**
 * Contract executable used for creating a new contract and used in
 * `CreateContractHostFnContext`.
 */
 export type ContractExecutable =
  /**
   * Executable specified by the contract instance as a specific Wasm contract code entry identified by its Wasm sha256 hash.
   */
  { tag: "Wasm"; values: readonly [Uint8Array] } |
  /**
   * Executable reference via a persistent storage entry owned by this contract or another contract.
   */
  { tag: "ExternalRef"; values: readonly [ContractExecutableRef] };

/**
 * Executable referenced via a persistent storage entry owned by a contract,
 * either this contract or another contract.
 *
 * The persistent storage entry owned by the `owner` has the `tag` as its key.
 */
export interface ContractExecutableRef {
  owner: string;
  tag: string;
}

/**
 * Context of a single authorized call performed by an address.
 *
 * Custom account contracts that implement `__check_auth` special function
 * receive a list of `Context` values corresponding to all the calls that
 * need to be authorized.
 */
 export type Context =
  /**
   * Contract invocation.
   */
  { tag: "Contract"; values: readonly [ContractContext] } |
  /**
   * Contract that has a constructor with no arguments is created.
   */
  { tag: "CreateContractHostFn"; values: readonly [CreateContractHostFnContext] } |
  /**
   * Contract that has a constructor with 1 or more arguments is created.
   */
  { tag: "CreateContractWithCtorHostFn"; values: readonly [CreateContractWithConstructorHostFnContext] };

/**
 * Authorization context of a single contract call.
 *
 * This struct corresponds to a `require_auth_for_args` call for an address
 * from `contract` function with `fn_name` name and `args` arguments.
 */
export interface ContractContext {
  args: Array<any>;
  contract: string;
  fn_name: string;
}

/**
 * Authorization context for `create_contract` host function that creates a
 * new contract on behalf of authorizer address.
 */
export interface CreateContractHostFnContext {
  executable: ContractExecutable;
  salt: Uint8Array;
}

/**
 * Authorization context for `create_contract` host function that creates a
 * new contract on behalf of authorizer address.
 * This is the same as `CreateContractHostFnContext`, but also has
 * contract constructor arguments.
 */
export interface CreateContractWithConstructorHostFnContext {
  constructor_args: Array<any>;
  executable: ContractExecutable;
  salt: Uint8Array;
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
 * Errors that can occur in timelock operations.
 */
export const TimelockError = {
  /**
   * The operation is already scheduled
   */
  4000 : { message: "OperationAlreadyScheduled" },
  /**
   * The delay is less than the minimum required delay
   */
  4001 : { message: "InsufficientDelay" },
  /**
   * The operation is not in the expected state
   */
  4002 : { message: "InvalidOperationState" },
  /**
   * A predecessor operation has not been executed yet
   */
  4003 : { message: "UnexecutedPredecessor" },
  /**
   * The caller is not authorized to perform this action
   */
  4004 : { message: "Unauthorized" },
  /**
   * The minimum delay has not been set
   */
  4005 : { message: "MinDelayNotSet" },
  /**
   * The operation has not been scheduled
   */
  4006 : { message: "OperationNotScheduled" }
}

/**
 * Event emitted when the minimum delay is changed.
 */
export interface MinDelayChangedEvent {
  name: "MinDelayChanged";
  data: {
    old_delay?: number;
    new_delay?: number;
  };
}

/**
 * Event emitted when an operation is executed.
 */
export interface OperationExecutedEvent {
  name: "OperationExecuted";
  data: {
    id: Uint8Array;
    target: string;
    function?: string;
    args?: Array<any>;
    predecessor?: Uint8Array;
    salt?: Uint8Array;
  };
}

/**
 * Event emitted when an operation is cancelled.
 */
export interface OperationCancelledEvent {
  name: "OperationCancelled";
  data: {
    id: Uint8Array;
  };
}

/**
 * Event emitted when an operation is scheduled.
 */
export interface OperationScheduledEvent {
  name: "OperationScheduled";
  data: {
    id: Uint8Array;
    target: string;
    function?: string;
    args?: Array<any>;
    predecessor?: Uint8Array;
    salt?: Uint8Array;
    delay?: number;
  };
}

/**
 * The state of an operation in the timelock system.
 */
 export type OperationState =
  /**
   * Operation has not been scheduled
   */
  { tag: "Unset"; values: void } |
  /**
   * Operation is scheduled but the delay period has not passed
   */
  { tag: "Waiting"; values: void } |
  /**
   * Operation is ready to be executed (delay has passed)
   */
  { tag: "Ready"; values: void } |
  /**
   * Operation has been executed
   */
  { tag: "Done"; values: void };
    export type ContractEvent = RoleGrantedEvent | RoleRevokedEvent | AdminRenouncedEvent | RoleAdminChangedEvent | AdminTransferCompletedEvent | AdminTransferInitiatedEvent | MinDelayChangedEvent | OperationExecutedEvent | OperationCancelledEvent | OperationScheduledEvent;
    
export type Error = (typeof Error)[keyof typeof Error];

export type RoleTransferError = (typeof RoleTransferError)[keyof typeof RoleTransferError];

export type AccessControlError = (typeof AccessControlError)[keyof typeof AccessControlError];
