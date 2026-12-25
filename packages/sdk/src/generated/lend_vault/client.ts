import {Error, VaultConfig, Queued, Account, Position, VaultSetup, ContractEvent} from './types.js';
import {Result, Spec, AssembledTransaction, Client as ContractClient, ClientOptions as ContractClientOptions, MethodOptions, ExternalExecutableRef} from '@stellar/stellar-sdk/contract';
import {Address, xdr} from '@stellar/stellar-sdk';

export interface Client {
  /**
   * Returns the cap on USDC held in Blend.
   */
  cap(options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
  pause(args: { caller: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Returns the USDC a lender's b-tokens are worth now, rounded down.
   */
  value(args: { lender: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Returns the claim tokens the vault holds for a lender in one series.
   */
  claims(args: { lender: string | Address; series_id: number }, options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
  /**
   * Returns the vault's fixed addresses and Blend reserve.
   */
  config(options?: MethodOptions): Promise<AssembledTransaction<VaultConfig>>;
  paused(options?: MethodOptions): Promise<AssembledTransaction<boolean>>;
  /**
   * Returns a queued offer.
   */
  queued(args: { lender: string | Address; schedule_id: number; slot: number }, options?: MethodOptions): Promise<AssembledTransaction<Queued | null>>;
  /**
   * Returns the b-tokens recorded for all lenders.
   */
  shares(options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
  /**
   * Returns a lender's record.
   */
  account(args: { lender: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Account>>;
  /**
   * Books a settled or refunded order for its lender: cash back to Blend, claims on record. Anyone may call. Never pausable.
   */
  collect(args: { auction_id: number; commitment: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Supplies USDC to Blend and records the b-tokens minted to the lender.
   */
  deposit(args: { lender: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Sets the most USDC the vault will hold in Blend. Admin only; the admin is the timelock.
   */
  set_cap(args: { cap: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  unpause(args: { caller: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Returns `Some(index)` if the account has the specified role,
   * where `index` is the position of the account for that role,
   * and can be used to query [`AccessControl::get_role_member()`].
   * Returns `None` if the account does not have the specified role.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   * * `account` - The account to check.
   * * `role` - The role to check for.
   */
  has_role(args: { account: string | Address; role: string }, options?: MethodOptions): Promise<AssembledTransaction<number | null>>;
  /**
   * Returns the lender behind an auction order the vault placed.
   */
  position(args: { auction_id: number; commitment: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Position | null>>;
  /**
   * Burns the lender's b-tokens through Blend and pays the USDC to `to`. Never pausable.
   */
  withdraw(args: { lender: string | Address; b_tokens: bigint; to: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Returns the BLND claimed from Blend and the BLND paid to lenders.
   */
  emissions(options?: MethodOptions): Promise<AssembledTransaction<[bigint, bigint]>>;
  /**
   * Returns the admin account.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   */
  get_admin(options?: MethodOptions): Promise<AssembledTransaction<string | null>>;
  /**
   * Pays the lender the BLND earned on their b-tokens. Never pausable.
   */
  claim_blnd(args: { lender: string | Address; to: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Grants a role to an account.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   * * `account` - The account to grant the role to.
   * * `role` - The role to grant.
   * * `caller` - The address of the caller, must be the admin or have the
   * `RoleAdmin` for the `role`.
   *
   * # Errors
   *
   * * [`AccessControlError::Unauthorized`] - If the caller does not have
   * enough privileges.
   * * [`AccessControlError::MaxRolesExceeded`] - If adding a new role would
   * exceed the maximum allowed number of roles.
   *
   * # Events
   *
   * * topics - `["role_granted", role: Symbol, account: Address]`
   * * data - `[caller: Address]`
   */
  grant_role(args: { account: string | Address; role: string; caller: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Leaves a sealed offer for a calendar slot, committed from the lender's balance when it opens.
   */
  queue_offer(args: { lender: string | Address; schedule_id: number; slot: number; amount: bigint; commitment: Uint8Array; sealed: Uint8Array | null }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Revokes a role from an account.
   * To revoke the caller's own role, use
   * [`AccessControl::renounce_role()`] instead.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   * * `account` - The account to revoke the role from.
   * * `role` - The role to revoke.
   * * `caller` - The address of the caller, must be the admin or has the
   * `RoleAdmin` for the `role`.
   *
   * # Errors
   *
   * * [`AccessControlError::Unauthorized`] - If the `caller` does not have
   * enough privileges.
   * * [`AccessControlError::RoleNotHeld`] - If the `account` doesn't have
   * the role.
   * * [`AccessControlError::RoleIsEmpty`] - If the role has no members.
   *
   * # Events
   *
   * * topics - `["role_revoked", role: Symbol, account: Address]`
   * * data - `[caller: Address]`
   */
  revoke_role(args: { account: string | Address; role: string; caller: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Sends the lender's claim tokens for a series to `to`, to hold or trade. Never pausable.
   */
  take_claims(args: { lender: string | Address; series_id: number; to: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Removes a queued offer that has not been committed. Never pausable.
   */
  cancel_queued(args: { lender: string | Address; schedule_id: number; slot: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Commits a queued offer to its opened slot from the lender's Blend balance. Anyone may call.
   */
  commit_queued(args: { lender: string | Address; schedule_id: number; slot: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<Uint8Array, Error>>>;
  /**
   * Allows an account to renounce a role assigned to itself.
   * Users can only renounce roles for their own account.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   * * `role` - The role to renounce.
   * * `caller` - The address of the caller, must be the account that has the
   * role.
   *
   * # Errors
   *
   * * [`AccessControlError::RoleNotHeld`] - If the `caller` doesn't have the
   * role.
   * * [`AccessControlError::RoleIsEmpty`] - If the role has no members.
   *
   * # Events
   *
   * * topics - `["role_revoked", role: Symbol, account: Address]`
   * * data - `[caller: Address]`
   */
  renounce_role(args: { role: string; caller: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Returns the admin role for a specific role.
   * If no admin role is explicitly set, returns `None`.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   * * `role` - The role to query the admin role for.
   */
  get_role_admin(args: { role: string }, options?: MethodOptions): Promise<AssembledTransaction<string | null>>;
  /**
   * Redeems a lender's matured claims through the locker and puts the USDC back in Blend. Anyone may call. Never pausable.
   */
  redeem_matured(args: { lender: string | Address; series_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Allows the current admin to renounce their role, making the contract
   * permanently admin-less. This is useful for decentralization purposes
   * or when the admin role is no longer needed. Once the admin is
   * renounced, it cannot be reinstated.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   *
   * # Errors
   *
   * * [`AccessControlError::AdminNotSet`] - If no admin account is set.
   *
   * # Events
   *
   * * topics - `["admin_renounced", admin: Address]`
   * * data - `[]`
   *
   * # Notes
   *
   * * Authorization for the current admin is required.
   */
  renounce_admin(options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Sets `admin_role` as the admin role of `role`.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   * * `role` - The role to set the admin for.
   * * `admin_role` - The new admin role.
   *
   * # Events
   *
   * * topics - `["role_admin_changed", role: Symbol]`
   * * data - `[previous_admin_role: Symbol, new_admin_role: Symbol]`
   *
   * # Errors
   *
   * * [`AccessControlError::AdminNotSet`] - If admin account is not set.
   *
   * # Notes
   *
   * * Authorization for the current admin is required.
   */
  set_role_admin(args: { role: string; admin_role: string }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Claims the vault's BLND from Blend and spreads it over lenders' b-tokens. Anyone may call.
   */
  claim_emissions(options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
  /**
   * Returns the account at the specified index for a given role.
   *
   * A function to get all members of a role is not provided because that
   * would be unbounded. To enumerate all members of a role, use
   * [`AccessControl::get_role_member_count()`] to get the total number of
   * members and then use [`AccessControl::get_role_member()`] to retrieve
   * each member one by one.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   * * `role` - The role to query.
   * * `index` - The index of the account to retrieve.
   *
   * # Errors
   *
   * * [`AccessControlError::IndexOutOfBounds`] - If the index is out of
   * bounds for the role's member list.
   */
  get_role_member(args: { role: string; index: number }, options?: MethodOptions): Promise<AssembledTransaction<string>>;
  /**
   * Withdraws a committed offer during the commit window and puts the cash back in Blend. Never pausable.
   */
  cancel_committed(args: { lender: string | Address; auction_id: number; commitment: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Returns a vector containing all existing roles.
   * Defaults to empty vector if no roles exist.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   *
   * # Notes
   *
   * This function returns all roles that currently have at least one member.
   * The maximum number of roles is limited by [`MAX_ROLES`].
   */
  get_existing_roles(options?: MethodOptions): Promise<AssembledTransaction<Array<string>>>;
  /**
   * Initiates the admin role transfer.
   * Admin privileges for the current admin are not revoked until the
   * recipient accepts the transfer.
   * Overrides the previous pending transfer if there is one.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   * * `new_admin` - The account to transfer the admin privileges to.
   * * `live_until_ledger` - The ledger number at which the pending transfer
   * expires. If `live_until_ledger` is `0`, the pending transfer is
   * cancelled. `live_until_ledger` argument is implicitly bounded by the
   * maximum allowed TTL extension for a temporary storage entry and
   * specifying a higher value will cause the code to panic.
   *
   * # Errors
   *
   * * [`crate::role_transfer::RoleTransferError::NoPendingTransfer`] - If
   * trying to cancel a transfer that doesn't exist.
   * * [`crate::role_transfer::RoleTransferError::InvalidLiveUntilLedger`] -
   * If the specified ledger is in the past.
   * * [`crate::role_transfer::RoleTransferError::InvalidPendingAccount`] -
   * If the specified pending account is not the same as the provided `new`
   * address.
   *
   */
  transfer_admin_role(args: { new_admin: string | Address; live_until_ledger: number }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Completes the 2-step admin transfer.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   *
   * # Events
   *
   * * topics - `["admin_transfer_completed", new_admin: Address]`
   * * data - `[previous_admin: Address]`
   *
   * # Errors
   *
   * * [`crate::role_transfer::RoleTransferError::NoPendingTransfer`] - If
   * there is no pending transfer to accept.
   * * [`AccessControlError::AdminNotSet`] - If admin account is not set.
   */
  accept_admin_transfer(options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Returns the total number of accounts that have the specified role.
   * If the role does not exist, returns 0.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   * * `role` - The role to get the count for.
   */
  get_role_member_count(args: { role: string }, options?: MethodOptions): Promise<AssembledTransaction<number>>;
}

export class Client extends ContractClient {
  constructor(public readonly options: ContractClientOptions) {
    super(
      new Spec(["AAAAAQAAAAAAAAAAAAAABlF1ZXVlZAAAAAAAAwAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAApjb21taXRtZW50AAAAAAPuAAAAIAAAAAAAAAAGc2VhbGVkAAAAAAPoAAAADg==", "AAAAAQAAAAAAAAAAAAAAB0FjY291bnQAAAAABgAAAAAAAAAIYl90b2tlbnMAAAALAAAAAAAAAARibG5kAAAACwAAAAAAAAAFaW5kZXgAAAAAAAALAAAAAAAAAAZvcmRlcnMAAAAAAAQAAAAAAAAABnF1ZXVlZAAAAAAABAAAAAAAAAAGc2VyaWVzAAAAAAAE", "AAAAAQAAAAAAAAAAAAAACFBvc2l0aW9uAAAAAwAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAARib25kAAAACwAAAAAAAAAGbGVuZGVyAAAAAAAT", "AAAAAQAAAAAAAAAAAAAAClZhdWx0U2V0dXAAAAAAAAUAAAAAAAAABWFzc2V0AAAAAAAAEwAAAAAAAAAHYXVjdGlvbgAAAAATAAAAAAAAAARibG5kAAAAEwAAAAAAAAADY2FwAAAAAAsAAAAAAAAABHBvb2wAAAAT", "AAAAAQAAAAAAAAAAAAAAC1ZhdWx0Q29uZmlnAAAAAAYAAAAAAAAABWFzc2V0AAAAAAAAEwAAAAAAAAAHYXVjdGlvbgAAAAATAAAAAAAAAARibG5kAAAAEwAAAAAAAAAGbG9ja2VyAAAAAAATAAAAAAAAAARwb29sAAAAEwAAAAAAAAANcmVzZXJ2ZV9pbmRleAAAAAAAAAQ=", "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAAFQAAAAAAAAANSW52YWxpZEFtb3VudAAAAAAAAAEAAAAAAAAACkNhcFJlYWNoZWQAAAAAAAIAAAAAAAAAE0luc3VmZmljaWVudEJhbGFuY2UAAAAAAwAAAAAAAAANQWxyZWFkeVF1ZXVlZAAAAAAAAAQAAAAAAAAACU5vdFF1ZXVlZAAAAAAAAAUAAAAAAAAADVRvb01hbnlRdWV1ZWQAAAAAAAAGAAAAAAAAAAtUb29NYW55T3BlbgAAAAAHAAAAAAAAAAtTbG90Tm90T3BlbgAAAAAIAAAAAAAAAAtXcm9uZ01hcmtldAAAAAAJAAAAAAAAAApXcm9uZ1BoYXNlAAAAAAAKAAAAAAAAABBQb3NpdGlvbk5vdEZvdW5kAAAACwAAAAAAAAAITm90RmluYWwAAAAMAAAAAAAAAAhOb3RPd25lcgAAAA0AAAAAAAAACE5vQ2xhaW1zAAAADgAAAAAAAAAKQXJpdGhtZXRpYwAAAAAADwAAAAAAAAANU2VhbGVkVG9vTG9uZwAAAAAAABAAAAAAAAAADUJsZW5kTWlzbWF0Y2gAAAAAAAARAAAAAAAAAAxMb2NrZXJOb3RTZXQAAAASAAAAAAAAAAtOb3RoaW5nT3dlZAAAAAATAAAAAAAAABBJbnZhbGlkUmVjaXBpZW50AAAAFAAAAAAAAAAPQ29tbWl0bWVudFRha2VuAAAAABU=", "AAAABQAAAAAAAAAAAAAABkNhcFNldAAAAAAAAQAAAAdjYXBfc2V0AAAAAAEAAAAAAAAAA2NhcAAAAAALAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAACEJsbmRQYWlkAAAAAQAAAAlibG5kX3BhaWQAAAAAAAADAAAAAAAAAAZsZW5kZXIAAAAAABMAAAABAAAAAAAAAAJ0bwAAAAAAEwAAAAAAAAAAAAAABmFtb3VudAAAAAAACwAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAACFJlZGVlbWVkAAAAAQAAAAhyZWRlZW1lZAAAAAUAAAAAAAAABmxlbmRlcgAAAAAAEwAAAAEAAAAAAAAACXNlcmllc19pZAAAAAAAAAQAAAAAAAAAAAAAAAZjbGFpbXMAAAAAAAsAAAAAAAAAAAAAAARwYWlkAAAACwAAAAAAAAAAAAAACGJfdG9rZW5zAAAACwAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAACUNvbGxlY3RlZAAAAAAAAAEAAAAJY29sbGVjdGVkAAAAAAAABgAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAQAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAAAAAAAAAAACmNvbW1pdG1lbnQAAAAAA+4AAAAgAAAAAAAAAAAAAAAEY2FzaAAAAAsAAAAAAAAAAAAAAAhiX3Rva2VucwAAAAsAAAAAAAAAAAAAAAZjbGFpbXMAAAAAAAsAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAACURlcG9zaXRlZAAAAAAAAAEAAAAJZGVwb3NpdGVkAAAAAAAAAwAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAQAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAAAAAAIYl90b2tlbnMAAAALAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAACVdpdGhkcmF3bgAAAAAAAAEAAAAJd2l0aGRyYXduAAAAAAAABAAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAQAAAAAAAAACdG8AAAAAABMAAAAAAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAAAAAAhiX3Rva2VucwAAAAsAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAAC0NsYWltc1Rha2VuAAAAAAEAAAAMY2xhaW1zX3Rha2VuAAAABAAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAQAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAAAAAAAAAAAAnRvAAAAAAATAAAAAAAAAAAAAAAGY2xhaW1zAAAAAAALAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAAC09mZmVyUXVldWVkAAAAAAEAAAAMb2ZmZXJfcXVldWVkAAAABAAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAQAAAAAAAAALc2NoZWR1bGVfaWQAAAAABAAAAAAAAAAAAAAABHNsb3QAAAAEAAAAAAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAADk9mZmVyQ29tbWl0dGVkAAAAAAABAAAAD29mZmVyX2NvbW1pdHRlZAAAAAAIAAAAAAAAAAZsZW5kZXIAAAAAABMAAAABAAAAAAAAAAtzY2hlZHVsZV9pZAAAAAAEAAAAAAAAAAAAAAAEc2xvdAAAAAQAAAAAAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAAAAAAAAAAAKY29tbWl0bWVudAAAAAAD7gAAACAAAAAAAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAAAAAARib25kAAAACwAAAAAAAAAAAAAACGJfdG9rZW5zAAAACwAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAADlF1ZXVlQ2FuY2VsbGVkAAAAAAABAAAAD3F1ZXVlX2NhbmNlbGxlZAAAAAADAAAAAAAAAAZsZW5kZXIAAAAAABMAAAABAAAAAAAAAAtzY2hlZHVsZV9pZAAAAAAEAAAAAAAAAAAAAAAEc2xvdAAAAAQAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAAEEVtaXNzaW9uc0NsYWltZWQAAAABAAAAEWVtaXNzaW9uc19jbGFpbWVkAAAAAAAAAgAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAAAAAAFaW5kZXgAAAAAAAALAAAAAAAAAAI=", "AAAAAAAAACZSZXR1cm5zIHRoZSBjYXAgb24gVVNEQyBoZWxkIGluIEJsZW5kLgAAAAAAA2NhcAAAAAAAAAAAAQAAAAs=", "AAAAAAAAAAAAAAAFcGF1c2UAAAAAAAABAAAAAAAAAAZjYWxsZXIAAAAAABMAAAAA", "AAAAAAAAAEFSZXR1cm5zIHRoZSBVU0RDIGEgbGVuZGVyJ3MgYi10b2tlbnMgYXJlIHdvcnRoIG5vdywgcm91bmRlZCBkb3duLgAAAAAAAAV2YWx1ZQAAAAAAAAEAAAAAAAAABmxlbmRlcgAAAAAAEwAAAAEAAAPpAAAACwAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAERSZXR1cm5zIHRoZSBjbGFpbSB0b2tlbnMgdGhlIHZhdWx0IGhvbGRzIGZvciBhIGxlbmRlciBpbiBvbmUgc2VyaWVzLgAAAAZjbGFpbXMAAAAAAAIAAAAAAAAABmxlbmRlcgAAAAAAEwAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAEAAAAL", "AAAAAAAAADZSZXR1cm5zIHRoZSB2YXVsdCdzIGZpeGVkIGFkZHJlc3NlcyBhbmQgQmxlbmQgcmVzZXJ2ZS4AAAAAAAZjb25maWcAAAAAAAAAAAABAAAH0AAAAAtWYXVsdENvbmZpZwA=", "AAAAAAAAAAAAAAAGcGF1c2VkAAAAAAAAAAAAAQAAAAE=", "AAAAAAAAABdSZXR1cm5zIGEgcXVldWVkIG9mZmVyLgAAAAAGcXVldWVkAAAAAAADAAAAAAAAAAZsZW5kZXIAAAAAABMAAAAAAAAAC3NjaGVkdWxlX2lkAAAAAAQAAAAAAAAABHNsb3QAAAAEAAAAAQAAA+gAAAfQAAAABlF1ZXVlZAAA", "AAAAAAAAAC5SZXR1cm5zIHRoZSBiLXRva2VucyByZWNvcmRlZCBmb3IgYWxsIGxlbmRlcnMuAAAAAAAGc2hhcmVzAAAAAAAAAAAAAQAAAAs=", "AAAAAAAAABpSZXR1cm5zIGEgbGVuZGVyJ3MgcmVjb3JkLgAAAAAAB2FjY291bnQAAAAAAQAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAQAAB9AAAAAHQWNjb3VudAA=", "AAAAAAAAAHhCb29rcyBhIHNldHRsZWQgb3IgcmVmdW5kZWQgb3JkZXIgZm9yIGl0cyBsZW5kZXI6IGNhc2ggYmFjayB0byBCbGVuZCwgY2xhaW1zIG9uIHJlY29yZC4gQW55b25lIG1heSBjYWxsLiBOZXZlciBwYXVzYWJsZS4AAAAHY29sbGVjdAAAAAACAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAAAAAApjb21taXRtZW50AAAAAAPuAAAAIAAAAAEAAAPpAAAACwAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAEVTdXBwbGllcyBVU0RDIHRvIEJsZW5kIGFuZCByZWNvcmRzIHRoZSBiLXRva2VucyBtaW50ZWQgdG8gdGhlIGxlbmRlci4AAAAAAAAHZGVwb3NpdAAAAAACAAAAAAAAAAZsZW5kZXIAAAAAABMAAAAAAAAABmFtb3VudAAAAAAACwAAAAEAAAPpAAAACwAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAFdTZXRzIHRoZSBtb3N0IFVTREMgdGhlIHZhdWx0IHdpbGwgaG9sZCBpbiBCbGVuZC4gQWRtaW4gb25seTsgdGhlIGFkbWluIGlzIHRoZSB0aW1lbG9jay4AAAAAB3NldF9jYXAAAAAAAQAAAAAAAAADY2FwAAAAAAsAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAAAAAAAHdW5wYXVzZQAAAAABAAAAAAAAAAZjYWxsZXIAAAAAABMAAAAA", "AAAAAAAAAXJSZXR1cm5zIGBTb21lKGluZGV4KWAgaWYgdGhlIGFjY291bnQgaGFzIHRoZSBzcGVjaWZpZWQgcm9sZSwKd2hlcmUgYGluZGV4YCBpcyB0aGUgcG9zaXRpb24gb2YgdGhlIGFjY291bnQgZm9yIHRoYXQgcm9sZSwKYW5kIGNhbiBiZSB1c2VkIHRvIHF1ZXJ5IFtgQWNjZXNzQ29udHJvbDo6Z2V0X3JvbGVfbWVtYmVyKClgXS4KUmV0dXJucyBgTm9uZWAgaWYgdGhlIGFjY291bnQgZG9lcyBub3QgaGF2ZSB0aGUgc3BlY2lmaWVkIHJvbGUuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgYWNjb3VudGAgLSBUaGUgYWNjb3VudCB0byBjaGVjay4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byBjaGVjayBmb3IuAAAAAAAIaGFzX3JvbGUAAAACAAAAAAAAAAdhY2NvdW50AAAAABMAAAAAAAAABHJvbGUAAAARAAAAAQAAA+gAAAAE", "AAAAAAAAADxSZXR1cm5zIHRoZSBsZW5kZXIgYmVoaW5kIGFuIGF1Y3Rpb24gb3JkZXIgdGhlIHZhdWx0IHBsYWNlZC4AAAAIcG9zaXRpb24AAAACAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAAAAAApjb21taXRtZW50AAAAAAPuAAAAIAAAAAEAAAPoAAAH0AAAAAhQb3NpdGlvbg==", "AAAAAAAAAFRCdXJucyB0aGUgbGVuZGVyJ3MgYi10b2tlbnMgdGhyb3VnaCBCbGVuZCBhbmQgcGF5cyB0aGUgVVNEQyB0byBgdG9gLiBOZXZlciBwYXVzYWJsZS4AAAAId2l0aGRyYXcAAAADAAAAAAAAAAZsZW5kZXIAAAAAABMAAAAAAAAACGJfdG9rZW5zAAAACwAAAAAAAAACdG8AAAAAABMAAAABAAAD6QAAAAsAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAEFSZXR1cm5zIHRoZSBCTE5EIGNsYWltZWQgZnJvbSBCbGVuZCBhbmQgdGhlIEJMTkQgcGFpZCB0byBsZW5kZXJzLgAAAAAAAAllbWlzc2lvbnMAAAAAAAAAAAAAAQAAA+0AAAACAAAACwAAAAs=", "AAAAAAAAAE9SZXR1cm5zIHRoZSBhZG1pbiBhY2NvdW50LgoKIyBBcmd1bWVudHMKCiogYGVgIC0gQWNjZXNzIHRvIFNvcm9iYW4gZW52aXJvbm1lbnQuAAAAAAlnZXRfYWRtaW4AAAAAAAAAAAAAAQAAA+gAAAAT", "AAAAAAAAAEJQYXlzIHRoZSBsZW5kZXIgdGhlIEJMTkQgZWFybmVkIG9uIHRoZWlyIGItdG9rZW5zLiBOZXZlciBwYXVzYWJsZS4AAAAAAApjbGFpbV9ibG5kAAAAAAACAAAAAAAAAAZsZW5kZXIAAAAAABMAAAAAAAAAAnRvAAAAAAATAAAAAQAAA+kAAAALAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAj5HcmFudHMgYSByb2xlIHRvIGFuIGFjY291bnQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgYWNjb3VudGAgLSBUaGUgYWNjb3VudCB0byBncmFudCB0aGUgcm9sZSB0by4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byBncmFudC4KKiBgY2FsbGVyYCAtIFRoZSBhZGRyZXNzIG9mIHRoZSBjYWxsZXIsIG11c3QgYmUgdGhlIGFkbWluIG9yIGhhdmUgdGhlCmBSb2xlQWRtaW5gIGZvciB0aGUgYHJvbGVgLgoKIyBFcnJvcnMKCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlVuYXV0aG9yaXplZGBdIC0gSWYgdGhlIGNhbGxlciBkb2VzIG5vdCBoYXZlCmVub3VnaCBwcml2aWxlZ2VzLgoqIFtgQWNjZXNzQ29udHJvbEVycm9yOjpNYXhSb2xlc0V4Y2VlZGVkYF0gLSBJZiBhZGRpbmcgYSBuZXcgcm9sZSB3b3VsZApleGNlZWQgdGhlIG1heGltdW0gYWxsb3dlZCBudW1iZXIgb2Ygcm9sZXMuCgojIEV2ZW50cwoKKiB0b3BpY3MgLSBgWyJyb2xlX2dyYW50ZWQiLCByb2xlOiBTeW1ib2wsIGFjY291bnQ6IEFkZHJlc3NdYAoqIGRhdGEgLSBgW2NhbGxlcjogQWRkcmVzc11gAAAAAAAKZ3JhbnRfcm9sZQAAAAAAAwAAAAAAAAAHYWNjb3VudAAAAAATAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAA==", "AAAAAAAAAF1MZWF2ZXMgYSBzZWFsZWQgb2ZmZXIgZm9yIGEgY2FsZW5kYXIgc2xvdCwgY29tbWl0dGVkIGZyb20gdGhlIGxlbmRlcidzIGJhbGFuY2Ugd2hlbiBpdCBvcGVucy4AAAAAAAALcXVldWVfb2ZmZXIAAAAABgAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAAAAAAtzY2hlZHVsZV9pZAAAAAAEAAAAAAAAAARzbG90AAAABAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAApjb21taXRtZW50AAAAAAPuAAAAIAAAAAAAAAAGc2VhbGVkAAAAAAPoAAAADgAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAArdSZXZva2VzIGEgcm9sZSBmcm9tIGFuIGFjY291bnQuClRvIHJldm9rZSB0aGUgY2FsbGVyJ3Mgb3duIHJvbGUsIHVzZQpbYEFjY2Vzc0NvbnRyb2w6OnJlbm91bmNlX3JvbGUoKWBdIGluc3RlYWQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgYWNjb3VudGAgLSBUaGUgYWNjb3VudCB0byByZXZva2UgdGhlIHJvbGUgZnJvbS4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byByZXZva2UuCiogYGNhbGxlcmAgLSBUaGUgYWRkcmVzcyBvZiB0aGUgY2FsbGVyLCBtdXN0IGJlIHRoZSBhZG1pbiBvciBoYXMgdGhlCmBSb2xlQWRtaW5gIGZvciB0aGUgYHJvbGVgLgoKIyBFcnJvcnMKCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlVuYXV0aG9yaXplZGBdIC0gSWYgdGhlIGBjYWxsZXJgIGRvZXMgbm90IGhhdmUKZW5vdWdoIHByaXZpbGVnZXMuCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlJvbGVOb3RIZWxkYF0gLSBJZiB0aGUgYGFjY291bnRgIGRvZXNuJ3QgaGF2ZQp0aGUgcm9sZS4KKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6Um9sZUlzRW1wdHlgXSAtIElmIHRoZSByb2xlIGhhcyBubyBtZW1iZXJzLgoKIyBFdmVudHMKCiogdG9waWNzIC0gYFsicm9sZV9yZXZva2VkIiwgcm9sZTogU3ltYm9sLCBhY2NvdW50OiBBZGRyZXNzXWAKKiBkYXRhIC0gYFtjYWxsZXI6IEFkZHJlc3NdYAAAAAALcmV2b2tlX3JvbGUAAAAAAwAAAAAAAAAHYWNjb3VudAAAAAATAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAA==", "AAAAAAAAAFdTZW5kcyB0aGUgbGVuZGVyJ3MgY2xhaW0gdG9rZW5zIGZvciBhIHNlcmllcyB0byBgdG9gLCB0byBob2xkIG9yIHRyYWRlLiBOZXZlciBwYXVzYWJsZS4AAAAAC3Rha2VfY2xhaW1zAAAAAAMAAAAAAAAABmxlbmRlcgAAAAAAEwAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAAAAAACdG8AAAAAABMAAAABAAAD6QAAAAsAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAMAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAIZ3VhcmRpYW4AAAATAAAAAAAAAAVzZXR1cAAAAAAAB9AAAAAKVmF1bHRTZXR1cAAAAAAAAA==", "AAAAAAAAAENSZW1vdmVzIGEgcXVldWVkIG9mZmVyIHRoYXQgaGFzIG5vdCBiZWVuIGNvbW1pdHRlZC4gTmV2ZXIgcGF1c2FibGUuAAAAAA1jYW5jZWxfcXVldWVkAAAAAAAAAwAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAAAAAAtzY2hlZHVsZV9pZAAAAAAEAAAAAAAAAARzbG90AAAABAAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAFtDb21taXRzIGEgcXVldWVkIG9mZmVyIHRvIGl0cyBvcGVuZWQgc2xvdCBmcm9tIHRoZSBsZW5kZXIncyBCbGVuZCBiYWxhbmNlLiBBbnlvbmUgbWF5IGNhbGwuAAAAAA1jb21taXRfcXVldWVkAAAAAAAAAwAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAAAAAAtzY2hlZHVsZV9pZAAAAAAEAAAAAAAAAARzbG90AAAABAAAAAEAAAPpAAAD7gAAACAAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAhZBbGxvd3MgYW4gYWNjb3VudCB0byByZW5vdW5jZSBhIHJvbGUgYXNzaWduZWQgdG8gaXRzZWxmLgpVc2VycyBjYW4gb25seSByZW5vdW5jZSByb2xlcyBmb3IgdGhlaXIgb3duIGFjY291bnQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byByZW5vdW5jZS4KKiBgY2FsbGVyYCAtIFRoZSBhZGRyZXNzIG9mIHRoZSBjYWxsZXIsIG11c3QgYmUgdGhlIGFjY291bnQgdGhhdCBoYXMgdGhlCnJvbGUuCgojIEVycm9ycwoKKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6Um9sZU5vdEhlbGRgXSAtIElmIHRoZSBgY2FsbGVyYCBkb2Vzbid0IGhhdmUgdGhlCnJvbGUuCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlJvbGVJc0VtcHR5YF0gLSBJZiB0aGUgcm9sZSBoYXMgbm8gbWVtYmVycy4KCiMgRXZlbnRzCgoqIHRvcGljcyAtIGBbInJvbGVfcmV2b2tlZCIsIHJvbGU6IFN5bWJvbCwgYWNjb3VudDogQWRkcmVzc11gCiogZGF0YSAtIGBbY2FsbGVyOiBBZGRyZXNzXWAAAAAAAA1yZW5vdW5jZV9yb2xlAAAAAAAAAgAAAAAAAAAEcm9sZQAAABEAAAAAAAAABmNhbGxlcgAAAAAAEwAAAAA=", "AAAAAAAAAMVSZXR1cm5zIHRoZSBhZG1pbiByb2xlIGZvciBhIHNwZWNpZmljIHJvbGUuCklmIG5vIGFkbWluIHJvbGUgaXMgZXhwbGljaXRseSBzZXQsIHJldHVybnMgYE5vbmVgLgoKIyBBcmd1bWVudHMKCiogYGVgIC0gQWNjZXNzIHRvIFNvcm9iYW4gZW52aXJvbm1lbnQuCiogYHJvbGVgIC0gVGhlIHJvbGUgdG8gcXVlcnkgdGhlIGFkbWluIHJvbGUgZm9yLgAAAAAAAA5nZXRfcm9sZV9hZG1pbgAAAAAAAQAAAAAAAAAEcm9sZQAAABEAAAABAAAD6AAAABE=", "AAAAAAAAAHZSZWRlZW1zIGEgbGVuZGVyJ3MgbWF0dXJlZCBjbGFpbXMgdGhyb3VnaCB0aGUgbG9ja2VyIGFuZCBwdXRzIHRoZSBVU0RDIGJhY2sgaW4gQmxlbmQuIEFueW9uZSBtYXkgY2FsbC4gTmV2ZXIgcGF1c2FibGUuAAAAAAAOcmVkZWVtX21hdHVyZWQAAAAAAAIAAAAAAAAABmxlbmRlcgAAAAAAEwAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAEAAAPpAAAACwAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAfZBbGxvd3MgdGhlIGN1cnJlbnQgYWRtaW4gdG8gcmVub3VuY2UgdGhlaXIgcm9sZSwgbWFraW5nIHRoZSBjb250cmFjdApwZXJtYW5lbnRseSBhZG1pbi1sZXNzLiBUaGlzIGlzIHVzZWZ1bCBmb3IgZGVjZW50cmFsaXphdGlvbiBwdXJwb3NlcwpvciB3aGVuIHRoZSBhZG1pbiByb2xlIGlzIG5vIGxvbmdlciBuZWVkZWQuIE9uY2UgdGhlIGFkbWluIGlzCnJlbm91bmNlZCwgaXQgY2Fubm90IGJlIHJlaW5zdGF0ZWQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KCiMgRXJyb3JzCgoqIFtgQWNjZXNzQ29udHJvbEVycm9yOjpBZG1pbk5vdFNldGBdIC0gSWYgbm8gYWRtaW4gYWNjb3VudCBpcyBzZXQuCgojIEV2ZW50cwoKKiB0b3BpY3MgLSBgWyJhZG1pbl9yZW5vdW5jZWQiLCBhZG1pbjogQWRkcmVzc11gCiogZGF0YSAtIGBbXWAKCiMgTm90ZXMKCiogQXV0aG9yaXphdGlvbiBmb3IgdGhlIGN1cnJlbnQgYWRtaW4gaXMgcmVxdWlyZWQuAAAAAAAOcmVub3VuY2VfYWRtaW4AAAAAAAAAAAAA", "AAAAAAAAAb1TZXRzIGBhZG1pbl9yb2xlYCBhcyB0aGUgYWRtaW4gcm9sZSBvZiBgcm9sZWAuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byBzZXQgdGhlIGFkbWluIGZvci4KKiBgYWRtaW5fcm9sZWAgLSBUaGUgbmV3IGFkbWluIHJvbGUuCgojIEV2ZW50cwoKKiB0b3BpY3MgLSBgWyJyb2xlX2FkbWluX2NoYW5nZWQiLCByb2xlOiBTeW1ib2xdYAoqIGRhdGEgLSBgW3ByZXZpb3VzX2FkbWluX3JvbGU6IFN5bWJvbCwgbmV3X2FkbWluX3JvbGU6IFN5bWJvbF1gCgojIEVycm9ycwoKKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6QWRtaW5Ob3RTZXRgXSAtIElmIGFkbWluIGFjY291bnQgaXMgbm90IHNldC4KCiMgTm90ZXMKCiogQXV0aG9yaXphdGlvbiBmb3IgdGhlIGN1cnJlbnQgYWRtaW4gaXMgcmVxdWlyZWQuAAAAAAAADnNldF9yb2xlX2FkbWluAAAAAAACAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAKYWRtaW5fcm9sZQAAAAAAEQAAAAA=", "AAAAAAAAAFpDbGFpbXMgdGhlIHZhdWx0J3MgQkxORCBmcm9tIEJsZW5kIGFuZCBzcHJlYWRzIGl0IG92ZXIgbGVuZGVycycgYi10b2tlbnMuIEFueW9uZSBtYXkgY2FsbC4AAAAAAA9jbGFpbV9lbWlzc2lvbnMAAAAAAAAAAAEAAAAL", "AAAAAAAAAllSZXR1cm5zIHRoZSBhY2NvdW50IGF0IHRoZSBzcGVjaWZpZWQgaW5kZXggZm9yIGEgZ2l2ZW4gcm9sZS4KCkEgZnVuY3Rpb24gdG8gZ2V0IGFsbCBtZW1iZXJzIG9mIGEgcm9sZSBpcyBub3QgcHJvdmlkZWQgYmVjYXVzZSB0aGF0CndvdWxkIGJlIHVuYm91bmRlZC4gVG8gZW51bWVyYXRlIGFsbCBtZW1iZXJzIG9mIGEgcm9sZSwgdXNlCltgQWNjZXNzQ29udHJvbDo6Z2V0X3JvbGVfbWVtYmVyX2NvdW50KClgXSB0byBnZXQgdGhlIHRvdGFsIG51bWJlciBvZgptZW1iZXJzIGFuZCB0aGVuIHVzZSBbYEFjY2Vzc0NvbnRyb2w6OmdldF9yb2xlX21lbWJlcigpYF0gdG8gcmV0cmlldmUKZWFjaCBtZW1iZXIgb25lIGJ5IG9uZS4KCiMgQXJndW1lbnRzCgoqIGBlYCAtIEFjY2VzcyB0byBTb3JvYmFuIGVudmlyb25tZW50LgoqIGByb2xlYCAtIFRoZSByb2xlIHRvIHF1ZXJ5LgoqIGBpbmRleGAgLSBUaGUgaW5kZXggb2YgdGhlIGFjY291bnQgdG8gcmV0cmlldmUuCgojIEVycm9ycwoKKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6SW5kZXhPdXRPZkJvdW5kc2BdIC0gSWYgdGhlIGluZGV4IGlzIG91dCBvZgpib3VuZHMgZm9yIHRoZSByb2xlJ3MgbWVtYmVyIGxpc3QuAAAAAAAAD2dldF9yb2xlX21lbWJlcgAAAAACAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAFaW5kZXgAAAAAAAAEAAAAAQAAABM=", "AAAAAAAAAGVXaXRoZHJhd3MgYSBjb21taXR0ZWQgb2ZmZXIgZHVyaW5nIHRoZSBjb21taXQgd2luZG93IGFuZCBwdXRzIHRoZSBjYXNoIGJhY2sgaW4gQmxlbmQuIE5ldmVyIHBhdXNhYmxlLgAAAAAAABBjYW5jZWxfY29tbWl0dGVkAAAAAwAAAAAAAAAGbGVuZGVyAAAAAAATAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAAAAAApjb21taXRtZW50AAAAAAPuAAAAIAAAAAEAAAPpAAAACwAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAARxSZXR1cm5zIGEgdmVjdG9yIGNvbnRhaW5pbmcgYWxsIGV4aXN0aW5nIHJvbGVzLgpEZWZhdWx0cyB0byBlbXB0eSB2ZWN0b3IgaWYgbm8gcm9sZXMgZXhpc3QuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KCiMgTm90ZXMKClRoaXMgZnVuY3Rpb24gcmV0dXJucyBhbGwgcm9sZXMgdGhhdCBjdXJyZW50bHkgaGF2ZSBhdCBsZWFzdCBvbmUgbWVtYmVyLgpUaGUgbWF4aW11bSBudW1iZXIgb2Ygcm9sZXMgaXMgbGltaXRlZCBieSBbYE1BWF9ST0xFU2BdLgAAABJnZXRfZXhpc3Rpbmdfcm9sZXMAAAAAAAAAAAABAAAD6gAAABE=", "AAAAAAAABABJbml0aWF0ZXMgdGhlIGFkbWluIHJvbGUgdHJhbnNmZXIuCkFkbWluIHByaXZpbGVnZXMgZm9yIHRoZSBjdXJyZW50IGFkbWluIGFyZSBub3QgcmV2b2tlZCB1bnRpbCB0aGUKcmVjaXBpZW50IGFjY2VwdHMgdGhlIHRyYW5zZmVyLgpPdmVycmlkZXMgdGhlIHByZXZpb3VzIHBlbmRpbmcgdHJhbnNmZXIgaWYgdGhlcmUgaXMgb25lLgoKIyBBcmd1bWVudHMKCiogYGVgIC0gQWNjZXNzIHRvIFNvcm9iYW4gZW52aXJvbm1lbnQuCiogYG5ld19hZG1pbmAgLSBUaGUgYWNjb3VudCB0byB0cmFuc2ZlciB0aGUgYWRtaW4gcHJpdmlsZWdlcyB0by4KKiBgbGl2ZV91bnRpbF9sZWRnZXJgIC0gVGhlIGxlZGdlciBudW1iZXIgYXQgd2hpY2ggdGhlIHBlbmRpbmcgdHJhbnNmZXIKZXhwaXJlcy4gSWYgYGxpdmVfdW50aWxfbGVkZ2VyYCBpcyBgMGAsIHRoZSBwZW5kaW5nIHRyYW5zZmVyIGlzCmNhbmNlbGxlZC4gYGxpdmVfdW50aWxfbGVkZ2VyYCBhcmd1bWVudCBpcyBpbXBsaWNpdGx5IGJvdW5kZWQgYnkgdGhlCm1heGltdW0gYWxsb3dlZCBUVEwgZXh0ZW5zaW9uIGZvciBhIHRlbXBvcmFyeSBzdG9yYWdlIGVudHJ5IGFuZApzcGVjaWZ5aW5nIGEgaGlnaGVyIHZhbHVlIHdpbGwgY2F1c2UgdGhlIGNvZGUgdG8gcGFuaWMuCgojIEVycm9ycwoKKiBbYGNyYXRlOjpyb2xlX3RyYW5zZmVyOjpSb2xlVHJhbnNmZXJFcnJvcjo6Tm9QZW5kaW5nVHJhbnNmZXJgXSAtIElmCnRyeWluZyB0byBjYW5jZWwgYSB0cmFuc2ZlciB0aGF0IGRvZXNuJ3QgZXhpc3QuCiogW2BjcmF0ZTo6cm9sZV90cmFuc2Zlcjo6Um9sZVRyYW5zZmVyRXJyb3I6OkludmFsaWRMaXZlVW50aWxMZWRnZXJgXSAtCklmIHRoZSBzcGVjaWZpZWQgbGVkZ2VyIGlzIGluIHRoZSBwYXN0LgoqIFtgY3JhdGU6OnJvbGVfdHJhbnNmZXI6OlJvbGVUcmFuc2ZlckVycm9yOjpJbnZhbGlkUGVuZGluZ0FjY291bnRgXSAtCklmIHRoZSBzcGVjaWZpZWQgcGVuZGluZyBhY2NvdW50IGlzIG5vdCB0aGUgc2FtZSBhcyB0aGUgcHJvdmlkZWQgYG5ld2AKYWRkcmVzcy4KAAAAE3RyYW5zZmVyX2FkbWluX3JvbGUAAAAAAgAAAAAAAAAJbmV3X2FkbWluAAAAAAAAEwAAAAAAAAARbGl2ZV91bnRpbF9sZWRnZXIAAAAAAAAEAAAAAA==", "AAAAAAAAAYVDb21wbGV0ZXMgdGhlIDItc3RlcCBhZG1pbiB0cmFuc2Zlci4KCiMgQXJndW1lbnRzCgoqIGBlYCAtIEFjY2VzcyB0byBTb3JvYmFuIGVudmlyb25tZW50LgoKIyBFdmVudHMKCiogdG9waWNzIC0gYFsiYWRtaW5fdHJhbnNmZXJfY29tcGxldGVkIiwgbmV3X2FkbWluOiBBZGRyZXNzXWAKKiBkYXRhIC0gYFtwcmV2aW91c19hZG1pbjogQWRkcmVzc11gCgojIEVycm9ycwoKKiBbYGNyYXRlOjpyb2xlX3RyYW5zZmVyOjpSb2xlVHJhbnNmZXJFcnJvcjo6Tm9QZW5kaW5nVHJhbnNmZXJgXSAtIElmCnRoZXJlIGlzIG5vIHBlbmRpbmcgdHJhbnNmZXIgdG8gYWNjZXB0LgoqIFtgQWNjZXNzQ29udHJvbEVycm9yOjpBZG1pbk5vdFNldGBdIC0gSWYgYWRtaW4gYWNjb3VudCBpcyBub3Qgc2V0LgAAAAAAABVhY2NlcHRfYWRtaW5fdHJhbnNmZXIAAAAAAAAAAAAAAA==", "AAAAAAAAAMhSZXR1cm5zIHRoZSB0b3RhbCBudW1iZXIgb2YgYWNjb3VudHMgdGhhdCBoYXZlIHRoZSBzcGVjaWZpZWQgcm9sZS4KSWYgdGhlIHJvbGUgZG9lcyBub3QgZXhpc3QsIHJldHVybnMgMC4KCiMgQXJndW1lbnRzCgoqIGBlYCAtIEFjY2VzcyB0byBTb3JvYmFuIGVudmlyb25tZW50LgoqIGByb2xlYCAtIFRoZSByb2xlIHRvIGdldCB0aGUgY291bnQgZm9yLgAAABVnZXRfcm9sZV9tZW1iZXJfY291bnQAAAAAAAABAAAAAAAAAARyb2xlAAAAEQAAAAEAAAAE", "AAAABAAAAAAAAAAAAAAAEVJvbGVUcmFuc2ZlckVycm9yAAAAAAAABAAAAAAAAAARTm9QZW5kaW5nVHJhbnNmZXIAAAAAAAiYAAAAAAAAABZJbnZhbGlkTGl2ZVVudGlsTGVkZ2VyAAAAAAiZAAAAAAAAABVJbnZhbGlkUGVuZGluZ0FjY291bnQAAAAAAAiaAAAAAAAAAA9UcmFuc2ZlckV4cGlyZWQAAAAImw==", "AAAABQAAACVFdmVudCBlbWl0dGVkIHdoZW4gYSByb2xlIGlzIGdyYW50ZWQuAAAAAAAAAAAAAAtSb2xlR3JhbnRlZAAAAAABAAAADHJvbGVfZ3JhbnRlZAAAAAMAAAAAAAAABHJvbGUAAAARAAAAAQAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAAAAAAI=", "AAAABQAAACVFdmVudCBlbWl0dGVkIHdoZW4gYSByb2xlIGlzIHJldm9rZWQuAAAAAAAAAAAAAAtSb2xlUmV2b2tlZAAAAAABAAAADHJvbGVfcmV2b2tlZAAAAAMAAAAAAAAABHJvbGUAAAARAAAAAQAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAAAAAAI=", "AAAABQAAAC9FdmVudCBlbWl0dGVkIHdoZW4gdGhlIGFkbWluIHJvbGUgaXMgcmVub3VuY2VkLgAAAAAAAAAADkFkbWluUmVub3VuY2VkAAAAAAABAAAAD2FkbWluX3Jlbm91bmNlZAAAAAABAAAAAAAAAAVhZG1pbgAAAAAAABMAAAABAAAAAg==", "AAAABQAAACtFdmVudCBlbWl0dGVkIHdoZW4gYSByb2xlIGFkbWluIGlzIGNoYW5nZWQuAAAAAAAAAAAQUm9sZUFkbWluQ2hhbmdlZAAAAAEAAAAScm9sZV9hZG1pbl9jaGFuZ2VkAAAAAAADAAAAAAAAAARyb2xlAAAAEQAAAAEAAAAAAAAAE3ByZXZpb3VzX2FkbWluX3JvbGUAAAAAEQAAAAAAAAAAAAAADm5ld19hZG1pbl9yb2xlAAAAAAARAAAAAAAAAAI=", "AAAABAAAAAAAAAAAAAAAEkFjY2Vzc0NvbnRyb2xFcnJvcgAAAAAACwAAAAAAAAAMVW5hdXRob3JpemVkAAAH0AAAAAAAAAALQWRtaW5Ob3RTZXQAAAAH0QAAAAAAAAAQSW5kZXhPdXRPZkJvdW5kcwAAB9IAAAAAAAAAEUFkbWluUm9sZU5vdEZvdW5kAAAAAAAH0wAAAAAAAAASUm9sZUNvdW50SXNOb3RaZXJvAAAAAAfUAAAAAAAAAAxSb2xlTm90Rm91bmQAAAfVAAAAAAAAAA9BZG1pbkFscmVhZHlTZXQAAAAH1gAAAAAAAAALUm9sZU5vdEhlbGQAAAAH1wAAAAAAAAALUm9sZUlzRW1wdHkAAAAH2AAAAAAAAAASVHJhbnNmZXJJblByb2dyZXNzAAAAAAfZAAAAAAAAABBNYXhSb2xlc0V4Y2VlZGVkAAAH2g==", "AAAABQAAADJFdmVudCBlbWl0dGVkIHdoZW4gYW4gYWRtaW4gdHJhbnNmZXIgaXMgY29tcGxldGVkLgAAAAAAAAAAABZBZG1pblRyYW5zZmVyQ29tcGxldGVkAAAAAAABAAAAGGFkbWluX3RyYW5zZmVyX2NvbXBsZXRlZAAAAAIAAAAAAAAACW5ld19hZG1pbgAAAAAAABMAAAABAAAAAAAAAA5wcmV2aW91c19hZG1pbgAAAAAAEwAAAAAAAAAC", "AAAABQAAADJFdmVudCBlbWl0dGVkIHdoZW4gYW4gYWRtaW4gdHJhbnNmZXIgaXMgaW5pdGlhdGVkLgAAAAAAAAAAABZBZG1pblRyYW5zZmVySW5pdGlhdGVkAAAAAAABAAAAGGFkbWluX3RyYW5zZmVyX2luaXRpYXRlZAAAAAMAAAAAAAAADWN1cnJlbnRfYWRtaW4AAAAAAAATAAAAAQAAAAAAAAAJbmV3X2FkbWluAAAAAAAAEwAAAAAAAAAAAAAAEWxpdmVfdW50aWxfbGVkZ2VyAAAAAAAABAAAAAAAAAAC", "AAAABQAAACpFdmVudCBlbWl0dGVkIHdoZW4gdGhlIGNvbnRyYWN0IGlzIHBhdXNlZC4AAAAAAAAAAAAGUGF1c2VkAAAAAAABAAAABnBhdXNlZAAAAAAAAAAAAAI=", "AAAABQAAACxFdmVudCBlbWl0dGVkIHdoZW4gdGhlIGNvbnRyYWN0IGlzIHVucGF1c2VkLgAAAAAAAAAIVW5wYXVzZWQAAAABAAAACHVucGF1c2VkAAAAAAAAAAI=", "AAAABAAAAAAAAAAAAAAADVBhdXNhYmxlRXJyb3IAAAAAAAACAAAANFRoZSBvcGVyYXRpb24gZmFpbGVkIGJlY2F1c2UgdGhlIGNvbnRyYWN0IGlzIHBhdXNlZC4AAAANRW5mb3JjZWRQYXVzZQAAAAAAA+gAAAA4VGhlIG9wZXJhdGlvbiBmYWlsZWQgYmVjYXVzZSB0aGUgY29udHJhY3QgaXMgbm90IHBhdXNlZC4AAAANRXhwZWN0ZWRQYXVzZQAAAAAAA+k="]),
      options
    );
  }

   static deploy<T = Client>(args: { admin: string | Address; guardian: string | Address; setup: VaultSetup }, options: MethodOptions & Omit<ContractClientOptions, 'contractId'> & { salt?: Uint8Array; address?: string; } & ({ wasmHash: Uint8Array | string; format?: "hex" | "base64"; externalRef?: never; } | { externalRef: ExternalExecutableRef; wasmHash?: never; format?: never; })): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(args, options);
  }
  public readonly fromJson = {
    cap : this.txFromJson<bigint>,  pause : this.txFromJson<void>,  value : this.txFromJson<Result<bigint, Error>>,  claims : this.txFromJson<bigint>,  config : this.txFromJson<VaultConfig>,  paused : this.txFromJson<boolean>,  queued : this.txFromJson<Queued | null>,  shares : this.txFromJson<bigint>,  account : this.txFromJson<Account>,  collect : this.txFromJson<Result<bigint, Error>>,  deposit : this.txFromJson<Result<bigint, Error>>,  set_cap : this.txFromJson<Result<null, Error>>,  unpause : this.txFromJson<void>,  has_role : this.txFromJson<number | null>,  position : this.txFromJson<Position | null>,  withdraw : this.txFromJson<Result<bigint, Error>>,  emissions : this.txFromJson<[bigint, bigint]>,  get_admin : this.txFromJson<string | null>,  claim_blnd : this.txFromJson<Result<bigint, Error>>,  grant_role : this.txFromJson<void>,  queue_offer : this.txFromJson<Result<null, Error>>,  revoke_role : this.txFromJson<void>,  take_claims : this.txFromJson<Result<bigint, Error>>,  cancel_queued : this.txFromJson<Result<null, Error>>,  commit_queued : this.txFromJson<Result<Uint8Array, Error>>,  renounce_role : this.txFromJson<void>,  get_role_admin : this.txFromJson<string | null>,  redeem_matured : this.txFromJson<Result<bigint, Error>>,  renounce_admin : this.txFromJson<void>,  set_role_admin : this.txFromJson<void>,  claim_emissions : this.txFromJson<bigint>,  get_role_member : this.txFromJson<string>,  cancel_committed : this.txFromJson<Result<bigint, Error>>,  get_existing_roles : this.txFromJson<Array<string>>,  transfer_admin_role : this.txFromJson<void>,  accept_admin_transfer : this.txFromJson<void>,  get_role_member_count : this.txFromJson<number>
  };

  /** @deprecated Use fromJson instead. */
  public readonly fromJSON = this.fromJson;

  /**
   * Parse a raw contract event (topics + data) into a typed {@link ContractEvent}.
   */
  parseEvent(topics: xdr.ScVal[] | string[], data: xdr.ScVal | string): ContractEvent | undefined {
    return this.spec.parseEvent(topics, data) as ContractEvent | undefined;
  }
  /**
   * Build a topics filter row for the "CapSet" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  capSetEventFilter(): string[] {
    return this.spec.eventTopicFilter("CapSet");
  }
  /**
   * Build a topics filter row for the "BlndPaid" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  blndPaidEventFilter(topicValues?: { lender?: string | Address }): string[] {
    return this.spec.eventTopicFilter("BlndPaid", topicValues);
  }
  /**
   * Build a topics filter row for the "Redeemed" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  redeemedEventFilter(topicValues?: { lender?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Redeemed", topicValues);
  }
  /**
   * Build a topics filter row for the "Collected" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  collectedEventFilter(topicValues?: { lender?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Collected", topicValues);
  }
  /**
   * Build a topics filter row for the "Deposited" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  depositedEventFilter(topicValues?: { lender?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Deposited", topicValues);
  }
  /**
   * Build a topics filter row for the "Withdrawn" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  withdrawnEventFilter(topicValues?: { lender?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Withdrawn", topicValues);
  }
  /**
   * Build a topics filter row for the "ClaimsTaken" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  claimsTakenEventFilter(topicValues?: { lender?: string | Address }): string[] {
    return this.spec.eventTopicFilter("ClaimsTaken", topicValues);
  }
  /**
   * Build a topics filter row for the "OfferQueued" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  offerQueuedEventFilter(topicValues?: { lender?: string | Address }): string[] {
    return this.spec.eventTopicFilter("OfferQueued", topicValues);
  }
  /**
   * Build a topics filter row for the "OfferCommitted" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  offerCommittedEventFilter(topicValues?: { lender?: string | Address }): string[] {
    return this.spec.eventTopicFilter("OfferCommitted", topicValues);
  }
  /**
   * Build a topics filter row for the "QueueCancelled" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  queueCancelledEventFilter(topicValues?: { lender?: string | Address }): string[] {
    return this.spec.eventTopicFilter("QueueCancelled", topicValues);
  }
  /**
   * Build a topics filter row for the "EmissionsClaimed" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  emissionsClaimedEventFilter(): string[] {
    return this.spec.eventTopicFilter("EmissionsClaimed");
  }
  /**
   * Build a topics filter row for the "RoleGranted" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  roleGrantedEventFilter(topicValues?: { role?: string; account?: string | Address }): string[] {
    return this.spec.eventTopicFilter("RoleGranted", topicValues);
  }
  /**
   * Build a topics filter row for the "RoleRevoked" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  roleRevokedEventFilter(topicValues?: { role?: string; account?: string | Address }): string[] {
    return this.spec.eventTopicFilter("RoleRevoked", topicValues);
  }
  /**
   * Build a topics filter row for the "AdminRenounced" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  adminRenouncedEventFilter(topicValues?: { admin?: string | Address }): string[] {
    return this.spec.eventTopicFilter("AdminRenounced", topicValues);
  }
  /**
   * Build a topics filter row for the "RoleAdminChanged" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  roleAdminChangedEventFilter(topicValues?: { role?: string }): string[] {
    return this.spec.eventTopicFilter("RoleAdminChanged", topicValues);
  }
  /**
   * Build a topics filter row for the "AdminTransferCompleted" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  adminTransferCompletedEventFilter(topicValues?: { new_admin?: string | Address }): string[] {
    return this.spec.eventTopicFilter("AdminTransferCompleted", topicValues);
  }
  /**
   * Build a topics filter row for the "AdminTransferInitiated" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  adminTransferInitiatedEventFilter(topicValues?: { current_admin?: string | Address }): string[] {
    return this.spec.eventTopicFilter("AdminTransferInitiated", topicValues);
  }
  /**
   * Build a topics filter row for the "Paused" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  pausedEventFilter(): string[] {
    return this.spec.eventTopicFilter("Paused");
  }
  /**
   * Build a topics filter row for the "Unpaused" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  unpausedEventFilter(): string[] {
    return this.spec.eventTopicFilter("Unpaused");
  }
}