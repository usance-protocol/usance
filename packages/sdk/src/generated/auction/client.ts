import {AuctionStatus, Error, OrderKey, Order, Phase, Market, ClearingResult, OrderStatus, Auction, Calendar, Terms, Observation, Side, Schedule, Window, ContractEvent} from './types.js';
import {Result, Spec, AssembledTransaction, Client as ContractClient, ClientOptions as ContractClientOptions, MethodOptions, ExternalExecutableRef} from '@stellar/stellar-sdk/contract';
import {Address, xdr} from '@stellar/stellar-sdk';

export interface Client {
  /**
   * Returns a payment waiting for an owner who could not receive it.
   */
  held(args: { token: string | Address; owner: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
  /**
   * Finds the clearing rate once the reveal window has ended. Anyone may call, once.
   */
  clear(args: { auction_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<AuctionStatus, Error>>>;
  /**
   * Returns an order.
   */
  order(args: { auction_id: number; key: OrderKey }, options?: MethodOptions): Promise<AssembledTransaction<Result<Order, Error>>>;
  pause(args: { caller: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<void>>;
  /**
   * Returns the phase an auction is in at the current ledger time.
   */
  phase(args: { auction_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<Phase, Error>>>;
  /**
   * Returns how much of an order was matched in a cleared auction.
   */
  filled(args: { auction_id: number; key: OrderKey }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Returns the locker, once set.
   */
  locker(options?: MethodOptions): Promise<AssembledTransaction<string | null>>;
  /**
   * Returns a market's terms and whether it is paused.
   */
  market(args: { purchase_token: string | Address; collateral_token: string | Address; term_days: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<Market, Error>>>;
  /**
   * Returns the auction a calendar's slot opened, if it has opened.
   */
  opened(args: { schedule_id: number; slot: number }, options?: MethodOptions): Promise<AssembledTransaction<number | null>>;
  /**
   * Returns the price guard every auction reads.
   */
  oracle(options?: MethodOptions): Promise<AssembledTransaction<Result<string, Error>>>;
  paused(options?: MethodOptions): Promise<AssembledTransaction<boolean>>;
  /**
   * Returns an order that can no longer trade to its owner. Anyone may call. Never pausable.
   */
  refund(args: { auction_id: number; key: OrderKey }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Returns the clearing result, if the auction cleared.
   */
  result(args: { auction_id: number }, options?: MethodOptions): Promise<AssembledTransaction<ClearingResult | null>>;
  /**
   * Opens a sealed rate. Anyone holding the rate and salt may call. Never pausable.
   */
  reveal(args: { auction_id: number; key: OrderKey; rate_tick: number; salt: Uint8Array }, options?: MethodOptions): Promise<AssembledTransaction<Result<OrderStatus, Error>>>;
  /**
   * Returns the timelock ciphertext stored with an order until its reveal window ends.
   */
  sealed(args: { auction_id: number; key: OrderKey }, options?: MethodOptions): Promise<AssembledTransaction<Uint8Array | null>>;
  /**
   * Turns a matched order into a claim or a debt and returns the rest. Anyone may call. Never pausable.
   */
  settle(args: { auction_id: number; key: OrderKey }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Returns an auction's parameters and state.
   */
  auction(args: { auction_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<Auction, Error>>>;
  /**
   * Returns the forfeited bonds and servicing fees held for a token.
   */
  reserve(args: { token: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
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
   * Returns a calendar and whether it has ended.
   */
  schedule(args: { schedule_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<Calendar, Error>>>;
  /**
   * Returns the admin account.
   *
   * # Arguments
   *
   * * `e` - Access to Soroban environment.
   */
  get_admin(options?: MethodOptions): Promise<AssembledTransaction<string | null>>;
  /**
   * Locks collateral and a sealed maximum rate for a borrower.
   */
  commit_bid(args: { auction_id: number; borrower: string | Address; amount: bigint; collateral: bigint; commitment: Uint8Array; sealed: Uint8Array | null }, options?: MethodOptions): Promise<AssembledTransaction<Result<OrderKey, Error>>>;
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
   * Names the locker built for this auction. Admin only, once.
   */
  set_locker(args: { locker: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Sets the terms the next scheduled auctions of a market open with. Admin only.
   */
  set_market(args: { terms: Terms }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  observation(args: { auction_id: number }, options?: MethodOptions): Promise<AssembledTransaction<Observation | null>>;
  /**
   * Returns the amount revealed on one side at one rate tick.
   */
  revealed_at(args: { auction_id: number; side: Side; rate_tick: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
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
   * Adds a calendar of auction times for a market. Admin only.
   */
  add_schedule(args: { schedule: Schedule }, options?: MethodOptions): Promise<AssembledTransaction<Result<number, Error>>>;
  /**
   * Locks USDC and a sealed minimum rate for a lender.
   */
  commit_offer(args: { auction_id: number; lender: string | Address; amount: bigint; commitment: Uint8Array; sealed: Uint8Array | null }, options?: MethodOptions): Promise<AssembledTransaction<Result<OrderKey, Error>>>;
  /**
   * Ends a calendar; auctions it already opened run on. Admin or guardian.
   */
  end_schedule(args: { schedule_id: number; caller: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Stops new scheduled auctions of a market at once. Admin or guardian.
   */
  pause_market(args: { purchase_token: string | Address; collateral_token: string | Address; term_days: number; caller: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Withdraws an order during the commit phase and returns everything. Owner only.
   */
  cancel_commit(args: { auction_id: number; key: OrderKey }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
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
   * Lets a paused market open scheduled auctions again. Admin only.
   */
  resume_market(args: { purchase_token: string | Address; collateral_token: string | Address; term_days: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Collects a payment the owner could not receive when it was made. Owner only.
   */
  withdraw_held(args: { token: string | Address; owner: string | Address; to: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<bigint, Error>>>;
  /**
   * Cancels an auction that has not cleared, making every order refundable. Guardian only.
   */
  cancel_auction(args: { auction_id: number; caller: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  /**
   * Opens a new auction with fixed terms and times, priced by the guard. Admin only.
   */
  create_auction(args: { terms: Terms; window: Window }, options?: MethodOptions): Promise<AssembledTransaction<Result<number, Error>>>;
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
   * Opens a calendar's auction on its date with the market's current terms. Anyone may call.
   */
  open_scheduled(args: { schedule_id: number; slot: number }, options?: MethodOptions): Promise<AssembledTransaction<Result<number, Error>>>;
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
   * Returns the total revealed on one side of an auction.
   */
  revealed_total(args: { auction_id: number; side: Side }, options?: MethodOptions): Promise<AssembledTransaction<bigint>>;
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
  /**
   * Sends reserve funds to a treasury address. Admin only.
   */
  withdraw_reserve(args: { token: string | Address; to: string | Address; amount: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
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
      new Spec(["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", "AAAABQAAAAAAAAAAAAAACUxvY2tlclNldAAAAAAAAAEAAAAKbG9ja2VyX3NldAAAAAAAAQAAAAAAAAAGbG9ja2VyAAAAAAATAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAACU1hcmtldFNldAAAAAAAAAEAAAAKbWFya2V0X3NldAAAAAAAAwAAAAAAAAAOcHVyY2hhc2VfdG9rZW4AAAAAABMAAAABAAAAAAAAABBjb2xsYXRlcmFsX3Rva2VuAAAAEwAAAAEAAAAAAAAABXRlcm1zAAAAAAAH0AAAAAVUZXJtcwAAAAAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAAC1BheW1lbnRIZWxkAAAAAAEAAAAMcGF5bWVudF9oZWxkAAAAAwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAQAAAAAAAAAFb3duZXIAAAAAAAATAAAAAQAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAADE1hcmtldFBhdXNlZAAAAAEAAAANbWFya2V0X3BhdXNlZAAAAAAAAAQAAAAAAAAADnB1cmNoYXNlX3Rva2VuAAAAAAATAAAAAQAAAAAAAAAQY29sbGF0ZXJhbF90b2tlbgAAABMAAAABAAAAAAAAAAl0ZXJtX2RheXMAAAAAAAAEAAAAAAAAAAAAAAAGcGF1c2VkAAAAAAABAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAADUF1Y3Rpb25GYWlsZWQAAAAAAAABAAAADmF1Y3Rpb25fZmFpbGVkAAAAAAACAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAQAAAAAAAAAHbWF0Y2hlZAAAAAALAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAADVNjaGVkdWxlQWRkZWQAAAAAAAABAAAADnNjaGVkdWxlX2FkZGVkAAAAAAACAAAAAAAAAAtzY2hlZHVsZV9pZAAAAAAEAAAAAQAAAAAAAAAIc2NoZWR1bGUAAAfQAAAACFNjaGVkdWxlAAAAAAAAAAI=", "AAAABQAAAAAAAAAAAAAADVNjaGVkdWxlRW5kZWQAAAAAAAABAAAADnNjaGVkdWxlX2VuZGVkAAAAAAABAAAAAAAAAAtzY2hlZHVsZV9pZAAAAAAEAAAAAQAAAAI=", "AAAABQAAAAAAAAAAAAAADkF1Y3Rpb25DbGVhcmVkAAAAAAABAAAAD2F1Y3Rpb25fY2xlYXJlZAAAAAADAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAQAAAAAAAAAJcmF0ZV90aWNrAAAAAAAABAAAAAAAAAAAAAAAB21hdGNoZWQAAAAACwAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAADkF1Y3Rpb25DcmVhdGVkAAAAAAABAAAAD2F1Y3Rpb25fY3JlYXRlZAAAAAACAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAQAAAAAAAAAGY29uZmlnAAAAAAfQAAAADUF1Y3Rpb25Db25maWcAAAAAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAAD0NvbW1pdENhbmNlbGxlZAAAAAABAAAAEGNvbW1pdF9jYW5jZWxsZWQAAAADAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAQAAAAAAAAAFb3duZXIAAAAAAAATAAAAAQAAAAAAAAAKY29tbWl0bWVudAAAAAAD7gAAACAAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAAEEF1Y3Rpb25DYW5jZWxsZWQAAAABAAAAEWF1Y3Rpb25fY2FuY2VsbGVkAAAAAAAAAQAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAEAAAAC", "AAAABQAAAAAAAAAAAAAAEFJlc2VydmVXaXRoZHJhd24AAAABAAAAEXJlc2VydmVfd2l0aGRyYXduAAAAAAAAAwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAQAAAAAAAAACdG8AAAAAABMAAAAAAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAAAg==", "AAAABQAAAAAAAAAAAAAAFEhlbGRQYXltZW50V2l0aGRyYXduAAAAAQAAABZoZWxkX3BheW1lbnRfd2l0aGRyYXduAAAAAAAEAAAAAAAAAAV0b2tlbgAAAAAAABMAAAABAAAAAAAAAAVvd25lcgAAAAAAABMAAAABAAAAAAAAAAJ0bwAAAAAAEwAAAAAAAAAAAAAABmFtb3VudAAAAAAACwAAAAAAAAAC", "AAAABQAAAAAAAAAAAAAAFlNjaGVkdWxlZEF1Y3Rpb25PcGVuZWQAAAAAAAEAAAAYc2NoZWR1bGVkX2F1Y3Rpb25fb3BlbmVkAAAAAwAAAAAAAAALc2NoZWR1bGVfaWQAAAAABAAAAAEAAAAAAAAABHNsb3QAAAAEAAAAAAAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAAAAAAC", "AAAAAAAAAEBSZXR1cm5zIGEgcGF5bWVudCB3YWl0aW5nIGZvciBhbiBvd25lciB3aG8gY291bGQgbm90IHJlY2VpdmUgaXQuAAAABGhlbGQAAAACAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAAAAAABW93bmVyAAAAAAAAEwAAAAEAAAAL", "AAAAAAAAAFBGaW5kcyB0aGUgY2xlYXJpbmcgcmF0ZSBvbmNlIHRoZSByZXZlYWwgd2luZG93IGhhcyBlbmRlZC4gQW55b25lIG1heSBjYWxsLCBvbmNlLgAAAAVjbGVhcgAAAAAAAAEAAAAAAAAACmF1Y3Rpb25faWQAAAAAAAQAAAABAAAD6QAAB9AAAAANQXVjdGlvblN0YXR1cwAAAAAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAABFSZXR1cm5zIGFuIG9yZGVyLgAAAAAAAAVvcmRlcgAAAAAAAAIAAAAAAAAACmF1Y3Rpb25faWQAAAAAAAQAAAAAAAAAA2tleQAAAAfQAAAACE9yZGVyS2V5AAAAAQAAA+kAAAfQAAAABU9yZGVyAAAAAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAAAAAAAFcGF1c2UAAAAAAAABAAAAAAAAAAZjYWxsZXIAAAAAABMAAAAA", "AAAAAAAAAD5SZXR1cm5zIHRoZSBwaGFzZSBhbiBhdWN0aW9uIGlzIGluIGF0IHRoZSBjdXJyZW50IGxlZGdlciB0aW1lLgAAAAAABXBoYXNlAAAAAAAAAQAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAEAAAPpAAAH0AAAAAVQaGFzZQAAAAAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAD5SZXR1cm5zIGhvdyBtdWNoIG9mIGFuIG9yZGVyIHdhcyBtYXRjaGVkIGluIGEgY2xlYXJlZCBhdWN0aW9uLgAAAAAABmZpbGxlZAAAAAAAAgAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAAAAAADa2V5AAAAB9AAAAAIT3JkZXJLZXkAAAABAAAD6QAAAAsAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAB1SZXR1cm5zIHRoZSBsb2NrZXIsIG9uY2Ugc2V0LgAAAAAAAAZsb2NrZXIAAAAAAAAAAAABAAAD6AAAABM=", "AAAAAAAAADJSZXR1cm5zIGEgbWFya2V0J3MgdGVybXMgYW5kIHdoZXRoZXIgaXQgaXMgcGF1c2VkLgAAAAAABm1hcmtldAAAAAAAAwAAAAAAAAAOcHVyY2hhc2VfdG9rZW4AAAAAABMAAAAAAAAAEGNvbGxhdGVyYWxfdG9rZW4AAAATAAAAAAAAAAl0ZXJtX2RheXMAAAAAAAAEAAAAAQAAA+kAAAfQAAAABk1hcmtldAAAAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAD9SZXR1cm5zIHRoZSBhdWN0aW9uIGEgY2FsZW5kYXIncyBzbG90IG9wZW5lZCwgaWYgaXQgaGFzIG9wZW5lZC4AAAAABm9wZW5lZAAAAAAAAgAAAAAAAAALc2NoZWR1bGVfaWQAAAAABAAAAAAAAAAEc2xvdAAAAAQAAAABAAAD6AAAAAQ=", "AAAAAAAAACxSZXR1cm5zIHRoZSBwcmljZSBndWFyZCBldmVyeSBhdWN0aW9uIHJlYWRzLgAAAAZvcmFjbGUAAAAAAAAAAAABAAAD6QAAABMAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAAAAAAAGcGF1c2VkAAAAAAAAAAAAAQAAAAE=", "AAAAAAAAAFhSZXR1cm5zIGFuIG9yZGVyIHRoYXQgY2FuIG5vIGxvbmdlciB0cmFkZSB0byBpdHMgb3duZXIuIEFueW9uZSBtYXkgY2FsbC4gTmV2ZXIgcGF1c2FibGUuAAAABnJlZnVuZAAAAAAAAgAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAAAAAADa2V5AAAAB9AAAAAIT3JkZXJLZXkAAAABAAAD6QAAAAsAAAfQAAAABUVycm9yAAAA", "AAAAAAAAADRSZXR1cm5zIHRoZSBjbGVhcmluZyByZXN1bHQsIGlmIHRoZSBhdWN0aW9uIGNsZWFyZWQuAAAABnJlc3VsdAAAAAAAAQAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAEAAAPoAAAH0AAAAA5DbGVhcmluZ1Jlc3VsdAAA", "AAAAAAAAAE9PcGVucyBhIHNlYWxlZCByYXRlLiBBbnlvbmUgaG9sZGluZyB0aGUgcmF0ZSBhbmQgc2FsdCBtYXkgY2FsbC4gTmV2ZXIgcGF1c2FibGUuAAAAAAZyZXZlYWwAAAAAAAQAAAAAAAAACmF1Y3Rpb25faWQAAAAAAAQAAAAAAAAAA2tleQAAAAfQAAAACE9yZGVyS2V5AAAAAAAAAAlyYXRlX3RpY2sAAAAAAAAEAAAAAAAAAARzYWx0AAAD7gAAACAAAAABAAAD6QAAB9AAAAALT3JkZXJTdGF0dXMAAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAFJSZXR1cm5zIHRoZSB0aW1lbG9jayBjaXBoZXJ0ZXh0IHN0b3JlZCB3aXRoIGFuIG9yZGVyIHVudGlsIGl0cyByZXZlYWwgd2luZG93IGVuZHMuAAAAAAAGc2VhbGVkAAAAAAACAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAAAAAANrZXkAAAAH0AAAAAhPcmRlcktleQAAAAEAAAPoAAAADg==", "AAAAAAAAAGNUdXJucyBhIG1hdGNoZWQgb3JkZXIgaW50byBhIGNsYWltIG9yIGEgZGVidCBhbmQgcmV0dXJucyB0aGUgcmVzdC4gQW55b25lIG1heSBjYWxsLiBOZXZlciBwYXVzYWJsZS4AAAAABnNldHRsZQAAAAAAAgAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAAAAAADa2V5AAAAB9AAAAAIT3JkZXJLZXkAAAABAAAD6QAAAAsAAAfQAAAABUVycm9yAAAA", "AAAAAAAAACpSZXR1cm5zIGFuIGF1Y3Rpb24ncyBwYXJhbWV0ZXJzIGFuZCBzdGF0ZS4AAAAAAAdhdWN0aW9uAAAAAAEAAAAAAAAACmF1Y3Rpb25faWQAAAAAAAQAAAABAAAD6QAAB9AAAAAHQXVjdGlvbgAAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAEBSZXR1cm5zIHRoZSBmb3JmZWl0ZWQgYm9uZHMgYW5kIHNlcnZpY2luZyBmZWVzIGhlbGQgZm9yIGEgdG9rZW4uAAAAB3Jlc2VydmUAAAAAAQAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAQAAAAs=", "AAAAAAAAAAAAAAAHdW5wYXVzZQAAAAABAAAAAAAAAAZjYWxsZXIAAAAAABMAAAAA", "AAAAAAAAAXJSZXR1cm5zIGBTb21lKGluZGV4KWAgaWYgdGhlIGFjY291bnQgaGFzIHRoZSBzcGVjaWZpZWQgcm9sZSwKd2hlcmUgYGluZGV4YCBpcyB0aGUgcG9zaXRpb24gb2YgdGhlIGFjY291bnQgZm9yIHRoYXQgcm9sZSwKYW5kIGNhbiBiZSB1c2VkIHRvIHF1ZXJ5IFtgQWNjZXNzQ29udHJvbDo6Z2V0X3JvbGVfbWVtYmVyKClgXS4KUmV0dXJucyBgTm9uZWAgaWYgdGhlIGFjY291bnQgZG9lcyBub3QgaGF2ZSB0aGUgc3BlY2lmaWVkIHJvbGUuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgYWNjb3VudGAgLSBUaGUgYWNjb3VudCB0byBjaGVjay4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byBjaGVjayBmb3IuAAAAAAAIaGFzX3JvbGUAAAACAAAAAAAAAAdhY2NvdW50AAAAABMAAAAAAAAABHJvbGUAAAARAAAAAQAAA+gAAAAE", "AAAAAAAAACxSZXR1cm5zIGEgY2FsZW5kYXIgYW5kIHdoZXRoZXIgaXQgaGFzIGVuZGVkLgAAAAhzY2hlZHVsZQAAAAEAAAAAAAAAC3NjaGVkdWxlX2lkAAAAAAQAAAABAAAD6QAAB9AAAAAIQ2FsZW5kYXIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAE9SZXR1cm5zIHRoZSBhZG1pbiBhY2NvdW50LgoKIyBBcmd1bWVudHMKCiogYGVgIC0gQWNjZXNzIHRvIFNvcm9iYW4gZW52aXJvbm1lbnQuAAAAAAlnZXRfYWRtaW4AAAAAAAAAAAAAAQAAA+gAAAAT", "AAAAAAAAADpMb2NrcyBjb2xsYXRlcmFsIGFuZCBhIHNlYWxlZCBtYXhpbXVtIHJhdGUgZm9yIGEgYm9ycm93ZXIuAAAAAAAKY29tbWl0X2JpZAAAAAAABgAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAAAAAAIYm9ycm93ZXIAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAACmNvbGxhdGVyYWwAAAAAAAsAAAAAAAAACmNvbW1pdG1lbnQAAAAAA+4AAAAgAAAAAAAAAAZzZWFsZWQAAAAAA+gAAAAOAAAAAQAAA+kAAAfQAAAACE9yZGVyS2V5AAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAj5HcmFudHMgYSByb2xlIHRvIGFuIGFjY291bnQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgYWNjb3VudGAgLSBUaGUgYWNjb3VudCB0byBncmFudCB0aGUgcm9sZSB0by4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byBncmFudC4KKiBgY2FsbGVyYCAtIFRoZSBhZGRyZXNzIG9mIHRoZSBjYWxsZXIsIG11c3QgYmUgdGhlIGFkbWluIG9yIGhhdmUgdGhlCmBSb2xlQWRtaW5gIGZvciB0aGUgYHJvbGVgLgoKIyBFcnJvcnMKCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlVuYXV0aG9yaXplZGBdIC0gSWYgdGhlIGNhbGxlciBkb2VzIG5vdCBoYXZlCmVub3VnaCBwcml2aWxlZ2VzLgoqIFtgQWNjZXNzQ29udHJvbEVycm9yOjpNYXhSb2xlc0V4Y2VlZGVkYF0gLSBJZiBhZGRpbmcgYSBuZXcgcm9sZSB3b3VsZApleGNlZWQgdGhlIG1heGltdW0gYWxsb3dlZCBudW1iZXIgb2Ygcm9sZXMuCgojIEV2ZW50cwoKKiB0b3BpY3MgLSBgWyJyb2xlX2dyYW50ZWQiLCByb2xlOiBTeW1ib2wsIGFjY291bnQ6IEFkZHJlc3NdYAoqIGRhdGEgLSBgW2NhbGxlcjogQWRkcmVzc11gAAAAAAAKZ3JhbnRfcm9sZQAAAAAAAwAAAAAAAAAHYWNjb3VudAAAAAATAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAA==", "AAAAAAAAADpOYW1lcyB0aGUgbG9ja2VyIGJ1aWx0IGZvciB0aGlzIGF1Y3Rpb24uIEFkbWluIG9ubHksIG9uY2UuAAAAAAAKc2V0X2xvY2tlcgAAAAAAAQAAAAAAAAAGbG9ja2VyAAAAAAATAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAE1TZXRzIHRoZSB0ZXJtcyB0aGUgbmV4dCBzY2hlZHVsZWQgYXVjdGlvbnMgb2YgYSBtYXJrZXQgb3BlbiB3aXRoLiBBZG1pbiBvbmx5LgAAAAAAAApzZXRfbWFya2V0AAAAAAABAAAAAAAAAAV0ZXJtcwAAAAAAB9AAAAAFVGVybXMAAAAAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAAAAAAALb2JzZXJ2YXRpb24AAAAAAQAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAEAAAPoAAAH0AAAAAtPYnNlcnZhdGlvbgA=", "AAAAAAAAADlSZXR1cm5zIHRoZSBhbW91bnQgcmV2ZWFsZWQgb24gb25lIHNpZGUgYXQgb25lIHJhdGUgdGljay4AAAAAAAALcmV2ZWFsZWRfYXQAAAAAAwAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAAAAAAEc2lkZQAAB9AAAAAEU2lkZQAAAAAAAAAJcmF0ZV90aWNrAAAAAAAABAAAAAEAAAPpAAAACwAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAArdSZXZva2VzIGEgcm9sZSBmcm9tIGFuIGFjY291bnQuClRvIHJldm9rZSB0aGUgY2FsbGVyJ3Mgb3duIHJvbGUsIHVzZQpbYEFjY2Vzc0NvbnRyb2w6OnJlbm91bmNlX3JvbGUoKWBdIGluc3RlYWQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgYWNjb3VudGAgLSBUaGUgYWNjb3VudCB0byByZXZva2UgdGhlIHJvbGUgZnJvbS4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byByZXZva2UuCiogYGNhbGxlcmAgLSBUaGUgYWRkcmVzcyBvZiB0aGUgY2FsbGVyLCBtdXN0IGJlIHRoZSBhZG1pbiBvciBoYXMgdGhlCmBSb2xlQWRtaW5gIGZvciB0aGUgYHJvbGVgLgoKIyBFcnJvcnMKCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlVuYXV0aG9yaXplZGBdIC0gSWYgdGhlIGBjYWxsZXJgIGRvZXMgbm90IGhhdmUKZW5vdWdoIHByaXZpbGVnZXMuCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlJvbGVOb3RIZWxkYF0gLSBJZiB0aGUgYGFjY291bnRgIGRvZXNuJ3QgaGF2ZQp0aGUgcm9sZS4KKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6Um9sZUlzRW1wdHlgXSAtIElmIHRoZSByb2xlIGhhcyBubyBtZW1iZXJzLgoKIyBFdmVudHMKCiogdG9waWNzIC0gYFsicm9sZV9yZXZva2VkIiwgcm9sZTogU3ltYm9sLCBhY2NvdW50OiBBZGRyZXNzXWAKKiBkYXRhIC0gYFtjYWxsZXI6IEFkZHJlc3NdYAAAAAALcmV2b2tlX3JvbGUAAAAAAwAAAAAAAAAHYWNjb3VudAAAAAATAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAA==", "AAAAAAAAADpBZGRzIGEgY2FsZW5kYXIgb2YgYXVjdGlvbiB0aW1lcyBmb3IgYSBtYXJrZXQuIEFkbWluIG9ubHkuAAAAAAAMYWRkX3NjaGVkdWxlAAAAAQAAAAAAAAAIc2NoZWR1bGUAAAfQAAAACFNjaGVkdWxlAAAAAQAAA+kAAAAEAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAADJMb2NrcyBVU0RDIGFuZCBhIHNlYWxlZCBtaW5pbXVtIHJhdGUgZm9yIGEgbGVuZGVyLgAAAAAADGNvbW1pdF9vZmZlcgAAAAUAAAAAAAAACmF1Y3Rpb25faWQAAAAAAAQAAAAAAAAABmxlbmRlcgAAAAAAEwAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAApjb21taXRtZW50AAAAAAPuAAAAIAAAAAAAAAAGc2VhbGVkAAAAAAPoAAAADgAAAAEAAAPpAAAH0AAAAAhPcmRlcktleQAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAEZFbmRzIGEgY2FsZW5kYXI7IGF1Y3Rpb25zIGl0IGFscmVhZHkgb3BlbmVkIHJ1biBvbi4gQWRtaW4gb3IgZ3VhcmRpYW4uAAAAAAAMZW5kX3NjaGVkdWxlAAAAAgAAAAAAAAALc2NoZWR1bGVfaWQAAAAABAAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAERTdG9wcyBuZXcgc2NoZWR1bGVkIGF1Y3Rpb25zIG9mIGEgbWFya2V0IGF0IG9uY2UuIEFkbWluIG9yIGd1YXJkaWFuLgAAAAxwYXVzZV9tYXJrZXQAAAAEAAAAAAAAAA5wdXJjaGFzZV90b2tlbgAAAAAAEwAAAAAAAAAQY29sbGF0ZXJhbF90b2tlbgAAABMAAAAAAAAACXRlcm1fZGF5cwAAAAAAAAQAAAAAAAAABmNhbGxlcgAAAAAAEwAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAMAAAAAAAAABWFkbWluAAAAAAAAEwAAAAAAAAAIZ3VhcmRpYW4AAAATAAAAAAAAAAZvcmFjbGUAAAAAABMAAAAA", "AAAAAAAAAE5XaXRoZHJhd3MgYW4gb3JkZXIgZHVyaW5nIHRoZSBjb21taXQgcGhhc2UgYW5kIHJldHVybnMgZXZlcnl0aGluZy4gT3duZXIgb25seS4AAAAAAA1jYW5jZWxfY29tbWl0AAAAAAAAAgAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAAAAAADa2V5AAAAB9AAAAAIT3JkZXJLZXkAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAhZBbGxvd3MgYW4gYWNjb3VudCB0byByZW5vdW5jZSBhIHJvbGUgYXNzaWduZWQgdG8gaXRzZWxmLgpVc2VycyBjYW4gb25seSByZW5vdW5jZSByb2xlcyBmb3IgdGhlaXIgb3duIGFjY291bnQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byByZW5vdW5jZS4KKiBgY2FsbGVyYCAtIFRoZSBhZGRyZXNzIG9mIHRoZSBjYWxsZXIsIG11c3QgYmUgdGhlIGFjY291bnQgdGhhdCBoYXMgdGhlCnJvbGUuCgojIEVycm9ycwoKKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6Um9sZU5vdEhlbGRgXSAtIElmIHRoZSBgY2FsbGVyYCBkb2Vzbid0IGhhdmUgdGhlCnJvbGUuCiogW2BBY2Nlc3NDb250cm9sRXJyb3I6OlJvbGVJc0VtcHR5YF0gLSBJZiB0aGUgcm9sZSBoYXMgbm8gbWVtYmVycy4KCiMgRXZlbnRzCgoqIHRvcGljcyAtIGBbInJvbGVfcmV2b2tlZCIsIHJvbGU6IFN5bWJvbCwgYWNjb3VudDogQWRkcmVzc11gCiogZGF0YSAtIGBbY2FsbGVyOiBBZGRyZXNzXWAAAAAAAA1yZW5vdW5jZV9yb2xlAAAAAAAAAgAAAAAAAAAEcm9sZQAAABEAAAAAAAAABmNhbGxlcgAAAAAAEwAAAAA=", "AAAAAAAAAD9MZXRzIGEgcGF1c2VkIG1hcmtldCBvcGVuIHNjaGVkdWxlZCBhdWN0aW9ucyBhZ2Fpbi4gQWRtaW4gb25seS4AAAAADXJlc3VtZV9tYXJrZXQAAAAAAAADAAAAAAAAAA5wdXJjaGFzZV90b2tlbgAAAAAAEwAAAAAAAAAQY29sbGF0ZXJhbF90b2tlbgAAABMAAAAAAAAACXRlcm1fZGF5cwAAAAAAAAQAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAExDb2xsZWN0cyBhIHBheW1lbnQgdGhlIG93bmVyIGNvdWxkIG5vdCByZWNlaXZlIHdoZW4gaXQgd2FzIG1hZGUuIE93bmVyIG9ubHkuAAAADXdpdGhkcmF3X2hlbGQAAAAAAAADAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAAAAAABW93bmVyAAAAAAAAEwAAAAAAAAACdG8AAAAAABMAAAABAAAD6QAAAAsAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAFZDYW5jZWxzIGFuIGF1Y3Rpb24gdGhhdCBoYXMgbm90IGNsZWFyZWQsIG1ha2luZyBldmVyeSBvcmRlciByZWZ1bmRhYmxlLiBHdWFyZGlhbiBvbmx5LgAAAAAADmNhbmNlbF9hdWN0aW9uAAAAAAACAAAAAAAAAAphdWN0aW9uX2lkAAAAAAAEAAAAAAAAAAZjYWxsZXIAAAAAABMAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAFBPcGVucyBhIG5ldyBhdWN0aW9uIHdpdGggZml4ZWQgdGVybXMgYW5kIHRpbWVzLCBwcmljZWQgYnkgdGhlIGd1YXJkLiBBZG1pbiBvbmx5LgAAAA5jcmVhdGVfYXVjdGlvbgAAAAAAAgAAAAAAAAAFdGVybXMAAAAAAAfQAAAABVRlcm1zAAAAAAAAAAAAAAZ3aW5kb3cAAAAAB9AAAAAGV2luZG93AAAAAAABAAAD6QAAAAQAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAMVSZXR1cm5zIHRoZSBhZG1pbiByb2xlIGZvciBhIHNwZWNpZmljIHJvbGUuCklmIG5vIGFkbWluIHJvbGUgaXMgZXhwbGljaXRseSBzZXQsIHJldHVybnMgYE5vbmVgLgoKIyBBcmd1bWVudHMKCiogYGVgIC0gQWNjZXNzIHRvIFNvcm9iYW4gZW52aXJvbm1lbnQuCiogYHJvbGVgIC0gVGhlIHJvbGUgdG8gcXVlcnkgdGhlIGFkbWluIHJvbGUgZm9yLgAAAAAAAA5nZXRfcm9sZV9hZG1pbgAAAAAAAQAAAAAAAAAEcm9sZQAAABEAAAABAAAD6AAAABE=", "AAAAAAAAAFhPcGVucyBhIGNhbGVuZGFyJ3MgYXVjdGlvbiBvbiBpdHMgZGF0ZSB3aXRoIHRoZSBtYXJrZXQncyBjdXJyZW50IHRlcm1zLiBBbnlvbmUgbWF5IGNhbGwuAAAADm9wZW5fc2NoZWR1bGVkAAAAAAACAAAAAAAAAAtzY2hlZHVsZV9pZAAAAAAEAAAAAAAAAARzbG90AAAABAAAAAEAAAPpAAAABAAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAfZBbGxvd3MgdGhlIGN1cnJlbnQgYWRtaW4gdG8gcmVub3VuY2UgdGhlaXIgcm9sZSwgbWFraW5nIHRoZSBjb250cmFjdApwZXJtYW5lbnRseSBhZG1pbi1sZXNzLiBUaGlzIGlzIHVzZWZ1bCBmb3IgZGVjZW50cmFsaXphdGlvbiBwdXJwb3NlcwpvciB3aGVuIHRoZSBhZG1pbiByb2xlIGlzIG5vIGxvbmdlciBuZWVkZWQuIE9uY2UgdGhlIGFkbWluIGlzCnJlbm91bmNlZCwgaXQgY2Fubm90IGJlIHJlaW5zdGF0ZWQuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KCiMgRXJyb3JzCgoqIFtgQWNjZXNzQ29udHJvbEVycm9yOjpBZG1pbk5vdFNldGBdIC0gSWYgbm8gYWRtaW4gYWNjb3VudCBpcyBzZXQuCgojIEV2ZW50cwoKKiB0b3BpY3MgLSBgWyJhZG1pbl9yZW5vdW5jZWQiLCBhZG1pbjogQWRkcmVzc11gCiogZGF0YSAtIGBbXWAKCiMgTm90ZXMKCiogQXV0aG9yaXphdGlvbiBmb3IgdGhlIGN1cnJlbnQgYWRtaW4gaXMgcmVxdWlyZWQuAAAAAAAOcmVub3VuY2VfYWRtaW4AAAAAAAAAAAAA", "AAAAAAAAADVSZXR1cm5zIHRoZSB0b3RhbCByZXZlYWxlZCBvbiBvbmUgc2lkZSBvZiBhbiBhdWN0aW9uLgAAAAAAAA5yZXZlYWxlZF90b3RhbAAAAAAAAgAAAAAAAAAKYXVjdGlvbl9pZAAAAAAABAAAAAAAAAAEc2lkZQAAB9AAAAAEU2lkZQAAAAEAAAAL", "AAAAAAAAAb1TZXRzIGBhZG1pbl9yb2xlYCBhcyB0aGUgYWRtaW4gcm9sZSBvZiBgcm9sZWAuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KKiBgcm9sZWAgLSBUaGUgcm9sZSB0byBzZXQgdGhlIGFkbWluIGZvci4KKiBgYWRtaW5fcm9sZWAgLSBUaGUgbmV3IGFkbWluIHJvbGUuCgojIEV2ZW50cwoKKiB0b3BpY3MgLSBgWyJyb2xlX2FkbWluX2NoYW5nZWQiLCByb2xlOiBTeW1ib2xdYAoqIGRhdGEgLSBgW3ByZXZpb3VzX2FkbWluX3JvbGU6IFN5bWJvbCwgbmV3X2FkbWluX3JvbGU6IFN5bWJvbF1gCgojIEVycm9ycwoKKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6QWRtaW5Ob3RTZXRgXSAtIElmIGFkbWluIGFjY291bnQgaXMgbm90IHNldC4KCiMgTm90ZXMKCiogQXV0aG9yaXphdGlvbiBmb3IgdGhlIGN1cnJlbnQgYWRtaW4gaXMgcmVxdWlyZWQuAAAAAAAADnNldF9yb2xlX2FkbWluAAAAAAACAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAKYWRtaW5fcm9sZQAAAAAAEQAAAAA=", "AAAAAAAAAllSZXR1cm5zIHRoZSBhY2NvdW50IGF0IHRoZSBzcGVjaWZpZWQgaW5kZXggZm9yIGEgZ2l2ZW4gcm9sZS4KCkEgZnVuY3Rpb24gdG8gZ2V0IGFsbCBtZW1iZXJzIG9mIGEgcm9sZSBpcyBub3QgcHJvdmlkZWQgYmVjYXVzZSB0aGF0CndvdWxkIGJlIHVuYm91bmRlZC4gVG8gZW51bWVyYXRlIGFsbCBtZW1iZXJzIG9mIGEgcm9sZSwgdXNlCltgQWNjZXNzQ29udHJvbDo6Z2V0X3JvbGVfbWVtYmVyX2NvdW50KClgXSB0byBnZXQgdGhlIHRvdGFsIG51bWJlciBvZgptZW1iZXJzIGFuZCB0aGVuIHVzZSBbYEFjY2Vzc0NvbnRyb2w6OmdldF9yb2xlX21lbWJlcigpYF0gdG8gcmV0cmlldmUKZWFjaCBtZW1iZXIgb25lIGJ5IG9uZS4KCiMgQXJndW1lbnRzCgoqIGBlYCAtIEFjY2VzcyB0byBTb3JvYmFuIGVudmlyb25tZW50LgoqIGByb2xlYCAtIFRoZSByb2xlIHRvIHF1ZXJ5LgoqIGBpbmRleGAgLSBUaGUgaW5kZXggb2YgdGhlIGFjY291bnQgdG8gcmV0cmlldmUuCgojIEVycm9ycwoKKiBbYEFjY2Vzc0NvbnRyb2xFcnJvcjo6SW5kZXhPdXRPZkJvdW5kc2BdIC0gSWYgdGhlIGluZGV4IGlzIG91dCBvZgpib3VuZHMgZm9yIHRoZSByb2xlJ3MgbWVtYmVyIGxpc3QuAAAAAAAAD2dldF9yb2xlX21lbWJlcgAAAAACAAAAAAAAAARyb2xlAAAAEQAAAAAAAAAFaW5kZXgAAAAAAAAEAAAAAQAAABM=", "AAAAAAAAADZTZW5kcyByZXNlcnZlIGZ1bmRzIHRvIGEgdHJlYXN1cnkgYWRkcmVzcy4gQWRtaW4gb25seS4AAAAAABB3aXRoZHJhd19yZXNlcnZlAAAAAwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAAAAAAJ0bwAAAAAAEwAAAAAAAAAGYW1vdW50AAAAAAALAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAARxSZXR1cm5zIGEgdmVjdG9yIGNvbnRhaW5pbmcgYWxsIGV4aXN0aW5nIHJvbGVzLgpEZWZhdWx0cyB0byBlbXB0eSB2ZWN0b3IgaWYgbm8gcm9sZXMgZXhpc3QuCgojIEFyZ3VtZW50cwoKKiBgZWAgLSBBY2Nlc3MgdG8gU29yb2JhbiBlbnZpcm9ubWVudC4KCiMgTm90ZXMKClRoaXMgZnVuY3Rpb24gcmV0dXJucyBhbGwgcm9sZXMgdGhhdCBjdXJyZW50bHkgaGF2ZSBhdCBsZWFzdCBvbmUgbWVtYmVyLgpUaGUgbWF4aW11bSBudW1iZXIgb2Ygcm9sZXMgaXMgbGltaXRlZCBieSBbYE1BWF9ST0xFU2BdLgAAABJnZXRfZXhpc3Rpbmdfcm9sZXMAAAAAAAAAAAABAAAD6gAAABE=", "AAAAAAAABABJbml0aWF0ZXMgdGhlIGFkbWluIHJvbGUgdHJhbnNmZXIuCkFkbWluIHByaXZpbGVnZXMgZm9yIHRoZSBjdXJyZW50IGFkbWluIGFyZSBub3QgcmV2b2tlZCB1bnRpbCB0aGUKcmVjaXBpZW50IGFjY2VwdHMgdGhlIHRyYW5zZmVyLgpPdmVycmlkZXMgdGhlIHByZXZpb3VzIHBlbmRpbmcgdHJhbnNmZXIgaWYgdGhlcmUgaXMgb25lLgoKIyBBcmd1bWVudHMKCiogYGVgIC0gQWNjZXNzIHRvIFNvcm9iYW4gZW52aXJvbm1lbnQuCiogYG5ld19hZG1pbmAgLSBUaGUgYWNjb3VudCB0byB0cmFuc2ZlciB0aGUgYWRtaW4gcHJpdmlsZWdlcyB0by4KKiBgbGl2ZV91bnRpbF9sZWRnZXJgIC0gVGhlIGxlZGdlciBudW1iZXIgYXQgd2hpY2ggdGhlIHBlbmRpbmcgdHJhbnNmZXIKZXhwaXJlcy4gSWYgYGxpdmVfdW50aWxfbGVkZ2VyYCBpcyBgMGAsIHRoZSBwZW5kaW5nIHRyYW5zZmVyIGlzCmNhbmNlbGxlZC4gYGxpdmVfdW50aWxfbGVkZ2VyYCBhcmd1bWVudCBpcyBpbXBsaWNpdGx5IGJvdW5kZWQgYnkgdGhlCm1heGltdW0gYWxsb3dlZCBUVEwgZXh0ZW5zaW9uIGZvciBhIHRlbXBvcmFyeSBzdG9yYWdlIGVudHJ5IGFuZApzcGVjaWZ5aW5nIGEgaGlnaGVyIHZhbHVlIHdpbGwgY2F1c2UgdGhlIGNvZGUgdG8gcGFuaWMuCgojIEVycm9ycwoKKiBbYGNyYXRlOjpyb2xlX3RyYW5zZmVyOjpSb2xlVHJhbnNmZXJFcnJvcjo6Tm9QZW5kaW5nVHJhbnNmZXJgXSAtIElmCnRyeWluZyB0byBjYW5jZWwgYSB0cmFuc2ZlciB0aGF0IGRvZXNuJ3QgZXhpc3QuCiogW2BjcmF0ZTo6cm9sZV90cmFuc2Zlcjo6Um9sZVRyYW5zZmVyRXJyb3I6OkludmFsaWRMaXZlVW50aWxMZWRnZXJgXSAtCklmIHRoZSBzcGVjaWZpZWQgbGVkZ2VyIGlzIGluIHRoZSBwYXN0LgoqIFtgY3JhdGU6OnJvbGVfdHJhbnNmZXI6OlJvbGVUcmFuc2ZlckVycm9yOjpJbnZhbGlkUGVuZGluZ0FjY291bnRgXSAtCklmIHRoZSBzcGVjaWZpZWQgcGVuZGluZyBhY2NvdW50IGlzIG5vdCB0aGUgc2FtZSBhcyB0aGUgcHJvdmlkZWQgYG5ld2AKYWRkcmVzcy4KAAAAE3RyYW5zZmVyX2FkbWluX3JvbGUAAAAAAgAAAAAAAAAJbmV3X2FkbWluAAAAAAAAEwAAAAAAAAARbGl2ZV91bnRpbF9sZWRnZXIAAAAAAAAEAAAAAA==", "AAAAAAAAAYVDb21wbGV0ZXMgdGhlIDItc3RlcCBhZG1pbiB0cmFuc2Zlci4KCiMgQXJndW1lbnRzCgoqIGBlYCAtIEFjY2VzcyB0byBTb3JvYmFuIGVudmlyb25tZW50LgoKIyBFdmVudHMKCiogdG9waWNzIC0gYFsiYWRtaW5fdHJhbnNmZXJfY29tcGxldGVkIiwgbmV3X2FkbWluOiBBZGRyZXNzXWAKKiBkYXRhIC0gYFtwcmV2aW91c19hZG1pbjogQWRkcmVzc11gCgojIEVycm9ycwoKKiBbYGNyYXRlOjpyb2xlX3RyYW5zZmVyOjpSb2xlVHJhbnNmZXJFcnJvcjo6Tm9QZW5kaW5nVHJhbnNmZXJgXSAtIElmCnRoZXJlIGlzIG5vIHBlbmRpbmcgdHJhbnNmZXIgdG8gYWNjZXB0LgoqIFtgQWNjZXNzQ29udHJvbEVycm9yOjpBZG1pbk5vdFNldGBdIC0gSWYgYWRtaW4gYWNjb3VudCBpcyBub3Qgc2V0LgAAAAAAABVhY2NlcHRfYWRtaW5fdHJhbnNmZXIAAAAAAAAAAAAAAA==", "AAAAAAAAAMhSZXR1cm5zIHRoZSB0b3RhbCBudW1iZXIgb2YgYWNjb3VudHMgdGhhdCBoYXZlIHRoZSBzcGVjaWZpZWQgcm9sZS4KSWYgdGhlIHJvbGUgZG9lcyBub3QgZXhpc3QsIHJldHVybnMgMC4KCiMgQXJndW1lbnRzCgoqIGBlYCAtIEFjY2VzcyB0byBTb3JvYmFuIGVudmlyb25tZW50LgoqIGByb2xlYCAtIFRoZSByb2xlIHRvIGdldCB0aGUgY291bnQgZm9yLgAAABVnZXRfcm9sZV9tZW1iZXJfY291bnQAAAAAAAABAAAAAAAAAARyb2xlAAAAEQAAAAEAAAAE", "AAAABAAAAAAAAAAAAAAAEVJvbGVUcmFuc2ZlckVycm9yAAAAAAAABAAAAAAAAAARTm9QZW5kaW5nVHJhbnNmZXIAAAAAAAiYAAAAAAAAABZJbnZhbGlkTGl2ZVVudGlsTGVkZ2VyAAAAAAiZAAAAAAAAABVJbnZhbGlkUGVuZGluZ0FjY291bnQAAAAAAAiaAAAAAAAAAA9UcmFuc2ZlckV4cGlyZWQAAAAImw==", "AAAABQAAACVFdmVudCBlbWl0dGVkIHdoZW4gYSByb2xlIGlzIGdyYW50ZWQuAAAAAAAAAAAAAAtSb2xlR3JhbnRlZAAAAAABAAAADHJvbGVfZ3JhbnRlZAAAAAMAAAAAAAAABHJvbGUAAAARAAAAAQAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAAAAAAI=", "AAAABQAAACVFdmVudCBlbWl0dGVkIHdoZW4gYSByb2xlIGlzIHJldm9rZWQuAAAAAAAAAAAAAAtSb2xlUmV2b2tlZAAAAAABAAAADHJvbGVfcmV2b2tlZAAAAAMAAAAAAAAABHJvbGUAAAARAAAAAQAAAAAAAAAHYWNjb3VudAAAAAATAAAAAQAAAAAAAAAGY2FsbGVyAAAAAAATAAAAAAAAAAI=", "AAAABQAAAC9FdmVudCBlbWl0dGVkIHdoZW4gdGhlIGFkbWluIHJvbGUgaXMgcmVub3VuY2VkLgAAAAAAAAAADkFkbWluUmVub3VuY2VkAAAAAAABAAAAD2FkbWluX3Jlbm91bmNlZAAAAAABAAAAAAAAAAVhZG1pbgAAAAAAABMAAAABAAAAAg==", "AAAABQAAACtFdmVudCBlbWl0dGVkIHdoZW4gYSByb2xlIGFkbWluIGlzIGNoYW5nZWQuAAAAAAAAAAAQUm9sZUFkbWluQ2hhbmdlZAAAAAEAAAAScm9sZV9hZG1pbl9jaGFuZ2VkAAAAAAADAAAAAAAAAARyb2xlAAAAEQAAAAEAAAAAAAAAE3ByZXZpb3VzX2FkbWluX3JvbGUAAAAAEQAAAAAAAAAAAAAADm5ld19hZG1pbl9yb2xlAAAAAAARAAAAAAAAAAI=", "AAAABAAAAAAAAAAAAAAAEkFjY2Vzc0NvbnRyb2xFcnJvcgAAAAAACwAAAAAAAAAMVW5hdXRob3JpemVkAAAH0AAAAAAAAAALQWRtaW5Ob3RTZXQAAAAH0QAAAAAAAAAQSW5kZXhPdXRPZkJvdW5kcwAAB9IAAAAAAAAAEUFkbWluUm9sZU5vdEZvdW5kAAAAAAAH0wAAAAAAAAASUm9sZUNvdW50SXNOb3RaZXJvAAAAAAfUAAAAAAAAAAxSb2xlTm90Rm91bmQAAAfVAAAAAAAAAA9BZG1pbkFscmVhZHlTZXQAAAAH1gAAAAAAAAALUm9sZU5vdEhlbGQAAAAH1wAAAAAAAAALUm9sZUlzRW1wdHkAAAAH2AAAAAAAAAASVHJhbnNmZXJJblByb2dyZXNzAAAAAAfZAAAAAAAAABBNYXhSb2xlc0V4Y2VlZGVkAAAH2g==", "AAAABQAAADJFdmVudCBlbWl0dGVkIHdoZW4gYW4gYWRtaW4gdHJhbnNmZXIgaXMgY29tcGxldGVkLgAAAAAAAAAAABZBZG1pblRyYW5zZmVyQ29tcGxldGVkAAAAAAABAAAAGGFkbWluX3RyYW5zZmVyX2NvbXBsZXRlZAAAAAIAAAAAAAAACW5ld19hZG1pbgAAAAAAABMAAAABAAAAAAAAAA5wcmV2aW91c19hZG1pbgAAAAAAEwAAAAAAAAAC", "AAAABQAAADJFdmVudCBlbWl0dGVkIHdoZW4gYW4gYWRtaW4gdHJhbnNmZXIgaXMgaW5pdGlhdGVkLgAAAAAAAAAAABZBZG1pblRyYW5zZmVySW5pdGlhdGVkAAAAAAABAAAAGGFkbWluX3RyYW5zZmVyX2luaXRpYXRlZAAAAAMAAAAAAAAADWN1cnJlbnRfYWRtaW4AAAAAAAATAAAAAQAAAAAAAAAJbmV3X2FkbWluAAAAAAAAEwAAAAAAAAAAAAAAEWxpdmVfdW50aWxfbGVkZ2VyAAAAAAAABAAAAAAAAAAC", "AAAABQAAACpFdmVudCBlbWl0dGVkIHdoZW4gdGhlIGNvbnRyYWN0IGlzIHBhdXNlZC4AAAAAAAAAAAAGUGF1c2VkAAAAAAABAAAABnBhdXNlZAAAAAAAAAAAAAI=", "AAAABQAAACxFdmVudCBlbWl0dGVkIHdoZW4gdGhlIGNvbnRyYWN0IGlzIHVucGF1c2VkLgAAAAAAAAAIVW5wYXVzZWQAAAABAAAACHVucGF1c2VkAAAAAAAAAAI=", "AAAABAAAAAAAAAAAAAAADVBhdXNhYmxlRXJyb3IAAAAAAAACAAAANFRoZSBvcGVyYXRpb24gZmFpbGVkIGJlY2F1c2UgdGhlIGNvbnRyYWN0IGlzIHBhdXNlZC4AAAANRW5mb3JjZWRQYXVzZQAAAAAAA+gAAAA4VGhlIG9wZXJhdGlvbiBmYWlsZWQgYmVjYXVzZSB0aGUgY29udHJhY3QgaXMgbm90IHBhdXNlZC4AAAANRXhwZWN0ZWRQYXVzZQAAAAAAA+k=", "AAAAAQAAAAAAAAAAAAAAEUxpcXVpZGF0aW9uUGFyYW1zAAAAAAAACQAAAAAAAAAHYnVmX2JwcwAAAAAEAAAAAAAAAANjYXAAAAAACwAAAAAAAAAIY3VzcF9icHMAAAAEAAAAAAAAAAdjdXRfYnBzAAAAAAQAAAAAAAAABGR1c3QAAAALAAAAAAAAAAtwZW5hbHR5X2JwcwAAAAAEAAAAAAAAABFzdGFydGVyX3NoYXJlX2JwcwAAAAAAAAQAAAAAAAAABHN0ZXAAAAAGAAAAAAAAAAR0YWlsAAAABg==", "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"]),
      options
    );
  }

   static deploy<T = Client>(args: { admin: string | Address; guardian: string | Address; oracle: string | Address }, options: MethodOptions & Omit<ContractClientOptions, 'contractId'> & { salt?: Uint8Array; address?: string; } & ({ wasmHash: Uint8Array | string; format?: "hex" | "base64"; externalRef?: never; } | { externalRef: ExternalExecutableRef; wasmHash?: never; format?: never; })): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(args, options);
  }
  public readonly fromJson = {
    held : this.txFromJson<bigint>,  clear : this.txFromJson<Result<AuctionStatus, Error>>,  order : this.txFromJson<Result<Order, Error>>,  pause : this.txFromJson<void>,  phase : this.txFromJson<Result<Phase, Error>>,  filled : this.txFromJson<Result<bigint, Error>>,  locker : this.txFromJson<string | null>,  market : this.txFromJson<Result<Market, Error>>,  opened : this.txFromJson<number | null>,  oracle : this.txFromJson<Result<string, Error>>,  paused : this.txFromJson<boolean>,  refund : this.txFromJson<Result<bigint, Error>>,  result : this.txFromJson<ClearingResult | null>,  reveal : this.txFromJson<Result<OrderStatus, Error>>,  sealed : this.txFromJson<Uint8Array | null>,  settle : this.txFromJson<Result<bigint, Error>>,  auction : this.txFromJson<Result<Auction, Error>>,  reserve : this.txFromJson<bigint>,  unpause : this.txFromJson<void>,  has_role : this.txFromJson<number | null>,  schedule : this.txFromJson<Result<Calendar, Error>>,  get_admin : this.txFromJson<string | null>,  commit_bid : this.txFromJson<Result<OrderKey, Error>>,  grant_role : this.txFromJson<void>,  set_locker : this.txFromJson<Result<null, Error>>,  set_market : this.txFromJson<Result<null, Error>>,  observation : this.txFromJson<Observation | null>,  revealed_at : this.txFromJson<Result<bigint, Error>>,  revoke_role : this.txFromJson<void>,  add_schedule : this.txFromJson<Result<number, Error>>,  commit_offer : this.txFromJson<Result<OrderKey, Error>>,  end_schedule : this.txFromJson<Result<null, Error>>,  pause_market : this.txFromJson<Result<null, Error>>,  cancel_commit : this.txFromJson<Result<null, Error>>,  renounce_role : this.txFromJson<void>,  resume_market : this.txFromJson<Result<null, Error>>,  withdraw_held : this.txFromJson<Result<bigint, Error>>,  cancel_auction : this.txFromJson<Result<null, Error>>,  create_auction : this.txFromJson<Result<number, Error>>,  get_role_admin : this.txFromJson<string | null>,  open_scheduled : this.txFromJson<Result<number, Error>>,  renounce_admin : this.txFromJson<void>,  revealed_total : this.txFromJson<bigint>,  set_role_admin : this.txFromJson<void>,  get_role_member : this.txFromJson<string>,  withdraw_reserve : this.txFromJson<Result<null, Error>>,  get_existing_roles : this.txFromJson<Array<string>>,  transfer_admin_role : this.txFromJson<void>,  accept_admin_transfer : this.txFromJson<void>,  get_role_member_count : this.txFromJson<number>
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
   * Build a topics filter row for the "Voided" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  voidedEventFilter(topicValues?: { auction_id?: number; owner?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Voided", topicValues);
  }
  /**
   * Build a topics filter row for the "Settled" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  settledEventFilter(topicValues?: { auction_id?: number; owner?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Settled", topicValues);
  }
  /**
   * Build a topics filter row for the "Refunded" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  refundedEventFilter(topicValues?: { auction_id?: number; owner?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Refunded", topicValues);
  }
  /**
   * Build a topics filter row for the "Revealed" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  revealedEventFilter(topicValues?: { auction_id?: number; owner?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Revealed", topicValues);
  }
  /**
   * Build a topics filter row for the "Committed" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  committedEventFilter(topicValues?: { auction_id?: number; owner?: string | Address }): string[] {
    return this.spec.eventTopicFilter("Committed", topicValues);
  }
  /**
   * Build a topics filter row for the "LockerSet" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  lockerSetEventFilter(): string[] {
    return this.spec.eventTopicFilter("LockerSet");
  }
  /**
   * Build a topics filter row for the "MarketSet" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  marketSetEventFilter(topicValues?: { purchase_token?: string | Address; collateral_token?: string | Address }): string[] {
    return this.spec.eventTopicFilter("MarketSet", topicValues);
  }
  /**
   * Build a topics filter row for the "PaymentHeld" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  paymentHeldEventFilter(topicValues?: { token?: string | Address; owner?: string | Address }): string[] {
    return this.spec.eventTopicFilter("PaymentHeld", topicValues);
  }
  /**
   * Build a topics filter row for the "MarketPaused" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  marketPausedEventFilter(topicValues?: { purchase_token?: string | Address; collateral_token?: string | Address }): string[] {
    return this.spec.eventTopicFilter("MarketPaused", topicValues);
  }
  /**
   * Build a topics filter row for the "AuctionFailed" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  auctionFailedEventFilter(topicValues?: { auction_id?: number }): string[] {
    return this.spec.eventTopicFilter("AuctionFailed", topicValues);
  }
  /**
   * Build a topics filter row for the "ScheduleAdded" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  scheduleAddedEventFilter(topicValues?: { schedule_id?: number }): string[] {
    return this.spec.eventTopicFilter("ScheduleAdded", topicValues);
  }
  /**
   * Build a topics filter row for the "ScheduleEnded" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  scheduleEndedEventFilter(topicValues?: { schedule_id?: number }): string[] {
    return this.spec.eventTopicFilter("ScheduleEnded", topicValues);
  }
  /**
   * Build a topics filter row for the "AuctionCleared" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  auctionClearedEventFilter(topicValues?: { auction_id?: number }): string[] {
    return this.spec.eventTopicFilter("AuctionCleared", topicValues);
  }
  /**
   * Build a topics filter row for the "AuctionCreated" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  auctionCreatedEventFilter(topicValues?: { auction_id?: number }): string[] {
    return this.spec.eventTopicFilter("AuctionCreated", topicValues);
  }
  /**
   * Build a topics filter row for the "CommitCancelled" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  commitCancelledEventFilter(topicValues?: { auction_id?: number; owner?: string | Address }): string[] {
    return this.spec.eventTopicFilter("CommitCancelled", topicValues);
  }
  /**
   * Build a topics filter row for the "AuctionCancelled" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  auctionCancelledEventFilter(topicValues?: { auction_id?: number }): string[] {
    return this.spec.eventTopicFilter("AuctionCancelled", topicValues);
  }
  /**
   * Build a topics filter row for the "ReserveWithdrawn" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  reserveWithdrawnEventFilter(topicValues?: { token?: string | Address }): string[] {
    return this.spec.eventTopicFilter("ReserveWithdrawn", topicValues);
  }
  /**
   * Build a topics filter row for the "HeldPaymentWithdrawn" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  heldPaymentWithdrawnEventFilter(topicValues?: { token?: string | Address; owner?: string | Address }): string[] {
    return this.spec.eventTopicFilter("HeldPaymentWithdrawn", topicValues);
  }
  /**
   * Build a topics filter row for the "ScheduledAuctionOpened" event, for use in `Api.EventFilter.topics` when calling `server.getEvents`. Omitted fields match any value.
   */
  scheduledAuctionOpenedEventFilter(topicValues?: { schedule_id?: number }): string[] {
    return this.spec.eventTopicFilter("ScheduledAuctionOpened", topicValues);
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