import { auction, lendVault, locker } from "@usance/sdk";
import { BROWSER_RPC_URL } from "@/config/api";
import { TESTNET } from "@/config/testnet";
import { plain, type ErrorTable } from "./tx/errors";
import type { TxSpec } from "./tx/useTransaction";
import { fromHex } from "./secrets";
import { walletSigner } from "./wallet/session";

type Outcome = { isErr(): boolean; unwrapErr(): unknown };

function isOutcome(value: unknown): value is Outcome {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "isErr") === "function" &&
    typeof Reflect.get(value, "unwrapErr") === "function"
  );
}

export function refusalOf(result: unknown): string | null {
  if (!isOutcome(result) || !result.isErr()) return null;
  const error = result.unwrapErr();
  const name =
    typeof error === "object" && error !== null ? Reflect.get(error, "message") : undefined;
  return typeof name === "string" ? plain(name) : "The contract refused this transaction.";
}

function options(address: string, contractId: string) {
  return {
    rpcUrl: BROWSER_RPC_URL,
    networkPassphrase: TESTNET.networkPassphrase,
    contractId,
    publicKey: address,
    signTransaction: walletSigner(address),
  };
}

const later = { simulate: false } as const;

const auctionClient = (address: string) =>
  new auction.Client(options(address, TESTNET.contracts.auction));
const lockerClient = (address: string) =>
  new locker.Client(options(address, TESTNET.contracts.locker));
const vaultClient = (address: string) =>
  new lendVault.Client(options(address, TESTNET.contracts.lendVault));

type Build = Pick<TxSpec<unknown>, "build" | "errors" | "refusal">;

function spec(errors: ErrorTable, build: TxSpec<unknown>["build"]): Build {
  return { errors, build, refusal: refusalOf };
}

export const build = {
  lend: (auctionId: number, amount: bigint, commitment: Uint8Array, sealed: Uint8Array | null) =>
    spec(auction.Error, (address) =>
      auctionClient(address).commit_offer(
        { auction_id: auctionId, lender: address, amount, commitment, sealed },
        later
      )
    ),
  borrow: (
    auctionId: number,
    amount: bigint,
    collateral: bigint,
    commitment: Uint8Array,
    sealed: Uint8Array | null
  ) =>
    spec(auction.Error, (address) =>
      auctionClient(address).commit_bid(
        { auction_id: auctionId, borrower: address, amount, collateral, commitment, sealed },
        later
      )
    ),
  cancel: (auctionId: number, commitment: string) =>
    spec(auction.Error, (address) =>
      auctionClient(address).cancel_commit(
        { auction_id: auctionId, key: { owner: address, commitment: fromHex(commitment) } },
        later
      )
    ),
  reveal: (auctionId: number, commitment: string, rateTick: number, salt: string) =>
    spec(auction.Error, (address) =>
      auctionClient(address).reveal(
        {
          auction_id: auctionId,
          key: { owner: address, commitment: fromHex(commitment) },
          rate_tick: rateTick,
          salt: fromHex(salt),
        },
        later
      )
    ),
  repay: (seriesId: number, amount: bigint) =>
    spec(locker.Error, (address) =>
      lockerClient(address).repay(
        { series_id: seriesId, borrower: address, payer: address, amount },
        later
      )
    ),
  addCollateral: (seriesId: number, amount: bigint) =>
    spec(locker.Error, (address) =>
      lockerClient(address).add_collateral(
        { series_id: seriesId, borrower: address, from: address, amount },
        later
      )
    ),
  withdrawCollateral: (seriesId: number, amount: bigint) =>
    spec(locker.Error, (address) =>
      lockerClient(address).withdraw_collateral(
        { series_id: seriesId, borrower: address, amount },
        later
      )
    ),
  redeem: (seriesId: number, amount: bigint) =>
    spec(locker.Error, (address) =>
      lockerClient(address).redeem({ series_id: seriesId, holder: address, amount }, later)
    ),
  buy: (seriesId: number, saleId: number, maxAmount: bigint, maxPrice: bigint) =>
    spec(locker.Error, (address) =>
      lockerClient(address).take(
        {
          series_id: seriesId,
          sale_id: saleId,
          buyer: address,
          max_amount: maxAmount,
          max_price: maxPrice,
        },
        later
      )
    ),
  deposit: (amount: bigint) =>
    spec(lendVault.Error, (address) =>
      vaultClient(address).deposit({ lender: address, amount }, later)
    ),
  withdraw: (bTokens: bigint) =>
    spec(lendVault.Error, (address) =>
      vaultClient(address).withdraw({ lender: address, b_tokens: bTokens, to: address }, later)
    ),
  queue: (
    scheduleId: number,
    slot: number,
    amount: bigint,
    commitment: Uint8Array,
    sealed: Uint8Array | null
  ) =>
    spec(lendVault.Error, (address) =>
      vaultClient(address).queue_offer(
        { lender: address, schedule_id: scheduleId, slot, amount, commitment, sealed },
        later
      )
    ),
  cancelQueued: (scheduleId: number, slot: number) =>
    spec(lendVault.Error, (address) =>
      vaultClient(address).cancel_queued({ lender: address, schedule_id: scheduleId, slot }, later)
    ),
  takeClaims: (seriesId: number) =>
    spec(lendVault.Error, (address) =>
      vaultClient(address).take_claims({ lender: address, series_id: seriesId, to: address }, later)
    ),
  claimBlnd: () =>
    spec(lendVault.Error, (address) =>
      vaultClient(address).claim_blnd({ lender: address, to: address }, later)
    ),
};
