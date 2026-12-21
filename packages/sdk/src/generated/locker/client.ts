import {Sale, Error, Purchase, Health, Series, Backing, Obligation, SalePrice, SeriesParams, ContractEvent} from './types.js';
import {Result, Spec, AssembledTransaction, Client as ContractClient, ClientOptions as ContractClientOptions, MethodOptions, ExternalExecutableRef} from '@stellar/stellar-sdk/contract';
import {Address, xdr} from '@stellar/stellar-sdk';

export interface Client {
  /**
   * Returns a payment waiting for an owner who could not receive it.
   */
  held(args: { token: string | Address; owner: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
  /**
   * Returns an open sale.
   */
  sale(args: { series_id: number; sale_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<Sale, Error>>>;
  /**
   * Buys up to `max_amount` of a sale's collateral at its current price, if at most `max_price`.
   */
  take(args: { series_id: number; sale_id: number; buyer: string | Address; max_amount: bigint; max_price: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<Purchase, Error>>>;
  /**
   * Pays down a borrower's debt until the repurchase window ends. Returns collateral at zero.
   */
  repay(args: { series_id: number; borrower: string | Address; payer: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  backed(args: { token: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
  /**
   * Returns a borrower's collateral value and the maintenance margin it must cover.
   */
  health(args: { series_id: number; borrower: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<Health, Error>>>;
  /**
   * Burns claim tokens for USDC after the window: at par, or every holder's equal share of a shortfall.
   */
  redeem(args: { series_id: number; holder: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Returns a series and its totals.
   */
  series(args: { series_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<Series, Error>>>;
  auction(options?: MethodOptions): Promise<AssembledTransaction<string>>;
  /**
   * Returns the collateral recorded in a token and what the locker holds of it.
   */
  backing(args: { token: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Backing>>;
  /**
   * Returns the liquidation penalties held for a token.
   */
  reserve(args: { token: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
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
   * Returns the admin account.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   */
  get_admin(options?: MethodOptions): Promise<AssembledTransaction<string | null>>;
  /**
   * Closes a sale whose collateral the issuer has taken back in full. Anyone may call.
   */
  write_off(args: { series_id: number; sale_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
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
  mint_claim(args: { series_id: number; to: string | Address; principal: bigint; face: bigint }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Returns what a borrower owes and has locked in a series.
   */
  obligation(args: { series_id: number; borrower: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<Obligation, Error>>>;
  /**
   * Returns a sale's price now and whether it must be restarted.
   */
  sale_price(args: { series_id: number; sale_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<SalePrice, Error>>>;
  open_series(args: { series_id: number; params: SeriesParams }, options?: MethodOptions): Promise<AssembledTransaction<string>>;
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
   * Returns the sale breaker level.
   */
  sale_breaker(options?: MethodOptions): Promise<AssembledTransaction<number>>;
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
   * Collects a payment the owner could not receive when it was made. Owner only.
   */
  withdraw_held(args: { token: string | Address; owner: string | Address; to: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Adds collateral to a borrower's open debt. Anyone may pay it in.
   */
  add_collateral(args: { series_id: number; borrower: string | Address; from: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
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
  lock_collateral(args: { token: string | Address; from: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  open_obligation(args: { series_id: number; borrower: string | Address; principal: bigint; debt: bigint; collateral: bigint }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Stops sales: 0 nothing, 1 starts, 2 also restarts, 3 also purchases. Guardian only.
   */
  set_sale_breaker(args: { level: number; caller: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Sends liquidation penalties to a treasury address. Admin only.
   */
  withdraw_reserve(args: { token: string | Address; to: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Sells a borrower's collateral when margin fails or the window ends unpaid. Anyone may call.
   */
  start_liquidation(args: { series_id: number; borrower: string | Address; starter: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<number, Error>>>;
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
  release_collateral(args: { token: string | Address; to: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Starts a sale's price again from a fresh guarded price once it has run out. Anyone may call.
   */
  restart_liquidation(args: { series_id: number; sale_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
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
   * Takes out collateral above the initial margin until the window ends. Borrower only.
   */
  withdraw_collateral(args: { series_id: number; borrower: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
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
      new Spec(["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", "AAAABQAAAAAAAAAAAAAAC1BheW1lbnRIZWxkAAAAAAEAAAAMcGF5bWVudF9oZWxkAAAAAwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAQAAAAAAAAAFb3duZXIAAAAAAAATAAAAAQAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAAC1NhbGVTdGFydGVkAAAAAAEAAAAMc2FsZV9zdGFydGVkAAAACAAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAEAAAAAAAAACGJvcnJvd2VyAAAAEwAAAAEAAAAAAAAAB3NhbGVfaWQAAAAABAAAAAAAAAAAAAAAB3N0YXJ0ZXIAAAAAEwAAAAAAAAAAAAAABGRlYnQAAAALAAAAAAAAAAAAAAAGdGFyZ2V0AAAAAAALAAAAAAAAAAAAAAADbG90AAAAAAsAAAAAAAAAAAAAAAN0b3AAAAAACwAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAADFNlcmllc09wZW5lZAAAAAEAAAANc2VyaWVzX29wZW5lZAAAAAAAAAMAAAAAAAAACXNlcmllc19pZAAAAAAAAAQAAAABAAAAAAAAAAtjbGFpbV90b2tlbgAAAAATAAAAAAAAAAAAAAAGcGFyYW1zAAAAAAfQAAAADFNlcmllc1BhcmFtcwAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAADVNhbGVSZXN0YXJ0ZWQAAAAAAAABAAAADnNhbGVfcmVzdGFydGVkAAAAAAADAAAAAAAAAAlzZXJpZXNfaWQAAAAAAAAEAAAAAQAAAAAAAAAHc2FsZV9pZAAAAAAEAAAAAAAAAAAAAAADdG9wAAAAAAsAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAADlNhbGVCcmVha2VyU2V0AAAAAAABAAAAEHNhbGVfYnJlYWtlcl9zZXQAAAABAAAAAAAAAAVsZXZlbAAAAAAAAAQAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAAD0NvbGxhdGVyYWxBZGRlZAAAAAABAAAAEGNvbGxhdGVyYWxfYWRkZWQAAAAEAAAAAAAAAAlzZXJpZXNfaWQAAAAAAAAEAAAAAQAAAAAAAAAIYm9ycm93ZXIAAAATAAAAAQAAAAAAAAAEZnJvbQAAABMAAAAAAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAAEE9ibGlnYXRpb25PcGVuZWQAAAABAAAAEW9ibGlnYXRpb25fb3BlbmVkAAAAAAAABAAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAEAAAAAAAAACGJvcnJvd2VyAAAAEwAAAAEAAAAAAAAABGRlYnQAAAALAAAAAAAAAAAAAAAKY29sbGF0ZXJhbAAAAAAACwAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAAEFJlc2VydmVXaXRoZHJhd24AAAABAAAAEXJlc2VydmVfd2l0aGRyYXduAAAAAAAAAwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAQAAAAAAAAACdG8AAAAAABMAAAAAAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAAE0NvbGxhdGVyYWxXaXRoZHJhd24AAAAAAQAAABRjb2xsYXRlcmFsX3dpdGhkcmF3bgAAAAMAAAAAAAAACXNlcmllc19pZAAAAAAAAAQAAAABAAAAAAAAAAhib3Jyb3dlcgAAABMAAAABAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAAFEhlbGRQYXltZW50V2l0aGRyYXduAAAAAQAAABZoZWxkX3BheW1lbnRfd2l0aGRyYXduAAAAAAAEAAAAAAAAAAV0b2tlbgAAAAAAABMAAAABAAAAAAAAAAVvd25lcgAAAAAAABMAAAABAAAAAAAAAAJ0bwAAAAAAEwAAAAAAAAAAAAAABmFtb3VudAAAAAAACwAAAAAAAAAC", "AAAAAQAAAAAAAAAAAAAAB0JhY2tpbmcAAAAAAgAAAAAAAAAHYmFsYW5jZQAAAAALAAAAAAAAAAhyZWNvcmRlZAAAAAs=", "AAAAAAAAAEBSZXR1cm5zIGEgcGF5bWVudCB3YWl0aW5nIGZvciBhbiBvd25lciB3aG8gY291bGQgbm90IHJlY2VpdmUgaXQuAAAABGhlbGQAAAACAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAAAAAABW93bmVyAAAAAAAAEwAAAAEAAAAL", "AAAAAAAAABVSZXR1cm5zIGFuIG9wZW4gc2FsZS4AAAAAAAAEc2FsZQAAAAIAAAAAAAAACXNlcmllc19pZAAAAAAAAAQAAAAAAAAAB3NhbGVfaWQAAAAABAAAAAEAAAPpAAAH0AAAAARTYWxlAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAFxCdXlzIHVwIHRvIGBtYXhfYW1vdW50YCBvZiBhIHNhbGUncyBjb2xsYXRlcmFsIGF0IGl0cyBjdXJyZW50IHByaWNlLCBpZiBhdCBtb3N0IGBtYXhfcHJpY2VgLgAAAAR0YWtlAAAABQAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAAAAAAHc2FsZV9pZAAAAAAEAAAAAAAAAAVidXllcgAAAAAAABMAAAAAAAAACm1heF9hbW91bnQAAAAAAAsAAAAAAAAACW1heF9wcmljZQAAAAAAAAsAAAABAAAD6QAAB9AAAAAIUHVyY2hhc2UAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAFlQYXlzIGRvd24gYSBib3Jyb3dlcidzIGRlYnQgdW50aWwgdGhlIHJlcHVyY2hhc2Ugd2luZG93IGVuZHMuIFJldHVybnMgY29sbGF0ZXJhbCBhdCB6ZXJvLgAAAAAAAAVyZXBheQAAAAAAAAQAAAAAAAAACXNlcmllc19pZAAAAAAAAAQAAAAAAAAACGJvcnJvd2VyAAAAEwAAAAAAAAAFcGF5ZXIAAAAAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAABAAAD6QAAAAsAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAAAAAAAGYmFja2VkAAAAAAACAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAAAAAABmFtb3VudAAAAAAACwAAAAEAAAAL", "AAAAAAAAAE9SZXR1cm5zIGEgYm9ycm93ZXIncyBjb2xsYXRlcmFsIHZhbHVlIGFuZCB0aGUgbWFpbnRlbmFuY2UgbWFyZ2luIGl0IG11c3QgY292ZXIuAAAAAAZoZWFsdGgAAAAAAAIAAAAAAAAACXNlcmllc19pZAAAAAAAAAQAAAAAAAAACGJvcnJvd2VyAAAAEwAAAAEAAAPpAAAH0AAAAAZIZWFsdGgAAAAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAGNCdXJucyBjbGFpbSB0b2tlbnMgZm9yIFVTREMgYWZ0ZXIgdGhlIHdpbmRvdzogYXQgcGFyLCBvciBldmVyeSBob2xkZXIncyBlcXVhbCBzaGFyZSBvZiBhIHNob3J0ZmFsbC4AAAAABnJlZGVlbQAAAAAAAwAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAAAAAAGaG9sZGVyAAAAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAABAAAD6QAAAAsAAAfQAAAABUVycm9yAAAA", "AAAAAAAAACBSZXR1cm5zIGEgc2VyaWVzIGFuZCBpdHMgdG90YWxzLgAAAAZzZXJpZXMAAAAAAAEAAAAAAAAACXNlcmllc19pZAAAAAAAAAQAAAABAAAD6QAAB9AAAAAGU2VyaWVzAAAAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAAAAAAAHYXVjdGlvbgAAAAAAAAAAAQAAABM=", "AAAAAAAAAEtSZXR1cm5zIHRoZSBjb2xsYXRlcmFsIHJlY29yZGVkIGluIGEgdG9rZW4gYW5kIHdoYXQgdGhlIGxvY2tlciBob2xkcyBvZiBpdC4AAAAAB2JhY2tpbmcAAAAAAQAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAQAAB9AAAAAHQmFja2luZwA=", "AAAAAAAAADNSZXR1cm5zIHRoZSBsaXF1aWRhdGlvbiBwZW5hbHRpZXMgaGVsZCBmb3IgYSB0b2tlbi4AAAAAB3Jlc2VydmUAAAAAAQAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAQAAAAs=", "AAAAAAAAAXJSZXR1cm5zIGBTb21lKGluZGV4KWAgaWYgdGhlIGFjY291bnQgaGFzIHRoZSBzcGVjaWZpZWQgcm9sZSwKd2hlcmUgYGluZGV4YCBpcyB0aGUgcG9zaXRpb24gb2YgdGhlIGFjY291bnQgZm9yIHRoYXQgcm9sZSwKYW5kIGNhbiBiZSB1c2VkIHRvIHF1ZXJ5IFtgQWNjZXNzQ29udHJvbDo6Z2V0X3JvbGVfbWVtYmVyKClgXS4KUmV0dXJucyBgTm9uZWAgaWYgdGhlIGFjY291bnQgZG9lcyBub3QgaGF2ZSB0aGUgc3BlY2lmaWVkIHJvbGUuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgYWNjb3VudGAgLSBUaGUgYWNjb3VudCB0byBjaGVjay4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byBjaGVjayBmb3IuAAAAAAAIaGFzX3JvbGUAAAACAAAAAAAAAAdhY2NvdW50AAAAABMAAAAAAAAABHJvbGUAAAARAAAAAQAAA+gAAAAE", "AAAAAAAAAE9SZXR1cm5zIHRoZSBhZG1pbiBhY2NvdW50LgoKIyBBcmd1bWVudHMKCiogYGVgIC0gQWNjZXNzIHRvIFNvcm9iYW4gZW52aXJvbm1lbnQuAAAAAAlnZXRfYWRtaW4AAAAAAAAAAAAAAQAAA+gAAAAT", "AAAAAAAAAFJDbG9zZXMgYSBzYWxlIHdob3NlIGNvbGxhdGVyYWwgdGhlIGlzc3VlciBoYXMgdGFrZW4gYmFjayBpbiBmdWxsLiBBbnlvbmUgbWF5IGNhbGwuAAAAAAAJd3JpdGVfb2ZmAAAAAAAAAgAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAAAAAAHc2FsZV9pZAAAAAAEAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAj5HcmFudHMgYSByb2xlIHRvIGFuIGFjY291bnQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgYWNjb3VudGAgLSBUaGUgYWNjb3VudCB0byBncmFudCB0aGUgcm9sZSB0by4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byBncmFudC4KKiBgY2FsbGVyYCAtIFRoZSBhZGRyZXNzIG9mIHRoZSBjYWxsZXIsIG11c3QgYmUgdGhlIGFkbWluIG9yIGhhdmUgdGhlCmBSb2xlQWRtaW5gIGZvciB0aGUgYHJvbGVgLgoKIyBFcnJvcnMKCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlVuYXV0aG9yaXplZGBdIC0gSWYgdGhlIGNhbGxlciBkb2VzIG5vdCBoYXZlCmVub3VnaCBwcml2aWxlZ2VzLgoqIFtgQWNjZXNzQ29udHJvbEVycm9yOjpNYXhSb2xlc0V4Y2VlZGVkYF0gLSBJZiBhZGRpbmcgYSBuZXcgcm9sZSB3b3VsZApleGNlZWQgdGhlIG1heGltdW0gYWxsb3dlZCBudW1iZXIgb2Ygcm9sZXMuCgojIEV2ZW50cwoKKiB0b3BpY3MgLSBgWyJyb2xlX2dyYW50ZWQiLCByb2xlOiBTeW1ib2wsIGFjY291bnQ6IEFkZHJlc3NdYAoqIGRhdGEgLSBgW2NhbGxlcjogQWRkcmVzc11gAAAAAAAKZ3JhbnRfcm9sZQAAAAAAAwAAAAAAAAAHYWNjb3VudAAAAAATAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAA==", "AAAAAAAAAAAAAAAKbWludF9jbGFpbQAAAAAABAAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAAAAAACdG8AAAAAABMAAAAAAAAACXByaW5jaXBhbAAAAAAAAAsAAAAAAAAABGZhY2UAAAALAAAAAA==", "AAAAAAAAADhSZXR1cm5zIHdoYXQgYSBib3Jyb3dlciBvd2VzIGFuZCBoYXMgbG9ja2VkIGluIGEgc2VyaWVzLgAAAApvYmxpZ2F0aW9uAAAAAAACAAAAAAAAAAlzZXJpZXNfaWQAAAAAAAAEAAAAAAAAAAhib3Jyb3dlcgAAABMAAAABAAAD6QAAB9AAAAAKT2JsaWdhdGlvbgAAAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAADxSZXR1cm5zIGEgc2FsZSdzIHByaWNlIG5vdyBhbmQgd2hldGhlciBpdCBtdXN0IGJlIHJlc3RhcnRlZC4AAAAKc2FsZV9wcmljZQAAAAAAAgAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAAAAAAHc2FsZV9pZAAAAAAEAAAAAQAAA+kAAAfQAAAACVNhbGVQcmljZQAAAAAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAAAAAAALb3Blbl9zZXJpZXMAAAAAAgAAAAAAAAAJc2VyaWVzX2lkAAAAAAAABAAAAAAAAAAGcGFyYW1zAAAAAAfQAAAADFNlcmllc1BhcmFtcwAAAAEAAAAT", "AAAAAAAAArdSZXZva2VzIGEgcm9sZSBmcm9tIGFuIGFjY291bnQuClRvIHJldm9rZSB0aGUgY2FsbGVyJ3Mgb3duIHJvbGUsIHVzZQpbYEFjY2Vzc0NvbnRyb2w6OnJlbm91bmNlX3JvbGUoKWBdIGluc3RlYWQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgYWNjb3VudGAgLSBUaGUgYWNjb3VudCB0byByZXZva2UgdGhlIHJvbGUgZnJvbS4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byByZXZva2UuCiogYGNhbGxlcmAgLSBUaGUgYWRkcmVzcyBvZiB0aGUgY2FsbGVyLCBtdXN0IGJlIHRoZSBhZG1pbiBvciBoYXMgdGhlCmBSb2xlQWRtaW5gIGZvciB0aGUgYHJvbGVgLgoKIyBFcnJvcnMKCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlVuYXV0aG9yaXplZGBdIC0gSWYgdGhlIGBjYWxsZXJgIGRvZXMgbm90IGhhdmUKZW5vdWdoIHByaXZpbGVnZXMuCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlJvbGVOb3RIZWxkYF0gLSBJZiB0aGUgYGFjY291bnRgIGRvZXNuJ3QgaGF2ZQp0aGUgcm9sZS4KKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6Um9sZUlzRW1wdHlgXSAtIElmIHRoZSByb2xlIGhhcyBubyBtZW1iZXJzLgoKIyBFdmVudHMKCiogdG9waWNzIC0gYFsicm9sZV9yZXZva2VkIiwgcm9sZTogU3ltYm9sLCBhY2NvdW50OiBBZGRyZXNzXWAKKiBkYXRhIC0gYFtjYWxsZXI6IEFkZHJlc3NdYAAAAAALcmV2b2tlX3JvbGUAAAAAAwAAAAAAAAAHYWNjb3VudAAAAAATAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAA==", "AAAAAAAAAB9SZXR1cm5zIHRoZSBzYWxlIGJyZWFrZXIgbGV2ZWwuAAAAAAxzYWxlX2JyZWFrZXIAAAAAAAAAAQAAAAQ=", "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAQAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAIZ3VhcmRpYW4AAAATAAAAAAAAAAdhdWN0aW9uAAAAABMAAAAAAAAACmNsYWltX3dhc20AAAAAA+4AAAAgAAAAAA==", "AAAAAAAAAhZBbGxvd3MgYW4gYWNjb3VudCB0byByZW5vdW5jZSBhIHJvbGUgYXNzaWduZWQgdG8gaXRzZWxmLgpVc2VycyBjYW4gb25seSByZW5vdW5jZSByb2xlcyBmb3IgdGhlaXIgb3duIGFjY291bnQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byByZW5vdW5jZS4KKiBgY2FsbGVyYCAtIFRoZSBhZGRyZXNzIG9mIHRoZSBjYWxsZXIsIG11c3QgYmUgdGhlIGFjY291bnQgdGhhdCBoYXMgdGhlCnJvbGUuCgojIEVycm9ycwoKKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6Um9sZU5vdEhlbGRgXSAtIElmIHRoZSBgY2FsbGVyYCBkb2Vzbid0IGhhdmUgdGhlCnJvbGUuCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlJvbGVJc0VtcHR5YF0gLSBJZiB0aGUgcm9sZSBoYXMgbm8gbWVtYmVycy4KCiMgRXZlbnRzCgoqIHRvcGljcyAtIGBbInJvbGVfcmV2b2tlZCIsIHJvbGU6IFN5bWJvbCwgYWNjb3VudDogQWRkcmVzc11gCiogZGF0YSAtIGBbY2FsbGVyOiBBZGRyZXNzXWAAAAAAAA1yZW5vdW5jZV9yb2xlAAAAAAAAAgAAAAAAAAAEcm9sZQAAABEAAAAAAAAABmNhbGxlcgAAAAAAEwAAAAA=", "AAAAAAAAAExDb2xsZWN0cyBhIHBheW1lbnQgdGhlIG93bmVyIGNvdWxkIG5vdCByZWNlaXZlIHdoZW4gaXQgd2FzIG1hZGUuIE93bmVyIG9ubHkuAAAADXdpdGhkcmF3X2hlbGQAAAAAAAADAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAAAAAABW93bmVyAAAAAAAAEwAAAAAAAAACdG8AAAAAABMAAAABAAAD6QAAAAsAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAEBBZGRzIGNvbGxhdGVyYWwgdG8gYSBib3Jyb3dlcidzIG9wZW4gZGVidC4gQW55b25lIG1heSBwYXkgaXQgaW4uAAAADmFkZF9jb2xsYXRlcmFsAAAAAAAEAAAAAAAAAAlzZXJpZXNfaWQAAAAAAAAEAAAAAAAAAAhib3Jyb3dlcgAAABMAAAAAAAAABGZyb20AAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAMVSZXR1cm5zIHRoZSBhZG1pbiByb2xlIGZvciBhIHNwZWNpZmljIHJvbGUuCklmIG5vIGFkbWluIHJvbGUgaXMgZXhwbGljaXRseSBzZXQsIHJldHVybnMgYE5vbmVgLgoKIyBBcmd1bWVudHMKCiogYGVgIC0gQWNjZXNzIHRvIFNvcm9iYW4gZW52aXJvbm1lbnQuCiogYHJvbGVgIC0gVGhlIHJvbGUgdG8gcXVlcnkgdGhlIGFkbWluIHJvbGUgZm9yLgAAAAAAAA5nZXRfcm9sZV9hZG1pbgAAAAAAAQAAAAAAAAAEcm9sZQAAABEAAAABAAAD6AAAABE=", "AAAAAAAAAfZBbGxvd3MgdGhlIGN1cnJlbnQgYWRtaW4gdG8gcmVub3VuY2UgdGhlaXIgcm9sZSwgbWFraW5nIHRoZSBjb250cmFjdApwZXJtYW5lbnRseSBhZG1pbi1sZXNzLiBUaGlzIGlzIHVzZWZ1bCBmb3IgZGVjZW50cmFsaXphdGlvbiBwdXJwb3NlcwpvciB3aGVuIHRoZSBhZG1pbiByb2xlIGlzIG5vIGxvbmdlciBuZWVkZWQuIE9uY2UgdGhlIGFkbWluIGlzCnJlbm91bmNlZCwgaXQgY2Fubm90IGJlIHJlaW5zdGF0ZWQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KCiMgRXJyb3JzCgoqIFtgQWNjZXNzQ29udHJvbEVycm9yOjpBZG1pbk5vdFNldGBdIC0gSWYgbm8gYWRtaW4gYWNjb3VudCBpcyBzZXQuCgojIEV2ZW50cwoKKiB0b3BpY3MgLSBgWyJhZG1pbl9yZW5vdW5jZWQiLCBhZG1pbjogQWRkcmVzc11gCiogZGF0YSAtIGBbXWAKCiMgTm90ZXMKCiogQXV0aG9yaXphdGlvbiBmb3IgdGhlIGN1cnJlbnQgYWRtaW4gaXMgcmVxdWlyZWQuAAAAAAAOcmVub3VuY2VfYWRtaW4AAAAAAAAAAAAA", "AAAAAAAAAb1TZXRzIGBhZG1pbl9yb2xlYCBhcyB0aGUgYWRtaW4gcm9sZSBvZiBgcm9sZWAuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byBzZXQgdGhlIGFkbWluIGZvci4KKiBgYWRtaW5fcm9sZWAgLSBUaGUgbmV3IGFkbWluIHJvbGUuCgojIEV2ZW50cwoKKiB0b3BpY3MgLSBgWyJyb2xlX2FkbWluX2NoYW5nZWQiLCByb2xlOiBTeW1ib2xdYAoqIGRhdGEgLSBgW3ByZXZpb3VzX2FkbWluX3JvbGU6IFN5bWJvbCwgbmV3X2FkbWluX3JvbGU6IFN5bWJvbF1gCgojIEVycm9ycwoKKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6QWRtaW5Ob3RTZXRgXSAtIElmIGFkbWluIGFjY291bnQgaXMgbm90IHNldC4KCiMgTm90ZXMKCiogQXV0aG9yaXphdGlvbiBmb3IgdGhlIGN1cnJlbnQgYWRtaW4gaXMgcmVxdWlyZWQuAAAAAAAADnNldF9yb2xlX2FkbWluAAAAAAACAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAKYWRtaW5fcm9sZQAAAAAAEQAAAAA=", "AAAAAAAAAllSZXR1cm5zIHRoZSBhY2NvdW50IGF0IHRoZSBzcGVjaWZpZWQgaW5kZXggZm9yIGEgZ2l2ZW4gcm9sZS4KCkEgZnVuY3Rpb24gdG8gZ2V0IGFsbCBtZW1iZXJzIG9mIGEgcm9sZSBpcyBub3QgcHJvdmlkZWQgYmVjYXVzZSB0aGF0CndvdWxkIGJlIHVuYm91bmRlZC4gVG8gZW51bWVyYXRlIGFsbCBtZW1iZXJzIG9mIGEgcm9sZSwgdXNlCltgQWNjZXNzQ29udHJvbDo6Z2V0X3JvbGVfbWVtYmVyX2NvdW50KClgXSB0byBnZXQgdGhlIHRvdGFsIG51bWJlciBvZgptZW1iZXJzIGFuZCB0aGVuIHVzZSBbYEFjY2Vzc0NvbnRyb2w6OmdldF9yb2xlX21lbWJlcigpYF0gdG8gcmV0cmlldmUKZWFjaCBtZW1iZXIgb25lIGJ5IG9uZS4KCiMgQXJndW1lbnRzCgoqIGBlYCAtIEFjY2VzcyB0byBTb3JvYmFuIGVudmlyb25tZW50LgoqIGByb2xlYCAtIFRoZSByb2xlIHRvIHF1ZXJ5LgoqIGBpbmRleGAgLSBUaGUgaW5kZXggb2YgdGhlIGFjY291bnQgdG8gcmV0cmlldmUuCgojIEVycm9ycwoKKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6SW5kZXhPdXRPZkJvdW5kc2BdIC0gSWYgdGhlIGluZGV4IGlzIG91dCBvZgpib3VuZHMgZm9yIHRoZSByb2xlJ3MgbWVtYmVyIGxpc3QuAAAAAAAAD2dldF9yb2xlX21lbWJlcgAAAAACAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAFaW5kZXgAAAAAAAAEAAAAAQAAABM=", "AAAAAAAAAAAAAAAPbG9ja19jb2xsYXRlcmFsAAAAAAMAAAAAAAAABXRva2VuAAAAAAAAEwAAAAAAAAAEZnJvbQAAABMAAAAAAAAABmFtb3VudAAAAAAACwAAAAA=", "AAAAAAAAAAAAAAAPb3Blbl9vYmxpZ2F0aW9uAAAAAAUAAAAAAAAACXNlcmllc19pZAAAAAAAAAQAAAAAAAAACGJvcnJvd2VyAAAAEwAAAAAAAAAJcHJpbmNpcGFsAAAAAAAACwAAAAAAAAAEZGVidAAAAAsAAAAAAAAACmNvbGxhdGVyYWwAAAAAAAsAAAAA", "AAAAAAAAAFNTdG9wcyBzYWxlczogMCBub3RoaW5nLCAxIHN0YXJ0cywgMiBhbHNvIHJlc3RhcnRzLCAzIGFsc28gcHVyY2hhc2VzLiBHdWFyZGlhbiBvbmx5LgAAAAAQc2V0X3NhbGVfYnJlYWtlcgAAAAIAAAAAAAAABWxldmVsAAAAAAAABAAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAD5TZW5kcyBsaXF1aWRhdGlvbiBwZW5hbHRpZXMgdG8gYSB0cmVhc3VyeSBhZGRyZXNzLiBBZG1pbiBvbmx5LgAAAAAAEHdpdGhkcmF3X3Jlc2VydmUAAAADAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAAAAAAAnRvAAAAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAFtTZWxscyBhIGJvcnJvd2VyJ3MgY29sbGF0ZXJhbCB3aGVuIG1hcmdpbiBmYWlscyBvciB0aGUgd2luZG93IGVuZHMgdW5wYWlkLiBBbnlvbmUgbWF5IGNhbGwuAAAAABFzdGFydF9saXF1aWRhdGlvbgAAAAAAAAMAAAAAAAAACXNlcmllc19pZAAAAAAAAAQAAAAAAAAACGJvcnJvd2VyAAAAEwAAAAAAAAAHc3RhcnRlcgAAAAATAAAAAQAAA+kAAAAEAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAARxSZXR1cm5zIGEgdmVjdG9yIGNvbnRhaW5pbmcgYWxsIGV4aXN0aW5nIHJvbGVzLgpEZWZhdWx0cyB0byBlbXB0eSB2ZWN0b3IgaWYgbm8gcm9sZXMgZXhpc3QuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KCiMgTm90ZXMKClRoaXMgZnVuY3Rpb24gcmV0dXJucyBhbGwgcm9sZXMgdGhhdCBjdXJyZW50bHkgaGF2ZSBhdCBsZWFzdCBvbmUgbWVtYmVyLgpUaGUgbWF4aW11bSBudW1iZXIgb2Ygcm9sZXMgaXMgbGltaXRlZCBieSBbYE1BWF9ST0xFU2BdLgAAABJnZXRfZXhpc3Rpbmdfcm9sZXMAAAAAAAAAAAABAAAD6gAAABE=", "AAAAAAAAAAAAAAAScmVsZWFzZV9jb2xsYXRlcmFsAAAAAAADAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAAAAAAAnRvAAAAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAA", "AAAAAAAAAFxTdGFydHMgYSBzYWxlJ3MgcHJpY2UgYWdhaW4gZnJvbSBhIGZyZXNoIGd1YXJkZWQgcHJpY2Ugb25jZSBpdCBoYXMgcnVuIG91dC4gQW55b25lIG1heSBjYWxsLgAAABNyZXN0YXJ0X2xpcXVpZGF0aW9uAAAAAAIAAAAAAAAACXNlcmllc19pZAAAAAAAAAQAAAAAAAAAB3NhbGVfaWQAAAAABAAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAABABJbml0aWF0ZXMgdGhlIGFkbWluIHJvbGUgdHJhbnNmZXIuCkFkbWluIHByaXZpbGVnZXMgZm9yIHRoZSBjdXJyZW50IGFkbWluIGFyZSBub3QgcmV2b2tlZCB1bnRpbCB0aGUKcmVjaXBpZW50IGFjY2VwdHMgdGhlIHRyYW5zZmVyLgpPdmVycmlkZXMgdGhlIHByZXZpb3VzIHBlbmRpbmcgdHJhbnNmZXIgaWYgdGhlcmUgaXMgb25lLgoKIyBBcmd1bWVudHMKCiogYGVgIC0gQWNjZXNzIHRvIFNvcm9iYW4gZW52aXJvbm1lbnQuCiogYG5ld19hZG1pbmAgLSBUaGUgYWNjb3VudCB0byB0cmFuc2ZlciB0aGUgYWRtaW4gcHJpdmlsZWdlcyB0by4KKiBgbGl2ZV91bnRpbF9sZWRnZXJgIC0gVGhlIGxlZGdlciBudW1iZXIgYXQgd2hpY2ggdGhlIHBlbmRpbmcgdHJhbnNmZXIKZXhwaXJlcy4gSWYgYGxpdmVfdW50aWxfbGVkZ2VyYCBpcyBgMGAsIHRoZSBwZW5kaW5nIHRyYW5zZmVyIGlzCmNhbmNlbGxlZC4gYGxpdmVfdW50aWxfbGVkZ2VyYCBhcmd1bWVudCBpcyBpbXBsaWNpdGx5IGJvdW5kZWQgYnkgdGhlCm1heGltdW0gYWxsb3dlZCBUVEwgZXh0ZW5zaW9uIGZvciBhIHRlbXBvcmFyeSBzdG9yYWdlIGVudHJ5IGFuZApzcGVjaWZ5aW5nIGEgaGlnaGVyIHZhbHVlIHdpbGwgY2F1c2UgdGhlIGNvZGUgdG8gcGFuaWMuCgojIEVycm9ycwoKKiBbYGNyYXRlOjpyb2xlX3RyYW5zZmVyOjpSb2xlVHJhbnNmZXJFcnJvcjo6Tm9QZW5kaW5nVHJhbnNmZXJgXSAtIElmCnRyeWluZyB0byBjYW5jZWwgYSB0cmFuc2ZlciB0aGF0IGRvZXNuJ3QgZXhpc3QuCiogW2BjcmF0ZTo6cm9sZV90cmFuc2Zlcjo6Um9sZVRyYW5zZmVyRXJyb3I6OkludmFsaWRMaXZlVW50aWxMZWRnZXJgXSAtCklmIHRoZSBzcGVjaWZpZWQgbGVkZ2VyIGlzIGluIHRoZSBwYXN0LgoqIFtgY3JhdGU6OnJvbGVfdHJhbnNmZXI6OlJvbGVUcmFuc2ZlckVycm9yOjpJbnZhbGlkUGVuZGluZ0FjY291bnRgXSAtCklmIHRoZSBzcGVjaWZpZWQgcGVuZGluZyBhY2NvdW50IGlzIG5vdCB0aGUgc2FtZSBhcyB0aGUgcHJvdmlkZWQgYG5ld2AKYWRkcmVzcy4KAAAAE3RyYW5zZmVyX2FkbWluX3JvbGUAAAAAAgAAAAAAAAAJbmV3X2FkbWluAAAAAAAAEwAAAAAAAAARbGl2ZV91bnRpbF9sZWRnZXIAAAAAAAAEAAAAAA==", "AAAAAAAAAFNUYWtlcyBvdXQgY29sbGF0ZXJhbCBhYm92ZSB0aGUgaW5pdGlhbCBtYXJnaW4gdW50aWwgdGhlIHdpbmRvdyBlbmRzLiBCb3Jyb3dlciBvbmx5LgAAAAATd2l0aGRyYXdfY29sbGF0ZXJhbAAAAAADAAAAAAAAAAlzZXJpZXNfaWQAAAAAAAAEAAAAAAAAAAhib3Jyb3dlcgAAABMAAAAAAAAABmFtb3VudAAAAAAACwAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAYVDb21wbGV0ZXMgdGhlIDItc3RlcCBhZG1pbiB0cmFuc2Zlci4KCiMgQXJndW1lbnRzCgoqIGBlYCAtIEFjY2VzcyB0byBTb3JvYmFuIGVudmlyb25tZW50LgoKIyBFdmVudHMKCiogdG9waWNzIC0gYFsiYWRtaW5fdHJhbnNmZXJfY29tcGxldGVkIiwgbmV3X2FkbWluOiBBZGRyZXNzXWAKKiBkYXRhIC0gYFtwcmV2aW91c19hZG1pbjogQWRkcmVzc11gCgojIEVycm9ycwoKKiBbYGNyYXRlOjpyb2xlX3RyYW5zZmVyOjpSb2xlVHJhbnNmZXJFcnJvcjo6Tm9QZW5kaW5nVHJhbnNmZXJgXSAtIElmCnRoZXJlIGlzIG5vIHBlbmRpbmcgdHJhbnNmZXIgdG8gYWNjZXB0LgoqIFtgQWNjZXNzQ29udHJvbEVycm9yOjpBZG1pbk5vdFNldGBdIC0gSWYgYWRtaW4gYWNjb3VudCBpcyBub3Qgc2V0LgAAAAAAABVhY2NlcHRfYWRtaW5fdHJhbnNmZXIAAAAAAAAAAAAAAA==", "AAAAAAAAAMhSZXR1cm5zIHRoZSB0b3RhbCBudW1iZXIgb2YgYWNjb3VudHMgdGhhdCBoYXZlIHRoZSBzcGVjaWZpZWQgcm9sZS4KSWYgdGhlIHJvbGUgZG9lcyBub3QgZXhpc3QsIHJldHVybnMgMC4KCiMgQXJndW1lbnRzCgoqIGBlYCAtIEFjY2VzcyB0byBTb3JvYmFuIGVudmlyb25tZW50LgoqIGByb2xlYCAtIFRoZSByb2xlIHRvIGdldCB0aGUgY291bnQgZm9yLgAAABVnZXRfcm9sZV9tZW1iZXJfY291bnQAAAAAAAABAAAAAAAAAARyb2xlAAAAEQAAAAEAAAAE", "AAAABAAAAAAAAAAAAAAAEVJvbGVUcmFuc2ZlckVycm9yAAAAAAAABAAAAAAAAAARTm9QZW5kaW5nVHJhbnNmZXIAAAAAAAiYAAAAAAAAABZJbnZhbGlkTGl2ZVVudGlsTGVkZ2VyAAAAAAiZAAAAAAAAABVJbnZhbGlkUGVuZGluZ0FjY291bnQAAAAAAAiaAAAAAAAAAA9UcmFuc2ZlckV4cGlyZWQAAAAImw==", "AAAABQAAACVFdmVudCBlbWl0dGVkIHdoZW4gYSByb2xlIGlzIGdyYW50ZWQuAAAAAAAAAAAAAAtSb2xlR3JhbnRlZAAAAAABAAAADHJvbGVfZ3JhbnRlZAAAAAMAAAAAAAAABHJvbGUAAAARAAAAAQAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAAAAAAI=", "AAAABQAAACVFdmVudCBlbWl0dGVkIHdoZW4gYSByb2xlIGlzIHJldm9rZWQuAAAAAAAAAAAAAAtSb2xlUmV2b2tlZAAAAAABAAAADHJvbGVfcmV2b2tlZAAAAAMAAAAAAAAABHJvbGUAAAARAAAAAQAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAAAAAAI=", "AAAABQAAAC9FdmVudCBlbWl0dGVkIHdoZW4gdGhlIGFkbWluIHJvbGUgaXMgcmVub3VuY2VkLgAAAAAAAAAADkFkbWluUmVub3VuY2VkAAAAAAABAAAAD2FkbWluX3Jlbm91bmNlZAAAAAABAAAAAAAAAAVhZG1pbgAAAAAAABMAAAABAAAAAg==", "AAAABQAAACtFdmVudCBlbWl0dGVkIHdoZW4gYSByb2xlIGFkbWluIGlzIGNoYW5nZWQuAAAAAAAAAAAQUm9sZUFkbWluQ2hhbmdlZAAAAAEAAAAScm9sZV9hZG1pbl9jaGFuZ2VkAAAAAAADAAAAAAAAAARyb2xlAAAAEQAAAAEAAAAAAAAAE3ByZXZpb3VzX2FkbWluX3JvbGUAAAAAEQAAAAAAAAAAAAAADm5ld19hZG1pbl9yb2xlAAAAAAARAAAAAAAAAAI=", "AAAABAAAAAAAAAAAAAAAEkFjY2Vzc0NvbnRyb2xFcnJvcgAAAAAACwAAAAAAAAAMVW5hdXRob3JpemVkAAAH0AAAAAAAAAALQWRtaW5Ob3RTZXQAAAAH0QAAAAAAAAAQSW5kZXhPdXRPZkJvdW5kcwAAB9IAAAAAAAAAEUFkbWluUm9sZU5vdEZvdW5kAAAAAAAH0wAAAAAAAAASUm9sZUNvdW50SXNOb3RaZXJvAAAAAAfUAAAAAAAAAAxSb2xlTm90Rm91bmQAAAfVAAAAAAAAAA9BZG1pbkFscmVhZHlTZXQAAAAH1gAAAAAAAAALUm9sZU5vdEhlbGQAAAAH1wAAAAAAAAALUm9sZUlzRW1wdHkAAAAH2AAAAAAAAAASVHJhbnNmZXJJblByb2dyZXNzAAAAAAfZAAAAAAAAABBNYXhSb2xlc0V4Y2VlZGVkAAAH2g==", "AAAABQAAADJFdmVudCBlbWl0dGVkIHdoZW4gYW4gYWRtaW4gdHJhbnNmZXIgaXMgY29tcGxldGVkLgAAAAAAAAAAABZBZG1pblRyYW5zZmVyQ29tcGxldGVkAAAAAAABAAAAGGFkbWluX3RyYW5zZmVyX2NvbXBsZXRlZAAAAAIAAAAAAAAACW5ld19hZG1pbgAAAAAAABMAAAABAAAAAAAAAA5wcmV2aW91c19hZG1pbgAAAAAAEwAAAAAAAAAC", "AAAABQAAADJFdmVudCBlbWl0dGVkIHdoZW4gYW4gYWRtaW4gdHJhbnNmZXIgaXMgaW5pdGlhdGVkLgAAAAAAAAAAABZBZG1pblRyYW5zZmVySW5pdGlhdGVkAAAAAAABAAAAGGFkbWluX3RyYW5zZmVyX2luaXRpYXRlZAAAAAMAAAAAAAAADWN1cnJlbnRfYWRtaW4AAAAAAAATAAAAAQAAAAAAAAAJbmV3X2FkbWluAAAAAAAAEwAAAAAAAAAAAAAAEWxpdmVfdW50aWxfbGVkZ2VyAAAAAAAABAAAAAAAAAAC", "AAAAAQAAAAAAAAAAAAAADFNlcmllc1BhcmFtcwAAAAsAAAAAAAAAE2NvbGxhdGVyYWxfZGVjaW1hbHMAAAAABAAAAAAAAAAQY29sbGF0ZXJhbF90b2tlbgAAABMAAAAAAAAAEmluaXRpYWxfbWFyZ2luX2JwcwAAAAAABAAAAAAAAAALbGlxdWlkYXRpb24AAAAH0AAAABFMaXF1aWRhdGlvblBhcmFtcwAAAAAAAAAAAAAWbWFpbnRlbmFuY2VfbWFyZ2luX2JwcwAAAAAABAAAAAAAAAAIbWF0dXJpdHkAAAAGAAAAAAAAAAZvcmFjbGUAAAAAABMAAAAAAAAACXByaW5jaXBhbAAAAAAAAAsAAAAAAAAAEXB1cmNoYXNlX2RlY2ltYWxzAAAAAAAABAAAAAAAAAAOcHVyY2hhc2VfdG9rZW4AAAAAABMAAAAAAAAACndpbmRvd19lbmQAAAAAAAY=", "AAAAAQAAAAAAAAAAAAAAEUxpcXVpZGF0aW9uUGFyYW1zAAAAAAAACQAAAAAAAAAHYnVmX2JwcwAAAAAEAAAAAAAAAANjYXAAAAAACwAAAAAAAAAIY3VzcF9icHMAAAAEAAAAAAAAAAdjdXRfYnBzAAAAAAQAAAAAAAAABGR1c3QAAAALAAAAAAAAAAtwZW5hbHR5X2JwcwAAAAAEAAAAAAAAABFzdGFydGVyX3NoYXJlX2JwcwAAAAAAAAQAAAAAAAAABHN0ZXAAAAAGAAAAAAAAAAR0YWlsAAAABg=="]),
      options
    );
  }

   static deploy<T = Client>(args: { admin: string | Address; guardian: string | Address; auction: string | Address; claim_wasm: Uint8Array }, options: MethodOptions & Omit<ContractClientOptions, 'contractId'> & { salt?: Uint8Array; address?: string; } & ({ wasmHash: Uint8Array | string; format?: "hex" | "base64"; externalRef?: never; } | { externalRef: ExternalExecutableRef; wasmHash?: never; format?: never; })): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(args, options);
  }
  public readonly fromJson = {
    held : this.txFromJson<bigint>,  sale : this.txFromJson<Result<Sale, Error>>,  take : this.txFromJson<Result<Purchase, Error>>,  repay : this.txFromJson<Result<bigint, Error>>,  backed : this.txFromJson<bigint>,  health : this.txFromJson<Result<Health, Error>>,  redeem : this.txFromJson<Result<bigint, Error>>,  series : this.txFromJson<Result<Series, Error>>,  auction : this.txFromJson<string>,  backing : this.txFromJson<Backing>,  reserve : this.txFromJson<bigint>,  has_role : this.txFromJson<number | null>,  get_admin : this.txFromJson<string | null>,  write_off : this.txFromJson<Result<null, Error>>,  grant_role : this.txFromJson<void>,  mint_claim : this.txFromJson<void>,  obligation : this.txFromJson<Result<Obligation, Error>>,  sale_price : this.txFromJson<Result<SalePrice, Error>>,  open_series : this.txFromJson<string>,  revoke_role : this.txFromJson<void>,  sale_breaker : this.txFromJson<number>,  renounce_role : this.txFromJson<void>,  withdraw_held : this.txFromJson<Result<bigint, Error>>,  add_collateral : this.txFromJson<Result<null, Error>>,  get_role_admin : this.txFromJson<string | null>,  renounce_admin : this.txFromJson<void>,  set_role_admin : this.txFromJson<void>,  get_role_member : this.txFromJson<string>,  lock_collateral : this.txFromJson<void>,  open_obligation : this.txFromJson<void>,  set_sale_breaker : this.txFromJson<Result<null, Error>>,  withdraw_reserve : this.txFromJson<Result<null, Error>>,  start_liquidation : this.txFromJson<Result<number, Error>>,  get_existing_roles : this.txFromJson<Array<string>>,  release_collateral : this.txFromJson<void>,  restart_liquidation : this.txFromJson<Result<null, Error>>,  transfer_admin_role : this.txFromJson<void>,  withdraw_collateral : this.txFromJson<Result<null, Error>>,  accept_admin_transfer : this.txFromJson<void>,  get_role_member_count : this.txFromJson<number>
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
   * Build a topics filter row for the "Repaid" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  repaidEventFilter(topicValues?: { series_id?: number; borrower?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Repaid", topicValues);
  }
  /**
   * Build a topics filter row for the "Redeemed" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  redeemedEventFilter(topicValues?: { series_id?: number; holder?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Redeemed", topicValues);
  }
  /**
   * Build a topics filter row for the "SaleTaken" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  saleTakenEventFilter(topicValues?: { series_id?: number; buyer?: string | Address }): string[] {
    return this.spec.eventTopicFilter("SaleTaken", topicValues);
  }
  /**
   * Build a topics filter row for the "SaleClosed" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  saleClosedEventFilter(topicValues?: { series_id?: number; borrower?: string | Address }): string[] {
    return this.spec.eventTopicFilter("SaleClosed", topicValues);
  }
  /**
   * Build a topics filter row for the "ClaimMinted" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  claimMintedEventFilter(topicValues?: { series_id?: number; to?: string | Address }): string[] {
    return this.spec.eventTopicFilter("ClaimMinted", topicValues);
  }
  /**
   * Build a topics filter row for the "PaymentHeld" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  paymentHeldEventFilter(topicValues?: { token?: string | Address; owner?: string | Address }): string[] {
    return this.spec.eventTopicFilter("PaymentHeld", topicValues);
  }
  /**
   * Build a topics filter row for the "SaleStarted" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  saleStartedEventFilter(topicValues?: { series_id?: number; borrower?: string | Address }): string[] {
    return this.spec.eventTopicFilter("SaleStarted", topicValues);
  }
  /**
   * Build a topics filter row for the "SeriesOpened" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  seriesOpenedEventFilter(topicValues?: { series_id?: number }): string[] {
    return this.spec.eventTopicFilter("SeriesOpened", topicValues);
  }
  /**
   * Build a topics filter row for the "SaleRestarted" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  saleRestartedEventFilter(topicValues?: { series_id?: number }): string[] {
    return this.spec.eventTopicFilter("SaleRestarted", topicValues);
  }
  /**
   * Build a topics filter row for the "SaleBreakerSet" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  saleBreakerSetEventFilter(): string[] {
    return this.spec.eventTopicFilter("SaleBreakerSet");
  }
  /**
   * Build a topics filter row for the "CollateralAdded" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  collateralAddedEventFilter(topicValues?: { series_id?: number; borrower?: string | Address }): string[] {
    return this.spec.eventTopicFilter("CollateralAdded", topicValues);
  }
  /**
   * Build a topics filter row for the "ObligationOpened" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  obligationOpenedEventFilter(topicValues?: { series_id?: number; borrower?: string | Address }): string[] {
    return this.spec.eventTopicFilter("ObligationOpened", topicValues);
  }
  /**
   * Build a topics filter row for the "ReserveWithdrawn" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  reserveWithdrawnEventFilter(topicValues?: { token?: string | Address }): string[] {
    return this.spec.eventTopicFilter("ReserveWithdrawn", topicValues);
  }
  /**
   * Build a topics filter row for the "CollateralWithdrawn" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  collateralWithdrawnEventFilter(topicValues?: { series_id?: number; borrower?: string | Address }): string[] {
    return this.spec.eventTopicFilter("CollateralWithdrawn", topicValues);
  }
  /**
   * Build a topics filter row for the "HeldPaymentWithdrawn" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  heldPaymentWithdrawnEventFilter(topicValues?: { token?: string | Address; owner?: string | Address }): string[] {
    return this.spec.eventTopicFilter("HeldPaymentWithdrawn", topicValues);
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
}